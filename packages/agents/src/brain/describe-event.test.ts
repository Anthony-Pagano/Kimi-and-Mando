import { LUCK_EVENTS, type WorldEvent, type WorldState } from "@kimi-mando/shared";
import { createWorld, startAction } from "@kimi-mando/sim";
import { describe, expect, it } from "vitest";
import { eventForKimi, eventForLog, eventForMando } from "./describe-event";

const START = Date.parse("2026-12-15T21:00:00Z");
const home = () => createWorld(START);
const kimiDid = (action: string): WorldEvent => ({ type: "kimiActionFinished", at: START, action, words: "" }) as WorldEvent;

function away(): WorldState {
  const out = startAction(createWorld(START), { action: "workShift" });
  if (!out.ok) throw new Error(out.reason);
  return out.world;
}

const RENT_PAID: WorldEvent = { type: "rentPaid", at: START, rent: 100, coinsLeft: 30 };
const EVICTED: WorldEvent = { type: "evicted", at: START, coinsTaken: 70, followersLost: 21 };
const COUCH: WorldEvent = { type: "luckEvent", at: START, name: "findsMoneyInCouch", coins: 7 };
const FINE: WorldEvent = { type: "luckEvent", at: START, name: "parkingFine", coins: -10 };
const DROUGHT: WorldEvent = { type: "luckWeekRolled", at: START, week: "drought" };

describe("the weekly cycle, as each of them meets it", () => {
  it("Mando hears about rent day in his own words", () => {
    expect(eventForMando(RENT_PAID, home())).toBe("rent came out: 100 coins, you have 30 left");
    expect(eventForMando(EVICTED, home())).toBe(
      "you couldn't pay the rent and got evicted: all 70 of your coins went as back rent, the fridge is empty, and you lost 21 followers",
    );
  });

  it("Mando meets luck as things that just happened, never as luck", () => {
    expect(eventForMando(COUCH, home())).toBe("found 7 coins down the back of the couch");
    expect(eventForMando(FINE, home())).toBe("got a parking fine: 10 coins gone");
    expect(eventForMando(DROUGHT, home())).toBeNull();
    for (const name of LUCK_EVENTS) {
      const text = eventForMando({ type: "luckEvent", at: START, name, coins: 9 }, home()) ?? "";
      expect(text).not.toMatch(/luck|fortune/i);
      expect(text).toContain("9");
    }
  });

  it("Kimi hears the same things about him, and never what kind of week it is", () => {
    expect(eventForKimi(RENT_PAID)).toBe("rent came out: Mando has 30 coins left");
    expect(eventForKimi(EVICTED)).toBe(
      "Mando couldn't pay the rent and was evicted: all 70 of his coins went as back rent, the fridge is empty, and he lost 21 followers",
    );
    expect(eventForKimi(COUCH)).toBe("Mando found 7 coins down the back of the couch");
    expect(eventForKimi(DROUGHT)).toBeNull();
  });

  it("the log names everything plainly", () => {
    expect(eventForLog(RENT_PAID)).toBe("rent paid: 100 coins taken, 30 left");
    expect(eventForLog(EVICTED)).toBe("EVICTED: 70 coins taken as back rent, 21 followers lost");
    expect(eventForLog(DROUGHT)).toBe("(luck) this is a drought week");
    expect(eventForLog(COUCH)).toBe("(luck) findsMoneyInCouch: +7 coins");
    expect(eventForLog(FINE)).toBe("(luck) parkingFine: -10 coins");
  });
});

describe("how his videos do", () => {
  const video = { filmedAt: 1, title: "Fridge" };
  const result = (more: object): WorldEvent => ({ type: "videoResult", at: START, video, outcome: "viral", coins: 40, views: 1_204_551, likes: 9, ...more }) as WorldEvent;

  it("a result says the views, and why it paid less if it did", () => {
    expect(eventForMando(result({}), home())).toBe('your video "Fridge": 1,204,551 views, viral, +40 coins');
    expect(eventForKimi(result({}))).toBe('Mando\'s video "Fridge": 1,204,551 views, viral, +40 coins');
    expect(eventForMando(result({ coins: 5, capped: true }), home())).toContain("viral, +5 coins (that's all your videos can pay this week)");
    expect(eventForKimi(result({ coins: 5, capped: true }))).toContain("+5 coins (that's all his videos can pay this week)");
    expect(eventForMando(result({ outcome: "dead", coins: 0, views: null, likes: null }), home())).toBe('your video "Fridge": no views that anyone counted, dead, +0 coins');
    expect(eventForLog(result({}))).toContain("1,204,551 views");
  });

  it("checking his stats tells him each video's numbers, and that people left; Kimi only sees the followers", () => {
    const checked = { type: "statsChecked", at: START, followers: 212, gained: -3, videos: [{ video, views: 1, likes: null }, { video: { filmedAt: 2, title: "Couch" }, views: 312, likes: 1 }] } as const;
    expect(eventForMando(checked, home())).toBe('checked stats: 212 followers, -3 since the last check; "Fridge" has 1 view; "Couch" has 312 views, 1 like');
    expect(eventForKimi(checked)).toBe("Mando checked his stats: 212 followers, -3 since the last check");
  });

  it("an eviction that cost no followers doesn't mention them", () => {
    const evicted = { ...EVICTED, followersLost: 0 } as WorldEvent;
    expect(eventForMando(evicted, home())).toBe("you couldn't pay the rent and got evicted: all 70 of your coins went as back rent, and the fridge is empty");
    expect(eventForKimi(evicted)).toBe("Mando couldn't pay the rent and was evicted: all 70 of his coins went as back rent, and the fridge is empty");
    expect(eventForLog(evicted)).toBe("EVICTED: 70 coins taken as back rent");
  });
});

describe("eventForMando", () => {
  it("never tells him she hid something", () => {
    expect(eventForMando(kimiDid("hideController"), home())).toBeNull();
    expect(eventForMando(kimiDid("hidePhone"), home())).toBeNull();
  });

  it("sees what she does at home only while he's there and awake", () => {
    expect(eventForMando(kimiDid("tidyApartment"), home())).toBe("Kimi tidied the apartment");
    expect(eventForMando(kimiDid("tidyApartment"), away())).toBeNull();
  });

  it("doesn't learn about her weekly points", () => {
    expect(eventForMando({ type: "newWeek", at: START, points: 50 }, home())).toBeNull();
  });

  it("finding an item, and sometimes working out she hid it", () => {
    const found: WorldEvent = { type: "itemFound", at: START, item: "controller", searching: true, caughtKimi: false };
    expect(eventForMando(found, home())).toBe("found the controller");
    expect(eventForMando({ ...found, caughtKimi: true }, home())).toBe("found the controller, and worked out Kimi hid it");
  });
});

describe("eventForKimi", () => {
  it("sees what Mando does, but not whether he worked out she hid it", () => {
    expect(eventForKimi({ type: "actionStarted", at: START, action: "workShift", minutes: 240 })).toBe("Mando started workShift (240 min)");
    const found: WorldEvent = { type: "itemFound", at: START, item: "phone", searching: false, caughtKimi: true };
    expect(eventForKimi(found)).toBe("Mando found the phone");
  });

  it("remembers her new week", () => {
    expect(eventForKimi({ type: "newWeek", at: START, points: 50 })).toBe("a new week began: you have 50 points");
  });
});

describe("eventForLog", () => {
  it("says everything, for the person watching", () => {
    expect(eventForLog(kimiDid("hidePhone"))).toBe("Kimi finished hidePhone");
    const found: WorldEvent = { type: "itemFound", at: START, item: "phone", searching: true, caughtKimi: true };
    expect(eventForLog(found)).toBe("Mando found the phone (searching), and worked out Kimi hid it");
  });
});

describe("Kimi's own fun", () => {
  it("is something Mando only knows if he walks in on it", () => {
    expect(eventForMando(kimiDid("playHisGame"), home())).toBe("you walked in on Kimi playing your game");
    expect(eventForMando(kimiDid("danceAround"), home())).toBe("you walked in on Kimi dancing around the living room");
    expect(eventForMando(kimiDid("napOnHisBed"), home())).toBe("you walked in on Kimi napping on your bed");
    expect(eventForMando(kimiDid("playHisGame"), away())).toBeNull();
    expect(eventForKimi(kimiDid("playHisGame"))).toBe("you finished playHisGame");
  });
});

describe("what he looks up", () => {
  const rated: WorldEvent = { type: "topicRated", at: START, topic: "bees", about: "their dances", score: 4, reason: "Too busy for me." };
  const kept: WorldEvent = { type: "interestKept", at: START, topic: "bees", words: "I'm a bee guy.", kimi: "Are you?", instead: "darts" };

  it("is told to him in full, and to Kimi without his opinion", () => {
    expect(eventForMando(rated, home())).toBe('looked up bees (their dances): 4 out of 10, "Too busy for me."');
    expect(eventForKimi(rated)).toBe("Mando looked up bees on his computer");
  });

  it("tells each of them who said what", () => {
    expect(eventForMando(kept, home())).toBe('took up bees and gave up darts for it: you said "I\'m a bee guy.", Kimi said "Are you?"');
    expect(eventForKimi(kept)).toBe('Mando took up bees and gave up darts for it: he said "I\'m a bee guy.", you said "Are you?"');
    expect(eventForKimi({ type: "interestPassed", at: START, topic: "bees", words: "Bees!", kimi: "" })).toBe('Mando nearly took up bees, but left it: he said "Bees!"');
  });

  it("can come to nothing, or grow cold", () => {
    expect(eventForMando({ type: "researchFailed", at: START, topic: "bees", why: "noInternet" }, home())).toBe("tried to look up bees, but the internet was down");
    expect(eventForKimi({ type: "interestFaded", at: START, topic: "bees" })).toBe("Mando lost interest in bees");
  });
});
