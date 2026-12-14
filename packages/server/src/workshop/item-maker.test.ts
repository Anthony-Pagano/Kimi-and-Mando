import { createServer, type IncomingHttpHeaders, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createItemMaker } from "./item-maker";
import { smallModel, smallPicture } from "./small-files";

const KEY = "wk-abc.ws-secret";
const GOOD = { ok: true, glb: smallModel().toString("base64"), picture: smallPicture().toString("base64"), numbers: { triangles: 12, parts: 1, materials: 1, size: [0.3, 0.3, 0.3] } };

let web: Server;
let address: string;
/** What was asked, and what is answered to the next ones. */
let asked: { method: string | undefined; url: string | undefined; headers: IncomingHttpHeaders; body: string }[];
let answers: { status: number; body: unknown; headers?: Record<string, string> }[];

beforeEach(async () => {
  asked = [];
  answers = [];
  web = createServer((request, response) => {
    let body = "";
    request.on("data", (part) => (body += String(part)));
    request.on("end", () => {
      asked.push({ method: request.method, url: request.url, headers: request.headers, body });
      const answer = answers.shift();
      if (answer === undefined) return; // never answers
      response.writeHead(answer.status, answer.headers).end(typeof answer.body === "string" ? answer.body : JSON.stringify(answer.body));
    });
  });
  await new Promise<void>((done) => web.listen(0, "127.0.0.1", done));
  address = `http://127.0.0.1:${(web.address() as AddressInfo).port}/make`;
});
afterEach(() => {
  web.closeAllConnections();
  web.close();
});

const make = (stop = new AbortController().signal, longestMs = 5_000, maxFileBytes = 10_000) =>
  createItemMaker({ url: address, key: KEY }, { longestMs, maxFileBytes, maxErrorCharacters: 50 })("import bpy\n", stop);

describe("asking the item maker", () => {
  it("sends the script with the key, and gets the model, its picture and its size", async () => {
    answers = [{ status: 200, body: GOOD }];
    expect(await make()).toEqual({ ok: true, model: smallModel(), picture: smallPicture(), size: [0.3, 0.3, 0.3] });
    expect(asked[0]).toMatchObject({ method: "POST", body: JSON.stringify({ script: "import bpy\n" }) });
    expect(asked[0]?.headers.authorization).toBe(`Bearer ${KEY}`);
  });

  it("waits on when Modal says that it takes longer: it sends us to another address for the answer", async () => {
    answers = [{ status: 303, body: "", headers: { location: "/make?call=1" } }, { status: 200, body: GOOD }];
    expect(await make()).toMatchObject({ ok: true });
    expect(asked[1]).toMatchObject({ method: "GET", url: "/make?call=1" });
    expect(asked[1]?.headers.authorization).toBe(`Bearer ${KEY}`);
  });

  it("passes on what's wrong with the script, but not a whole book", async () => {
    answers = [{ status: 200, body: { ok: false, kind: "script", error: `line 3: ${"x".repeat(100)}` } }];
    const made = await make();
    expect(made).toMatchObject({ ok: false, error: expect.stringMatching(/^line 3: x+$/) });
    expect(made.ok ? 0 : made.error.length).toBe(50);
  });

  it("throws when it's the item maker's trouble and not the script's, without saying the key", async () => {
    const trouble: [unknown, number][] = [
      [{ ok: false, kind: "box", error: "the item maker broke while making it" }, 200],
      ["no way in", 401],
      ["busy", 503],
      ["<html>", 200],
      [{ ok: true }, 200],
      [{ ...GOOD, glb: "A".repeat(100_000) }, 200],
    ];
    for (const [body, status] of trouble) {
      answers = [{ status, body }];
      const error = await make().catch((problem: unknown) => problem);
      expect(error, JSON.stringify(body).slice(0, 50)).toBeInstanceOf(Error);
      expect(String(error)).toContain("item maker");
      expect(String(error)).not.toContain(KEY);
    }
  });

  it("gives up after a while, at once when the server stops, and when nobody's there", async () => {
    await expect(make(undefined, 50)).rejects.toThrow("item maker");
    const stop = new AbortController();
    const waiting = make(stop.signal);
    stop.abort();
    await expect(waiting).rejects.toThrow("item maker");
    web.closeAllConnections();
    await new Promise((done) => web.close(done));
    await expect(make()).rejects.toThrow("couldn't be reached");
  });
});
