import { SHOT_ANGLES, SHOT_MOVES, SHOT_POSES, SHOT_SOUNDS, SHOT_SPEEDS, MANDO_MOODS } from "@kimi-mando/shared";
import { DIALS } from "@kimi-mando/sim";
import { describe, expect, test } from "vitest";
import { fakeClient } from "../brain/fake-client";
import { EMPTY_LONG_TERM } from "../memory/long-term";
import { EMPTY_MEMORY, rememberThought } from "../memory/short-term";
import type { Lesson } from "./lessons";
import { loadVideoPrompts, writeVideo } from "./write-video";

const prompts = loadVideoPrompts();
const lesson = (id: string): Lesson => ({ id, title: `About ${id}`, when: `you need ${id}.`, text: `The secret of ${id}.` });
const lessons = ["hooks", "skits", "story", "sound"].map(lesson);
const situation = {
  memory: rememberThought(EMPTY_MEMORY, { at: Date.parse("2026-12-16T15:00:00+11:00"), text: "The fridge is empty again." }),
  longTerm: EMPTY_LONG_TERM, pastVideos: "PAST VIDEOS",
  kimisIdea: null,
};
const picks = (...names: string[]): string => JSON.stringify({ idea: "A man argues with his fridge.", lessons: names });
const video = (change: object = {}): string =>
  JSON.stringify({ title: "Me and my fridge", caption: "", shots: [{ pose: "cooking", angle: "closeUp", line: "We need to talk about the light, and why it is the only thing in there." }], ...change });

describe("writeVideo", () => {
  test("shows him the list first, then only the lessons he picked", async () => {
    const client = fakeClient(picks("skits"), video());
    const written = await writeVideo(client, prompts, lessons, situation);

    expect(written).toMatchObject({ ok: true, idea: "A man argues with his fridge.", lessons: ["skits"], list: { title: "Me and my fridge" } });
    const [first, second] = client.prompts;
    expect(first!.user).toContain("- hooks: read this when you need hooks.");
    expect(first!.user).not.toContain("The secret of");
    expect(second!.user).toContain("A man argues with his fridge.");
    expect(second!.user).toContain("The secret of skits.");
    expect(second!.user).not.toContain("The secret of hooks.");
  });

  test("he remembers his own life in both", async () => {
    const client = fakeClient(picks(), video());
    await writeVideo(client, prompts, lessons, situation);
    for (const { user } of client.prompts) expect(user).toContain("The fridge is empty again.");
    for (const { user } of client.prompts) expect(user).toContain("PAST VIDEOS");
  });

  test("shows him Kimi's idea, if she gave him one", async () => {
    const client = fakeClient(picks(), video());
    await writeVideo(client, prompts, lessons, { ...situation, kimisIdea: "Film the empty fridge" });
    expect(client.prompts[0]!.user).toContain('Kimi\'s idea for this one: "Film the empty fridge"');
  });

  test("may read nothing", async () => {
    const client = fakeClient(picks(), video());
    expect(await writeVideo(client, prompts, lessons, situation)).toMatchObject({ ok: true, lessons: [] });
    expect(client.prompts[1]!.user).not.toContain("The secret of");
  });

  test("asks again, saying why, when he picks a lesson that isn't there", async () => {
    const client = fakeClient(picks("magic"), picks("hooks"), video());
    expect(await writeVideo(client, prompts, lessons, situation)).toMatchObject({ ok: true, lessons: ["hooks"] });
    expect(client.prompts[1]!.user).toContain('There\'s no lesson called "magic".');
  });

  test("asks again when he picks more than he may", async () => {
    const client = fakeClient(picks("hooks", "skits", "story", "sound"), picks("hooks"), video());
    expect(await writeVideo(client, prompts, lessons, situation)).toMatchObject({ ok: true, lessons: ["hooks"] });
    expect(client.prompts[1]!.user).toContain(`You picked 4 lessons; the most is ${DIALS.video.maxLessons}.`);
  });

  test("asks again when the video is past the limits", async () => {
    const client = fakeClient(picks(), video({ shots: [] }), video());
    expect(await writeVideo(client, prompts, lessons, situation)).toMatchObject({ ok: true });
    expect(client.prompts[2]!.user).toContain("The video has 0 shots; it needs 1 to 12.");
  });

  test("gives no video after two replies that can't be used, and says why", async () => {
    const written = await writeVideo(fakeClient(picks(), "I filmed it!"), prompts, lessons, situation);
    expect(written).toEqual({ ok: false, reason: "Your reply wasn't a JSON object.", unreachable: false });
  });

  test("gives no video, and doesn't throw, when the AI can't be reached", async () => {
    const written = await writeVideo(fakeClient(new Error("no connection")), prompts, lessons, situation);
    expect(written).toEqual({ ok: false, reason: "no connection", unreachable: true });
  });
});

describe("a video that's too much like another of his", () => {
  const FRIDGE = { filmedAt: 1, title: "Night five", idea: "He looks in his empty fridge.", words: "Night five" };
  /** Says the ones with these titles are too much like FRIDGE. */
  const like = (...titles: string[]) => ({ list }: { list: { title: string } }) => (titles.includes(list.title) ? FRIDGE : null);
  const about = (idea: string): string => JSON.stringify({ idea, lessons: [] });

  test("he's told which, and writes another idea instead", async () => {
    const client = fakeClient(picks(), video(), about("He loses to a pigeon."), video({ title: "Pigeon" }));
    const written = await writeVideo(client, prompts, lessons, situation, like("Me and my fridge"));
    expect(written).toMatchObject({ ok: true, idea: "He loses to a pigeon.", list: { title: "Pigeon" }, tooMuchLike: null });
    expect(client.prompts[0]!.user).not.toContain("a lot like");
    expect(client.prompts[2]!.user).toContain('"Me and my fridge", but it\'s a lot like "Night five", which you already have (He looks in his empty fridge.)');
    expect(client.prompts[3]!.user).toContain("He loses to a pigeon.");
  });

  test("the last one he may try is kept, with a warning, when that's too alike as well", async () => {
    const { redos } = DIALS.video.originality;
    const client = fakeClient(picks(), video());
    expect(await writeVideo(client, prompts, lessons, situation, () => FRIDGE)).toMatchObject({ ok: true, tooMuchLike: { title: "Night five" } });
    expect(client.prompts).toHaveLength(2 * (1 + redos));
  });

  test("a second go that comes to nothing leaves him the first one, with its warning", async () => {
    for (const nothing of [new Error("no connection"), "I can't think of anything."]) {
      const written = await writeVideo(fakeClient(picks(), video(), nothing), prompts, lessons, situation, like("Me and my fridge"));
      expect(written).toMatchObject({ ok: true, list: { title: "Me and my fridge" }, tooMuchLike: { title: "Night five" } });
    }
  });
});

test("the script prompt explains every choice on the menu", () => {
  const menu = [...SHOT_POSES, ...SHOT_ANGLES, ...SHOT_MOVES, ...SHOT_SOUNDS, ...SHOT_SPEEDS, ...MANDO_MOODS];
  for (const word of menu) expect(prompts.script.system).toMatch(new RegExp(`\\b${word}\\b`));
});

test("the script prompt has the same limits as the code", () => {
  const { shots, seconds, titleMaxChars, onScreenMaxChars, maxHashtags } = DIALS.video;
  expect(titleMaxChars).toBe(onScreenMaxChars);
  expect(prompts.script.system).toContain(`${shots.min} to ${shots.max} shots, and ${seconds.min} to ${seconds.max} seconds`);
  expect(prompts.script.system).toContain(`at most ${titleMaxChars} characters`);
  expect(prompts.script.system).toContain(`at most ${maxHashtags} hashtags`);
});

describe("a video about something he looked up", () => {
  const interests = { text: "## What you're into right now\n\n- chess\n  - fact 1: Queens move any way they like.", topics: ["chess"], facts: [{ topic: "chess", fact: "Queens move any way they like." }] };
  const idea = (change: object) => JSON.stringify({ idea: "Chess with the fridge.", lessons: [], ...change });

  test("has the fact word for word when he writes it, and is kept track of", async () => {
    const client = fakeClient(idea({ interest: "chess", fact: 1 }), video());
    const written = await writeVideo(client, prompts, lessons, { ...situation, interests });
    expect(client.prompts[0]?.user).toContain("What you're into right now");
    expect(client.prompts[1]?.user).toContain("Queens move any way they like.");
    expect(written).toMatchObject({ ok: true, idea: "Chess with the fridge.", about: { topic: "chess", fact: "Queens move any way they like." } });
  });

  test("or about something else, whatever he fills in", async () => {
    for (const change of [{}, { interest: null, fact: null }, { interest: "bees", fact: 9 }, { interest: 4, fact: "one" }]) {
      const written = await writeVideo(fakeClient(idea(change), video()), prompts, lessons, { ...situation, interests });
      expect(written).toMatchObject({ ok: true });
      expect(written).not.toHaveProperty("about");
    }
  });
});
