// What the neon sign says: the time and what he's doing, or where he is and
// when he's back. Nothing from anyone's head, and nothing that's hidden.

import { MANDO_ACTIONS, type MandoActionName, type WorldState } from "@kimi-mando/shared";
import { describe, expect, it } from "vitest";
import { VISUALS } from "../config/visuals";
import { mockStartState } from "../data/mock-script";
import { DOING_WORDS, signWords } from "./sign-words";

const START = mockStartState(Date.parse(VISUALS.mock.firstMidnight));
const at = (clock: string): number => Date.parse(`2026-12-09T${clock}:00+11:00`);
const OUT: readonly MandoActionName[] = ["workShift", "groceryRun", "beachTrip", "shoppingSpree", "arcadeTrip", "hobbyTrip"];

/** The world with him doing this (or nothing), until then. */
function doing(action: MandoActionName | null, endsAt = at("17:20"), change: Partial<WorldState> = {}): WorldState {
  const location = action && OUT.includes(action) ? "away" : "livingArea";
  return { ...START, ...change, mando: { ...START.mando, location, activity: action && { action, startedAt: at("13:20"), endsAt } } };
}
const says = (state: WorldState, clock = "21:04", inSight = state.mando.location !== "away") => signWords(state, at(clock), inSight, VISUALS);

describe("the neon sign's words", () => {
  it("are the shown time, then what he's doing, at home", () => {
    expect(says(doing("watchTv"))).toEqual({ top: "21:04", bottom: "watching TV", clock: true, quiet: false });
    expect(says(doing("watchTv"), "07:30").top).toBe("07:30");
  });

  it("are where he is and when he's back, while he's out", () => {
    expect(says(doing("workShift"))).toEqual({ top: "AT WORK", bottom: "back at 17:20", clock: false, quiet: false });
    expect(says(doing("groceryRun", at("09:05")))).toMatchObject({ top: "SHOPPING", bottom: "back at 09:05" });
    expect(OUT.slice(2).map((action) => says(doing(action)).top)).toEqual(["AT THE BEACH", "SHOPPING FOR FUN", "AT THE ARCADE", "OUT FOR HIS HOBBY"]);
  });

  it("say he's off there, not there already, until he's out of the door", () => {
    // For the world he's away the moment he sets off; on the screen he still has to walk to the door.
    expect(says(doing("workShift"), "13:20", true)).toEqual({ top: "13:20", bottom: "off to work", clock: true, quiet: false });
    expect(says(doing("groceryRun"), "13:20", true).bottom).toBe("off shopping");
    expect(OUT.slice(2).map((action) => says(doing(action), "13:20", true).bottom)).toEqual(["off to the beach", "off to the shops", "off to the arcade", "off for his hobby"]);
    const out = { ...doing(null), mando: { ...doing(null).mando, location: "away" as const } };
    expect(says(out, "13:20", true).bottom).toBe("going out");
  });

  it("say so when he's doing nothing, and make nothing up if he's out for no reason given", () => {
    expect(says(doing(null))).toMatchObject({ top: "21:04", bottom: "doing nothing" });
    const out = { ...doing(null), mando: { ...doing(null).mando, location: "away" as const } };
    expect(says(out)).toMatchObject({ top: "OUT", bottom: "" });
  });

  it("are there for every one of his actions: short, different from each other, and not the name in the code", () => {
    const words = MANDO_ACTIONS.filter((action) => !OUT.includes(action)).map((action) => DOING_WORDS[action]);
    expect(new Set(words).size).toBe(words.length);
    for (const each of words) {
      expect(each.length, each).toBeGreaterThan(3);
      expect(each.length, each).toBeLessThanOrEqual(16);
    }
  });

  it("say they're evicted too, whatever he's doing, until he has moved out", () => {
    const evicted = (state: WorldState): WorldState => ({ ...state, mando: { ...state.mando, movingOutPending: true } });
    expect(says(evicted(doing("sleep")))).toEqual({ top: "EVICTED 21:04", bottom: "asleep", clock: true, quiet: true });
    expect(says(evicted(doing(null))).bottom).toBe("doing nothing");
    expect(says(evicted(doing("workShift")))).toEqual({ top: "EVICTED", bottom: "at work till 17:20", clock: false, quiet: false });
    expect(says(evicted(doing("groceryRun")), "13:20", true)).toMatchObject({ top: "EVICTED 13:20", bottom: "off shopping" });
    // Moving out itself is the last of it: by then nothing is pending any more.
    expect(says(doing("movingOut"))).toMatchObject({ top: "EVICTED 21:04", bottom: "moving out" });
  });

  it("are quiet while he's asleep", () => {
    for (const action of ["sleep", "nap"] as const) expect(says(doing(action)).quiet, action).toBe(true);
  });

  it("never tell that something is hidden, what they think, or what kind of week it is", () => {
    const plain = says(doing("searchForItem"));
    const secret = doing("searchForItem", at("17:20"), {
      items: { phone: "hidden", controller: "hidden" },
      luck: { week: "drought", positiveThisWeek: 0, scheduled: [] },
      fortune: 0.01,
      help: { ...START.help, note: "He'll never find it." },
    });
    expect(says(secret)).toEqual(plain);
    expect(plain.bottom).not.toMatch(/hid|lost|missing|phone|controller/i);
  });
});
