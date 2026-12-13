import type { Draft, WorldState } from "@kimi-mando/shared";
import { actionPrice, createWorld, DIALS, sydneyDate } from "@kimi-mando/sim";
import { describe, expect, it } from "vitest";
import { EMPTY_LONG_TERM, rememberReflection } from "../memory/long-term";
import { EMPTY_MEMORY } from "../memory/short-term";
import { availableOptions, mandoPromptValues } from "./mando-view";
import type { Situation } from "./situation";

const START = Date.parse("2026-12-15T21:00:00Z"); // Wed 08:00 Sydney
const fresh = () => createWorld(START);
const actions = (w: WorldState) => availableOptions(w).map((o) => o.action);
/** He's worked as many shifts today as the shop gives. */
const shiftsDone = (): WorldState => {
  const w = fresh();
  return { ...w, mando: { ...w.mando, shiftsToday: { date: sydneyDate(START), count: DIALS.economy.maxShiftsPerDay } } };
};

describe("availableOptions", () => {
  it("lists only what Mando can do right now", () => {
    expect(actions(fresh())).toContain("workShift");
    expect(actions(fresh())).not.toContain("postContent"); // nothing filmed yet
  });

  it("offers posting with his videos by number, and not while one is going up", () => {
    const video = (filmedAt: number, title: string): Draft => ({ filmedAt, mess: 20, fromKimisIdea: false, list: { title, shots: [], caption: "" } });
    const w = fresh();
    const two = { ...w, content: { ...w.content, drafts: [video(1, "Fridge"), video(2, "Couch")] } };
    const offered = mandoPromptValues(two, EMPTY_MEMORY, EMPTY_LONG_TERM, { heard: null, talkAllowed: true, lastRejection: null }, "words").available_actions;
    expect(offered).toContain('- postContent (5 minutes; say which "video": 1 for "Fridge", 2 for "Couch")');
    expect(actions({ ...two, content: { ...two.content, posting: video(3, "Bed") } })).not.toContain("postContent");
  });

  describe("his videos", () => {
    const video = (filmedAt: number, title: string, change: Partial<Draft> = {}): Draft => ({ filmedAt, mess: 20, fromKimisIdea: false, list: { title, shots: [], caption: "" }, ...change });
    const having = (content: Partial<WorldState["content"]>): WorldState => ({ ...fresh(), content: { ...fresh().content, ...content } });
    const seen = (w: WorldState) => mandoPromptValues(w, EMPTY_MEMORY, EMPTY_LONG_TERM, { heard: null, talkAllowed: true, lastRejection: null }, "words");
    const refused = video(1, "Fridge", { refused: "it has a link in it" });

    it("can be edited, by number", () => {
      expect(seen(having({ drafts: [video(1, "Fridge"), video(2, "Couch")] })).available_actions).toContain(
        '- editVideo (choose 30 to 60 minutes, in steps of 5; reopen a video to rewrite, cut or bin it; say which "video": 1 for "Fridge", 2 for "Couch")',
      );
      expect(actions(fresh())).not.toContain("editVideo");
    });

    it("that Instagram refused can only be edited, and he's told why; the other can still go up, by its own number", () => {
      const { available_actions, perception } = seen(having({ drafts: [refused, video(2, "Couch")] }));
      expect(available_actions).toContain('- postContent (5 minutes; say which "video": 2 for "Couch")');
      expect(available_actions).toContain('1 for "Fridge", 2 for "Couch"');
      expect(perception).toContain('You filmed "Couch", but you haven\'t looked back over it yet.');
      expect(perception).toContain('Instagram wouldn\'t take "Fridge": it has a link in it. Edit it to change that, or bin it.');
      expect(actions(having({ drafts: [refused] }))).not.toContain("postContent");
    });

    it("that he's still editing can't go up", () => {
      const open = having({ drafts: [video(1, "Fridge")], editing: { filmedAt: 1, since: START } });
      expect(actions(open)).not.toContain("postContent");
      expect(seen(open).perception).toContain('You\'re still editing "Fridge".');
      expect(seen(open).perception).not.toMatch(/looked back|is ready/);
    });

    it("in a live game, says what's on its way up and why he can't post", () => {
      const live = { goingUp: [video(1, "Fridge", { postedAt: 1 })], working: true, sent: { date: "", count: 0 } };
      const drafts = [video(2, "Couch")];
      expect(seen(having({ drafts, live })).perception).toContain('"Fridge" is on its way up to Instagram.');
      expect(seen(having({ drafts, live })).perception).not.toMatch(/isn't working|posted 2/);
      expect(seen(having({ drafts, live })).available_actions).toContain("postContent");
      const down = seen(having({ drafts, live: { ...live, working: false } }));
      expect(down.perception).toContain("Instagram isn't working at the moment, so you can't post.");
      expect(down.available_actions).not.toContain("postContent");
      expect(down.available_actions).toContain("editVideo");
      const twice = seen(having({ drafts, live: { ...live, sent: { date: sydneyDate(fresh().time), count: 2 } } }));
      expect(twice.perception).toContain("You've posted 2 videos today, the most you can in one day.");
      const full = having({ drafts: [2, 3, 4, 5].map((n) => video(n, `Video ${n}`)), live });
      expect(seen(full).perception).toContain("You have 5 videos waiting");
      expect(seen(having({ drafts })).perception).not.toMatch(/Instagram/);
    });

    it("are only called ready once he has looked them over", () => {
      const { perception } = seen(having({ drafts: [video(1, "Fridge", { lookedOver: true }), video(2, "Couch")] }));
      expect(perception).toContain('"Fridge" is ready to post.');
      expect(perception).not.toContain('"Couch" is ready');
      expect(seen(fresh()).perception).toContain("You have no videos to post.");
    });

    it("come with a warning when they're too much like another of his", () => {
      const { perception } = seen(having({ drafts: [video(1, "Fridge", { lookedOver: true, tooMuchLike: { filmedAt: 9, title: "Night five" } }), video(2, "Couch")] }));
      expect(perception).toContain('"Fridge" is a lot like "Night five", which you already have.');
      expect(perception).not.toContain('"Couch" is a lot like');
    });

    it("fill up his shelf, and he's told why he can't film", () => {
      const full = having({ drafts: Array.from({ length: DIALS.video.maxDrafts }, (_, i) => video(i, `V${i}`)) });
      expect(actions(full)).not.toContain("filmContent");
      expect(seen(full).perception).toContain(`You have ${DIALS.video.maxDrafts} videos waiting, the most you can keep: post or bin one before you film again.`);
      expect(seen(having({ drafts: [video(1, "Fridge")] })).perception).not.toContain("the most you can keep");
    });
  });

  it("drops gaming when the controller is missing", () => {
    const w = fresh();
    expect(actions({ ...w, items: { ...w.items, controller: "hidden" } })).not.toContain("gamingMarathon");
  });

  it("drops the shift once the shop has none left today, but keeps the late-night grind", () => {
    expect(actions(shiftsDone())).not.toContain("workShift");
    expect(actions(shiftsDone())).toContain("lateNightGrind");
  });

  it("offers the outings he can pay for: the beach is free, the arcade costs 6 coins and shopping 10", () => {
    const outings = (coins: number) => actions({ ...fresh(), coins }).filter((a) => ["beachTrip", "shoppingSpree", "arcadeTrip"].includes(a));
    expect(outings(10)).toEqual(["beachTrip", "shoppingSpree", "arcadeTrip"]);
    expect(outings(9)).toEqual(["beachTrip", "arcadeTrip"]);
    expect(outings(5)).toEqual(["beachTrip"]);
  });

  it("offers no outing at night, and the pizza shop and the groceries as ever", () => {
    const night = actions({ ...fresh(), time: START + 14 * 3_600_000 }); // Wed 22:00
    for (const outing of ["beachTrip", "shoppingSpree", "arcadeTrip"]) expect(night).not.toContain(outing);
    for (const open of ["workShift", "groceryRun"]) expect(night).toContain(open);
  });

  it("gives each option its length range", () => {
    expect(availableOptions(fresh()).find((o) => o.action === "sleep")?.minutes).toEqual({ min: 360, max: 540 });
  });
});

describe("mandoPromptValues", () => {
  const quiet: Situation = { heard: null, talkAllowed: true, lastRejection: null };
  const values = (w: WorldState, rejection: string | null = null) =>
    mandoPromptValues(w, EMPTY_MEMORY, EMPTY_LONG_TERM, { ...quiet, lastRejection: rejection }, "words");
  const allText = (w: WorldState, rejection: string | null = null) => Object.values(values(w, rejection)).join("\n");

  it("fills the basics from the world", () => {
    const v = values(fresh());
    expect(v.day).toBe("Wed 16 Dec");
    expect(v.time).toBe("08:00");
    expect(v.rent).toBe("100");
    expect(v.money).toBe("30");
    expect(v.location).toBe("bedroom");
    expect(v.time_until_rent).toBe("4 days and 16 hours");
  });

  it("shows needs as words, not numbers", () => {
    expect(values(fresh()).needs_as_feelings).toContain("not hungry");
    expect(allText(fresh())).not.toMatch(/\d+\/100/);
  });

  it("never mentions fortune, luck or points, whatever the fortune", () => {
    expect(allText({ ...fresh(), fortune: 0.1 })).not.toMatch(/fortune|luck|points/i);
  });

  it("tells him the shop has no more shifts today, only once he's worked them", () => {
    expect(values(shiftsDone()).perception).toContain("The pizza shop has no more shifts for you today.");
    expect(values(fresh()).perception).not.toContain("no more shifts");
  });

  it("shows the scoreboard", () => {
    expect(values(fresh()).perception).toContain("Weeks you've made rent: 0. Times evicted: 0.");
  });

  it("shows why his last choice didn't work", () => {
    expect(values(fresh(), "The controller isn't in the living area.").perception).toContain(
      "The controller isn't in the living area.",
    );
  });

  it("never says an item was hidden: he just can't find it", () => {
    const w = fresh();
    const text = allText({ ...w, items: { controller: "hidden", phone: "hidden" } });
    expect(text).not.toMatch(/hidden/i);
    expect(text).toContain("can't find it");
  });

  it("shows choosable lengths as a range, in steps of a tick", () => {
    const actionsText = values(fresh()).available_actions;
    expect(actionsText).toContain("sleep (choose 360 to 540 minutes, in steps of 5)");
    expect(actionsText).toContain("workShift (240 minutes)");
    expect(actionsText).toContain("beachTrip (choose 60 to 120 minutes, in steps of 5)");
    expect(actionsText).toContain("arcadeTrip (choose 60 to 120 minutes, in steps of 5, you pay 6 coins, snack included)");
    expect(actionsText).toContain("shoppingSpree (60 minutes, you pay 10 coins, lunch included)");
  });

  it("says what an action costs him, at the price he'd pay, and only for one that costs something", () => {
    const lines = values(fresh()).available_actions.split("\n");
    expect(lines).toContain("- groceryRun (60 minutes, you pay 8 coins)");
    expect(lines).toContain("- orderTakeout (30 minutes, you pay 15 coins)");
    const priced = lines.filter((line) => line.includes("you pay")).length;
    expect(priced).toBe(availableOptions(fresh()).filter(({ action }) => actionPrice(action) > 0).length);
    // A shift pays him: that's no price.
    expect(lines).toContain("- workShift (240 minutes)");
  });

  it("has nothing in long-term memory yet", () => {
    expect(values(fresh()).long_term_memories).toBe("- nothing yet");
  });
});

describe("Mando's view of Kimi", () => {
  const quiet: Situation = { heard: null, talkAllowed: true, lastRejection: null };
  const fullHelp = (): WorldState => ({
    ...fresh(),
    kimi: { points: 50, activity: { action: "tidyApartment", startedAt: START, endsAt: START + 3_600_000, words: "" } },
    help: {
      note: "Proud of you.",
      plan: { text: "Shift at 2, film at 7.", madeAt: START },
      contentIdea: "Rate your fridge like a restaurant.",
      cameraSetUp: true,
      workStuffLaidOut: true,
    },
    apartment: { ...fresh().apartment, fridge: { meals: 6, preppedMeals: 2 } },
    items: { controller: "hidden", phone: "hidden" },
  });

  it("shows what she just said, and her help", () => {
    const perception = mandoPromptValues(fullHelp(), EMPTY_MEMORY, EMPTY_LONG_TERM, { ...quiet, heard: "One shift. That's all." }, "words").perception;
    expect(perception).toContain('Kimi just said to you: "One shift. That\'s all."');
    expect(perception).toContain('Kimi left you a note: "Proud of you."');
    expect(perception).toContain('Kimi\'s plan for today: "Shift at 2, film at 7."');
    expect(perception).toContain('Kimi has a content idea for you: "Rate your fridge like a restaurant."');
    expect(perception).toContain("Kimi has set up the camera");
    expect(perception).toContain("work clothes are laid out");
    expect(perception).toContain("2 of them prepped by Kimi");
    expect(perception).toContain("Kimi is tidying the apartment");
  });

  it("never shows points, costs, fortune, luck or that she hid something", () => {
    const text = Object.values(mandoPromptValues(fullHelp(), EMPTY_MEMORY, EMPTY_LONG_TERM, quiet, "words")).join("\n");
    expect(text).not.toMatch(/points?\b|cost|fortune|luck|hidden|hid\b/i);
  });

  it("doesn't see her hiding things", () => {
    const hiding: WorldState = {
      ...fresh(),
      kimi: { points: 46, activity: { action: "hideController", startedAt: START, endsAt: START + 300_000, words: "" } },
    };
    expect(mandoPromptValues(hiding, EMPTY_MEMORY, EMPTY_LONG_TERM, quiet, "words").perception).not.toMatch(/controller.*kimi|kimi.*controller/i);
  });

  it("offers talking to Kimi unless the conversation has gone on too long, and searching when something's missing", () => {
    expect(actions(fresh())).toContain("talkToKimi");
    expect(availableOptions(fresh(), false).map((o) => o.action)).not.toContain("talkToKimi");
    expect(actions(fresh())).not.toContain("searchForItem");
    expect(actions({ ...fresh(), items: { controller: "hidden", phone: "withMando" } })).toContain("searchForItem");
  });
});

describe("long-term memory in Mando's prompt", () => {
  it("fills {{long_term_memories}} from his own long-term memory", () => {
    const longTerm = rememberReflection(EMPTY_LONG_TERM, { week: 1, at: 0, text: "Made rent, barely." });
    const values = mandoPromptValues(createWorld(Date.parse("2026-12-15T21:00:00Z")), EMPTY_MEMORY, longTerm, { heard: null, talkAllowed: true, lastRejection: null }, "words");
    expect(values.long_term_memories).toContain('Week 1: "Made rent, barely."');
  });
});

describe("his videos that are up, in a live game", () => {
  const up = (n: number, more: object = {}): WorldState["content"]["posted"][number] => ({ filmedAt: n, postedAt: n, upAt: START, views: 777, likes: 1, result: null, list: { title: `Video ${n}`, caption: "", shots: [] }, ...more });
  it("he knows when each is settled, but not its views until he looks; a settled one is only a memory", () => {
    const w = createWorld(START, true);
    const text = mandoPromptValues({ ...w, content: { ...w.content, posted: [up(1), up(2, { result: "dead" })] } }, EMPTY_MEMORY, EMPTY_LONG_TERM, { heard: null, talkAllowed: true, lastRejection: null }, "words").perception;
    expect(text).toContain('"Video 1" is up on Instagram. How it does is settled on Fri 18 Dec 08:00, and only then does it pay.');
    expect(text).not.toMatch(/777|Video 2/);
  });

  it("isn't told a date that has passed, or about more than his latest few, however many are waiting", () => {
    const w = { ...createWorld(START, true), time: START + 60 * 24 * 3_600_000 };
    const posted = Array.from({ length: 100 }, (_, i) => up(i + 1));
    const text = mandoPromptValues({ ...w, content: { ...w.content, posted } }, EMPTY_MEMORY, EMPTY_LONG_TERM, { heard: null, talkAllowed: true, lastRejection: null }, "words").perception;
    expect(text).toContain(`"Video 100" is up on Instagram. How it does isn't settled yet: Instagram's numbers for it are late, and only once they're in does it pay.`);
    expect(text.match(/is up on Instagram/g)).toHaveLength(DIALS.video.postedKept);
    expect(text).not.toContain("is settled on");
  });
});
