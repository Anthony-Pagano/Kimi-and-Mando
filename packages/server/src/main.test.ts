// Starts the real program, as it runs on a public site, to check that its
// safety features are connected. With a limit of $0 a day it never asks the
// AI anything, and the key is a made-up one.

import { spawn, spawnSync, type ChildProcess } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { loadMoodTools } from "@kimi-mando/agents";
import type { ServerMessage } from "@kimi-mando/shared";
import { createWorld } from "@kimi-mando/sim";
import { afterEach, describe, expect, it } from "vitest";
import { WebSocket } from "ws";
import { newGame, openGame } from "./game";
import { KIMI_SCRIPT, MANDO_SCRIPT, scriptedAgents } from "./scripted";
import { fileStore } from "./store";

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

/** Starts the program, and can wait for what it says. */
function start(data: string, options: readonly string[], before: readonly string[] = []) {
  const server = spawn(process.execPath, ["--import", "tsx", ...before, "packages/server/src/main.ts", "--port", "0", "--data", data, ...options], {
    cwd: ROOT,
    env: { ...process.env, OPENROUTER_API_KEY: KEY, AUTHOR_PASSWORD: PASSWORD, ITEM_MAKER_URL: "", ITEM_MAKER_KEY: "", TAVILY_API_KEY: "" },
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
  return { server, ended, says, output: () => output };
}

/** What the author sees at an address, after giving the password. */
async function asAuthor(site: string, path: string): Promise<{ status: number; body: string }> {
  const door = await fetch(`${site}author/in`, { method: "POST", body: new URLSearchParams({ password: PASSWORD }), redirect: "manual" });
  const page = await fetch(`${site}${path}`, { headers: { cookie: (door.headers.get("set-cookie") ?? "").split(";")[0] ?? "" } });
  return { status: page.status, body: await page.text() };
}

const moodNights = (...dates: string[]) => JSON.stringify({ version: 1, nights: dates.map((date) => ({ date, kimi: [{ score: 90, answers: [] }], recentOnly: [] })) });

describe("npm run server, as on a public site", () => {
  it("asks Kimi at midnight how she feels, and shows only the author", async () => {
    // A game that stopped at 23:55 on Thursday, so the first step is a new day.
    const data = mkdtempSync(join(tmpdir(), "server-"));
    const game = openGame(newGame(createWorld(Date.parse("2026-12-24T12:40:00Z")), 7, "fastForward"), scriptedAgents());
    for (let step = 0; step < 4; step++) await game.step();
    fileStore(join(data, "game.json")).save(game.saved());
    writeFileSync(join(data, "kimi-mood.json"), moodNights("2026-12-23", "2026-12-26")); // the second is from a later save of the same game

    // In place of the internet: an AI that gives them their script's first lines, and the worst answer but one to each question.
    const { questions } = loadMoodTools();
    const moods = Object.fromEntries(questions.map(({ answers }, index) => ["abcde"[index], { answer: answers[3], why: "Made up." }]));
    const reply = (content: unknown) => JSON.stringify({ choices: [{ message: { content } }], usage: { cost: 0 } });
    const fakeInternet = `const [moods, kimi, mando] = ${JSON.stringify([reply(JSON.stringify(moods)), reply(KIMI_SCRIPT[1]), reply(MANDO_SCRIPT[0])])};
      globalThis.fetch = async (url, { body } = {}) => {
        if (!String(url).startsWith("https://openrouter.ai/")) throw new Error("There's no internet in this test");
        return new Response(body.includes(${JSON.stringify(questions[0]?.question)}) ? moods : body.includes("You are Kimi") ? kimi : mando);
      };`;
    const { server, ended, says, output } = start(data, [], ["--import", `data:text/javascript,${encodeURIComponent(fakeInternet)}`]);
    const site = (await says(/ws:\/\/127\.0\.0\.1:\d+\//))[0].replace("ws:", "http:");
    await expect.poll(() => readFileSync(join(data, "kimi-mood.json"), "utf8"), { timeout: 20_000 }).toContain("2026-12-24");

    const { status, body } = await asAuthor(site, "author/kimi");
    expect(status).toBe(200);
    expect(body).toContain("Thu 24 Dec: 25");
    expect(body).toContain("Wed 23 Dec: 90");
    expect(body).not.toContain("Sat 26 Dec: 90"); // that day hasn't been yet
    expect(readFileSync(join(data, "kimi-mood.json.undone"), "utf8")).toContain("2026-12-26");
    expect((await fetch(`${site}author/kimi`)).status).toBe(404); // to anyone else it isn't there

    server.kill("SIGTERM");
    expect(await ended).toBe(0);
    expect(output()).not.toContain("Made up.");
  }, 40_000);

  it("holds the world at the spending limit, lets nobody change the speed, keeps the key to itself, and saves when it's stopped", async () => {
    const data = mkdtempSync(join(tmpdir(), "server-"));
    writeFileSync(join(data, "kimi-mood.json"), moodNights("2026-12-23")); // from the last game
    const { server, ended, says, output } = start(data, ["--new", "--dollars-a-day", "0"]);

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

    expect((await asAuthor(site, "author/kimi")).body).toContain("Nothing yet");
    expect(readFileSync(join(data, "kimi-mood.json.bak"), "utf8")).toContain("2026-12-23");

    server.kill("SIGTERM");
    expect(await ended).toBe(0);
    expect(output()).toContain("Saved at");
    expect(output()).not.toContain(KEY);
    expect(output()).not.toContain(PASSWORD);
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
