import {describe, expect, it} from "vitest";
import {aiAccess, createRateLimiter} from "./access";
import {AiSettings} from "./settings";

const settings: AiSettings = {enabled: true, model: "claude-haiku-5-5", allowed: ["cook@example.com", "two@example.com"]};

describe("aiAccess", () => {
    it("lets a listed, confirmed address in, whatever its case", () => {
        expect(aiAccess({email: "cook@Example.com", emailVerified: true}, settings, "key")).toBe("ready");
    });
    it("asks a listed person to confirm their address first", () => {
        expect(aiAccess({email: "cook@example.com", emailVerified: false}, settings, "key")).toBe("verify");
        expect(aiAccess({email: "cook@example.com"}, settings, "key")).toBe("verify");
    });
    it("is off for everyone else", () => {
        expect(aiAccess({email: "stranger@example.com", emailVerified: true}, settings, "key")).toBe("off");
        expect(aiAccess({emailVerified: true}, settings, "key")).toBe("off");
    });
    it("is off for everyone when there is no key, no list, or it is switched off", () => {
        const me = {email: "cook@example.com", emailVerified: true};
        expect(aiAccess(me, settings, "")).toBe("off");
        expect(aiAccess(me, {...settings, allowed: []}, "key")).toBe("off");
        expect(aiAccess(me, {...settings, enabled: false}, "key")).toBe("off");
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
