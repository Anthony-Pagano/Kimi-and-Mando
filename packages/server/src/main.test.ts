import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const MAIN = fileURLToPath(new URL("./main.ts", import.meta.url));

describe("the server program", () => {
  it("won't start a live game as things are, whatever its environment says", () => {
    const { status, stderr } = spawnSync(process.execPath, ["--import", "tsx", MAIN, "--new", "--scripted", "--port", "0"], {
      env: { ...process.env, INSTAGRAM_POSTING: "live" },
      encoding: "utf8",
      timeout: 30_000,
    });
    expect(stderr).toContain("posting isn't finished");
    expect(status).toBe(1); // before it touched the save
  }, 40_000);
});
