// @vitest-environment happy-dom
// A page nobody could see for a while starts afresh; a quick look at another tab changes nothing.

import { describe, expect, it } from "vitest";
import { onBack } from "./away";

function setUp() {
  const page = new EventTarget() as EventTarget & { hidden: boolean };
  page.hidden = false;
  const real = { now: 5000 };
  let times = 0;
  onBack(page, 30, () => times++, () => real.now);
  const turn = (hidden: boolean, seconds: number): void => {
    real.now += seconds * 1000;
    page.hidden = hidden;
    page.dispatchEvent(new Event("visibilitychange"));
  };
  return { turn, times: () => times };
}

describe("coming back to the page", () => {
  it("tells once it has been out of sight long enough, each time", () => {
    const { turn, times } = setUp();
    turn(true, 100);
    expect(times()).toBe(0);
    turn(false, 30);
    expect(times()).toBe(1);
    turn(true, 1);
    turn(false, 600);
    expect(times()).toBe(2);
  });

  it("says nothing after a short while, however long it was in sight before", () => {
    const { turn, times } = setUp();
    turn(true, 1000);
    turn(false, 29);
    expect(times()).toBe(0);
  });
});
