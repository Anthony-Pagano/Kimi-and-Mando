import { KIMI_ACTIONS, MANDO_ACTIONS } from "@kimi-mando/shared";
import { describe, expect, it } from "vitest";
import { studioState } from "./studio-state";

const ask = (query: string) => studioState(new URLSearchParams(query));

describe("the studio's world", () => {
  it("puts him partway through the action asked for", () => {
    const state = ask("mando=cookMeal&at=0.25");
    const { action, startedAt, endsAt } = state.mando.activity!;
    expect(action).toBe("cookMeal");
    expect((state.time - startedAt) / (endsAt - startedAt)).toBeCloseTo(0.25);
  });

  it("puts him in the room the action's look uses, or the one asked for", () => {
    expect(ask("mando=cookMeal").mando.location).toBe("kitchen");
    expect(ask("mando=watchTv").mando.location).toBe("livingArea");
    expect(ask("mando=filmContent&room=livingArea").mando.location).toBe("livingArea");
  });

  it("puts Kimi partway through hers", () => {
    const state = ask("kimi=leaveNote&kimiAt=0.75");
    const { action, startedAt, endsAt } = state.kimi.activity!;
    expect(action).toBe("leaveNote");
    expect((state.time - startedAt) / (endsAt - startedAt)).toBeCloseTo(0.75);
    expect(state.mando.activity).toBeNull();
  });

  it("sets the room: mess, hidden things, Kimi's help and prepped meals", () => {
    const state = ask("mess=80&hidden=phone,controller&help=note,plan,contentIdea,cameraSetUp,workStuffLaidOut&prepped=2");
    expect(state.apartment.mess).toBe(80);
    expect(state.items).toEqual({ phone: "hidden", controller: "hidden" });
    expect(state.help.note).not.toBeNull();
    expect(state.help.plan!.madeAt).toBe(state.time);
    expect(state.help.contentIdea).not.toBeNull();
    expect(state.help.cameraSetUp).toBe(true);
    expect(state.help.workStuffLaidOut).toBe(true);
    expect(state.apartment.fridge.preppedMeals).toBe(2);
  });

  it("takes every action there is, and refuses one there isn't", () => {
    for (const action of MANDO_ACTIONS) expect(ask(`mando=${action}`).mando.activity!.action).toBe(action);
    for (const action of KIMI_ACTIONS) expect(ask(`kimi=${action}`).kimi.activity!.action).toBe(action);
    expect(() => ask("mando=juggle")).toThrow(/juggle/);
    expect(() => ask("kimi=juggle")).toThrow(/juggle/);
  });
});
