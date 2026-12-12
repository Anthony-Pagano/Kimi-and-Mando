// A gag of Kimi's with steps, which change what she holds, what lies about,
// the ring light, and where his phone is. Once it's over, or broken off at
// any moment, everything is exactly as her action has it. With made-up gags,
// so this holds whichever ones the real table has.

import type { WorldState } from "@kimi-mando/shared";
import { describe, expect, it } from "vitest";
import { VISUALS, type KimiActionGag, type Visuals } from "../config/visuals";
import { mockStartState } from "../data/mock-script";
import { createApartment } from "../scene/apartment";
import { createDirector, type Director } from "./director";

const FRAME = 1 / 30;
const HOUR = 3_600_000;
/** The made-up day starts with his phone gone: here he has both his things. */
const morning: WorldState = { ...mockStartState(Date.parse(VISUALS.mock.firstMidnight)), items: { phone: "withMando", controller: "livingArea" } };
const apartment = createApartment(VISUALS);

function withGag(gag: Partial<KimiActionGag> & Pick<KimiActionGag, "during">): Visuals {
  return { ...VISUALS, gags: { ...VISUALS.gags, mandoHome: {}, kimiHome: { tried: { seconds: 3, gesture: "admire", ...gag } } } };
}
/** The page with her at the action the gag is for, `done` of the way through it, and him asleep in bed (or at something else). */
function opened(visuals: Visuals, { done = 0.1, his = "sleep" as "sleep" | "watchTv" } = {}): Director {
  const { time } = morning;
  const state: WorldState = {
    ...morning,
    mando: { ...morning.mando, location: his === "sleep" ? "bedroom" : "livingArea", activity: { action: his, startedAt: time - HOUR, endsAt: time + HOUR } },
    kimi: { ...morning.kimi, activity: { action: visuals.gags.kimiHome.tried!.during, startedAt: time - done * HOUR, endsAt: time + (1 - done) * HOUR, words: "" } },
  };
  const director = createDirector(apartment, visuals, { random: () => 0.5 });
  director.apply({ state, log: [], pace: 0 });
  return director;
}
function run(director: Director, seconds: number): void {
  for (let t = 0; t < seconds; t += FRAME) director.tick(FRAME);
}
/** Plays until the gag has been on for `into` seconds; false if it never comes. */
function until(director: Director, into: number): boolean {
  director.playGag("tried");
  for (let t = 0; t < 20; t += FRAME) {
    if (director.gag && director.gag.seconds >= into) return true;
    director.tick(FRAME);
  }
  return false;
}
const BOTH = ["controllerOnTable", "phoneOnNightstand"];
/** Which of the phone, the controller and her things can be seen, by name. */
function seen(director: Director): string[] {
  const names: string[] = [];
  const { holds, things } = VISUALS.characters.kimi;
  const watched = new Set([...Object.values(holds).map(({ name }) => name), ...Object.keys(things), "phoneOnNightstand", "controllerOnTable"]);
  director.group.traverseVisible((part) => void (watched.has(part.name) && names.push(part.name)));
  return names.sort();
}
describe("the steps of a gag of Kimi's", () => {
  it("change what she holds and what lies there, each from its own moment, and don't carry over", () => {
    const steps = [{ after: 0.5, holds: "cloth", shows: [] }, { after: 1, holds: null }, { after: 1.5 }] as const;
    const director = opened(withGag({ during: "leaveNote", steps }));
    expect(until(director, 0.2)).toBe(true);
    expect(seen(director)).toEqual([...BOTH, "notePaper", "pencil"].sort());
    until(director, 0.7);
    expect(seen(director)).toEqual([...BOTH, "cloth"].sort());
    until(director, 1.2);
    expect(seen(director)).toEqual([...BOTH, "notePaper"].sort());
    until(director, 1.7);
    expect(seen(director)).toEqual([...BOTH, "notePaper", "pencil"].sort());
  }, 60_000);

  it("turn the ring light off and on, and leave it as the action has it", () => {
    const light = apartment.lights["ringLight.ring"]!;
    const shining = (director: Director): boolean => {
      run(director, 0.4);
      return light.intensity > 0.01;
    };
    const director = opened(withGag({ during: "setUpCamera", part: 2, steps: [{ after: 0.2, ringLight: false }, { after: 1.5, ringLight: true }] }), { done: 0.8 });
    expect(shining(director)).toBe(true);
    until(director, 0.6);
    expect(shining(director)).toBe(false);
    until(director, 1.6);
    expect(shining(director)).toBe(true);
    while (director.gag) director.tick(FRAME);
    expect(shining(director)).toBe(true);
  }, 60_000);

  it("only borrow his phone or the controller: over or broken off at any moment, it lies exactly where the action has it", () => {
    for (const [during, takes, inHerPaws] of [["hidePhone", "phone", ["carriedPhone", "controllerOnTable"]], ["hideController", "controller", ["carriedController", "phoneOnNightstand"]]] as const) {
      const visuals = withGag({ during, part: 0, steps: [{ after: 0.5, takes, holds: takes }, { after: 2.5 }] });
      for (const moment of [0.2, 0.7, 1.5, 2.4, 2.7]) {
        const director = opened(visuals);
        expect(until(director, moment), during).toBe(true);
        const borrowed = moment > 0.5 && moment < 2.5;
        // Never in two places, nor in none.
        expect(seen(director), `${during} at ${moment}`).toEqual(borrowed ? inHerPaws : BOTH);
        // She says something: the gag breaks off there and then.
        director.hear("kimi", 1);
        director.tick(FRAME);
        director.tick(FRAME);
        expect(director.gag, during).toBeNull();
        expect(seen(director), `${during}, broken off at ${moment}`).toEqual(BOTH);
      }
    }
  }, 60_000);
});
