// The things in the flat that go with his hobbies (docs/design/hobbies.md,
// "Part 3"). Only the rules are here: what he may ask for, what it costs, and
// where it goes. Having it made takes a while and happens outside the
// simulation, so the world holds what he asked for until it hears how that went.

import type { ActionRequest, EpochMs, HobbyItem, Workshop, WorldState } from "@kimi-mando/shared";
import type { StepResult } from "../actions/finish-action";
import { DIALS } from "../config/dials";
import { hobbiesOf, levelName, type HobbyTopic } from "./hobbies";
import { findTopic, MS_PER_DAY, sameTopic } from "./topics";

const RULES = DIALS.interests.hobbies.items;
const CLOSED: Workshop = { open: false, items: [] };
const itemsOf = ({ workshop }: WorldState): readonly HobbyItem[] => workshop?.items ?? [];
const withItems = (world: WorldState, items: readonly HobbyItem[]): WorldState => ({ ...world, workshop: { ...(world.workshop ?? CLOSED), items } });

/** What's in the flat now. */
export const itemsHere = (world: WorldState): readonly HobbyItem[] => itemsOf(world).filter(({ state }) => state === "here");

/** What he has asked for and doesn't have yet, or null. There's never more than one. */
export const waitingFor = (world: WorldState): HobbyItem | null => itemsOf(world).find(({ state }) => state === "asked") ?? null;

/** The one in the flat for this hobby, or null. */
export const itemFor = (world: WorldState, hobby: string): HobbyItem | null => itemsHere(world).find((item) => sameTopic(item.hobby, hobby)) ?? null;

/** Whether anybody can make things right now. The world stays the same object when nothing changes. */
export function setWorkshop(world: WorldState, open: boolean): WorldState {
  return (world.workshop?.open ?? false) === open ? world : { ...world, workshop: { ...(world.workshop ?? CLOSED), open } };
}

/** What one for this level costs. */
export const itemPrice = (level: number): number => RULES.prices[level - RULES.fromLevel] ?? 0;

/** The hobby he names; or, without a name, the only one he could ask something for. */
function meant(world: WorldState, name: string | undefined): HobbyTopic | undefined {
  const all = hobbiesOf(world);
  if (name !== undefined && name.trim() !== "") return all.find((topic) => sameTopic(topic.name, name));
  const ready = all.filter((topic) => whyNotFor(world, topic) === null);
  return ready.length === 1 ? ready[0] : undefined;
}

/** The place the new one gets: the old one's, or the first that's free; null if there's none. */
function placeFor(world: WorldState, hobby: string): number | null {
  const old = itemFor(world, hobby);
  if (old !== null) return old.place;
  const taken = itemsOf(world).filter(({ state }) => state === "here" || state === "asked").map(({ place }) => place);
  const free = Array.from({ length: RULES.places }, (_, place) => place).find((place) => !taken.includes(place));
  return free ?? null;
}

/** Why he can't ask for something for this hobby; null if he can. */
function whyNotFor(world: WorldState, { name, hobby: { level } }: HobbyTopic): string | null {
  if (level < RULES.fromLevel) return `He isn't good enough at ${name} for that: it takes a ${levelName(RULES.fromLevel)}.`;
  if ((itemFor(world, name)?.level ?? 0) >= level) return `He already has what goes with ${name} at his level.`;
  if (placeFor(world, name) === null) return `There's no room in the flat: ${RULES.places} things for his hobbies is the most.`;
  const price = itemPrice(level);
  const rent = DIALS.economy.rentPerWeek;
  return world.coins - price < rent ? `It costs ${price} coins, and that would leave him with less than the rent (${rent}).` : null;
}

/** Why he can't ask at all now, whatever it's for; null if he can. */
function whyNotNow(world: WorldState): string | null {
  if (!world.workshop?.open) return "There's nobody to make it right now.";
  const waiting = waitingFor(world);
  if (waiting !== null) return `He's still waiting for the last one: ${waiting.words}.`;
  const last = world.workshop.lastAskedAt;
  return last !== undefined && world.time - last < RULES.everyDays * MS_PER_DAY ? `He asked for something less than ${RULES.everyDays} days ago.` : null;
}

/** The hobbies he can ask something for now, with the price of each. */
export function canAskFor(world: WorldState): readonly { readonly hobby: string; readonly price: number }[] {
  if (whyNotNow(world) !== null) return [];
  return hobbiesOf(world).filter((topic) => whyNotFor(world, topic) === null).map(({ name, hobby }) => ({ hobby: name, price: itemPrice(hobby.level) }));
}

/** Why he can't ask for this; null if he can. */
export function whyNotAsk(world: WorldState, { topic: name, about = "" }: ActionRequest): string | null {
  const cant = whyNotNow(world);
  if (cant !== null) return cant;
  const topic = meant(world, name);
  if (topic === undefined) {
    if (name !== undefined && name.trim() !== "") {
      // Said in full: he'd only ask for the same thing again.
      const able = canAskFor(world).map(({ hobby }) => hobby);
      const only = findTopic(world, name)?.status === "interest" ? " yet, only an interest" : "";
      return `${name.trim()} isn't a hobby of his${only}.${able.length === 0 ? "" : ` He can only ask for something for: ${able.join(", ")}.`}`;
    }
    return 'Say which hobby it\'s for, as the "topic".';
  }
  const why = whyNotFor(world, topic);
  if (why !== null) return why;
  const words = about.trim().split(/\s+/);
  if (words[0] === "") return 'Say what it should be, as the "about".';
  return words.length > RULES.wordsMax || about.length > RULES.charsMax ? `Say what it should be in at most ${RULES.wordsMax} words and ${RULES.charsMax} characters.` : null;
}

/** He asks: the coins are paid and the place is kept. start-action.ts has checked that he can. */
export function askFor(world: WorldState, { topic: name, about = "" }: ActionRequest): WorldState {
  const topic = meant(world, name);
  const place = topic === undefined ? null : placeFor(world, topic.name);
  if (topic === undefined || place === null) throw new Error("askFor called for something he can't ask for");
  const { level } = topic.hobby;
  const price = itemPrice(level);
  const item: HobbyItem = { askedAt: world.time, hobby: topic.name, level, words: about.trim().replace(/\s+/g, " "), price, state: "asked", place };
  return { ...world, coins: world.coins - price, workshop: { open: true, lastAskedAt: world.time, items: [...itemsOf(world), item] } };
}

function find(world: WorldState, askedAt: EpochMs): HobbyItem {
  const item = itemsOf(world).find((one) => one.askedAt === askedAt && one.state === "asked");
  if (item === undefined) throw new Error("He isn't waiting for that");
  return item;
}

/** Whether what he's waiting for is for something that's no longer a hobby of his. */
export const noLongerNeeded = (world: WorldState, { hobby }: HobbyItem): boolean => !hobbiesOf(world).some(({ name }) => sameTopic(name, hobby));

/** It's made, and the author said yes: it takes its place. If the hobby is over by now, he has his coins back instead. */
export function itemArrived(world: WorldState, askedAt: EpochMs): StepResult {
  const item = find(world, askedAt);
  const { hobby, level, words } = item;
  const at = world.time;
  if (noLongerNeeded(world, item)) return itemNotMade(world, askedAt);
  const old = itemFor(world, hobby);
  const items = itemsOf(world).map((one): HobbyItem => {
    if (one === item) return { ...one, state: "here", hereAt: at };
    return one === old ? { ...one, state: "replaced" } : one;
  });
  return { world: withItems(world, items), events: [{ type: "itemArrived", at, hobby, level, words }] };
}

/** It couldn't be made, the author said no, or he no longer needs it: he has his coins back. */
export function itemNotMade(world: WorldState, askedAt: EpochMs): StepResult {
  const item = find(world, askedAt);
  const { hobby, words, price } = item;
  return {
    world: withItems({ ...world, coins: world.coins + price }, itemsOf(world).filter((one) => one !== item)),
    events: [{ type: "itemNotMade", at: world.time, hobby, words, price }],
  };
}

/** At every step: what belongs to a hobby that's over is packed away, and its place is free again. */
export function packAway(world: WorldState): WorldState {
  const hobbies = hobbiesOf(world);
  const over = ({ state, hobby }: HobbyItem): boolean => state === "here" && !hobbies.some(({ name }) => sameTopic(name, hobby));
  const items = itemsOf(world);
  return items.some(over) ? withItems(world, items.map((item) => (over(item) ? { ...item, state: "stored" } : item))) : world;
}
