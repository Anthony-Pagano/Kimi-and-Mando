// Turning a run into the messages the viewer receives (docs/design/server-protocol.md).
// The run calls `tick` after every tick and `turn` after every turn; the feed
// groups a tick's events with the turns they led to into one update, and keeps
// the last game day for a viewer who connects late: what happened, and the
// world at every step.

import {
  kimiResponseSchema,
  mandoResponseSchema,
  NO_INTERESTS,
  PROTOCOL_VERSION,
  type Clock,
  type Draft,
  type LogEntry,
  type MindEntry,
  type PastMoment,
  type ServerMessage,
  type Speed,
  type WorldEvent,
  type WorldState,
  type Words,
} from "@kimi-mando/shared";
import { DIALS, itemsHere, nextRentDue, WRITING_ACTIONS } from "@kimi-mando/sim";
import type { TurnRecord } from "../brain/mando-turn";
import type { ReflectionRecord } from "../brain/reflect";
import type { Agent } from "../brain/run-both";

type Update = Extract<ServerMessage, { type: "update" }>;
type Hello = Extract<ServerMessage, { type: "hello" }>;

const MS_PER_HOUR = 60 * 60 * 1000;

/** Was the turn's speech heard? Written for her note, plan or idea; aloud if it reached the other; otherwise unheard. */
function wordsOf(who: Agent, record: TurnRecord, spoken: string | null): Words | null {
  if (!record.speech) return null;
  const action = record.action?.action;
  const writing: readonly string[] = WRITING_ACTIONS;
  if (who === "kimi" && record.outcome === "started" && action !== undefined && writing.includes(action)) return "written";
  return spoken !== null ? "aloud" : "unheard";
}

/** All a viewer is told about a failed AI call. The service's own words aren't for the public: they can say things about the account. */
const AI_FAILED = "the AI couldn't be reached";

/** A turn as the viewer sees it. The reply is re-checked against its schema, so its action name is typed. */
export function mindEntry(who: Agent, record: TurnRecord, spoken: string | null): MindEntry {
  const reason = record.outcome === "failed" ? AI_FAILED : record.reason;
  const common = { at: record.at, trigger: record.trigger, outcome: record.outcome, reason, words: wordsOf(who, record, spoken) };
  const raw =
    record.thought === null || record.action === null
      ? null
      : { thought: record.thought, speech: record.speech ?? "", ...record.action, ...(record.mood === undefined ? {} : { mood: record.mood }) };
  if (who === "mando") return { ...common, who, response: raw === null ? null : mandoResponseSchema.parse(raw) };
  return { ...common, who, response: raw === null ? null : kimiResponseSchema.parse(raw) };
}

/** The speed, the next rent deadline and the week number (counting from 1). */
export function clockFor(world: WorldState, speed: Speed): Clock {
  const { weeksSurvived, evictions } = world.record;
  return { speed, rentDueAt: nextRentDue(world.time), week: weeksSurvived + evictions + 1 };
}

function entryTime(entry: LogEntry): number {
  if (entry.kind === "event") return entry.event.at;
  if (entry.kind === "mind") return entry.mind.at;
  return entry.reflection.at;
}

/**
 * The world as viewers get it: his videos without their scripts or what they're
 * about, only their titles, and without the ones that are up: what happens to them is in the
 * history. Nobody should read a joke before it's up, and a day of updates with
 * all that in them would be megabytes. The same goes for everything he ever
 * looked up: the history says what he made of each. Of the things for his
 * hobbies they get what's in the flat.
 */
export function forViewers(world: WorldState): WorldState {
  const { drafts, posting, live } = world.content;
  const brief = ({ idea: _, tooMuchLike: __, about: ___, ...draft }: Draft): Draft => ({ ...draft, list: { title: draft.list.title, shots: [], caption: "" } });
  return {
    ...world,
    interests: NO_INTERESTS,
    ...(world.workshop === undefined ? {} : { workshop: { ...world.workshop, items: itemsHere(world) } }),
    content: {
      ...world.content,
      drafts: drafts.map(brief),
      posting: posting === null ? null : brief(posting),
      posted: [],
      live: live === null ? null : { ...live, goingUp: live.goingUp.map(brief) },
    },
  };
}

/** A feed starting at `initialSpeed`, with the last game day (its history, and the world at every step) carried over from before a restart. */
export function createFeed(initialSpeed: Speed, initialHistory: readonly LogEntry[] = [], initialPast: readonly PastMoment[] = []) {
  let speed = initialSpeed;
  let current: { state: WorldState; log: LogEntry[] } | null = null;
  let done: Update[] = [];
  let history: LogEntry[] = [...initialHistory];
  let past: PastMoment[] = [...initialPast];

  const keepRecent = (now: number) => {
    const from = now - DIALS.viewer.backlogHours * MS_PER_HOUR;
    history = history.filter((entry) => entryTime(entry) >= from);
    past = past.filter((moment) => moment.state.time >= from);
  };
  // A step joins the history and the past only when its update closes (is
  // sent), so a viewer connecting mid-step never gets it twice: once in its
  // hello and again in the update that follows.
  const close = (): Update | null => {
    if (current === null) return null;
    const moment: PastMoment = { state: current.state, clock: clockFor(current.state, speed), log: current.log };
    const update: Update = { type: "update", ...moment };
    history.push(...moment.log);
    past.push(moment);
    keepRecent(current.state.time);
    current = null;
    return update;
  };
  const add = (entry: LogEntry) => {
    current?.log.push(entry);
  };

  return {
    /** After each tick: closes the previous update and starts this tick's. */
    tick(world: WorldState): void {
      const finished = close();
      if (finished !== null) done.push(finished);
      current = { state: forViewers(world), log: [] };
    },
    /** After each event: adds it to this tick's update, with the world as it left it. */
    event(event: WorldEvent, world: WorldState): void {
      if (current !== null) current.state = forViewers(world);
      add({ kind: "event", event });
    },
    /** After each turn: adds it to this tick's update, with the world as it left it. */
    turn(who: Agent, record: TurnRecord, spoken: string | null, world: WorldState): void {
      if (current === null) current = { state: forViewers(world), log: [] };
      current.state = forViewers(world);
      add({ kind: "mind", mind: mindEntry(who, record, spoken) });
    },
    /** After each weekly reflection: a saved one joins this tick's update; one that wasn't saved is left out. */
    reflection(record: ReflectionRecord): void {
      if (record.text === null) return;
      add({ kind: "reflection", reflection: { who: record.who, at: record.at, week: record.week, text: record.text } });
    },
    /** The updates finished so far (each tick's, once the next tick starts), taken only once. */
    take(): Update[] {
      const taken = done;
      done = [];
      return taken;
    },
    /** Closes the update in progress (at the end of a run), or null if there is none. */
    flush: close,
    /** What a viewer gets on connect: the world now and the last game day. */
    hello(world: WorldState): Hello {
      keepRecent(world.time);
      return { type: "hello", protocol: PROTOCOL_VERSION, state: forViewers(world), clock: clockFor(world, speed), backlog: [...history], past: [...past] };
    },
    setSpeed(next: Speed): void {
      speed = next;
    },
    /** The last game day of history, for saving. */
    history(): readonly LogEntry[] {
      return [...history];
    },
    /** The world at every step of the last game day, for saving. */
    past(): readonly PastMoment[] {
      return [...past];
    },
  };
}
