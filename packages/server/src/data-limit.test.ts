import { request } from "node:http";
import type { ServerMessage } from "@kimi-mando/shared";
import { afterEach, describe, expect, it } from "vitest";
import { WebSocket } from "ws";
import type { Page } from "./page";
import { SERVER_SETTINGS } from "./settings";
import { startViewerServer, type ViewerServer } from "./viewers";

const MORNING = Date.parse("2026-12-14T21:00:00Z"); // 8 in the morning in Sydney
const DAY = 24 * 60 * 60_000;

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

describe("the daily data limit", () => {
  it("turns new visitors away once it's reached, kindly, and lets them in again the next day in Sydney", async () => {
    let now = MORNING;
    server = await startViewerServer({ port: 0, hello, page: PAGE, dataPerDay: { bytes: 150_000, finishBytes: 0 }, now: () => now });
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
  });

  it("lets someone who already has the page load the rest of it", async () => {
    server = await startViewerServer({ port: 0, hello, page: PAGE, dataPerDay: { bytes: 100_000, finishBytes: 250_000 }, now: () => MORNING });
    await get("/models/mando.glb");
    expect((await get("/")).status).toBe(503);
    expect((await get("/models/mando.glb")).status).toBe(200);
    const viewer = await watch();
    expect(viewer.got).toBe("hello");
    viewer.socket.close();
  });

  it("counts what viewers are sent live too", async () => {
    server = await startViewerServer({ port: 0, hello: () => ({ type: "hello", long: Array.from({ length: 20_000 }, () => Math.random()) }) as unknown as ServerMessage, page: PAGE, dataPerDay: { bytes: 100_000, finishBytes: 0 }, now: () => MORNING });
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

  it("is small enough for a month to stay within the free $5 on Fly.io", () => {
    const { bytes } = SERVER_SETTINGS.dataPerDay;
    const fixed = 3.69 + 0.15; // the machine and the disk
    const perGigabyte = 0.06; // data to Australia, rounded up
    expect(fixed + (31 * bytes * perGigabyte) / 1e9).toBeLessThan(5);
  });
});
