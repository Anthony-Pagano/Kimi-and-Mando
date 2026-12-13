import { existsSync, writeFileSync } from "node:fs";
import type { VideoWork } from "@kimi-mando/shared";
import { beforeEach, describe, expect, it } from "vitest";
import { workOnce } from "./worker";

const WORK: VideoWork = {
  id: "a".repeat(32),
  list: { title: "Fridge", caption: "", shots: [{ pose: "cooking", angle: "closeUp", face: "bored", line: "Hi.", onScreen: "", move: "still", sound: "none", speed: "normal" }] },
  time: "15:30",
  mess: 20,
};
interface Asked { readonly what: string; readonly key: string | null; readonly body: string }
let asked: Asked[];
let answers: Record<string, (() => Response)[]>;
/** A stand-in for the site: each request gets the next answer for it, and the last one from then on. */
const site: typeof fetch = async (url, init) => {
  const what = `${init?.method ?? "GET"} ${String(url)}`;
  const body = init?.body == null ? "" : await new Response(init.body).text();
  asked.push({ what, key: new Headers(init?.headers).get("authorization"), body });
  const left = answers[what] ?? [];
  const next = left.length > 1 ? left.shift() : left[0];
  if (next === undefined) throw new Error(`nobody answers ${what}`);
  return next();
};
const status = (code: number) => () => new Response(null, { status: code });
const GET = "GET https://mando.example/work";
const PUT = `PUT https://mando.example/work/${WORK.id}`;
const FAILED = `POST https://mando.example/work/${WORK.id}/failed`;

let madeAt: string | null;
const once = (make = async (_work: VideoWork, out: string) => writeFileSync((madeAt = out), "the video")) =>
  workOnce({ site: "https://mando.example/", key: "the-key", make, fetch: site, retryMs: [1, 1, 1], say: () => {} });

beforeEach(() => {
  asked = [];
  madeAt = null;
  answers = { [GET]: [() => Response.json(WORK)], [PUT]: [status(200)], [FAILED]: [status(200)] };
});

describe("the video worker", () => {
  it("fetches the video to make, makes it, sends it back, and clears up", async () => {
    let given: VideoWork | null = null;
    expect(await once(async (work, out) => ((given = work), writeFileSync((madeAt = out), "the video")))).toBe("made");
    expect(given).toEqual(WORK);
    expect(asked.map(({ what, key }) => [what, key])).toEqual([[GET, "Bearer the-key"], [PUT, "Bearer the-key"]]);
    expect(asked[1]!.body).toBe("the video");
    expect(existsSync(madeAt!)).toBe(false);
  });

  it("does nothing when there's nothing to make", async () => {
    answers[GET] = [status(204)];
    expect(await once()).toBe("nothing");
    expect(asked).toHaveLength(1);
  });

  it("keeps trying to send it: the server may be starting again", async () => {
    answers[PUT] = [() => { throw new Error("no connection"); }, status(502), status(404), status(200)];
    expect(await once()).toBe("made");
    expect(asked.filter(({ what }) => what === PUT).map(({ body }) => body)).toEqual(Array(4).fill("the video"));
    answers[PUT] = [status(502)];
    await expect(once()).rejects.toThrow("The site wouldn't take the video: it said 502");
  });

  it("says why it couldn't make one, so it isn't waited for", async () => {
    expect(await once(async () => { throw new Error("the browser broke"); })).toBe("failed");
    expect(asked.map(({ what }) => what)).toEqual([GET, FAILED]);
    expect(asked[1]!.body).toBe("the browser broke");
  });

  it("stops if the key is wrong, or what it's given isn't a video to make", async () => {
    answers[GET] = [status(404)];
    await expect(once()).rejects.toThrow(/VIDEO_WORKER_KEY/);
    answers[GET] = [() => Response.json({ ...WORK, id: "../../etc" })];
    await expect(once()).rejects.toThrow();
    expect(madeAt).toBeNull();
  });

  it("only sends its key over a safe connection, or to this computer", async () => {
    const at = (address: string) => workOnce({ site: address, key: "k", make: async () => {}, fetch: async () => new Response(null, { status: 204 }), retryMs: [], say: () => {} });
    await expect(at("http://mando.example")).rejects.toThrow(/https/);
    expect(await at("http://127.0.0.1:8787")).toBe("nothing");
  });
});
