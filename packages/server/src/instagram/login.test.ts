import { mkdtempSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { openLogin } from "./login";

const DAY = 24 * 3_600_000;
const newPath = () => join(mkdtempSync(join(tmpdir(), "kimi-mando-login-")), "instagram", "login.json");

describe("the login", () => {
  it("is renewed once a week, and the new one is kept for next time, for its owner only", async () => {
    let now = 0;
    let renewals = 0;
    const renew = async () => `RENEWED-${++renewals}`;
    const path = newPath();
    const open = (firstToken = "FIRST") => openLogin({ path, firstToken, now: () => now, renewEveryMs: 7 * DAY });
    const login = open();
    await login.renewIfDue(renew);
    expect([login.token(), renewals]).toEqual(["FIRST", 0]); // Instagram won't renew one that's less than a day old
    now = 7 * DAY;
    expect(open().token()).toBe("FIRST"); // a restart doesn't start the week again
    await open().renewIfDue(renew);
    expect(open().token()).toBe("RENEWED-1");
    expect(statSync(path).mode & 0o777).toBe(0o600);
    now += 6 * DAY;
    await open().renewIfDue(renew);
    expect(renewals).toBe(1);
  });

  it("a new first one from the author replaces it", async () => {
    const path = newPath();
    const open = (firstToken: string) => openLogin({ path, firstToken, now: () => 8 * DAY, renewEveryMs: 0 });
    await open("FIRST").renewIfDue(async () => "RENEWED");
    expect(open("FIRST").token()).toBe("RENEWED");
    expect(open("SECOND").token()).toBe("SECOND");
    expect(open("SECOND").token()).toBe("SECOND");
  });

  it("stays as it was when renewing fails, and a damaged file isn't the end of it", async () => {
    const path = newPath();
    const login = openLogin({ path, firstToken: "FIRST", now: () => 0, renewEveryMs: 0 });
    await expect(login.renewIfDue(async () => { throw new Error("down"); })).rejects.toThrow("down");
    expect(login.token()).toBe("FIRST");
    expect(readFileSync(path, "utf8")).toContain("FIRST");
    writeFileSync(path, "{");
    expect(openLogin({ path, firstToken: "FIRST", now: () => 0, renewEveryMs: 0 }).token()).toBe("FIRST");
  });
});
