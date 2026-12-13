import { existsSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { runVideoMaker } from "./run-video-maker";

/** A stand-in for the video program: plain JavaScript, told the same things. */
function setUp(program: string, longestMs = 20_000) {
  const folder = mkdtempSync(join(tmpdir(), "kimi-mando-maker-"));
  const file = join(folder, "program.mjs");
  writeFileSync(file, `import { spawn } from "node:child_process"; import { writeFileSync } from "node:fs"; const out = process.argv[process.argv.indexOf("--out") + 1];\n${program}`);
  const make = runVideoMaker({ longestMs, graceMs: 300, program: [file] });
  const job = { list: join(folder, "list.json"), out: join(folder, "out.mp4"), time: "15:30", mess: 41.7 };
  return { job, make, stop: new AbortController() };
}
const isRunning = (pid: number): boolean => {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
};
/** Waits for something to become true, up to 5 seconds. */
async function until(check: () => boolean): Promise<void> {
  for (let i = 0; i < 100 && !check(); i++) await new Promise((done) => setTimeout(done, 50));
  expect(check()).toBe(true);
}

describe("runVideoMaker", () => {
  it("runs the program with the list, the file, the time and the mess, and none of the keys", async () => {
    process.env.OPENROUTER_API_KEY = "secret-for-this-test";
    process.env.INSTAGRAM_TOKEN = "another-secret";
    const { job, make, stop } = setUp(`writeFileSync(out, JSON.stringify({ args: process.argv.slice(2), keys: Object.keys(process.env).filter((name) => /KEY|TOKEN/.test(name)), home: !!process.env.HOME }));`);
    await make(job, stop.signal);
    delete process.env.OPENROUTER_API_KEY;
    delete process.env.INSTAGRAM_TOKEN;
    expect(JSON.parse(readFileSync(job.out, "utf8"))).toEqual({ args: [job.list, "--out", job.out, "--time", "15:30", "--mess", "41.7"], keys: [], home: true });
  });

  it("says why it failed, and counts no file as a failure", async () => {
    const broken = setUp(`console.error("no browser here"); process.exitCode = 1;`);
    await expect(broken.make(broken.job, broken.stop.signal)).rejects.toThrow("no browser here");
    const empty = setUp("");
    await expect(empty.make(empty.job, empty.stop.signal)).rejects.toThrow(/no video/);
  });

  it("stops one that takes too long, with everything it started, even if it won't listen", async () => {
    const { job, make, stop } = setUp(`
      process.on("SIGTERM", () => {});
      const child = spawn(process.execPath, ["-e", "process.on('SIGTERM', () => {}); setInterval(() => {}, 1000)"]);
      writeFileSync(out + ".pid", String(child.pid));
      setInterval(() => {}, 1000);`, 5_000); // long enough to start on a busy computer
    await expect(make(job, stop.signal)).rejects.toThrow(/too long/);
    const pid = Number(readFileSync(`${job.out}.pid`, "utf8"));
    await until(() => !isRunning(pid));
  }, 15_000);

  it("stops when it's told to", async () => {
    const { job, make, stop } = setUp(`writeFileSync(out + ".pid", String(process.pid)); setInterval(() => {}, 1000);`);
    const making = make(job, stop.signal);
    const ended = expect(making).rejects.toThrow(/stopped/);
    await until(() => existsSync(`${job.out}.pid`) && readFileSync(`${job.out}.pid`, "utf8") !== "");
    stop.abort();
    await ended;
    expect(isRunning(Number(readFileSync(`${job.out}.pid`, "utf8")))).toBe(false);
  });
});
