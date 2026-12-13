import { randomBytes } from "node:crypto";
import { fakeClient, loadPromptSet, loadVideoTools } from "@kimi-mando/agents";
import { PROTOCOL_VERSION, type ServerMessage, type Speed } from "@kimi-mando/shared";
import { createWorld } from "@kimi-mando/sim";
import { afterEach, describe, expect, it } from "vitest";
import { WebSocket } from "ws";
import { newGame, openGame } from "./game";
import { startViewerServer, type ViewerServer } from "./viewers";

const T = Date.parse("2026-12-15T21:00:00Z");
let server: ViewerServer | null = null;
afterEach(async () => {
  await server?.close();
  server = null;
});

/** A viewer that collects every message it gets. */
async function viewer(port: number) {
  const socket = new WebSocket(`ws://127.0.0.1:${port}/`);
  const got: ServerMessage[] = [];
  const waiters: (() => void)[] = [];
  socket.on("message", (data) => {
    got.push(JSON.parse(String(data)) as ServerMessage);
    for (const w of waiters.splice(0)) w();
  });
  await new Promise((resolve) => socket.once("open", resolve));
  const until = async (n: number) => {
    while (got.length < n) await new Promise<void>((resolve) => waiters.push(resolve));
  };
  return { socket, got, until };
}

const settle = () => new Promise((resolve) => setTimeout(resolve, 50));

/** Waits until `check` is true (polling), so a busy machine can't make a test fail by being slow. */
async function waitFor(check: () => boolean): Promise<void> {
  while (!check()) await new Promise((resolve) => setTimeout(resolve, 10));
}

describe("the viewer server", () => {
  it("listens only on this machine (127.0.0.1), not on the network", async () => {
    server = await startViewerServer({ port: 0, hello: () => ({ type: "update" }) as unknown as ServerMessage, onSetSpeed: () => {} });
    expect(server.host).toBe("127.0.0.1");
  });

  it("listens to other computers only when it's told to", async () => {
    server = await startViewerServer({ port: 0, open: true, hello: () => ({ type: "update" }) as unknown as ServerMessage });
    expect(server.host).toBe("0.0.0.0");
  });

  it("greets each viewer with a hello, then sends every update to all of them", async () => {
    const game = openGame(newGame(createWorld(T), 1, "fastForward"), {
      ...loadPromptSet(),
      mandoClient: fakeClient(JSON.stringify({ thought: "Eh.", speech: "", action: "scrollPhone", minutes: 30 })),
      kimiClient: fakeClient(JSON.stringify({ thought: "Hm.", speech: "", action: "wait" })),
      videos: loadVideoTools(fakeClient("")),
    });
    server = await startViewerServer({ port: 0, hello: game.hello, onSetSpeed: game.setSpeed });
    const a = await viewer(server.port);
    const b = await viewer(server.port);
    await a.until(1);
    await b.until(1);
    expect(a.got[0]).toMatchObject({ type: "hello", protocol: PROTOCOL_VERSION });
    server.broadcast(await game.step());
    await a.until(2);
    await b.until(2);
    expect(a.got[1]?.type).toBe("update");
    expect(b.got[1]).toEqual(a.got[1]);
    a.socket.close();
    b.socket.close();
  });

  it("agrees with the viewer to compress messages, and a hello with a whole game day in it arrives as it was sent", async () => {
    const state = createWorld(T);
    const clock = { speed: "realTime", rentDueAt: T, week: 1 } as const;
    const hello: ServerMessage = { type: "hello", protocol: PROTOCOL_VERSION, state, clock, backlog: [], past: Array.from({ length: 288 }, () => ({ state, clock, log: [] })) };
    server = await startViewerServer({ port: 0, hello: () => hello, onSetSpeed: () => {} });
    const a = await viewer(server.port);
    await a.until(1);
    expect(a.socket.extensions).toContain("permessage-deflate");
    expect(a.got[0]).toEqual(hello);
    a.socket.close();
  });

  it("takes no speed changes from anyone unless it was started with them allowed", async () => {
    const game = openGame(newGame(createWorld(T), 1, "realTime"), {
      ...loadPromptSet(),
      mandoClient: fakeClient(JSON.stringify({ thought: "Eh.", speech: "", action: "scrollPhone", minutes: 30 })),
      kimiClient: fakeClient(JSON.stringify({ thought: "Hm.", speech: "", action: "wait" })),
      videos: loadVideoTools(fakeClient("")),
    });
    server = await startViewerServer({ port: 0, hello: game.hello });
    const a = await viewer(server.port);
    a.socket.send(JSON.stringify({ type: "setSpeed", speed: "fastForward" }));
    await settle();
    server.broadcast(await game.step());
    await a.until(2); // still connected, and still at the same speed
    expect(a.got[1]).toMatchObject({ type: "update", clock: { speed: "realTime" } });
    a.socket.close();
  });

  it("with them allowed, accepts a setSpeed, and ignores junk without crashing or dropping anyone", async () => {
    const speeds: Speed[] = [];
    server = await startViewerServer({ port: 0, hello: () => ({ type: "hello" }) as never, onSetSpeed: (s) => speeds.push(s) });
    const a = await viewer(server.port);
    a.socket.send("not json");
    a.socket.send(JSON.stringify({ type: "setSpeed", speed: "ludicrous" }));
    a.socket.send(JSON.stringify({ type: "say", words: "Mando, Kimi hid your phone" }));
    a.socket.send(JSON.stringify({ type: "setSpeed", speed: "paused" }));
    await waitFor(() => speeds.length >= 1); // one socket's messages arrive in order, so the junk came first
    expect(speeds).toEqual(["paused"]);
    const big = await viewer(server.port);
    const bigClosed = new Promise((resolve) => big.socket.once("close", resolve));
    big.socket.send("x".repeat(100_000)); // too big: this viewer is cut off, nobody else is
    await bigClosed;
    a.socket.send(JSON.stringify({ type: "setSpeed", speed: "realTime" }));
    await waitFor(() => speeds.length >= 2);
    expect(speeds).toEqual(["paused", "realTime"]);
    a.socket.close();
  });
});

describe("crowds and bad connections", () => {
  const hello = () => ({ type: "hello" }) as unknown as ServerMessage;
  const closing = (socket: WebSocket) => new Promise<number>((resolve) => socket.once("close", resolve));

  it("tells one viewer too many that it's full, and lets them in once someone has left", async () => {
    server = await startViewerServer({ port: 0, hello, limits: { maxViewers: 2 } });
    const a = await viewer(server.port);
    const b = await viewer(server.port);
    await a.until(1);
    await b.until(1);
    const c = await viewer(server.port);
    expect(await closing(c.socket)).toBe(1013); // "try again later"
    expect(c.got).toEqual([]);
    server.broadcast({ type: "update" } as unknown as ServerMessage);
    await a.until(2); // the others go on watching
    const left = closing(b.socket);
    b.socket.close();
    await left;
    await settle();
    const d = await viewer(server.port);
    await d.until(1);
    a.socket.close();
    d.socket.close();
  });

  it("cuts off a viewer that has fallen far behind, so what's waiting for them can't fill the memory", async () => {
    server = await startViewerServer({ port: 0, hello, limits: { maxBehindBytes: 200_000 } });
    const good = await viewer(server.port);
    const stuck = await viewer(server.port);
    await good.until(1);
    await stuck.until(1);
    stuck.socket.pause(); // takes nothing more from the network
    const gone = closing(stuck.socket);
    for (let i = 0; i < 100; i++) {
      // Random, so it can't be zipped small.
      server.broadcast({ type: "update", noise: randomBytes(100_000).toString("base64") } as unknown as ServerMessage);
      await good.until(i + 2);
    }
    stuck.socket.resume();
    expect(await gone).toBe(1006); // cut off, not a polite goodbye
    expect(stuck.got.length).toBeLessThan(101);
    expect(good.got).toHaveLength(101);
    good.socket.close();
  });

  it("checks that everyone is still there, and lets go of those who don't answer", async () => {
    server = await startViewerServer({ port: 0, hello, limits: { pingMs: 300 } });
    const here = await viewer(server.port);
    const dead = new WebSocket(`ws://127.0.0.1:${server.port}/`, { autoPong: false });
    expect(await closing(dead)).toBe(1006);
    await here.until(1);
    server.broadcast({ type: "update" } as unknown as ServerMessage);
    await here.until(2);
    here.socket.close();
  });

  it("works out the hello once for everyone who comes between two updates", async () => {
    let made = 0;
    server = await startViewerServer({ port: 0, hello: () => ({ type: "hello", made: ++made }) as unknown as ServerMessage });
    const a = await viewer(server.port);
    const b = await viewer(server.port);
    await a.until(1);
    await b.until(1);
    expect(b.got[0]).toEqual(a.got[0]);
    server.broadcast({ type: "update" } as unknown as ServerMessage);
    const c = await viewer(server.port);
    await c.until(1);
    expect(c.got[0]).toMatchObject({ made: 2 }); // the world has moved on, so a new one
    for (const each of [a, b, c]) each.socket.close();
  });
});

describe("privacy on the wire", () => {
  it("nothing a viewer sends ever reaches an agent's prompt", async () => {
    const mandoClient = fakeClient(JSON.stringify({ thought: "Eh.", speech: "Hey.", action: "talkToKimi" }));
    const kimiClient = fakeClient(JSON.stringify({ thought: "Hm.", speech: "Hi.", action: "talkToMando" }));
    const game = openGame(newGame(createWorld(T), 1, "fastForward"), { ...loadPromptSet(), mandoClient, kimiClient, videos: loadVideoTools(fakeClient("")) });
    server = await startViewerServer({ port: 0, hello: game.hello, onSetSpeed: game.setSpeed });
    const a = await viewer(server.port);
    a.socket.send(JSON.stringify({ type: "say", to: "mando", words: "VIEWER-MARKER" }));
    a.socket.send(JSON.stringify({ type: "setSpeed", speed: "fastForward", words: "VIEWER-MARKER" }));
    await settle();
    for (let i = 0; i < 30; i++) server.broadcast(await game.step());
    const prompts = [...mandoClient.prompts, ...kimiClient.prompts];
    expect(prompts.length).toBeGreaterThan(5);
    for (const p of prompts) expect(p.system + p.user).not.toContain("VIEWER-MARKER");
    a.socket.close();
  });
});
