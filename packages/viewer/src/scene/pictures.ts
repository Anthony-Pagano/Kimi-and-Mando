// Moving pictures for the screens in the apartment: the TV's slow show and
// its fast game. Each is described in the config as a sky and a few soft
// shapes that drift, bob and repeat, and is painted here onto a small grid
// of colours. The graphics card stretches the grid over the screen and
// blurs between its squares, which suits the toy look. No image files, and
// no browser needed, so tests can read the colours.

import { Color, DataTexture, LinearFilter, SRGBColorSpace } from "three";
import type { PictureLayer, PictureName, Visuals } from "../config/visuals";

export interface Picture {
  /** Put this on a screen's material. */
  readonly texture: DataTexture;
  /** The average colour of what's painted: the light the screen gives. */
  readonly average: Color;
  /** Paints a picture as it looks `seconds` after it began. */
  paint(name: PictureName, seconds: number): void;
}

/** Red, green and blue, 0 to 255. */
type Rgb = [number, number, number];

function rgbOf(hex: string): Rgb {
  const value = parseInt(hex.slice(1), 16);
  return [(value >> 16) & 255, (value >> 8) & 255, value & 255];
}
const clamp = (value: number): number => Math.max(0, Math.min(1, value));
/** A wave between 0 and 1, `perSecond` times a second. */
const wave = (seconds: number, perSecond: number): number => (1 - Math.cos(seconds * perSecond * 2 * Math.PI)) / 2;

export function createPicture(visuals: Visuals): Picture {
  const { columns, rows, softness, wrapMargin, specs } = visuals.pictures;
  const pixels = new Uint8Array(columns * rows * 4).fill(255);
  const texture = new DataTexture(pixels, columns, rows);
  texture.colorSpace = SRGBColorSpace;
  texture.magFilter = LinearFilter;
  texture.minFilter = LinearFilter;
  const average = new Color(0, 0, 0);
  /** A screen is wider than it's tall; this makes a disc round on it. */
  const aspect = columns / rows;

  /** Mixes a colour into one square of the grid, `share` from 0 (not at all) to 1 (completely). */
  function mix(index: number, color: Rgb, share: number): void {
    for (let channel = 0; channel < 3; channel++) {
      pixels[index + channel] = Math.round(pixels[index + channel]! + (color[channel]! - pixels[index + channel]!) * share);
    }
  }

  /** How much of a layer covers the point (x across, y up, both 0 to 1), with a soft edge. `cx`, `cy` is its centre. */
  function cover(layer: PictureLayer, x: number, y: number, cx: number, cy: number): number {
    const [width, height] = layer.size;
    if (layer.shape === "disc") {
      const away = Math.hypot(((x - cx) * aspect) / width, (y - cy) / height);
      return clamp((1 - away) / softness);
    }
    if (layer.shape === "hills") {
      // Rolling ground: filled below a wavy line, `width` from one top to the next.
      const top = cy + height * Math.sin(((x - cx) / width) * 2 * Math.PI);
      return clamp((top - y) / (softness * 0.2) + 0.5);
    }
    const inside = Math.min(width / 2 - Math.abs(x - cx), height / 2 - Math.abs(y - cy));
    return clamp((inside * rows) / 1.5 + 0.5);
  }

  /** The squares of the grid along one side that something this far to each side of its `middle` may touch, and one more. */
  function squares(middle: number, reach: number, count: number): readonly [from: number, to: number] {
    return [Math.max(0, Math.floor((middle - reach) * count) - 1), Math.min(count, Math.ceil((middle + reach) * count) + 1)];
  }

  /** How far a layer reaches from its middle, to the sides and up or down. The ground has no end to the sides, nor down. */
  function reachOf({ shape, size: [width, height] }: PictureLayer): readonly [number, number] {
    if (shape === "disc") return [width / aspect, height];
    if (shape === "hills") return [Infinity, Infinity];
    return [width / 2 + 1 / rows, height / 2 + 1 / rows];
  }

  function paintLayer(layer: PictureLayer, seconds: number): void {
    const color = rgbOf(layer.color);
    const { scroll = [0, 0], bob, copies = 1, gap = [0, 0] } = layer;
    const [side, up] = reachOf(layer);
    const lift = bob ? Math.abs(Math.sin(seconds * bob.perSecond * Math.PI)) : 0;
    for (let copy = 0; copy < copies; copy++) {
      let cx = layer.at[0] + gap[0] * copy + scroll[0] * seconds + (bob?.by[0] ?? 0) * lift;
      let cy = layer.at[1] + gap[1] * copy + scroll[1] * seconds + (bob?.by[1] ?? 0) * lift;
      // A drifting shape that leaves one side comes back on the other. (Hills have no ends.)
      const round = 1 + 2 * wrapMargin;
      if (layer.shape !== "hills") {
        if (scroll[0] !== 0) cx = ((((cx + wrapMargin) % round) + round) % round) - wrapMargin;
        if (scroll[1] !== 0) cy = ((((cy + wrapMargin) % round) + round) % round) - wrapMargin;
      }
      // Only where it is: most are small, and this is done many times a second.
      const [left, right] = squares(cx, side, columns);
      const [low, high] = squares(cy, up, rows);
      for (let row = low; row < high; row++) {
        for (let column = left; column < right; column++) {
          const share = cover(layer, (column + 0.5) / columns, (row + 0.5) / rows, cx, cy);
          if (share > 0) mix((row * columns + column) * 4, color, share);
        }
      }
    }
  }

  return {
    texture,
    average,
    paint(name, seconds) {
      const { sky, skyPerSecond, layers } = specs[name];
      // The sky: from its bottom colour up to its top one, swaying between two pairs.
      const sway = wave(seconds, skyPerSecond);
      const [top, bottom, top2, bottom2] = sky.map(rgbOf) as [Rgb, Rgb, Rgb, Rgb];
      for (let row = 0; row < rows; row++) {
        const up = row / (rows - 1);
        for (let column = 0; column < columns; column++) {
          const index = (row * columns + column) * 4;
          for (let channel = 0; channel < 3; channel++) {
            const low = bottom[channel]! + (bottom2[channel]! - bottom[channel]!) * sway;
            const high = top[channel]! + (top2[channel]! - top[channel]!) * sway;
            pixels[index + channel] = Math.round(low + (high - low) * up);
          }
        }
      }
      for (const layer of layers) paintLayer(layer, seconds);
      texture.needsUpdate = true;

      const total: Rgb = [0, 0, 0];
      for (let index = 0; index < pixels.length; index += 4) for (let channel = 0; channel < 3; channel++) total[channel]! += pixels[index + channel]!;
      const share = (value: number): number => value / (columns * rows) / 255;
      average.setRGB(share(total[0]), share(total[1]), share(total[2]), SRGBColorSpace);
    },
  };
}
