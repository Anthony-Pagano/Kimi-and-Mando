// Starts the real program, as it runs on a public site, to check that its
// safety features are connected. With a limit of $0 a day it never asks the
// AI anything, and the key is a made-up one.

import { spawn, spawnSync, type ChildProcess } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import type { ServerMessage } from "@kimi-mando/shared";
import { afterEach, describe, expect, it } from "vitest";
import { WebSocket } from "ws";

const ROOT = fileURLToPath(new URL("../../../", import.meta.url));
const KEY = "sk-made-up-key-for-this-test";
const PASSWORD = "a made-up password for this test";

let program: ChildProcess | null = null;
afterEach(() => {
  program?.kill("SIGKILL"); // only if a test failed halfway: otherwise it has stopped
  program = null;
});

/** The first message a new viewer gets. */
function hello(address: string): Promise<{ socket: WebSocket; first: ServerMessage }> {
  const socket = new WebSocket(address);
  return new Promise((resolve, reject) => {
    socket.once("error", reject);
    socket.once("message", (data) => resolve({ socket, first: JSON.parse(String(data)) as ServerMessage }));
  });
}

describe("npm run server, as on a public site", () => {
  it("holds the world at the spending limit, lets nobody change the speed, keeps the key to itself, and saves when it's stopped", async () => {
    const data = mkdtempSync(join(tmpdir(), "server-"));
    const server = spawn(process.execPath, ["--import", "tsx", "packages/server/src/main.ts", "--new", "--dollars-a-day", "0", "--port", "0", "--data", data], {
      cwd: ROOT,
      env: { ...process.env, OPENROUTER_API_KEY: KEY, AUTHOR_PASSWORD: PASSWORD, ITEM_MAKER_URL: "", ITEM_MAKER_KEY: "" },
    });
    program = server;
    let output = "";
    server.stdout.on("data", (text: Buffer) => (output += String(text)));
    server.stderr.on("data", (text: Buffer) => (output += String(text)));
    const ended = new Promise<number | null>((resolve) => server.once("exit", resolve));
    const says = async (words: RegExp): Promise<RegExpExecArray> => {
      for (;;) {
        const found = words.exec(output);
        if (found) return found;
        if (server.exitCode !== null) throw new Error(`It stopped without saying ${words}: ${output}`);
        await new Promise((resolve) => setTimeout(resolve, 20));
      }
    };

    const [address] = await says(/ws:\/\/127\.0\.0\.1:\d+\//);
    await says(/AI money is used up/);
    const a = await hello(address);
    expect(a.first).toMatchObject({ type: "hello", clock: { speed: "realTime" }, backlog: [] });
    a.socket.send(JSON.stringify({ type: "setSpeed", speed: "fastForward" }));
    await new Promise((resolve) => setTimeout(resolve, 200));
    const b = await hello(address);
    expect(b.first).toMatchObject({ clock: { speed: "realTime" } });
    a.socket.close();
    b.socket.close();

    const site = address.replace("ws:", "http:");
    expect(await (await fetch(`${site}author`)).text()).toContain('type="password"');
    expect((await fetch(`${site}author/in`, { method: "POST", body: new URLSearchParams({ password: "a guess" }) })).status).toBe(403);
    expect((await fetch(`${site}items/1.glb`)).status).toBe(404);

    server.kill("SIGTERM");
    expect(await ended).toBe(0);
    expect(output).toContain("Saved at");
    expect(output).not.toContain(KEY);
    expect(output).not.toContain(PASSWORD);
    expect(existsSync(join(data, "game.json"))).toBe(true);
    expect(JSON.parse(readFileSync(join(data, "spending.json"), "utf8"))).toMatchObject({ dollars: 0 });
  }, 30_000);

  it("won't start a live game with scripted agents, whatever its environment says", () => {
    const { status, stderr } = spawnSync(process.execPath, ["--import", "tsx", "packages/server/src/main.ts", "--data", mkdtempSync(join(tmpdir(), "server-")), "--new", "--scripted", "--port", "0"], {
      cwd: ROOT,
      env: { ...process.env, INSTAGRAM_POSTING: "live" },
      encoding: "utf8",
      timeout: 30_000,
    });
    expect(stderr).toContain("needs the real AI");
    expect(status).toBe(1); // before it touched the save
  }, 40_000);
});
