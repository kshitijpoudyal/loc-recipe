import {describe, expect, it} from "vitest";
import {aiAccess, createRateLimiter, parseAllowlist} from "./access";

const env = {ANTHROPIC_API_KEY: "key", AI_ALLOWED_EMAILS: "Cook@example.com, two@example.com"};

describe("aiAccess", () => {
    it("lets a listed, confirmed address in, whatever its case", () => {
        expect(aiAccess({email: "cook@Example.com", emailVerified: true}, env)).toBe("ready");
    });
    it("asks a listed person to confirm their address first", () => {
        expect(aiAccess({email: "cook@example.com", emailVerified: false}, env)).toBe("verify");
        expect(aiAccess({email: "cook@example.com"}, env)).toBe("verify");
    });
    it("is off for everyone else", () => {
        expect(aiAccess({email: "stranger@example.com", emailVerified: true}, env)).toBe("off");
        expect(aiAccess({emailVerified: true}, env)).toBe("off");
    });
    it("is off for everyone when the key or the list is missing", () => {
        const me = {email: "cook@example.com", emailVerified: true};
        expect(aiAccess(me, {...env, ANTHROPIC_API_KEY: undefined})).toBe("off");
        expect(aiAccess(me, {...env, AI_ALLOWED_EMAILS: undefined})).toBe("off");
        expect(aiAccess(me, {...env, AI_ALLOWED_EMAILS: " , "})).toBe("off");
    });
    it("reads lists split by commas, spaces or lines", () => {
        expect([...parseAllowlist("a@x.com, B@x.com\nc@x.com;")]).toEqual(["a@x.com", "b@x.com", "c@x.com"]);
    });
});

describe("createRateLimiter", () => {
    it("stops after the limit, per person, until the window passes", () => {
        const allow = createRateLimiter(2, 1000);
        expect([allow("a", 0), allow("a", 10), allow("a", 20)]).toEqual([true, true, false]);
        expect(allow("b", 20)).toBe(true);
        expect(allow("a", 1001)).toBe(true);
    });
});
