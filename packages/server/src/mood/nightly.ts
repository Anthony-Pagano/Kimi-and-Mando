// Notices that a day in their world has ended, and has Kimi asked about it, with
// her mind as it was at the last step before midnight. That's before the rent is
// taken on a Sunday night, and before anything of the new day.
//
// It happens beside the game: the world doesn't wait for the answers, and what
// comes of them never goes back into it. One day is asked about at a time, so
// catching up after a stop doesn't send a lot of questions at once.

import { setTimeout as sleep } from "node:timers/promises";
import type { Asked, KimiMind, Mood, RunState } from "@kimi-mando/agents";
import { sydneyDate } from "@kimi-mando/sim";
import type { MoodNight } from "./mood-file";

export interface NightlyOptions {
  ask(mind: KimiMind): Promise<Asked>;
  keep(night: MoodNight): void;
  readonly settings: {
    /** One answer is noisy, so she's asked this many times in a night. */
    readonly timesANight: number;
    /** How long to wait after each time the AI couldn't be reached. After the last, that night has only what she answered by then: a gap if that's nothing. */
    readonly waitsMs: readonly number[];
    /** When today's AI money is used up, look again after this long. */
    readonly noMoneyWaitMs: number;
    /** How long stopping waits for an answer that's already on its way. */
    readonly stopWaitMs: number;
  };
  hasMoney(): boolean;
  say(line: string): void;
}

export interface Nightly {
  /** Told how the run is, at the start and after every step. */
  watch(run: RunState): void;
  /** Ends any wait. An answer that's already on its way is kept if it comes soon. */
  stop(): Promise<void>;
}

/** A day that has ended, and her mind at the end of it. */
interface EndedDay {
  readonly date: string;
  readonly mind: KimiMind;
}

export function openNightly({ ask, keep, settings, hasMoney, say }: NightlyOptions): Nightly {
  const stopping = new AbortController();
  const waiting: EndedDay[] = [];
  let last: EndedDay | null = null;
  let busy = false;
  let work = Promise.resolve();

  const pause = (ms: number): Promise<unknown> => sleep(ms, undefined, { signal: stopping.signal }).catch(() => {}); // stopping ends the wait

  /** Asks about one day as many times as it's set to, or until it's given up on. */
  async function askAbout({ date, mind }: EndedDay): Promise<void> {
    const kimi: Mood[] = [];
    const recentOnly: Mood[] = [];
    /** After every time, so a stop halfway doesn't lose the first answers. */
    const keepAny = (asked: Asked): void => {
      if (asked.kimi !== null) kimi.push(asked.kimi);
      if (asked.recentOnly !== null) recentOnly.push(asked.recentOnly);
      if (kimi.length > 0 || recentOnly.length > 0) keep({ date, kimi: [...kimi], recentOnly: [...recentOnly] });
    };
    let failures = 0;
    for (let times = 0; times < settings.timesANight && !stopping.signal.aborted; ) {
      if (!hasMoney()) {
        // Not trouble: it waits for as long as it takes.
        await pause(settings.noMoneyWaitMs);
        continue;
      }
      const asked = await ask(mind);
      if (asked.ok) {
        if (asked.problems.length > 0) say(`Kimi was asked how she felt on ${date}, and not every reply could be used: ${asked.problems.join(" ")}`);
        keepAny(asked);
        times++;
        continue;
      }
      const wait = settings.waitsMs[failures++];
      if (failures === 1 || wait === undefined) say(`Kimi couldn't be asked how she felt on ${date} (${asked.reason}). ${wait === undefined ? "It's given up on." : "Trying again later."}`);
      if (wait === undefined) return keepAny(asked);
      await pause(wait);
    }
  }

  async function askAll(): Promise<void> {
    for (let day = waiting.shift(); day !== undefined && !stopping.signal.aborted; day = waiting.shift()) {
      try {
        await askAbout(day);
      } catch (error) {
        say(`Kimi couldn't be asked how she felt on ${day.date}: ${String(error)}`);
      }
    }
    busy = false;
  }

  return {
    watch({ world, kimi }) {
      const date = sydneyDate(world.time);
      // Dates written like this sort by time. Before her first thought she has had no day to look back on.
      if (last !== null && date > last.date && last.mind.lastThoughtAt !== null) {
        waiting.push(last);
        if (!busy) {
          busy = true;
          work = askAll();
        }
      }
      last = { date, mind: kimi };
    },
    async stop() {
      stopping.abort();
      // The game is saved by now, and whoever hosts the server doesn't wait for long.
      await Promise.race([work, sleep(settings.stopWaitMs, undefined, { ref: false })]);
    },
  };
}
