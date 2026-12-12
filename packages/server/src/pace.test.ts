import { fakeClient, loadPromptSet, loadVideoTools } from "@kimi-mando/agents";
import { createWorld } from "@kimi-mando/sim";
import { describe, expect, it } from "vitest";
import { newGame, openGame, type Update } from "./game";
import { howFarFromRealTime, nextStepDelay, runGame } from "./pace";

const T = Date.parse("2026-12-15T21:00:00Z");
const MIN = 60_000;

describe("nextStepDelay", () => {
  it("paused: no step at all", () => {
    expect(nextStepDelay({ worldTime: T, begun: true }, "paused", T + 60 * MIN)).toBeNull();
  });

  it("fast-forward: no waiting", () => {
    expect(nextStepDelay({ worldTime: T, begun: true }, "fastForward", T - 60 * MIN)).toBe(0);
  });

  it("real time: the next tick waits until the real clock reaches it; a game that's behind catches up at once", () => {
    expect(nextStepDelay({ worldTime: T, begun: false }, "realTime", T)).toBe(0); // the opening turns happen now
    expect(nextStepDelay({ worldTime: T, begun: true }, "realTime", T + 2 * MIN)).toBe(3 * MIN);
    expect(nextStepDelay({ worldTime: T, begun: true }, "realTime", T + 5 * MIN)).toBe(0);
    expect(nextStepDelay({ worldTime: T, begun: true }, "realTime", T + 3 * 60 * MIN)).toBe(0);
  });
});

describe("howFarFromRealTime", () => {
  it("says how far a real-time game is behind (it will catch up) or ahead (it will wait); nothing when it's on time or not in real time", () => {
    expect(howFarFromRealTime(T, "realTime", T + 3 * 60 * MIN)).toBe("3 hours behind real time: catching up (every missed tick, with the AI).");
    expect(howFarFromRealTime(T + 2 * 24 * 60 * MIN, "realTime", T)).toBe("2 days ahead of real time: waiting for the clock to catch up.");
    expect(howFarFromRealTime(T, "realTime", T + 4 * MIN)).toBeNull();
    expect(howFarFromRealTime(T, "fastForward", T + 3 * 60 * MIN)).toBeNull();
  });
});

describe("runGame", () => {
  const agents = () => ({
    ...loadPromptSet(),
    mandoClient: fakeClient(JSON.stringify({ thought: "Eh.", speech: "", action: "scrollPhone", minutes: 30 })),
    kimiClient: fakeClient(JSON.stringify({ thought: "Hm.", speech: "", action: "wait" })),
    videos: loadVideoTools(fakeClient("")),
  });

  it("in real time, a game 12 minutes behind catches up (opening turns and two ticks), then waits, saving after every step", async () => {
    const game = openGame(newGame(createWorld(T), 1, "realTime"), agents());
    const updates: Update[] = [];
    const saves: number[] = [];
    const waits: number[] = [];
    await runGame(game, {
      now: () => T + 12 * MIN,
      sleep: async (ms) => {
        waits.push(ms);
      },
      stopped: () => waits.length > 0,
      onUpdate: (u) => updates.push(u),
      save: (saved) => saves.push(saved.run.world.time),
    });
    expect(updates.map((u) => u.state.time)).toEqual([T, T + 5 * MIN, T + 10 * MIN]);
    expect(saves).toEqual([T, T + 5 * MIN, T + 10 * MIN]);
    expect(waits[0]).toBeGreaterThan(0);
    expect(waits[0]).toBeLessThanOrEqual(3 * MIN);
  });

  it("while paused it only waits, and a speed change is picked up", async () => {
    const game = openGame(newGame(createWorld(T), 1, "paused"), agents());
    let sleeps = 0;
    const updates: Update[] = [];
    await runGame(game, {
      now: () => T,
      sleep: async () => {
        sleeps++;
        if (sleeps === 3) game.setSpeed("fastForward");
      },
      stopped: () => updates.length >= 2,
      onUpdate: (u) => updates.push(u),
      save: () => {},
    });
    expect(sleeps).toBe(3);
    expect(updates.map((u) => u.clock.speed)).toEqual(["fastForward", "fastForward"]);
  });
});

describe("runGame: fast-forward with instant agents", () => {
  it("lets other work run between steps, so Ctrl+C, viewers and sockets still get a turn", async () => {
    const game = openGame(newGame(createWorld(T), 1, "fastForward"), {
      ...loadPromptSet(),
      mandoClient: { complete: async () => JSON.stringify({ thought: "Eh.", speech: "", action: "scrollPhone", minutes: 30 }) },
      kimiClient: { complete: async () => JSON.stringify({ thought: "Hm.", speech: "", action: "wait" }) },
      videos: loadVideoTools(fakeClient("")),
    });
    let stopAsked = false;
    setTimeout(() => {
      stopAsked = true;
    }, 0);
    let updates = 0;
    await runGame(game, {
      now: () => Date.now(),
      sleep: (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
      stopped: () => stopAsked || updates >= 500,
      onUpdate: () => updates++,
      save: () => {},
    });
    expect(updates).toBeLessThan(500);
  });
});

describe("runGame: a slower fast-forward for watching", () => {
  it("with stepMs set, fast-forward waits that long between steps", async () => {
    const game = openGame(newGame(createWorld(T), 1, "fastForward"), {
      ...loadPromptSet(),
      mandoClient: { complete: async () => JSON.stringify({ thought: "Eh.", speech: "", action: "scrollPhone", minutes: 30 }) },
      kimiClient: { complete: async () => JSON.stringify({ thought: "Hm.", speech: "", action: "wait" }) },
      videos: loadVideoTools(fakeClient("")),
    });
    const waits: number[] = [];
    let updates = 0;
    await runGame(game, {
      now: () => T,
      sleep: async (ms) => {
        waits.push(ms);
      },
      stopped: () => updates >= 3,
      onUpdate: () => updates++,
      save: () => {},
      stepMs: 250,
    });
    expect(waits).toEqual([250, 250, 250]);
  });
});

describe("runGame: when the AI keeps failing", () => {
  const ok = JSON.stringify({ thought: "Eh.", speech: "", action: "scrollPhone", minutes: 30 });
  const kimiOk = JSON.stringify({ thought: "Hm.", speech: "", action: "wait" });

  it("waits longer after each failed step (5 s, doubling, at most 5 min), saying so once per streak", async () => {
    const game = openGame(newGame(createWorld(T), 1, "fastForward"), {
      ...loadPromptSet(),
      mandoClient: fakeClient(new Error("429 rate limited")),
      kimiClient: fakeClient(new Error("429 rate limited")),
      videos: loadVideoTools(fakeClient("")),
    });
    const waits: number[] = [];
    const told: { reason: string; waitMs: number }[] = [];
    let updates = 0;
    await runGame(game, {
      now: () => T,
      sleep: async (ms) => {
        waits.push(ms);
      },
      stopped: () => waits.length >= 8 || updates >= 500,
      onUpdate: () => updates++,
      save: () => {},
      onAiFailure: (reason, waitMs, streak) => {
        if (streak === 1) told.push({ reason, waitMs });
      },
    });
    expect(waits).toEqual([5_000, 10_000, 20_000, 40_000, 80_000, 160_000, 300_000, 300_000]);
    expect(told).toHaveLength(1);
    expect(told[0]?.reason).toContain("429");
  });

  it("backs off when only his videos fail, even though everyone's turns work", async () => {
    const world = createWorld(T);
    const filmed = { ...world, content: { ...world.content, footage: { filmedAt: T, mess: 20, kimisIdea: null } } };
    const game = openGame(newGame(filmed, 1, "fastForward"), {
      ...loadPromptSet(),
      mandoClient: fakeClient(ok),
      kimiClient: fakeClient(kimiOk),
      videos: loadVideoTools(fakeClient(new Error("503 no hosts"))),
    });
    const waits: number[] = [];
    const told: string[] = [];
    await runGame(game, {
      now: () => T,
      sleep: async (ms) => {
        waits.push(ms);
      },
      stopped: () => waits.length >= 3,
      onUpdate: () => {},
      save: () => {},
      onAiFailure: (reason) => told.push(reason),
    });
    expect(waits).toEqual([5_000, 10_000, 20_000]);
    expect(told[0]).toContain("503 no hosts");
  });

  it("waits once for a video call that failed once, and not at all for an answer that made no sense", async () => {
    const world = createWorld(T);
    const filmed = { ...world, content: { ...world.content, footage: { filmedAt: T, mess: 20, kimisIdea: null } } };
    const waitsWith = async (...replies: (string | Error)[]): Promise<number[]> => {
      const game = openGame(newGame(filmed, 1, "fastForward"), { ...loadPromptSet(), mandoClient: fakeClient(ok), kimiClient: fakeClient(kimiOk), videos: loadVideoTools(fakeClient(...replies)) });
      const waits: number[] = [];
      let updates = 0;
      await runGame(game, { now: () => T, sleep: async (ms) => void waits.push(ms), stopped: () => updates >= 20, onUpdate: () => updates++, save: () => {} });
      return waits;
    };
    expect(await waitsWith(new Error("503"), "What?")).toEqual([5_000]);
    expect(await waitsWith("What?")).toEqual([]);
  });

  it("starts again from 5 s once a turn succeeds, and never waits less than stepMs", async () => {
    const game = openGame(newGame(createWorld(T), 1, "fastForward"), {
      ...loadPromptSet(),
      mandoClient: fakeClient(new Error("down"), new Error("down"), ok, new Error("down"), ok),
      kimiClient: fakeClient(kimiOk),
      videos: loadVideoTools(fakeClient("")),
    });
    const waits: number[] = [];
    let updates = 0;
    await runGame(game, {
      now: () => T,
      sleep: async (ms) => {
        waits.push(ms);
      },
      stopped: () => updates >= 300,
      onUpdate: () => updates++,
      save: () => {},
      stepMs: 1,
    });
    expect(waits.filter((ms) => ms > 1)).toEqual([5_000, 10_000, 5_000]);
    expect(waits.every((ms) => ms >= 1)).toBe(true);
  });
});
