import { shotListSchema, type ShotList } from "@kimi-mando/shared";
import { DIALS } from "@kimi-mando/sim";
import { describe, expect, test } from "vitest";
import { fakeClient } from "../brain/fake-client";
import { EMPTY_LONG_TERM } from "../memory/long-term";
import { EMPTY_MEMORY, rememberThought } from "../memory/short-term";
import { editVideo, readBack } from "./edit-video";
import { loadVideoPrompts } from "./write-video";

const prompts = loadVideoPrompts();
const list: ShotList = shotListSchema.parse({
  title: "Me and my fridge",
  caption: "Two stars. #fridge",
  shots: [
    { pose: "cooking", angle: "medium", face: "guilty", line: "Welcome to my fridge tonight.", onScreen: "DAY 4", move: "slowZoom", sound: "pop", speed: "slow" },
    { pose: "slump", angle: "high", line: "", sound: "sadTrombone" },
    { pose: "couchTalk", angle: "closeUp", line: "Two stars." },
  ],
});
const mind = { memory: rememberThought(EMPTY_MEMORY, { at: Date.parse("2026-12-16T15:00:00+11:00"), text: "The ending's weak." }), longTerm: EMPTY_LONG_TERM, pastVideos: "PAST VIDEOS" };
const change = (changes: object = {}): string => JSON.stringify({ plan: "Cut the middle.", decision: "change", title: "My fridge, reviewed", caption: "", shots: [{ pose: "cooking", angle: "closeUp", line: "It's just the light. That's all there is in here, and it's lovely, two stars." }], ...changes });
const edit = (...replies: (string | Error)[]) => {
  const client = fakeClient(...replies);
  return { client, answer: editVideo(client, prompts.edit, { list, refused: null, tooMuchLike: null }, mind) };
};

describe("reading a draft back", () => {
  const text = readBack(list);

  test("has every word and every choice in it", () => {
    for (const { pose, angle, face, line, onScreen, move, sound, speed } of list.shots) {
      for (const choice of [pose, angle, face, line, onScreen, move, sound, speed]) expect(text).toContain(choice);
    }
    expect(text).toContain("Me and my fridge");
    expect(text).toContain("Two stars. #fridge");
  });

  test("says when each shot starts, and how long it all is", () => {
    const { wordsPerSecond, pauseSeconds, silentShotSeconds } = DIALS.video.guess;
    const [first, second] = [5 / wordsPerSecond + pauseSeconds, silentShotSeconds];
    expect(text).toMatch(/^Shot 1, from 0 s/m);
    expect(text).toMatch(new RegExp(`^Shot 2, from ${Math.round(first)} s`, "m"));
    expect(text).toMatch(new RegExp(`^Shot 3, from ${Math.round(first + second)} s`, "m"));
    expect(text).toContain(`About ${Math.round(first + second + 2 / wordsPerSecond + pauseSeconds)} seconds in all.`);
  });

  test("says so when it's too long or too short to go up", () => {
    const { min, max } = DIALS.video.seconds;
    const long = { ...list, shots: Array.from({ length: 12 }, () => ({ ...list.shots[0]!, line: "one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen" })) };
    expect(readBack(long)).toContain(`That's too long: the most is ${max}.`);
    expect(readBack({ ...list, shots: list.shots.slice(2) })).toContain(`That's too short: the least is ${min}.`);
  });
});

describe("editVideo", () => {
  test("puts the draft and his own memories in front of him", async () => {
    const { client, answer } = edit(change());
    await answer;
    expect(client.prompts[0]!.user).toContain(readBack(list));
    expect(client.prompts[0]!.user).toContain("The ending's weak.");
    expect(client.prompts[0]!.user).not.toContain("wouldn't take it");
  });

  test("tells him why Instagram wouldn't take it", async () => {
    const client = fakeClient(change());
    await editVideo(client, prompts.edit, { list, refused: "it has a link in it", tooMuchLike: null }, mind);
    expect(client.prompts[0]!.user).toContain("Instagram wouldn't take it: it has a link in it");
  });

  test("warns him when it's too much like another of his, and leaves it to him", async () => {
    const client = fakeClient(change());
    await editVideo(client, prompts.edit, { list, refused: null, tooMuchLike: "Night five" }, mind);
    expect(client.prompts[0]!.user).toContain('It\'s a lot like "Night five", which you already have.');
    const { client: fine, answer } = edit(change());
    await answer;
    expect(fine.prompts[0]!.user).not.toContain("a lot like");
  });

  test("a change can say what it's about now", async () => {
    expect(await edit(change({ idea: "A fridge gets two stars." })).answer).toMatchObject({ response: { idea: "A fridge gets two stars." } });
    expect(await edit('{"decision":"bin","idea":null}').answer).toEqual({ ok: true, response: { decision: "bin" } });
    expect((await edit(change()).answer as { response: object }).response).not.toHaveProperty("idea");
  });

  test("a change is a whole new list", async () => {
    expect(await edit(change()).answer).toMatchObject({ ok: true, response: { decision: "change", list: { title: "My fridge, reviewed", shots: [{ line: expect.stringContaining("just the light"), move: "still" }] } } });
  });

  test("he can leave it as it is, or bin it, without writing it out again", async () => {
    expect(await edit('{"decision":"keep"}').answer).toEqual({ ok: true, response: { decision: "keep" } });
    expect(await edit('{"decision":"bin","title":"","shots":[]}').answer).toEqual({ ok: true, response: { decision: "bin" } });
  });

  test("asks again, saying why, when the change can't be used", async () => {
    const { client, answer } = edit(change({ shots: [] }), change());
    expect(await answer).toMatchObject({ ok: true });
    expect(client.prompts[1]!.user).toContain("The video has 0 shots; it needs 1 to 12.");
  });

  test("gives up after two replies that can't be used, and says if the AI couldn't be reached", async () => {
    expect(await edit("Looks good to me!").answer).toEqual({ ok: false, reason: "Your reply wasn't a JSON object.", unreachable: false });
    expect(await edit(new Error("no connection")).answer).toEqual({ ok: false, reason: "no connection", unreachable: true });
  });
});

describe("the editing prompt", () => {
  /** The part of a prompt under one heading. */
  const section = (text: string, heading: string): string | undefined => text.split(/^## /m).find((part) => part.startsWith(heading));

  test.each(["What each shot has", "Limits", "What Instagram won't take"])("says the same as the script prompt under %s (change both)", (heading) => {
    expect(section(prompts.script.system, heading)).toBeDefined();
    expect(section(prompts.edit.system, heading)).toBe(section(prompts.script.system, heading));
  });

  test("names every decision he can make", () => {
    for (const word of ["change", "keep", "bin"]) expect(prompts.edit.system).toContain(`"${word}"`);
  });
});
