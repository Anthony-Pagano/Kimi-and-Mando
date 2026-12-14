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

import { Color, DataTexture, Group, LinearFilter, Mesh, MeshStandardMaterial, PlaneGeometry, Vector3, type BufferGeometry, type Object3D } from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { EffectName, EffectSource, EffectSpec, ParticleShapeName, Visuals } from "../config/visuals";
import { makePart } from "./shapes";

export interface Particles<Name extends string = EffectName> {
  /** The particles, one group per effect (named after it): add this to the scene. */
  readonly group: Group;
  /** Lets out exactly these effects. Particles already out finish their lives, or fade away if their effect says so. */
  show(names: readonly Name[]): void;
  /** Lets each of these out once: as many as its `burst` says, then no more. */
  burst(names: readonly Name[]): void;
  /** Takes away everything that's out, and whatever was still to come. */
  startOver(): void;
  /** Moves every particle on by `seconds`, and lets out new ones (call every frame). */
  update(seconds: number): void;
  /** How many of an effect's particles are out right now. For tests. */
  live(name: Name): number;
}

interface Particle {
  readonly mesh: Mesh<BufferGeometry, MeshStandardMaterial>;
  readonly velocity: Vector3;
  age: number;
}

/** One effect: its settings, its particles, and where they come from. */
interface Emitter {
  readonly spec: EffectSpec;
  /** All its particles. */
  readonly set: Group;
  readonly source: Object3D;
  readonly pointsAhead: boolean;
  readonly particles: readonly Particle[];
  on: boolean;
  /** How many more are to come out of a burst. */
  toCome: number;
  /** Seconds saved up towards the next particle. */
  waiting: number;
  /** How much of them is left to see, from 1 down to 0: those that fade once it stops. */
  left: number;
}

/**
 * The picture on a soft puff: white, solid in the middle and melting away to
 * nothing at the edge. The particle's own colour and opacity go on top.
 */
export function softPicture(pixels: number): DataTexture {
  const data = new Uint8Array(pixels * pixels * 4).fill(255);
  for (let row = 0; row < pixels; row++) {
    for (let column = 0; column < pixels; column++) {
      // How far out from the middle: 0 there, 1 at the edge.
      const out = Math.min(1, Math.hypot(column + 0.5 - pixels / 2, row + 0.5 - pixels / 2) / (pixels / 2));
      // Flat at both ends and falling in between, so neither the middle nor the edge shows a ring.
      data[(row * pixels + column) * 4 + 3] = Math.round(255 * (0.5 + 0.5 * Math.cos(out * Math.PI)));
    }
  }
  const texture = new DataTexture(data, pixels, pixels);
  texture.magFilter = LinearFilter;
  texture.minFilter = LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

/** One particle shape: its rounded parts melted into a single shape, so each particle is drawn in one go; or a flat square for a soft one's picture. */
function buildShape(name: ParticleShapeName, visuals: Visuals): BufferGeometry {
  const { parts } = visuals.particleShapes[name];
  if (parts === "soft") return new PlaneGeometry(2, 2);
  // Fewer points around each curve than furniture: these are small, and there are many.
  const coarse: Visuals = { ...visuals, rounding: { ...visuals.rounding, ...visuals.particleDetail } };
  return mergeGeometries(
    parts.map((part) => {
      const mesh = makePart(part, coarse);
      mesh.updateMatrix();
      const geometry = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry.clone();
      return geometry.applyMatrix4(mesh.matrix);
    }),
  );
}

/**
 * `findSource` gives the thing an effect comes from (a piece of furniture, a
 * character's head). `random` gives numbers in [0, 1), for where each
 * particle starts, how it drifts and its colour; tests pass a fixed one.
 * `effects` are the ones to have ready: left out, all that go with what the
 * two of them do.
 */
export function createParticles<Name extends string = EffectName>(
  findSource: (from: EffectSource) => Object3D,
  visuals: Visuals,
  random: () => number = Math.random,
  effects: Readonly<Record<string, EffectSpec>> = visuals.effects,
): Particles<Name> {
  const group = new Group();
  group.name = "particles";
  // The particles' positions are in the room's frame. This group ignores
  // wherever its parent is, so that holds whatever it's added to.
  group.matrixWorldAutoUpdate = false;

  const soft = softPicture(visuals.softPuffPixels);
  const shapes = new Map<ParticleShapeName, BufferGeometry>();
  const emitters = new Map<string, Emitter>();
  for (const [name, spec] of Object.entries(effects)) {
    const geometry = shapes.get(spec.shape) ?? buildShape(spec.shape, visuals);
    shapes.set(spec.shape, geometry);
    const look = visuals.particleShapes[spec.shape];
    const isSoft = look.parts === "soft";
    const facesCamera = "facesCamera" in look ? look.facesCamera === true : isSoft;
    const set = new Group();
    set.name = name;
    // Shown only while one of them is out, so nobody has to go through them all each frame.
    set.visible = false;
    group.add(set);
    const particles: Particle[] = [];
    // Enough for every one that can be out at once, and one to spare.
    for (let index = 0; index < Math.ceil(spec.life / spec.every) + 1; index++) {
      // Each has its own material, so each can fade on its own.
      const mesh = new Mesh(geometry, new MeshStandardMaterial({ ...visuals.matte, transparent: true, depthWrite: false, map: isSoft ? soft : null }));
      mesh.visible = false;
      if (facesCamera) {
        // Turned to the camera just before it's drawn, so a "Z" always reads as one.
        mesh.onBeforeRender = (_renderer, _scene, camera) => {
          camera.getWorldQuaternion(mesh.quaternion);
          mesh.updateMatrixWorld(true);
        };
      }
      set.add(mesh);
      particles.push({ mesh, velocity: new Vector3(), age: 0 });
    }
    emitters.set(name, { spec, set, source: findSource(spec.from), pointsAhead: "pointsAhead" in look && look.pointsAhead === true, particles, on: false, toCome: 0, waiting: 0, left: 1 });
  }

  const color = new Color();
  /** A random number between −1 and 1. */
  const either = (): number => random() * 2 - 1;

  function letOut({ spec, set, source, pointsAhead, particles }: Emitter): void {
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
    if (pointsAhead) source.getWorldQuaternion(mesh.quaternion);
    mesh.scale.setScalar(spec.size[0]);
    mesh.material.opacity = spec.opacity[0];
    color.set(spec.colors[Math.floor(random() * spec.colors.length)]!);
    mesh.material.color.copy(color);
    mesh.material.emissive.copy(color).multiplyScalar(spec.glow);
    mesh.visible = set.visible = true;
  }

  function moveOn(emitter: Emitter, seconds: number): void {
    const { spec, set, particles, on } = emitter;
    emitter.left = on || spec.clearsIn === undefined ? 1 : Math.max(0, emitter.left - seconds / spec.clearsIn);
    let out = false;
    for (const particle of particles) {
      const { mesh } = particle;
      if (!mesh.visible) continue;
      particle.age += seconds;
      if (particle.age >= spec.life || emitter.left === 0) {
        mesh.visible = false;
        continue;
      }
      out = true;
      const t = particle.age / spec.life;
      mesh.position.addScaledVector(particle.velocity, seconds);
      mesh.scale.setScalar(spec.size[0] + (spec.size[1] - spec.size[0]) * t);
      mesh.material.opacity = (spec.opacity[0] + (spec.opacity[1] - spec.opacity[0]) * t) * emitter.left;
    }
    set.visible = out;
  }

  return {
    group,
    show(names) {
      for (const [name, emitter] of emitters) {
        const on = names.includes(name as Name);
        // Starting afresh: no leftover time from before.
        if (on && !emitter.on) emitter.waiting = 0;
        emitter.on = on;
      }
    },
    burst(names) {
      for (const name of names) {
        const emitter = emitters.get(name)!;
        emitter.toCome = emitter.spec.burst ?? 0;
        // The first comes out at once.
        emitter.waiting = emitter.spec.every;
      }
    },
    startOver() {
      for (const emitter of emitters.values()) {
        for (const { mesh } of emitter.particles) mesh.visible = false;
        emitter.on = false;
        emitter.toCome = emitter.waiting = 0;
        emitter.left = 1;
      }
    },
    update(seconds) {
      for (const emitter of emitters.values()) {
        moveOn(emitter, seconds);
        const bursting = emitter.toCome > 0;
        if (!emitter.on && !bursting) continue;
        const { every, life } = emitter.spec;
        // After a long pause there's no point catching up on more than one lifetime.
        emitter.waiting = Math.min(emitter.waiting + seconds, life + every);
        while (emitter.waiting >= every && (emitter.on || emitter.toCome > 0)) {
          emitter.waiting -= every;
          letOut(emitter);
          if (bursting) emitter.toCome -= 1;
        }
      }
    },
    live: (name) => emitters.get(name)!.particles.filter((particle) => particle.mesh.visible).length,
  };
}
