import type { Topic } from "@kimi-mando/shared";
import { createWorld } from "@kimi-mando/sim";
import { afterEach, describe, expect, it } from "vitest";
import { interestMap } from "./interest-map";
import { startViewerServer, type ViewerServer } from "./viewers";
import type { ServerMessage } from "@kimi-mando/shared";

const T = Date.parse("2026-12-15T21:00:00Z");
const DAY = 86_400_000;
const chess: Topic = {
  name: "chess", from: "board games", status: "interest", score: 9, touchedAt: T - 5 * DAY, summary: "SUMMARY",
  facts: [{ text: "Queens move any way they like.", page: "https://example.org/SECRET-PAGE" }],
  ratings: [{ at: T - 5 * DAY, score: 9, reason: "Love it." }], milestones: [{ at: T - 5 * DAY, type: "kept", words: "Chess!", kimi: "Good." }],
  videos: [{ postedAt: 1, title: "Checkmate", upAt: T - DAY, likes: 3, result: "dead" }],
  hobby: { since: T - 5 * DAY, points: 80, level: 2, touchedAt: T - 4 * DAY, today: { date: "", research: 0, video: 0, practice: 0, cheer: 0 } },
};
const start = createWorld(T);
const world = { ...start, interests: { ...start.interests, topics: [chess] } };

let server: ViewerServer | null = null;
afterEach(async () => {
  await server?.close();
  server = null;
});

describe("the map of his interests", () => {
  it("has the whole story of each, with what it's worth by now", () => {
    expect(interestMap(world)).toEqual({
      at: T,
      topics: [{
        name: "chess", from: "board games", status: "interest", score: 8.5,
        hobby: { since: T - 5 * DAY, level: 2, levelName: "Hobbyist", points: 70, nextAt: 180 },
        ratings: chess.ratings, milestones: chess.milestones, facts: ["Queens move any way they like."],
        videos: [{ title: "Checkmate", upAt: T - DAY, likes: 3, result: "dead" }], items: [],
      }],
    });
  });

  it("never says he has the points for a level he isn't at", () => {
    const hobby = { ...chess.hobby!, points: 60, level: 1, touchedAt: T - 3 * DAY - 3_600_000 };
    expect(interestMap({ ...world, interests: { ...world.interests, topics: [{ ...chess, hobby }] } }).topics[0]?.hobby).toMatchObject({ points: 59, nextAt: 60 });
  });

  it("has the things he had for it, but not one that's still being made", () => {
    const item = { askedAt: 1, hobby: "Chess", level: 2, words: "a cheap set", price: 10, state: "replaced", place: 0, hereAt: T - DAY } as const;
    const { hereAt: _, ...asked } = { ...item, words: "SOON", state: "asked" as const };
    expect(interestMap({ ...world, workshop: { open: true, items: [item, asked] } }).topics[0]?.items).toEqual([{ level: 2, words: "a cheap set", placedAt: T - DAY }]);
  });

  it("doesn't say where he read it", () => {
    expect(JSON.stringify(interestMap(world))).not.toContain("SECRET-PAGE");
  });

  it("is fetched from the site, and made again only after an update", async () => {
    let made = 0;
    server = await startViewerServer({ port: 0, hello: () => ({ type: "update" }) as unknown as ServerMessage, data: new Map([["/interests.json", () => ({ made: ++made })]]) });
    const get = async () => fetch(`http://127.0.0.1:${server?.port}/interests.json`);
    const first = await get();
    expect(first.headers.get("content-type")).toContain("application/json");
    expect(first.headers.get("access-control-allow-origin")).toBe("*");
    expect(await first.json()).toEqual({ made: 1 });
    expect(await (await get()).json()).toEqual({ made: 1 });
    server.broadcast({ type: "update" } as unknown as ServerMessage);
    expect(await (await get()).json()).toEqual({ made: 2 });
    expect((await fetch(`http://127.0.0.1:${server.port}/other.json`)).status).toBe(404);
  });
});
