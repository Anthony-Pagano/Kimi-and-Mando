// The world the studio page shows: the mock's morning, changed to whatever
// the page's address asks for (studio.ts lists the options). Only for
// looking at one action at a time; nothing here is part of the real viewer.

import {
  KIMI_ACTIONS,
  MANDO_ACTIONS,
  type HobbyItem,
  type ItemName,
  type KimiActionName,
  type MandoActionName,
  type MandoLocation,
  type Room,
  type WorldState,
} from "@kimi-mando/shared";
import { CLIP_NAMES, EVENT_POP_NAMES, VISUALS, type EventPopName, type Visuals } from "../config/visuals";
import { hisGagsFor, showsHis } from "../characters/home-gags";
import { mandoNow, type Target } from "../characters/look-now";
import type { LogEntry } from "../data/feed";
import { clockMinutes, MINUTE_MS, mockStartState, type ClockTime } from "../data/mock-script";

/** Finds the action (or burst) named in the address, or stops with a message naming the bad one. */
function actionNamed<Name extends string>(name: string | null, known: readonly Name[]): Name | null {
  if (name === null) return null;
  const found = known.find((action) => action === name);
  if (!found) throw new Error(`The studio knows no action called "${name}". Try one of: ${known.join(", ")}`);
  return found;
}

/** What he's out for when a gag in the cloud comes: what the scene with that gag is for, and work for Kimi's home alone. */
function outFor(gag: string, { cloud }: Visuals): MandoActionName {
  const scenes = Object.entries(cloud.scenes) as [MandoActionName, { gags: object }][];
  return scenes.find(([, { gags }]) => gag in gags)?.[0] ?? "workShift";
}

/** The first room the action's look has a spot in, or out if it has none; the living area when the look works anywhere. */
function roomFor(action: MandoActionName | null): MandoLocation {
  if (action === null) return "livingArea";
  const { where } = VISUALS.characters.mando.looks[action];
  if (typeof where === "object" && "spots" in where) return (Object.keys(where.spots)[0] as Room | undefined) ?? "away";
  return "livingArea";
}

/** How far through his action to look for a moment when a gag fits: half way first, as without one. */
const SHARES = [0.5, 0.05, 0.15, 0.25, 0.35, 0.45, 0.55, 0.65, 0.75, 0.85, 0.95];

/**
 * The address with what its gag needs filled in, where it doesn't say so
 * itself: the action it's in, and a room and a moment where it fits. For one
 * of hers, the middle of the part of her action it's for.
 */
export function withGagsAction(asked: URLSearchParams, visuals: Visuals = VISUALS): URLSearchParams {
  const address = new URLSearchParams(asked);
  const fill = (name: string, value: string): void => {
    if (!address.has(name)) address.set(name, value);
  };
  const name = address.get("gag");
  if (name === null) return address;
  const { mandoHome, kimiHome } = visuals.gags;
  const hers = kimiHome[name];
  if (hers) {
    const { stages } = visuals.characters.kimi.looks[hers.during];
    const part = hers.part ?? 0;
    fill("kimi", hers.during);
    if (hers.whileHe) fill("mando", hers.whileHe[0]!);
    // She takes his phone from where it lies, and it only lies by him as he sleeps.
    if (showsHis("phone", hers)) fill("mando", "sleep");
    fill("kimiAt", String((stages[part]!.from + (stages[part + 1]?.from ?? 1)) / 2));
    return address;
  }
  const his = mandoHome[name];
  if (!his) {
    // In the cloud, or hers home alone.
    fill("mando", outFor(name, visuals));
    return address;
  }
  fill("mando", his.during);
  const { via } = visuals.characters.mando.looks[his.during];
  if (via && his.spots?.includes(via)) {
    // It's on his way there: he has to come from somewhere, and be just starting on it.
    fill("before", "livingArea");
    fill("at", "0");
    return address;
  }
  // Only where the action really happens, if it has rooms of its own.
  const { where } = visuals.characters.mando.looks[his.during];
  const its = Object.keys(typeof where === "object" && "spots" in where ? where.spots : visuals.apartment.rooms);
  const rooms = address.has("room") ? [address.get("room")!] : [roomFor(his.during), ...its];
  const shares = address.has("at") ? [Number(address.get("at"))] : SHARES;
  for (const seated of address.has("seated") ? [true] : [false, true]) {
    for (const room of rooms) {
      for (const at of shares) {
        const { mando, items, time } = studioState(new URLSearchParams({ ...Object.fromEntries(address), room, at: String(at) }));
        const from: Target | null = seated ? visuals.characters.roomSpots[room as Room].phone : null;
        const look = mandoNow(mando, items, time, from, visuals);
        if (!hisGagsFor({ action: mando.activity!.action, look, items, clips: new Set(CLIP_NAMES) }, visuals).includes(name)) continue;
        fill("room", room);
        fill("at", String(at));
        if (seated) fill("seated", "");
        return address;
      }
    }
  }
  throw new Error(`The gag "${name}" never fits ${his.during}: check its clip's pose, and its \`within\`, \`spots\` and \`holds\``);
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

/** The news that makes his phone burst out with something, if the address asks for any: pop=viral, big, decent, eh, dead, gained, noGain, lost, rentPaid or evicted. Or what he has found: found=phone or controller, and caught if he works out it was her. */
export function studioPop(address: URLSearchParams): LogEntry[] {
  const at = studioState(address).time;
  const item = actionNamed<ItemName>(address.get("found"), ["phone", "controller"]);
  if (item !== null) return [{ kind: "event", event: { type: "itemFound", at, item, searching: true, caughtKimi: address.has("caught") } }];
  const name = actionNamed<EventPopName>(address.get("pop"), EVENT_POP_NAMES);
  if (name === null) return [];
  if (name === "gained" || name === "noGain" || name === "lost") return [{ kind: "event", event: { type: "statsChecked", at, followers: 100, gained: { gained: 12, noGain: 0, lost: -5 }[name] } }];
  if (name === "rentPaid") return [{ kind: "event", event: { type: "rentPaid", at, rent: 100, coinsLeft: 12 } }];
  if (name === "evicted") return [{ kind: "event", event: { type: "evicted", at, coinsTaken: 91, followersLost: 21 } }];
  return [{ kind: "event", event: { type: "contentPosted", at, video: { filmedAt: 0, title: "Me and my fridge" }, outcome: name, coins: 1, followers: 2 } }];
}

/** The things in the flat, if the address asks for any: items=surfboard,keyboard, one for each place in turn, by their names in the config (or nothing between two commas, for an empty place). */
function studioWorkshop(address: URLSearchParams): Pick<WorldState, "workshop"> {
  const { samples } = VISUALS.items;
  const names = (address.get("items") ?? "").split(",");
  const items = names.flatMap((name, place): HobbyItem[] => {
    const known = actionNamed(name || null, Object.keys(samples) as (keyof typeof samples)[]);
    if (known === null) return [];
    const { hobby, level, words, price, askedAt, hereAt } = samples[known];
    return [{ hobby, level, words, price, place, askedAt: Date.parse(askedAt), hereAt: Date.parse(hereAt), state: "here" }];
  });
  return items.length > 0 ? { workshop: { open: true, items } } : {};
}

export function studioState(address: URLSearchParams): WorldState {
  const kimiAction = actionNamed<KimiActionName>(address.get("kimi"), KIMI_ACTIONS);
  // Her own fun is for while he's out, so he's at work unless the address says otherwise.
  const herFun = kimiAction !== null && VISUALS.characters.kimi.looks[kimiAction].whileOut === true && !address.has("room");
  const mandoAction = actionNamed(address.get("mando"), MANDO_ACTIONS) ?? (herFun ? "workShift" : null);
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
    ...studioWorkshop(address),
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
