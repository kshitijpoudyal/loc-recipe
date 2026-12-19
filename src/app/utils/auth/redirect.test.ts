import {describe, expect, it} from "vitest";
import {loginUrlFor, safeNextPath} from "./redirect";

describe("safeNextPath", () => {
    it("keeps same-site paths", () => {
        expect(safeNextPath("/daily-schedule")).toBe("/daily-schedule");
        expect(safeNextPath("%2Fadd-recipe%3Fx%3D1")).toBe("/add-recipe?x=1");
    });
    it("falls back to home for missing or off-site targets", () => {
        for (const bad of [null, undefined, "", "https://evil.example", "//evil.example", "/\\evil.example",
            "javascript:alert(1)", "/\t/evil.example", "%2F%2Fevil.example", "evil", "%E0%A4%A"]) {
            expect(safeNextPath(bad)).toBe("/");
        }
    });
    it("never loops back to an auth page", () => {
        expect(safeNextPath("/login")).toBe("/");
        expect(safeNextPath("/register?next=/x")).toBe("/");
        expect(safeNextPath("/logout")).toBe("/");
    });
});

describe("loginUrlFor", () => {
    it("adds next only when useful", () => {
        expect(loginUrlFor("/")).toBe("/login");
        expect(loginUrlFor("/daily-schedule")).toBe("/login?next=%2Fdaily-schedule");
    });
});
