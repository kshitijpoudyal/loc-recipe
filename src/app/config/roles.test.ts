import {readFileSync} from "node:fs";
import {describe, expect, it} from "vitest";
import {canManageRecipe, isAdminRole, roleOf, SUPERADMIN_UID} from "./roles";

const rules = readFileSync("firestore.rules", "utf8");
const superadmins = /function isSuperadmin\(\) \{ return isUser\('(\w+)'\)/.exec(rules)!.slice(1);
const firstAdmins = [.../function isFirstAdmin\(\) \{([\s\S]*?)\]/.exec(rules)![1].matchAll(/'(\w+)'/g)].map(m => m[1]);

describe("roles", () => {
    it("match the accounts the database rules allow", () => {
        expect(superadmins).toEqual([SUPERADMIN_UID]);
        expect(firstAdmins.map(uid => roleOf(uid))).toEqual(["admin", "admin"]);
    });

    it("follow the stored role once there is one", () => {
        expect(roleOf(firstAdmins[0], "user")).toBe("user");
        expect(roleOf("someone", "admin")).toBe("admin");
    });

    it("never make or unmake a superadmin from a stored role", () => {
        expect(roleOf("someone", "superadmin")).toBe("user");
        expect(roleOf(SUPERADMIN_UID, "user")).toBe("superadmin");
    });

    it("treat everyone else as a user", () => {
        for (const uid of ["someone", "", null, undefined, "fYuhY5ZiduetO4dt73VU1RElYiV2"]) {
            expect(roleOf(uid)).toBe("user");
        }
        expect(isAdminRole("user")).toBe(false);
    });

    it("let admins manage every recipe and users only their own", () => {
        for (const role of ["superadmin", "admin"] as const) expect(canManageRecipe("x", role, {createdBy: "author"})).toBe(true);
        expect(canManageRecipe("author", "user", {createdBy: "author"})).toBe(true);
        expect(canManageRecipe("someone", "user", {createdBy: "author"})).toBe(false);
        expect(canManageRecipe("x", "admin", {})).toBe(false);
        expect(canManageRecipe(undefined, "user", {})).toBe(false);
    });
});
