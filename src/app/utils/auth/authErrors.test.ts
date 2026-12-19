import {describe, expect, it} from "vitest";
import {authErrorMessage, validateNewPassword} from "./authErrors";

describe("authErrorMessage", () => {
    it("stays silent when the person closes the Google window", () => {
        expect(authErrorMessage({code: "auth/popup-closed-by-user"}, "google")).toBeNull();
        expect(authErrorMessage({code: "auth/cancelled-popup-request"}, "google")).toBeNull();
    });
    it("gives one message for every wrong-credential code", () => {
        const a = authErrorMessage({code: "auth/invalid-credential"}, "login");
        expect(authErrorMessage({code: "auth/wrong-password"}, "login")).toBe(a);
        expect(authErrorMessage({code: "auth/user-not-found"}, "login")).toBe(a);
    });
    it("never leaks raw codes or console hints", () => {
        for (const code of ["auth/unauthorized-domain", "auth/internal-error", undefined]) {
            for (const action of ["login", "register", "reset", "google"] as const) {
                const msg = authErrorMessage(code ? {code} : new Error("x"), action) ?? "";
                expect(msg).not.toMatch(/auth\/|Firebase|Console/i);
            }
        }
    });
});

describe("validateNewPassword", () => {
    it("checks length, mix and match", () => {
        expect(validateNewPassword("short1", "short1")).toMatch(/8 characters/);
        expect(validateNewPassword("allletters", "allletters")).toMatch(/letter and one number/);
        expect(validateNewPassword("letters123", "letters124")).toMatch(/do not match/);
        expect(validateNewPassword("letters123", "letters123")).toBeNull();
    });
});
