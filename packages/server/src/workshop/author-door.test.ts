import type { IncomingMessage } from "node:http";
import { beforeEach, describe, expect, it } from "vitest";
import { openAuthorDoor, type AuthorDoor } from "./author-door";

const PASSWORD = "correct horse battery";
const SETTINGS = { triesPerVisitor: 3, triesInAll: 6, triesMs: 1000, sessionMs: 10_000, maxSessions: 2 };
let now: number;
let said: string[];
let door: AuthorDoor;

beforeEach(() => {
  now = 0;
  said = [];
  door = openAuthorDoor({ password: PASSWORD, settings: SETTINGS, now: () => now, say: (line) => said.push(line) });
});

const request = (headers: Record<string, string>, from = "1.1.1.1") => ({ headers: { host: "kimi.example", "fly-client-ip": from, ...headers }, socket: { remoteAddress: "10.0.0.1" } }) as unknown as IncomingMessage;
/** Tries a password. Gives the cookie for the browser, or why there's none. */
const logIn = (password: string, from?: string, headers: Record<string, string> = {}) => door.logIn(request(headers, from), password);
/** The browser's next request, with the cookie it was given. */
const back = (cookie: string) => request({ cookie: `theme=dark; ${cookie.split(";")[0]}` });

describe("the author's door", () => {
  it("lets in who knows the password, and nobody else", () => {
    const cookie = logIn(PASSWORD);
    expect(door.knows(back(cookie))).toBe(true);
    expect(logIn("wrong", "2.2.2.2")).toBe("wrong");
    expect(logIn("", "2.2.2.2")).toBe("wrong");
    for (const headers of [{}, { cookie: "" }, { cookie: "author=" }, { cookie: "author=made-up" }, { cookie: `author=${PASSWORD}` }]) expect(door.knows(request(headers as Record<string, string>))).toBe(false);
  });

  it("gives a cookie that only this site gets back, that no script can read, and that never goes unprotected", () => {
    const cookie = logIn(PASSWORD);
    for (const rule of ["HttpOnly", "Secure", "SameSite=Strict", "Path=/author", "Max-Age=10"]) expect(cookie.split("; ")).toContain(rule);
    expect(cookie).not.toContain(PASSWORD);
    expect(logIn(PASSWORD)).not.toBe(cookie);
  });

  it("leaves out Secure only on the author's own computer", () => {
    for (const host of ["localhost:8787", "127.0.0.1:8787", "[::1]:8787"]) expect(logIn(PASSWORD, "1.1.1.1", { host })).not.toContain("Secure");
    for (const host of ["kimi.example", "localhost.example.org", "127.0.0.1.example.org", ""]) expect(logIn(PASSWORD, "1.1.1.1", { host })).toContain("Secure");
  });

  it("is shut for a while after too many wrong passwords, even for the right one, but not for somebody else", () => {
    for (let n = 0; n < 3; n++) expect(logIn(`guess ${n}`)).toBe("wrong");
    expect(logIn(PASSWORD)).toBe("shut");
    expect(door.knows(back(logIn(PASSWORD, "2.2.2.2")))).toBe(true);
    now = 1001;
    expect(door.knows(back(logIn(PASSWORD)))).toBe(true);
  });

  it("counts a home with a great many addresses as one visitor", () => {
    for (let i = 0; i < 20; i++) logIn("a guess", `2001:db8:1:2:${i}::5`);
    expect(logIn(PASSWORD, "2001:db8:1:2:99::1")).toBe("shut");
    expect(logIn(PASSWORD, "2001:db8:1:3::1")).toContain("author=");
    expect(logIn(PASSWORD, "2001:db8::1")).toContain("author=");
  });

  it("is shut for everybody after too many from everywhere, but whoever is in stays in", () => {
    const cookie = logIn(PASSWORD);
    for (let n = 0; n < 6; n++) expect(logIn("guess", `3.3.3.${n}`)).toBe("wrong");
    expect(logIn(PASSWORD, "4.4.4.4")).toBe("shut");
    expect(door.knows(back(cookie))).toBe(true);
    expect(said).toHaveLength(1);
    expect(said[0]).not.toContain(PASSWORD);
  });

  it("forgets a login after a while, when it's ended, and the oldest when there are too many", () => {
    const first = logIn(PASSWORD);
    now = 10_001;
    expect(door.knows(back(first))).toBe(false);
    const [a, b, c] = [logIn(PASSWORD), logIn(PASSWORD), logIn(PASSWORD)];
    expect([a, b, c].map((cookie) => door.knows(back(cookie)))).toEqual([false, true, true]);
    expect(door.logOut(back(b))).toContain("Max-Age=0");
    expect([b, c].map((cookie) => door.knows(back(cookie)))).toEqual([false, true]);
  });
});
