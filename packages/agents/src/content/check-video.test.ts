import { shotListSchema, type ShotList } from "@kimi-mando/shared";
import { describe, expect, test } from "vitest";
import { fakeClient } from "../brain/fake-client";
import { againstTheRules, checkVideo } from "./check-video";
import { loadVideoPrompts } from "./write-video";

const prompt = loadVideoPrompts().check;
const video = (change: object = {}, shot: object = {}): ShotList =>
  shotListSchema.parse({ title: "Me and my fridge", caption: "send help #fridge", shots: [{ pose: "cooking", angle: "closeUp", line: "We need to talk.", onScreen: "ROUND 1", ...shot }], ...change });
const fine = JSON.stringify({ ok: true, reason: "" });

describe("the fixed rules", () => {
  test.each([
    ["title", (words: string) => video({ title: words })],
    ["line", (words: string) => video({}, { line: words })],
    ["words on screen", (words: string) => video({}, { onScreen: words })],
    ["caption", (words: string) => video({ caption: words })],
  ])("look at the %s", (_, saying) => {
    expect(againstTheRules(saying("more at www.mandoscouch.com"))).toBe("it has a link in it");
    expect(againstTheRules(saying("link: mandoscouch.com/best"))).toBe("it has a link in it");
    expect(againstTheRules(saying("thanks @some.mate"))).toBe("it tags another account");
    expect(againstTheRules(saying("what a FUCKING day"))).toBe("it has a word in it they don't allow");
  });

  test("leave ordinary words alone", () => {
    for (const words of ["I live in Scunthorpe", "Dinner @ 6", "Wait... what? No.", "Rent is $1.50 over. Again", "He said no.Then yes"]) {
      expect(againstTheRules(video({ caption: words }))).toBeNull();
    }
  });
});

describe("checkVideo", () => {
  test("fine when the rules and the checker agree", async () => {
    expect(await checkVideo(fakeClient(fine), prompt, video())).toEqual({ verdict: "fine" });
  });

  test("shows the checker every word of the video", async () => {
    const client = fakeClient(fine);
    await checkVideo(client, prompt, video());
    for (const words of ["Me and my fridge", "send help #fridge", "We need to talk.", "ROUND 1"]) expect(client.prompts[0]!.user).toContain(words);
  });

  test("refused by a rule, without asking the checker", async () => {
    const client = fakeClient(fine);
    expect(await checkVideo(client, prompt, video({ caption: "@mate" }))).toEqual({ verdict: "refused", reason: "it tags another account" });
    expect(client.prompts).toHaveLength(0);
  });

  test("refused by the checker, with its reason", async () => {
    expect(await checkVideo(fakeClient(JSON.stringify({ ok: false, reason: "it gives medical advice" })), prompt, video())).toEqual({ verdict: "refused", reason: "it gives medical advice" });
  });

  test("refused even if the checker forgets to say why", async () => {
    expect(await checkVideo(fakeClient(JSON.stringify({ ok: false })), prompt, video())).toEqual({ verdict: "refused", reason: "it's against their rules" });
  });

  test("asks again after a reply that makes no sense, and never takes one as a yes", async () => {
    expect(await checkVideo(fakeClient("Looks great!", fine), prompt, video())).toEqual({ verdict: "fine" });
    expect(await checkVideo(fakeClient("Looks great!"), prompt, video())).toMatchObject({ verdict: "notChecked" });
    expect(await checkVideo(fakeClient(JSON.stringify({ ok: "yes" })), prompt, video())).toMatchObject({ verdict: "notChecked" });
  });

  test("isn't checked when the AI can't be reached", async () => {
    expect(await checkVideo(fakeClient(new Error("429 too many requests")), prompt, video())).toEqual({ verdict: "notChecked", reason: "429 too many requests" });
  });
});
