// Looking back. This sits between the source (the live world, or the made-up
// day) and everything on the page, and is a source itself, so the page
// follows it without knowing. Watching live, it passes every update on, and
// keeps the last game day. Once the visitor goes to a moment of that day, it
// sends the world as it was then, marked as a jump, and nothing more until
// they go somewhere else. Meanwhile it goes on keeping what really happens.

import type { EpochMs } from "@kimi-mando/shared";
import { timeOf, type LogEntry, type Mind, type Moment, type NeedSample, type UpdateListener, type WorldSource, type WorldUpdate } from "./feed";

const HOUR_MS = 60 * 60 * 1000;

export interface LookBack extends WorldSource {
  /** The moments there are to go to, oldest first. The last one is now. */
  readonly moments: readonly Moment[];
  /** Everything that happened, up to now, oldest first. */
  readonly history: readonly LogEntry[];
  /** The time of the moment the visitor is at, or null: they're watching live. */
  readonly at: EpochMs | null;
  /** Goes to the last moment at or before `time` (or the first there is). `turn` is the one whose words show; left out, the latest by then. */
  goTo(time: EpochMs, turn?: Mind): void;
  /** Goes back to now, and on from there. */
  goLive(): void;
  /** Watching live: sends now again, as a jump, so that nothing from before it is still to be played. Looking back, they stay where they are. */
  startAfresh(): void;
  /** Calls `listener` whenever any of the above changes. Returns a function that stops it. */
  watch(listener: () => void): () => void;
}

export interface LookBackOptions {
  /** How far back to keep, in game hours. */
  readonly hours: number;
  /** The most history entries kept; the oldest go first. */
  readonly historyLimit: number;
  /** The page's real time in milliseconds. Default: `performance.now`. */
  readonly realNow?: () => number;
}

export function createLookBack(source: WorldSource, { hours, historyLimit, realNow = () => performance.now() }: LookBackOptions): LookBack {
  const listeners = new Set<UpdateListener>();
  const watchers = new Set<() => void>();
  let moments: Moment[] = [];
  let history: LogEntry[] = [];
  /** How his needs went, oldest first: as the source told it before the page opened, and then as each moment was. Kept for twice as long as the moments, since the graphs show the day before whichever one the visitor is at. */
  let needs: NeedSample[] = [];
  /** The newest update from the source, and the real time it came. */
  let newest: { readonly update: WorldUpdate; readonly cameAt: number } | null = null;
  /** What the page was last sent. */
  let latest: WorldUpdate | null = null;
  let at: EpochMs | null = null;

  function send(update: WorldUpdate): void {
    latest = update;
    for (const listener of listeners) listener(update);
  }

  function tell(): void {
    for (const watcher of watchers) watcher();
  }

  /** Keeps what an update says: the world then, and what happened. */
  function keep({ state, clock, log, backlog, past, needsBefore: before }: WorldUpdate): void {
    const { time } = state;
    const last = moments.at(-1);
    // Just connected, or time has gone back (a new game): what was kept may be another world's.
    if (backlog || (last && time < last.state.time)) {
      moments = [...(past ?? [])];
      history = [...(backlog ?? [])];
      needs = [...(before ?? [])];
    }
    // The same world again (the speed changed, or it's the last of the past): the newer one wins, with all that happened in it.
    const same = moments.at(-1)?.state.time === time ? moments.pop() : undefined;
    moments.push({ state, ...(clock ? { clock } : {}), log: [...(same?.log ?? []), ...log] });
    moments = moments.filter((moment) => moment.state.time >= time - hours * HOUR_MS);
    needs = [...needs.filter(({ at }) => at >= time - 2 * hours * HOUR_MS && at < time), { at: time, needs: state.mando.needs }];
    history = [...history, ...log].slice(-historyLimit);
  }

  /** How his needs went before a moment. */
  const needsUntil = (time: EpochMs): NeedSample[] => needs.filter(({ at }) => at < time);

  /** Sends the newest world as a jump, with its time run on since it came. */
  function sendNow(): void {
    if (newest === null) return;
    const { state, clock, pace, until } = newest.update;
    send({
      state,
      ...(clock ? { clock } : {}),
      log: [],
      backlog: history,
      needsBefore: needsUntil(state.time),
      ...(pace === undefined ? {} : { pace }),
      ...(until === undefined ? {} : { until }),
      // It may have been told late in the first place.
      ago: (newest.update.ago ?? 0) + realNow() - newest.cameAt,
      jump: { to: "now" },
    });
  }

  function goLive(): void {
    if (at === null || newest === null) return;
    at = null;
    sendNow();
    tell();
  }

  source.subscribe((update) => {
    const newGame = newest !== null && update.state.time < newest.update.state.time;
    keep(update);
    newest = { update, cameAt: realNow() };
    if (at === null) {
      send(update);
      tell();
    } else if (newGame || (update.backlog && !moments.some(({ state }) => state.time === at))) {
      // The moment they were at is gone.
      goLive();
    } else {
      tell();
    }
  });

  return {
    get moments() {
      return moments;
    },
    get history() {
      return history;
    },
    get at() {
      return at;
    },
    goTo(time, turn) {
      const moment = moments.findLast(({ state }) => state.time <= time) ?? moments[0];
      if (!moment) return;
      const { state, clock } = moment;
      const backlog = history.filter((entry) => timeOf(entry) <= state.time);
      const answered = backlog.findLast((entry) => entry.kind === "mind" && entry.mind.response !== null);
      at = state.time;
      send({
        state,
        ...(clock ? { clock } : {}),
        log: [],
        backlog,
        needsBefore: needsUntil(state.time),
        pace: 0,
        jump: { to: "past", turn: turn ?? (answered?.kind === "mind" ? answered.mind : null) },
      });
      tell();
    },
    goLive,
    startAfresh() {
      if (at === null) sendNow();
    },
    watch(listener) {
      watchers.add(listener);
      return () => watchers.delete(listener);
    },
    subscribe(listener) {
      listeners.add(listener);
      if (latest) listener(latest);
      return () => listeners.delete(listener);
    },
    start: () => source.start(),
    stop: () => source.stop(),
  };
}
