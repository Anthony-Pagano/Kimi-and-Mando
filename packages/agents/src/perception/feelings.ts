// Turning numbers into feelings: the agents see "hungry", not "34".
// See docs/design/brain-loop.md ("Decision model") and needs-and-actions.md.
// Every threshold comes from the dials; they're strict ("below 40" means < 40).
//
// The words are here, in one place, so they're easy to find. The author may
// move them into prompts/ later; until then they're plain and factual.

import type { Needs, WorldState } from "@kimi-mando/shared";
import { DIALS } from "@kimi-mando/sim";
import type { NeedsDisplay } from "../config/settings";

const WORDS = {
  hunger: { starving: "starving", hungry: "hungry", fine: "not hungry" },
  cleanliness: { dirty: "grubby, wants a shower", fine: "clean enough" },
  energy: { exhausted: "exhausted", tired: "tired", fine: "fine" },
  boredom: {
    unbearable: "unbearably bored",
    resistsWork: "too bored to face work",
    restless: "restless",
    content: "content",
  },
  mess: { filthy: "filthy", messy: "messy", tidy: "tidy" },
  confidence: {
    certain: "sure it'll all work out",
    confident: "confident",
    relaxed: "relaxed about money",
    worried: "worried about money",
    panicking: "panicking about money",
  },
} as const;

function hungerWord(value: number): string {
  const { starvingBelow, hungryBelow } = DIALS.needs.hunger;
  if (value < starvingBelow) return WORDS.hunger.starving;
  if (value < hungryBelow) return WORDS.hunger.hungry;
  return WORDS.hunger.fine;
}

function cleanlinessWord(value: number): string {
  return value < DIALS.needs.cleanliness.wantsShowerBelow ? WORDS.cleanliness.dirty : WORDS.cleanliness.fine;
}

function energyWord(value: number): string {
  const { exhaustedBelow, tiredBelow } = DIALS.needs.energy;
  if (value < exhaustedBelow) return WORDS.energy.exhausted;
  if (value < tiredBelow) return WORDS.energy.tired;
  return WORDS.energy.fine;
}

function boredomWord(value: number): string {
  const { unbearableAbove, resistsWorkAbove, restlessAbove } = DIALS.needs.boredom;
  if (value > unbearableAbove) return WORDS.boredom.unbearable;
  if (value > resistsWorkAbove) return WORDS.boredom.resistsWork;
  if (value > restlessAbove) return WORDS.boredom.restless;
  return WORDS.boredom.content;
}

/** One line per need, like "Hunger: hungry", "Hunger: 34/100" or "Hunger: hungry (34/100)". */
export function describeNeeds(needs: Needs, display: NeedsDisplay): readonly string[] {
  const rows: readonly [string, number, string][] = [
    ["Hunger", needs.hunger, hungerWord(needs.hunger)],
    ["Cleanliness", needs.cleanliness, cleanlinessWord(needs.cleanliness)],
    ["Energy", needs.energy, energyWord(needs.energy)],
    ["Boredom", needs.boredom, boredomWord(needs.boredom)],
  ];
  return rows.map(([name, value, word]) => {
    const number = `${Math.round(value)}/100`;
    if (display === "numbers") return `${name}: ${number}`;
    if (display === "both") return `${name}: ${word} (${number})`;
    return `${name}: ${word}`;
  });
}

/** Groggy for the first hour after waking from sleep (needs-and-actions.md, "Morning grogginess"). */
export function isGroggy(world: WorldState): boolean {
  const { wokeAt } = world.mando;
  if (wokeAt === null) return false;
  return world.time - wokeAt <= DIALS.needs.grogginessMinutesAfterWaking * 60 * 1000;
}

/**
 * How sure Mando feels that it'll work out (economy-and-luck.md, "Belief").
 * Confidence = belief - (persuadability - 1) x weight, where
 * persuadability = base - fortune. Low fortune makes him easier to worry.
 */
export function describeConfidence(belief: number, fortune: number): string {
  const { min, max, persuadabilityWeight, confidence: bands } = DIALS.belief;
  const persuadability = DIALS.persuadability.base - fortune;
  const raw = belief - (persuadability - 1) * persuadabilityWeight;
  const confidence = Math.min(max, Math.max(min, raw));
  if (confidence > bands.certainAbove) return WORDS.confidence.certain;
  if (confidence > bands.confidentAbove) return WORDS.confidence.confident;
  if (confidence > bands.relaxedAbove) return WORDS.confidence.relaxed;
  if (confidence > bands.worriedAbove) return WORDS.confidence.worried;
  return WORDS.confidence.panicking;
}

/** The apartment's mess as a word. */
export function describeMess(mess: number): string {
  const { filthyAbove, messyAbove } = DIALS.apartment.mess;
  if (mess > filthyAbove) return WORDS.mess.filthy;
  if (mess > messyAbove) return WORDS.mess.messy;
  return WORDS.mess.tidy;
}
