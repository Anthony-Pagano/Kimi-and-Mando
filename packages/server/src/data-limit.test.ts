import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { createServer, request } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { ServerMessage } from "@kimi-mando/shared";
import { afterEach, describe, expect, it } from "vitest";
import { WebSocket } from "ws";
import { allowanceFor, limitData } from "./data-limit";
import type { Page } from "./page";
import { SERVER_SETTINGS } from "./settings";
import { startViewerServer, type ViewerServer } from "./viewers";

const DAY = 24 * 60 * 60_000;
const LAST_DAY = Date.parse("2026-12-30T21:00:00Z"); // 31 December in Sydney: all that's left is for today
const newFile = () => join(mkdtempSync(join(tmpdir(), "data-")), "data-sent.json");
const month = (bytes: number, finishBytes = 0) => ({ bytes, leastPerDay: 0, finishBytes, saveMs: 60_000 });

let server: ViewerServer | null = null;
afterEach(async () => {
  await server?.close();
  server = null;
});

const file = (type: string, bytes: number) => ({ type, body: Buffer.alloc(bytes, "x"), zipped: null, etag: `"${bytes}"`, caching: "no-cache" });
const PAGE: Page = new Map([
  ["/index.html", file("text/html; charset=utf-8", 1000)],
  ["/models/mando.glb", file("model/gltf-binary", 100_000)],
]);
const hello = () => ({ type: "hello" }) as unknown as ServerMessage;

function get(path: string): Promise<{ status: number; body: string }> {
  return new Promise((resolve, reject) => {
    const asked = request({ host: "127.0.0.1", port: server?.port, path, agent: false }, (response) => {
      let body = "";
      response.on("data", (part: Buffer) => (body += String(part)));
      response.on("end", () => resolve({ status: response.statusCode ?? 0, body }));
    });
    asked.on("error", reject);
    asked.end();
  });
}

/** How a new viewer is received: the first message's type, or the number it was closed with. */
function watch(): Promise<{ got: string | number; socket: WebSocket }> {
  const socket = new WebSocket(`ws://127.0.0.1:${server?.port}/`);
  return new Promise((resolve, reject) => {
    socket.once("message", (data) => resolve({ got: (JSON.parse(String(data)) as { type: string }).type, socket }));
    socket.once("close", (code) => resolve({ got: code, socket }));
    socket.once("error", reject);
  });
}

describe("today's share of the month's data", () => {
  const GB = 1e9;
  const limit = { bytes: 15 * GB, leastPerDay: 0.25 * GB };

  it("is an equal part of what's left, for each day that's left", () => {
    expect(allowanceFor("2026-12-01", 0, limit)).toBeCloseTo((15 * GB) / 31);
    expect(allowanceFor("2026-12-22", 5 * GB, limit)).toBeCloseTo(1 * GB); // 10 GB for 10 days
    expect(allowanceFor("2026-12-31", 12 * GB, limit)).toBeCloseTo(3 * GB); // a quiet month leaves a lot for its last day
    expect(allowanceFor("2027-02-28", 14 * GB, limit)).toBeCloseTo(1 * GB);
  });

  it("is never less than 50 first visits, even if the month's data is gone", () => {
    expect(allowanceFor("2026-12-10", 15 * GB, limit)).toBe(0.25 * GB);
    expect(allowanceFor("2026-12-10", 20 * GB, limit)).toBe(0.25 * GB);
  });

  it("with the real numbers: 50 visitors fit every single day, and the month still stays within the free $5 on Fly.io", () => {
    const real = SERVER_SETTINGS.dataPerMonth;
    const firstVisit = 5_000_000;
    expect(real.leastPerDay).toBeGreaterThanOrEqual(50 * firstVisit);
    let sent = 0;
    for (let day = 1; day <= 31; day++) {
      const share = allowanceFor(`2026-12-${String(day).padStart(2, "0")}`, sent, real);
      expect(share).toBeGreaterThanOrEqual(50 * firstVisit);
      sent += share + real.finishBytes; // the worst: every day full, and over by all that's allowed
    }
    const machineAndDisk = 3.69 + 0.15;
    const dollarsPerGB = 0.06; // data to Australia, rounded up
    expect(machineAndDisk + (sent / 1e9) * dollarsPerGB).toBeLessThan(5);
  });
});

describe("the count of the month's data", () => {
  /** A limit on a server that sends nothing by itself, so only what's in its file counts. */
  const open = (path: string, now: () => number, bytes = 1000) => limitData(createServer(), month(bytes), { path, now, log: () => {} });

  it("is kept through a restart, and starts again on the 1st", () => {
    const path = newFile();
    writeFileSync(path, JSON.stringify({ day: "2026-12-31", before: 600, today: 400 }));
    let now = LAST_DAY;
    const limit = open(path, () => now);
    expect(limit.newVisitors()).toBe(false);
    limit.save();
    expect(JSON.parse(readFileSync(path, "utf8"))).toEqual({ day: "2026-12-31", before: 600, today: 400 });
    now += DAY;
    expect(limit.newVisitors()).toBe(true);
    limit.save();
    expect(JSON.parse(readFileSync(path, "utf8"))).toEqual({ day: "2027-01-01", before: 0, today: 0 });
  });

  it("adds yesterday to the month when a new day begins", () => {
    const path = newFile();
    writeFileSync(path, JSON.stringify({ day: "2026-12-30", before: 600, today: 400 }));
    const limit = open(path, () => LAST_DAY);
    expect(limit.newVisitors()).toBe(false); // the month's 1000 are gone
    limit.save();
    expect(JSON.parse(readFileSync(path, "utf8"))).toEqual({ day: "2026-12-31", before: 1000, today: 0 });
  });

  it("starts from 0 and says so if its file is damaged: the site is worth more than the count", () => {
    const path = newFile();
    for (const bad of ["", "{", "null", "[]", '{"day":"soon","before":0,"today":0}', '{"day":"2026-12-31","before":-5,"today":0}', '{"day":"2026-12-31","before":0}']) {
      writeFileSync(path, bad);
      const said: string[] = [];
      const limit = limitData(createServer(), month(1000), { path, now: () => LAST_DAY, log: (text) => said.push(text) });
      expect([bad, limit.newVisitors(), said.length]).toEqual([bad, true, 1]);
    }
  });
});

describe("the data limit, for visitors", () => {
  it("turns new visitors away once it's reached, kindly, and lets them in again the next day in Sydney", async () => {
    let now = LAST_DAY;
    const path = newFile();
    server = await startViewerServer({ port: 0, hello, page: PAGE, dataPerMonth: { limit: month(150_000), path, now: () => now } });
    expect((await get("/")).body).toBe("x".repeat(1000));
    const early = await watch();
    expect(early.got).toBe("hello");
    for (let i = 0; i < 2; i++) expect((await get("/models/mando.glb")).status).toBe(200);

    const late = await get("/");
    expect(late.status).toBe(503);
    expect(late.body).toContain("tomorrow");
    expect((await get("/models/mando.glb")).status).toBe(503);
    expect((await watch()).got).toBe(1013); // "try again later": the page already knows it
    expect((await get("/up")).status).toBe(200); // or the host would think the server is broken

    // Whoever was watching already goes on.
    const next = new Promise((resolve) => early.socket.once("message", (data) => resolve(JSON.parse(String(data)))));
    server.broadcast({ type: "update" } as unknown as ServerMessage);
    expect(await next).toEqual({ type: "update" });

    now += DAY;
    expect((await get("/")).status).toBe(200);
    const again = await watch();
    expect(again.got).toBe("hello");
    again.socket.close();
    early.socket.close();
    await server.close();
    server = null;
    expect(JSON.parse(readFileSync(path, "utf8"))).toMatchObject({ day: "2027-01-01", before: 0 }); // written down when it stops
  });

  it("lets someone who already has the page load the rest of it", async () => {
    server = await startViewerServer({ port: 0, hello, page: PAGE, dataPerMonth: { limit: month(100_000, 250_000), path: newFile(), now: () => LAST_DAY } });
    await get("/models/mando.glb");
    expect((await get("/")).status).toBe(503);
    expect((await get("/models/mando.glb")).status).toBe(200);
    const viewer = await watch();
    expect(viewer.got).toBe("hello");
    viewer.socket.close();
  });

  it("counts what viewers are sent live too", async () => {
    server = await startViewerServer({ port: 0, hello: () => ({ type: "hello", long: Array.from({ length: 20_000 }, () => Math.random()) }) as unknown as ServerMessage, page: PAGE, dataPerMonth: { limit: month(100_000), path: newFile(), now: () => LAST_DAY } });
    expect((await get("/")).status).toBe(200);
    const viewer = await watch();
    expect((await get("/")).status).toBe(503);
    viewer.socket.close();
  });

  it("has no limit unless it's given one", async () => {
    server = await startViewerServer({ port: 0, hello, page: PAGE });
    for (let i = 0; i < 12; i++) await get("/models/mando.glb");
    expect((await get("/")).status).toBe(200);
  });
});
