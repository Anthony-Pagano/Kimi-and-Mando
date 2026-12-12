import { SHOT_POSES } from "@kimi-mando/shared";
import { describe, expect, test } from "vitest";
import { mandoNow } from "../characters/look-now";
import { VISUALS } from "../config/visuals";
import { filmVisuals } from "./film-looks";
import { filmLog, filmState } from "./film-state";
import { testJob } from "./test-job";

const visuals = filmVisuals(VISUALS);
const lookOf = (pose: (typeof SHOT_POSES)[number]) => {
  const state = filmState(testJob({ pose }), visuals);
  return mandoNow(state.mando, state.items, state.time, null, visuals);
};

describe("filming his poses", () => {
  test.each(SHOT_POSES)("%s puts him at a real spot, awake", (pose) => {
    const look = lookOf(pose);
    expect(look.target).toBe(VISUALS.film.poses[pose].spot);
    expect(look.asleep).toBe(false);
    expect(look.clip).not.toBeNull();
  });

  test("he isn't filmed holding the phone he'd be filming with, nor lit by the ring light on his desk", () => {
    expect(lookOf("vlog").phone).not.toBe("hand");
    expect(lookOf("deskTalk").room).toEqual([]);
  });

  test("the apartment's own looks are left as they were", () => {
    expect(VISUALS.characters.mando.looks.nap.asleep).toBe(true);
  });
});

describe("filmState", () => {
  test("is the apartment as it was when he filmed, without Kimi's things lying about", () => {
    const state = filmState(testJob({}, { mess: 72 }), visuals);
    expect(state.time).toBe(Date.parse("2026-12-16T15:00:00+11:00"));
    expect(state.apartment.mess).toBe(72);
    expect(state.help).toEqual({ note: null, plan: null, contentIdea: null, cameraSetUp: false, workStuffLaidOut: false });
    expect(state.kimi.activity).toBeNull();
  });

  test("gives him the face the shot asks for, and nobody says a thing", () => {
    const [entry] = filmLog(testJob({ face: "smug" }));
    expect(entry).toMatchObject({ kind: "mind", mind: { who: "mando", words: null, response: { mood: "smug", speech: "" } } });
  });
});
