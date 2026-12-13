// The neon sign over the kitchen's island: two lines of glowing words on a
// dark panel, with a soft glow on the wall round it. What it says is worked
// out in ui/sign-words.ts. The panel and the light it throws on the kitchen
// are furniture (`neonSign` in the config), switched on with the lamps; this
// only draws the letters. They're painted onto a canvas, and only when the
// words change, so a sign that stays the same costs next to nothing.

import type { EpochMs, WorldState } from "@kimi-mando/shared";
import { CanvasTexture, Color, DataTexture, Group, LinearFilter, Mesh, MeshBasicMaterial, PlaneGeometry, SRGBColorSpace } from "three";
import type { NeonLine, Visuals } from "../config/visuals";
import { signWords, type SignWords } from "../ui/sign-words";
import { lampsAt } from "./daylight";

export interface NeonSign {
  /** The letters and their glow on the wall: add this to the scene. */
  readonly group: Group;
  /** Shows what the sign says about the world at the shown time (call every frame). Null: it's dark. `inSight`: he's still on the screen. */
  follow(world: WorldState | null, time: EpochMs | null, inSight: boolean, seconds: number): void;
  /** Shows these words, with the lamps this far on (0 by day, 1 at night), `seconds` after the last frame. */
  show(words: SignWords | null, lamps: number, seconds: number): void;
  /** The visitor has gone to another moment: the next words are there at once, without a flicker. */
  startOver(): void;
}

/**
 * The glow on the wall: strongest right at the panel's edge, fading to
 * nothing `spread` metres from it. Made once, as a small grid the graphics
 * card blurs up to size.
 */
function glowPicture(width: number, height: number, up: number, visuals: Visuals): DataTexture {
  const { size, glow } = visuals.neonSign;
  const { columns, rows, spread, color } = glow;
  const pixels = new Uint8Array(columns * rows * 4);
  const tint = new Color(color).convertLinearToSRGB();
  for (let row = 0; row < rows; row++) {
    for (let column = 0; column < columns; column++) {
      const x = ((column + 0.5) / columns - 0.5) * width;
      const y = ((row + 0.5) / rows - 0.5) * height + up;
      const away = Math.hypot(Math.max(0, Math.abs(x) - size[0] / 2), Math.max(0, Math.abs(y) - size[1] / 2));
      const share = Math.max(0, 1 - away / spread);
      pixels.set([tint.r * 255, tint.g * 255, tint.b * 255, share * share * 255], (row * columns + column) * 4);
    }
  }
  const texture = new DataTexture(pixels, columns, rows);
  texture.colorSpace = SRGBColorSpace;
  texture.magFilter = LinearFilter;
  texture.minFilter = LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

/** `newCanvas` is for tests, which have none to paint on. */
export function createNeonSign(visuals: Visuals, newCanvas: () => HTMLCanvasElement = () => document.createElement("canvas")): NeonSign {
  const config = visuals.neonSign;
  const { apartment } = visuals;
  const [width, height] = config.size;
  const spec = apartment.furniture.find(({ name }) => name === "neonSign")!;

  // --- What's drawn ----------------------------------------------------------
  const canvas = newCanvas();
  canvas.width = config.pixels;
  canvas.height = Math.round((config.pixels * height) / width);
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  // The audience sees it from the side: without this the letters smear.
  texture.anisotropy = config.sharpness;
  // Unlit, in their own colours: neon makes its own light, and the tone mapping would turn it pastel.
  const letters = new Mesh(new PlaneGeometry(width, height), new MeshBasicMaterial({ map: texture, transparent: true, depthWrite: false, toneMapped: false }));
  letters.name = "letters";
  letters.position.z = config.lettersOut;

  // The glow goes no further up than the wall does: past it there's only air.
  const middle = apartment.floorThickness + config.up;
  const most = height / 2 + config.glow.spread;
  const top = Math.min(most, apartment.walls[0]!.height - config.glow.underTop - middle);
  const [glowWidth, glowHeight] = [width + 2 * config.glow.spread, top + most];
  const glowUp = (top - most) / 2;
  const glow = new Mesh(
    new PlaneGeometry(glowWidth, glowHeight),
    new MeshBasicMaterial({ map: glowPicture(glowWidth, glowHeight, glowUp, visuals), transparent: true, depthWrite: false, toneMapped: false }),
  );
  glow.name = "glow";
  glow.position.set(0, glowUp, config.glow.out);

  const group = new Group();
  group.name = "neonSign";
  group.add(glow, letters);
  group.position.set(spec.at[0], middle, spec.at[1]);

  // --- Painting ----------------------------------------------------------------
  /** One line of neon: a bright tube with a pale middle, and a glow of its own colour round it. */
  function paintLine(context: CanvasRenderingContext2D, text: string, line: NeonLine): void {
    const perMetre = canvas.width / width;
    const room = canvas.width * (1 - 2 * config.margin);
    const fontAt = (pixels: number): string => `${config.font.weight} ${pixels}px ${config.font.family}`;
    let size = line.size * perMetre;
    context.font = fontAt(size);
    const wide = context.measureText(text).width;
    if (wide > room) context.font = fontAt((size *= room / wide));
    const at = [canvas.width / 2, canvas.height / 2 - line.up * perMetre] as const;
    context.strokeStyle = line.color;
    context.shadowColor = line.color;
    context.lineWidth = size * config.tube;
    for (const blur of config.blurs) {
      context.shadowBlur = size * blur;
      context.strokeText(text, ...at);
    }
    context.shadowBlur = 0;
    context.fillStyle = line.core;
    context.fillText(text, ...at);
  }

  function paint(words: SignWords): void {
    const context = canvas.getContext("2d");
    if (!context) return;
    context.clearRect(0, 0, canvas.width, canvas.height);
    context.textAlign = "center";
    context.textBaseline = "middle";
    context.lineJoin = "round";
    paintLine(context, words.top, config.lines.top);
    if (words.bottom !== "") paintLine(context, words.bottom, config.lines.bottom);
    texture.needsUpdate = true;
  }

  // --- Showing it ----------------------------------------------------------------
  let elapsed = 0;
  /** What's painted on it, and since when. */
  let painted: SignWords | null = null;
  let paintedAt = -Infinity;
  let flickerAt = -Infinity;
  /** How brightly it shines, on its way to how it should. */
  let level = 0;

  /** Paints the words if they're new. If only its clock has gone on, that can wait a moment, and it doesn't flicker. */
  function take(words: SignWords): void {
    if (painted && words.top === painted.top && words.bottom === painted.bottom) return;
    const onlyTime = painted !== null && words.clock && painted.clock && words.bottom === painted.bottom;
    if (onlyTime && elapsed - paintedAt < config.clockSeconds) return;
    if (!onlyTime && painted !== null && elapsed - flickerAt >= config.flicker.atMostEvery) flickerAt = elapsed;
    paint(words);
    painted = words;
    paintedAt = elapsed;
  }

  /** How much of its light it gives at this moment of a flicker: 1 when there's none. */
  function flicker(): number {
    const since = elapsed - flickerAt;
    return config.flicker.steps.find(({ until }) => since < until)?.light ?? 1;
  }

  function show(words: SignWords | null, lamps: number, seconds: number): void {
    elapsed += seconds;
    if (words) take(words);
    const { day, night, asleep } = config.light;
    const wanted = !words ? 0 : words.quiet ? asleep : day + (night - day) * lamps;
    const most = seconds / config.fadeSeconds;
    level += Math.max(-most, Math.min(most, wanted - level));
    const light = level * flicker();
    letters.visible = glow.visible = light > 0;
    letters.material.color.setScalar(light);
    glow.material.opacity = light * config.glow.strength;
  }

  return {
    group,
    show,
    startOver() {
      painted = null;
      paintedAt = flickerAt = -Infinity;
    },
    follow(world, time, inSight, seconds) {
      if (world === null || time === null) show(null, 0, seconds);
      else show(signWords(world, time, inSight, visuals), lampsAt(time, visuals), seconds);
    },
  };
}
