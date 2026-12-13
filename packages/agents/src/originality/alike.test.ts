import { shotListSchema, type Draft, type PostedVideo, type ShotList, type WorldState } from "@kimi-mando/shared";
import { createWorld, DIALS } from "@kimi-mando/sim";
import { describe, expect, it } from "vitest";
import { everyVideo, inShort, mostAlike, remembered, tooMuchLike, type Meaning } from "./alike";

/** A stand-in for the word table: one number for each of four words, counting how often it's there. */
const WORDS = ["fridge", "noodles", "work", "rent"];
const meaning: Meaning = (text) => WORDS.map((word) => text.toLowerCase().split(word).length - 1);

const list = (title: string, ...lines: string[]): ShotList =>
  shotListSchema.parse({ title, caption: "", shots: lines.map((line) => ({ pose: "cooking", angle: "closeUp", line })) });
const draft = (filmedAt: number, title: string, change: Partial<Draft> = {}): Draft => ({ filmedAt, mess: 0, fromKimisIdea: false, list: list(title), ...change });
const posted = (filmedAt: number, title: string): PostedVideo => ({ filmedAt, postedAt: filmedAt, upAt: filmedAt, list: list(title), views: null, likes: null, result: null });
const video = (filmedAt: number, title: string, idea?: string) => inShort(draft(filmedAt, title, idea === undefined ? {} : { idea }));
const having = (content: Partial<WorldState["content"]>, live = false): WorldState => {
  const world = createWorld(0, live);
  return { ...world, content: { ...world.content, ...content } };
};

describe("mostAlike", () => {
  it("finds the one that's most like it, and how much", () => {
    const others = [video(1, "Work"), video(2, "My fridge"), video(3, "Fridge, work")];
    const found = mostAlike(meaning, video(9, "The fridge"), others);
    expect(found?.video.title).toBe("My fridge");
    expect(found?.score).toBeCloseTo(1);
  });

  it("counts what it's about as much as its words", () => {
    const same = video(9, "Fridge", "work");
    expect(mostAlike(meaning, same, [video(1, "Fridge", "rent")])?.score).toBeCloseTo(0.5);
    expect(mostAlike(meaning, same, [video(1, "Fridge fridge fridge fridge", "rent")])?.score).toBeCloseTo(0.5);
  });

  it("goes by the words alone for an old video that never said what it's about", () => {
    expect(mostAlike(meaning, video(9, "Fridge", "fridge"), [video(1, "Fridge")])?.score).toBeCloseTo(1);
  });

  it("never compares a video with itself, and has nothing to say without another", () => {
    expect(mostAlike(meaning, video(1, "Fridge"), [video(1, "Fridge")])).toBeNull();
    expect(mostAlike(meaning, video(1, "Fridge"), [])).toBeNull();
  });

  it("finds a video with no words it knows like nothing at all", () => {
    expect(mostAlike(meaning, video(9, "😴"), [video(1, "😴"), video(2, "Fridge")])?.score).toBe(0);
  });
});

describe("every video of his", () => {
  it("is what went up, what's going up and his drafts, each of them once", () => {
    const { live } = createWorld(0, true).content;
    const world = having({ drafts: [draft(3, "Draft")], posting: draft(4, "Posting"), posted: [posted(2, "Up")], live: { ...live!, goingUp: [draft(5, "Going up")] } });
    expect(everyVideo(world, [video(1, "Long ago"), video(2, "Up")]).map(({ title }) => title)).toEqual(["Long ago", "Up", "Draft", "Posting", "Going up"]);
  });

  it("are remembered in short once they're up, however many the world has let go of", () => {
    const { postedKept } = DIALS.video;
    let kept = remembered([], having({ posted: [{ ...posted(1, "First"), idea: "About work.", list: list("First", "Line one.", "", "Line two.") }] }));
    expect(kept).toEqual([{ filmedAt: 1, title: "First", idea: "About work.", words: "First\nLine one.\nLine two." }]);
    for (let i = 2; i <= postedKept + 5; i++) kept = remembered(kept, having({ posted: [posted(i, `Video ${i}`)] }));
    expect(kept).toHaveLength(postedKept + 5);
    expect(remembered(kept, having({ posted: [posted(2, "Video 2")] }))).toBe(kept);
  });
});

describe("tooMuchLike", () => {
  it("tells one that's too much like another from one that isn't, and from one nobody compared", () => {
    const said: string[] = [];
    const originality = { meaning: () => meaning, onCompared: (line: string) => said.push(line) };
    const all = [video(1, "Fridge"), video(2, "Rent")];
    expect(tooMuchLike(originality, video(9, "My fridge"), all)?.title).toBe("Fridge");
    expect(tooMuchLike(originality, video(9, "Work"), all)).toBeNull();
    expect(tooMuchLike(originality, video(9, "Work"), [])).toBeNull();
    expect(said).toEqual(['"My fridge" is most like his "Fridge": 1.00, which is too much.', '"Work" is most like his "Fridge": 0.00.']);
    expect(tooMuchLike({ meaning: () => null }, video(9, "Fridge"), all)).toBeUndefined();
    expect(tooMuchLike(undefined, video(9, "Fridge"), all)).toBeUndefined();
  });
});
