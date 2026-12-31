import {describe, expect, it} from "vitest";
import {applyChange, normalizeEmail, parseAllowlist, parseChange, readSettings} from "./settings";

describe("readSettings", () => {
    it("starts from the Vercel list, on the cheapest model", () => {
        expect(readSettings(undefined, "A@x.com, b@x.com")).toEqual({enabled: true, model: "claude-haiku-5-5", allowed: ["a@x.com", "b@x.com"]});
        expect(readSettings(undefined, undefined).allowed).toEqual([]);
    });
    it("ignores the Vercel list once settings are stored", () => {
        expect(readSettings({enabled: true, model: "claude-opus-5-6", allowed: []}, "a@x.com").allowed).toEqual([]);
    });
    it("reads a damaged document as off, with a known model", () => {
        expect(readSettings({enabled: "yes", model: "gpt", allowed: "a@x.com"})).toEqual({enabled: false, model: "claude-haiku-5-5", allowed: []});
    });
});

describe("changes", () => {
    const base = readSettings(undefined, "b@x.com");
    it("adds once, removes, and leaves the rest alone", () => {
        const added = applyChange(applyChange(base, {email: "a@x.com", allowed: true}), {email: "a@x.com", allowed: true});
        expect(added.allowed).toEqual(["a@x.com", "b@x.com"]);
        expect(applyChange(added, {email: "b@x.com", allowed: false})).toEqual({...base, allowed: ["a@x.com"]});
        expect(applyChange(base, {enabled: false})).toEqual({...base, enabled: false});
    });
    it("accepts only known models and real addresses", () => {
        expect(parseChange({model: "claude-sonnet-5-6"})).toEqual({model: "claude-sonnet-5-6"});
        expect(parseChange({email: " Cook@X.com ", allowed: true})).toEqual({email: "cook@x.com", allowed: true});
        for (const bad of [null, {}, {model: "claude-anything"}, {enabled: "true"}, {email: "a@x.com"}, {email: "nope", allowed: true}]) {
            expect(parseChange(bad)).toBeNull();
        }
    });
    it("reads emails and lists", () => {
        expect(normalizeEmail("a@x.com,b@x.com")).toBeNull();
        expect(parseAllowlist("a@x.com, B@x.com\nc@x.com;a@x.com")).toEqual(["a@x.com", "b@x.com", "c@x.com"]);
    });
});
