import type { MandoActionName } from "@kimi-mando/shared";
import { Box3, Quaternion, Vector3, type Object3D } from "three";
import { describe, expect, it } from "vitest";
import { CLIP_NAMES, degrees, VISUALS, type ClipName, type Pose } from "../config/visuals";
import { placeholderMando, type MandoModel } from "./load-mando";
import { createMandoAnimator } from "./mando-animator";
import { buildStandInClips, clipFor, liftFor } from "./mando-clips";

const clips = VISUALS.characters.mando.clips;

/** What he plays settled into a pose, for an action's look (null: no action). */
const played = (action: MandoActionName | null, pose: Pose): ClipName =>
  clipFor(action ? (VISUALS.characters.mando.looks[action].clip ?? null) : null, pose, false, "walk", VISUALS);

describe("the clip table", () => {
  it("gives each pose a basic clip made for that pose", () => {
    for (const pose of ["stand", "sit", "lie"] as const) {
      expect(clips.poses[clips.basic[pose]]).toBe(pose);
    }
  });

  it.each<[string | null, Pose, ClipName]>([
    ["watchTv", "sit", "watch"],
    ["scrollPhone", "sit", "sitPhone"],
    ["gamingMarathon", "sit", "sitGaming"],
    ["lateNightGrind", "sit", "type"],
    ["sleep", "lie", "lieDown"],
    ["nap", "lie", "lieDown"],
    ["eatFromFridge", "sit", "eat"],
    ["talkToKimi", "stand", "talk"],
    ["cookMeal", "stand", "stir"],
    [null, "stand", "idle"],
    [null, "sit", "sit"],
    [null, "lie", "lieDown"],
  ])("plays %s %s as %s", (action, pose, clip) => {
    expect(played(action as MandoActionName | null, pose)).toBe(clip);
  });

  it("falls back to the pose's basic clip when the action's clip is made for another pose", () => {
    // A standing clip on the couch: he stays seated.
    expect(played("talkToKimi", "sit")).toBe("sit");
    // Scrolling while standing somewhere: no sitting in mid-air.
    expect(played("scrollPhone", "stand")).toBe("idle");
    // Watching TV lying on the couch.
    expect(played("watchTv", "lie")).toBe("lieDown");
  });

  it("walks whatever he's doing", () => {
    expect(clipFor("lieDown", "stand", true, "walk", VISUALS)).toBe("walk");
    expect(clipFor(null, "stand", true, "walk", VISUALS)).toBe("walk");
  });

  it("walks with the action's own walking clip when it has one", () => {
    expect(clipFor("idle", "stand", true, "talk", VISUALS)).toBe("talk");
  });

  it("plays the pose's basic clip when the look names none", () => {
    expect(clipFor(null, "sit", false, "walk", VISUALS)).toBe("sit");
  });
});

describe("the stand-in clips", () => {
  const built = buildStandInClips(VISUALS);
  const mando = placeholderMando(VISUALS);

  it("exist for every clip name", () => {
    expect(built.map((clip) => clip.name)).toEqual([...CLIP_NAMES]);
  });

  it("only turn pieces the placeholder has, and loop without a jump", () => {
    for (const clip of built) {
      for (const track of clip.tracks) {
        const piece = track.name.split(".")[0]!;
        expect(mando.root.getObjectByName(piece), `${clip.name}: ${piece}`).toBeDefined();
        expect(track.name.endsWith(".quaternion"), track.name).toBe(true);
        expect(track.times[0], track.name).toBe(0);
        expect(track.times.at(-1), track.name).toBeCloseTo(clip.duration);
        const first = Array.from(track.values.slice(0, 4));
        const last = Array.from(track.values.slice(-4));
        first.forEach((value, index) => expect(last[index], `${clip.name}: ${track.name}`).toBeCloseTo(value));
      }
    }
  });

  it("start each arm from its resting splay in the standing clips, so idle and talk don't twist him", () => {
    for (const name of ["idle", "talk"] as const) {
      const track = built.find((clip) => clip.name === name)!.tracks.find((t) => t.name === "armLeft.quaternion")!;
      const rest = mando.pieces.armLeft!.quaternion;
      const first = new Quaternion().fromArray(Array.from(track.values.slice(0, 4)));
      // Same turn: the dot product of two matching rotations is ±1.
      expect(Math.abs(rest.dot(first)), name).toBeCloseTo(1, 3);
    }
  });
});

describe("Mando in each stand-in clip", () => {
  /** A fresh placeholder held in a clip, raised for its pose on a seat `seat` high. */
  function holding(name: ClipName, seat = 0, seconds = 0): MandoModel {
    const mando = placeholderMando(VISUALS);
    const animator = createMandoAnimator(mando.root, mando.clips, VISUALS);
    animator.play(name);
    animator.update(seconds);
    mando.pieces.body!.position.y = liftFor(clips.poses[name], seat, VISUALS);
    mando.root.updateMatrixWorld(true);
    return mando;
  }
  const boundsOf = (object: Object3D): Box3 => new Box3().setFromObject(object);
  const at = (object: Object3D): Vector3 => object.getWorldPosition(new Vector3());

  it("stands on the floor, full height, when idle", () => {
    const box = boundsOf(holding("idle").root);
    expect(box.min.y).toBeCloseTo(0, 2);
    expect(box.max.y).toBeGreaterThan(1.45);
  });

  it("sits with the seat of his shorts on the seat and his legs forward", () => {
    const sitting = holding("sit", 0.5);
    // The lowest point is now his legs and slides, just under the seat height.
    expect(boundsOf(sitting.root).min.y).toBeGreaterThan(0.5 - 0.15);
    expect(boundsOf(sitting.pieces.legs!).max.z).toBeGreaterThan(0.35);
  });

  it("lies on his back on the surface, head the opposite way to his facing (he tips backwards)", () => {
    const lying = holding("lieDown", 0.5);
    const box = boundsOf(lying.root);
    expect(box.min.y).toBeGreaterThan(0.5 - 0.05);
    expect(box.max.y - box.min.y).toBeLessThan(0.7);
    expect(boundsOf(lying.pieces.head!).min.z).toBeLessThan(-1.2);
  });

  it("swings his legs in turn when he walks", () => {
    const stride = clips.standIns.walk.seconds;
    // Furthest apart at the start of the stride and half way through.
    const stepOne = holding("walk", 0, 0);
    const stepTwo = holding("walk", 0, stride / 2);
    const left = (mando: MandoModel): number => mando.pieces.legLeft!.rotation.x;
    const right = (mando: MandoModel): number => mando.pieces.legRight!.rotation.x;
    // Opposite ways at each moment, and each the other way half a stride later.
    expect(Math.sign(left(stepOne))).toBe(-Math.sign(right(stepOne)));
    expect(Math.sign(left(stepOne))).toBe(-Math.sign(left(stepTwo)));
    expect(Math.abs(left(stepOne))).toBeGreaterThan(degrees(10));
  });

  it("holds his right claws up in front of him, for his phone, when sitting with it", () => {
    const resting = holding("sit", 0.5);
    const phoning = holding("sitPhone", 0.5);
    const phone = at(phoning.pieces.gripRight!);
    expect(phone.y).toBeGreaterThan(at(resting.pieces.gripRight!).y + 0.2);
    expect(phone.z).toBeGreaterThan(0.15);
  });

  it("brings a claw up to his mouth when eating", () => {
    const stride = clips.standIns.eat.seconds;
    const reach = (seconds: number): number => boundsOf(holding("eat", 0.5, seconds).pieces.armRight!).max.y;
    // His arm swings up to his mouth half way through, well above where it starts.
    expect(reach(stride * 0.5)).toBeGreaterThan(reach(0) + 0.2);
  });
});
