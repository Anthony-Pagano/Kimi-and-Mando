import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { VISUALS, type SampleItem } from "../config/visuals";
import type { WorldUpdate } from "./feed";
import { createLookBack } from "./look-back";
import { itemEvents, workshopAt } from "./mock-items";
import { createMadeUpDay } from "./mock-source";

const at = (clock: string): number => Date.parse(`2026-12-09T${clock}:00+11:00`);
const sample = (words: string, place: number, asked: string, here: string): SampleItem => ({ hobby: "chess", level: 2, words, price: 10, place, askedAt: `2026-12-09T${asked}:00+11:00`, hereAt: `2026-12-09T${here}:00+11:00`, parts: [] });
const SAMPLES = [sample("a board", 1, "08:00", "09:00"), sample("a better board", 1, "10:00", "12:00"), sample("a lamp", 0, "08:30", "11:00")];
const shown = (time: number): string[] => workshopAt(SAMPLES, time).items.map(({ words }) => words);

describe("the made-up day's things for his hobbies", () => {
  it("are in the flat from when they came, the newest in each place", () => {
    expect(shown(at("08:59"))).toEqual([]);
    expect(shown(at("09:00"))).toEqual(["a board"]);
    expect(shown(at("11:30"))).toEqual(["a board", "a lamp"]);
    expect(shown(at("12:00"))).toEqual(["a better board", "a lamp"]);
    expect(workshopAt(SAMPLES, at("09:00")).items[0]).toEqual({ hobby: "chess", level: 2, words: "a board", price: 10, place: 1, askedAt: at("08:00"), hereAt: at("09:00"), state: "here" });
  });

  it("are told of as he asks for them and as they come, in order, each once", () => {
    const told = (after: string, until: string) => itemEvents(SAMPLES, at(after), at(until)).map((event) => [event.type, "words" in event && event.words]);
    expect(told("08:00", "09:00")).toEqual([["itemAsked", "a lamp"], ["itemArrived", "a board"]]);
    expect(told("09:00", "09:30")).toEqual([]);
    expect(itemEvents(SAMPLES, at("07:59"), at("08:00"))).toEqual([{ type: "itemAsked", at: at("08:00"), hobby: "chess", level: 2, words: "a board", price: 10 }]);
    expect(itemEvents(SAMPLES, at("08:59"), at("09:00"))).toEqual([{ type: "itemArrived", at: at("09:00"), hobby: "chess", level: 2, words: "a board" }]);
  });
});

describe("the made-up day", () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => void vi.useRealTimers());
  const hobbies = ({ state }: Pick<WorldUpdate, "state">): string[] => (state.workshop?.items ?? []).map(({ hobby, level }) => `${hobby} ${level}`);

  it("opens with one, gets more as it goes on, and knows what was there when someone looks back", () => {
    const source = createLookBack(createMadeUpDay(VISUALS), { hours: 24, historyLimit: 500 });
    let latest!: WorldUpdate;
    let told = 0;
    source.subscribe((update) => {
      latest = update;
      told += update.log.filter((entry) => entry.kind === "event" && entry.event.type === "itemArrived").length;
    });
    source.start();
    expect(hobbies(latest)).toEqual(["chess 2"]);
    expect(latest.backlog!.filter((entry) => entry.kind === "event" && entry.event.type.startsWith("item")).length).toBeGreaterThan(0);
    for (let beat = 0; beat < 60 && hobbies(latest).length < 3; beat++) vi.advanceTimersByTime(VISUALS.mock.secondsPerBeat * 1000);
    while (!hobbies(latest).includes("chess 3")) vi.advanceTimersByTime(VISUALS.mock.secondsPerBeat * 1000);
    expect(hobbies(latest)).toHaveLength(3);
    expect(told).toBe(3);
    source.goTo(at("12:00"));
    expect(hobbies(latest).sort()).toEqual(["chess 2", "surfing 2"]);
    source.stop();
  });
});
