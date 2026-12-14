import { fakeClient, loadInterestTools, loadPromptSet, loadVideoTools } from "@kimi-mando/agents";
import { PROTOCOL_VERSION, type Draft } from "@kimi-mando/shared";
import { createWorld } from "@kimi-mando/sim";
import { describe, expect, it } from "vitest";
import { newGame, openGame, type Agents } from "./game";
import type { SavedGame } from "./store";
import { DRAFT, liveWorldWithDraft, worldWithDraft } from "./test-helpers/with-draft";

const SUNDAY_MORNING = Date.parse("2026-12-19T21:00:00Z"); // Sun 20 Dec 08:00 Sydney
const agents = (): Agents => ({
  ...loadPromptSet(),
  mandoClient: fakeClient(JSON.stringify({ thought: "Eh.", speech: "Later.", action: "scrollPhone", minutes: 30, reflection: "A week." })),
  kimiClient: fakeClient(JSON.stringify({ thought: "Hm.", speech: "One shift?", action: "talkToMando", reflection: "He drifts." })),
  videos: loadVideoTools(fakeClient("")),
});

describe("a game", () => {
  it("starts with the opening turns, then gives one update per tick, in protocol shape", async () => {
    const game = openGame(newGame(createWorld(SUNDAY_MORNING), 7, "fastForward"), agents());
    const opening = await game.step();
    expect(opening.type).toBe("update");
    expect(opening.state.time).toBe(SUNDAY_MORNING);
    expect(opening.log.map((e) => (e.kind === "mind" ? e.mind.who : e.kind))).toEqual(["mando", "kimi"]);
    const next = await game.step();
    expect(next.state.time).toBe(SUNDAY_MORNING + 5 * 60_000);
    expect(next.clock).toEqual({ speed: "fastForward", rentDueAt: Date.parse("2026-12-20T13:00:00Z"), week: 1 });
    const hello = game.hello();
    expect(hello).toMatchObject({ type: "hello", protocol: PROTOCOL_VERSION, state: next.state });
    expect(hello.backlog).toEqual([...opening.log, ...next.log]);
  });

  it("tells the server why the AI failed, and viewers only that it did: the service's own words can say things about the account", async () => {
    const game = openGame(newGame(createWorld(SUNDAY_MORNING), 7, "fastForward"), {
      ...agents(),
      mandoClient: fakeClient(new Error("AI request failed: 402 account user_123 is out of credit"), JSON.stringify({ thought: "Eh.", speech: "", action: "scrollPhone", minutes: 30 })),
    });
    const update = await game.step();
    expect(game.whyAiFailed()).toContain("user_123");
    expect(update.log[0]).toMatchObject({ kind: "mind", mind: { who: "mando", outcome: "failed" } });
    for (const sent of [update, game.hello()]) expect(JSON.stringify(sent)).not.toContain("user_123");
    while (game.whyAiFailed() !== null) await game.step(); // forgotten once a step goes well
  });

  it("tells the loop when something he looked up gets no answer, so it waits before trying again", async () => {
    const start = createWorld(SUNDAY_MORNING);
    const reading = { topic: "bees", about: null, startedAt: SUNDAY_MORNING, findings: null };
    const world = { ...start, interests: { ...start.interests, online: true, reading } };
    const search = { available: () => true, search: async () => Promise.reject(new Error("the search is down")) };
    const told: string[] = [];
    const game = openGame(newGame(world, 7, "fastForward"), { ...agents(), interests: loadInterestTools(fakeClient(""), search) }, [], { onInterestTrouble: ({ reason }) => told.push(reason) });
    await game.step();
    for (let i = 0; i < 12 && game.workTrouble() === null; i++) await game.step();
    expect(game.workTrouble()).toBe("the search is down");
    expect(told).toContain("the search is down");
  });

  it("a speed change shows in the next clock and in the save", async () => {
    const game = openGame(newGame(createWorld(SUNDAY_MORNING), 7, "fastForward"), agents());
    game.setSpeed("paused");
    expect(game.speed()).toBe("paused");
    expect((await game.step()).clock.speed).toBe("paused");
    expect(game.saved().speed).toBe("paused");
  });

  it("a speed change gives an update for the viewers at once: the world as it is, the new clock, nothing new in the log", async () => {
    const game = openGame(newGame(createWorld(SUNDAY_MORNING), 7, "fastForward"), agents());
    await game.step();
    const update = game.setSpeed("paused");
    expect(update?.log).toEqual([]);
    expect(update?.clock.speed).toBe("paused");
    expect(update?.state).toEqual(game.world());
    expect(game.setSpeed("paused")).toBeNull(); // no change, nothing to send
  });

  it("gives a new viewer every step of the last game day; a speed change isn't a step", async () => {
    const game = openGame(newGame(createWorld(SUNDAY_MORNING), 7, "fastForward"), agents());
    const updates = [await game.step(), await game.step()];
    game.setSpeed("paused");
    const steps = updates.map(({ state, clock, log }) => ({ state, clock, log }));
    expect(game.hello().past).toEqual(steps);
    expect(game.past()).toEqual(steps);
  });

  it("saved halfway and opened again, it ends exactly as if it had never stopped", async () => {
    const steps = 1 + (24 * 60) / 5; // a whole day, through the rent deadline
    const unbroken = openGame(newGame(createWorld(SUNDAY_MORNING), 42, "fastForward"), agents());
    for (let i = 0; i < steps; i++) await unbroken.step();

    const first = openGame(newGame(createWorld(SUNDAY_MORNING), 42, "fastForward"), agents());
    for (let i = 0; i < 100; i++) await first.step();
    const saved = JSON.parse(JSON.stringify(first.saved())) as SavedGame;
    const second = openGame(saved, agents(), first.past());
    for (let i = 100; i < steps; i++) await second.step();

    expect(unbroken.world().record.weeksSurvived + unbroken.world().record.evictions).toBe(1);
    expect(second.saved()).toEqual(unbroken.saved());
    expect(second.hello()).toEqual(unbroken.hello());
  });

  it("never sends the viewers a script, only the titles", async () => {
    const draft: Draft = { filmedAt: 1, mess: 20, fromKimisIdea: false, list: { title: "Fridge", caption: "SECRET", shots: [{ pose: "cooking", angle: "wide", face: "bored", line: "SECRET", onScreen: "", move: "still", sound: "none", speed: "normal" }] } };
    const world = createWorld(SUNDAY_MORNING);
    const live = { goingUp: [{ ...draft, filmedAt: 2, postedAt: 3 }], working: true, sent: { date: "", count: 0 } };
    const game = openGame(newGame({ ...world, content: { ...world.content, drafts: [draft], live } }, 7, "fastForward"), agents());
    const sent = JSON.stringify([await game.step(), await game.step(), game.setSpeed("paused"), game.hello()]);
    expect(sent).toContain("Fridge");
    expect(sent).not.toContain("SECRET");
    expect(JSON.stringify(game.saved())).toContain("SECRET");
  });

  it("hands over a video once it's posted, script and all", async () => {
    const posted: Draft[] = [];
    const world = worldWithDraft(SUNDAY_MORNING);
    const game = openGame(newGame({ ...world, content: { ...world.content, drafts: [], posting: DRAFT } }, 7, "fastForward"), { ...agents(), videos: loadVideoTools(fakeClient('{"ok":true}')) }, [], { onPosted: (video) => posted.push(video) });
    await game.step();
    await game.step();
    expect(posted).toEqual([DRAFT]);
  });

  it("nobody can change the speed of a live game", () => {
    const game = openGame(newGame(liveWorldWithDraft(SUNDAY_MORNING), 7, "realTime"), agents());
    expect(game.setSpeed("fastForward")).toBeNull();
    expect([game.speed(), game.saved().speed]).toEqual(["realTime", "realTime"]);
  });
});
