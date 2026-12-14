import { KIMI_ACTIONS, MANDO_ACTIONS } from "@kimi-mando/shared";
import { describe, expect, it } from "vitest";
import { createDirector } from "../characters/director";
import { foundIn, popsFor } from "../characters/event-pops";
import { EVENT_POP_NAMES, VISUALS, type Visuals } from "../config/visuals";
import { createApartment } from "../scene/apartment";
import { hourOf } from "../scene/daylight";
import { studioLog, studioPop, studioState, withGagsAction } from "./studio-state";

const ask = (query: string) => studioState(new URLSearchParams(query));

describe("the studio's world", () => {
  it("puts him partway through the action asked for", () => {
    const state = ask("mando=cookMeal&at=0.25");
    const { action, startedAt, endsAt } = state.mando.activity!;
    expect(action).toBe("cookMeal");
    expect((state.time - startedAt) / (endsAt - startedAt)).toBeCloseTo(0.25);
  });

  it("is at noon, or the time asked for, with his action still partway through", () => {
    const hour = (query: string): number => hourOf(ask(query).time, "Australia/Sydney");
    expect(hour("mando=cookMeal")).toBe(12);
    expect(hour("time=22:30")).toBe(22.5);
    const { time, mando } = ask("mando=cookMeal&at=0.25&time=06:30");
    expect((time - mando.activity!.startedAt) / (mando.activity!.endsAt - mando.activity!.startedAt)).toBeCloseTo(0.25);
  });

  it("puts him in the room the action's look uses, or the one asked for", () => {
    expect(ask("mando=cookMeal").mando.location).toBe("kitchen");
    expect(ask("mando=watchTv").mando.location).toBe("livingArea");
    expect(ask("mando=filmContent&room=livingArea").mando.location).toBe("livingArea");
    // A gag needs him out at work, unless told otherwise.
    expect(studioState(withGagsAction(new URLSearchParams("gag=proudLoop"))).mando).toMatchObject({ location: "away", activity: { action: "workShift" } });
    expect(studioState(withGagsAction(new URLSearchParams("gag=slowRide"))).mando).toMatchObject({ location: "away", activity: { action: "groceryRun" } });
    expect(studioState(withGagsAction(new URLSearchParams("gag=hatTower"))).mando).toMatchObject({ location: "away", activity: { action: "shoppingSpree" } });
    expect(studioState(withGagsAction(new URLSearchParams("gag=hisSpot&mando=groceryRun"))).mando.activity?.action).toBe("groceryRun");
  });

  it("has him out at work for her own fun, unless told otherwise", () => {
    for (const action of ["playHisGame", "danceAround", "napOnHisBed"]) {
      expect(ask(`kimi=${action}`)).toMatchObject({ mando: { location: "away", activity: { action: "workShift" } }, kimi: { activity: { action } } });
      expect(ask(`kimi=${action}&mando=groceryRun`).mando.activity?.action).toBe("groceryRun");
      expect(ask(`kimi=${action}&room=livingArea`).mando).toMatchObject({ location: "livingArea", activity: null });
    }
    expect(ask("kimi=tidyApartment").mando.location).toBe("livingArea");
  });

  it("finds the room and the moment for a gag at home, his or hers", () => {
    const gag = { seconds: 2, clip: "cheer" } as const;
    const visuals: Visuals = {
      ...VISUALS,
      gags: {
        ...VISUALS.gags,
        mandoHome: {
          eats: { ...gag, during: "orderTakeout", within: "eat" },
          films: { ...gag, during: "filmContent", clip: "found" },
          talks: { ...gag, during: "talkToKimi" },
          stares: { ...gag, during: "eatFromFridge", spots: ["fridge"], clip: "found" },
          never: { ...gag, during: "shower" },
        },
        kimiHome: { admires: { during: "setUpCamera", part: 2, seconds: 2, gesture: "admire" } },
      },
    };
    const found = (query: string) => Object.fromEntries(withGagsAction(new URLSearchParams(query), visuals));
    expect(found("gag=eats")).toMatchObject({ mando: "orderTakeout", room: "livingArea", at: "0.75" });
    expect(found("gag=eats&room=kitchen&at=0.9")).toMatchObject({ room: "kitchen", at: "0.9" });
    expect(found("gag=films")).toMatchObject({ room: "livingArea" });
    expect(found("gag=talks")).toMatchObject({ seated: "", room: "livingArea" });
    expect(found("gag=stares")).toMatchObject({ before: "livingArea", at: "0" });
    expect(() => found("gag=never")).toThrow(/never/);
    expect(found("gag=admires")).toEqual({ gag: "admires", kimi: "setUpCamera", kimiAt: "0.875" });
    expect(found("mando=cookMeal")).toEqual({ mando: "cookMeal" });
  });

  it("finds one for every gag there is, each with a name of its own", () => {
    const { kimi, mandoHome, kimiHome } = VISUALS.gags;
    const names = [kimi, mandoHome, kimiHome, ...Object.values(VISUALS.cloud.scenes).map(({ gags }) => gags)].flatMap((table) => Object.keys(table));
    expect(new Set(names).size).toBe(names.length);
    for (const name of names) expect(() => withGagsAction(new URLSearchParams({ gag: name })), name).not.toThrow();
  });

  it("has her gags with his phone come while he sleeps, as that's when it lies there for her to take", () => {
    for (const name of ["phoneLightsUp", "tucksPhoneIn", "surfsPhone"]) {
      const director = createDirector(createApartment(VISUALS), VISUALS, { random: () => 0.5 });
      director.apply({ state: studioState(withGagsAction(new URLSearchParams({ gag: name }))), log: [], pace: 0 });
      director.playGag(name);
      for (let t = 0; t < 15 && !director.gag; t += 1 / 30) director.tick(1 / 30);
      expect(director.gag?.name, name).toBe(name);
    }
    expect(withGagsAction(new URLSearchParams("gag=surfsPhone&mando=watchTv")).get("mando")).toBe("watchTv");
  }, 300_000);

  it("has them think and say what's asked, aloud, and nothing otherwise", () => {
    const words = (query: string) => studioLog(new URLSearchParams(query));
    expect(words("mando=cookMeal")).toEqual([]);
    const [his, hers] = words("think=Hmm&say=Dude.&kimiSay=Rent!");
    expect(his).toMatchObject({ kind: "mind", mind: { who: "mando", words: "aloud", response: { thought: "Hmm", speech: "Dude." } } });
    expect(hers).toMatchObject({ kind: "mind", mind: { who: "kimi", words: "aloud", response: { speech: "Rent!" } } });
    expect(words("think=Hmm")[0]).toMatchObject({ mind: { words: null, response: { thought: "Hmm", speech: "" } } });
  });

  it("has the news that makes his phone burst, if asked", () => {
    const pops = (query: string) => popsFor(studioPop(new URLSearchParams(query)));
    for (const name of EVENT_POP_NAMES) expect(pops(`pop=${name}`)).toEqual([name]);
    expect(pops("mando=postContent")).toEqual([]);
    expect(() => pops("pop=corn")).toThrow(/corn/);
    expect(foundIn(studioPop(new URLSearchParams("found=controller&caught")))).toEqual({ item: "controller", caughtKimi: true });
    expect(foundIn(studioPop(new URLSearchParams("found=phone")))).toEqual({ item: "phone", caughtKimi: false });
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
    for (const action of ["workShift", "groceryRun", "beachTrip", "shoppingSpree", "arcadeTrip", "hobbyTrip"]) expect(ask(`mando=${action}`).mando.location, action).toBe("away");
    for (const action of KIMI_ACTIONS) expect(ask(`kimi=${action}`).kimi.activity!.action).toBe(action);
    expect(() => ask("mando=juggle")).toThrow(/juggle/);
    expect(() => ask("kimi=juggle")).toThrow(/juggle/);
  });
});
