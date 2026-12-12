// The beach behind the home: what could go wrong with where things are in it,
// and when. How it's drawn (beach.glsl) needs a graphics card, so that's
// checked by eye.

import { Color, LinearSRGBColorSpace, type Vector4 } from "three";
import { describe, expect, it } from "vitest";
import { VISUALS } from "../config/visuals";
import pageCode from "../main.ts?raw";
import picture from "./beach.glsl?raw";
import { beachPlaces, createBeach, moonAt, smallClouds, sunAt, type Beach } from "./beach";
import { topCorners } from "./cloud";
import { createStage } from "./create-stage";

const MIDNIGHT = Date.parse("2026-12-09T00:00:00+11:00");
const at = (hour: number): number => MIDNIGHT + hour * 3_600_000;
const WINDOWS = [[1440, 810], [1280, 720], [844, 390], [768, 1024], [390, 844]] as const;
const WIDE = { width: 1440, height: 810, ratio: 1 };

const made = (calm = false): { beach: Beach; stage: ReturnType<typeof createStage> } => {
  const stage = createStage(VISUALS);
  return { stage, beach: createBeach(stage, VISUALS, () => calm) };
};
/** Everything the graphics card is told, as plain numbers. */
const told = ({ picture }: Beach): Record<string, number[]> =>
  Object.fromEntries(Object.entries(picture.material.uniforms).map(([name, { value }]) => [name, [value].flat().flatMap((each: number | Vector4) => (typeof each === "number" ? [each] : each.toArray()))]));

describe("the beach behind the home", () => {
  it.each(WINDOWS)("has the sky over the sea over the sand in a window of %i by %i", (width, height) => {
    const { sky, shore } = beachPlaces(width, height, VISUALS);
    expect(sky).toBeGreaterThan(height * 0.2);
    expect(shore).toBeGreaterThan(sky + 15);
    expect(shore).toBeLessThan(height / 2);
  });

  it.each(WINDOWS)("keeps the sun and the moon to the left, where the home's light comes from, in a window of %i by %i", (width, height) => {
    const places = beachPlaces(width, height, VISUALS);
    for (let hour = 0; hour < 24; hour += 0.25) {
      const sun = sunAt(hour, places, width, VISUALS);
      const moon = moonAt(hour, places, width, VISUALS);
      // While the sun is out over the sea, it's at most in the middle, behind the home.
      if (sun && sun.y < places.sky) expect(sun.x, `${hour}`).toBeLessThan(width * 0.56);
      if (moon) expect(moon.x, `${hour}`).toBeLessThan(width * 0.45);
      for (const each of [sun, moon]) if (each) expect(each.y - each.radius).toBeGreaterThan(0);
    }
    for (const { look } of VISUALS.daylight) expect(look.from[0]).toBeLessThan(0);
  });

  it("has the sun up by day, the moon at night, and neither stops in mid-air", () => {
    const places = beachPlaces(1440, 810, VISUALS);
    const sun = (hour: number) => sunAt(hour, places, 1440, VISUALS);
    const moon = (hour: number) => moonAt(hour, places, 1440, VISUALS);
    for (const hour of [7, 12, 18.5]) expect(sun(hour)!.y - sun(hour)!.radius).toBeLessThan(places.sky);
    for (const hour of [21, 24, 3]) {
      expect(sun(hour)).toBeNull();
      expect(moon(hour)!.y).toBeLessThan(places.sky);
    }
    // As each comes or goes it's wholly under the skyline; the moon comes while there's none of it to see yet.
    const [up, down] = VISUALS.beach.sun.hours as [number, number];
    for (const hour of [up, down - 1e-6]) expect(sun(hour)!.y - sun(hour)!.radius).toBeCloseTo(places.sky, 1);
    expect(moon(VISUALS.beach.moon.hours[1]! - 24 - 1e-6)!.y).toBeGreaterThan(places.sky);
    const { beach } = made();
    beach.show(at(VISUALS.beach.moon.hours[0]!), 0, WIDE, false);
    expect(told(beach).moonAt![3]).toBe(0);
  });

  it("has the sun pass under his needs, not behind them", () => {
    const places = beachPlaces(1440, 810, VISUALS);
    for (let hour = 5.5; hour < 20; hour += 0.1) {
      for (const each of [sunAt(hour, places, 1440, VISUALS), moonAt(hour + 12, places, 1440, VISUALS)]) {
        if (!each) continue;
        // From its middle to the nearest point of the corner with his needs.
        const gap = Math.hypot(Math.max(0, each.x - 293), Math.max(0, each.y - topCorners(1440, VISUALS).needs.foot));
        expect(gap, `${hour}`).toBeGreaterThan(each.radius);
      }
    }
    // On a phone held upright they reach all the way across.
    const phone = beachPlaces(390, 844, VISUALS);
    expect(sunAt(12.75, phone, 390, VISUALS)!.y - phone.radius).toBeGreaterThan(topCorners(390, VISUALS).needs.foot);
  });

  it.each(WINDOWS)("has the small clouds over the sea all the time, in a window of %i by %i", (width, height) => {
    const places = beachPlaces(width, height, VISUALS);
    for (let seconds = 0; seconds < 4000; seconds += 37) {
      for (const { x, y, half } of smallClouds(seconds, places, width, VISUALS)) {
        expect(y).toBeLessThan(places.sky);
        expect(y - half * 0.75).toBeGreaterThan(0);
        expect(x).toBeGreaterThanOrEqual(-half);
        expect(x).toBeLessThanOrEqual(width + half);
      }
    }
  });

  it("has the small clouds make way for the one he's in, gently, and come back", () => {
    const { beach } = made();
    const { his } = beachPlaces(1440, 810, VISUALS);
    const strengths = (): number[] => {
      const { clouds } = told(beach);
      return VISUALS.beach.clouds.map((_, index) => clouds![index * 4 + 3]!);
    };
    const near = (): boolean[] => VISUALS.beach.clouds.map((_, index) => told(beach).clouds![index * 4]! > his.from && told(beach).clouds![index * 4]! < his.to);
    beach.show(at(12), 0, WIDE, false);
    expect(new Set(strengths())).toEqual(new Set([VISUALS.beach.cloudStrength]));
    expect(near()).toContain(true);
    let before = strengths();
    for (let frame = 0; frame < 90; frame++) {
      beach.show(at(12), 1 / 30, WIDE, true);
      strengths().forEach((value, index) => expect(Math.abs(value - before[index]!)).toBeLessThan(0.05));
      before = strengths();
    }
    near().forEach((is, index) => is && expect(strengths()[index]).toBeCloseTo(0));
    for (let frame = 0; frame < 90; frame++) beach.show(at(12), 1 / 30, WIDE, false);
    expect(Math.min(...strengths())).toBeCloseTo(VISUALS.beach.cloudStrength);
    // Opened with him out already: they're gone at once.
    const late = made().beach;
    late.show(at(12), 0, WIDE, true);
    expect(Math.min(...VISUALS.beach.clouds.map((_, index) => told(late).clouds![index * 4 + 3]!))).toBe(0);
  });

  it("drifts by real seconds, however fast game time runs, and never jumps", () => {
    const [slow, fast] = [made().beach, made().beach];
    const drifting = ["clouds", "boatAt", "wave", "twinkle"];
    for (let frame = 0; frame < 300; frame++) {
      slow.show(at(12), 1 / 60, WIDE, false);
      fast.show(at(12 + frame * 0.1), 1 / 60, WIDE, false);
    }
    for (const name of drifting) expect(told(fast)[name]).toEqual(told(slow)[name]);
    // A whole day in 48 seconds: nothing of the sky changes much from one frame to the next.
    let before: Record<string, number[]> | null = null;
    for (let frame = 0; frame < 48 * 30; frame++) {
      fast.show(at(frame / 60), 1 / 30, WIDE, false);
      const now = told(fast);
      if (before) {
        for (const name of ["top", "middle", "low", "sea", "sand", "stars"]) now[name]!.forEach((value, index) => expect(Math.abs(value - before![name]![index]!), name).toBeLessThan(0.03));
        for (const name of ["sunAt", "moonAt"]) if (now[name]![3]! > 0 && before[name]![3]! > 0) expect(Math.hypot(now[name]![0]! - before[name]![0]!, now[name]![1]! - before[name]![1]!)).toBeLessThan(5);
      }
      before = now;
    }
  });

  it("stands still for someone who asked for less motion, but for the time of day", () => {
    const { beach } = made(true);
    beach.show(at(12), 1 / 30, WIDE, false);
    const before = told(beach);
    for (let frame = 0; frame < 300; frame++) beach.show(at(12), 1 / 30, WIDE, false);
    expect(told(beach)).toEqual(before);
    beach.show(at(21), 1 / 30, WIDE, false);
    expect(told(beach).stars).toEqual([1]);
  });

  it("looks the same on every page and every day at the same time", () => {
    const [one, other] = [made(), made()];
    one.beach.show(at(3), 0, WIDE, false);
    one.beach.show(at(18), 5, WIDE, false);
    other.beach.show(at(18 + 24), 5, WIDE, false);
    expect(told(one.beach)).toEqual(told(other.beach));
    expect(pageCode + picture).not.toMatch(/random|sin\([^)]*\) \* \d{3}/);
  });

  it("has the config's colours, the shadows on the sand too, and is at noon until the time is known", () => {
    const { beach, stage } = made();
    beach.show(null, 0, WIDE, false);
    const noon = told(beach);
    beach.show(at(12), 0, WIDE, false);
    expect(told(beach)).toEqual(noon);
    const look = VISUALS.daylight.find(({ hour }) => hour === 8.5)!.look.beach;
    expect(beach.picture.material.uniforms.sand!.value).toEqual(new Color().setStyle(look.sand, LinearSRGBColorSpace));
    expect(stage.floor.material.color).toEqual(new Color(look.shadow));
    expect(stage.floor.material.opacity).toBe(look.shade);
  });

  it("is drawn after the home and before his cloud, and hides nothing", () => {
    const { beach, stage } = made();
    const { material, renderOrder, frustumCulled } = beach.picture;
    expect(stage.scene.children).toContain(beach.picture);
    expect([material.depthWrite, material.depthTest, material.transparent, frustumCulled]).toEqual([false, true, false, false]);
    expect(renderOrder).toBeGreaterThan(0);
    // As far off as can be.
    expect(material.vertexShader).toContain("vec4(position.xy, 1.0, 1.0)");
    // 2 triangles.
    expect(beach.picture.geometry.index!.count).toBe(6);
  });

  it("gives the graphics card everything the picture asks for", () => {
    const asked = [...picture.matchAll(/^uniform \w+ ([^;]+);/gm)].flatMap(([, names]) => names!.split(",").map((name) => name.trim().replace(/\[.*/, "")));
    expect(asked.toSorted()).toEqual(Object.keys(made().beach.picture.material.uniforms).toSorted());
  });

  it("fits a window that changes its size", () => {
    const [turned, fresh] = [made().beach, made().beach];
    turned.show(at(12), 0, { width: 390, height: 844, ratio: 2 }, false);
    turned.show(at(12), 0, WIDE, false);
    fresh.show(at(12), 0, WIDE, false);
    expect(told(turned)).toEqual(told(fresh));
  });

  it("is on the real page, at the time the home's light is at", () => {
    // main.ts can't run in a test (it draws), so this only reads it.
    expect(pageCode).toContain("beach.show(daylight.at, seconds,");
    expect(pageCode).toContain("prefers-reduced-motion: reduce");
  });
});
