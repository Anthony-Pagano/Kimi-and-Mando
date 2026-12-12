// Soft particles: Kimi's smoke and flame, and the steam, bubbles, water and
// "Z"s of what Mando does, all from one emitter.

import { Color, Group, Object3D, PerspectiveCamera, Quaternion, Scene, Vector3, type Mesh, type MeshStandardMaterial, type WebGLRenderer } from "three";
import { describe, expect, it } from "vitest";
import { EFFECT_NAMES, VISUALS, type EffectName } from "../config/visuals";
import { createParticles } from "./particles";

const { kimiSmoke: smoke, kimiFlame: flame } = VISUALS.effects;
const FRAME = 1 / 60;

function setUp() {
  // Every effect comes from its own thing, in a row along x (Kimi's head is `things.kimi`).
  const room = new Group();
  const things = { kimi: new Object3D(), mando: new Object3D(), furniture: new Object3D() };
  things.kimi.position.set(1, 1.25, 2);
  things.mando.position.set(4, 1, 0);
  things.furniture.position.set(8, 1, 0);
  room.add(things.kimi, things.mando, things.furniture);
  room.updateMatrixWorld(true);
  // A repeatable stand-in for Math.random.
  let seed = 3;
  const random = (): number => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  const particles = createParticles((from) => things[from.of], VISUALS, random);
  const run = (seconds: number, each?: () => void): void => {
    for (let t = 0; t < seconds - 1e-9; t += FRAME) {
      particles.update(FRAME);
      each?.();
    }
  };
  const out = (name: EffectName): Mesh<never, MeshStandardMaterial>[] =>
    particles.group.getObjectByName(name)!.children.filter((child) => child.visible) as Mesh<never, MeshStandardMaterial>[];
  /** Where an effect's particles come out, in the room. */
  const source = (name: EffectName): Vector3 => {
    const { from } = VISUALS.effects[name];
    return things[from.of].localToWorld(new Vector3(...from.at)).add(new Vector3(0, from.above ?? 0, 0));
  };
  return { things, particles, run, out, source };
}

describe("Kimi's mood particles", () => {
  it("let nothing out while nothing is on", () => {
    const { particles, run } = setUp();
    run(3);
    for (const name of EFFECT_NAMES) expect(particles.live(name), name).toBe(0);
  });

  it("puff lilac-grey smoke from her snout, rising and fading", () => {
    const { particles, run, out, source } = setUp();
    particles.show(["kimiSmoke"]);
    run(smoke.every + FRAME);
    const [puff] = out("kimiSmoke");
    expect(puff).toBeDefined();
    expect(puff!.position.distanceTo(source("kimiSmoke"))).toBeLessThan(0.05);
    expect(`#${puff!.material.color.getHexString().toUpperCase()}`).toBe(smoke.colors[0]);
    const start = { y: puff!.position.y, opacity: puff!.material.opacity, size: puff!.scale.x };
    run(smoke.life / 2);
    expect(puff!.position.y).toBeGreaterThan(start.y + 0.1);
    expect(puff!.material.opacity).toBeLessThan(start.opacity);
    expect(puff!.scale.x).toBeGreaterThan(start.size); // smoke swells
    // About one puff per `every` seconds, each lasting `life`.
    run(5);
    expect(particles.live("kimiSmoke")).toBeGreaterThan(smoke.life / smoke.every - 2);
    expect(particles.live("kimiSmoke")).toBeLessThan(smoke.life / smoke.every + 2);
  });

  it("flicker a tiny orange and yellow flame: short-lived, glowing, shrinking", () => {
    const { particles, run, out } = setUp();
    particles.show(["kimiFlame"]);
    const colors = new Set<string>();
    run(1, () => {
      for (const each of out("kimiFlame")) colors.add(`#${each.material.color.getHexString().toUpperCase()}`);
    });
    expect([...colors].sort()).toEqual(["#FF8A3D", "#FFD45C"]);
    // The youngest, so it's still out half a life later.
    const each = out("kimiFlame").sort((a, b) => b.scale.x - a.scale.x)[0]!;
    expect(each.material.emissive.equals(new Color(0, 0, 0))).toBe(false);
    const size = each.scale.x;
    run(flame.life / 2);
    expect(each.visible).toBe(true);
    expect(each.scale.x).toBeLessThan(size);
    expect(particles.live("kimiFlame")).toBeLessThanOrEqual(Math.ceil(flame.life / flame.every) + 1);
  });

  it("make steam of soft puffs: clear at the edge, facing the camera", () => {
    const { particles, run, out } = setUp();
    for (const name of ["cookSteam", "showerSteam", "noodleSteam"] as const) {
      particles.show([name]);
      run(VISUALS.effects[name].every + FRAME);
      const puff = out(name)[0]!;
      const { data, width, height } = puff.material.map!.image as { data: Uint8Array; width: number; height: number };
      const solid = (column: number, row: number): number => data[(row * width + column) * 4 + 3]! / 255;
      expect(solid(width / 2, height / 2), name).toBeGreaterThan(0.9);
      for (const [column, row] of [[0, height / 2], [width - 1, height / 2], [width / 2, 0], [0, 0]] as const) expect(solid(column, row), name).toBeLessThan(0.02);
      expect(solid(width / 4, height / 2), name).toBeGreaterThan(0.1);
      expect(solid(width / 4, height / 2), name).toBeLessThan(0.9);
      const camera = new PerspectiveCamera();
      camera.position.set(3, 4, 5);
      camera.lookAt(0, 0, 0);
      camera.updateMatrixWorld();
      puff.onBeforeRender(null as never, null as never, camera, null as never, null as never, null as never);
      expect(puff.quaternion.angleTo(camera.quaternion), name).toBeLessThan(1e-6);
    }
  });

  it("let the particles already out finish when it stops", () => {
    const { particles, run } = setUp();
    particles.show(["kimiSmoke"]);
    run(2);
    expect(particles.live("kimiSmoke")).toBeGreaterThan(0);
    particles.show([]);
    run(FRAME * 2);
    expect(particles.live("kimiSmoke")).toBeGreaterThan(0);
    run(smoke.life + 0.1);
    expect(particles.live("kimiSmoke")).toBe(0);
  });

  it('fade away soon after it stops, where it says so: no "Z" hangs over the bed once he\'s up', () => {
    const { particles, run, out } = setUp();
    const { clearsIn } = VISUALS.effects.sleepZs;
    particles.show(["sleepZs"]);
    run(3);
    const before = out("sleepZs").map((each) => each.material.opacity);
    expect(before.length).toBeGreaterThan(1);
    particles.show([]);
    run(clearsIn! / 2);
    expect(Math.max(...out("sleepZs").map((each) => each.material.opacity))).toBeLessThan(Math.max(...before) * 0.6);
    run(clearsIn! / 2 + FRAME);
    expect(particles.live("sleepZs")).toBe(0);
    // And asleep again, they're as solid as ever.
    particles.show(["sleepZs"]);
    run(1.2);
    expect(Math.max(...out("sleepZs").map((each) => each.material.opacity))).toBeGreaterThan(0.9);
  });

  it("leave a trail: particles stay where they came out as she flies on", () => {
    const { things, particles, run, out } = setUp();
    particles.show(["kimiSmoke"]);
    run(smoke.every + FRAME);
    const puff = out("kimiSmoke")[0]!;
    const x = puff.position.x;
    things.kimi.position.x += 1;
    things.kimi.updateMatrixWorld(true);
    run(0.2);
    expect(Math.abs(puff.position.x - x)).toBeLessThan(smoke.drift);
  });

  it("stay in the room's frame whatever their group is added to", () => {
    const { particles, run, out, source } = setUp();
    const holder = new Group();
    holder.position.set(5, 0, -3);
    holder.add(particles.group);
    particles.show(["kimiSmoke"]);
    run(smoke.every + FRAME);
    holder.updateMatrixWorld(true);
    expect(out("kimiSmoke")[0]!.getWorldPosition(new Vector3()).distanceTo(source("kimiSmoke"))).toBeLessThan(0.05);
  });
});

describe("every effect", () => {
  it("has a shape, colours and a set of particles that's not huge", () => {
    const { particles } = setUp();
    for (const name of EFFECT_NAMES) {
      const spec = VISUALS.effects[name];
      expect(VISUALS.particleShapes[spec.shape], name).toBeDefined();
      expect(spec.colors.length, name).toBeGreaterThan(0);
      expect(particles.group.getObjectByName(name)!.children.length, name).toBeLessThanOrEqual(80);
    }
  });

  it("never makes more than its own set, even in a very long frame", () => {
    const { particles, run } = setUp();
    particles.show(EFFECT_NAMES);
    const made = (): number[] => EFFECT_NAMES.map((name) => particles.group.getObjectByName(name)!.children.length);
    const before = made();
    particles.update(60);
    run(1);
    expect(made()).toEqual(before);
  });

  it("runs beside the others, each from its own place", () => {
    const { particles, run, out, source } = setUp();
    particles.show(["cookSteam", "kimiFlame"]);
    run(Math.max(VISUALS.effects.cookSteam.every, flame.every) + FRAME);
    for (const name of ["cookSteam", "kimiFlame"] as const) {
      const { spread } = VISUALS.effects[name];
      expect(out(name).length, name).toBeGreaterThan(0);
      for (const each of out(name)) expect(each.position.distanceTo(source(name)), name).toBeLessThan(0.4 + Math.hypot(...spread));
    }
  });

  it("keeps its turn when it's shown again every frame", () => {
    const { particles, run } = setUp();
    run(2, () => particles.show(["cookSteam"]));
    expect(particles.live("cookSteam")).toBeGreaterThan(2);
  });
});

describe("the lines by her snout as she talks", () => {
  it("point the way her head is turned as they come out", () => {
    const { things, particles, run, out } = setUp();
    things.kimi.rotation.y = 1;
    particles.show(["speech"]);
    run(VISUALS.effects.speech.every + 2 * FRAME);
    const [lines] = out("speech");
    const ahead = new Vector3(0, 0, 1);
    expect(ahead.clone().applyQuaternion(lines!.quaternion).angleTo(ahead.clone().applyQuaternion(things.kimi.quaternion))).toBeLessThan(0.001);
  });
});

describe("the lines by her snout as she talks, to the audience", () => {
  it("are three, big enough to see, and there for most of each phrase", () => {
    const { every, life, size, shape } = VISUALS.effects.speech;
    expect(VISUALS.particleShapes[shape].parts).toHaveLength(3);
    expect(size[0]).toBeGreaterThanOrEqual(0.1);
    expect(life).toBeGreaterThan(every / 2);
    // Gone before the next.
    expect(life).toBeLessThan(every);
  });
});

describe("flat shapes", () => {
  it('turn to face the camera, so a "Z" is never seen from the side or backwards', () => {
    const { particles, run, out } = setUp();
    particles.show(["sleepZs"]);
    run(VISUALS.effects.sleepZs.every + FRAME);
    const zed = out("sleepZs")[0]!;
    const camera = new PerspectiveCamera();
    camera.position.set(-7, 3, -5);
    camera.lookAt(zed.position);
    camera.updateMatrixWorld(true);
    // What the renderer does just before it draws each thing.
    zed.onBeforeRender(null as unknown as WebGLRenderer, new Scene(), camera, null as never, null as never, null as never);
    const front = new Vector3(0, 0, 1).applyQuaternion(zed.getWorldQuaternion(new Quaternion()));
    const toCamera = camera.position.clone().sub(zed.position).normalize();
    expect(front.dot(toCamera)).toBeGreaterThan(0.99);
  });
});
