import { describe, expect, test } from "vitest";
import { VISUALS } from "../config/visuals";
import { drawWords } from "./overlay";
import { testJob } from "./test-job";

/** How far down the picture each piece of text is written, as a share of its height. */
function written(job: ReturnType<typeof testJob>): Record<string, number> {
  const at: Record<string, number> = {};
  const canvas = {
    measureText: (words: string) => ({ width: words.length }),
    strokeText: () => {},
    fillText: (words: string, _x: number, y: number) => void (at[words] = y / job.height),
  } as unknown as CanvasRenderingContext2D;
  drawWords(canvas, job, 0, VISUALS);
  return at;
}

const { onScreen, title, caption } = VISUALS.film.text;

describe("the words he puts on screen", () => {
  test("go on his chest", () => {
    expect(written(testJob({ angle: "medium", onScreen: "ROUND 1" }))["ROUND 1"]).toBeCloseTo(onScreen.y);
  });

  test("go on his forehead in a close-up, where his chest is out of the picture and they'd cover his mouth", () => {
    const at = written(testJob({ pose: "couchTalk", angle: "closeUp", onScreen: "ROUND 1" }, { title: { text: "Title", until: 2 }, captions: [{ text: "Hi.", from: 0, to: 2 }] }));
    expect(at["ROUND 1"]).toBeCloseTo(onScreen.closeUpY);
    // Clear of the title over them, with two lines of each.
    expect(onScreen.closeUpY - title.y).toBeGreaterThan(((title.size + onScreen.size) * VISUALS.film.text.lineHeight * 720) / 1280);
    expect(at["Hi."]).toBeCloseTo(caption.y);
  });

  test("stay on his chest in a close-up of him lying down, which shows it", () => {
    expect(written(testJob({ pose: "bedLie", angle: "closeUp", onScreen: "ROUND 1" }))["ROUND 1"]).toBeCloseTo(onScreen.y);
  });
});
