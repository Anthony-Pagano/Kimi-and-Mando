// The stops ◀ ▶ go between, made from the moments of the last game day.

import { KIMI_ACTIONS, MANDO_ACTIONS, type WorldEvent, type WorldState } from "@kimi-mando/shared";
import { describe, expect, it } from "vitest";
import { VISUALS } from "../config/visuals";
import type { LogEntry, Mind, Moment } from "../data/feed";
import { mockStartState } from "../data/mock-script";
import { doingWords, stopsOf } from "./stops";
import { event, kimiTurn, mandoTurn, noAnswerTurn } from "./test-entries";

const start = mockStartState(Date.parse(VISUALS.mock.firstMidnight));
const MIN = 60_000;
const at = (minutes: number): number => start.time + minutes * MIN;
const moment = (minutes: number, ...log: LogEntry[]): Moment => ({ state: { ...start, time: at(minutes) }, log });
const mindOf = (entry: LogEntry): Mind => (entry as Extract<LogEntry, { kind: "mind" }>).mind;

describe("the stops of the last game day", () => {
  it("are the turns that went ahead, his and hers, oldest first, each with its turn", () => {
    const his = mandoTurn(at(5), "Food.", "", null, { action: "cookMeal" });
    const hers = kimiTurn(at(5), "I'll tidy.", "", null, { action: "tidyApartment" });
    const later = mandoTurn(at(60), "Bed.", "", null, { action: "sleep" });
    expect(stopsOf([moment(0), moment(5, his, hers), moment(10), moment(60, later)])).toEqual([
      { at: at(5), kind: "mando", words: "Mando is cooking", turn: mindOf(his) },
      { at: at(5), kind: "kimi", words: "Kimi is tidying up", turn: mindOf(hers) },
      { at: at(60), kind: "mando", words: "Mando is asleep", turn: mindOf(later) },
    ]);
  });

  it("say what she does for her own fun in plain words", () => {
    const words = (["playHisGame", "danceAround", "napOnHisBed"] as const).map((action) => stopsOf([moment(5, kimiTurn(at(5), "Hm.", "", null, { action }))])[0]!.words);
    expect(words).toEqual(["Kimi is playing his game", "Kimi is dancing around", "Kimi is napping on his bed"]);
  });

  it("say which hobby he does something for", () => {
    const words = (action: string, topic?: string) => stopsOf([moment(5, mandoTurn(at(5), "Hm.", "", null, { action, ...(topic === undefined ? {} : { topic }) }))])[0]!.words;
    expect(words("practiseHobby", "lock picking")).toBe("Mando is practising lock picking");
    expect(words("hobbyTrip", "surfing")).toBe("Mando is out for surfing");
    expect(words("teachKimi", "chess")).toBe("Mando is teaching Kimi chess");
    expect(words("practiseHobby")).toBe("Mando is practising");
    // Only then is the topic a hobby.
    expect(words("research", "chess")).toBe("Mando is looking stuff up");
  });

  it("are at the time of the world they're in, which is where the page goes", () => {
    expect(stopsOf([moment(5, mandoTurn(at(3), "Food.", "", null, { action: "cookMeal" }))])[0]!.at).toBe(at(5));
  });

  it("aren't there twice for the made-up day, which also says what started", () => {
    const log = [mandoTurn(at(5), "Food.", "", null, { action: "cookMeal" }), event({ type: "actionStarted", at: at(5), action: "cookMeal", minutes: 30 }), kimiTurn(at(5), "Hm.", "", null, { action: "makePlan" }), event({ type: "kimiActionStarted", at: at(5), action: "makePlan", words: "" })];
    expect(stopsOf([moment(5, ...log)]).map(({ words }) => words)).toEqual(["Mando is cooking", "Kimi is making a plan"]);
  });

  it("are not a turn the world refused, one without an answer, or Kimi only waiting", () => {
    const refused = mandoTurn(at(5), "Post it!", "", null, { action: "postContent", outcome: "rejected", reason: "He has no filmed video to post." });
    const waiting = kimiTurn(at(5), "Let him sleep.", "", null, { action: "wait" });
    expect(stopsOf([moment(5, refused, waiting, noAnswerTurn(at(5), "mando", "failed", "Timed out"))])).toEqual([]);
  });

  it("are the rent, an eviction, and moving out after it, which no turn of his starts", () => {
    const events: WorldEvent[] = [
      { type: "rentPaid", at: at(5), rent: 100, coinsLeft: 12 },
      { type: "newWeek", at: at(5), points: 10 },
      { type: "evicted", at: at(5), coinsTaken: 20, followersLost: 50 },
      { type: "actionStarted", at: at(5), action: "movingOut", minutes: 120 },
      { type: "actionFinished", at: at(5), action: "nap" },
    ];
    expect(stopsOf([moment(5, ...events.map(event))]).map(({ kind, words, turn }) => ({ kind, words, turn }))).toEqual([
      { kind: "rent", words: "Mando paid the rent", turn: null },
      { kind: "evicted", words: "Mando was evicted", turn: null },
      { kind: "mando", words: "Mando is moving out", turn: null },
    ]);
  });

  it("have plain words for everything either of them can do", () => {
    for (const action of MANDO_ACTIONS) {
      const [stop] = stopsOf([moment(5, mandoTurn(at(5), "", "", null, { action }))]);
      expect(stop!.words, action).toMatch(/^Mando is [a-z]/);
    }
    for (const action of KIMI_ACTIONS.filter((name) => name !== "wait")) {
      const [stop] = stopsOf([moment(5, kimiTurn(at(5), "", "", null, { action }))]);
      expect(stop!.words, action).toMatch(/^Kimi is [a-z]/);
    }
  });
});

describe("what's going on between stops", () => {
  const doing = (mando: Partial<WorldState["mando"]>): string => doingWords({ ...start, mando: { ...start.mando, ...mando } });
  it("is what he's at, or nothing", () => {
    expect(doing({ activity: { action: "workShift", startedAt: at(0), endsAt: at(240) } })).toBe("Mando is at work");
    expect(doing({ activity: { action: "practiseHobby", startedAt: at(0), endsAt: at(60), hobby: "chess" } })).toBe("Mando is practising chess");
    expect(doing({ activity: null })).toBe("Mando is doing nothing");
  });
});
