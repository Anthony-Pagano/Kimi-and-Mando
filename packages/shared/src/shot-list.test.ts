import { describe, expect, test } from "vitest";
import { shotListSchema, shotSchema } from "./shot-list";

const EXAMPLE = {
  title: "I got evicted and learned nothing",
  shots: [
    { pose: "deskTalk", angle: "closeUp", face: "smug", line: "So. Funny story." },
    { pose: "vlog", angle: "medium", line: "Turns out rent is every week.", onScreen: "EVERY. WEEK.", move: "slowZoom", sound: "recordScratch" },
    { pose: "couchLie", angle: "medium", line: "Anyway, follow for tips." },
  ],
  caption: "day 1 of my comeback #sydney",
};

describe("shotListSchema", () => {
  test("accepts the example from the design", () => {
    const list = shotListSchema.parse(EXAMPLE);
    expect(list.shots.map((shot) => shot.pose)).toEqual(["deskTalk", "vlog", "couchLie"]);
    expect(list.shots[1]!.sound).toBe("recordScratch");
  });

  test("a video needs a title", () => {
    expect(shotListSchema.safeParse({ ...EXAMPLE, title: "  " }).success).toBe(false);
  });
});

describe("shotSchema", () => {
  test("fills in the plain choice for whatever is left out", () => {
    expect(shotSchema.parse({ pose: "vlog", angle: "wide", line: "Hi." })).toEqual({
      pose: "vlog", angle: "wide", line: "Hi.", face: "bored", onScreen: "", move: "still", sound: "none", speed: "normal",
    });
  });

  test("refuses a pose that isn't on the menu", () => {
    expect(shotSchema.safeParse({ pose: "skydive", angle: "wide", line: "Hi." }).success).toBe(false);
  });

  test("a shot has to say what he says, even if it's nothing", () => {
    expect(shotSchema.safeParse({ pose: "vlog", angle: "wide" }).success).toBe(false);
    expect(shotSchema.safeParse({ pose: "vlog", angle: "wide", line: "" }).success).toBe(true);
  });
});
