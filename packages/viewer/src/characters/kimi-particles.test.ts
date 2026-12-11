import { Color, Group, Vector3, type Mesh, type MeshStandardMaterial } from "three";
import { describe, expect, it } from "vitest";
import { VISUALS } from "../config/visuals";
import { createKimiParticles } from "./kimi-particles";
import { createKimi } from "./models";

const config = VISUALS.characters.kimi.moods;
const FRAME = 1 / 60;

function setUp() {
  const kimi = createKimi(VISUALS);
  kimi.root.position.set(1, 1.25, 2);
  kimi.root.updateMatrixWorld(true);
  // A repeatable stand-in for Math.random.
  let seed = 3;
  const random = (): number => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  const particles = createKimiParticles(kimi, VISUALS, random);
  const run = (seconds: number, each?: () => void): void => {
    for (let t = 0; t < seconds - 1e-9; t += FRAME) {
      particles.update(FRAME);
      each?.();
    }
  };
  const out = (): Mesh<never, MeshStandardMaterial>[] =>
    particles.group.children.filter((child) => child.visible) as Mesh<never, MeshStandardMaterial>[];
  const snout = (): Vector3 => kimi.pieces.head!.localToWorld(new Vector3(...config.snout));
  return { kimi, particles, run, out, snout };
}

describe("Kimi's mood particles", () => {
  it("let nothing out while she's calm", () => {
    const { particles, run } = setUp();
    run(3);
    particles.setMood("calm");
    run(3);
    expect(particles.live).toBe(0);
  });

  it("puff lilac-grey smoke from her snout when she's frustrated, rising and fading", () => {
    const { particles, run, out, snout } = setUp();
    particles.setMood("frustrated");
    run(config.smoke.every + FRAME);
    const [puff] = out();
    expect(puff).toBeDefined();
    expect(puff!.position.distanceTo(snout())).toBeLessThan(0.05);
    expect(`#${puff!.material.color.getHexString().toUpperCase()}`).toBe("#D6D0E3");
    const start = { y: puff!.position.y, opacity: puff!.material.opacity, size: puff!.scale.x };
    run(config.smoke.life / 2);
    expect(puff!.position.y).toBeGreaterThan(start.y + 0.1);
    expect(puff!.material.opacity).toBeLessThan(start.opacity);
    expect(puff!.scale.x).toBeGreaterThan(start.size); // smoke swells
    // About one puff per `every` seconds, each lasting `life`.
    run(5);
    expect(particles.live).toBeGreaterThan(config.smoke.life / config.smoke.every - 2);
    expect(particles.live).toBeLessThan(config.smoke.life / config.smoke.every + 2);
  });

  it("flicker a tiny orange and yellow flame when she's fed up: short-lived, glowing, shrinking", () => {
    const { particles, run, out } = setUp();
    particles.setMood("fed up");
    const colors = new Set<string>();
    run(1, () => {
      for (const flame of out()) colors.add(`#${flame.material.color.getHexString().toUpperCase()}`);
    });
    expect([...colors].sort()).toEqual(["#FF8A3D", "#FFD45C"]);
    const flame = out()[0]!;
    expect(flame.material.emissive.equals(new Color(0, 0, 0))).toBe(false);
    const size = flame.scale.x;
    run(config.flame.life / 2);
    expect(flame.visible).toBe(true);
    expect(flame.scale.x).toBeLessThan(size);
    // Short-lived: at a steady state there are about life ÷ every flames.
    expect(particles.live).toBeLessThanOrEqual(Math.ceil(config.flame.life / config.flame.every) + 1);
  });

  it("let the particles already out finish when she calms down", () => {
    const { particles, run } = setUp();
    particles.setMood("frustrated");
    run(2);
    const before = particles.live;
    expect(before).toBeGreaterThan(0);
    particles.setMood("calm");
    run(FRAME * 2);
    expect(particles.live).toBeGreaterThan(0);
    run(config.smoke.life + 0.1);
    expect(particles.live).toBe(0);
  });

  it("never make more than the pool, even in a very long frame", () => {
    const { particles, run } = setUp();
    particles.setMood("fed up");
    particles.update(60);
    expect(particles.live).toBeLessThanOrEqual(config.pool);
    expect(particles.group.children).toHaveLength(config.pool);
    run(1);
    expect(particles.group.children).toHaveLength(config.pool);
  });

  it("leave a trail: particles stay where they came out as she flies on", () => {
    const { kimi, particles, run, out } = setUp();
    particles.setMood("frustrated");
    run(config.smoke.every + FRAME);
    const puff = out()[0]!;
    const x = puff.position.x;
    kimi.root.position.x += 1;
    kimi.root.updateMatrixWorld(true);
    run(0.2);
    expect(Math.abs(puff.position.x - x)).toBeLessThan(config.smoke.drift);
  });

  it("stay in the room's frame whatever their group is added to", () => {
    const { particles, run, out, snout } = setUp();
    const holder = new Group();
    holder.position.set(5, 0, -3);
    holder.add(particles.group);
    particles.setMood("frustrated");
    run(config.smoke.every + FRAME);
    holder.updateMatrixWorld(true);
    const puff = out()[0]!;
    expect(puff.getWorldPosition(new Vector3()).distanceTo(snout())).toBeLessThan(0.05);
  });
});
