// Plays a mock script as a WorldSource, one beat every few real seconds
// (a beat can ask for longer). Each update says how fast game time runs
// until the next beat: the beat's own action plays out over the beat. It
// doesn't simulate: his needs follow a list written by hand
// (mock-needs.ts), coins change only where the script says, and whether an
// action is refused or words are heard is written in the script. Its only
// bookkeeping is ending an action when its time is up, moving Mando to the
// room the script says he ends up in, and saying when the next rent is due
// (it's never taken).

import type { Clock, EpochMs, MandoLocation, WorldEvent, WorldState } from "@kimi-mando/shared";
import type { SampleItem, Visuals } from "../config/visuals";
import { itemEvents, workshopAt } from "./mock-items";
import { MOCK_NEEDS, needsAt, type DayOfNeeds } from "./mock-needs";
import { timeOf, type LogEntry, type Moment, type UpdateListener, type WorldSource, type WorldUpdate } from "./feed";
import {
  applyPatch,
  checkScript,
  clockMinutes,
  DAY_MINUTES,
  MINUTE_MS,
  MOCK_DAY,
  mockStartState,
  type Beat,
  type ClockTime,
  type KimiBeat,
  type MandoBeat,
  type StatePatch,
  type TimelessEvent,
} from "./mock-script";

/** Why the mock's characters think: the world's regular check-in (the mock has no other reasons). */
const MOCK_TRIGGER = "heartbeat";

const WEEK_MS = 7 * DAY_MINUTES * MINUTE_MS;

export interface MockSourceOptions {
  /** The day to play, in time order. It repeats every 24 game hours. */
  readonly script: readonly Beat[];
  /** Midnight (Sydney) at the start of the first day played. */
  readonly firstMidnight: EpochMs;
  /** Real milliseconds between beats, unless a beat asks for its own. */
  readonly beatIntervalMs: number;
  /**
   * The time of the beat it opens with; left out: the day's first. What comes
   * before it that day has already happened: the world starts as it left it,
   * and it's the history so far. The loop then goes on round the whole day.
   */
  readonly startAt?: ClockTime;
  /** Whether the whole day before has happened too, so there's a game day to look back at. The script ends as it began, so it opens on the same world. Left out: no. */
  readonly dayBefore?: boolean;
  /**
   * The first rent deadline; the next ones are a week apart. The mock only
   * counts down to it: no rent is taken. Left out: its updates have no clock.
   */
  readonly firstRentDue?: EpochMs;
  /**
   * How his needs go over a day, and how many game minutes apart the first
   * update says how they went the day before. Left out: they never change.
   */
  readonly needs?: { readonly day: DayOfNeeds; readonly everyMinutes: number };
  /** Real milliseconds until the first beat plays; left out: as long as between beats. */
  readonly firstBeatMs?: number;
  /** The things for his hobbies that come to the flat. Left out: the world knows of none. */
  readonly items?: readonly SampleItem[];
}

/** What happens when Mando's current action ends: where he goes, and any events. */
interface PendingFinish {
  readonly endRoom?: MandoLocation;
  readonly onFinish: readonly TimelessEvent[];
  /** What the world changes to when it ends. */
  readonly patch?: StatePatch;
}

/** Puts the time back on a script event. */
function stamp(event: TimelessEvent, at: EpochMs): WorldEvent {
  // TypeScript can't follow that adding `at` back to each kind of event gives
  // that same kind of event again, so it's told here.
  return { ...event, at } as WorldEvent;
}

const event = (worldEvent: WorldEvent): LogEntry => ({ kind: "event", event: worldEvent });

export function createMockSource(options: MockSourceOptions): WorldSource {
  const { script, firstMidnight, beatIntervalMs, startAt, dayBefore = false, firstRentDue, needs, firstBeatMs = beatIntervalMs, items } = options;
  const problems = checkScript(script);
  if (problems.length > 0) throw new Error(`The mock script can't be played: ${problems.join("; ")}`);

  const listeners = new Set<UpdateListener>();
  let latest: WorldUpdate | null = null;
  let timer: ReturnType<typeof setTimeout> | null = null;
  /** How fast game time runs after the latest beat (game ms per real ms); a beat with no action of its own keeps it. */
  let pace = 0;

  /** The state at this time, with his needs and his hobbies' things as they are by then. */
  function atTime(world: WorldState, time: EpochMs): WorldState {
    const now = needs ? needsAt(needs.day, (time - firstMidnight) / MINUTE_MS) : world.mando.needs;
    return { ...world, time, mando: { ...world.mando, needs: now }, ...(items ? { workshop: workshopAt(items, time) } : {}) };
  }

  /** How his needs went over the day before now, oldest first, for the first update. */
  function needsDayBefore(): { needsBefore?: NonNullable<WorldUpdate["needsBefore"]> } {
    if (!needs) return {};
    const steps = Math.floor(DAY_MINUTES / needs.everyMinutes);
    const times = Array.from({ length: steps }, (_, step) => state.time - (steps - step) * needs.everyMinutes * MINUTE_MS);
    return { needsBefore: times.map((at) => ({ at, needs: needsAt(needs.day, (at - firstMidnight) / MINUTE_MS) })) };
  }

  // Which beat plays next, and on which day of the loop (−1: the day before the first).
  let beatIndex = 0;
  let day = dayBefore ? -1 : 0;
  const start = mockStartState(firstMidnight + day * DAY_MINUTES * MINUTE_MS, script);
  let state = atTime(start, start.time);
  // The start state's sleep has nothing to do when it ends.
  let mandoFinish: PendingFinish = { onFinish: [] };
  /** What the world changes to when Kimi's current action ends. */
  let kimiFinishPatch: StatePatch | undefined;

  /** The world's clock now, for the rent countdown. At a deadline, the next one is a week later, as in the world. */
  function clockNow(): { clock?: Clock } {
    if (firstRentDue === undefined) return {};
    const weeksPaid = Math.max(0, Math.floor((state.time - firstRentDue) / WEEK_MS) + 1);
    return { clock: { speed: "realTime", rentDueAt: firstRentDue + weeksPaid * WEEK_MS, week: weeksPaid + 1 } };
  }

  function send(update: WorldUpdate): void {
    latest = { ...update, ...clockNow() };
    for (const listener of listeners) listener(latest);
  }

  /**
   * Ends whichever actions are over by `time`, oldest first. When both end
   * at the same moment, Mando's comes first, as in the simulation's tick.
   */
  function finishActionsDueBy(time: EpochMs): LogEntry[] {
    const finished: WorldEvent[] = [];
    const mandoActivity = state.mando.activity;
    const kimiActivity = state.kimi.activity;

    if (mandoActivity && mandoActivity.endsAt <= time) {
      const at = mandoActivity.endsAt;
      finished.push({ type: "actionFinished", at, action: mandoActivity.action });
      for (const onFinish of mandoFinish.onFinish) finished.push(stamp(onFinish, at));
      if (mandoFinish.patch) state = applyPatch(state, mandoFinish.patch, mandoActivity.endsAt);
      state = {
        ...state,
        mando: {
          ...state.mando,
          activity: null,
          location: mandoFinish.endRoom ?? state.mando.location,
        },
      };
      mandoFinish = { onFinish: [] };
    }

    if (kimiActivity && kimiActivity.endsAt <= time) {
      finished.push({
        type: "kimiActionFinished",
        at: kimiActivity.endsAt,
        action: kimiActivity.action,
        words: kimiActivity.words,
      });
      state = { ...state, kimi: { ...state.kimi, activity: null } };
      if (kimiFinishPatch) state = applyPatch(state, kimiFinishPatch, kimiActivity.endsAt);
      kimiFinishPatch = undefined;
    }

    // A stable sort: equal times keep Mando's first.
    return finished.sort((a, b) => a.at - b.at).map(event);
  }

  function playMando(beat: MandoBeat, time: EpochMs): LogEntry[] {
    const response = {
      thought: beat.thought,
      speech: beat.speech,
      action: beat.action,
      minutes: beat.minutes,
      // The world's replies may carry a mood (optional); the script gives some.
      ...(beat.mood ? { mood: beat.mood } : {}),
    };
    if (beat.rejected !== undefined) {
      // Refused: only his thought, with the reason. Nothing is said or done.
      return [
        {
          kind: "mind",
          mind: { who: "mando", at: time, trigger: MOCK_TRIGGER, outcome: "rejected", reason: beat.rejected, words: null, response },
        },
      ];
    }
    if (beat.set?.atStart) state = applyPatch(state, beat.set.atStart, time);
    state = {
      ...state,
      mando: {
        ...state.mando,
        location: beat.room,
        activity: {
          action: beat.action,
          startedAt: time,
          endsAt: time + beat.minutes * MINUTE_MS,
          ...(beat.preppedMeal ? { boosts: { preppedMeal: true } } : {}),
        },
      },
    };
    mandoFinish = { endRoom: beat.endRoom, onFinish: beat.onFinish ?? [], patch: beat.set?.atFinish };
    return [
      {
        kind: "mind",
        mind: {
          who: "mando",
          at: time,
          trigger: MOCK_TRIGGER,
          outcome: "started",
          reason: null,
          // Kimi is always home and awake, so whatever he says, she hears.
          words: beat.speech === "" ? null : "aloud",
          response,
        },
      },
      event({ type: "actionStarted", at: time, action: beat.action, minutes: beat.minutes }),
    ];
  }

  function playKimi(beat: KimiBeat, time: EpochMs): LogEntry[] {
    const response = {
      thought: beat.thought,
      speech: beat.speech,
      action: beat.action,
      ...(beat.mood ? { mood: beat.mood } : {}),
    };
    if (beat.rejected !== undefined) {
      // Refused: only her thought, with the reason. Nothing is done, and he hears none of what she'd have said.
      return [
        {
          kind: "mind",
          mind: {
            who: "kimi",
            at: time,
            trigger: MOCK_TRIGGER,
            outcome: "rejected",
            reason: beat.rejected,
            words: beat.speech === "" ? null : "unheard",
            response,
          },
        },
      ];
    }
    const mind: LogEntry = {
      kind: "mind",
      mind: {
        who: "kimi",
        at: time,
        trigger: MOCK_TRIGGER,
        outcome: "started",
        reason: null,
        words: beat.speech === "" ? null : (beat.words ?? "aloud"),
        response,
      },
    };
    // Waiting is silent and changes nothing: only her thought.
    if (beat.action === "wait") return [mind];
    if (beat.set?.atStart) state = applyPatch(state, beat.set.atStart, time);
    kimiFinishPatch = beat.set?.atFinish;
    state = {
      ...state,
      kimi: {
        ...state.kimi,
        activity: {
          action: beat.action,
          startedAt: time,
          endsAt: time + beat.minutes * MINUTE_MS,
          words: beat.speech,
        },
      },
    };
    return [mind, event({ type: "kimiActionStarted", at: time, action: beat.action, words: beat.speech })];
  }

  /** The game time of the beat at `index` on loop day `onDay`. */
  const beatTime = (index: number, onDay: number): EpochMs =>
    firstMidnight + (onDay * DAY_MINUTES + clockMinutes(script[index]!.at)) * MINUTE_MS;

  /** Real milliseconds a beat plays before the next. */
  const realLength = (beat: Beat): number => (beat.realSeconds !== undefined ? beat.realSeconds * 1000 : beatIntervalMs);

  /** Makes the next beat happen. Returns what there is to tell of it. */
  function nextBeat(): LogEntry[] {
    const beat = script[beatIndex]!;
    const time = beatTime(beatIndex, day);

    // Both in order of time; what came at the same time as an action ended is told after it.
    const log = [...finishActionsDueBy(time), ...itemEvents(items ?? [], state.time, time).map(event)].sort((a, b) => timeOf(a) - timeOf(b));
    log.push(...(beat.who === "mando" ? playMando(beat, time) : playKimi(beat, time)));
    state = atTime(state, time);
    // The beat's own action plays out over the beat. Waiting and refused
    // actions have none, so whatever's still going carries on at the same pace.
    if (beat.minutes > 0 && beat.rejected === undefined) {
      const playsOver = beat.who === "mando" && beat.playsOver !== undefined ? beat.playsOver * 1000 : realLength(beat);
      pace = (beat.minutes * MINUTE_MS) / playsOver;
    }

    beatIndex += 1;
    if (beatIndex === script.length) {
      beatIndex = 0;
      day += 1;
    }
    return log;
  }

  function playNextBeat(): void {
    const beat = script[beatIndex]!;
    const log = nextBeat();
    send({ state, log, pace, until: beatTime(beatIndex, day) });
    timer = setTimeout(playNextBeat, realLength(beat));
  }

  // What has happened before it opens.
  const past: Moment[] = [];
  const opensAt = startAt ?? script[0]!.at;
  if (!script.some((beat) => beat.at === opensAt)) throw new Error(`The mock can't open at ${opensAt}: no beat plays then`);
  while (day < 0 || script[beatIndex]!.at !== opensAt) {
    const log = nextBeat();
    past.push({ state, ...clockNow(), log });
  }
  /** It, for the first update: the history, and the world at every beat. */
  const before = startAt === undefined && !dayBefore ? {} : { backlog: past.flatMap(({ log }) => log), past };

  return {
    subscribe(listener) {
      listeners.add(listener);
      if (latest) listener(latest);
      return () => {
        listeners.delete(listener);
      };
    },
    start() {
      if (timer !== null) return;
      const opening = latest === null;
      if (opening) send({ state, log: [], ...before, ...needsDayBefore(), pace, until: beatTime(beatIndex, day) });
      timer = setTimeout(playNextBeat, opening ? firstBeatMs : beatIntervalMs);
    },
    stop() {
      if (timer !== null) clearTimeout(timer);
      timer = null;
    },
  };
}

/** The made-up day as the page plays it, from the moment it opens at. */
export function createMadeUpDay({ mock, items }: Visuals): WorldSource {
  return createMockSource({
    script: MOCK_DAY,
    firstMidnight: Date.parse(mock.firstMidnight),
    beatIntervalMs: mock.secondsPerBeat * 1000,
    startAt: mock.opens.at,
    dayBefore: true,
    firstRentDue: Date.parse(mock.firstRentDue),
    needs: { day: MOCK_NEEDS, everyMinutes: mock.needsEveryMinutes },
    firstBeatMs: mock.opens.firstBeatAfter * 1000,
    items: Object.values(items.samples),
  });
}
