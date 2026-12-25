// The nightly questions together with a real game, as main.ts joins them.

import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fakeClient, loadMoodTools } from "@kimi-mando/agents";
import { createWorld, DIALS } from "@kimi-mando/sim";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { newGame, openGame } from "../game";
import { scriptedAgents } from "../scripted";
import { SERVER_SETTINGS } from "../settings";
import { openMood } from "./open";

const LATE = Date.parse("2026-12-20T12:40:00Z"); // Sun 20 Dec 23:40 Sydney: rent is taken at midnight
const STEPS = 8; // to 00:15
const { questions } = loadMoodTools();
/** Once for every time she's asked in a night. */
const times = <T>(one: T): T[] => Array.from({ length: DIALS.mood.timesANight }, () => one);
const WHY = "He owes me an apology for Tuesday.";
const REPLY = JSON.stringify(Object.fromEntries(questions.map(({ answers }, index) => ["abcde"[index], { answer: answers[3], why: WHY }])));

let data: string;
let said: string[];
beforeEach(() => {
  data = mkdtempSync(join(tmpdir(), "open-mood-"));
  said = [];
});
const open = (client = fakeClient(REPLY)) => ({ client, mood: openMood({ client, data, settings: SERVER_SETTINGS.mood, hasMoney: () => true, say: (line) => said.push(line) }) });

/** Plays over midnight; `watch` is told after every step. */
async function play(watch: (run: ReturnType<ReturnType<typeof openGame>["saved"]>["run"]) => void) {
  const game = openGame(newGame(createWorld(LATE), 7, "fastForward"), scriptedAgents());
  watch(game.saved().run);
  for (let step = 0; step < STEPS; step++) {
    await game.step();
    watch(game.saved().run);
  }
  return game;
}

describe("asking Kimi every night, beside a real game", () => {
  it("keeps what she answered for the author, and leaves the game exactly as it would have been", async () => {
    const { client, mood } = open();
    const watched = await play(mood.watch);
    await vi.waitFor(() => expect(mood.nights()[0]?.kimi).toHaveLength(DIALS.mood.timesANight));
    expect(mood.nights()[0]).toMatchObject({ date: "2026-12-20", kimi: times({ score: 25 }), recentOnly: times({ score: 25 }) });

    const unwatched = await play(() => {});
    expect(watched.saved()).toEqual(unwatched.saved());
    expect(JSON.stringify([watched.saved(), watched.hello(), watched.past()])).not.toContain(WHY);
    // The answers are shuffled again each time, so their order can't lean the average one way.
    expect(new Set(client.prompts.map(({ user }) => user.split("## The questions")[1])).size).toBeGreaterThan(1);
    // It was her mind from before midnight: the rent and her look back on the week came after.
    expect(client.prompts[0]?.user).not.toMatch(/rent came out|evicted|Looking back on each week/);
    expect(watched.saved().run.kimi.longTerm.reflections).toHaveLength(1);

    await mood.stop();
    expect(open().mood.nights()).toHaveLength(1);
    expect(said).toEqual([]);
  });

  it("starts over with a new game", async () => {
    const { mood } = open();
    await play(mood.watch);
    await vi.waitFor(() => expect(mood.nights()).toHaveLength(1));
    mood.startOver();
    expect(mood.nights()).toEqual([]);
  });

  it("forgets the nights that are still to come in an older save", async () => {
    const { mood } = open();
    await play(mood.watch);
    await vi.waitFor(() => expect(mood.nights()).toHaveLength(1));
    mood.carryOn(LATE + 60 * 60_000); // Monday
    expect(mood.nights()).toHaveLength(1);
    mood.carryOn(LATE);
    expect(mood.nights()).toEqual([]);
  });

  it("asks nothing of scripted agents, but a new game still starts over", async () => {
    const real = open().mood;
    await play(real.watch);
    await vi.waitFor(() => expect(real.nights()).toHaveLength(1));
    const scripted = openMood({ client: null, data, settings: SERVER_SETTINGS.mood, hasMoney: () => true, say: (line) => said.push(line) });
    await play(scripted.watch);
    await scripted.stop();
    scripted.startOver();
    expect(open().mood.nights()).toEqual([]);
    expect(said).toEqual([]);
  });

  it("never asks if the questions can't be used, and says why, but the server goes on", async () => {
    const client = fakeClient(REPLY);
    const broken = () => { throw new Error("prompts/mood-questions.md can't be used: Hope is in it twice."); };
    const mood = openMood({ client, data, settings: SERVER_SETTINGS.mood, hasMoney: () => true, say: (line) => said.push(line), tools: broken });
    await play(mood.watch);
    await mood.stop();
    expect(client.prompts).toHaveLength(0);
    expect(said.join()).toContain("Hope is in it twice");
  });
});
