// What the engine does for the gags on the couch that the others don't need,
// played through the director on the real apartment with a made-up gag.

import { Vector3, type Object3D } from "three";
import { describe, expect, it } from "vitest";
import { VISUALS, type MandoGag, type PropHold } from "../config/visuals";
import { mockStartState } from "../data/mock-script";
import { createApartment } from "../scene/apartment";
import { besideHim } from "./beside-him";
import { createDirector, type Director } from "./director";

const FRAME = 1 / 20;
const HOUR = 3_600_000;
const morning = mockStartState(Date.parse(VISUALS.mock.firstMidnight));
const apartment = createApartment(VISUALS);

/** Him posting on the couch with her beside him, and this as his only gag, on from the first chance. */
function posting(gag: MandoGag): Director {
  const visuals = besideHim({ ...VISUALS, gags: { ...VISUALS.gags, mandoHome: { gag }, kimiHome: {} }, cloud: { ...VISUALS.cloud, scenes: {} } });
  const director = createDirector(apartment, visuals, { random: () => 0.5 });
  const { time } = morning;
  const times = { startedAt: time - HOUR / 60, endsAt: time + HOUR };
  director.apply({
    state: { ...morning, items: { phone: "withMando", controller: "livingArea" }, mando: { ...morning.mando, location: "livingArea", activity: { action: "postContent", ...times } }, kimi: { ...morning.kimi, activity: null } },
    log: [],
    pace: 1,
    until: time + HOUR,
  });
  // She gets to her place beside him first.
  for (let t = 0; t < 5; t += FRAME) director.tick(FRAME);
  director.playGag("gag");
  for (let t = 0; t < 60 && director.gag === null; t += FRAME) director.tick(FRAME);
  expect(director.gag?.name).toBe("gag");
  // It shows a frame after it's picked.
  director.tick(FRAME);
  return director;
}
const post = VISUALS.characters.mando.looks.postContent.phone as PropHold;
const cardOf = (director: Director): Object3D => {
  let phone: Object3D | undefined;
  director.mando.root.traverse((each) => void (each.name === "prop:phonePost" && each.visible && (phone = each)));
  return phone!.getObjectByName("card")!;
};

describe("his gags on the couch", () => {
  it("leave Kimi where she is when he falls over: she isn't dragged along by his head", () => {
    const director = posting({ during: "postContent", seconds: 3, clip: "cheer" });
    const { head, body } = director.mando.pieces;
    const before = head!.getWorldPosition(new Vector3());
    const kimi = director.kimi.root.position.clone();
    let furthest = 0;
    let fell = 0;
    for (let t = 0; t < 2; t += FRAME) {
      // Over on his side.
      body!.rotation.z = 1.4;
      director.tick(FRAME);
      fell = Math.max(fell, head!.getWorldPosition(new Vector3()).distanceTo(before));
      furthest = Math.max(furthest, director.kimi.root.position.distanceTo(kimi));
    }
    body!.rotation.z = 0;
    expect(fell).toBeGreaterThan(0.6);
    // She bobs and drifts a little, as ever.
    expect(furthest).toBeLessThan(0.25);
  }, 300_000);

  it("send off what's on his phone when the gag says so, and not in one that doesn't", () => {
    const gag: MandoGag = { during: "postContent", seconds: 3, clip: "cheer" };
    const after = (director: Director): boolean => {
      for (let t = 0; t < 1.2; t += FRAME) director.tick(FRAME);
      return cardOf(director).visible;
    };
    expect(after(posting(gag))).toBe(true);
    expect(after(posting({ ...gag, holds: [{ ...post, sends: { ...post.sends!, clip: "cheer", away: [0.2, 0.6], fills: [0.6, 0.9], back: [1.4, 1.5] } }] }))).toBe(false);
  }, 300_000);
});
