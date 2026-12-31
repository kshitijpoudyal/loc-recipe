import Anthropic from "@anthropic-ai/sdk";
import {afterEach, beforeEach, describe, expect, it, vi} from "vitest";
import {AiRequest} from "./parse";
import {AI_MODELS} from "./models";
import {AiError, runAi} from "./run";

const chat: AiRequest = {task: "chat", input: {messages: [{role: "user", text: "Soup"}], avoid: ["Mushrooms"]}};
const reply = (stop_reason: string, text = '{"reply":"Here.","recipe":null}') =>
    ({stop_reason, content: [{type: "thinking", thinking: ""}, {type: "text", text}]});

const clientWith = (create: ReturnType<typeof vi.fn>) => ({beta: {messages: {create}}}) as unknown as Anthropic;
const failure = async (create: ReturnType<typeof vi.fn>) => {
    try {
        await runAi(chat, "claude-opus-5-6", clientWith(create));
    } catch (e) {
        return e as AiError;
    }
    throw new Error("Expected a failure");
};

describe("runAi", () => {
    beforeEach(() => { vi.spyOn(console, "error").mockImplementation(() => {}); });
    afterEach(() => { vi.restoreAllMocks(); });

    it("sends the never-suggest list and returns the checked answer", async () => {
        const create = vi.fn().mockResolvedValue(reply("end_turn"));
        expect(await runAi(chat, "claude-opus-5-6", clientWith(create))).toEqual({reply: "Here.", recipe: null});
        const sent = create.mock.calls[0][0];
        expect(sent.model).toBe("claude-opus-5-6");
        expect(sent.system).toContain("Mushrooms");
        expect(sent.output_config.format.type).toBe("json_schema");
    });
    it("asks for a fallback only from models that have one", async () => {
        for (const {id} of AI_MODELS) {
            const create = vi.fn().mockResolvedValue(reply("end_turn"));
            await runAi(chat, id, clientWith(create));
            expect(create.mock.calls[0][0]).toMatchObject({model: id});
            expect("fallbacks" in create.mock.calls[0][0]).toBe(id !== "claude-haiku-5-5");
        }
    });
    it("explains a declined request and never reads its content", async () => {
        const e = await failure(vi.fn().mockResolvedValue(reply("refusal")));
        expect([e.status, e.message]).toEqual([422, expect.stringContaining("something else")]);
    });
    it("treats cut-off, off-schema and unreadable answers as failures", async () => {
        for (const bad of [reply("max_tokens"), reply("schema_enforcement_failed"), reply("end_turn", "{oops")]) {
            expect((await failure(vi.fn().mockResolvedValue(bad))).status).toBe(502);
        }
    });
    it("doesn't pass the API's own error text to the person", async () => {
        const headers = new Headers();
        const e = await failure(vi.fn().mockRejectedValue(new Anthropic.AuthenticationError(401, {}, "invalid x-api-key", headers)));
        expect(e.status).toBe(503);
        expect(e.message).not.toContain("x-api-key");
        expect((await failure(vi.fn().mockRejectedValue(new Anthropic.RateLimitError(429, {}, "slow down", headers)))).status).toBe(429);
    });
});
