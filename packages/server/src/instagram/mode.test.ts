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
    const all = { INSTAGRAM_ACCESS_TOKEN: "t", R2_ACCOUNT_ID: "a", R2_BUCKET: "b", R2_ACCESS_KEY_ID: "k", R2_SECRET_ACCESS_KEY: "s", R2_PUBLIC_URL: "https://videos.example" };
    expect(readKeys(all)).toEqual({ firstToken: "t", bucketUrl: "https://a.r2.cloudflarestorage.com/b", publicUrl: "https://videos.example", keyId: "k", secret: "s" });
    const { R2_BUCKET: _, ...some } = { ...all, R2_ACCESS_KEY_ID: " ", INSTAGRAM_ACCESS_TOKEN: "TOP-SECRET" };
    expect(() => readKeys(some)).toThrow("Posting to Instagram also needs R2_BUCKET, R2_ACCESS_KEY_ID in the server's environment.");
    expect(() => readKeys({ ...all, R2_PUBLIC_URL: "http://videos.example" })).toThrow(/R2_PUBLIC_URL.*https/);
  });
});
