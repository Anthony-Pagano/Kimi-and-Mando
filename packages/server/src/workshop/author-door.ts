// Who may open the author's page. The site is open to the whole internet, so
// this is what keeps everybody else out: one password, only so many guesses,
// and after that a cookie with a random number that can't be guessed.
//
// Logins are only kept in memory: after a restart the author logs in again.

import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import type { IncomingMessage } from "node:http";
import { isIPv6 } from "node:net";

export interface DoorSettings {
  /** Wrong passwords: the most from one visitor, and from everybody together, in `triesMs`. */
  readonly triesPerVisitor: number;
  readonly triesInAll: number;
  readonly triesMs: number;
  /** How long a login lasts. */
  readonly sessionMs: number;
  readonly maxSessions: number;
}

export interface DoorOptions {
  readonly password: string;
  readonly settings: DoorSettings;
  now(): number;
  say(line: string): void;
}

export interface AuthorDoor {
  /** Whether this request comes from the author's browser. */
  knows(request: IncomingMessage): boolean;
  /** The cookie to give the browser if the password is right. "shut": there were too many wrong ones, so this one wasn't even looked at. */
  logIn(request: IncomingMessage, password: string): "wrong" | "shut" | `author=${string}`;
  /** Ends this browser's login, and gives the cookie that clears the one it has. */
  logOut(request: IncomingMessage): string;
}

const digest = (text: string): Buffer => createHash("sha256").update(text).digest();
/** How a login is remembered: not the number in the cookie itself, so looking one up gives nothing away. */
const asKey = (token: string): string => digest(token).toString("hex");

/** The number in the browser's cookie, or "" if it has none. */
function tokenOf({ headers }: IncomingMessage): string {
  const cookies = (headers.cookie ?? "").split(";").map((one) => one.trim());
  return cookies.find((one) => one.startsWith("author="))?.slice("author=".length) ?? "";
}

/** Whether the browser is on the same computer as the server: the only place where it's fine not to have https. */
const isThisComputer = ({ headers }: IncomingMessage): boolean => /^(localhost|127\.0\.0\.1|\[::1\])(:[0-9]+)?$/.test(headers.host ?? "");

/**
 * Who's asking. Behind Fly's front door every connection comes from Fly, which
 * adds the visitor's own address. Elsewhere somebody could make that up, and
 * so get past the limit for one visitor, but never past the one for everybody.
 * A home with the newer, longer kind of address has an enormous number of them,
 * and the first half is the same for all: that's what counts.
 */
function visitorOf({ headers, socket }: IncomingMessage): string {
  const fly = headers["fly-client-ip"];
  const address = typeof fly === "string" ? fly : (socket.remoteAddress ?? "");
  if (!isIPv6(address) || address.includes(".")) return address;
  // "::" stands for as many zeros as it takes to make 8 groups.
  const [start = "", end] = address.toLowerCase().split("::").map((part) => part.split(":").filter((group) => group !== ""));
  const zeros = end === undefined ? 0 : 8 - start.length - end.length;
  return [...start, ...Array<string>(zeros).fill("0"), ...(end ?? [])].slice(0, 4).map((group) => group.replace(/^0+(?=.)/, "")).join(":");
}

export function openAuthorDoor({ password, settings, now, say }: DoorOptions): AuthorDoor {
  const { triesPerVisitor, triesInAll, triesMs, sessionMs, maxSessions } = settings;
  const right = digest(password);
  /** The wrong passwords of the last while: who, and when. Never what. */
  let wrong: { readonly visitor: string; readonly at: number }[] = [];
  /** Who's logged in, and until when. The oldest is first. */
  const sessions = new Map<string, number>();

  // HttpOnly: no script on the page can read it. SameSite=Strict: another site can't make the browser send it.
  const cookie = (request: IncomingMessage, token: string, ms: number): `author=${string}` =>
    `author=${token}; Path=/author; Max-Age=${Math.floor(ms / 1000)}; HttpOnly; SameSite=Strict${isThisComputer(request) ? "" : "; Secure"}`;

  return {
    knows(request) {
      const until = sessions.get(asKey(tokenOf(request)));
      return until !== undefined && now() < until;
    },
    logIn(request, given) {
      const visitor = visitorOf(request);
      wrong = wrong.filter(({ at }) => now() - at < triesMs);
      if (wrong.length >= triesInAll || wrong.filter((one) => one.visitor === visitor).length >= triesPerVisitor) return "shut";
      // Compared as digests, which are always as long as each other, and in the same time however much of it is right.
      if (!timingSafeEqual(digest(given), right)) {
        wrong.push({ visitor, at: now() });
        if (wrong.length === triesInAll) say("Somebody is guessing the password of the author's page. Nobody can log in there for a while.");
        return "wrong";
      }
      const token = randomBytes(32).toString("base64url");
      sessions.set(asKey(token), now() + sessionMs);
      for (const [key, until] of sessions) if (sessions.size > maxSessions || until <= now()) sessions.delete(key);
      return cookie(request, token, sessionMs);
    },
    logOut(request) {
      sessions.delete(asKey(tokenOf(request)));
      return cookie(request, "", 0);
    },
  };
}
