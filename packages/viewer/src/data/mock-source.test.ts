import type { WorldEvent } from "@kimi-mando/shared";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { timeOf, type LogEntry, type Mind, type WorldUpdate } from "./feed";
import { VISUALS } from "../config/visuals";
import { MOCK_NEEDS } from "./mock-needs";
import { createMadeUpDay, createMockSource, type MockSourceOptions } from "./mock-source";
import { MOCK_DAY, type Beat } from "./mock-script";

// A tiny script, so each test can say exactly what should happen. The real
// day (MOCK_DAY) has its own tests in mock-script.test.ts.
const SCRIPT: readonly Beat[] = [
  { at: "06:45", who: "kimi", action: "wait", minutes: 0, thought: "Let him sleep.", speech: "" },
  {
    at: "07:30",
    who: "mando",
    action: "postContent",
    minutes: 5,
    room: "bedroom",
    thought: "Post last night's video.",
    speech: "Here we go!",
    rejected: "He has no filmed video to post.",
  },
  {
    at: "08:00",
    who: "mando",
    action: "workShift",
    minutes: 240,
    room: "away",
    endRoom: "livingArea",
    thought: "Rent's rent.",
    speech: "Fine, one shift.",
    set: { atFinish: { coins: 60 } },
  },
  {
    at: "09:00",
    who: "kimi",
    action: "leaveNote",
    minutes: 5,
    thought: "He'll see it when he's back.",
    speech: "Proud of you.",
    words: "written",
    set: { atStart: { apartment: { mess: 21 } }, atFinish: { help: { note: "Proud of you." } } },
  },
  {
    at: "11:00",
    who: "kimi",
    action: "tidyApartment",
    minutes: 60,
    thought: "Tidy while he's out.",
    speech: "",
  },
  {
    at: "13:00",
    who: "mando",
    action: "postContent",
    minutes: 5,
    room: "livingArea",
    thought: "Go, video.",
    speech: "",
    onFinish: [{ type: "contentPosted", video: { filmedAt: 0, title: "Me and my fridge" }, outcome: "dead", coins: 1, followers: 2 }],
  },
  {
    at: "22:00",
    who: "mando",
    action: "sleep",
    minutes: 540,
    room: "bedroom",
    thought: "Night.",
    speech: "",
    set: { atStart: { coins: 30, apartment: { mess: 20 }, help: { note: null } } },
  },
];

const MIDNIGHT = Date.parse("2026-12-09T00:00:00+11:00");
const BEAT_MS = 1000;
const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;
const at = (hours: number, minutes = 0): number => MIDNIGHT + (hours * 60 + minutes) * MINUTE;

const eventsOf = (update: WorldUpdate): WorldEvent[] =>
  update.log.flatMap((entry) => (entry.kind === "event" ? [entry.event] : []));
const mindsOf = (update: WorldUpdate): Mind[] =>
  update.log.flatMap((entry) => (entry.kind === "mind" ? [entry.mind] : []));

describe("a source that opens in the middle of the day", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());
  const open = (startAt?: "09:00" | "09:30", firstBeatMs = 200): WorldUpdate[] => {
    const updates: WorldUpdate[] = [];
    const source = createMockSource({ script: SCRIPT, firstMidnight: MIDNIGHT, beatIntervalMs: BEAT_MS, startAt, firstBeatMs });
    source.subscribe((update) => updates.push(update));
    source.start();
    return updates;
  };

  it("shows the world as the day has left it by then, with what has happened as the history so far", () => {
    const [first] = open("09:00");
    const through = createMockSource({ script: SCRIPT, firstMidnight: MIDNIGHT, beatIntervalMs: BEAT_MS });
    const played: WorldUpdate[] = [];
    through.subscribe((update) => played.push(update));
    through.start();
    vi.advanceTimersByTime(3 * BEAT_MS);
    expect(first!.state).toEqual(played.at(-1)!.state);
    expect(first!.state.mando.location).toBe("away");
    expect(first!.log).toEqual([]);
    expect(first!.backlog).toEqual(played.flatMap(({ log }) => log));
    expect(first!.backlog!.length).toBeGreaterThan(3);
    expect(first!.until).toBe(at(9));
  });

  it("plays the first beat after its own short wait, and then the rest of the day round to the same beat", () => {
    const updates = open("09:00");
    vi.advanceTimersByTime(199);
    expect(updates).toHaveLength(1);
    vi.advanceTimersByTime(1);
    expect(updates.slice(1).map(({ state }) => state.time)).toEqual([at(9)]);
    vi.advanceTimersByTime(SCRIPT.length * BEAT_MS);
    expect(updates).toHaveLength(2 + SCRIPT.length);
    const [again, before] = [updates.at(-1)!, updates[1]!];
    expect(again.state.time).toBe(before.state.time + DAY);
    expect(again.log.length).toBe(before.log.length);
    expect(again.state.apartment).toEqual(before.state.apartment);
    expect(again.state.help).toEqual(before.state.help);
    expect(updates.slice(1).every(({ backlog }) => backlog === undefined)).toBe(true);
  });

  it("refuses to open at a time when no beat plays", () => {
    expect(() => open("09:30")).toThrow(/09:30/);
  });
});

describe("createMockSource", () => {
  let updates: WorldUpdate[];
  let source: ReturnType<typeof createMockSource>;

  beforeEach(() => {
    vi.useFakeTimers();
    updates = [];
    source = createMockSource({ script: SCRIPT, firstMidnight: MIDNIGHT, beatIntervalMs: BEAT_MS });
    source.subscribe((update) => updates.push(update));
  });

  afterEach(() => {
    source.stop();
    vi.useRealTimers();
  });

  /** Starts the source and plays `beats` beats. Returns the latest update. */
  function play(beats: number): WorldUpdate {
    source.start();
    vi.advanceTimersByTime(beats * BEAT_MS);
    return updates.at(-1)!;
  }

  it("refuses a script that can't be played", () => {
    expect(() =>
      createMockSource({ script: [SCRIPT[2]!], firstMidnight: MIDNIGHT, beatIntervalMs: BEAT_MS }),
    ).toThrow(/sleep/);
  });

  it("sends nothing until started", () => {
    vi.advanceTimersByTime(10 * BEAT_MS);
    expect(updates).toHaveLength(0);
  });

  it("starts with Mando asleep in the bedroom and nothing happened yet", () => {
    const first = play(0);
    expect(updates).toHaveLength(1);
    expect(first.state.mando.location).toBe("bedroom");
    expect(first.state.mando.activity?.action).toBe("sleep");
    expect(first.log).toEqual([]);
  });

  it("plays one beat per interval, at the beat's game time", () => {
    play(1);
    expect(updates).toHaveLength(2);
    expect(updates[1]!.state.time).toBe(at(6, 45));
  });

  it("sends Kimi's silent wait as a thought only", () => {
    const update = play(1);
    expect(update.log).toEqual([
      {
        kind: "mind",
        mind: {
          who: "kimi",
          at: at(6, 45),
          trigger: "heartbeat",
          outcome: "started",
          reason: null,
          words: null,
          response: { thought: "Let him sleep.", speech: "", action: "wait" },
        },
      },
    ]);
    expect(update.state.kimi.activity).toBeNull();
  });

  it("sends a refused action as his thought with the reason, and nothing said or done", () => {
    const before = play(1).state;
    const update = play(1);
    expect(update.log).toEqual([
      // His sleep ended at 07:00, before this beat (22:00 + 9 hours).
      { kind: "event", event: { type: "actionFinished", at: at(7), action: "sleep" } },
      {
        kind: "mind",
        mind: {
          who: "mando",
          at: at(7, 30),
          trigger: "heartbeat",
          outcome: "rejected",
          reason: "He has no filmed video to post.",
          words: null,
          response: {
            thought: "Post last night's video.",
            speech: "Here we go!",
            action: "postContent",
            minutes: 5,
          },
        },
      },
    ]);
    expect(update.state.mando.activity).toBeNull();
    expect(update.state.mando.location).toBe(before.mando.location);
  });

  it("puts a turn just before the action it starts, with his words said aloud", () => {
    const update = play(3);
    expect(update.log).toEqual([
      {
        kind: "mind",
        mind: {
          who: "mando",
          at: at(8),
          trigger: "heartbeat",
          outcome: "started",
          reason: null,
          words: "aloud",
          response: {
            thought: "Rent's rent.",
            speech: "Fine, one shift.",
            action: "workShift",
            minutes: 240,
          },
        },
      },
      { kind: "event", event: { type: "actionStarted", at: at(8), action: "workShift", minutes: 240 } },
    ] satisfies LogEntry[]);
    expect(update.state.mando.location).toBe("away");
    expect(update.state.mando.activity).toEqual({
      action: "workShift",
      startedAt: at(8),
      endsAt: at(12),
    });
  });

  it("gives Kimi's action her words, in the event and in her activity, marked as the script says", () => {
    const update = play(4);
    expect(mindsOf(update)[0]!.words).toBe("written");
    expect(eventsOf(update)).toEqual([
      { type: "kimiActionStarted", at: at(9), action: "leaveNote", words: "Proud of you." },
    ]);
    expect(update.state.kimi.activity).toEqual({
      action: "leaveNote",
      startedAt: at(9),
      endsAt: at(9, 5),
      words: "Proud of you.",
    });
  });

  it("finishes an action once its time is up, before the next beat's turn", () => {
    const update = play(5);
    expect(update.log[0]).toEqual({
      kind: "event",
      event: { type: "kimiActionFinished", at: at(9, 5), action: "leaveNote", words: "Proud of you." },
    });
    expect(update.log[1]?.kind).toBe("mind");
    expect(update.state.kimi.activity?.action).toBe("tidyApartment");
  });

  it("moves him to the script's end room when he gets home", () => {
    const update = play(6);
    expect(update.state.kimi.activity).toBeNull();
    expect(update.state.mando.location).toBe("livingArea");
  });

  it("lists his finished action before hers when both end at the same time, as the simulation does", () => {
    const update = play(6);
    expect(eventsOf(update)).toEqual([
      { type: "actionFinished", at: at(12), action: "workShift" },
      { type: "kimiActionFinished", at: at(12), action: "tidyApartment", words: "" },
      { type: "actionStarted", at: at(13), action: "postContent", minutes: 5 },
    ]);
  });

  it("sends an action's finishing events when it ends", () => {
    const update = play(7);
    expect(eventsOf(update).slice(0, 2)).toEqual([
      { type: "actionFinished", at: at(13, 5), action: "postContent" },
      { type: "contentPosted", at: at(13, 5), video: { filmedAt: 0, title: "Me and my fridge" }, outcome: "dead", coins: 1, followers: 2 },
    ]);
  });

  it("loops the day, 24 hours later", () => {
    play(SCRIPT.length + 1);
    expect(updates.at(-1)!.state.time).toBe(at(6, 45) + DAY);
  });

  it("never sends time backwards, over several days", () => {
    play(SCRIPT.length * 3);
    for (let i = 1; i < updates.length; i++) {
      const update = updates[i]!;
      expect(update.state.time).toBeGreaterThan(updates[i - 1]!.state.time);
      let previous = updates[i - 1]!.state.time;
      for (const entry of update.log) {
        const time = timeOf(entry);
        expect(time).toBeGreaterThanOrEqual(previous);
        expect(time).toBeLessThanOrEqual(update.state.time);
        previous = time;
      }
    }
  });

  it("stops sending when stopped", () => {
    play(1);
    source.stop();
    vi.advanceTimersByTime(10 * BEAT_MS);
    expect(updates).toHaveLength(2);
  });

  it("stops sending to a listener that unsubscribes, and catches up a late one", () => {
    const late: WorldUpdate[] = [];
    play(1);
    const unsubscribe = source.subscribe((update) => late.push(update));
    // A late listener gets the latest update straight away, to draw the world.
    expect(late).toEqual([updates.at(-1)]);
    unsubscribe();
    vi.advanceTimersByTime(BEAT_MS);
    expect(late).toHaveLength(1);
    expect(updates).toHaveLength(3);
  });

  it("sends Kimi's refused turn as her thought with the reason and the line he never heard, changing nothing", () => {
    const refusing = createMockSource({
      script: [
        {
          at: "06:45",
          who: "kimi",
          action: "talkToMando",
          minutes: 5,
          thought: "Wake up!",
          speech: "Rise and shine!",
          rejected: "He's asleep and can't hear her.",
        },
        SCRIPT.at(-1)!,
      ],
      firstMidnight: MIDNIGHT,
      beatIntervalMs: BEAT_MS,
    });
    const seen: WorldUpdate[] = [];
    refusing.subscribe((update) => seen.push(update));
    refusing.start();
    vi.advanceTimersByTime(BEAT_MS);
    refusing.stop();
    expect(seen.at(-1)!.log).toEqual([
      {
        kind: "mind",
        mind: {
          who: "kimi",
          at: at(6, 45),
          trigger: "heartbeat",
          outcome: "rejected",
          reason: "He's asleep and can't hear her.",
          words: "unheard",
          response: { thought: "Wake up!", speech: "Rise and shine!", action: "talkToMando" },
        },
      },
    ]);
    expect(seen.at(-1)!.state.kimi.activity).toBeNull();
  });

  it("doesn't double up when started twice", () => {
    source.start();
    play(1);
    expect(updates).toHaveLength(2);
  });

  describe("how fast game time runs between beats", () => {
    it("runs each beat's own action over the beat, up to the next beat", () => {
      const update = play(3); // the shift, 08:00 for 240 minutes
      expect(update.pace).toBe((240 * MINUTE) / BEAT_MS);
      expect(update.until).toBe(at(9));
    });

    it("keeps the pace through a beat with no length of its own", () => {
      const sleep = play(7); // the sleep at 22:00…
      expect(sleep.until).toBe(MIDNIGHT + DAY + at(6, 45) - MIDNIGHT);
      vi.advanceTimersByTime(BEAT_MS); // …then the next morning's wait
      expect(updates.at(-1)!.pace).toBe(sleep.pace);
      expect(updates.at(-1)!.pace).toBe((540 * MINUTE) / BEAT_MS);
    });

    it("plays an action at its own pace through beats that come while it goes on, if it says how long it plays over", () => {
      const script = SCRIPT.map((beat) => (beat.at === "08:00" ? { ...beat, playsOver: 8 } : beat));
      const updates: WorldUpdate[] = [];
      const own = createMockSource({ script, firstMidnight: MIDNIGHT, beatIntervalMs: BEAT_MS });
      own.subscribe((update) => updates.push(update));
      own.start();
      vi.advanceTimersByTime(3 * BEAT_MS);
      own.stop();
      expect(updates.at(-1)!.state.mando.activity?.action).toBe("workShift");
      expect(updates.at(-1)!.pace).toBe((240 * MINUTE) / 8000);
    });

    it("plays a beat for its own real length when it has one", () => {
      source.stop();
      const slow = SCRIPT.map((beat, index) => (index === 2 ? { ...beat, realSeconds: 3 } : beat));
      const timed = createMockSource({ script: slow, firstMidnight: MIDNIGHT, beatIntervalMs: BEAT_MS });
      const seen: WorldUpdate[] = [];
      timed.subscribe((each) => seen.push(each));
      timed.start();
      vi.advanceTimersByTime(3 * BEAT_MS); // three beats played: the shift is the latest
      expect(seen.at(-1)!.pace).toBe((240 * MINUTE) / 3000);
      vi.advanceTimersByTime(3000 - 1);
      expect(seen.at(-1)!.state.time).toBe(at(8));
      vi.advanceTimersByTime(1);
      expect(seen.at(-1)!.state.time).toBe(at(9));
      timed.stop();
    });
  });

  describe("changes to the world", () => {
    it("apply a beat's changes when its action starts and when it finishes", () => {
      expect(play(3).state.coins).toBe(30); // the shift starts: no pay yet
      const note = play(1).state; // Kimi's note starts
      expect(note.apartment.mess).toBe(21);
      expect(note.help.note).toBeNull();
      const back = play(2).state; // past noon: the shift and the note have both finished
      expect(back.coins).toBe(60);
      expect(back.help.note).toBe("Proud of you.");
      // Changing one part leaves the rest as it was.
      expect(back.apartment.fridge).toEqual(updates[0]!.state.apartment.fridge);
    });
  });

  it("counts down to the rent, week after week, only if it's told when the first is due", () => {
    expect(play(1).clock).toBeUndefined();
    const rented = createMockSource({ script: SCRIPT, firstMidnight: MIDNIGHT, beatIntervalMs: BEAT_MS, firstRentDue: MIDNIGHT + DAY });
    const seen: WorldUpdate[] = [];
    rented.subscribe((update) => seen.push(update));
    rented.start();
    expect(seen[0]!.clock).toMatchObject({ rentDueAt: MIDNIGHT + DAY, week: 1 });
    // Into the second day: that deadline has passed.
    vi.advanceTimersByTime((SCRIPT.length + 1) * BEAT_MS);
    expect(seen.at(-1)!.state.time).toBeGreaterThan(MIDNIGHT + DAY);
    expect(seen.at(-1)!.clock).toMatchObject({ rentDueAt: MIDNIGHT + 8 * DAY, week: 2 });
    rented.stop();
  });

  it("moves his needs through the day, and opens with how they went the day before, if it's told how they go", () => {
    const flat = [["00:00", 50]] as const;
    const needs = { hunger: [["06:00", 80], ["18:00", 20]] as const, cleanliness: flat, energy: flat, boredom: flat };
    const moving = createMockSource({ script: SCRIPT, firstMidnight: MIDNIGHT, beatIntervalMs: BEAT_MS, needs: { day: needs, everyMinutes: 30 } });
    const seen: WorldUpdate[] = [];
    moving.subscribe((update) => seen.push(update));
    moving.start();
    const [first] = seen;
    const before = first!.needsBefore!;
    expect(before).toHaveLength(48);
    expect(before[0]!.at).toBe(first!.state.time - DAY);
    expect(before.at(-1)!.at).toBe(first!.state.time - 30 * MINUTE);
    expect(before.every(({ needs: { energy } }) => energy === 50)).toBe(true);
    vi.advanceTimersByTime(3 * BEAT_MS);
    // 08:00: 2 of the 12 hours from 80 to 20.
    expect(seen.at(-1)!.state.time).toBe(at(8));
    expect(seen.at(-1)!.state.mando.needs.hunger).toBeCloseTo(70);
    expect(seen.slice(1).every(({ needsBefore }) => needsBefore === undefined)).toBe(true);
    moving.stop();
  });
});

describe("the made-up day before it opens", () => {
  const firstMidnight = Date.parse(VISUALS.mock.firstMidnight);
  /** What the page is sent first. */
  const opening = (options: Partial<MockSourceOptions>): WorldUpdate => {
    const source = createMockSource({ script: MOCK_DAY, firstMidnight, beatIntervalMs: 1000, startAt: VISUALS.mock.opens.at, firstRentDue: Date.parse(VISUALS.mock.firstRentDue), ...options });
    let first: WorldUpdate | null = null;
    source.subscribe((update) => (first ??= update));
    source.start();
    source.stop();
    return first!;
  };

  it("can have the whole day before it, and opens on the very same world", () => {
    const [plain, withDay] = [opening({}), opening({ dayBefore: true })];
    // Only the count of shifts was written down the day before. It's none either way.
    expect(withDay.state.mando.shiftsToday.count).toBe(0);
    const { shiftsToday } = plain.state.mando;
    expect({ ...withDay.state, mando: { ...withDay.state.mando, shiftsToday } }).toEqual(plain.state);
    expect(withDay.clock).toEqual(plain.clock);
    expect(withDay.until).toBe(plain.until);
    const hours = (update: WorldUpdate): number => (update.state.time - update.past![0]!.state.time) / 3_600_000;
    expect(hours(plain)).toBeLessThan(1);
    expect(hours(withDay)).toBeGreaterThan(24);
  });

  it("gives the world at every beat of it, oldest first, each with its clock and what had just happened", () => {
    const { past, backlog, state } = opening({ dayBefore: true });
    const times = past!.map((moment) => moment.state.time);
    expect(times).toEqual([...times].sort((a, b) => a - b));
    expect(times.at(-1)).toBe(state.time);
    expect(past!.every((moment) => moment.clock !== undefined)).toBe(true);
    // Every beat of the day before, and those of today until it opens.
    expect(past).toHaveLength(MOCK_DAY.length + MOCK_DAY.findIndex((beat) => beat.at === VISUALS.mock.opens.at));
    expect(past!.flatMap((moment) => moment.log)).toEqual(backlog);
  });

  it("is what the page plays", () => {
    const source = createMadeUpDay(VISUALS);
    let first: WorldUpdate | null = null;
    source.subscribe((update) => (first ??= update));
    source.start();
    source.stop();
    expect(first!).toEqual({ ...opening({ dayBefore: true, beatIntervalMs: 1000, needs: { day: MOCK_NEEDS, everyMinutes: VISUALS.mock.needsEveryMinutes }, items: Object.values(VISUALS.items.samples) }), pace: expect.any(Number) });
  });
});
