import { createWorld } from "@kimi-mando/sim";
import { describe, expect, it } from "vitest";
import { whenValues } from "./common";

const until = (iso: string) => whenValues(createWorld(Date.parse(iso))).time_until_rent;

describe("time until rent", () => {
  it("never rounds up: what's left is at least what it says", () => {
    expect(until("2026-12-15T21:00:00Z")).toBe("4 days and 16 hours"); // Wed 08:00
    expect(until("2026-12-16T09:10:00Z")).toBe("4 days and 3 hours"); // Wed 20:10: 4 days 3 h 50 min left
    expect(until("2026-12-20T11:00:00Z")).toBe("2 hours"); // Sun 22:00
  });

  it("in the last day, gives hours and minutes, so a late grind can't look like it fits", () => {
    expect(until("2026-12-20T11:20:00Z")).toBe("1 hour and 40 minutes"); // Sun 22:20
    expect(until("2026-12-20T12:35:00Z")).toBe("25 minutes"); // Sun 23:35
    expect(until("2026-12-19T23:55:00Z")).toBe("13 hours and 5 minutes"); // Sun 10:55
  });
});
