// Soft particles that float off things: steam from a pan, bubbles from the
// sink, water from the shower, "Z"s from a sleeper, smoke from Kimi's
// snout. Each effect in the config says what its particles look like and
// where they come from; each particle appears there, moves off, changes
// size and fades. They live in the room, not on what let them out, so a
// trail is left behind when that moves on.
//
// Every effect has its own set of particles, made once at the start and
// reused: nothing new is made while it runs, and a busy effect never leaves
// another without any. Which effects are on is decided elsewhere
// (characters/room-now.ts).

import { Color, Group, Mesh, MeshStandardMaterial, Vector3, type BufferGeometry, type Object3D } from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { EFFECT_NAMES, type EffectName, type EffectSource, type EffectSpec, type ParticleShapeName, type Visuals } from "../config/visuals";
import { makePart } from "./shapes";

export interface Particles {
  /** The particles, one group per effect (named after it): add this to the scene. */
  readonly group: Group;
  /** Lets out exactly these effects. Particles already out finish their lives. */
  show(names: readonly EffectName[]): void;
  /** Moves every particle on by `seconds`, and lets out new ones (call every frame). */
  update(seconds: number): void;
  /** How many of an effect's particles are out right now. For tests. */
  live(name: EffectName): number;
}

interface Particle {
  readonly mesh: Mesh<BufferGeometry, MeshStandardMaterial>;
  readonly velocity: Vector3;
  age: number;
}

/** One effect: its settings, its particles, and where they come from. */
interface Emitter {
  readonly spec: EffectSpec;
  readonly source: Object3D;
  readonly particles: readonly Particle[];
  on: boolean;
  /** Seconds saved up towards the next particle. */
  waiting: number;
}

/** One particle shape: its rounded parts melted into a single shape, so each particle is drawn in one go. */
function buildShape(name: ParticleShapeName, visuals: Visuals): BufferGeometry {
  // Fewer points around each curve than furniture: these are small, and there are many.
  const coarse: Visuals = { ...visuals, rounding: { ...visuals.rounding, ...visuals.particleDetail } };
  return mergeGeometries(
    visuals.particleShapes[name].parts.map((part) => {
      const mesh = makePart(part, coarse);
      mesh.updateMatrix();
      const geometry = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry;
      return geometry.applyMatrix4(mesh.matrix);
    }),
  );
}

/**
 * `findSource` gives the thing an effect comes from (a piece of furniture, a
 * character's head). `random` gives numbers in [0, 1), for where each
 * particle starts, how it drifts and its colour; tests pass a fixed one.
 */
export function createParticles(
  findSource: (from: EffectSource) => Object3D,
  visuals: Visuals,
  random: () => number = Math.random,
): Particles {
  const group = new Group();
  group.name = "particles";
  // The particles' positions are in the room's frame. This group ignores
  // wherever its parent is, so that holds whatever it's added to.
  group.matrixWorldAutoUpdate = false;

  const shapes = new Map<ParticleShapeName, BufferGeometry>();
  const emitters = new Map<EffectName, Emitter>();
  for (const name of EFFECT_NAMES) {
    const spec = visuals.effects[name];
    const geometry = shapes.get(spec.shape) ?? buildShape(spec.shape, visuals);
    shapes.set(spec.shape, geometry);
    const set = new Group();
    set.name = name;
    group.add(set);
    const particles: Particle[] = [];
    // Enough for every one that can be out at once, and one to spare.
    for (let index = 0; index < Math.ceil(spec.life / spec.every) + 1; index++) {
      // Each has its own material, so each can fade on its own.
      const mesh = new Mesh(geometry, new MeshStandardMaterial({ ...visuals.matte, transparent: true, depthWrite: false }));
      mesh.visible = false;
      if (visuals.particleShapes[spec.shape].facesCamera) {
        // Turned to the camera just before it's drawn, so a "Z" always reads as one.
        mesh.onBeforeRender = (_renderer, _scene, camera) => {
          camera.getWorldQuaternion(mesh.quaternion);
          mesh.updateMatrixWorld(true);
        };
      }
      set.add(mesh);
      particles.push({ mesh, velocity: new Vector3(), age: 0 });
    }
    emitters.set(name, { spec, source: findSource(spec.from), particles, on: false, waiting: 0 });
  }

  const color = new Color();
  /** A random number between −1 and 1. */
  const either = (): number => random() * 2 - 1;

  function letOut({ spec, source, particles }: Emitter): void {
    const free = particles.find((particle) => !particle.mesh.visible);
    if (!free) return; // all out: skip this one
    const { mesh, velocity } = free;
    source.updateWorldMatrix(true, false);
    source.localToWorld(mesh.position.set(...spec.from.at));
    mesh.position.x += either() * spec.spread[0];
    mesh.position.y += either() * spec.spread[1] + (spec.from.above ?? 0);
    mesh.position.z += either() * spec.spread[2];
    // On its way, wandering a little to any side.
    const angle = random() * 2 * Math.PI;
    const drift = random() * spec.drift;
    velocity.set(...spec.velocity);
    velocity.x += Math.cos(angle) * drift;
    velocity.z += Math.sin(angle) * drift;
    free.age = 0;
    mesh.scale.setScalar(spec.size[0]);
    mesh.material.opacity = spec.opacity[0];
    color.set(spec.colors[Math.floor(random() * spec.colors.length)]!);
    mesh.material.color.copy(color);
    mesh.material.emissive.copy(color).multiplyScalar(spec.glow);
    mesh.visible = true;
  }

  function moveOn({ spec, particles }: Emitter, seconds: number): void {
    for (const particle of particles) {
      const { mesh } = particle;
      if (!mesh.visible) continue;
      particle.age += seconds;
      if (particle.age >= spec.life) {
        mesh.visible = false;
        continue;
      }
      const t = particle.age / spec.life;
      mesh.position.addScaledVector(particle.velocity, seconds);
      mesh.scale.setScalar(spec.size[0] + (spec.size[1] - spec.size[0]) * t);
      mesh.material.opacity = spec.opacity[0] + (spec.opacity[1] - spec.opacity[0]) * t;
    }
  }

  return {
    group,
    show(names) {
      for (const [name, emitter] of emitters) {
        const on = names.includes(name);
        // Starting afresh: no leftover time from before.
        if (on && !emitter.on) emitter.waiting = 0;
        emitter.on = on;
      }
    },
    update(seconds) {
      for (const emitter of emitters.values()) {
        moveOn(emitter, seconds);
        if (!emitter.on) continue;
        const { every, life } = emitter.spec;
        // After a long pause there's no point catching up on more than one lifetime.
        emitter.waiting = Math.min(emitter.waiting + seconds, life + every);
        while (emitter.waiting >= every) {
          emitter.waiting -= every;
          letOut(emitter);
        }
      }
    },
    live: (name) => emitters.get(name)!.particles.filter((particle) => particle.mesh.visible).length,
  };
}
