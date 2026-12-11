import { describe, expect, it, vi } from "vitest";
import { DIALS } from "../config/dials";
import { nextRentDue, sydneyDate, toSydneyTime } from "./sydney-time";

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

describe("safety checks", () => {
  it("tests run in a time zone other than Sydney's", () => {
    // If tests ran on Sydney time, code that wrongly used the computer's own
    // clock would still pass. vitest.config.ts sets a foreign time zone.
    expect(new Intl.DateTimeFormat().resolvedOptions().timeZone).not.toBe(DIALS.time.timeZone);
  });

  it("doesn't depend on how Intl spells weekday names", () => {
    // Some locale data spells Tuesday "Tues". The weekday must come from the date itself.
    const real = Intl.DateTimeFormat.prototype.formatToParts;
    const spy = vi
      .spyOn(Intl.DateTimeFormat.prototype, "formatToParts")
      .mockImplementation(function (this: Intl.DateTimeFormat, date) {
        return real
          .call(this, date)
          .map((p) => (p.type === "weekday" ? { ...p, value: p.value + "s" } : p));
      });
    try {
      // 15 Dec 2026 23:00 UTC is Wednesday 10:00 in Sydney.
      expect(toSydneyTime(utc("2026-12-15T23:00:00Z")).isoWeekday).toBe(3);
      expect(nextRentDue(utc("2026-12-15T23:00:00Z"))).toBe(utc("2026-12-20T13:00:00Z"));
    } finally {
      spy.mockRestore();
    }
  });
});

describe("sydneyDate", () => {
  it("is the Sydney calendar date, changing at Sydney midnight", () => {
    expect(sydneyDate(Date.parse("2026-12-15T21:00:00Z"))).toBe("2026-12-16"); // Wed 08:00
    expect(sydneyDate(Date.parse("2026-12-16T12:59:00Z"))).toBe("2026-12-16"); // Wed 23:59
    expect(sydneyDate(Date.parse("2026-12-16T13:00:00Z"))).toBe("2026-12-17"); // Thu 00:00
  });

  it("changes at midnight on the days the clocks change", () => {
    // Daylight saving starts Sun 4 Oct 2026 (midnight still +10) and ends Sun 4 Apr 2027 (the next midnight is +10).
    expect(sydneyDate(Date.parse("2026-10-03T13:59:00Z"))).toBe("2026-10-03");
    expect(sydneyDate(Date.parse("2026-10-03T14:00:00Z"))).toBe("2026-10-04");
    expect(sydneyDate(Date.parse("2027-04-04T13:59:00Z"))).toBe("2027-04-04");
    expect(sydneyDate(Date.parse("2027-04-04T14:00:00Z"))).toBe("2027-04-05");
  });
});
