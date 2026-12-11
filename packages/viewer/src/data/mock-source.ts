// Plays a mock script as a WorldSource, one beat every few real seconds. It
// doesn't simulate: needs, coins and points never change. Its only
// bookkeeping is ending an action when its time is up, and moving Mando to
// the room the script says he ends up in.

import type {
  EpochMs,
  MandoLocation,
  WorldEvent,
  WorldState,
} from "@kimi-mando/shared";
import type { Mind, UpdateListener, WorldSource, WorldUpdate } from "./feed";
import {
  clockMinutes,
  mockStartState,
  type Beat,
  type KimiBeat,
  type MandoBeat,
  type TimelessEvent,
} from "./mock-script";

const MINUTE_MS = 60_000;
const DAY_MS = 24 * 60 * MINUTE_MS;

export interface MockSourceOptions {
  /** The day to play, in time order. It repeats every 24 game hours. */
  readonly script: readonly Beat[];
  /** Midnight (Sydney) at the start of the first day played. */
  readonly firstMidnight: EpochMs;
  /** Real milliseconds between beats. */
  readonly beatIntervalMs: number;
}

/** What happens when Mando's current action ends: where he goes, and any events. */
interface PendingFinish {
  readonly endRoom?: MandoLocation;
  readonly onFinish: readonly TimelessEvent[];
}

export function createMockSource(options: MockSourceOptions): WorldSource {
  const { script, firstMidnight, beatIntervalMs } = options;
  if (script.length === 0) throw new Error("The mock script needs at least one beat");

  const listeners = new Set<UpdateListener>();
  let latest: WorldUpdate | null = null;
  let timer: ReturnType<typeof setInterval> | null = null;

  let state: WorldState = mockStartState(firstMidnight, script);
  // The start state's sleep has nothing to do when it ends.
  let mandoFinish: PendingFinish = { onFinish: [] };
  // Which beat plays next, and on which day of the loop.
  let beatIndex = 0;
  let day = 0;

  function send(update: WorldUpdate): void {
    latest = update;
    for (const listener of listeners) listener(update);
  }

  /** Ends whichever actions are over by `time`, oldest first. */
  function finishActionsDueBy(time: EpochMs): WorldEvent[] {
    const events: WorldEvent[] = [];
    const kimiActivity = state.kimi.activity;
    const mandoActivity = state.mando.activity;

    if (kimiActivity && kimiActivity.endsAt <= time) {
      events.push({
        type: "kimiActionFinished",
        at: kimiActivity.endsAt,
        action: kimiActivity.action,
        words: kimiActivity.words,
      });
      state = { ...state, kimi: { ...state.kimi, activity: null } };
    }

    if (mandoActivity && mandoActivity.endsAt <= time) {
      const at = mandoActivity.endsAt;
      events.push({ type: "actionFinished", at, action: mandoActivity.action });
      // Each kind of event keeps its own fields; adding the time back is safe.
      for (const event of mandoFinish.onFinish) events.push({ ...event, at } as WorldEvent);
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

    // Both can end between two beats; keep the log in time order.
    return events.sort((a, b) => a.at - b.at);
  }

  function startMandoAction(beat: MandoBeat, time: EpochMs): { event: WorldEvent; mind: Mind } {
    state = {
      ...state,
      mando: {
        ...state.mando,
        location: beat.room,
        activity: { action: beat.action, startedAt: time, endsAt: time + beat.minutes * MINUTE_MS },
      },
    };
    mandoFinish = { endRoom: beat.endRoom, onFinish: beat.onFinish ?? [] };
    return {
      event: { type: "actionStarted", at: time, action: beat.action, minutes: beat.minutes },
      mind: {
        who: "mando",
        at: time,
        response: {
          thought: beat.thought,
          speech: beat.speech,
          action: beat.action,
          minutes: beat.minutes,
        },
      },
    };
  }

  function startKimiAction(beat: KimiBeat, time: EpochMs): { event?: WorldEvent; mind: Mind } {
    const mind: Mind = {
      who: "kimi",
      at: time,
      response: { thought: beat.thought, speech: beat.speech, action: beat.action },
    };
    // Waiting is silent and changes nothing: only her thought.
    if (beat.action === "wait") return { mind };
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
    return {
      event: { type: "kimiActionStarted", at: time, action: beat.action, words: beat.speech },
      mind,
    };
  }

  function playNextBeat(): void {
    const beat = script[beatIndex]!;
    const time = firstMidnight + day * DAY_MS + clockMinutes(beat.at) * MINUTE_MS;

    const events = finishActionsDueBy(time);
    const { event, mind } =
      beat.who === "mando" ? startMandoAction(beat, time) : startKimiAction(beat, time);
    if (event) events.push(event);
    state = { ...state, time };

    beatIndex += 1;
    if (beatIndex === script.length) {
      beatIndex = 0;
      day += 1;
    }
    send({ state, events, minds: [mind] });
  }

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
      if (latest === null) send({ state, events: [], minds: [] });
      timer = setInterval(playNextBeat, beatIntervalMs);
    },
    stop() {
      if (timer !== null) clearInterval(timer);
      timer = null;
    },
  };
}
