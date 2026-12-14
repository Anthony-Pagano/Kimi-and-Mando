// The lock on posting (docs/design/instagram.md, "Posting is off until the
// server is up"). A game is practice, where nothing leaves this computer, or
// live, where his videos go to the real Instagram. It's practice unless every
// condition here is met, and it stays what it was when it started.

import type { Speed } from "@kimi-mando/shared";
import { SERVER_SETTINGS } from "../settings";
import type { SavedGame } from "../store";

export interface LockRequest {
  /** INSTAGRAM_POSTING in the server's own environment, read before any .env file: a copied .env can't open the lock. */
  readonly posting: string | undefined;
  readonly scripted: boolean;
  /** The speed asked for, if any. */
  readonly speed: Speed | null;
  /** The game to carry on, or null for a new one. */
  readonly saved: SavedGame | null;
}

/** Whether this game posts to the real Instagram. Throws, saying what to do, if what's asked for doesn't fit together. */
export function isLive({ posting, scripted, speed, saved }: LockRequest, ready: boolean = SERVER_SETTINGS.instagram.ready): boolean {
  const savedLive = saved !== null && saved.run.world.content.live !== null;
  if (posting !== "live") {
    if (savedLive) throw new Error("This saved game posts to the real Instagram, so it only runs on the server, with INSTAGRAM_POSTING=live. Use --new for a practice game.");
    return false;
  }
  if (!ready) throw new Error("INSTAGRAM_POSTING=live, but posting isn't finished: the author hasn't said yes to it yet (`instagram.ready` in the server's settings). Leave it out for a practice game.");
  if (saved !== null && !savedLive) throw new Error("INSTAGRAM_POSTING=live, but the saved game is a practice game, and it stays one. Start a live one with --new, once.");
  if (scripted) throw new Error("INSTAGRAM_POSTING=live needs the real AI: leave out --scripted.");
  if ((speed ?? saved?.speed ?? "realTime") !== "realTime") throw new Error("INSTAGRAM_POSTING=live only runs in real time.");
  return true;
}

export interface InstagramKeys {
  readonly firstToken: string;
  /** The account's number, which a key from Facebook's side needs. Null with Instagram's own login. */
  readonly account: string | null;
  /** The site's own address, where Instagram fetches his videos. */
  readonly siteUrl: string;
}

/** How every key from Facebook's side starts. Instagram's own start with "IG". */
const FROM_FACEBOOK = "EAA";

/** The login and the site's address, from the environment. Throws with the names of those that are missing, never with a value. */
export function readKeys(env: Readonly<Record<string, string | undefined>>): InstagramKeys {
  const fromFacebook = env.INSTAGRAM_ACCESS_TOKEN?.trim().startsWith(FROM_FACEBOOK) ?? false;
  const names = ["INSTAGRAM_ACCESS_TOKEN", "SITE_URL", ...(fromFacebook ? ["INSTAGRAM_ACCOUNT_ID"] : [])];
  const missing = names.filter((name) => !env[name]?.trim());
  if (missing.length > 0) throw new Error(`Posting to Instagram also needs ${missing.join(", ")} in the server's environment.`);
  const key = (name: string): string => (env[name] ?? "").trim();
  if (!key("SITE_URL").startsWith("https://")) throw new Error("SITE_URL has to start with https://.");
  const account = fromFacebook ? key("INSTAGRAM_ACCOUNT_ID") : null;
  if (account !== null && !/^\d+$/.test(account)) throw new Error("INSTAGRAM_ACCOUNT_ID has to be the account's number, only digits, and not its name.");
  return { firstToken: key("INSTAGRAM_ACCESS_TOKEN"), account, siteUrl: key("SITE_URL") };
}
