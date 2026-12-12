// The light goes by the shown game time and nothing else.

import { Color, Vector3, type Mesh, type MeshStandardMaterial } from "three";
import { beforeEach, describe, expect, it } from "vitest";
import { VISUALS } from "../config/visuals";
import { createApartment } from "./apartment";
import { createStage, type Stage } from "./create-stage";
import pageCode from "../main.ts?raw";
import { createDaylight, hourOf, lampsAt, lookAt, type Daylight } from "./daylight";

const MIDNIGHT = Date.parse("2026-12-09T00:00:00+11:00");
const at = (hour: number): number => MIDNIGHT + hour * 3_600_000;

const apartment = createApartment(VISUALS);
let stage: Stage;
let daylight: Daylight;
beforeEach(() => {
  stage = createStage(VISUALS);
  daylight = createDaylight(stage, apartment, VISUALS);
});
/** Everything about the light, as plain numbers. */
const light = (of: Stage = stage): number[] => [
  ...of.hemisphere.color.toArray(),
  ...of.hemisphere.groundColor.toArray(),
  of.hemisphere.intensity,
  ...of.key.color.toArray(),
  of.key.intensity,
  ...of.key.position.toArray(),
];
const lightAt = (hour: number): number[] => {
  daylight.show(at(hour));
  return light();
};

describe("the light of the time of day", () => {
  it("goes by the clock in Sydney, in summer and winter time", () => {
    expect(hourOf(at(18.5), "Australia/Sydney")).toBeCloseTo(18.5);
    expect(hourOf(Date.parse("2026-07-01T07:15:00+10:00"), "Australia/Sydney")).toBeCloseTo(7.25);
    expect(hourOf(at(0), "Australia/Sydney")).toBe(0);
  });

  it("says what the clock says at every moment, also as summer time begins and ends", () => {
    const clock = new Intl.DateTimeFormat("en-AU", { timeZone: "Australia/Sydney", hour: "numeric", minute: "numeric", second: "numeric", hourCycle: "h23" });
    for (const day of ["2026-04-04T12:00:00Z", "2026-10-03T12:00:00Z"]) {
      for (let minute = 0; minute < 24 * 60; minute += 1.37) {
        const time = Date.parse(day) + minute * 60_000;
        const [hours, minutes, seconds] = clock.format(time).split(":").map(Number);
        expect(hourOf(time, "Australia/Sydney")).toBeCloseTo(hours! + minutes! / 60 + seconds! / 3600, 9);
      }
    }
  });

  it("is the plain day look from 08:30 to 16:30", () => {
    const day = light(createStage(VISUALS));
    for (const hour of [8.5, 12, 16.5]) lightAt(hour).forEach((value, index) => expect(value, `${hour}`).toBeCloseTo(day[index]!));
  });

  it("is the same at the same time, whatever was shown before, on any day", () => {
    const evening = lightAt(18.5);
    lightAt(3);
    expect(lightAt(18.5)).toEqual(evening);
    expect(lightAt(24 + 18.5)).toEqual(evening);
  });

  it("doesn't change at midnight, and never jumps", () => {
    const night = lightAt(23.99);
    for (const hour of [24, 24.01, 20, 27, 29.5]) lightAt(hour).forEach((value, index) => expect(value, `${hour}`).toBeCloseTo(night[index]!));
    // A minute at a time, right through a day: no colour, strength or place changes by more than a little.
    let before = lightAt(0);
    for (let minute = 1; minute <= 24 * 60; minute++) {
      const now = lightAt(minute / 60);
      expect(Math.max(...now.map((value, index) => Math.abs(value - before[index]!)))).toBeLessThan(0.07);
      before = now;
    }
  });

  it("lights the lamps as it gets dark, and puts them out by morning", () => {
    const lamps = (hour: number): number => lampsAt(at(hour), VISUALS);
    expect([6.5, 12, 16.5].map(lamps)).toEqual([0, 0, 0]);
    expect(lamps(17.5)).toBeCloseTo(0.3);
    expect(lamps(18.5)).toBeCloseTo(0.6);
    expect([20, 24, 29.5].map(lamps)).toEqual([1, 1, 1]);
  });

  it("reaches every corner of the home with its shadows, wherever the sun is", () => {
    for (const { look } of VISUALS.daylight) {
      stage.key.position.set(...look.from);
      stage.key.updateMatrixWorld();
      stage.key.shadow.updateMatrices(stage.key);
      for (const { from, to, height } of VISUALS.apartment.walls) {
        for (const [x, z] of [from, to]) {
          const { x: across, y: up, z: deep } = new Vector3(x, height, z).applyMatrix4(stage.key.shadow.matrix);
          for (const share of [across, up, deep]) expect(Math.abs(share - 0.5)).toBeLessThan(0.5);
        }
      }
    }
  });

  it("goes over to a new time in about two seconds, rather than in one frame", () => {
    const FRAME = 1 / 30;
    const strength = (hour: number): number => lightAt(hour)[6]!;
    const [afternoon, evening] = [strength(16.5), strength(18.5)];
    // The first time it's shown at once; then time jumps, as on the made-up day.
    const { daylight: fresh, stage: home } = (() => {
      const stage = createStage(VISUALS);
      return { stage, daylight: createDaylight(stage, apartment, VISUALS) };
    })();
    fresh.show(at(16.5), FRAME);
    expect(home.hemisphere.intensity).toBeCloseTo(afternoon);
    const seen: number[] = [afternoon];
    for (let t = 0; t < 4; t += FRAME) {
      fresh.show(at(18.5), FRAME);
      seen.push(home.hemisphere.intensity);
    }
    const steps = seen.slice(1).map((value, index) => Math.abs(value - seen[index]!));
    const whole = Math.abs(evening - afternoon);
    expect(Math.max(...steps)).toBeLessThan(whole * 0.15);
    const share = (seconds: number): number => Math.abs(seen[Math.round(seconds / FRAME)]! - afternoon) / whole;
    expect(share(0.5)).toBeLessThan(0.7);
    expect(share(2)).toBeGreaterThan(0.9);
    expect(share(4)).toBeGreaterThan(0.99);
    fresh.show(null, FRAME);
    expect(home.hemisphere.intensity).toBe(seen.at(-1));
  });

  it("goes straight to a time that's earlier, or more than half a day on", () => {
    for (const [from, to] of [[18.5, 12], [12, 12 + 13]] as const) {
      const wanted = lightAt(to);
      daylight.show(at(from));
      daylight.show(at(to), 1 / 30);
      expect(light()).toEqual(wanted);
    }
  });

  it("colours the window's glass: pale by day, dark by night", () => {
    const glass = (): string[] =>
      apartment.furniture.window!.children
        .map((each) => ((each as Mesh).material as MeshStandardMaterial).emissive.getHexString())
        .filter((color) => color !== "000000");
    for (const hour of [12, 23]) {
      daylight.show(at(hour));
      const { from } = lookAt(at(hour), VISUALS);
      expect(glass()).toEqual([new Color(from.window).getHexString()]);
    }
  });

  it("is shown on the real page, at the time the characters are shown at", () => {
    // main.ts can't run in a test (it draws), so this only reads it.
    expect(pageCode).toContain("daylight.show(director.time, seconds);");
  });

  it("leaves the light alone until the world has said what time it is", () => {
    const before = light();
    daylight.show(null);
    expect(light()).toEqual(before);
  });
});

describe("the light, when the visitor goes to another moment", () => {
  it("is there at once, also a little later the same day, where it would glide otherwise", () => {
    const later = lightAt(18.5);
    lightAt(17.5);
    daylight.show(at(18.5), 1 / 30);
    expect(light()).not.toEqual(later);
    lightAt(17.5);
    daylight.startOver();
    daylight.show(at(18.5), 1 / 30);
    expect(light()).toEqual(later);
  });
});
