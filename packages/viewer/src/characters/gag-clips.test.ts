// Checks each of Mando's gags at home against his real file: its clip lasts as
// long as the gag, starts and ends in the pose of the action it's slipped into
// (so he never jumps), and its faces and things all move within it.

import { Vector3, type KeyframeTrack } from "three";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { VISUALS, type ClipName, type MandoGag, type MandoLook, type SpotName } from "../config/visuals";
import { loadMando, type MandoModel } from "./load-mando";

const fs = (await import("node:fs" as string)) as { readFileSync(path: URL): Uint8Array };
const { looks, clips } = VISUALS.characters.mando;
const gags = Object.entries(VISUALS.gags.mandoHome);

let mando: MandoModel;
beforeAll(async () => {
  // The face pictures can't be decoded here (no browser images), which three reports and carries on from.
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.spyOn(console, "warn").mockImplementation(() => {});
  try {
    (globalThis as Record<string, unknown>).self ??= globalThis;
    const bytes = fs.readFileSync(new URL("../../public/models/mando.glb", import.meta.url));
    mando = await loadMando(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer, VISUALS);
  } finally {
    vi.restoreAllMocks();
  }
});

/** Each of a gag's clips, with the action's own clip that it comes out of and goes back to. */
function pairs({ during, spots, within, clip, seatedClip }: MandoGag): [ClipName, ClipName][] {
  const look: MandoLook = looks[during];
  const atStop = look.via !== undefined && spots?.includes(look.via as SpotName);
  const own = within ?? (atStop ? (look.viaClip ?? "idle") : look.clip);
  return [...(own ? [[clip, own] as [ClipName, ClipName]] : []), ...(seatedClip ? [[seatedClip, look.seatedClip ?? own!] as [ClipName, ClipName]] : [])];
}

const clipOf = (name: ClipName) => mando.clips.find((each) => each.name === name)!;
/** A track's first or last values. */
const valuesAt = (track: KeyframeTrack, which: "first" | "last"): number[] => {
  const size = track.getValueSize();
  return Array.from(which === "first" ? track.values.slice(0, size) : track.values.slice(-size));
};

describe("his gags at home and his file", () => {
  it("has each clip lasting as long as its gag", () => {
    for (const [name, gag] of gags) for (const clip of [gag.clip, ...(gag.seatedClip ? [gag.seatedClip] : [])]) expect(clipOf(clip).duration, `${name} ${clip}`).toBeCloseTo(gag.seconds, 1);
  });

  it("starts and ends each in the first pose of the action it's a moment of", () => {
    const away: string[] = [];
    for (const [name, gag] of gags) {
      for (const [clip, own] of pairs(gag)) {
        expect(clips.poses[clip], `${name}: ${clip} and ${own}`).toBe(clips.poses[own]);
        for (const track of clipOf(clip).tracks) {
          const from = clipOf(own).tracks.find((each) => each.name === track.name);
          // A bone the action leaves alone rests.
          if (!from) continue;
          const start = valuesAt(from, "first");
          for (const which of ["first", "last"] as const) {
            const here = valuesAt(track, which);
            const gap = track.name.endsWith(".quaternion")
              ? (2 * Math.acos(Math.min(1, Math.abs(here.reduce((sum, value, index) => sum + value * start[index]!, 0)))) * 180) / Math.PI
              : new Vector3(...here).distanceTo(new Vector3(...start)) * 100;
            if (gap > 1.5) away.push(`${name} ${clip} ${which} ${track.name}: ${gap.toFixed(1)}`);
          }
        }
      }
    }
    expect(away).toEqual([]);
  });

  it("moves its faces and things in order, and within the gag", () => {
    for (const [name, gag] of gags) {
      const rows: [string, readonly { readonly at: number }[]][] = [["faces", gag.faces ?? []], ...Object.entries(gag.things ?? {}).map(([thing, { keys }]): [string, readonly { readonly at: number }[]] => [thing, keys])];
      for (const [row, keys] of rows) {
        const times = keys.map(({ at }) => at);
        expect(times, `${name} ${row}`).toEqual([...times].sort((one, other) => one - other));
        for (const at of times) expect(at >= 0 && at <= gag.seconds, `${name} ${row} at ${at}`).toBe(true);
      }
    }
  });

  it("has each clip in the cloud lasting as long as its act, from the first pose of his plain one and back to it", () => {
    for (const scene of Object.values(VISUALS.cloud.scenes)) {
      for (const [name, { clip, seconds }] of Object.entries(scene!.gags)) {
        expect(clipOf(clip).duration, name).toBeCloseTo(seconds, 1);
        for (const track of clipOf(clip).tracks) {
          const start = valuesAt(clipOf(scene!.plain.clip).tracks.find((each) => each.name === track.name)!, "first");
          // A turn can be written two ways: as it is, or with every sign flipped.
          const gap = (here: number[], sign: 1 | -1): number => Math.max(...here.map((value, index) => Math.abs(value * sign - start[index]!)));
          for (const which of ["first", "last"] as const) {
            const here = valuesAt(track, which);
            expect(Math.min(gap(here, 1), track.name.endsWith(".quaternion") ? gap(here, -1) : Infinity), `${name} ${which} ${track.name}`).toBeLessThan(0.015);
          }
        }
      }
    }
  });
});
