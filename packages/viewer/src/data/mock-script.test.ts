import { KIMI_ACTIONS, kimiResponseSchema, mandoResponseSchema } from "@kimi-mando/shared";
import { describe, expect, it } from "vitest";
import { VISUALS } from "../config/visuals";
import {
  applyPatch,
  checkScript,
  clockMinutes,
  loopDrift,
  DAY_MINUTES,
  MOCK_DAY,
  MOCK_DAY_STARTS_AT,
  mockStartState,
  type Beat,
  type MandoBeat,
} from "./mock-script";
import sampleWorld from "../../../../docs/design/protocol-samples/world.json";

describe("clockMinutes", () => {
  it("turns a clock time into minutes after midnight", () => {
    expect(clockMinutes("00:00")).toBe(0);
    expect(clockMinutes("07:30")).toBe(450);
    expect(clockMinutes("22:05")).toBe(1325);
  });
});

describe("checkScript", () => {
  const sleep: Beat = {
    at: "22:00",
    who: "mando",
    action: "sleep",
    minutes: 540,
    room: "bedroom",
    thought: "Night.",
    speech: "",
  };
  const shower: Beat = {
    at: "08:00",
    who: "mando",
    action: "shower",
    minutes: 15,
    room: "bathroom",
    thought: "Wash.",
    speech: "",
  };

  it("passes a script that can loop", () => {
    expect(checkScript([shower, sleep])).toEqual([]);
  });

  it("catches beats out of time order", () => {
    expect(checkScript([sleep, shower])).not.toEqual([]);
  });

  it("catches an action starting before the last one ends, for either character", () => {
    const overlapping: Beat = { ...shower, at: "08:10", action: "eatFromFridge", room: "kitchen" };
    expect(checkScript([shower, overlapping, sleep])).not.toEqual([]);
    const kimi = (at: "09:00" | "09:10"): Beat => ({
      at,
      who: "kimi",
      action: "tidyApartment",
      minutes: 60,
      thought: "Tidy.",
      speech: "",
    });
    expect(checkScript([shower, kimi("09:00"), kimi("09:10"), sleep])).not.toEqual([]);
  });

  it("lets a refused action overlap, since it never started", () => {
    const refused: Beat = { ...shower, at: "08:05", action: "postContent", minutes: 5, rejected: "Nothing to post." };
    expect(checkScript([shower, refused, sleep])).toEqual([]);
  });

  it("catches a wait that takes time or says something", () => {
    const noisyWait: Beat = { at: "07:00", who: "kimi", action: "wait", minutes: 0, thought: "Hm.", speech: "Hey!" };
    expect(checkScript([noisyWait, shower, sleep])).not.toEqual([]);
  });

  it("catches a day that doesn't end asleep into the next morning", () => {
    expect(checkScript([shower])).not.toEqual([]);
    expect(checkScript([shower, { ...sleep, minutes: 60 }])).not.toEqual([]);
  });
});

describe("MOCK_DAY", () => {
  it("can be played and looped", () => {
    expect(checkScript(MOCK_DAY)).toEqual([]);
  });

  it("only has thoughts and speech the real agents could send", () => {
    // The shared Zod schemas are what every real AI reply must pass, so the
    // mock can't drift into a shape the real feed would never have.
    for (const beat of MOCK_DAY) {
      const reply =
        beat.who === "mando"
          ? mandoResponseSchema.safeParse({
              thought: beat.thought,
              speech: beat.speech,
              action: beat.action,
              minutes: beat.minutes,
              mood: beat.mood,
            })
          : kimiResponseSchema.safeParse({
              thought: beat.thought,
              speech: beat.speech,
              action: beat.action,
              mood: beat.mood,
            });
      expect(reply.success, `${beat.at} ${beat.who} ${beat.action}`).toBe(true);
    }
  });

  it("marks Kimi's note, plan and content idea as written, as the design says", () => {
    const writing = ["leaveNote", "makePlan", "prepareContentIdea"];
    for (const beat of MOCK_DAY) {
      if (beat.who === "kimi" && writing.includes(beat.action)) {
        expect(beat.words, `${beat.at} ${beat.action}`).toBe("written");
      }
    }
  });

  it("has Kimi do everything she can", () => {
    const done = new Set(MOCK_DAY.filter((beat) => beat.who === "kimi" && beat.rejected === undefined).map((beat) => beat.action));
    for (const action of KIMI_ACTIONS) expect(done, action).toContain(action);
  });

  it("has him look something up at his desk, with his score and what he did with it", () => {
    const session = MOCK_DAY.find((beat): beat is MandoBeat => beat.who === "mando" && beat.action === "research")!;
    expect(session).toMatchObject({ minutes: 45, room: "bedroom" });
    expect(session.onFinish!.map(({ type }) => type)).toEqual(["topicRated", "interestKept"]);
  });

  it("has her own fun only while he's out, and over before he's back", () => {
    const { looks } = VISUALS.characters.kimi;
    const fun = MOCK_DAY.filter((beat) => beat.who === "kimi" && looks[beat.action].whileOut);
    expect(fun.map(({ action }) => action).sort()).toEqual(["danceAround", "napOnHisBed", "playHisGame"]);
    for (const { at, minutes, action } of fun) {
      const [from, to] = [clockMinutes(at), clockMinutes(at) + minutes];
      const out = MOCK_DAY.some((beat) => beat.who === "mando" && beat.room === "away" && clockMinutes(beat.at) <= from && to <= clockMinutes(beat.at) + beat.minutes);
      expect(out, action).toBe(true);
    }
  });

  it("shows every way words can go, and a refused action", () => {
    // So later steps (bubbles, history) have each case to draw.
    const kimiWords = MOCK_DAY.flatMap((beat) => (beat.who === "kimi" ? [beat.words] : []));
    expect(kimiWords).toContain("written");
    expect(kimiWords).toContain("unheard");
    expect(MOCK_DAY.some((beat) => beat.who === "kimi" && beat.speech !== "" && beat.words === undefined)).toBe(true);
    expect(MOCK_DAY.some((beat) => beat.who === "mando" && beat.rejected !== undefined)).toBe(true);
    expect(MOCK_DAY.some((beat) => beat.who === "kimi" && beat.rejected !== undefined)).toBe(true);
  });
});

describe("mockStartState", () => {
  const midnight = Date.parse("2026-12-09T00:00:00+11:00");
  const state = mockStartState(midnight);
  const last = MOCK_DAY.filter((beat): beat is MandoBeat => beat.who === "mando").at(-1)!;

  it("starts at the script's start time", () => {
    expect(state.time).toBe(midnight + clockMinutes(MOCK_DAY_STARTS_AT) * 60_000);
  });

  it("has Mando asleep in the bedroom, in the same sleep the day ends with", () => {
    expect(state.mando.location).toBe("bedroom");
    expect(state.mando.activity?.action).toBe("sleep");
    const startedAt = midnight + (clockMinutes(last.at) - DAY_MINUTES) * 60_000;
    expect(state.mando.activity?.startedAt).toBe(startedAt);
    expect(state.mando.activity?.endsAt).toBe(startedAt + last.minutes * 60_000);
  });
});

describe("mockStartState's shift count", () => {
  it("starts the day with no shifts, dated the mock day in Sydney", () => {
    const state = mockStartState(Date.parse("2026-12-09T00:00:00+11:00"));
    expect(state.mando.shiftsToday).toEqual({ date: "2026-12-09", count: 0 });
  });
});

describe("mockStartState and the backend's sample world", () => {
  /** Every key path in a value: "mando.needs.hunger" and so on. */
  const keyPaths = (value: unknown, prefix = ""): string[] =>
    value !== null && typeof value === "object" && !Array.isArray(value)
      ? Object.entries(value).flatMap(([key, inner]) => [`${prefix}${key}`, ...keyPaths(inner, `${prefix}${key}.`)])
      : [];

  it("has every field the sample world has, so new shared fields reach the mock", () => {
    const state = mockStartState(Date.parse("2026-12-09T00:00:00+11:00"));
    const paths = new Set(keyPaths(state));
    for (const path of keyPaths(sampleWorld)) {
      if (path.startsWith("mando.activity")) continue; // the mock starts him asleep, the sample idle
      expect(paths.has(path), path).toBe(true);
    }
  });
});

describe("the day's changes to the world", () => {
  const start = mockStartState(0);

  it("end the day where they started it, so the loop never drifts", () => {
    expect(loopDrift(MOCK_DAY, start)).toEqual([]);
  });

  it("date her plan when she makes it", () => {
    const made = applyPatch(start, { help: { plan: { text: "Work, eat, sleep." } } }, 1234);
    expect(made.help.plan).toEqual({ text: "Work, eat, sleep.", madeAt: 1234 });
    expect(applyPatch(made, { help: { note: "Hi." } }, 5678).help).toMatchObject({ note: "Hi.", plan: { madeAt: 1234 } });
    expect(applyPatch(made, { help: { plan: null } }, 5678).help.plan).toBeNull();
  });

  it("catch a day that leaves the world changed", () => {
    const drifting = MOCK_DAY.map((beat) =>
      beat.who === "kimi" && beat.action === "hideController" ? { ...beat, set: { atFinish: { items: { controller: "hidden" as const } } } } : beat,
    ).filter((beat) => !(beat.who === "mando" && beat.action === "searchForItem" && beat.at === "21:58"));
    // Never found again: it would be hidden the next morning, when he games with it.
    expect(loopDrift(drifting, start)).toContainEqual(expect.stringContaining("items.controller"));
    expect(checkScript(drifting)).toContainEqual(expect.stringContaining("items.controller"));
  });
});

