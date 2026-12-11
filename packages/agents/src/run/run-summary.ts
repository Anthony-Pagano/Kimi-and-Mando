// Counting what happened in a run, and the summary printed at the end, so a
// day can be judged at a glance before reading the whole log.

import type { WorldState } from "@kimi-mando/shared";
import type { TurnRecord } from "../brain/mando-turn";
import type { Agent } from "../brain/run-both";

type Outcome = TurnRecord["outcome"];
type Counts = Readonly<Record<string, number>>;

export interface RunStats {
  readonly turns: Readonly<Record<Agent, Readonly<Record<Outcome, number>>>>;
  /** Actions that went ahead, by name. */
  readonly mandoActions: Counts;
  readonly kimiActions: Counts;
  readonly ruleBreaks: readonly string[];
}

const NO_OUTCOMES: Readonly<Record<Outcome, number>> = { started: 0, rejected: 0, invalid: 0, failed: 0 };

export function emptyStats(): RunStats {
  return { turns: { mando: NO_OUTCOMES, kimi: NO_OUTCOMES }, mandoActions: {}, kimiActions: {}, ruleBreaks: [] };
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

export function addRuleBreaks(stats: RunStats, breaks: readonly string[]): RunStats {
  return breaks.length === 0 ? stats : { ...stats, ruleBreaks: [...stats.ruleBreaks, ...breaks] };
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
  const minutes = Math.floor(realSeconds / 60);
  const seconds = Math.round(realSeconds % 60);

  return [
    `Coins: ${start.coins} → ${end.coins}. Followers: ${start.content.followers} → ${end.content.followers}. Kimi's points: ${start.kimi.points} → ${end.kimi.points}.`,
    `Mando worked ${plural(count("workShift"), "shift")} and ${plural(count("lateNightGrind"), "late-night grind")}, filmed ${plural(count("filmContent"), "video")} and posted ${count("postContent")}.`,
    `AI calls: ${total(mando) + total(kimi)} (Mando ${total(mando)}, Kimi ${total(kimi)}). Rejected actions: ${sum("rejected")}. Invalid replies: ${sum("invalid")}. Failed calls: ${sum("failed")}.`,
    `Kimi did: ${kimiDid === "" ? "nothing" : kimiDid}.`,
    stats.ruleBreaks.length === 0 ? "Rules broken: none." : `Rules broken: ${stats.ruleBreaks.length}. ${stats.ruleBreaks.join(" ")}`,
    `Real time: ${minutes}m ${seconds}s.`,
  ];
}
