import { describe, expect, it } from "vitest";
import { newGame } from "../game";
import { worldWithDraft, liveWorldWithDraft } from "../test-helpers/with-draft";
import { isLive, readKeys, type LockRequest } from "./mode";

const practice = newGame(worldWithDraft(0), 1, "realTime");
const live = newGame(liveWorldWithDraft(0), 1, "realTime");
const ask = (change: Partial<LockRequest> = {}, ready = true) => isLive({ posting: "live", scripted: false, speed: null, saved: null, ...change }, ready);

describe("the lock on posting", () => {
  it("is a practice game unless the server says exactly live", () => {
    for (const posting of [undefined, "", "Live", "true", "1", "practice", " live"]) {
      expect(ask({ posting })).toBe(false);
      expect(ask({ posting, saved: practice })).toBe(false);
      expect(ask({ posting, scripted: true, speed: "fastForward" })).toBe(false);
    }
  });

  it("is live only for a new or live game, in real time, with the real AI", () => {
    expect(ask()).toBe(true);
    expect(ask({ speed: "realTime" })).toBe(true);
    expect(ask({ saved: live })).toBe(true);
    expect(() => ask({ scripted: true })).toThrow(/real AI/);
    for (const speed of ["fastForward", "paused"] as const) {
      expect(() => ask({ speed })).toThrow(/real time/);
      expect(() => ask({ saved: { ...live, speed } })).toThrow(/real time/);
    }
  });

  it("a game stays what it is: neither kind of save starts as the other", () => {
    expect(() => ask({ saved: practice })).toThrow(/practice game.*--new/);
    expect(() => ask({ posting: undefined, saved: live })).toThrow(/posts to the real Instagram/);
  });

  it("stays shut until real numbers are built, whatever the server says", () => {
    expect(() => ask({}, false)).toThrow(/isn't finished/);
    expect(() => ask({ saved: live }, false)).toThrow(/isn't finished/);
    expect(() => isLive({ posting: "live", scripted: false, speed: null, saved: null })).toThrow(/isn't finished/); // as it is now
    expect(ask({ posting: undefined }, false)).toBe(false);
  });

  it("needs every key, and says which are missing without showing any", () => {
    const all = { INSTAGRAM_ACCESS_TOKEN: "t", SITE_URL: "https://mando.example" };
    expect(readKeys(all)).toEqual({ firstToken: "t", account: null, siteUrl: "https://mando.example" });
    expect(() => readKeys({ INSTAGRAM_ACCESS_TOKEN: "TOP-SECRET", SITE_URL: " " })).toThrow("Posting to Instagram also needs SITE_URL in the server's environment.");
    expect(() => readKeys({})).toThrow(/INSTAGRAM_ACCESS_TOKEN, SITE_URL/);
    expect(() => readKeys({ ...all, SITE_URL: "http://mando.example" })).toThrow(/SITE_URL.*https/);
  });

  it("needs the account's number too with a key from Facebook's side", () => {
    const facebook = { INSTAGRAM_ACCESS_TOKEN: "EAAsecret", SITE_URL: "https://mando.example" };
    expect(readKeys({ ...facebook, INSTAGRAM_ACCOUNT_ID: " 178 " })).toMatchObject({ firstToken: "EAAsecret", account: "178" });
    expect(() => readKeys(facebook)).toThrow("Posting to Instagram also needs INSTAGRAM_ACCOUNT_ID in the server's environment.");
    expect(() => readKeys({ ...facebook, INSTAGRAM_ACCOUNT_ID: "mando.makes" })).toThrow(/INSTAGRAM_ACCOUNT_ID.*only digits/);
  });
});
