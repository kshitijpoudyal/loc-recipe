import {readFileSync} from "node:fs";
import {describe, expect, it} from "vitest";
import {canManageRecipe, isAdminUser, userRole} from "./roles";

const rules = readFileSync("firestore.rules", "utf8");
const superadmins = /function isSuperadmin\(\) \{ return isUser\('(\w+)'\)/.exec(rules)!.slice(1);
const admins = [.../function isAdmin\(\) \{([\s\S]*?)\]\)/.exec(rules)![1].matchAll(/'(\w+)'/g)].map(m => m[1]);

describe("roles", () => {
    it("match the accounts the database rules allow", () => {
        expect(superadmins.map(userRole)).toEqual(["superadmin"]);
        expect(admins.map(userRole)).toEqual(["admin", "admin"]);
    });

    it("treat everyone else as a user", () => {
        for (const uid of ["someone", "", null, undefined, "fYuhY5ZiduetO4dt73VU1RElYiV2"]) {
            expect(userRole(uid)).toBe("user");
            expect(isAdminUser(uid)).toBe(false);
        }
    });

    it("let admins manage every recipe and users only their own", () => {
        for (const uid of [...superadmins, ...admins]) expect(canManageRecipe(uid, {createdBy: "author"})).toBe(true);
        expect(canManageRecipe("author", {createdBy: "author"})).toBe(true);
        expect(canManageRecipe("someone", {createdBy: "author"})).toBe(false);
        expect(canManageRecipe(undefined, {})).toBe(false);
    });
});
