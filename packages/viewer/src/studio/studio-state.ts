// The world the studio page shows: the mock's morning, changed to whatever
// the page's address asks for (studio.ts lists the options). Only for
// looking at one action at a time; nothing here is part of the real viewer.

import {
  KIMI_ACTIONS,
  MANDO_ACTIONS,
  type ItemName,
  type KimiActionName,
  type MandoActionName,
  type MandoLocation,
  type Room,
  type WorldState,
} from "@kimi-mando/shared";
import { EVENT_POP_NAMES, VISUALS, type EventPopName } from "../config/visuals";
import type { LogEntry } from "../data/feed";
import { clockMinutes, MINUTE_MS, mockStartState, type ClockTime } from "../data/mock-script";

/** Finds the action (or burst) named in the address, or stops with a message naming the bad one. */
function actionNamed<Name extends string>(name: string | null, known: readonly Name[]): Name | null {
  if (name === null) return null;
  const found = known.find((action) => action === name);
  if (!found) throw new Error(`The studio knows no action called "${name}". Try one of: ${known.join(", ")}`);
  return found;
}

/** The first room the action's look has a spot in; the living area when the look works anywhere. */
function roomFor(action: MandoActionName | null): MandoLocation {
  if (action === null) return "livingArea";
  if (action === "workShift" || action === "groceryRun") return "away";
  const { where } = VISUALS.characters.mando.looks[action];
  if (typeof where === "object" && "spots" in where) return (Object.keys(where.spots)[0] as Room | undefined) ?? "livingArea";
  return "livingArea";
}

/** What each of them thinks and says, if the address asks for words: a turn each, said aloud. */
export function studioLog(address: URLSearchParams): LogEntry[] {
  const at = Date.parse(VISUALS.mock.firstMidnight);
  const turn = (who: "mando" | "kimi", thought: string | null, speech: string | null): LogEntry[] => {
    if (thought === null && speech === null) return [];
    const action = who === "mando" ? "talkToKimi" : "talkToMando";
    const response = { thought: thought ?? "…", speech: speech ?? "", action } as NonNullable<Extract<LogEntry, { kind: "mind" }>["mind"]["response"]>;
    return [{ kind: "mind", mind: { at, who, response, trigger: "heartbeat", outcome: "started", reason: null, words: speech ? "aloud" : null } } as LogEntry];
  };
  return [
    ...turn("mando", address.get("think"), address.get("say")),
    ...turn("kimi", address.get("kimiThink"), address.get("kimiSay")),
  ];
}

/** The news that makes his phone burst out with something, if the address asks for any: pop=viral, decent, flop, gained, noGain or lost. Or what he has found: found=phone or controller, and caught if he works out it was her. */
export function studioPop(address: URLSearchParams): LogEntry[] {
  const at = studioState(address).time;
  const item = actionNamed<ItemName>(address.get("found"), ["phone", "controller"]);
  if (item !== null) return [{ kind: "event", event: { type: "itemFound", at, item, searching: true, caughtKimi: address.has("caught") } }];
  const name = actionNamed<EventPopName>(address.get("pop"), EVENT_POP_NAMES);
  if (name === null) return [];
  if (name === "gained" || name === "noGain" || name === "lost") return [{ kind: "event", event: { type: "statsChecked", at, followers: 100, gained: { gained: 12, noGain: 0, lost: -5 }[name] } }];
  return [{ kind: "event", event: { type: "contentPosted", at, outcome: name, coins: 1, followers: 2 } }];
}

export function studioState(address: URLSearchParams): WorldState {
  // A gag is for while he's at work, unless the address says otherwise.
  const mandoAction = actionNamed(address.get("mando") ?? (address.has("gag") ? "workShift" : null), MANDO_ACTIONS);
  const kimiAction = actionNamed<KimiActionName>(address.get("kimi"), KIMI_ACTIONS);
  const start = mockStartState(Date.parse(VISUALS.mock.firstMidnight));
  // Noon unless told otherwise, so a look is judged in plain daylight.
  const time = Date.parse(VISUALS.mock.firstMidnight) + clockMinutes((address.get("time") ?? "12:00") as ClockTime) * MINUTE_MS;
  const length = VISUALS.studio.actionMinutes * MINUTE_MS;
  /** When an action began, for `time` to fall the asked share of the way through it. */
  const times = (share: string | null) => {
    const startedAt = time - Number(share ?? 0.5) * length;
    return { startedAt, endsAt: startedAt + length };
  };
  const listed = (name: string): readonly string[] => (address.get(name) ?? "").split(",");
  const hidden = listed("hidden");
  const help = listed("help");
  const prepped = Number(address.get("prepped") ?? 0);

  return {
    ...start,
    time,
    mando: {
      ...start.mando,
      location: (address.get("room") as MandoLocation | null) ?? roomFor(mandoAction),
      activity: mandoAction && {
        action: mandoAction,
        ...times(address.get("at")),
        boosts: { preppedMeal: listed("boosts").includes("preppedMeal") },
      },
    },
    kimi: {
      ...start.kimi,
      activity: kimiAction && { action: kimiAction, ...times(address.get("kimiAt")), words: "…" },
    },
    items: {
      phone: hidden.includes("phone") ? "hidden" : "withMando",
      controller: hidden.includes("controller") ? "hidden" : "livingArea",
    },
    help: {
      note: help.includes("note") ? "…" : null,
      plan: help.includes("plan") ? { text: "…", madeAt: time } : null,
      contentIdea: help.includes("contentIdea") ? "…" : null,
      cameraSetUp: help.includes("cameraSetUp"),
      workStuffLaidOut: help.includes("workStuffLaidOut"),
    },
    apartment: {
      mess: Number(address.get("mess") ?? 0),
      fridge: { meals: start.apartment.fridge.meals, preppedMeals: prepped },
    },
  };
}
