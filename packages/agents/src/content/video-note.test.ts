import { DIALS } from "@kimi-mando/sim";
import { shotListSchema, type PostedVideo } from "@kimi-mando/shared";
import { describe, expect, it } from "vitest";
import { fakeClient } from "../brain/fake-client";
import { EMPTY_LONG_TERM } from "../memory/long-term";
import { EMPTY_MEMORY, rememberThought } from "../memory/short-term";
import { writeNote } from "./video-note";
import { loadVideoPrompts } from "./write-video";

const video: PostedVideo = {
  filmedAt: 1, postedAt: 1, upAt: 1, views: 312, likes: 4, result: "dead",
  list: shotListSchema.parse({ title: "Fridge", caption: "Two stars", shots: [{ pose: "cooking", angle: "wide", line: "It was just the light." }] }),
};
const mind = { memory: rememberThought(EMPTY_MEMORY, { at: 1, text: "I liked that one." }), longTerm: EMPTY_LONG_TERM, pastVideos: "PAST VIDEOS" };
const note = (text: unknown) => JSON.stringify({ note: text });
const write = async (...replies: (string | Error)[]) => {
  const client = fakeClient(...replies);
  return { client, answer: await writeNote(client, loadVideoPrompts().note, video, mind) };
};

describe("his note about how a video did", () => {
  it("is written with the video, its numbers, his past videos and his memories in front of him", async () => {
    const { client, answer } = await write(note("  Nobody\ncares about fridges. "));
    expect(answer).toEqual({ ok: true, response: "Nobody cares about fridges." });
    const { user } = client.prompts[0]!;
    for (const part of ["It was just the light.", "312 views, 4 likes: dead", "PAST VIDEOS", "I liked that one."]) expect(user).toContain(part);
  });

  it("may be nothing at all", async () => expect((await write(note(""))).answer).toEqual({ ok: true, response: "" }));

  it("is asked for again if it's too long, and is no note if that's no better", async () => {
    const long = note("a".repeat(DIALS.video.noteMaxChars + 1));
    const { client, answer } = await write(long, long);
    expect(answer).toMatchObject({ ok: false, unreachable: false });
    expect(client.prompts[1]!.user).toContain(`at most ${DIALS.video.noteMaxChars}`);
  });

  it("can be tried again later if the AI is down", async () => expect((await write(new Error("503"))).answer).toMatchObject({ ok: false, unreachable: true }));
});
