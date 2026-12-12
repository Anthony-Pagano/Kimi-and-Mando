import { describe, expect, it } from "vitest";
import { degrees, VISUALS } from "../config/visuals";
import { placeholderMando } from "./load-mando";
import { createMandoAnimator } from "./mando-animator";

const { blendSeconds } = VISUALS.characters.mando.clips;
const FRAME = 1 / 60;

function setUp(without: string[] = []) {
  const mando = placeholderMando(VISUALS);
  const clips = mando.clips.filter((clip) => !without.includes(clip.name));
  const animator = createMandoAnimator(mando.root, clips, VISUALS);
  const run = (seconds: number, each?: () => void): void => {
    for (let t = 0; t < seconds - 1e-9; t += FRAME) {
      animator.update(FRAME);
      each?.();
    }
  };
  const total = (): number => [...animator.weights().values()].reduce((sum, weight) => sum + weight, 0);
  return { mando, animator, run, total };
}

describe("Mando's animator", () => {
  it("starts his first clip straight away, with nothing to blend from", () => {
    const { mando, animator } = setUp();
    animator.play("sit");
    animator.update(0);
    expect(animator.weights().get("sit")).toBe(1);
    expect(mando.pieces.legs!.rotation.x).toBeCloseTo(degrees(-90));
  });

  it("blends into the next clip over the blend time, the weights always adding up to 1", () => {
    const { mando, animator, run, total } = setUp();
    animator.play("idle");
    run(1);
    animator.play("sit");
    run(blendSeconds / 2, () => expect(total()).toBeCloseTo(1));
    // Half way: half sitting.
    expect(animator.weights().get("sit")).toBeCloseTo(0.5, 1);
    expect(mando.pieces.legs!.rotation.x).toBeLessThan(degrees(-30));
    expect(mando.pieces.legs!.rotation.x).toBeGreaterThan(degrees(-60));
    run(blendSeconds / 2 + FRAME, () => expect(total()).toBeCloseTo(1));
    expect([...animator.weights().keys()]).toEqual(["sit"]);
    expect(mando.pieces.legs!.rotation.x).toBeCloseTo(degrees(-90));
  });

  it("keeps a new clip through a frame with no time in it", () => {
    // The director moves everything on by 0 seconds right after each update.
    const { animator, run } = setUp();
    animator.play("idle");
    run(1);
    animator.play("sit");
    animator.update(0);
    expect(animator.weights().has("sit")).toBe(true);
    run(blendSeconds + FRAME);
    expect([...animator.weights().keys()]).toEqual(["sit"]);
  });

  it("keeps the weights adding up to 1 when a third clip starts mid-blend", () => {
    const { animator, run, total } = setUp();
    animator.play("idle");
    run(1);
    animator.play("sit");
    run(blendSeconds / 3);
    animator.play("lieDown");
    run(blendSeconds * 2, () => expect(total()).toBeCloseTo(1));
    expect([...animator.weights().keys()]).toEqual(["lieDown"]);
  });

  it("goes back to his resting pose once a clip has faded out", () => {
    const { mando, animator, run } = setUp();
    animator.play("sit");
    run(1);
    animator.play("talk");
    run(blendSeconds + 0.1);
    // Talk doesn't turn his legs: they're back to resting.
    expect(mando.pieces.legs!.rotation.x).toBeCloseTo(0);
  });

  it("changes nothing when asked again for the clip already playing", () => {
    const { animator, run } = setUp();
    animator.play("idle");
    run(1);
    animator.play("sit");
    run(blendSeconds / 2);
    const before = new Map(animator.weights());
    animator.play("sit");
    animator.update(0);
    expect(animator.weights()).toEqual(before);
  });

  it("plays his walk as fast as he goes, never slower than his legs can swing, and leaves the other clips alone", () => {
    const { clips, walking } = { clips: VISUALS.characters.mando.clips, walking: VISUALS.characters.walking };
    const { mando, animator, run } = setUp();
    animator.play("walk");
    animator.update(0);
    const { duration } = mando.clips.find((clip) => clip.name === "walk")!;
    const leg = (): number => mando.pieces.legLeft!.rotation.x;
    const start = leg();
    // Half as fast as the clip was made: after its own length of time he's half way round, the other leg in front.
    animator.pace(walking.clipSpeed / 2);
    run(duration);
    expect(leg()).toBeCloseTo(-start, 1);
    run(duration);
    expect(leg()).toBeCloseTo(start, 1);
    animator.pace(0);
    run(duration / clips.slowestPace / 2);
    expect(leg()).toBeCloseTo(-start, 1);
  });

  it("blends quicker into a clip he steps in", () => {
    const { animator, run } = setUp();
    animator.play("idle");
    run(1);
    animator.play("turnStep");
    run(VISUALS.characters.mando.clips.stepBlendSeconds + FRAME);
    expect([...animator.weights().keys()]).toEqual(["turnStep"]);
  });

  it("plays idle for a clip the model hasn't got", () => {
    const { animator, run } = setUp(["eat"]);
    animator.play("eat");
    run(1);
    expect(animator.playing).toBe("eat");
    expect([...animator.weights().keys()]).toEqual(["idle"]);
  });
});
