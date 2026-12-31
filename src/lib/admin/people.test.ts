import {describe, expect, it} from "vitest";
import {addDay, daysInWindow, latest, parseDay, statusOf} from "./people";

const now = Date.parse("2026-12-31T18:00:00Z");

describe("days of use", () => {
    it("accepts the person's own date, a day either side of UTC", () => {
        for (const day of ["2026-12-30", "2026-12-31", "2027-01-01"]) expect(parseDay(day, now)).toBe(day);
        for (const bad of ["2026-12-28", "2027-01-05", "2026-13-01", "today", 5, null]) expect(parseDay(bad, now)).toBeNull();
    });
    it("counts a day once and keeps 90 days", () => {
        expect(addDay(["2026-12-31"], "2026-12-31")).toEqual(["2026-12-31"]);
        expect(addDay(["2026-10-02", "2026-10-03"], "2026-12-31")).toEqual(["2026-10-03", "2026-12-31"]);
    });
    it("counts the last 30 days, today included", () => {
        expect(daysInWindow(["2026-12-01", "2026-12-02", "2026-12-31"], now)).toBe(2);
        expect(daysInWindow([], now)).toBe(0);
    });
});

describe("status", () => {
    it("uses the latest sign of use", () => {
        expect(latest("Tue, 01 Dec 2026 10:00:00 GMT", null, "2026-12-05T09:00:00Z", "")).toBe("2026-12-05T09:00:00.000Z");
        expect(latest(null, undefined)).toBeNull();
    });
    it("is active within 30 days, quiet after or if never used, and disabled first of all", () => {
        expect(statusOf(false, "2026-12-05T00:00:00Z", now)).toBe("active");
        expect(statusOf(false, "2026-11-30T00:00:00Z", now)).toBe("quiet");
        expect(statusOf(false, null, now)).toBe("quiet");
        expect(statusOf(true, "2026-12-31T00:00:00Z", now)).toBe("disabled");
    });
});
