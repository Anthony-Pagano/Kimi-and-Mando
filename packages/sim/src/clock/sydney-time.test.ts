import { describe, expect, it } from "vitest";
import { nextRentDue, toSydneyTime } from "./sydney-time";

/** Turns an ISO time like "2026-12-20T13:00:00Z" into EpochMs. */
const utc = (iso: string) => Date.parse(iso);

describe("toSydneyTime", () => {
  it("reads Sydney local time", () => {
    // 23:00 UTC Tuesday is 10:00 Wednesday in Sydney (summer time, UTC+11).
    expect(toSydneyTime(utc("2026-12-15T23:00:00Z"))).toMatchObject({
      isoWeekday: 3,
      hour: 10,
      minute: 0,
    });
  });

  it("gives a readable label", () => {
    expect(toSydneyTime(utc("2026-12-20T13:00:00Z")).label).toBe("Mon 21 Dec 00:00");
  });
});

describe("nextRentDue", () => {
  it("finds the next Monday 00:00 in summer time (AEDT)", () => {
    expect(nextRentDue(utc("2026-12-15T23:00:00Z"))).toBe(utc("2026-12-20T13:00:00Z"));
  });

  it("finds Monday 00:00 across the April change to standard time", () => {
    // Clocks go back on Sunday 4 April 2027; Monday midnight is then UTC+10.
    expect(nextRentDue(utc("2027-04-02T23:00:00Z"))).toBe(utc("2027-04-04T14:00:00Z"));
  });

  it("finds Monday 00:00 across the October change to summer time", () => {
    // Clocks go forward on Sunday 3 October 2027; Monday midnight is then UTC+11.
    expect(nextRentDue(utc("2027-10-01T23:00:00Z"))).toBe(utc("2027-10-03T13:00:00Z"));
  });

  it("at exactly the deadline, the next one is a week later", () => {
    expect(nextRentDue(utc("2026-12-20T13:00:00Z"))).toBe(utc("2026-12-27T13:00:00Z"));
  });

  it("a minute before the deadline, it's that same deadline", () => {
    expect(nextRentDue(utc("2026-12-20T12:59:00Z"))).toBe(utc("2026-12-20T13:00:00Z"));
  });
});
