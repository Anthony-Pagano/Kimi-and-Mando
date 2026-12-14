import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { errorBody, startFakeInstagram, type FakeInstagram } from "../test-helpers/fake-instagram";
import { createInstagramApi, InstagramError } from "./api";

let fake: FakeInstagram;
beforeEach(async () => void (fake = await startFakeInstagram()));
afterEach(() => fake.close());
const api = (longestCallMs = 2000) => createInstagramApi({ baseUrl: fake.url, version: "v27.0", longestCallMs, account: null, token: () => "FIRST-TOKEN" });
const problem = (promise: Promise<unknown>): Promise<InstagramError> => promise.then(() => { throw new Error("it worked"); }, (error: InstagramError) => error);

describe("talking to Instagram", () => {
  it("makes a Reel in the author's three steps, labelled as made by AI", async () => {
    fake.files.set("a.mp4", Buffer.from("video"));
    const reel = { videoUrl: `${fake.url}/public/a.mp4`, caption: "day 1 #sydney" };
    const container = await api().createReel(reel);
    const request = fake.seen.find(({ method, path }) => method === "POST" && path === "/v27.0/178/media")!;
    expect(JSON.parse(request.body.toString())).toEqual({ media_type: "REELS", video_url: reel.videoUrl, caption: reel.caption, share_to_feed: true, is_ai_generated: true });
    expect(request.authorization).toBe("Bearer FIRST-TOKEN");
    expect(await api().status(container)).toBe("IN_PROGRESS");
    expect(await api().status(container)).toBe("FINISHED");
    expect(await api().publish(container)).toBe("m1");
    expect(await api().status(container)).toBe("PUBLISHED");
    expect(await api().latest()).toEqual([{ id: "m1", at: Date.parse(fake.published[0]!.timestamp) }]);
  });

  it("says whose account it is, and gets a new login", async () => {
    expect(await api().me()).toEqual({ userId: "178", username: "mando.makes", followers: 0 });
    expect(await api().renew()).toBe("FIRST-TOKEN+");
    expect(Object.fromEntries(fake.seen.at(-1)!.query)).toEqual({ grant_type: "ig_refresh_token", access_token: "FIRST-TOKEN" });
  });

  it("with a key from Facebook's side, goes by the account's number and never asks who it is", async () => {
    const facebook = createInstagramApi({ baseUrl: fake.url, version: "v27.0", longestCallMs: 2000, account: "178", token: () => "FIRST-TOKEN" });
    fake.files.set("a.mp4", Buffer.from("video"));
    fake.followers = 12;
    fake.busyFor = 0;
    const container = await facebook.createReel({ videoUrl: `${fake.url}/public/a.mp4`, caption: "" });
    expect(await facebook.status(container)).toBe("FINISHED");
    expect(await facebook.publish(container)).toBe("m1");
    expect(await facebook.latest()).toMatchObject([{ id: "m1" }]);
    expect(await facebook.me()).toEqual({ userId: "178", username: "mando.makes", followers: 12 });
    expect(fake.seen.map(({ path }) => path)).not.toContain("/v27.0/me");
    for (const { path, authorization } of fake.seen.filter((asked) => asked.path.startsWith("/v27.0"))) expect([path, authorization]).toEqual([path, "Bearer FIRST-TOKEN"]);
  });

  it("knows how many follow it, or that it doesn't know, and that never gets in the way", async () => {
    for (const [said, followers] of [[41, 41], ["41", 41], [undefined, null], [null, null], ["many", null]]) {
      fake.followers = said;
      expect(await api().me()).toMatchObject({ username: "mando.makes", followers });
    }
  });

  it("reads a post's views and likes", async () => {
    fake.insights.set("p1", { views: 312, likes: 4 });
    expect(await api().numbers("p1")).toEqual({ views: 312, likes: 4 });
    expect(Object.fromEntries(fake.seen.at(-1)!.query)).toEqual({ metric: "views,likes" });
    fake.wrong = () => ({ status: 200, body: { data: [{ name: "views", total_value: { value: 7 } }] } }); // the other way Instagram writes a number, and his likes hidden
    expect(await api().numbers("p1")).toEqual({ views: 7, likes: null });
  });

  it("only takes a post for gone if it isn't on the account either", async () => {
    const gone = { status: 400, body: errorBody(100, "Object with ID 'm1' does not exist, cannot be loaded due to missing permissions", 33) };
    fake.wrong = ({ path }) => (path.endsWith("/insights") ? gone : null);
    expect(await api().numbers("m1")).toEqual({ views: null, likes: null });
    fake.published.push({ id: "m1", caption: "", timestamp: "2026-12-16T01:00:00+0000" });
    expect((await problem(api().numbers("m1"))).message).toContain("does not exist"); // it's there, so this is some other trouble
    fake.published.length = 0;
    fake.wrong = ({ path }) => (path.endsWith("/insights") ? gone : "dropBefore");
    expect((await problem(api().numbers("m1"))).message).toContain("no answer"); // nobody could say
  });

  it("doesn't take a question that Instagram no longer understands for a video without views", async () => {
    fake.wrong = () => ({ status: 400, body: errorBody(100, "(#100) metric[0] must be one of the following values: plays") });
    expect((await problem(api().numbers("m1"))).message).toContain("must be one of");
  });

  it("tells a blocked login or account from anything that may pass", async () => {
    const codes: [number, number | undefined, boolean][] = [
      [190, undefined, true], [102, undefined, true], [10, undefined, true], [200, undefined, true], [25, 2207050, true], [368, undefined, true], [4, 2207051, true], [9, 2207042, true],
      [1, undefined, false], [2, undefined, false], [4, undefined, false], [100, undefined, false], [9004, 2207052, false],
    ];
    for (const [code, subcode, blocked] of codes) {
      fake.wrong = () => ({ status: 400, body: errorBody(code, "Nope", subcode) });
      const error = await problem(api().me());
      expect(error, String(code)).toBeInstanceOf(InstagramError);
      expect([code, error.blocked]).toEqual([code, blocked]);
      expect(error.message).toContain(`Nope (code ${code}`);
    }
  });

  it("an answer that makes no sense, a lost one, and none at all are errors that may pass", async () => {
    for (const wrong of [{ status: 502, body: "<html>" }, { status: 200, body: "<html>" }, { status: 200, body: {} }, "dropBefore", "silent"] as const) {
      fake.wrong = () => wrong;
      expect((await problem(api(100).me())).blocked).toBe(false);
    }
  });

  it("never follows an answer to somewhere else", async () => {
    let elsewhere = 0;
    const other = createServer((_, response) => (elsewhere++, response.end("{}"))).listen(0);
    const { port } = other.address() as AddressInfo;
    const moved = createServer((_, response) => response.writeHead(302, { Location: `http://localhost:${port}/` }).end()).listen(0);
    const away = createInstagramApi({ baseUrl: `http://127.0.0.1:${(moved.address() as AddressInfo).port}`, version: "v27.0", account: null, longestCallMs: 1000, token: () => "T" });
    expect((await problem(away.renew())).message).toContain("no answer");
    expect(elsewhere).toBe(0);
    other.close();
    moved.close();
  });

  it("never puts the token in an error", async () => {
    fake.wrong = () => ({ status: 400, body: errorBody(190, "Bad token FIRST-TOKEN in ?access_token=FIRST-TOKEN") });
    for (const call of [api().me, api().renew]) expect((await problem(call())).message).not.toContain("FIRST-TOKEN");
    const nowhere = createInstagramApi({ baseUrl: "http://127.0.0.1:1", version: "v27.0", account: null, longestCallMs: 500, token: () => "FIRST TOKEN" });
    expect((await problem(nowhere.renew())).message).not.toMatch(/FIRST.{1,3}TOKEN/);
  });
});
