// The save and the last game day here are the live site's own, from its first night (version 1).

import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { NO_INTERESTS, type WorldState } from "@kimi-mando/shared";
import { describe, expect, it } from "vitest";
import { openGame } from "./game";
import { upToDate } from "./old-saves";
import { PAST_VERSION, pastFile } from "./past-store";
import { scriptedAgents } from "./scripted";
import { fileStore, SAVE_VERSION, type SavedGame } from "./store";
import saved from "./test-helpers/saves-version-1.json" with { type: "json" };

const file = (name: string, data: unknown): string => {
  const path = join(mkdtempSync(join(tmpdir(), "old-save-")), name);
  writeFileSync(path, JSON.stringify(data));
  return path;
};
/** The same old save with something changed in its world. */
const withWorld = (change: (world: any) => void): unknown => {
  const game = structuredClone(saved.game) as any;
  change(game.run.world);
  return game;
};
const load = (data: unknown): SavedGame => fileStore(file("game.json", data)).load()!;

describe("a save from before his videos were real (version 1)", () => {
  it("carries on as the same story: everything is kept, and he has no videos yet", () => {
    const game = load(saved.game);
    expect(game.version).toBe(SAVE_VERSION);
    expect(game.run.mando).toEqual({ ...saved.game.run.mando, videoNotes: [], videosMade: [] });
    expect(game.run.kimi).toEqual(saved.game.run.kimi);
    expect(game.dice).toEqual(saved.game.dice);
    expect(game.history).toEqual(saved.game.history);
    const { content, interests, ...rest } = game.run.world;
    expect(interests).toEqual(NO_INTERESTS);
    const { content: _, ...before } = saved.game.run.world;
    expect(rest).toEqual(before);
    expect(content).toEqual({ footage: null, drafts: [], posting: null, editing: null, live: null, posted: [], earnedThisWeek: 0, deadInARow: 0, followers: 100, followersAtLastCheck: 100 });
  });

  it("still has its last game day to look back at", () => {
    const game = load(saved.game);
    const warnings: string[] = [];
    expect(pastFile(file("past-day.json", saved.past), (text) => warnings.push(text)).load(game.run.world)).toHaveLength(saved.past.past.length);
    expect(warnings).toEqual([]);
  });

  it("keeps the file as it was, in case the older code is ever needed again", () => {
    const path = file("game.json", saved.game);
    const store = fileStore(path);
    const game = store.load()!;
    store.save(game);
    expect(JSON.parse(readFileSync(`${path}.v1`, "utf8"))).toEqual(saved.game);
    expect(store.load()).toEqual(game);
    expect(JSON.parse(readFileSync(`${path}.v1`, "utf8"))).toEqual(saved.game);
  });

  it("neither remembers an old filming beside the video it became", () => {
    const old = structuredClone(saved.game) as any;
    old.run.mando.longTerm.events = [{ at: 1, text: "finished filmContent" }, { at: 2, text: "evicted" }];
    old.run.kimi.longTerm.events = [{ at: 1, text: "Mando finished filmContent" }];
    const { mando, kimi } = load(old).run;
    expect([mando.longTerm.events, kimi.longTerm.events]).toEqual([[{ at: 2, text: "evicted" }], []]);
  });

  it("really plays on, for two game days", async () => {
    const game = openGame(load(saved.game), scriptedAgents());
    const start = game.world().time;
    while (game.world().time < start + 2 * 24 * 60 * 60_000) await game.step();
    expect(game.world().content.live).toBeNull();
  });

  it("keeps a video he had filmed but not posted: he writes it next, as it had no words yet", async () => {
    const old = withWorld((world) => Object.assign(world.content, { unpostedVideos: 2, ideaVideos: 1 }));
    const { time, apartment, content } = load(old).run.world;
    expect(content.footage).toEqual({ filmedAt: time, mess: apartment.mess, kimisIdea: null });
    const game = openGame(load(old), scriptedAgents());
    await game.step();
    expect(game.world().content.drafts).toHaveLength(1);
  });

  it("lets go of a post he was in the middle of, as there's no such video now", async () => {
    const old = withWorld((world) => {
      world.mando.activity = { action: "postContent", startedAt: world.time, endsAt: world.time + 300_000 };
      world.content.unpostedVideos = 1;
    });
    const world: WorldState = load(old).run.world;
    expect(world.mando.activity).toBeNull();
    const game = openGame(load(old), scriptedAgents());
    for (let i = 0; i < 5; i++) await game.step();
  });

  it("goes on filming Kimi's idea, though only that it was hers had been kept", async () => {
    const old = withWorld((world) => {
      world.mando.activity = { action: "filmContent", startedAt: world.time, endsAt: world.time + 300_000, boosts: { camera: true, idea: true } };
    });
    expect(load(old).run.world.mando.activity?.boosts).toEqual({ camera: true });
  });

  it("gives older posts in the history a name, so the page can show them", () => {
    const old = structuredClone(saved.game) as any;
    old.history.push({ kind: "event", event: { type: "contentPosted", at: 5, outcome: "flop", coins: 1, followers: 3 } });
    expect(load(old).history.at(-1)).toEqual({ kind: "event", event: { type: "contentPosted", at: 5, video: { filmedAt: 5, title: "An old video" }, outcome: "dead", coins: 1, followers: 3 } });
  });

  it("leaves anything else alone: damaged files, and versions it doesn't know", () => {
    for (const other of [null, 1, "x", { version: 1 }, { version: 99, run: {} }, { version: SAVE_VERSION, a: 1 }]) expect(upToDate(other)).toEqual(other);
    expect(() => load({ version: 1 })).toThrow(/--new/);
    expect(() => load({ ...saved.game, version: 2 })).toThrow(/version 2/);
  });
});

describe("a save from before his videos were compared (version 5, the live site's second)", () => {
  const before = (): any => {
    const { run, ...game } = load(saved.game) as any;
    const { videosMade: _, ...mando } = run.mando;
    const posted = [{ filmedAt: 1, postedAt: 2, upAt: 2, list: { title: "Fridge", shots: [], caption: "" }, views: null, likes: null, result: "dead" }];
    return { ...game, version: 5, run: { ...run, mando, world: { ...run.world, content: { ...run.world.content, posted } } } };
  };

  it("carries on as it was, and remembers the videos that are up from its first step", async () => {
    const old = before();
    const game = load(old);
    expect(game).toEqual({ ...old, version: SAVE_VERSION, run: { ...old.run, mando: { ...old.run.mando, videosMade: [] }, world: { ...old.run.world, interests: NO_INTERESTS } } });
    const playing = openGame(game, scriptedAgents());
    await playing.step();
    expect(playing.saved().run.mando.videosMade).toMatchObject([{ filmedAt: 1, title: "Fridge" }]);
  });

  it("is kept beside the new one", () => {
    const path = file("game.json", before());
    fileStore(path).load();
    expect(JSON.parse(readFileSync(`${path}.v5`, "utf8")).version).toBe(5);
  });
});

describe("a save from before he looked things up (version 6, and 5 for the last game day)", () => {
  it("carries on as it was, with nothing looked up yet, and can still be looked back at", async () => {
    const played = openGame(load(saved.game), scriptedAgents());
    for (let i = 0; i < 12; i++) await played.step();
    const without = (world: any) => { const { interests: _, ...rest } = world; return rest; };
    const now = played.saved();
    const old = { ...now, version: 6, run: { ...now.run, world: without(now.run.world) } };
    const oldPast = { version: 5, past: played.past().map((moment) => ({ ...moment, state: without(moment.state) })) };

    const game = load(old);
    expect(game).toEqual({ ...now, run: { ...now.run, world: { ...now.run.world, interests: NO_INTERESTS } } });
    expect(pastFile(file("past-day.json", oldPast), () => {}).load(game.run.world)).toEqual(played.past());
  });
});

describe("a save from before his interests could become hobbies (version 7, and 6 for the last game day)", () => {
  it("carries on as it was, and the old file is kept in case it has to go back", () => {
    const game = load(saved.game);
    const path = file("game.json", { ...game, version: 7 });
    expect(fileStore(path).load()).toEqual(game);
    expect(JSON.parse(readFileSync(`${path}.v7`, "utf8")).version).toBe(7);
    expect(upToDate({ version: 6, past: [] })).toEqual({ version: PAST_VERSION, past: [] });
  });
});
