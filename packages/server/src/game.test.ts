import { fakeClient, loadPromptSet } from "@kimi-mando/agents";
import { PROTOCOL_VERSION } from "@kimi-mando/shared";
import { createWorld } from "@kimi-mando/sim";
import { describe, expect, it } from "vitest";
import { newGame, openGame, type Agents } from "./game";
import type { SavedGame } from "./store";

const SUNDAY_MORNING = Date.parse("2026-12-19T21:00:00Z"); // Sun 20 Dec 08:00 Sydney
const agents = (): Agents => ({
  ...loadPromptSet(),
  mandoClient: fakeClient(JSON.stringify({ thought: "Eh.", speech: "Later.", action: "scrollPhone", minutes: 30, reflection: "A week." })),
  kimiClient: fakeClient(JSON.stringify({ thought: "Hm.", speech: "One shift?", action: "talkToMando", reflection: "He drifts." })),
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
});
