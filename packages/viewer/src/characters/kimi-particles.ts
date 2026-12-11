// Kimi's mood, shown as particles from her snout: smoke puffs when she's
// frustrated, a tiny flame when she's fed up, nothing when calm. Each
// particle is a small soft ball that appears at her snout, floats up, drifts
// a little, changes size and fades out. They live in the room, not on her,
// so a trail is left behind as she flies.
//
// All the balls are made once, at the start, and reused: nothing new is made
// while it runs.

import { Color, Group, Mesh, MeshStandardMaterial, SphereGeometry, Vector3 } from "three";
import type { KimiMoodName, Visuals } from "../config/visuals";
import type { CharacterModel } from "./models";

export interface KimiParticles {
  /** The particles: add this to the scene (not to Kimi). */
  readonly group: Group;
  /** Starts the effect for a mood. Particles already out finish their lives. */
  setMood(mood: KimiMoodName): void;
  /** Moves every particle on by `seconds`, and lets out new ones (call every frame). */
  update(seconds: number): void;
  /** How many particles are out right now. For tests. */
  readonly live: number;
}

interface Particle {
  readonly mesh: Mesh<SphereGeometry, MeshStandardMaterial>;
  readonly velocity: Vector3;
  age: number;
  life: number;
  size: readonly [number, number];
  opacity: number;
}

/** Which effect each mood uses. */
const EFFECT: Readonly<Record<KimiMoodName, "smoke" | "flame" | null>> = {
  calm: null,
  frustrated: "smoke",
  "fed up": "flame",
};

/**
 * `random` gives numbers in [0, 1), for each particle's drift and colour;
 * tests pass a fixed one.
 */
export function createKimiParticles(kimi: CharacterModel, visuals: Visuals, random: () => number = Math.random): KimiParticles {
  const config = visuals.characters.kimi.moods;
  const group = new Group();
  group.name = "kimiParticles";
  // The particles' positions are in the room's frame, so they stay put as
  // she flies on. This group ignores wherever its parent is, so that holds
  // whatever it's added to.
  group.matrixWorldAutoUpdate = false;
  const ball = new SphereGeometry(1, config.segments[0], config.segments[1]);
  const particles: Particle[] = [];
  for (let index = 0; index < config.pool; index++) {
    // Each has its own material, so each can fade on its own.
    const material = new MeshStandardMaterial({ ...visuals.matte, transparent: true, depthWrite: false });
    const mesh = new Mesh(ball, material);
    mesh.visible = false;
    group.add(mesh);
    particles.push({ mesh, velocity: new Vector3(), age: 0, life: 0, size: [0, 0], opacity: 0 });
  }

  const head = kimi.pieces.head!;
  const snout = new Vector3(...config.snout);
  const from = new Vector3();
  const color = new Color();
  let effect: "smoke" | "flame" | null = null;
  /** Seconds saved up towards the next particle. */
  let waiting = 0;
  let live = 0;

  function letOut(): void {
    let free: Particle | null = null;
    for (const particle of particles) {
      if (!particle.mesh.visible) {
        free = particle;
        break;
      }
    }
    if (!free || !effect) return; // all out: skip this one
    const settings = config[effect];
    head.updateWorldMatrix(true, false);
    head.localToWorld(from.copy(snout));
    free.mesh.position.copy(from);
    // Up, wandering a little to any side.
    const angle = random() * 2 * Math.PI;
    const spread = random() * settings.drift;
    free.velocity.set(Math.cos(angle) * spread, settings.rise, Math.sin(angle) * spread);
    free.age = 0;
    free.life = settings.life;
    free.size = settings.size;
    free.opacity = settings.opacity;
    free.mesh.scale.setScalar(settings.size[0]);
    free.mesh.material.opacity = settings.opacity;
    color.set(settings.colors[Math.floor(random() * settings.colors.length)]!);
    free.mesh.material.color.copy(color);
    free.mesh.material.emissive.copy(color).multiplyScalar(settings.glow);
    free.mesh.visible = true;
    live++;
  }

  return {
    group,
    setMood(mood) {
      effect = EFFECT[mood];
      waiting = 0;
    },
    update(seconds) {
      for (const particle of particles) {
        if (!particle.mesh.visible) continue;
        particle.age += seconds;
        if (particle.age >= particle.life) {
          particle.mesh.visible = false;
          live--;
          continue;
        }
        const t = particle.age / particle.life;
        particle.mesh.position.addScaledVector(particle.velocity, seconds);
        particle.mesh.scale.setScalar(particle.size[0] + (particle.size[1] - particle.size[0]) * t);
        particle.mesh.material.opacity = particle.opacity * (1 - t);
      }
      if (!effect) return;
      waiting += seconds;
      const every = config[effect].every;
      while (waiting >= every) {
        waiting -= every;
        letOut();
      }
    },
    get live() {
      return live;
    },
  };
}
