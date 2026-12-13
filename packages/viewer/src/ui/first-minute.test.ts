// @vitest-environment happy-dom
// What somebody sees who opens the page for the first time: within seconds
// the two of them are up, talking to each other by name, and he's off round
// the whole home. Played as the page plays it.

import { MANDO_ACTIONS } from "@kimi-mando/shared";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createDirector } from "../characters/director";
import { createThinkFirst } from "../characters/think-first";
import { VISUALS } from "../config/visuals";
import type { WorldUpdate } from "../data/feed";
import { MOCK_DAY } from "../data/mock-script";
import { createMadeUpDay } from "../data/mock-source";
import { createApartment } from "../scene/apartment";
import { createBubbles } from "./bubbles";
import { followWorld } from "./follow-world";
import { createHistoryStore } from "./history-store";

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe("the first minute of the made-up day", () => {
  it("has them both up and talking to each other by name within seconds, and takes him round the home", () => {
    const source = createMadeUpDay(VISUALS);
    const visuals = { ...VISUALS, pictures: { ...VISUALS.pictures, perSecond: 0.01 } };
    const director = createDirector(createApartment(visuals), visuals, { random: () => 0.5 });
    const thinkFirst = createThinkFirst(director);
    const bubbles = createBubbles({ ...director, begins: thinkFirst.begins }, visuals, () => {});
    const history = createHistoryStore(VISUALS.history.limit);
    followWorld(source, history, { director: thinkFirst, bubbles });
    source.start();
    /** When each of them first says something for the other to hear, and what. */
    const lines: Partial<Record<"mando" | "kimi", { at: number; words: string }>> = {};
    const said = (who: "mando" | "kimi"): string | null => {
      const stack = bubbles.group.children.find(({ name }) => name === `${who}Bubbles`) as unknown as { element: HTMLElement; visible: boolean };
      const speech = stack.element.querySelector<HTMLElement>(".speech.aloud");
      return stack.visible && speech && !speech.hidden ? speech.textContent : null;
    };
    /** Everything up to read, over either of them. */
    const toRead = (): string[] =>
      bubbles.group.children.flatMap((anchor) => [...(anchor as unknown as { element: HTMLElement }).element.querySelectorAll<HTMLElement>(".thought, .speech")].filter((each) => !each.hidden).map((each) => each.textContent!));
    const rooms = new Set<string>();
    let quiet = 0;
    let longestQuiet = 0;
    const step = 1 / 10;
    for (let time = 0; time < 60; time += step) {
      vi.advanceTimersByTime(step * 1000);
      director.tick(step);
      bubbles.tick(step);
      expect(director.mando.root.visible && director.kimi.root.visible, `${time}`).toBe(true);
      expect(director.mandoClip, `${time}`).not.toBe("lieDown");
      for (const who of ["mando", "kimi"] as const) {
        const words = said(who);
        if (words) lines[who] ??= { at: time, words };
      }
      // One thing at a time.
      expect(toRead().length, `${time}`).toBeLessThan(2);
      const anything = bubbles.group.children.some(({ visible }) => visible);
      quiet = anything ? 0 : quiet + step;
      longestQuiet = Math.max(longestQuiet, quiet);
      if (director.mandoAt) rooms.add(director.mandoAt);
    }
    source.stop();
    // Hers comes first, then his, each with the other's name in it, so it's plain who's who.
    expect(lines.kimi!.at).toBeLessThan(7);
    expect(lines.kimi!.words).toContain("Mando");
    expect(lines.mando!.at).toBeLessThan(16);
    expect(lines.mando!.words).toContain("Kimi");
    // And never long with no thought or word from either.
    expect(longestQuiet).toBeLessThan(15);
    expect([...rooms].sort()).toEqual(["bedroom", "kitchen", "livingArea"]);
    // The morning before it is in the history, for whoever opens it.
    expect(history.all().some((entry) => entry.kind === "mind" && entry.mind.who === "mando" && entry.mind.outcome === "rejected")).toBe(true);
  }, 300_000);

  it("goes on into the whole day, and comes round to the same moment with the world as it was", () => {
    const source = createMadeUpDay(VISUALS);
    const updates: WorldUpdate[] = [];
    source.subscribe((update) => updates.push(update));
    source.start();
    const seconds = MOCK_DAY.reduce((sum, beat) => sum + (beat.realSeconds ?? VISUALS.mock.secondsPerBeat), VISUALS.mock.opens.firstBeatAfter);
    vi.advanceTimersByTime(seconds * 1000);
    source.stop();
    // The opening, every beat, and the first again.
    expect(updates).toHaveLength(2 + MOCK_DAY.length);
    const started = updates.slice(1, -1).flatMap(({ log }) => log).flatMap((entry) => (entry.kind === "event" && entry.event.type === "actionStarted" ? [entry.event.action] : []));
    const wanted = MOCK_DAY.flatMap((beat) => (beat.who === "mando" && !beat.rejected ? [beat.action] : []));
    expect([...started].sort()).toEqual([...wanted].sort());
    expect(new Set(started).size).toBeLessThanOrEqual(MANDO_ACTIONS.length);
    const [first, again] = [updates[1]!, updates.at(-1)!];
    const day = again.state.time - first.state.time;
    expect(day).toBe(24 * 3_600_000);
    const plain = ({ state }: WorldUpdate): unknown => ({ apartment: state.apartment, help: state.help, items: state.items, coins: state.coins, location: state.mando.location, doing: state.mando.activity, hers: state.kimi.activity?.action });
    expect(plain(again)).toEqual(plain(first));
    for (let index = 1; index < updates.length; index++) expect(updates[index]!.state.time).toBeGreaterThanOrEqual(updates[index - 1]!.state.time);
  });
});
