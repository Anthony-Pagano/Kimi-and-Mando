// The light of the time of day: the sun or moon, the soft light from
// everywhere and the window's glass, all from the shown game time and nothing
// else, so the same time always looks the same. The beach behind the home
// (beach.ts) goes by the time the light is at, so the two always agree.
// The looks and their hours are in the config (`DAYLIGHT`). The lamps are
// furniture, switched with the rest of it (characters/room-now.ts).

import type { EpochMs } from "@kimi-mando/shared";
import { Color, Mesh, type BufferGeometry, type MeshStandardMaterial } from "three";
import type { LightLook, Visuals } from "../config/visuals";
import type { Apartment } from "./apartment";
import type { Stage } from "./create-stage";

/** Reads the clock in Sydney. Kept: making one is slow, and it's used every frame. */
const clocks = new Map<string, Intl.DateTimeFormat>();

const QUARTER_MS = 900_000;
/** What the clock said at the start of each quarter of an hour asked for lately. Clocks only ever jump (to summer time and back) between two of those, so the rest of one is counted on from there: asking the clock takes a while, and it's done a few times a frame. */
const quarters = new Map<string, number>();

/** The hours since midnight on the clock in a time zone: 18.5 = 18:30. */
export function hourOf(time: EpochMs, timeZone: string): number {
  const start = Math.floor(time / QUARTER_MS) * QUARTER_MS;
  const key = `${timeZone} ${start}`;
  const known = quarters.get(key) ?? askClock(start, timeZone);
  if (quarters.size > 100) quarters.clear();
  quarters.set(key, known);
  return known + Math.floor((time - start) / 1000) / 3600;
}

function askClock(time: EpochMs, timeZone: string): number {
  const clock = clocks.get(timeZone) ?? new Intl.DateTimeFormat("en-AU", { timeZone, hour: "numeric", minute: "numeric", second: "numeric", hourCycle: "h23" });
  clocks.set(timeZone, clock);
  const [hour, minute, second] = clock.format(time).split(":").map(Number);
  return hour! + minute! / 60 + second! / 3600;
}

/** The two looks an hour of the clock is between, and how far it is from the first to the second (0 to 1). */
export function lookAtHour(hour: number, { daylight }: Visuals): { readonly from: LightLook; readonly to: LightLook; readonly share: number } {
  const next = daylight.findIndex((each) => each.hour > hour);
  // Before the first hour, or after the last, it's on its way from the last to the first, over midnight.
  const to = daylight[next === -1 ? 0 : next]!;
  const from = daylight[next <= 0 ? daylight.length - 1 : next - 1]!;
  const length = (to.hour - from.hour + 24) % 24;
  return { from: from.look, to: to.look, share: ((hour - from.hour + 24) % 24) / length };
}

/** The same for a time. */
export const lookAt = (time: EpochMs, visuals: Visuals): ReturnType<typeof lookAtHour> => lookAtHour(hourOf(time, visuals.history.timeZone), visuals);

/** A number part of the way from one to another. */
export const between = (from: number, to: number, share: number): number => from + (to - from) * share;

/** How far the lamps are on at a time, from 0 (off) to 1. */
export function lampsAt(time: EpochMs, visuals: Visuals): number {
  const { from, to, share } = lookAt(time, visuals);
  return between(from.lamps, to.lamps, share);
}

export interface Daylight {
  /** The time the light is at: the shown time, or a moment on its way there. Null before there is one. */
  readonly at: EpochMs | null;
  /**
   * Lights the home for this time (call every frame, with the seconds since
   * the last): if time has jumped ahead, it goes over to it gently. Left out,
   * or the first time, it's there at once. Null, before the world has said
   * what time it is, changes nothing.
   */
  show(time: EpochMs | null, seconds?: number): void;
  /** The visitor has gone to another moment: the next time shown is there at once. */
  startOver(): void;
}

export function createDaylight({ hemisphere, key }: Stage, apartment: Apartment, visuals: Visuals): Daylight {
  // The window's glass is its part that glows.
  const glass = apartment.furniture.window!.children
    .filter((each): each is Mesh<BufferGeometry, MeshStandardMaterial> => each instanceof Mesh)
    .map(({ material }) => material)
    .filter((material) => material.emissive.getHex() !== 0);
  const end = new Color();
  /** Puts a colour part of the way from one to another. */
  const blend = (color: Color, from: string, to: string, share: number): Color => color.set(from).lerp(end.set(to), share);
  /** The time the light is at: it may still be on its way to the real one. */
  let shown: EpochMs | null = null;

  /** Where the light should be after `seconds` more, on its way to `time`. */
  function onTheWay(time: EpochMs, seconds: number): EpochMs {
    const { rate, mostHours } = visuals.daylightCatchUp;
    const gap = shown === null ? -1 : time - shown;
    // Under a (game) second, it's there.
    if (gap < 1000 || gap > mostHours * 3_600_000) return time;
    return time - gap * Math.exp(-rate * seconds);
  }

  return {
    startOver: () => void (shown = null),
    get at() {
      return shown;
    },
    show(time, seconds = Infinity) {
      if (time === null || time === shown) return;
      shown = onTheWay(time, seconds);
      const { from, to, share } = lookAt(shown, visuals);
      blend(hemisphere.color, from.sky, to.sky, share);
      blend(hemisphere.groundColor, from.ground, to.ground, share);
      hemisphere.intensity = between(from.soft, to.soft, share);
      blend(key.color, from.main, to.main, share);
      key.intensity = between(from.strength, to.strength, share);
      key.position.set(between(from.from[0], to.from[0], share), between(from.from[1], to.from[1], share), between(from.from[2], to.from[2], share));
      for (const material of glass) material.emissive.copy(blend(material.color, from.window, to.window, share));
    },
  };
}
