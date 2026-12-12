// Counting what happened in a run, and the summary printed at the end, so a
// day can be judged at a glance before reading the whole log.

import type { WorldEvent, WorldState } from "@kimi-mando/shared";
import type { RuleBreak } from "@kimi-mando/sim";
import type { TurnRecord } from "../brain/mando-turn";
import type { ReflectionRecord } from "../brain/reflect";
import type { Agent } from "../brain/run-both";

type Outcome = TurnRecord["outcome"];
type Counts = Readonly<Record<string, number>>;

export interface RunStats {
  readonly turns: Readonly<Record<Agent, Readonly<Record<Outcome, number>>>>;
  /** Actions that went ahead, by name. */
  readonly mandoActions: Counts;
  readonly kimiActions: Counts;
  /** What each break said when it first appeared. */
  readonly ruleBreaks: readonly string[];
  readonly rentDays: { readonly paid: number; readonly evicted: number };
  /** Each week's luck as it was rolled, in order. */
  readonly weeksRolled: readonly string[];
  /** Each luck event, like "parkingFine -10". */
  readonly happened: readonly string[];
  /** Weekly reflections: saved, or not (an invalid reply or a failed call). */
  readonly reflections: { readonly saved: number; readonly notSaved: number };
}

const NO_OUTCOMES: Readonly<Record<Outcome, number>> = { started: 0, rejected: 0, invalid: 0, failed: 0 };

export function emptyStats(): RunStats {
  return {
    turns: { mando: NO_OUTCOMES, kimi: NO_OUTCOMES },
    mandoActions: {},
    kimiActions: {},
    ruleBreaks: [],
    rentDays: { paid: 0, evicted: 0 },
    weeksRolled: [],
    happened: [],
    reflections: { saved: 0, notSaved: 0 },
  };
}

export function countReflection(stats: RunStats, record: ReflectionRecord): RunStats {
  const { saved, notSaved } = stats.reflections;
  return { ...stats, reflections: record.outcome === "saved" ? { saved: saved + 1, notSaved } : { saved, notSaved: notSaved + 1 } };
}

const plus = (counts: Counts, key: string): Counts => ({ ...counts, [key]: (counts[key] ?? 0) + 1 });

export function countTurn(stats: RunStats, who: Agent, record: TurnRecord): RunStats {
  const outcomes = stats.turns[who];
  const turns = { ...stats.turns, [who]: { ...outcomes, [record.outcome]: outcomes[record.outcome] + 1 } };
  const action = record.outcome === "started" ? record.action?.action : undefined;
  if (action === undefined) return { ...stats, turns };
  return who === "mando"
    ? { ...stats, turns, mandoActions: plus(stats.mandoActions, action) }
    : { ...stats, turns, kimiActions: plus(stats.kimiActions, action) };
}

/** Counts the events the summary reports: rent days, the weeks' luck, and what happened to him. */
export function countEvent(stats: RunStats, event: WorldEvent): RunStats {
  const { paid, evicted } = stats.rentDays;
  switch (event.type) {
    case "rentPaid":
      return { ...stats, rentDays: { paid: paid + 1, evicted } };
    case "evicted":
      return { ...stats, rentDays: { paid, evicted: evicted + 1 } };
    case "luckWeekRolled":
      return { ...stats, weeksRolled: [...stats.weeksRolled, event.week] };
    case "luckEvent":
      return { ...stats, happened: [...stats.happened, `${event.name} ${event.coins > 0 ? "+" : ""}${event.coins}`] };
    default:
      return stats;
  }
}

/** The breaks in `now` whose rule wasn't already broken at the last check. */
export function freshBreaks(alreadyBroken: ReadonlySet<string>, now: readonly RuleBreak[]): RuleBreak[] {
  return now.filter((b) => !alreadyBroken.has(b.rule));
}

export function addRuleBreaks(stats: RunStats, breaks: readonly RuleBreak[]): RunStats {
  return breaks.length === 0 ? stats : { ...stats, ruleBreaks: [...stats.ruleBreaks, ...breaks.map((b) => b.detail)] };
}

const total = (outcomes: Readonly<Record<Outcome, number>>) => Object.values(outcomes).reduce((a, b) => a + b, 0);
const plural = (n: number, word: string, many = `${word}s`) => `${n} ${n === 1 ? word : many}`;

/** The end-of-run summary, one line per topic. */
export function summaryLines(stats: RunStats, start: WorldState, end: WorldState, realSeconds: number): string[] {
  const { mando, kimi } = stats.turns;
  const did = stats.mandoActions;
  const count = (action: string) => did[action] ?? 0;
  const sum = (key: Outcome) => mando[key] + kimi[key];
  const kimiDid = Object.entries(stats.kimiActions)
    .sort(([, a], [, b]) => b - a)
    .map(([action, n]) => `${action} ${n}`)
    .join(", ");
  const wholeSeconds = Math.round(realSeconds);
  const minutes = Math.floor(wholeSeconds / 60);
  const seconds = wholeSeconds % 60;
  const broken = stats.ruleBreaks.length === 0 ? ["Rules broken: none."] : [`Rules broken: ${stats.ruleBreaks.length}.`, ...stats.ruleBreaks.map((b) => `  - ${b}`)];

  return [
    `Coins: ${start.coins} → ${end.coins}. Followers: ${start.content.followers} → ${end.content.followers}. Kimi's points: ${start.kimi.points} → ${end.kimi.points}.`,
    `Mando worked ${plural(count("workShift"), "shift")} and ${plural(count("lateNightGrind"), "late-night grind")}, filmed ${plural(count("filmContent"), "video")}, edited ${count("editVideo")} and posted ${count("postContent")}.`,
    `AI calls: ${total(mando) + total(kimi)} (Mando ${total(mando)}, Kimi ${total(kimi)}). Rejected actions: ${sum("rejected")}. Invalid replies: ${sum("invalid")}. Failed calls: ${sum("failed")}.`,
    `Kimi did: ${kimiDid === "" ? "nothing" : kimiDid}.`,
    stats.rentDays.paid + stats.rentDays.evicted === 0
      ? "Rent days: none yet."
      : `Rent days: ${stats.rentDays.paid} paid, ${stats.rentDays.evicted} evicted. Weeks rolled: ${stats.weeksRolled.join(", ")}.`,
    `Things that happened to him: ${stats.happened.length === 0 ? "none" : stats.happened.join(", ")}.`,
    stats.reflections.saved + stats.reflections.notSaved === 0
      ? "Reflections: none yet."
      : `Reflections: ${stats.reflections.saved} saved, ${stats.reflections.notSaved} not saved.`,
    ...broken,
    `Real time: ${minutes}m ${seconds}s.`,
  ];
}
