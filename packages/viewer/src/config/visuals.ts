// Every tunable visual value for the viewer: colours, sizes, positions,
// speeds. Nothing visual is hard-coded anywhere else (packages/viewer/CLAUDE.md).
// Colours follow docs/design/art-style.md: soft, warm, toy-like.
//
// Units: lengths in metres (three.js units), colours as hex strings. Angles
// are in degrees where written as `turn` or `fov`, and in radians elsewhere
// (converted with `degrees(…)`). Positions are [x, y, z] with y pointing up.

import { KIMI_MOODS, MANDO_MOODS, type ItemName, type KimiActionName, type KimiMood, type MandoActionName, type MandoMood, type Needs, type Room, type ShotAngle, type ShotPose } from "@kimi-mando/shared";

/** A position or direction: [x, y, z], with y pointing up. */
export type Vec3 = readonly [x: number, y: number, z: number];

/** Writes a position as a Vec3, so its type stays three numbers. */
const vec3 = (x: number, y: number, z: number): Vec3 => [x, y, z];

/** Degrees to radians, so angles can be written the readable way. Used across the viewer. */
export const degrees = (deg: number): number => (deg * Math.PI) / 180;

/** Something under a cloth, lifting it: a soft bump, measured from the piece the cloth belongs to. */
export interface ClothBump {
  /** Its middle: [x, z], in metres. */
  readonly at: readonly [x: number, z: number];
  /** How far from its middle it ends, along x and z. */
  readonly reach: readonly [x: number, z: number];
  /** How high it lifts the cloth in the middle. */
  readonly height: number;
  /** How much higher it gets with each breath in (his belly); leave out if it keeps still. */
  readonly breath?: number;
}

/** A soft sheet lying flat (his blanket), rising over whatever is under it. `at` is the middle of its underside. */
export interface ClothPart {
  readonly shape: "cloth";
  /** Width (x), thickness (y), depth (z). */
  readonly size: Vec3;
  /** How round its corners are, seen from above. */
  readonly corner: number;
  readonly bumps: readonly ClothBump[];
  readonly at: Vec3;
  readonly color: string;
  readonly turn?: Vec3;
  readonly glow?: string;
}

/** A bowl: hollow, and open at the top (a sink, a pan, the toilet). */
export interface BowlPart {
  readonly shape: "bowl";
  /** Width (x), height (y), depth (z), outside, at its widest: the rim. */
  readonly size: Vec3;
  /** How round its corners are, seen from above; leave out for as round as can be (a circle, if it's as deep as it's wide). */
  readonly corner?: number;
  /** How thick its sides and its bottom are. The rim is rounded over. */
  readonly wall: number;
  /** How far in its sides curve on their way down to the foot: small for a tub, large for a soup bowl. */
  readonly curve: number;
  readonly at: Vec3;
  readonly color: string;
  readonly turn?: Vec3;
  readonly glow?: string;
}

/** A pipe bent softly through some points, with round ends (a tap, a handle). The points are measured from `at`. */
export interface PipePart {
  readonly shape: "pipe";
  readonly radius: number;
  readonly path: readonly Vec3[];
  readonly at: Vec3;
  readonly color: string;
  readonly turn?: Vec3;
  readonly glow?: string;
}

/** A cushion: puffed up in the middle, thinner towards its edges. */
export interface CushionPart {
  readonly shape: "cushion";
  /** Width (x), height (y), depth (z), at its widest and its thickest. */
  readonly size: Vec3;
  /** How round it is seen from above: 1 is a circle (or an oval), towards 0 a square. */
  readonly corner: number;
  /** How round it is seen from the side: 1 is a ball (a leaf, if it's thin), towards 0 a flat box. */
  readonly puff: number;
  readonly at: Vec3;
  readonly color: string;
  readonly turn?: Vec3;
  readonly glow?: string;
}

/** The cord sewn round a cushion's widest edge, or any ring with corners. Lies flat unless turned. */
export interface PipingPart {
  readonly shape: "piping";
  /** Width (x) and depth (z) of the ring, to the middle of the cord; the height isn't used. */
  readonly size: Vec3;
  /** As for the cushion it goes round. */
  readonly corner: number;
  /** Thickness of the cord (its radius). */
  readonly tube: number;
  readonly at: Vec3;
  readonly color: string;
  readonly turn?: Vec3;
  readonly glow?: string;
}

/**
 * Several parts that never move apart, drawn as one: each keeps its own
 * colour, but the graphics card has one thing to draw, not many (a cushion and
 * its piping, a stool). They're measured from its `at`. None of them glows.
 */
export interface JoinedPart {
  readonly shape: "joined";
  readonly parts: readonly Part[];
  readonly at: Vec3;
  /** Tints all of it: white leaves each part its own colour. */
  readonly color: string;
  readonly turn?: Vec3;
  readonly glow?: string;
}

/**
 * One rounded piece of a model (a couch is a base, a back, two arms and
 * cushions). Only rounded shapes exist, so nothing can have a sharp edge
 * (art-style.md). Positions are the part's centre, in metres, relative to the
 * model's own origin on the floor. `turn` is a rotation in degrees around
 * x, y and z. `glow` makes a part give off its own light, in that
 * colour (a lamp, or a TV screen while it's switched on).
 */
export type Part =
  | {
      readonly shape: "box";
      /** Width (x), height (y), depth (z). */
      readonly size: Vec3;
      /** Corner rounding; leave out for the default (`VISUALS.rounding.box`). */
      readonly round?: number;
      /** How round its corners are seen from above, for something flat (a rug, a table top): `round` can only be half its thickness. Leave out for the same as `round`. */
      readonly corner?: number;
      readonly at: Vec3;
      readonly color: string;
      readonly turn?: Vec3;
      readonly glow?: string;
    }
  | {
      /** Stands upright along y unless turned. Its rims are rounded. */
      readonly shape: "cylinder";
      readonly radius: number;
      readonly height: number;
      readonly at: Vec3;
      readonly color: string;
      readonly turn?: Vec3;
      readonly glow?: string;
    }
  | {
      readonly shape: "sphere";
      readonly radius: number;
      /** Stretch along x, y and z, for eggs and blobs; leave out for a ball. */
      readonly stretch?: Vec3;
      readonly at: Vec3;
      readonly color: string;
      readonly glow?: string;
    }
  | {
      /** A pill: a cylinder with round ends, upright along y unless turned. */
      readonly shape: "capsule";
      readonly radius: number;
      /** Length of the straight middle, not counting the round ends. */
      readonly length: number;
      readonly at: Vec3;
      readonly color: string;
      readonly turn?: Vec3;
      readonly glow?: string;
    }
  | {
      /** A ring, lying in the x-y plane (facing +z) unless turned. */
      readonly shape: "torus";
      /** From the ring's centre to the middle of its tube. */
      readonly radius: number;
      /** Thickness of the tube (its radius). */
      readonly tube: number;
      readonly at: Vec3;
      readonly color: string;
      readonly turn?: Vec3;
      readonly glow?: string;
    }
  | {
      /** A slice of something round, lying flat: its point is at `at`, and it widens towards +x unless turned. Its edges are rounded by `round`. */
      readonly shape: "slice";
      readonly radius: number;
      readonly height: number;
      /** How wide it opens, in degrees. */
      readonly angle: number;
      readonly round: number;
      readonly at: Vec3;
      readonly color: string;
      readonly turn?: Vec3;
      readonly glow?: string;
    }
  | CushionPart
  | PipingPart
  | JoinedPart
  | BowlPart
  | PipePart
  | ClothPart;

/** A point on the floor plan: [x, z]. */
export type FloorPoint = readonly [x: number, z: number];

/** A room's patch of floor: from one x to another, and one z to another. */
export interface RoomSpec {
  readonly x: readonly [from: number, to: number];
  readonly z: readonly [from: number, to: number];
  readonly floorColor: string;
}

/** A straight wall on the floor plan, with gaps for doorways. */
export interface WallSpec {
  readonly from: FloorPoint;
  readonly to: FloorPoint;
  readonly height: number;
  /** Doorways: `at` is the distance from `from` to the doorway's centre. */
  readonly doors?: readonly { readonly at: number; readonly width: number }[];
}

/**
 * A movable piece of a character or of furniture: parts around a pivot (a joint), turned
 * `turn` degrees around x, y and z, with smaller pieces hanging off it.
 * `pivot` is measured from the parent's pivot (or the character's feet, or the furniture's origin); the
 * parts are measured from this pivot. Code finds pieces by `name` to move them
 * (Kimi's wings, Mando's legs when he sits).
 */
export interface PartGroup {
  readonly name: string;
  readonly pivot: Vec3;
  readonly turn?: Vec3;
  readonly parts: readonly Part[];
  readonly children?: readonly PartGroup[];
}

/**
 * A piece of furniture's switchable piece (a TV's screen, a fridge's door),
 * and what being on means for it:
 * - "show": it's there only while it's on;
 * - "glow": its parts with a `glow` light up; dark while off;
 * - "hinge": it swings to `openAngle` degrees about the upright axis;
 * - "grow": its parts appear one after another, the more it's on;
 * - "always": it's simply there, unless one of his gags needs it out of sight.
 * Every other piece starts off. `from` keeps it off until its reaction is on by
 * at least that much. `light` is light it throws on what's around it
 * while it's on: from `at` (measured like its parts), reaching `reach` metres.
 */
export interface FurniturePiece extends PartGroup {
  readonly on: "show" | "glow" | "hinge" | "grow" | "always";
  readonly from?: number;
  readonly openAngle?: number;
  /**
   * For one that's there only while it's on: it grows to its full size as it
   * comes, and shrinks away as it goes, over this many seconds (`goesIn`, if
   * it goes quicker than it comes). It grows out from the point `from`
   * (measured like its parts), and only `along` the ways marked 1
   * ([x, y, z]). `billows`: half way there it's this much taller than it will
   * be (0.5: half as tall again), like a sheet with air under it. Left out:
   * it comes and goes at once.
   */
  readonly comes?: { readonly seconds: number; readonly goesIn?: number; readonly from: Vec3; readonly along: Vec3; readonly billows?: number };
  /** While it's on, its cloth rises and sinks as he breathes (his blanket). */
  readonly breathes?: boolean;
  readonly light?: { readonly at: Vec3; readonly color: string; readonly intensity: number; readonly reach: number };
}

/**
 * One piece of furniture: rounded parts around its own origin, placed at `at`
 * on the floor plan and turned `turn` degrees around the upright axis. Parts
 * are measured from the room's floor, so a part at y 0.4 sits 0.4 m up.
 */
export interface FurnitureSpec {
  readonly name: string;
  readonly room: Room;
  readonly at: FloorPoint;
  /**
   * The piece it sits on (a stove on the counter, a TV on its stand). Left
   * out, it stands on the floor. A test checks each piece really touches
   * what holds it up.
   */
  readonly restsOn?: string;
  /** It hangs on a wall, or stands on top of one, instead (a window, a lamp). */
  readonly onWall?: boolean;
  readonly turn?: number;
  readonly parts: readonly Part[];
  /** The pieces that can be switched on (by the reactions, below). */
  readonly pieces?: readonly FurniturePiece[];
}

/**
 * How one of Mando's needs is coloured in the display along the top: good, then
 * "warning" once he starts to feel it, then "bad". The lines are the design's
 * thresholds (docs/design/needs-and-actions.md, the Thresholds column), so a
 * bar changes colour when his prompt starts to describe the feeling. They're
 * copied here because the viewer can't read the simulation's dials: if the
 * design's thresholds change, change them here too. Strict, like the design:
 * "below 40" means under 40.
 */
export interface NeedBandSpec {
  /** What the bar is called. */
  readonly label: string;
  /** False for hunger, cleanliness and energy (100 = satisfied); true for boredom (100 = unbearable). */
  readonly highIsBad: boolean;
  /** Past this line it's a warning: below it, or above it if high is bad. */
  readonly warning: number;
  /** Past this line it's bad; null if the design has no second line. */
  readonly bad: number | null;
  /** The design's word for each, shown beside the number so colour is never the only sign. */
  readonly words: { readonly warning: string; readonly bad: string };
  /**
   * Only boredom has a third line ("unbearable above 90"): past it the word
   * changes, but the colour stays bad.
   */
  readonly worst?: { readonly above: number; readonly word: string };
}

// ---------------------------------------------------------------------------
// The apartment (docs/design/premise-and-world.md: four rooms). A dollhouse
// seen from the front right: 11 m wide (x −5.5 to 5.5), 8 m deep (z −4 at
// the back to 4 at the front). Layout and reasons in
// packages/viewer/plans/2026-12-11-viewer-step-3-apartment.md, as moved so that
// Mando faces the camera at whatever he does (2026-12-12-viewer-looks-mando.md).

const ROOMS: Readonly<Record<Room, RoomSpec>> = {
  bedroom: { x: [-5.5, -1], z: [-4, 1], floorColor: "#EADCF0" },
  bathroom: { x: [-5.5, -1], z: [1, 4], floorColor: "#D9ECF1" },
  kitchen: { x: [-1, 5.5], z: [-4, -1.5], floorColor: "#DDEBDC" },
  livingArea: { x: [-1, 5.5], z: [-1.5, 4], floorColor: "#F3E4D2" },
};

/** Wall heights: the back and left walls are full, just over the tallest furniture (lower walls leave the home more of the window); inside walls are low enough to see over; the cut-away front and right are a rim. */
const WALL_HEIGHT = { full: 2.1, half: 1, rim: 0.3 };

const WALLS: readonly WallSpec[] = [
  { from: [-5.5, -4], to: [5.5, -4], height: WALL_HEIGHT.full },
  { from: [-5.5, -4], to: [-5.5, 4], height: WALL_HEIGHT.full },
  // Bedroom | bathroom, with the bathroom door.
  { from: [-5.5, 1], to: [-1, 1], height: WALL_HEIGHT.half, doors: [{ at: 3.3, width: 0.9 }] },
  // Bedroom and bathroom | kitchen and living area, with the bedroom door into the living area.
  { from: [-1, -4], to: [-1, 4], height: WALL_HEIGHT.half, doors: [{ at: 3.75, width: 1.0 }] },
  // The cut-away front and right; the front door stands in the right one.
  { from: [-5.5, 4], to: [5.5, 4], height: WALL_HEIGHT.rim },
  { from: [5.5, -4], to: [5.5, 4], height: WALL_HEIGHT.rim, doors: [{ at: 6.6, width: 1.1 }] },
];

/** Colours shared by several pieces of furniture. */
const WOOD = { light: "#E0BE98", mid: "#C9A27E", dark: "#B88F6B" };
const PORCELAIN = "#FFFFFF";
const METAL = "#BFC7CC";
/** Taps, the shower, knobs and the lamps' stands. */
const BRASS = "#F2C14E";
const GADGET = "#4A4A5A";
/** His instant noodles: the cup, its coloured band and foil lid, the noodles and the soup under them. */
const NOODLES = { cup: "#FFF6E8", band: "#E0603A", lid: "#F4F1EA", noodle: "#FFE08A", soup: "#E9B64A" };
/** A heap of curly noodles, as a ring of small loops round one in the middle: `height` above the pivot, each loop's tube `thick` (its radius), in metres. */
const noodleCurls = (height: number, thick: number): Part[] =>
  [[0, 0], [0.06, 0], [-0.03, 0.052], [-0.03, -0.052]].map(([x, z]): Part => ({ shape: "torus", radius: 0.035, tube: thick, at: [x!, height, z!], turn: [90, 0, 0], color: NOODLES.noodle }));
const BLANKET = "#9DB7E0";
/** Its other side, where the top is folded over. */
const BLANKET_FOLD = "#BFD1EF";
/**
 * What lifts it while he sleeps: him, on his back, as measured from his model.
 * The blanket's own thickness comes on top, so he never pokes through (a test
 * checks). Places are from the middle of the bed, z towards his
 * feet; heights are over the mattress.
 */
const UNDER_BLANKET: readonly ClothBump[] = [
  // His belly, and his right claws on it. They rise as he breathes in.
  { at: [0, 0.15], reach: [0.46, 0.6], height: 0.39, breath: 0.08 },
  { at: [-0.22, 0.2], reach: [0.5, 0.45], height: 0.41, breath: 0.08 },
  // His legs.
  { at: [0, 0.5], reach: [0.45, 0.53], height: 0.26 },
  // His feet, toes up.
  { at: [-0.13, 0.82], reach: [0.28, 0.21], height: 0.32 },
  { at: [0.13, 0.82], reach: [0.28, 0.21], height: 0.32 },
];
/** His blanket when it's pulled up over him, and his pillow: pieces of the bed, and the same ones move in his gags in bed. Each is measured from the middle of the bed. */
const BLANKET_OVER_HIM = {
  pivot: [0, 0.55, 0],
  parts: [
    { shape: "cloth", size: [1.58, 0.07, 0.97], corner: 0.08, bumps: UNDER_BLANKET, at: [0, 0, 0.545], color: BLANKET },
    { shape: "cloth", size: [1.6, 0.06, 0.2], corner: 0.08, bumps: UNDER_BLANKET, at: [0, 0.04, 0.14], color: BLANKET_FOLD },
  ],
} as const satisfies Omit<PartGroup, "name">;
/** The same blanket when he's not under it, and its fold: as wide as these, in their colours. */
const [DUVET, DUVET_FOLD] = BLANKET_OVER_HIM.parts;
const PILLOW = {
  pivot: [0, 0.58, -0.72],
  parts: [{ shape: "box", size: [0.9, 0.16, 0.4], round: 0.08, at: [0, 0, 0], color: PORCELAIN }],
} as const satisfies Omit<PartGroup, "name">;
/** His moving boxes, and the tape round them. */
const CARDBOARD = { box: "#C9A27A", tape: "#B88F6B" };
/** His couch: its frame, its arms, its cushions and the cord sewn round them. */
const COUCH = { frame: "#7FB3AE", arm: "#74A8A3", cushion: "#9CCBC4", cord: "#D3EBE4" };
/** Leaves. */
const LEAF = { light: "#4FA37A", dark: "#3F8A66" };
const FRIDGE = { shell: "#BFE0E6", line: "#A9CDD4", panel: "#CDE8EC" };
/** Kimi's own blue, on things of hers too. */
const KIMI_BLUE = "#5C7FE8";
/** The meal she preps: a box of food with her blue lid, on or still beside it. */
const MEAL_BOX: readonly Part[] = [{ shape: "box", size: [0.3, 0.1, 0.2], round: 0.03, at: [0, 0.05, 0], color: "#FFF6E8" }];
const MEAL_OPEN: readonly Part[] = [
  ...MEAL_BOX,
  { shape: "sphere", radius: 0.07, stretch: [1, 0.6, 1], at: [-0.07, 0.1, 0], color: "#E9A93A" },
  { shape: "sphere", radius: 0.06, stretch: [1, 0.7, 1], at: [0.05, 0.1, 0.03], color: "#4FA37A" },
  { shape: "sphere", radius: 0.045, at: [0.08, 0.1, -0.04], color: "#E0603A" },
];
const MEAL_SHUT: readonly Part[] = [...MEAL_BOX, { shape: "box", size: [0.32, 0.045, 0.22], round: 0.018, at: [0, 0.115, 0], color: KIMI_BLUE }];

/** Four rounded legs under a table top, `x` and `z` out from the middle. */
function legs(x: number, z: number, height: number, radius: number, color: string): Part[] {
  return [
    [x, z],
    [-x, z],
    [x, -z],
    [-x, -z],
  ].map(([legX, legZ]) => ({
    shape: "cylinder",
    radius,
    height,
    at: [legX!, height / 2, legZ!],
    color,
  }));
}

/** Parts drawn as one, each in its own colour. `at` is what they're measured from; left out, the piece's own origin. */
const joined = (parts: readonly Part[], at: Vec3 = [0, 0, 0], turn: Vec3 = [0, 0, 0]): Part => ({ shape: "joined", parts, at, turn, color: "#FFFFFF" });

/** A puffed cushion with a cord round its edge. `thick` is the cord's radius. */
const pipedCushion = (cushion: Omit<CushionPart, "shape">, cord: string, thick: number): Part =>
  joined([
    { shape: "cushion", ...cushion },
    { shape: "piping", size: [cushion.size[0] - thick, 0, cushion.size[2] - thick], corner: cushion.corner, tube: thick, at: cushion.at, turn: cushion.turn ?? [0, 0, 0], color: cord },
  ]);

/** A stool: a round padded seat on three legs that lean out, with a ring between them. `top` is how high the seat is. */
function stool(top: number, at: Vec3): Part {
  const [under, out] = [top - 0.1, 0.15];
  return joined(
    [
      { shape: "cushion", size: [0.42, 0.12, 0.42], corner: 1, puff: 0.5, at: [0, top - 0.06, 0], color: "#E8A87C" },
      { shape: "piping", size: [0.41, 0, 0.41], corner: 1, tube: 0.014, at: [0, top - 0.06, 0], color: "#F6CDAF" },
      { shape: "cylinder", radius: 0.15, height: 0.04, at: [0, under, 0], color: WOOD.mid },
      // Its feet end on the floor: the round end of a leg is as far up as it's thick.
      ...[30, 150, 270].map((turn): Part => {
        const [x, z] = [Math.sin(degrees(turn)), Math.cos(degrees(turn))];
        return { shape: "pipe", radius: 0.032, path: [[x * 0.07, under, z * 0.07], [x * out, 0.032, z * out]], at: [0, 0, 0], color: WOOD.mid };
      }),
      { shape: "torus", radius: 0.115, tube: 0.015, at: [0, 0.19, 0], turn: [90, 0, 0], color: WOOD.dark },
    ],
    at,
  );
}

/** His laptop, open: its screen, and the little light on the back of its lid, shine in this colour. */
const laptop = (glow: string): Part[] => [
  { shape: "box", size: [0.36, 0.024, 0.22], round: 0.011, at: [0, 0.012, 0.02], color: "#D5DADF" },
  { shape: "box", size: [0.3, 0.008, 0.11], round: 0.004, at: [0, 0.026, 0.01], color: GADGET },
  { shape: "box", size: [0.36, 0.25, 0.02], round: 0.01, at: [0, 0.14, -0.12], turn: [-14, 0, 0], color: "#D5DADF" },
  { shape: "box", size: [0.32, 0.2, 0.012], round: 0.005, at: [0, 0.142, -0.109], turn: [-14, 0, 0], color: "#2E3A55", glow },
  { shape: "sphere", radius: 0.035, stretch: [1, 1, 0.25], at: [0, 0.14, -0.132], color: PORCELAIN, glow },
];
/** Where it stands on the desk, only there while it's in use; and the light it gives. */
const LAPTOP_ON_DESK = { pivot: vec3(0, 0.77, 0.17), on: "show" } as const;
const LAPTOP_LIGHT = { at: vec3(0, 0.26, -0.09), intensity: 0.35, reach: 1.6 };

/** A lamp's shade: a round dome, open underneath, that lights up. It hangs round [0, 0, 0]. */
const lampShade = (width: number, height: number): Part => ({ shape: "bowl", size: [width, height, width], wall: 0.022, curve: width * 0.27, at: [0, 0, 0], turn: [180, 0, 0], color: "#FFE3D3", glow: "#FFE3D3" });

/** A leaf: thin and oval, its stalk end at `from`, `long` metres, leaning `lean` degrees out from straight up, towards `turn` degrees round the plant. */
function leaf(from: Vec3, long: number, wide: number, lean: number, turn: number, color: string): Part {
  const [out, up] = [Math.sin(degrees(lean)) * (long / 2), Math.cos(degrees(lean)) * (long / 2)];
  // Turned about x only as it leans, and then round: so each is laid out along its own z first.
  return joined([{ shape: "cushion", size: [wide, 0.035, long], corner: 0.9, puff: 1, at: [0, up, out], turn: [lean - 90, 0, 0], color }], from, [0, turn, 0]);
}

/** A picture in a round-cornered frame, hung flat: `parts` are what's on it, in front of its paper. Measured from its middle; it faces +z. */
const picture = (at: Vec3, [width, height]: readonly [number, number], frame: string, paper: string, parts: readonly Part[]): Part =>
  joined(
    [
      { shape: "bowl", size: [width, 0.05, height], corner: 0.07, wall: 0.035, curve: 0.005, at: [0, 0, 0], turn: [90, 0, 0], color: frame },
      { shape: "box", size: [width - 0.06, 0.02, height - 0.06], round: 0.008, corner: 0.045, at: [0, 0, 0.004], turn: [90, 0, 0], color: paper },
      ...parts,
    ],
    at,
  );

/** A plate: a wide, shallow bowl with a rim. `at` is the middle of it. */
const plate = (at: Vec3, color: string): Part => ({ shape: "bowl", size: [0.29, 0.034, 0.29], wall: 0.012, curve: 0.07, at, color });

/** The front of a drawer, [width, height], standing a little proud of the piece it's in, and its brass knob. `at` is the middle of it; it faces +z. */
function drawer([x, y, z]: Vec3, [width, height]: readonly [number, number]): Part[] {
  return [
    { shape: "box", size: [width, height, 0.04], round: 0.018, at: [x, y, z], color: WOOD.light },
    { shape: "sphere", radius: 0.028, at: [x, y, z + 0.035], color: BRASS },
  ];
}

/** A kitchen cupboard standing on the floor, from one x to another, with a handle near its top on the side of the audience. */
function cupboard(from: number, to: number, height: number): Part[] {
  const middle = (from + to) / 2;
  return [
    { shape: "box", size: [to - from, height, 0.62], round: 0.05, at: [middle, height / 2, 0], color: "#F3E6D3" },
    { shape: "capsule", radius: 0.02, length: 0.14, at: [middle, height - 0.13, 0.325], turn: [0, 0, 90], color: WOOD.mid },
  ];
}

/**
 * His mess: each heap lies there while `apartment.mess` is at its level or
 * more. They're off every way he walks (a test checks), so he never goes
 * round them. The mock day runs from 6 to 24, and the world calls it "messy"
 * above 50 and "filthy" above 80.
 */
interface MessHeap {
  readonly name: string;
  /** The mess it shows at, out of 100. */
  readonly level: number;
  readonly room: Room;
  readonly at: FloorPoint;
  readonly turn?: number;
  readonly restsOn?: string;
  /** How high what it lies on is: 0 = the floor. */
  readonly height?: number;
  /** Measured from where it lies. */
  readonly parts: readonly Part[];
}
const MESS: readonly MessHeap[] = [
  {
    // Dirty plates, a red mug on top, beside the sink.
    name: "messDishes",
    level: 8,
    room: "kitchen",
    at: [2.24, -1.97],
    restsOn: "counter",
    height: 0.7,
    parts: [
      plate([0, 0.017, 0], "#E9DCC4"),
      plate([0.02, 0.047, 0.01], "#BFD7EA"),
      plate([-0.02, 0.077, 0], "#E9DCC4"),
      { shape: "bowl", size: [0.13, 0.13, 0.13], wall: 0.014, curve: 0.015, at: [0, 0.15, 0], turn: [0, 0, 8], color: "#E0603A" },
      { shape: "capsule", radius: 0.012, length: 0.2, at: [0.12, 0.14, 0.03], turn: [0, 0, 60], color: METAL },
    ],
  },
  {
    // A takeout box of noodles, open, chopsticks still in it, and the lid of another.
    name: "messTakeout",
    level: 14,
    room: "livingArea",
    at: [1.64, 1.95],
    turn: 20,
    restsOn: "rug",
    height: 0.03,
    parts: [
      { shape: "box", size: [0.24, 0.15, 0.2], at: [0, 0.075, 0], color: "#FFF8EE" },
      { shape: "box", size: [0.25, 0.05, 0.21], at: [0, 0.075, 0], color: "#E0603A" },
      { shape: "box", size: [0.24, 0.02, 0.2], round: 0.008, at: [0, 0.23, -0.15], turn: [60, 0, 0], color: "#FFF8EE" },
      { shape: "sphere", radius: 0.1, stretch: [1, 0.4, 0.8], at: [0, 0.15, 0], color: "#F2C14E" },
      { shape: "capsule", radius: 0.009, length: 0.26, at: [0.08, 0.24, 0.03], turn: [10, 0, -50], color: WOOD.dark },
      { shape: "capsule", radius: 0.009, length: 0.26, at: [0.08, 0.23, 0.06], turn: [18, 0, -56], color: WOOD.dark },
      { shape: "box", size: [0.3, 0.02, 0.16], round: 0.008, at: [0.28, 0.01, 0.12], turn: [0, 25, 0], color: "#FFF6E8" },
    ],
  },
  {
    // A teal shirt dropped on the floor, his kind: flat, with short sleeves, a flower on it and a fold across it.
    name: "messShirt",
    level: 20,
    room: "bedroom",
    at: [-4.55, -0.75],
    turn: 25,
    parts: [
      { shape: "box", size: [0.42, 0.07, 0.5], round: 0.03, at: [0, 0.035, 0.05], color: "#3E8E9B" },
      { shape: "box", size: [0.26, 0.065, 0.2], round: 0.03, at: [0.27, 0.035, -0.07], turn: [0, -35, 0], color: "#3E8E9B" },
      { shape: "box", size: [0.26, 0.065, 0.2], round: 0.03, at: [-0.27, 0.035, -0.07], turn: [0, 35, 0], color: "#3E8E9B" },
      { shape: "torus", radius: 0.09, tube: 0.02, at: [0, 0.065, -0.14], turn: [90, 0, 0], color: "#9CCBC4" },
      { shape: "capsule", radius: 0.05, length: 0.3, at: [0.02, 0.06, 0.2], turn: [0, 15, 90], color: "#3E8E9B" },
      { shape: "sphere", radius: 0.05, stretch: [1, 0.4, 1], at: [0.1, 0.075, 0.04], color: "#FFE3D3" },
    ],
  },
  {
    // Three cans by the couch, one knocked over.
    name: "messCans",
    level: 27,
    room: "livingArea",
    at: [0.4, 3.3],
    parts: [
      { shape: "cylinder", radius: 0.06, height: 0.17, at: [0, 0.085, 0], color: "#E0603A" },
      { shape: "cylinder", radius: 0.06, height: 0.17, at: [0.26, 0.06, 0.08], turn: [0, 35, 90], color: "#4FA37A" },
      { shape: "cylinder", radius: 0.06, height: 0.17, at: [-0.2, 0.085, 0.12], color: "#F2C14E" },
    ],
  },
  {
    // A pink towel by the shower, half folded over, with white stripes at its ends.
    name: "messTowel",
    level: 36,
    room: "bathroom",
    at: [-3.9, 1.4],
    turn: 15,
    parts: [
      { shape: "box", size: [0.6, 0.05, 0.34], round: 0.022, at: [0, 0.025, 0], color: "#F7C6D9" },
      { shape: "box", size: [0.07, 0.054, 0.344], round: 0.022, at: [0.21, 0.027, 0], color: "#FFF6E8" },
      { shape: "box", size: [0.34, 0.06, 0.33], round: 0.028, at: [-0.14, 0.075, 0.05], turn: [0, 22, 0], color: "#F3B3CC" },
      { shape: "box", size: [0.05, 0.064, 0.334], round: 0.026, at: [-0.05, 0.077, 0.015], turn: [0, 22, 0], color: "#FFF6E8" },
    ],
  },
  {
    // A pizza box, open, the pizza still in it. Left of where Kimi cleans, so its lid never hides her.
    name: "messPizza",
    level: 48,
    room: "livingArea",
    at: [1.3, 3.6],
    turn: 15,
    parts: [
      { shape: "box", size: [0.46, 0.05, 0.46], round: 0.015, at: [0, 0.025, 0], color: "#D9B98C" },
      { shape: "box", size: [0.46, 0.04, 0.46], round: 0.012, at: [0, 0.255, -0.33], turn: [65, 0, 0], color: "#D9B98C" },
      { shape: "cylinder", radius: 0.19, height: 0.02, at: [0, 0.06, 0], color: "#F2C14E" },
      { shape: "sphere", radius: 0.03, stretch: [1, 0.4, 1], at: [0.06, 0.075, 0.05], color: "#E0603A" },
      { shape: "sphere", radius: 0.03, stretch: [1, 0.4, 1], at: [-0.07, 0.075, -0.03], color: "#E0603A" },
    ],
  },
  {
    // Laundry in a heap by the bed: khaki shorts with their legs sprawled, a coral shirt thrown over them with its sleeves out, a teal shirt half under it all, and a sock. Flat cloth, not round lumps.
    name: "messLaundry",
    level: 62,
    room: "bedroom",
    at: [-4.97, -1.5],
    parts: [
      { shape: "box", size: [0.46, 0.1, 0.4], round: 0.045, at: [-0.14, 0.05, 0.12], turn: [0, 25, 0], color: "#3E8E9B" },
      { shape: "box", size: [0.22, 0.08, 0.17], round: 0.035, at: [-0.38, 0.04, 0.3], turn: [0, -30, 0], color: "#3E8E9B" },
      { shape: "box", size: [0.4, 0.12, 0.26], round: 0.05, at: [0.08, 0.13, -0.08], turn: [0, -15, 6], color: "#D9C7A0" },
      { shape: "box", size: [0.2, 0.1, 0.34], round: 0.045, at: [0.06, 0.1, 0.16], turn: [14, 12, 0], color: "#D9C7A0" },
      { shape: "box", size: [0.2, 0.1, 0.34], round: 0.045, at: [0.28, 0.09, 0.1], turn: [14, 38, 0], color: "#D9C7A0" },
      { shape: "box", size: [0.36, 0.1, 0.36], round: 0.045, at: [-0.06, 0.2, -0.04], turn: [8, 35, -6], color: "#F28C5B" },
      { shape: "box", size: [0.22, 0.08, 0.16], round: 0.035, at: [0.15, 0.16, 0.06], turn: [0, 10, -22], color: "#F28C5B" },
      { shape: "box", size: [0.22, 0.08, 0.16], round: 0.035, at: [-0.16, 0.16, 0.15], turn: [0, 75, -22], color: "#F28C5B" },
      // The sock: its leg, and its foot.
      { shape: "capsule", radius: 0.045, length: 0.14, at: [0.36, 0.045, 0.34], turn: [0, 50, 90], color: "#FFF8F0" },
      { shape: "capsule", radius: 0.045, length: 0.07, at: [0.45, 0.045, 0.31], turn: [0, -30, 90], color: "#FFF8F0" },
    ],
  },
  {
    // A full rubbish bag: slumped, gathered to a narrow neck, tied, and its open top spread out above the knot, with a can and a carton that didn't fit. Two ears on top made it an animal; round and dark, it was a cartoon bomb.
    name: "messBag",
    level: 78,
    room: "kitchen",
    at: [5.2, -2.85],
    parts: [
      { shape: "sphere", radius: 0.29, stretch: [1, 0.62, 0.95], at: [0, 0.17, 0], color: "#8C98A6" },
      { shape: "sphere", radius: 0.2, stretch: [1, 0.95, 1], at: [0.02, 0.3, 0], color: "#8C98A6" },
      { shape: "cylinder", radius: 0.06, height: 0.12, at: [0.03, 0.49, 0], color: "#8C98A6" },
      { shape: "cylinder", radius: 0.075, height: 0.035, at: [0.03, 0.49, 0], color: "#F2C14E" },
      // Its open top, in folds all round.
      ...[0, 72, 144, 216, 288].map((turn): Part => {
        const [x, z] = [Math.sin(degrees(turn)), Math.cos(degrees(turn))];
        return { shape: "sphere", radius: 0.07, stretch: [1, 0.75, 1], at: [0.03 + x * 0.06, 0.565, z * 0.06], color: "#A3AEBA" };
      }),
      { shape: "cylinder", radius: 0.055, height: 0.15, at: [-0.34, 0.055, 0.2], turn: [0, 35, 90], color: "#E0603A" },
      { shape: "box", size: [0.2, 0.13, 0.16], round: 0.012, at: [-0.3, 0.065, -0.08], turn: [0, 20, 0], color: "#FFF8EE" },
    ],
  },
];

/** The neon sign: how wide and tall it is, where its middle is along the wall, and how high up from the floor. The window's sill starts at 1.8. */
const NEON_SIGN = { size: [2.36, 0.88] as readonly [width: number, height: number], x: 0.48, up: 1.4 };
/** The colours of its two lines, each with the pale middle of its tubes. The banner when the rent is taken has them too. */
const NEON = { pink: { color: "#FF5FA2", core: "#FFDDEA" }, cyan: { color: "#4FD8E8", core: "#DDF8FC" } };

/** The rug's colours: its edge, its middle, and a darker one for the side nobody is meant to see. */
const RUG = { edge: "#E8A48C", middle: "#F8DDD0", under: "#DB9583" };
/** The rug: a dark edge all round, and a band across each end. */
const WHOLE_RUG: readonly Part[] = [
  { shape: "box", size: [3, 0.026, 2], round: 0.013, corner: 0.3, at: [0, 0.013, 0], color: RUG.edge },
  { shape: "box", size: [2.8, 0.03, 1.8], round: 0.01, corner: 0.22, at: [0, 0.015, 0], color: RUG.middle },
  ...[-1.12, 1.12].map((x): Part => ({ shape: "box", size: [0.12, 0.008, 1.8], round: 0.004, at: [x, 0.027, 0], color: RUG.edge })),
];

const FURNITURE: readonly FurnitureSpec[] = [
  // --- Living area -------------------------------------------------------
  {
    name: "rug",
    room: "livingArea",
    at: [1.5, 1.7],
    parts: [],
    // A piece of its own, so that the gag where he lifts a corner can put one without that corner in its place.
    pieces: [{ name: "whole", pivot: [0, 0, 0], parts: WHOLE_RUG, on: "always" }],
  },
  {
    // Its back against the low wall to the bathroom, facing across the room (+x): he sits side-on to the camera, never with his back to it.
    name: "couch",
    room: "livingArea",
    at: [-0.33, 1.75],
    turn: -85,
    parts: [
      // The frame, on four short feet, with a padded front edge.
      joined([
        { shape: "box", size: [2.3, 0.32, 0.93], round: 0.12, at: [0, 0.24, 0.01], color: COUCH.frame },
        ...[[1.1, 0.34], [-1.1, 0.34], [1.1, -0.34], [-1.1, -0.34]].map(([x, z]): Part => ({ shape: "cylinder", radius: 0.06, height: 0.14, at: [x!, 0.07, z!], color: WOOD.dark })),
      ]),
      { shape: "box", size: [2.3, 0.62, 0.22], round: 0.1, at: [0, 0.56, 0.365], color: COUCH.frame },
      // Two rolled arms, each with a round button on its front.
      ...[-1.15, 1.15].map((x) =>
        joined(
          [
            { shape: "box", size: [0.22, 0.5, 0.91], round: 0.09, at: [0, 0.34, 0], color: COUCH.arm },
            { shape: "cylinder", radius: 0.15, height: 0.95, at: [0, 0.575, 0], turn: [90, 0, 0], color: COUCH.arm },
            { shape: "cylinder", radius: 0.085, height: 0.03, at: [0, 0.575, -0.475], turn: [90, 0, 0], color: COUCH.cord },
          ],
          [x, 0, 0],
        ),
      ),
      // Two cushions to sit on, and two to lean on, no further forward than his back.
      ...[-0.5, 0.5].map((x) => pipedCushion({ size: [1, 0.2, 0.74], corner: 0.22, puff: 0.35, at: [x, 0.475, -0.1], color: COUCH.cushion }, COUCH.cord, 0.016)),
      ...[-0.5, 0.5].map((x) => pipedCushion({ size: [0.98, 0.21, 0.38], corner: 0.28, puff: 0.5, at: [x, 0.71, 0.265], turn: [90, 0, 0], color: COUCH.cushion }, COUCH.cord, 0.016)),
    ],
  },
  {
    name: "coffeeTable",
    room: "livingArea",
    at: [1.22, 1.85],
    turn: 95,
    parts: [
      { shape: "box", size: [1.1, 0.12, 0.6], round: 0.05, corner: 0.2, at: [0, 0.4, 0], color: WOOD.light },
      ...legs(0.42, 0.18, 0.34, 0.05, WOOD.mid),
    ],
  },
  {
    name: "tvStand",
    room: "livingArea",
    at: [4.05, -1.08],
    turn: -14,
    // On two feet, with two drawers.
    parts: [
      { shape: "box", size: [1.6, 0.29, 0.45], round: 0.07, at: [0, 0.215, 0], color: WOOD.mid },
      ...[-0.6, 0.6].map((x): Part => ({ shape: "box", size: [0.1, 0.14, 0.36], round: 0.04, at: [x, 0.07, 0], color: WOOD.dark })),
      ...[-0.36, 0.36].flatMap((x) => drawer([x, 0.215, 0.225], [0.66, 0.17])),
    ],
  },
  {
    // Turned a little to the couch, and still to the camera, so the audience sees what's on.
    name: "tv",
    room: "livingArea",
    at: [4.05, -1.11],
    turn: -14,
    restsOn: "tvStand",
    parts: [
      // On two splayed feet, its back puffed out, with a brass button under the screen.
      joined([
        { shape: "box", size: [1.5, 0.1, 0.88], round: 0.045, corner: 0.13, at: [0, 0.86, 0], turn: [90, 0, 0], color: GADGET },
        { shape: "cushion", size: [1.2, 0.2, 0.62], corner: 0.4, puff: 0.6, at: [0, 0.84, -0.04], turn: [90, 0, 0], color: "#5E5E70" },
        ...[-1, 1].flatMap((side): Part[] => [
          { shape: "pipe", radius: 0.028, path: [[side * 0.36, 0.47, 0], [side * 0.44, 0.388, 0.085]], at: [0, 0, 0], color: WOOD.light },
          { shape: "pipe", radius: 0.028, path: [[side * 0.36, 0.47, 0], [side * 0.44, 0.388, -0.085]], at: [0, 0, 0], color: WOOD.light },
        ]),
        { shape: "sphere", radius: 0.017, at: [0.6, 0.455, 0.045], color: BRASS },
      ]),
    ],
    pieces: [
      {
        // Dark unless he watches or plays; then it shows a moving picture and lights the room in its colours.
        name: "screen",
        pivot: [0, 0.86, 0.05],
        parts: [{ shape: "box", size: [1.36, 0.74, 0.02], round: 0.01, at: [0, 0, 0], color: "#262B3A", glow: "#FFFFFF" }],
        on: "glow",
        light: { at: [0, 0, 0.5], color: "#FFFFFF", intensity: 3, reach: 4 },
      },
    ],
  },
  {
    // Stands in the gap in the right-hand rim. Its origin is the hinge (the
    // back edge), so turning it swings the door open, out of the camera's way.
    name: "frontDoor",
    room: "livingArea",
    at: [5.42, 2.1],
    parts: [
      { shape: "box", size: [0.08, 2.1, 1], round: 0.04, at: [0, 1.05, 0.5], color: "#E8A87C" },
      // On both sides at once, as each goes right through it: a panel, a round window and its frame, and the knob.
      { shape: "box", size: [0.1, 0.78, 0.68], round: 0.045, at: [0, 0.56, 0.5], color: "#F0BB93" },
      { shape: "cylinder", radius: 0.19, height: 0.09, at: [0, 1.55, 0.5], turn: [0, 0, 90], color: "#BFE3F2" },
      { shape: "torus", radius: 0.2, tube: 0.05, at: [0, 1.55, 0.5], turn: [0, 90, 0], color: "#F0BB93" },
      { shape: "capsule", radius: 0.045, length: 0.088, at: [-0.012, 1.05, 0.88], turn: [0, 0, 90], color: BRASS },
    ],
  },
  // --- Kitchen ---------------------------------------------------------------
  {
    // An island: he stands behind it, so he cooks and washes up facing the
    // camera. Low enough to see his hands over it. A row of cupboards, each
    // a block of its own so a soft groove shows between them, with a gap in
    // the row for the sink.
    name: "counter",
    room: "kitchen",
    at: [0.95, -1.95],
    parts: [
      { shape: "box", size: [2, 0.06, 0.68], round: 0.03, at: [-0.55, 0.67, 0], color: "#D9C7A0" },
      { shape: "box", size: [0.4, 0.06, 0.68], round: 0.03, at: [1.35, 0.67, 0], color: "#D9C7A0" },
      // Each cupboard, from one x to another, and its handle.
      ...[[-1.5, -1.17], [-0.33, 0.45], [1.15, 1.5]].flatMap(([from, to]) => cupboard(from!, to!, 0.65)),
      // The oven, under the stove: a white front with a dark window, a long handle and a row of knobs.
      { shape: "box", size: [0.84, 0.65, 0.64], round: 0.05, at: [-0.75, 0.325, 0], color: PORCELAIN },
      { shape: "box", size: [0.6, 0.27, 0.03], round: 0.014, corner: 0.06, at: [-0.75, 0.23, 0.315], color: GADGET },
      { shape: "capsule", radius: 0.022, length: 0.5, at: [-0.75, 0.43, 0.34], turn: [0, 0, 90], color: METAL },
      ...[-0.24, -0.08, 0.08, 0.24].map((x): Part => ({ shape: "cylinder", radius: 0.035, height: 0.04, at: [-0.75 + x, 0.54, 0.33], turn: [90, 0, 0], color: GADGET })),
    ],
  },
  {
    // Sits on the counter top, turned to him.
    name: "stove",
    room: "kitchen",
    at: [0.2, -1.95],
    turn: 180,
    restsOn: "counter",
    parts: [
      { shape: "box", size: [0.84, 0.03, 0.6], round: 0.014, corner: 0.07, at: [0, 0.715, 0], color: PORCELAIN },
      { shape: "cylinder", radius: 0.11, height: 0.02, at: [-0.2, 0.735, -0.13], color: "#3A3640" },
      { shape: "cylinder", radius: 0.09, height: 0.02, at: [0.2, 0.735, -0.14], color: "#3A3640" },
      { shape: "cylinder", radius: 0.11, height: 0.02, at: [-0.2, 0.735, 0.13], color: "#3A3640" },
    ],
    pieces: [
      {
        // The burner nearest his right hand, the big one: wider than the pan, so its glow shows around it.
        name: "burner",
        pivot: [0.2, 0.738, 0.13],
        parts: [{ shape: "cylinder", radius: 0.158, height: 0.02, at: [0, 0, 0], color: "#3A3640", glow: "#FF7A2F" }],
        on: "glow",
        // Low over the pan, clear of his belly, or it bleaches his shirt.
        light: { at: [0, 0.2, -0.05], color: "#FF8A3D", intensity: 0.22, reach: 1.2 },
      },
      {
        // His dinner in a pan, its handle out to his right.
        name: "pan",
        pivot: [0.2, 0.755, 0.13],
        parts: [
          { shape: "bowl", size: [0.28, 0.07, 0.28], wall: 0.018, curve: 0.03, at: [0, 0.035, 0], color: GADGET },
          { shape: "sphere", radius: 0.105, stretch: [1, 0.25, 1], at: [0, 0.04, 0], color: "#E9A93A" },
          { shape: "sphere", radius: 0.03, at: [0.045, 0.065, 0.02], color: "#E0603A" },
          { shape: "sphere", radius: 0.03, at: [-0.04, 0.065, -0.035], color: "#4FA37A" },
          { shape: "capsule", radius: 0.016, length: 0.16, at: [0.2, 0.05, 0.06], turn: [0, -17, 90], color: WOOD.dark },
        ],
        on: "show",
      },
      {
        // For instant noodles, in the pan's place: a pale pot with an ear on each side, full of yellow noodles.
        name: "pot",
        pivot: [0.2, 0.755, 0.13],
        parts: [
          { shape: "bowl", size: [0.27, 0.12, 0.27], wall: 0.018, curve: 0.03, at: [0, 0.06, 0], color: "#CFE6EA" },
          { shape: "torus", radius: 0.035, tube: 0.012, at: [0.145, 0.075, 0], turn: [90, 0, 0], color: "#7FB4C4" },
          { shape: "torus", radius: 0.035, tube: 0.012, at: [-0.145, 0.075, 0], turn: [90, 0, 0], color: "#7FB4C4" },
          { shape: "sphere", radius: 0.115, stretch: [1, 0.12, 1], at: [0, 0.098, 0], color: NOODLES.soup },
          ...noodleCurls(0.105, 0.012),
        ],
        on: "show",
      },
      {
        // The cup they came in, on the counter's end beside the ring. Its lid is peeled back and stands up behind it, facing the audience.
        name: "openCup",
        pivot: [0.575, 0.7, -0.02],
        parts: [
          { shape: "cylinder", radius: 0.09, height: 0.18, at: [0, 0.09, 0], color: NOODLES.cup },
          { shape: "cylinder", radius: 0.094, height: 0.06, at: [0, 0.1, 0], color: NOODLES.band },
          { shape: "sphere", radius: 0.08, stretch: [1, 0.2, 1], at: [0, 0.178, 0], color: NOODLES.soup },
          { shape: "cylinder", radius: 0.092, height: 0.01, at: [0.04, 0.245, 0.075], turn: [72, 0, -20], color: NOODLES.lid },
        ],
        on: "show",
      },
    ],
  },
  {
    // A deep white tub on a cupboard of its own, in the gap in the counter:
    // its rim stands a little above the counter top, and its front shows
    // between the cupboards, so it's a sink from any side. Turned to him; the
    // tap stands on the far rim and bends over the tub towards him.
    name: "sink",
    room: "kitchen",
    at: [1.75, -1.95],
    turn: 180,
    parts: [
      { shape: "box", size: [0.7, 0.55, 0.62], round: 0.05, at: [0, 0.275, 0], color: "#F3E6D3" },
      { shape: "capsule", radius: 0.02, length: 0.14, at: [0, 0.42, -0.325], turn: [0, 0, 90], color: WOOD.mid },
      { shape: "bowl", size: [0.7, 0.24, 0.7], corner: 0.1, wall: 0.07, curve: 0.04, at: [0, 0.62, 0], color: PORCELAIN },
      { shape: "cylinder", radius: 0.045, height: 0.02, at: [0, 0.575, 0.08], color: METAL },
      // The tap: its neck, and a knob on each side.
      { shape: "pipe", radius: 0.03, path: [[0, 0, 0], [0, 0.15, 0], [0, 0.231, 0.034], [0, 0.265, 0.115], [0, 0.231, 0.196], [0, 0.15, 0.23]], at: [0, 0.735, -0.305], color: BRASS },
      { shape: "sphere", radius: 0.04, stretch: [1, 0.9, 1], at: [-0.13, 0.755, -0.305], color: BRASS },
      { shape: "sphere", radius: 0.04, stretch: [1, 0.9, 1], at: [0.13, 0.755, -0.305], color: BRASS },
    ],
    pieces: [
      {
        // The tub full of water, more running in from the tap, and a heap of foam.
        name: "water",
        pivot: [0, 0.73, 0],
        parts: [
          { shape: "box", size: [0.58, 0.02, 0.58], round: 0.01, at: [0, -0.045, 0], color: "#BFE3F2" },
          { shape: "capsule", radius: 0.016, length: 0.17, at: [0, 0.06, -0.075], color: "#BFE3F2" },
          ...([[-0.17, 0.09, 0.1], [-0.04, 0.16, 0.09], [0.1, 0.14, 0.1], [0.2, 0.05, 0.075], [-0.2, -0.05, 0.07], [0.03, 0.06, 0.06]] as const).map(
            ([x, z, radius], puff): Part => ({ shape: "sphere", radius, stretch: [1, 0.75, 1], at: [x, -0.02, z], color: puff % 2 ? "#F1FAFD" : PORCELAIN }),
          ),
        ],
        on: "show",
      },
      {
        // Clean plates on the counter beside it, one more at a time.
        name: "cleanPlates",
        pivot: [0.58, 0.715, 0.04],
        parts: Array.from({ length: 8 }, (_, which) =>
          // Each a little off the one below, like a real stack.
          plate(vec3(which % 2 === 0 ? 0.008 : -0.008, which * 0.034 + 0.002, which % 3 === 0 ? 0.008 : -0.004), which % 2 === 0 ? "#FFF6E8" : "#BFD7EA"),
        ),
        on: "grow",
      },
    ],
  },
  {
    // A box open at the front, with a door hinged on its left: the default
    // camera looks from the front right, so it sees in past the open door.
    name: "fridge",
    room: "kitchen",
    at: [4.7, -3.5],
    parts: [
      // A deep tub laid on its back wall, open to the front: round corners at the top and the bottom, in one piece.
      { shape: "bowl", size: [0.85, 0.7, 1.9], corner: 0.2, wall: 0.07, curve: 0.06, at: [0, 0.95, -0.05], turn: [90, 0, 0], color: FRIDGE.shell },
    ],
    pieces: [
      {
        // Food on the shelves, while there's any left (only seen with the door open).
        name: "food",
        pivot: [0, 0, 0],
        parts: [
          { shape: "box", size: [0.14, 0.26, 0.12], round: 0.03, at: [-0.16, 1.5, 0.05], color: PORCELAIN },
          { shape: "box", size: [0.145, 0.07, 0.125], round: 0.03, at: [-0.16, 1.52, 0.05], color: "#7FB3AE" },
          { shape: "sphere", radius: 0.08, at: [0.12, 1.45, 0.08], color: "#F28C5B" },
          // Towards the back, with room in front for a prepped meal.
          { shape: "sphere", radius: 0.1, stretch: [1.2, 0.9, 1], at: [-0.16, 1.04, -0.11], color: "#4FA37A" },
          { shape: "cylinder", radius: 0.06, height: 0.18, at: [0.2, 1.04, -0.11], color: "#E0603A" },
          { shape: "box", size: [0.3, 0.12, 0.25], round: 0.04, at: [0.05, 0.58, 0.05], color: "#F2C14E" },
        ],
        on: "show",
      },
      {
        // A meal Kimi prepped, in her box with the blue lid, at the front of the middle shelf.
        name: "prepped",
        pivot: [0, 0.953, 0.13],
        parts: MEAL_SHUT,
        on: "show",
      },
      {
        // The lit lining and shelves.
        name: "inside",
        pivot: [0, 0, 0],
        parts: [
          { shape: "box", size: [0.7, 1.7, 0.03], round: 0.012, at: [0, 0.95, -0.26], color: "#F4FAFB", glow: "#FFF4DC" },
          ...[0.5, 0.94, 1.36].map((height): Part => ({ shape: "box", size: [0.68, 0.025, 0.5], round: 0.01, at: [0, height, 0], color: "#E4F1F4", glow: "#BFB49C" })),
        ],
        on: "glow",
        light: { at: [0, 1.5, 0.45], color: "#FFF1D6", intensity: 1.6, reach: 2.2 },
      },
      {
        name: "door",
        pivot: [-0.425, 0, 0.3],
        parts: [
          joined([
            { shape: "box", size: [0.85, 0.088, 1.9], round: 0.042, corner: 0.2, at: [0.425, 0.95, 0.044], turn: [90, 0, 0], color: FRIDGE.shell },
            // Two padded panels, a short one over a tall one.
            { shape: "box", size: [0.75, 0.04, 0.54], round: 0.018, corner: 0.15, at: [0.425, 1.55, 0.08], turn: [90, 0, 0], color: FRIDGE.panel },
            { shape: "box", size: [0.75, 0.04, 1.12], round: 0.018, corner: 0.15, at: [0.425, 0.68, 0.08], turn: [90, 0, 0], color: FRIDGE.panel },
            { shape: "box", size: [0.85, 0.028, 0.028], round: 0.012, at: [0.425, 1.26, 0.085], color: FRIDGE.line },
            // Its seal, a little way into the opening: shut, there's no seeing in past its edge.
            { shape: "box", size: [0.76, 0.034, 1.81], round: 0.012, corner: 0.16, at: [0.425, 0.95, -0.005], turn: [90, 0, 0], color: FRIDGE.panel },
          ]),
          // Bent handles to grip. They and the magnets are on their own, so nobody has to keep clear of the whole door as if it were that thick.
          joined([
            ...[1.55, 0.8].map((height): Part => ({ shape: "pipe", radius: 0.026, path: [[0, -0.18, -0.03], [0, -0.16, 0.015], [0, 0, 0.022], [0, 0.16, 0.015], [0, 0.18, -0.03]], at: [0.73, height, 0.112], color: PORCELAIN })),
          ]),
          joined([
            // Magnets: a flower like the ones on his shirt, and two round ones.
            ...[0, 72, 144, 216, 288].map((turn): Part => ({ shape: "cylinder", radius: 0.032, height: 0.016, at: [0.26 + Math.sin(degrees(turn)) * 0.036, 1.6 + Math.cos(degrees(turn)) * 0.036, 0.104], turn: [90, 0, 0], color: "#F28C5B" })),
            { shape: "cylinder", radius: 0.026, height: 0.024, at: [0.26, 1.6, 0.107], turn: [90, 0, 0], color: "#F2C14E" },
            { shape: "cylinder", radius: 0.036, height: 0.018, at: [0.42, 1.46, 0.104], turn: [90, 0, 0], color: "#3E8E9B" },
            { shape: "cylinder", radius: 0.036, height: 0.018, at: [0.24, 1.02, 0.104], turn: [90, 0, 0], color: "#F4A6C6" },
          ]),
        ],
        on: "hinge",
        openAngle: -105,
      },
    ],
  },
  {
    // Against the back wall, seen over the island.
    name: "kitchenTable",
    room: "kitchen",
    at: [3.5, -3.3],
    parts: [
      // A thick round top, and a turned leg on three feet.
      joined([
        { shape: "cylinder", radius: 0.45, height: 0.07, at: [0, 0.745, 0], color: WOOD.light },
        { shape: "cylinder", radius: 0.36, height: 0.06, at: [0, 0.69, 0], color: WOOD.mid },
      ]),
      joined([
        { shape: "cylinder", radius: 0.055, height: 0.6, at: [0, 0.4, 0], color: WOOD.mid },
        { shape: "sphere", radius: 0.105, stretch: [1, 1.15, 1], at: [0, 0.32, 0], color: WOOD.mid },
        { shape: "torus", radius: 0.062, tube: 0.022, at: [0, 0.48, 0], turn: [90, 0, 0], color: WOOD.light },
        ...[0, 120, 240].map((turn): Part => {
          const [x, z] = [Math.sin(degrees(turn)), Math.cos(degrees(turn))];
          return { shape: "pipe", radius: 0.042, path: [[0, 0.22, 0], [x * 0.12, 0.15, z * 0.12], [x * 0.27, 0.042, z * 0.27]], at: [0, 0, 0], color: WOOD.mid };
        }),
      ]),
      // A stool beside it.
      stool(0.545, [-0.75, 0, 0]),
    ],
  },
  {
    // His things, boxed up by the front door as he moves out: clear of the door's swing and of where he stands.
    name: "movingBoxes",
    room: "livingArea",
    at: [5.02, 3.58],
    parts: [],
    pieces: [
      {
        name: "first",
        pivot: [0, 0, 0],
        parts: [
          { shape: "box", size: [0.6, 0.42, 0.46], round: 0.03, at: [0, 0.21, 0], color: CARDBOARD.box },
          { shape: "box", size: [0.08, 0.422, 0.462], round: 0.005, at: [0, 0.21, 0], color: CARDBOARD.tape },
        ],
        on: "show",
        comes: { seconds: 0.18, from: [0, 0, 0], along: [1, 1, 1] },
      },
      {
        // On top of it, not quite straight.
        name: "second",
        pivot: [0, 0.42, 0],
        turn: [0, 14, 0],
        parts: [
          { shape: "box", size: [0.46, 0.36, 0.4], round: 0.03, at: [0, 0.18, 0], color: CARDBOARD.box },
          { shape: "box", size: [0.07, 0.362, 0.402], round: 0.005, at: [0, 0.18, 0], color: CARDBOARD.tape },
        ],
        on: "show",
        comes: { seconds: 0.18, from: [0, 0, 0], along: [1, 1, 1] },
      },
    ],
  },
  // --- Bedroom ---------------------------------------------------------------
  {
    // Headboard against the back wall.
    name: "bed",
    room: "bedroom",
    at: [-4.2, -2.8],
    parts: [
      { shape: "box", size: [1.6, 0.3, 2.15], round: 0.1, at: [0, 0.15, 0], color: WOOD.mid },
      // The headboard: a slab stood up on its edge, so its top corners are wide and round.
      { shape: "box", size: [1.7, 0.16, 1], round: 0.07, corner: 0.28, at: [0, 0.5, -1.08], turn: [90, 0, 0], color: WOOD.dark },
      { shape: "box", size: [1.5, 0.22, 2], round: 0.1, at: [0, 0.41, 0.02], color: "#FFF8F0" },
      // His duvet, hanging down over the mattress on three sides, folded back at the top: a little narrower than the blanket over him, which lies on top of it.
      { shape: "box", size: [DUVET.size[0] - 0.01, 0.27, 1.38], round: 0.07, at: [0, 0.455, 0.365], color: DUVET.color },
      { shape: "box", size: [DUVET_FOLD.size[0] - 0.01, 0.2, 0.22], round: 0.07, at: [0, 0.5, -0.27], color: DUVET_FOLD.color },
    ],
    pieces: [
      {
        // Pulled up over his legs and belly while he sleeps, folded over at the top, his near arm out on top of it.
        name: "blanket",
        ...BLANKET_OVER_HIM,
        on: "show",
        // It slides up from the foot of the bed, billowing over his toes. As he gets up it's off him at a throw, before his legs move.
        comes: { seconds: 0.5, goesIn: 0.1, from: [0, 0, 1.03], along: [0, 0, 1], billows: 0.5 },
        breathes: true,
      },
      { name: "pillow", ...PILLOW, on: "always" },
    ],
  },
  {
    name: "nightstand",
    room: "bedroom",
    at: [-3, -3.6],
    parts: [
      { shape: "box", size: [0.45, 0.5, 0.4], round: 0.06, at: [0, 0.25, 0], color: WOOD.mid },
      ...[0.14, 0.36].flatMap((height) => drawer([0, height, 0.2], [0.35, 0.18])),
      // The lamp's foot and its round belly, up clear of the phone he leaves beside it.
      { shape: "cylinder", radius: 0.055, height: 0.05, at: [0, 0.52, 0], color: BRASS },
      joined([
        { shape: "sphere", radius: 0.085, at: [0, 0.62, 0], color: BRASS },
        { shape: "cylinder", radius: 0.022, height: 0.2, at: [0, 0.75, 0], color: BRASS },
        { shape: "sphere", radius: 0.026, at: [0, 0.88, 0], color: BRASS },
      ]),
    ],
    pieces: [
      {
        // Its shade, lit when it's dark out (`DAYLIGHT`).
        name: "lamp",
        pivot: [0, 0.78, 0],
        parts: [lampShade(0.28, 0.17)],
        on: "glow",
        light: { at: [0, 0.12, 0.15], color: "#FFC98A", intensity: 2, reach: 4 },
      },
    ],
  },
  {
    // Against the low wall to the living area, turned so the camera on it
    // points into the room (−x) at the stool: Mando films facing the viewer.
    name: "desk",
    room: "bedroom",
    at: [-1.45, -2.4],
    turn: -90,
    parts: [
      { shape: "box", size: [1.2, 0.06, 0.6], round: 0.03, corner: 0.12, at: [0, 0.74, 0], color: WOOD.light },
      ...legs(0.53, 0.23, 0.71, 0.04, WOOD.mid),
    ],
    pieces: [
      {
        // His laptop, open on the desk only while he works at it. The little
        // light on the back of its lid is what shows from the default camera.
        name: "laptop",
        ...LAPTOP_ON_DESK,
        parts: laptop("#CFE6FF"),
        light: { ...LAPTOP_LIGHT, color: "#BFDCFF" },
      },
      {
        // The same one while he looks something up: web pages shine warm, so it isn't taken for work.
        name: "laptopPages",
        ...LAPTOP_ON_DESK,
        parts: laptop("#FFD28A"),
        light: { ...LAPTOP_LIGHT, color: "#FFCF8F" },
      },
    ],
  },
  {
    // On a little tripod at the back of the desk, pointing at the stool.
    name: "camera",
    room: "bedroom",
    at: [-1.3, -2.4],
    turn: -90,
    restsOn: "desk",
    parts: [
      { shape: "cylinder", radius: 0.015, height: 0.24, at: [0, 0.89, 0.05], color: GADGET },
      { shape: "box", size: [0.2, 0.13, 0.12], round: 0.03, at: [0, 1.02, 0.05], color: GADGET },
      { shape: "cylinder", radius: 0.045, height: 0.08, at: [0, 1.02, 0.15], turn: [90, 0, 0], color: "#2E2E38" },
    ],
    pieces: [
      {
        // The red light that says it's recording, on top where every side can see it.
        name: "recordLight",
        pivot: [0.06, 1.1, 0.05],
        parts: [{ shape: "sphere", radius: 0.022, at: [0, 0, 0], color: "#6B3A3A", glow: "#FF3B30" }],
        on: "glow",
      },
    ],
  },
  {
    // Around the camera, facing the stool.
    name: "ringLight",
    room: "bedroom",
    at: [-1.3, -2.4],
    turn: -90,
    restsOn: "desk",
    parts: [
      { shape: "capsule", radius: 0.015, length: 0.03, at: [0, 0.8, 0.02], color: GADGET },
    ],
    pieces: [
      {
        // Dark until he films, or Kimi has set the camera up (then it's soft).
        name: "ring",
        pivot: [0, 1.02, 0.02],
        parts: [{ shape: "torus", radius: 0.22, tube: 0.03, at: [0, 0, 0], color: "#D9D2C8", glow: "#FFF1DA" }],
        on: "glow",
        // In the ring itself: nearer him, it bleaches his shirt.
        light: { at: [0, 0, 0.06], color: "#FFF1DA", intensity: 0.7, reach: 2.6 },
      },
    ],
  },
  {
    // Where Mando sits to film, facing the camera (and the viewer), near enough to reach the keyboard.
    name: "stool",
    room: "bedroom",
    at: [-2.07, -2.4],
    parts: [
      stool(0.525, [0, 0, 0]),
    ],
  },
  // --- Bathroom ----------------------------------------------------------------
  {
    // In the back-left corner of the bathroom, a short curtain on a rail behind him: screening the bedroom, and clear of Kimi beside his head.
    name: "shower",
    room: "bathroom",
    at: [-4.85, 1.65],
    parts: [
      { shape: "box", size: [1.1, 0.1, 1.1], round: 0.05, at: [0, 0.05, 0], color: "#CFE6EA" },
      // The pipe up the corner, and an arm holding the head over him.
      { shape: "cylinder", radius: 0.025, height: 2.1, at: [-0.45, 1.08, -0.45], color: BRASS },
      { shape: "capsule", radius: 0.02, length: 0.6, at: [-0.23, 2.12, -0.23], turn: [0, -45, 90], color: BRASS },
      { shape: "sphere", radius: 0.14, stretch: [1, 0.4, 1], at: [0, 2.08, 0], color: BRASS },
      { shape: "capsule", radius: 0.015, length: 1, at: [0, 1.88, -0.53], turn: [0, 0, 90], color: BRASS },
      { shape: "box", size: [0.5, 1.7, 0.04], round: 0.02, at: [0.24, 1.02, -0.53], color: "#F7C6D9" },
    ],
  },
  {
    // Against the back wall of the bathroom, tap at the back.
    name: "basin",
    room: "bathroom",
    at: [-3.2, 1.4],
    parts: [
      // A foot, a stem, and a hollow bowl on top with a shelf along its back for the tap.
      { shape: "cylinder", radius: 0.15, height: 0.05, at: [0, 0.025, 0], color: PORCELAIN },
      { shape: "cylinder", radius: 0.085, height: 0.68, at: [0, 0.35, 0], color: PORCELAIN },
      { shape: "bowl", size: [0.58, 0.22, 0.5], corner: 0.2, wall: 0.05, curve: 0.13, at: [0, 0.76, 0.03], color: PORCELAIN },
      { shape: "box", size: [0.46, 0.1, 0.14], round: 0.04, at: [0, 0.835, -0.21], color: PORCELAIN },
      { shape: "cylinder", radius: 0.032, height: 0.02, at: [0, 0.702, 0.02], color: METAL },
      { shape: "pipe", radius: 0.024, path: [[0, 0, 0], [0, 0.05, 0], [0, 0.096, 0.019], [0, 0.115, 0.065], [0, 0.096, 0.111], [0, 0.05, 0.13]], at: [0, 0.88, -0.215], color: BRASS },
      { shape: "sphere", radius: 0.032, stretch: [1, 0.9, 1], at: [-0.12, 0.895, -0.215], color: BRASS },
      { shape: "sphere", radius: 0.032, stretch: [1, 0.9, 1], at: [0.12, 0.895, -0.215], color: BRASS },
    ],
  },
  {
    // Tank against the left wall (turned so its back faces −x).
    name: "toilet",
    room: "bathroom",
    at: [-5.05, 3.3],
    turn: -90,
    parts: [
      // Its foot, the bowl, and the seat round the rim.
      { shape: "box", size: [0.3, 0.3, 0.46], round: 0.05, corner: 0.15, at: [0, 0.15, 0.06], color: PORCELAIN },
      { shape: "bowl", size: [0.43, 0.3, 0.46], wall: 0.06, curve: 0.11, at: [0, 0.26, -0.045], color: PORCELAIN },
      { shape: "torus", radius: 0.17, tube: 0.04, at: [0, 0.4, -0.06], turn: [90, 0, 0], color: WOOD.light },
      // The tank standing on its back, with its own lid and a brass button, and the seat's lid up against it.
      { shape: "box", size: [0.46, 0.4, 0.2], round: 0.06, at: [0, 0.51, 0.26], color: PORCELAIN },
      { shape: "box", size: [0.5, 0.06, 0.23], round: 0.028, at: [0, 0.72, 0.25], color: PORCELAIN },
      { shape: "cylinder", radius: 0.035, height: 0.03, at: [0, 0.755, 0.25], color: BRASS },
      { shape: "sphere", radius: 0.19, stretch: [1, 1, 0.14], at: [0, 0.6, 0.14], color: WOOD.light },
    ],
  },
  // --- On the walls ----------------------------------------------------------------
  {
    // A small lamp on top of the low wall behind the couch: behind him, so it never hides him.
    name: "couchLamp",
    room: "livingArea",
    at: [-1, 2.75],
    onWall: true,
    parts: [
      joined([
        { shape: "cylinder", radius: 0.075, height: 0.04, at: [0, 0.89, 0], color: BRASS },
        { shape: "sphere", radius: 0.06, at: [0, 0.96, 0], color: BRASS },
        { shape: "cylinder", radius: 0.02, height: 0.25, at: [0, 1.11, 0], color: BRASS },
        { shape: "sphere", radius: 0.026, at: [0, 1.26, 0], color: BRASS },
      ]),
    ],
    pieces: [
      {
        name: "lamp",
        pivot: [0, 1.16, 0],
        parts: [lampShade(0.27, 0.17)],
        on: "glow",
        light: { at: [0.25, 0.16, 0], color: "#FFC98A", intensity: 2.6, reach: 4.5 },
      },
    ],
  },
  {
    // The neon sign on the back wall, over the island: a dark panel. Its letters are drawn by scene/neon-sign.ts.
    name: "neonSign",
    room: "kitchen",
    at: [NEON_SIGN.x, -3.9],
    onWall: true,
    parts: [{ shape: "box", size: [...NEON_SIGN.size, 0.05], round: 0.024, at: [0, NEON_SIGN.up, 0], color: "#4A3B52" }],
    // After dark it lights the kitchen, in place of a lamp.
    pieces: [{ name: "light", pivot: [0, 1.5, 0], parts: [], on: "glow", light: { at: [0, 0, 0.45], color: "#FFC3B4", intensity: 2.3, reach: 4.5 } }],
  },
  {
    // The window: its glass takes the colour of the time of day (daylight.ts).
    name: "window",
    room: "kitchen",
    at: [2.5, -3.9],
    onWall: true,
    parts: [
      // A frame with round corners, hollow for the glass, and two bars across it. Flat to the wall, so Kimi has room to fidget beside him on the stool.
      joined([
        { shape: "bowl", size: [1.3, 0.12, 0.9], corner: 0.17, wall: 0.075, curve: 0.01, at: [0, 1.45, -0.03], turn: [90, 0, 0], color: "#F7F2EA" },
        { shape: "capsule", radius: 0.02, length: 0.74, at: [0, 1.45, 0.01], color: "#F7F2EA" },
        { shape: "capsule", radius: 0.02, length: 1.14, at: [0, 1.45, 0.01], turn: [0, 0, 90], color: "#F7F2EA" },
      ]),
      // A wooden sill on two small brackets, shallow enough that he never knocks it as he talks on the stool.
      joined([
        { shape: "box", size: [1.4, 0.075, 0.13], round: 0.036, at: [0, 0.985, 0.015], color: WOOD.light },
        ...[-0.5, 0.5].map((x): Part => ({ shape: "capsule", radius: 0.032, length: 0.05, at: [x, 0.925, 0.01], color: WOOD.mid })),
      ]),
      // The glass: the only part that glows.
      { shape: "box", size: [1.19, 0.03, 0.79], round: 0.012, corner: 0.11, at: [0, 1.45, -0.01], turn: [90, 0, 0], color: "#BFE3F2", glow: "#BFE3F2" },
    ],
  },
  // --- What makes it cosy: flat on the walls or the floor, or tight in a corner, so nobody has to go round it ---
  {
    // Two pictures over his bed: the sun going down into the sea, and a flower like the ones on his shirt.
    name: "bedroomPictures",
    room: "bedroom",
    at: [-4.2, -3.9],
    onWall: true,
    parts: [
      picture([-0.28, 1.5, 0], [0.72, 0.54], WOOD.light, "#FFD9B8", [
        { shape: "cylinder", radius: 0.12, height: 0.012, at: [0.06, 0.01, 0.016], turn: [90, 0, 0], color: "#F28C5B" },
        { shape: "box", size: [0.65, 0.2, 0.014], round: 0.006, at: [0, -0.1, 0.02], color: "#3E8E9B" },
        { shape: "box", size: [0.65, 0.09, 0.014], round: 0.006, at: [0, -0.19, 0.024], color: "#F6E3BE" },
        { shape: "capsule", radius: 0.008, length: 0.14, at: [0.06, -0.06, 0.026], turn: [0, 0, 90], color: "#FFE3D3" },
        { shape: "capsule", radius: 0.008, length: 0.08, at: [0.06, -0.1, 0.026], turn: [0, 0, 90], color: "#FFE3D3" },
      ]),
      picture([0.4, 1.42, 0], [0.4, 0.48], PORCELAIN, "#9CCBC4", [
        ...[0, 72, 144, 216, 288].map((turn): Part => ({ shape: "cylinder", radius: 0.06, height: 0.014, at: [Math.sin(degrees(turn)) * 0.07, 0.01 + Math.cos(degrees(turn)) * 0.07, 0.018], turn: [90, 0, 0], color: "#F28C5B" })),
        { shape: "cylinder", radius: 0.042, height: 0.02, at: [0, 0.01, 0.022], turn: [90, 0, 0], color: BRASS },
      ]),
    ],
  },
  {
    // A shelf on the left wall of the bedroom: a cactus in a pot, a starfish leaning on the wall and a round vase with a sprig in it.
    name: "shelf",
    room: "bedroom",
    at: [-5.42, -0.75],
    turn: 90,
    onWall: true,
    parts: [
      joined(
        [
          { shape: "box", size: [0.95, 0.05, 0.2], round: 0.023, at: [0, 0, 0.09], color: WOOD.light },
          ...[-0.32, 0.32].map((x): Part => ({ shape: "pipe", radius: 0.02, path: [[0, -0.13, 0.01], [0, -0.1, 0.07], [0, -0.02, 0.13]], at: [x, 0, 0], color: WOOD.mid })),
          { shape: "bowl", size: [0.15, 0.12, 0.15], wall: 0.018, curve: 0.03, at: [-0.28, 0.082, 0.1], color: "#E8A87C" },
          { shape: "cushion", size: [0.12, 0.26, 0.12], corner: 1, puff: 0.7, at: [-0.28, 0.23, 0.1], color: LEAF.light },
          { shape: "pipe", radius: 0.026, path: [[0, 0, 0], [0.07, 0.005, 0], [0.085, 0.07, 0]], at: [-0.25, 0.22, 0.1], color: LEAF.light },
          { shape: "sphere", radius: 0.028, stretch: [1, 0.7, 1], at: [-0.28, 0.365, 0.1], color: "#F4A6C6" },
          // The starfish.
          ...[0, 72, 144, 216, 288].map((turn): Part => ({ shape: "capsule", radius: 0.03, length: 0.07, at: [0.02 - Math.sin(degrees(turn)) * 0.05, 0.125 + Math.cos(degrees(turn)) * 0.05, 0.06], turn: [0, 0, turn], color: "#F28C5B" })),
          { shape: "sphere", radius: 0.12, stretch: [1, 0.95, 0.75], at: [0.3, 0.13, 0.1], color: "#3E8E9B" },
          { shape: "cylinder", radius: 0.04, height: 0.06, at: [0.3, 0.25, 0.1], color: "#3E8E9B" },
          leaf([0.3, 0.26, 0.1], 0.2, 0.07, 22, 90, LEAF.dark),
          leaf([0.3, 0.26, 0.1], 0.22, 0.07, 18, -90, LEAF.light),
        ],
        [0, 1.22, 0],
      ),
    ],
  },
  {
    // A leafy plant in a pot, in the corner past the near end of the couch, where nobody goes.
    name: "plant",
    room: "livingArea",
    at: [-0.62, 3.6],
    parts: [
      joined([
        { shape: "bowl", size: [0.38, 0.34, 0.38], wall: 0.035, curve: 0.07, at: [0, 0.17, 0], color: "#E8A87C" },
        { shape: "torus", radius: 0.178, tube: 0.026, at: [0, 0.315, 0], turn: [90, 0, 0], color: "#F0BB93" },
        { shape: "cylinder", radius: 0.16, height: 0.03, at: [0, 0.29, 0], color: "#7A6757" },
        // Broad leaves in two rounds, and one up the middle.
        ...[20, 92, 164, 236, 308].map((turn, which) => leaf([0, 0.3, 0], 0.42, 0.2, 40, turn, which % 2 ? LEAF.light : LEAF.dark)),
        ...[56, 176, 296].map((turn, which) => leaf([0, 0.34, 0], 0.56, 0.2, 20, turn, which % 2 ? LEAF.dark : LEAF.light)),
        leaf([0, 0.36, 0], 0.62, 0.19, 3, 120, LEAF.dark),
      ]),
    ],
  },
  {
    // A bath mat before the basin, flat, so he walks over it.
    name: "bathMat",
    room: "bathroom",
    at: [-3.2, 2.1],
    parts: [
      joined([
        { shape: "box", size: [0.95, 0.026, 0.6], round: 0.012, corner: 0.16, at: [0, 0.013, 0], color: "#F28C5B" },
        { shape: "box", size: [0.83, 0.03, 0.48], round: 0.012, corner: 0.11, at: [0, 0.015, 0], color: "#FFE3D3" },
        ...[-0.24, 0, 0.24].map((x): Part => ({ shape: "box", size: [0.06, 0.008, 0.48], round: 0.003, at: [x, 0.029, 0], color: "#F6B797" })),
      ]),
    ],
  },
  {
    // A towel over a brass rail on the low wall, between the shower and the basin.
    name: "towelRail",
    room: "bathroom",
    at: [-3.88, 1.1],
    onWall: true,
    parts: [
      joined(
        [
          { shape: "capsule", radius: 0.016, length: 0.52, at: [0, 0, 0.05], turn: [0, 0, 90], color: BRASS },
          ...[-0.24, 0.24].map((x): Part => ({ shape: "capsule", radius: 0.02, length: 0.05, at: [x, 0, 0.015], turn: [90, 0, 0], color: BRASS })),
          { shape: "box", size: [0.34, 0.46, 0.06], round: 0.028, at: [0, -0.2, 0.055], color: "#3E8E9B" },
          { shape: "box", size: [0.345, 0.05, 0.066], round: 0.02, at: [0, -0.34, 0.055], color: "#FFF6E8" },
        ],
        [0, 0.86, 0],
      ),
    ],
  },
  // --- The mess ------------------------------------------------------------------
  ...MESS.map(
    ({ name, level, room, at, turn, restsOn, height = 0, parts }): FurnitureSpec => ({
      name,
      room,
      at,
      ...(turn !== undefined && { turn }),
      ...(restsOn && { restsOn }),
      parts: [],
      pieces: [{ name: "heap", pivot: [0, height, 0], on: "show", from: level / 100, comes: { seconds: 0.3, from: [0, 0, 0], along: [1, 1, 1] }, parts }],
    }),
  ),
];

/** The particle effects (what each looks like is in `EFFECTS`). */
export const EFFECT_NAMES = [
  "kimiSmoke",
  "kimiFlame",
  "speech",
  "hearts",
  "gloomRain",
  "sparkles",
  "cookSteam",
  "dishBubbles",
  "showerWater",
  "showerSteam",
  "changePuff",
  "noodleSteam",
  "sleepZs",
  "napZs",
  "mopSparkle",
  "popHearts",
  "popStars",
  "popFewHearts",
  "popPuff",
  "popArrows",
  // Kimi's gags while she's useful or sneaky (`KIMI_HELPING_GAGS`).
  "gagSmell",
  "gagFlame",
  "gagPuff",
  "gagPoof",
  "gagSalt",
  "gagSneeze",
  "gagToast",
  "gagCheer",
  "gagGleam",
  // And those of the second helping (`KIMI_MORE_GAGS`) and the firework (`oneSpark`).
  "gagIron",
  "gagAir",
  "gagSparks",
  // Her own fun, with Mando out.
  "danceNotes",
  "danceStars",
  "kimiZs",
  "dreamFlame",
] as const;
export type EffectName = (typeof EFFECT_NAMES)[number];

/** The shapes a particle can have. */
export type ParticleShapeName = "ball" | "puff" | "drop" | "zed" | "heart" | "speechLines" | "cloud" | "sparkle" | "star" | "arrow" | "note";

/**
 * A particle's shape, about 1 from its middle to its edge (an effect's
 * `size` scales it): rounded parts, like everything else, or "soft", a round
 * blur that melts away towards its edge (a see-through ball has a hard
 * outline, so steam made of them looks like a pile of discs).
 * `facesCamera`: a flat shape that always turns to the camera, so it can be
 * read from anywhere (a soft one always does). `pointsAhead`: its front (+z)
 * goes the way the front of what let it out was turned just then.
 */
export type ParticleShape = { readonly parts: readonly Part[]; readonly facesCamera?: boolean; readonly pointsAhead?: boolean } | { readonly parts: "soft" };

const PARTICLE_SHAPES: Readonly<Record<ParticleShapeName, ParticleShape>> = {
  ball: { parts: [{ shape: "sphere", radius: 1, at: [0, 0, 0], color: "#FFFFFF" }] },
  puff: { parts: "soft" },
  // Two round-ended strokes meeting at the bottom.
  heart: {
    facesCamera: true,
    parts: [1, -1].map((side) => ({ shape: "capsule", radius: 0.46, length: 0.72, at: [side * 0.3, 0.08, 0], turn: [0, 0, side * -42], color: "#FFFFFF" })),
  },
  // Three short lines fanning out forwards and up and down, as a comic draws a voice.
  speechLines: {
    pointsAhead: true,
    parts: [42, 0, -42].map((up) => ({
      shape: "capsule",
      radius: 0.14,
      length: 0.55,
      at: [0, 0.85 * Math.sin(degrees(up)), 0.85 * Math.cos(degrees(up))],
      turn: [90 - up, 0, 0],
      color: "#FFFFFF",
    })),
  },
  // A soft four-pointed twinkle: two crossed pills, the upright one longer.
  sparkle: {
    facesCamera: true,
    parts: [
      { shape: "capsule", radius: 0.2, length: 1.6, at: [0, 0, 0], color: "#FFFFFF" },
      { shape: "capsule", radius: 0.2, length: 1, at: [0, 0, 0], turn: [0, 0, 90], color: "#FFFFFF" },
    ],
  },
  // A plump five-pointed star: five squares, each with a corner pointing out.
  star: {
    facesCamera: true,
    parts: [0, 72, 144, 216, 288].map((angle) => ({
      shape: "box",
      size: [0.72, 0.72, 0.4],
      round: 0.1,
      at: [-0.48 * Math.sin(degrees(angle)), 0.48 * Math.cos(degrees(angle)), 0],
      turn: [0, 0, angle + 45],
      color: "#FFFFFF",
    })),
  },
  // A thick arrow pointing up: a stem, and two strokes meeting at its tip.
  arrow: {
    facesCamera: true,
    parts: [
      { shape: "capsule", radius: 0.28, length: 1.2, at: [0, -0.2, 0], color: "#FFFFFF" },
      ...[1, -1].map((side): Part => ({ shape: "capsule", radius: 0.28, length: 0.85, at: [side * 0.32, 0.46, 0], turn: [0, 0, side * 45], color: "#FFFFFF" })),
    ],
  },
  // A round toy cloud, wider than it's tall.
  cloud: {
    facesCamera: true,
    parts: [
      { shape: "sphere", radius: 0.42, at: [-0.56, -0.06, 0], color: "#FFFFFF" },
      { shape: "sphere", radius: 0.54, at: [-0.08, 0.14, 0], color: "#FFFFFF" },
      { shape: "sphere", radius: 0.44, at: [0.5, 0, 0], color: "#FFFFFF" },
      { shape: "sphere", radius: 0.36, at: [0.16, -0.16, 0.2], color: "#FFFFFF" },
    ],
  },
  // A falling drop, drawn long by its speed.
  drop: { parts: [{ shape: "capsule", radius: 0.2, length: 1.6, at: [0, 0, 0], color: "#FFFFFF" }] },
  // Two music notes joined by a thick beam, leaning a little.
  note: {
    facesCamera: true,
    parts: [
      ...[-0.55, 0.45].map((x): Part => ({ shape: "sphere", radius: 0.36, stretch: [1.15, 0.85, 0.6], at: [x, -0.62, 0], color: "#FFFFFF" })),
      ...[-0.22, 0.78].map((x): Part => ({ shape: "capsule", radius: 0.1, length: 1.15, at: [x, 0.02 + x * 0.12, 0], color: "#FFFFFF" })),
      { shape: "capsule", radius: 0.2, length: 0.98, at: [0.28, 0.68, 0], turn: [0, 0, -83], color: "#FFFFFF" },
    ],
  },
  zed: {
    facesCamera: true,
    parts: [
      { shape: "capsule", radius: 0.2, length: 1.2, at: [0, 0.78, 0], turn: [0, 0, 90], color: "#FFFFFF" },
      { shape: "capsule", radius: 0.2, length: 1.95, at: [0, 0, 0], turn: [0, 0, -38], color: "#FFFFFF" },
      { shape: "capsule", radius: 0.2, length: 1.2, at: [0, -0.78, 0], turn: [0, 0, 90], color: "#FFFFFF" },
    ],
  },
};

/**
 * What an effect comes from, by `name`: furniture ("shower") or one of its
 * switchable pieces ("stove.pan"), or one of a character's pieces. `at` is measured from it and turns with it; `above` is
 * metres straight up on top of that, whichever way it's turned.
 */
export interface EffectSource {
  readonly of: "furniture" | "mando" | "kimi";
  readonly name: string;
  readonly at: Vec3;
  readonly above?: number;
}

/**
 * One kind of particle. Sizes are radii in metres, speeds in metres per
 * second, times in seconds.
 */
export interface EffectSpec {
  readonly shape: ParticleShapeName;
  readonly from: EffectSource;
  /** How far to each side of there one may start: along x, up and down, and along z. */
  readonly spread: Vec3;
  /** Each particle takes one of these. */
  readonly colors: readonly string[];
  /** One comes out every this many seconds, and lasts `life`. */
  readonly every: number;
  readonly life: number;
  /** Which way and how fast they all go, and the fastest each may wander off sideways. */
  readonly velocity: Vec3;
  readonly drift: number;
  /** Size when it appears, and when it's gone. */
  readonly size: readonly [from: number, to: number];
  /** How solid it is when it appears, and when it's gone (1 = solid, 0 = can't be seen). */
  readonly opacity: readonly [from: number, to: number];
  /** Glow (0 = none, 1 = its full colour), so it shows in shadow too. */
  readonly glow: number;
  /** When it stops, those still out fade away over this many seconds; left out, each lives out its life. */
  readonly clearsIn?: number;
  /** For one that bursts out (`EVENT_POPS`): this many come out, and then no more. */
  readonly burst?: number;
}

/** How long each thing Kimi says to him lasts, in seconds: her wings, her bounce and the lines by her snout keep time with it. A whole number of them fits in a minute, so they do on a page opened in the middle too (`LONG_AGO`). */
const PHRASE = 0.8;

/** Just in front of Kimi's snout, in her head's frame. */
const SNOUT: EffectSource = { of: "kimi", name: "head", at: [0, 0.07, 0.13] };

/**
 * What bursts from his phone when his followers answer. It goes sideways,
 * to the audience's right, past his face and under Kimi: straight up, it
 * covered his whole face, and straight at the audience, it hung before his belly.
 * It all starts in front of his chest, where his phone is as the news comes:
 * cheering, he punches it up beside his face, and the rest would cross it.
 */
const FROM_HIS_PHONE = {
  from: { of: "mando", name: "body", at: [-0.1, 0.9, 0.42] },
  spread: [0.05, 0.05, 0.05],
  life: 1.5,
  velocity: [0.95, 0.12, 0.2],
  drift: 0.4,
  size: [0.06, 0.1],
  opacity: [1, 0.7],
  glow: 0.5,
} as const;

const EFFECTS: Readonly<Record<EffectName, EffectSpec>> = {
  // Kimi frustrated: lilac-grey puffs (art-style.md), one now and then, as it goes on for as long as the mood does.
  kimiSmoke: {
    shape: "ball",
    from: SNOUT,
    spread: [0, 0, 0],
    colors: ["#8F86AD"],
    every: 1.3,
    life: 1.5,
    velocity: [0, 0.22, 0],
    drift: 0.05,
    size: [0.035, 0.1],
    opacity: [1, 0.15],
    glow: 0.25,
  },
  // Kimi fed up: a tiny orange and yellow flame, shrinking as it rises.
  kimiFlame: {
    shape: "ball",
    from: SNOUT,
    spread: [0, 0, 0],
    colors: ["#FF8A3D", "#FFD45C"],
    every: 0.05,
    life: 0.4,
    velocity: [0, 0.16, 0],
    drift: 0.015,
    size: [0.02, 0.005],
    opacity: [0.95, 0],
    glow: 1,
  },
  // Kimi talking: three short lines out of her snout with each phrase, gone before the next.
  speech: {
    shape: "speechLines",
    from: SNOUT,
    spread: [0, 0, 0],
    colors: ["#FFFFFF"],
    every: PHRASE,
    life: 0.8 * PHRASE,
    velocity: [0, 0, 0],
    drift: 0,
    size: [0.1, 0.13],
    opacity: [1, 0.7],
    glow: 0.8,
  },
  // Kimi praising him: soft pink hearts rising from her, about three at a time.
  hearts: {
    shape: "heart",
    from: { of: "kimi", name: "head", at: [0, 0.12, 0], above: 0.1 },
    spread: [0.1, 0.02, 0.1],
    colors: ["#F2719F", "#F48FB6"],
    every: 0.6,
    life: 1.9,
    velocity: [0.04, 0.26, 0],
    drift: 0.05,
    size: [0.05, 0.075],
    opacity: [1, 0.5],
    glow: 0.45,
  },
  // Out of her own little rain cloud (her gag `ownRain`), down over her and no further than her feet.
  gloomRain: {
    shape: "drop",
    from: { of: "kimi", name: "body", at: [0, 0.2, 0], above: 0.4 },
    spread: [0.15, 0.02, 0.08],
    colors: ["#6FA8F0", "#8FBEF5"],
    every: 0.045,
    life: 0.55,
    velocity: [0, -1.1, 0],
    drift: 0,
    size: [0.03, 0.03],
    opacity: [0.95, 0.6],
    glow: 0.4,
    clearsIn: 0.2,
  },
  // Kimi scrubbing the floor: white and gold twinkles popping up round her.
  sparkles: {
    shape: "sparkle",
    from: { of: "kimi", name: "body", at: [0, -0.05, 0.1] },
    spread: [0.28, 0.05, 0.28],
    colors: ["#FFFFFF", "#FFD23F", "#FFF3C4"],
    every: 0.13,
    life: 0.9,
    velocity: [0, 0.35, 0],
    drift: 0.2,
    size: [0.075, 0.03],
    opacity: [1, 0.6],
    glow: 0.8,
  },
  // Grey steam off the pan's far side, blowing away from him, so his stirring hand and his face stay clear of it.
  cookSteam: {
    shape: "puff",
    from: { of: "furniture", name: "stove.pan", at: [0.13, 0.1, 0.02] },
    spread: [0.04, 0.02, 0.05],
    colors: ["#F1EEEC", "#DEDADA"],
    every: 0.11,
    life: 2.4,
    velocity: [-0.18, 0.46, 0],
    drift: 0.06,
    size: [0.06, 0.28],
    opacity: [0.95, 0],
    glow: 0.5,
  },
  // Pastel soap bubbles floating up from the sink: no steam here, so it can't be taken for cooking.
  // They drift off to his right, clear of his face.
  dishBubbles: {
    shape: "ball",
    // Out of the left of the sink and away to the left, so they cross neither his mouth nor the plate.
    from: { of: "furniture", name: "sink.water", at: [0.22, 0.09, 0.02] },
    spread: [0.12, 0.02, 0.1],
    colors: ["#BFE3F2", "#F7C6D9", "#D9CCF5", "#FFFFFF"],
    every: 0.32,
    life: 2.8,
    velocity: [-0.3, 0.3, 0.06],
    drift: 0.1,
    size: [0.04, 0.085],
    opacity: [0.85, 0.5],
    glow: 0.45,
  },
  // Water falling from the shower head onto him.
  showerWater: {
    shape: "drop",
    from: { of: "furniture", name: "shower", at: [0, 2, 0] },
    spread: [0.26, 0.1, 0.26],
    colors: ["#BFE3F2", "#9BD3F0", "#FFFFFF"],
    every: 0.01,
    life: 0.72,
    velocity: [0, -2.6, 0],
    drift: 0.12,
    size: [0.09, 0.09],
    opacity: [0.85, 0.7],
    glow: 0.5,
  },
  // Many faint puffs all round him, rather than a few thick ones.
  showerSteam: {
    shape: "puff",
    from: { of: "furniture", name: "shower", at: [0.1, 0.6, 0.1] },
    spread: [0.5, 0.45, 0.5],
    colors: ["#FFFFFF", "#EEF6F9"],
    every: 0.07,
    life: 3,
    velocity: [0, 0.4, 0],
    drift: 0.12,
    size: [0.09, 0.28],
    opacity: [0.5, 0],
    glow: 0.4,
  },
  // A cloud of steam all round him for a moment, as his clothes come off in the shower, and as they go on.
  changePuff: {
    shape: "puff",
    from: { of: "mando", name: "body", at: [0, 0.62, 0] },
    spread: [0.32, 0.5, 0.32],
    colors: ["#FFFFFF", "#EEF6F9"],
    every: 0.015,
    burst: 24,
    life: 0.9,
    velocity: [0, 0.12, 0],
    drift: 0.2,
    size: [0.2, 0.36],
    opacity: [0.95, 0],
    glow: 0.5,
  },
  // A wisp off the noodle cup in his left hand.
  noodleSteam: {
    shape: "puff",
    from: { of: "mando", name: "gripLeft", at: [0, 0.18, 0.06] },
    spread: [0.02, 0, 0.02],
    colors: ["#FFFFFF", "#F1EEEC"],
    every: 0.14,
    life: 2.2,
    velocity: [0, 0.3, 0],
    drift: 0.04,
    size: [0.07, 0.22],
    opacity: [0.95, 0],
    glow: 0.5,
  },
  // Big slow "Z"s drifting up from his pillow, in the teal of his slides (purple would look like Kimi's).
  sleepZs: {
    shape: "zed",
    from: { of: "mando", name: "head", at: [0, 0, 0], above: 0.5 },
    spread: [0.03, 0, 0.03],
    colors: ["#3E8E9B"],
    every: 1.1,
    life: 3.6,
    velocity: [0.1, 0.28, 0.04],
    drift: 0.03,
    size: [0.08, 0.17],
    opacity: [1, 0.35],
    glow: 0.5,
    clearsIn: 0.4,
  },
  // A nap: fewer and smaller.
  napZs: {
    shape: "zed",
    from: { of: "mando", name: "head", at: [0, 0, 0], above: 0.5 },
    spread: [0.03, 0, 0.03],
    colors: ["#3E8E9B"],
    every: 2,
    life: 3.2,
    velocity: [0.1, 0.26, 0.04],
    drift: 0.03,
    size: [0.07, 0.13],
    opacity: [1, 0.35],
    glow: 0.5,
    clearsIn: 0.4,
  },
  // Little sparkles where the mop has been.
  mopSparkle: {
    shape: "ball",
    from: { of: "mando", name: "gripFront", at: [0.16, -0.66, 0.3] },
    spread: [0.16, 0.02, 0.1],
    colors: ["#FFFFFF", "#FFF3B0", "#BFE3F2"],
    every: 0.09,
    life: 0.9,
    velocity: [0, 0.3, 0],
    drift: 0.12,
    size: [0.034, 0.006],
    opacity: [1, 0.6],
    glow: 0.8,
  },
  // His video went viral: pink hearts and gold stars, 14 in 0.8 s.
  popHearts: { ...FROM_HIS_PHONE, shape: "heart", colors: ["#F2719F", "#F48FB6"], every: 0.12, burst: 7 },
  popStars: { ...FROM_HIS_PHONE, shape: "star", colors: ["#FFC928", "#FFD95C"], every: 0.12, burst: 7 },
  // It did all right: a few hearts.
  popFewHearts: { ...FROM_HIS_PHONE, shape: "heart", colors: ["#F2719F", "#F48FB6"], every: 0.15, burst: 5 },
  // Nobody watched it, or nobody new follows him: one grey puff, sinking.
  popPuff: {
    ...FROM_HIS_PHONE,
    shape: "cloud",
    spread: [0, 0, 0],
    colors: ["#8B8699"],
    every: 1,
    burst: 1,
    life: 2.2,
    velocity: [0.3, -0.12, 0.02],
    drift: 0,
    // Big and solid enough to see after dark: it's the main sign that a post died.
    size: [0.2, 0.32],
    opacity: [1, 0.8],
    glow: 0.15,
  },
  // New followers: green arrows up, one after another.
  popArrows: { ...FROM_HIS_PHONE, shape: "arrow", spread: [0.02, 0.02, 0.02], colors: ["#2FA85C"], every: 0.35, burst: 4, velocity: [0.7, 0.42, 0.1], drift: 0.04, size: [0.09, 0.11] },
  // --- Kimi's gags while she's useful or sneaky (`KIMI_HELPING_GAGS`) ---
  // Green wisps off his sock.
  gagSmell: { shape: "ball", from: { of: "kimi", name: "body", at: [0.2, 0.3, 0.05] }, spread: [0.06, 0.04, 0.06], colors: ["#A9C46C", "#8FB052"], every: 0.16, life: 0.9, velocity: [0, 0.3, 0], drift: 0.12, size: [0.035, 0.012], opacity: [0.9, 0.2], glow: 0.3 },
  // A good big flame, to her left, where the sock was.
  gagFlame: { shape: "ball", from: { of: "kimi", name: "body", at: [0.2, 0.18, 0.05] }, spread: [0.06, 0.1, 0.06], colors: ["#FF8A3D", "#FFD45C", "#FF6A2B"], every: 0.012, life: 0.35, velocity: [0, 0.45, 0], drift: 0.1, size: [0.08, 0.01], opacity: [1, 0.5], glow: 1 },
  // The smoke it leaves.
  gagPuff: { shape: "ball", from: { of: "kimi", name: "body", at: [0.2, 0.2, 0.05] }, spread: [0.06, 0.06, 0.06], colors: ["#8F86AD", "#B5AEC9"], every: 0.05, life: 0.9, velocity: [0, 0.4, 0], drift: 0.1, size: [0.05, 0.12], opacity: [0.95, 0.1], glow: 0.3 },
  // Salt, from high up, over the meal.
  gagSalt: { shape: "ball", from: { of: "kimi", name: "body", at: [-0.2, 0.2, 0.26] }, spread: [0.05, 0.02, 0.05], colors: ["#FFFFFF", "#FFF3C4"], every: 0.025, life: 0.5, velocity: [0, -1, 0], drift: 0.14, size: [0.016, 0.016], opacity: [1, 0.9], glow: 0.8 },
  // A sneeze: a jet of flame out of her snout, down at the meal.
  gagSneeze: { shape: "ball", from: SNOUT, spread: [0.01, 0.01, 0.01], colors: ["#FF8A3D", "#FFD45C", "#FF6A2B"], every: 0.008, life: 0.32, velocity: [-0.1, -1.5, 0.55], drift: 0.25, size: [0.03, 0.1], opacity: [1, 0.6], glow: 1 },
  // A cloud of smoke from where she fell, high enough to be seen over the desk.
  gagPoof: { shape: "ball", from: { of: "kimi", name: "body", at: [0, 0.5, 0.05] }, spread: [0.1, 0.06, 0.1], colors: ["#8F86AD", "#B5AEC9"], every: 0.04, life: 0.9, velocity: [0, 0.55, 0], drift: 0.2, size: [0.06, 0.14], opacity: [0.95, 0.1], glow: 0.3 },
  // Dark smoke off the toasted meal, below her.
  gagToast: { shape: "ball", from: { of: "kimi", name: "body", at: [-0.17, -0.3, 0.32] }, spread: [0.1, 0.02, 0.06], colors: ["#6E6780", "#8F86AD"], every: 0.1, life: 0.9, velocity: [0, 0.35, 0], drift: 0.08, size: [0.03, 0.09], opacity: [0.9, 0.1], glow: 0.2 },
  // Warm smoke from her snout down onto his shirt, as she goes over it.
  gagIron: { shape: "ball", from: { of: "kimi", name: "body", at: [0, 0.08, 0.26] }, spread: [0.05, 0.02, 0.05], colors: ["#8F86AD", "#B5AEC9"], every: 0.06, life: 0.8, velocity: [0, 0.3, 0], drift: 0.1, size: [0.04, 0.11], opacity: [0.8, 0.05], glow: 0.3 },
  // The air out of her, as it leaves her behind.
  gagAir: { shape: "ball", from: { of: "kimi", name: "body", at: [0, 0.12, -0.08] }, spread: [0.03, 0.03, 0.03], colors: ["#8F86AD", "#B5AEC9"], every: 0.035, life: 0.8, velocity: [0, 0.12, 0], drift: 0.12, size: [0.035, 0.12], opacity: [0.8, 0.05], glow: 0.3 },
  // What a rocket leaves behind it on its way up.
  gagSparks: { shape: "sparkle", from: { of: "kimi", name: "body", at: [0, -0.04, 0] }, spread: [0.04, 0.02, 0.04], colors: ["#FFD23F", "#FF6A2B", "#FF4D4D"], every: 0.02, life: 0.7, velocity: [0, -0.35, 0], drift: 0.1, size: [0.05, 0.015], opacity: [1, 0.6], glow: 0.9 },
  // The crowd goes wild: stars all round her.
  gagCheer: { shape: "star", from: { of: "kimi", name: "body", at: [0, 0.3, 0] }, spread: [0.16, 0.08, 0.16], colors: ["#FFC928", "#FFD95C", "#F2719F"], every: 0.07, life: 0.8, velocity: [0, 0.5, 0], drift: 0.45, size: [0.045, 0.02], opacity: [1, 0.7], glow: 0.6 },
  // A gleam at her horns.
  gagGleam: { shape: "sparkle", from: { of: "kimi", name: "head", at: [0.06, 0.2, 0.05] }, spread: [0.04, 0.03, 0.03], colors: ["#FFFFFF", "#FFF3C4"], every: 0.18, life: 0.5, velocity: [0, 0.05, 0], drift: 0.04, size: [0.1, 0.02], opacity: [1, 0.8], glow: 1 },
  // --- Her own fun, with Mando out ---
  // Music, rising all round her as she dances: big, for she's small, and it's what says this is a dance.
  danceNotes: { shape: "note", from: { of: "kimi", name: "body", at: [0, 0.35, 0] }, spread: [0.34, 0.05, 0.2], colors: ["#7A4FE0", "#E0559A", "#2F8FD8"], every: 0.5, life: 2.2, velocity: [0, 0.42, 0], drift: 0.16, size: [0.1, 0.17], opacity: [1, 0.5], glow: 0.5, clearsIn: 0.5 },
  // Her big finish, and a win at his game: stars flying out from her.
  danceStars: { shape: "star", from: { of: "kimi", name: "body", at: [0, 0.25, 0] }, spread: [0.12, 0.1, 0.12], colors: ["#FFC928", "#FFD95C", "#F2719F"], every: 0.05, life: 0.9, velocity: [0, 0.35, 0], drift: 0.7, size: [0.065, 0.03], opacity: [1, 0.7], glow: 0.7 },
  // Her "Z"s, in her own purple, drifting off to the side: straight up, they would be lost in the pictures over his bed.
  kimiZs: { shape: "zed", from: { of: "kimi", name: "head", at: [0, 0.05, 0], above: 0.16 }, spread: [0.02, 0, 0.02], colors: ["#6A34E0"], every: 1.5, life: 3, velocity: [-0.15, 0.2, 0.11], drift: 0.03, size: [0.07, 0.16], opacity: [1, 0.6], glow: 0.5, clearsIn: 0.3 },
  // A hiccup of flame in her sleep, straight up.
  dreamFlame: { shape: "ball", from: SNOUT, spread: [0.012, 0.01, 0.012], colors: ["#FF8A3D", "#FFD45C", "#FF6A2B"], every: 0.012, life: 0.34, velocity: [0, 0.75, 0], drift: 0.12, size: [0.03, 0.075], opacity: [1, 0.5], glow: 1 },
};

/** News that can reach him on his phone, and the effects that burst from it. The rent has none: there's a banner for that (`moments`), and nothing on his phone. */
export const EVENT_POP_NAMES = ["viral", "big", "decent", "eh", "dead", "gained", "noGain", "lost", "rentPaid", "evicted"] as const;
export type EventPopName = (typeof EVENT_POP_NAMES)[number];
const EVENT_POPS: Readonly<Record<EventPopName, readonly EffectName[]>> = {
  viral: ["popHearts", "popStars"],
  big: ["popHearts"],
  decent: ["popFewHearts"],
  eh: ["popArrows"],
  dead: ["popPuff"],
  gained: ["popArrows"],
  noGain: ["popPuff"],
  lost: ["popPuff"],
  rentPaid: [],
  evicted: [],
};

/** The moving pictures a screen can show. */
export const PICTURE_NAMES = ["show", "game"] as const;
export type PictureName = (typeof PICTURE_NAMES)[number];

/**
 * One soft shape in a moving picture. Places and sizes are shares of the
 * picture: x from 0 (left) to 1 (right), y from 0 (bottom) to 1 (top).
 * - "disc": `size` is how far it reaches sideways and upwards, as shares of
 *   the picture's height (the same twice is round);
 * - "bar": a box, `size` its width and height;
 * - "hills": ground up to a wavy line at `at`'s height, `size` the width of
 *   one wave and how high it rolls.
 */
export interface PictureLayer {
  readonly shape: "disc" | "bar" | "hills";
  readonly color: string;
  readonly at: readonly [x: number, y: number];
  readonly size: readonly [width: number, height: number];
  /** More of the same, each this far from the last. */
  readonly copies?: number;
  readonly gap?: readonly [x: number, y: number];
  /** How far it drifts in a second; it comes back on the other side. */
  readonly scroll?: readonly [x: number, y: number];
  /** Hops up and down (or side to side): how far, and how often. */
  readonly bob?: { readonly by: readonly [x: number, y: number]; readonly perSecond: number };
}

/** A moving picture: a sky, and shapes painted over it from back to front. */
export interface PictureSpec {
  /** Top and bottom colour, and the top and bottom it sways to and back. */
  readonly sky: readonly [top: string, bottom: string, otherTop: string, otherBottom: string];
  /** How many times a second the sky sways there and back. */
  readonly skyPerSecond: number;
  readonly layers: readonly PictureLayer[];
}

const PICTURES: Readonly<Record<PictureName, PictureSpec>> = {
  // What he watches: a quiet evening landscape, clouds drifting over hills.
  show: {
    sky: ["#8FB2DC", "#F6D9C4", "#A79BD0", "#F2BFA8"],
    skyPerSecond: 0.06,
    layers: [
      { shape: "disc", color: "#FFF3D6", at: [0.68, 0.62], size: [0.17, 0.17], bob: { by: [0, 0.06], perSecond: 0.04 } },
      { shape: "disc", color: "#F7EDE6", at: [0.1, 0.8], size: [0.26, 0.09], copies: 3, gap: [0.45, -0.07], scroll: [0.02, 0] },
      { shape: "hills", color: "#9DB9A6", at: [0, 0.36], size: [0.8, 0.07], scroll: [0.012, 0] },
      { shape: "hills", color: "#7C9E8C", at: [0.3, 0.2], size: [1.1, 0.06], scroll: [0.02, 0] },
    ],
  },
  // What he plays: a bright running and jumping game, everything rushing by.
  game: {
    sky: ["#2FB4FF", "#7BE7FF", "#FF5FB0", "#FFD23F"],
    skyPerSecond: 0.7,
    layers: [
      { shape: "hills", color: "#8A4DFF", at: [0, 0.4], size: [0.5, 0.12], scroll: [-0.35, 0] },
      { shape: "bar", color: "#33D15B", at: [0.5, 0.1], size: [1.2, 0.24] },
      { shape: "bar", color: "#14843A", at: [0.1, 0.1], size: [0.1, 0.24], copies: 4, gap: [0.3, 0], scroll: [-0.9, 0] },
      { shape: "bar", color: "#FF7A1A", at: [0.5, 0.5], size: [0.2, 0.09], copies: 2, gap: [0.6, 0.16], scroll: [-0.9, 0] },
      { shape: "disc", color: "#FFE600", at: [0.2, 0.68], size: [0.08, 0.08], copies: 5, gap: [0.24, 0], scroll: [-0.9, 0] },
      { shape: "disc", color: "#FF2E4D", at: [0.3, 0.32], size: [0.14, 0.14], bob: { by: [0, 0.34], perSecond: 1.3 } },
      { shape: "disc", color: "#FFFFFF", at: [0.33, 0.35], size: [0.045, 0.045], bob: { by: [0, 0.34], perSecond: 1.3 } },
      { shape: "bar", color: "#FFFFFF", at: [0.2, 0.93], size: [0.3, 0.06] },
    ],
  },
};

/** One line of the neon sign: how tall its letters are and how far up from the sign's middle, in metres, its colour, and the paler colour in the middle of its tubes. */
export interface NeonLine {
  readonly size: number;
  readonly up: number;
  readonly color: string;
  readonly core: string;
}

/** The colours of the beach behind the home at one time of day (scene/beach.ts). */
export interface BeachLook {
  /** The sky from its top, through its middle, down to the skyline. */
  readonly top: string;
  readonly middle: string;
  readonly low: string;
  /** The small clouds: their tops and their flat feet. */
  readonly cloud: string;
  readonly cloudFoot: string;
  /** The sun, the moon, and the soft light round whichever is up. */
  readonly sun: string;
  readonly moon: string;
  readonly glow: string;
  /** The islands, the palms' trunks, and the little boat with its small sail (the big one is as pale as the clouds). */
  readonly island: string;
  readonly trunk: string;
  readonly boat: string;
  readonly sail: string;
  /** The sea at the skyline and by the beach, and its foam. */
  readonly seaFar: string;
  readonly sea: string;
  readonly foam: string;
  /** The sand by the water, and in front, where the home stands. */
  readonly sandFar: string;
  readonly sand: string;
  /** The colour of the home's shadow on the sand, and how strong it is, from 0 to 1. */
  readonly shadow: string;
  readonly shade: number;
  /** How far the stars and the moon are out, from 0 to 1. */
  readonly stars: number;
}

/** The beach behind the home: everything about it, its colours last. */
const BEACH = {
  /** How high the skyline and the water's edge are over the middle of the home's picture, as shares of its height. */
  skyline: 0.265,
  shore: 0.1,
  /** The water's edge bends in two waves: how far each goes up and down, how many of them there are across the home's height, and where they start. */
  bends: [{ far: 0.018, often: 0.8, from: 0.16 }, { far: 0.012, often: 1.75, from: 0 }],
  /**
   * The sun and the moon go by the shown time: the hours each is up (hours of
   * the clock: 29 = 5 in the morning), and from where to where, as shares of
   * the window's width. Both keep to the left, where the home's light comes
   * from all day and night, clear of the cloud he's in while he's out: the sun
   * comes up behind the home. `size` is how big across its half is, as a
   * share of the sky's height, within `least` and `most` CSS pixels. `steep`:
   * more than 1, and it stays low for longer, under the corner with his needs.
   */
  sun: { hours: [5.5, 20], across: [0.56, 0.09], size: 0.13, least: 13, most: 36 },
  /** The colours, the sun and the moon are put right again each time the shown time has moved on by this many seconds (or back): in that time the sun goes less than half a pixel. */
  moves: 10,
  /** The moon begins at the top of its way: it's there as soon as it's dark. */
  moon: { hours: [18.5, 30.5], across: [0.44, 0.05], size: 0.8 },
  steep: 1.7,
  /** How high both get: this far down the sky, as a share of it. Where the sky is tall (a phone held upright), they stay under his needs all the way: if those end in the upper `roomUnder` of it. */
  highest: 0.2,
  roomUnder: 0.5,
  /** Pixels between the needs and what's right under them. */
  underNeeds: 12,
  /**
   * The small clouds, always the same ones: where each is as the page opens,
   * as a share of the way across, how high in the room there is for them (0 is
   * just over the skyline, 1 right under his needs), how big across its half
   * is, as a share of the sky's height, how fast it is next to the others, and
   * whether its taller side is on the right. They're flat and pale, so
   * nobody takes one for the cloud he's in.
   */
  clouds: [
    { at: 0.16, up: 0.85, size: 0.25, speed: 1.05, right: true },
    { at: 0.36, up: 0.2, size: 0.21, speed: 0.85, right: false },
    { at: 0.55, up: 0.6, size: 0.23, speed: 1.15, right: false },
    { at: 0.8, up: 0.7, size: 0.22, speed: 0.95, right: true },
    { at: 0.94, up: 0.3, size: 0.26, speed: 1, right: false },
  ],
  /** Half of one is never wider than this share of the window's width, or than so many CSS pixels. */
  cloudMost: { share: 0.15, pixels: 64 },
  /** Seconds a small cloud takes to cross the window. Real ones, however fast game time runs, as for everything below. */
  cloudSeconds: 900,
  /** How well they cover what's behind them, from 0 to 1. */
  cloudStrength: 0.7,
  /** Near the cloud he's in they fade away: over this many pixels, and in this many seconds as it comes or goes. */
  clear: { over: 50, seconds: 2 },
  /** The two islands: where the middle of each is, as a share of the window's width, how wide and how tall half of it is, next to `islandSize`, and its palm: where it stands from there, how tall it is, and which way it leans. The right one is low, to stay under the rent tag. */
  islands: [
    { at: 0.045, half: [0.8, 0.28], palm: 0.05, palmTall: 0.52, leans: 1 },
    { at: 0.955, half: [0.95, 0.26], palm: -0.25, palmTall: 0.36, leans: -1 },
  ],
  /** That size: this share of the window's width, or of the sky's height if that's less. The boat is `boat` of it long. */
  islandSize: { width: 0.09, height: 0.6, boat: 0.36 },
  /** The little boat: where it is as the page opens, as a share of the way across, how far under the skyline it sails, as a share of how long it is (so far that its sail is never in front of the sun as that goes down), the seconds it takes to cross, and how it bobs, in CSS pixels and seconds. */
  boat: { at: 0.06, under: 1.2, seconds: 1500, bob: 0.6, bobSeconds: 6 },
  /** One line of foam comes and goes on the sand: how far, as a share of the home's height, and in how many seconds. */
  foam: { far: 0.007, seconds: 14 },
  /**
   * The stars: the sky is cut in squares of `apart` pixels, and each has the
   * next star of this list, or none. Where in its square it is, how big
   * (CSS pixels, half across), and where in its slow twinkle.
   */
  stars: {
    apart: 46,
    seconds: 7,
    list: [
      [0.3, 0.7, 1.2, 0.1], null, [0.75, 0.25, 1.7, 0.6], null, null, [0.45, 0.4, 1, 0.35], [0.2, 0.2, 1.4, 0.85], null, [0.6, 0.75, 1.1, 0.2], null, [0.8, 0.55, 1.5, 0.5], null,
      [0.35, 0.3, 1, 0.95], null, null, [0.7, 0.8, 1.3, 0.4], [0.25, 0.5, 1.1, 0.7], null, [0.55, 0.2, 1.6, 0.05], null, [0.4, 0.65, 1, 0.55], null, [0.75, 0.4, 1.2, 0.3],
    ] as readonly (readonly [x: number, y: number, size: number, twinkle: number] | null)[],
  },
};

const BEACH_DAY: BeachLook = {
  top: "#B9DCE4", middle: "#D6E7E2", low: "#FBEFD9",
  cloud: "#FBF6EA", cloudFoot: "#DDE5DF", sun: "#FFDF8E", moon: "#FBF0D2", glow: "#FFF1C4",
  island: "#A9C79F", trunk: "#C9B59A", boat: "#E5A389", sail: "#FFDF8E",
  seaFar: "#B4DAD8", sea: "#9ACDC9", foam: "#FFFAF0", sandFar: "#F2E2CB", sand: "#E3CDB1",
  shadow: "#8A6C55", shade: 0.5, stars: 0,
};
const BEACH_DAWN: BeachLook = {
  ...BEACH_DAY,
  top: "#C3CFE2", middle: "#EBD5D6", low: "#FFE0C6",
  cloud: "#FFF0E8", cloudFoot: "#EBCFCB", sun: "#FFD09A", glow: "#FFE7C2",
  island: "#B0B8A4", trunk: "#BFA596", sail: "#FFD09A", seaFar: "#E2D5D3", sea: "#B3C9CF", sandFar: "#F0D9CB", sand: "#DFC6B4",
};
const BEACH_EVENING: BeachLook = {
  top: "#BFA5BE", middle: "#EDB2A0", low: "#FFD7A3",
  cloud: "#FFD9C2", cloudFoot: "#E3A79F", sun: "#FF9F68", moon: "#FBF0D2", glow: "#FFDD9E",
  island: "#A98884", trunk: "#B58078", boat: "#C9776A", sail: "#FF9F68",
  seaFar: "#EDBBA2", sea: "#C79AA0", foam: "#FFE9CF", sandFar: "#EFC7A2", sand: "#D9AE8F",
  shadow: "#7C4F51", shade: 0.5, stars: 0,
};
const BEACH_NIGHT: BeachLook = {
  top: "#343A66", middle: "#4A4F80", low: "#77749F",
  cloud: "#6E70A0", cloudFoot: "#57598A", sun: "#FF9F68", moon: "#FBF0D2", glow: "#A9A9D6",
  island: "#3E4370", trunk: "#4A4877", boat: "#57507F", sail: "#8F86B0",
  seaFar: "#5F6596", sea: "#464E82", foam: "#A7A9CF", sandFar: "#6A6891", sand: "#565680",
  shadow: "#25264A", shade: 0.5, stars: 1,
};

/** How the home is lit at one time of day. */
export interface LightLook {
  /** The beach behind the home. */
  readonly beach: BeachLook;
  /** The soft fill from everywhere: its colour from above, from below, and how strong it is. */
  readonly sky: string;
  readonly ground: string;
  readonly soft: number;
  /** The sun, or the moon, which casts the shadows: its colour, how strong it is, and where it shines from. */
  readonly main: string;
  readonly strength: number;
  readonly from: Vec3;
  /** How far the lamps are on, from 0 (off) to 1. */
  readonly lamps: number;
  /** The colour of the window's glass. */
  readonly window: string;
}

/** Day: everything was first tuned in this light. */
const DAY = {
  beach: BEACH_DAY,
  sky: "#FFF4E8",
  ground: "#D8C6B4",
  soft: 1.3,
  main: "#FFE9D2",
  strength: 1.8,
  from: vec3(-6, 10, 7),
  lamps: 0,
  window: "#BFE3F2",
} satisfies LightLook;
const DAWN: LightLook = { beach: BEACH_DAWN, sky: "#FFEBE2", ground: "#D0BAC2", soft: 1.2, main: "#FFCFAE", strength: 1.7, from: [-10, 7, 5], lamps: 0, window: "#FFD3C4" };
const EVENING: LightLook = { beach: BEACH_EVENING, sky: "#FFE2CC", ground: "#CDADA6", soft: 1.15, main: "#FFB278", strength: 1.8, from: [-10, 6, 6], lamps: 0.6, window: "#FFB78A" };
/** Bright enough to read his face by: in a darker night, it was lost. Warm from below, or his brown fur goes as black as the patches round his eyes. */
const NIGHT: LightLook = { beach: BEACH_NIGHT, sky: "#BDC8F4", ground: "#B79FA0", soft: 1.45, main: "#BFCCFF", strength: 1.12, from: [-6, 10, 7], lamps: 1, window: "#39406E" };

/**
 * The light through the day, from the shown game time: which look it has at
 * each hour (Sydney time, 18.5 = 18:30), in order. Between two it blends from
 * one into the other; from the last it carries on to the first.
 */
const DAYLIGHT: readonly { readonly hour: number; readonly look: LightLook }[] = [
  { hour: 5.5, look: NIGHT },
  { hour: 6.5, look: DAWN },
  { hour: 8.5, look: DAY },
  { hour: 16.5, look: DAY },
  { hour: 18.5, look: EVENING },
  { hour: 20, look: NIGHT },
];

/** What the furniture can do in answer to them (which pieces each switches on is in `REACTIONS`). */
export const REACTION_NAMES = [
  "tvSoft",
  "tvGame",
  "stoveOn",
  "stoveNoodles",
  "sinkOn",
  "cleanPlates",
  "ringLight",
  "cameraLight",
  "laptop",
  "laptopPages",
  "fridgeOpen",
  "fridgeFood",
  "fridgePrepped",
  "blanket",
  "firstBox",
  "secondBox",
  "mess",
  "lampByBed",
  "otherLamps",
  "neonSign",
] as const;
export type ReactionName = (typeof REACTION_NAMES)[number];

/** One reaction: the furniture's pieces it switches on, each as "furniture.piece". */
export interface ReactionSpec {
  readonly pieces: readonly string[];
  /** It grows with the action (a share of its pieces' parts for how far through it is), instead of being simply on. */
  readonly growing?: boolean;
  /** The moving picture its screen shows. */
  readonly picture?: PictureName;
}

const REACTIONS: Readonly<Record<ReactionName, ReactionSpec>> = {
  tvSoft: { pieces: ["tv.screen"], picture: "show" },
  tvGame: { pieces: ["tv.screen"], picture: "game" },
  stoveOn: { pieces: ["stove.burner", "stove.pan"] },
  stoveNoodles: { pieces: ["stove.burner", "stove.pot", "stove.openCup"] },
  sinkOn: { pieces: ["sink.water"] },
  cleanPlates: { pieces: ["sink.cleanPlates"], growing: true },
  ringLight: { pieces: ["ringLight.ring"] },
  cameraLight: { pieces: ["camera.recordLight"] },
  laptop: { pieces: ["desk.laptop"] },
  laptopPages: { pieces: ["desk.laptopPages"] },
  fridgeOpen: { pieces: ["fridge.door", "fridge.inside"] },
  fridgeFood: { pieces: ["fridge.food"] },
  fridgePrepped: { pieces: ["fridge.prepped"] },
  blanket: { pieces: ["bed.blanket"] },
  // Moving out: one for each trip he has made to the door.
  firstBox: { pieces: ["movingBoxes.first"] },
  secondBox: { pieces: ["movingBoxes.second"] },
  mess: { pieces: MESS.map(({ name }) => `${name}.heap`) },
  lampByBed: { pieces: ["nightstand.lamp"] },
  otherLamps: { pieces: ["couchLamp.lamp"] },
  neonSign: { pieces: ["neonSign.light"] },
};

// --- Characters -------------------------------------------------------------

/** Mando's palette (art-style.md). */
const MANDO_COLORS = {
  fur: "#8A7766",
  tuft: "#7A6757",
  face: "#EADFCB",
  eyePatches: "#4B3A2F",
  nose: "#3A2C24",
  shirt: "#F28C5B",
  flower: "#FFE3D3",
  flowerCentre: "#F2C14E",
  leaf: "#4FA37A",
  shorts: "#D9C7A0",
  slides: "#3E8E9B",
  claws: "#EADFCB",
  eyeWhite: "#FFF8EE",
  /** His pupils and the inside of his open mouth: darker than his nose. */
  pupil: "#2A1E18",
  mouth: "#5A2E2A",
  tongue: "#E58C8C",
  /** The soft pink blush on his cheeks. */
  blush: "#EDB1A8",
  /** The guilty face's sweat drop. */
  sweat: "#9BD3F0",
};

/**
 * The moods each of them can show: the world's own lists (the optional
 * `mood` on their replies). The first is the default, shown until another
 * arrives.
 */
export { KIMI_MOODS, MANDO_MOODS };
export type MandoMoodName = MandoMood;
export type KimiMoodName = KimiMood;

/** Mando's faces: one for each mood, one for while he's asleep, whatever his mood, and one with an eye open, for a sleeper who peeks. */
export const MANDO_FACE_NAMES = [...MANDO_MOODS, "asleep", "oneEye"] as const;
export type MandoFaceName = (typeof MANDO_FACE_NAMES)[number];

/** The name of the piece holding one of Mando's faces: "bored" → "faceBored". */
export function faceName(face: MandoFaceName): string {
  return `face${face.charAt(0).toUpperCase()}${face.slice(1)}`;
}

/** A pair of eyes: a white on each eye patch, with a pupil (left eye +x first). */
function eyes(white: { radius: number; stretch: Vec3; y: number }, pupil: { radius: number; dx: number; dy: number }): Part[] {
  return [1, -1].flatMap((side) => [
    { shape: "sphere", radius: white.radius, stretch: white.stretch, at: [side * 0.075, white.y, 0.258], color: MANDO_COLORS.eyeWhite },
    { shape: "sphere", radius: pupil.radius, at: [side * 0.075 + pupil.dx, white.y + pupil.dy, 0.268], color: MANDO_COLORS.pupil },
  ] satisfies Part[]);
}

/** One closed eye: two short cream lines meeting in a low point. His left one at 1, his right at -1. */
const closedEye = (side: number): Part[] =>
  [1, -1].map((end) => ({ shape: "capsule", radius: 0.005, length: 0.026, at: [side * 0.075 + end * 0.013, 0.23, 0.262], turn: [0, 0, end * -65], color: MANDO_COLORS.face }));

/** The blush, the same on every face. */
const BLUSH: Part[] = [1, -1].map((side) => ({
  shape: "sphere",
  radius: 0.03,
  stretch: [1.3, 0.6, 0.3],
  at: [side * 0.115, 0.165, 0.225],
  color: MANDO_COLORS.blush,
}));

/**
 * His faces, one per mood (art-style.md) and one asleep, on the front of his
 * head. Only one is shown at a time. The fur, cream mask, eye patches and nose are on
 * the head itself and never change. "oneEye" is for a sleeper who peeks.
 */
const MANDO_FACES: Readonly<Record<MandoFaceName, readonly Part[]>> = {
  // Sleepy half-closed eyes, a lazy half-smile.
  bored: [
    ...eyes({ radius: 0.026, stretch: [1, 0.35, 0.5], y: 0.236 }, { radius: 0.009, dx: 0, dy: -0.002 }),
    { shape: "capsule", radius: 0.007, length: 0.045, at: [0.008, 0.118, 0.232], turn: [0, 0, 80], color: MANDO_COLORS.mouth },
    ...BLUSH,
  ],
  // Eyes narrowed and sliding sideways, a lopsided smirk up to one side.
  smug: [
    ...eyes({ radius: 0.026, stretch: [1, 0.28, 0.5], y: 0.238 }, { radius: 0.008, dx: 0.012, dy: 0 }),
    { shape: "capsule", radius: 0.008, length: 0.06, at: [0.018, 0.122, 0.232], turn: [0, 0, 62], color: MANDO_COLORS.mouth },
    ...BLUSH,
  ],
  // Wide eyes looking away to the side, a small wobbly mouth, and a sweat drop.
  guilty: [
    ...eyes({ radius: 0.026, stretch: [1, 0.8, 0.5], y: 0.242 }, { radius: 0.011, dx: -0.013, dy: 0.002 }),
    { shape: "capsule", radius: 0.006, length: 0.03, at: [0, 0.115, 0.233], turn: [0, 0, 95], color: MANDO_COLORS.mouth },
    { shape: "sphere", radius: 0.022, stretch: [0.75, 1.15, 0.75], at: [0.2, 0.33, 0.12], color: MANDO_COLORS.sweat },
    ...BLUSH,
  ],
  // Big round sparkly eyes, a wide open smile.
  excited: [
    ...eyes({ radius: 0.032, stretch: [1, 1.05, 0.5], y: 0.244 }, { radius: 0.017, dx: 0, dy: -0.002 }),
    ...[1, -1].map(
      (side): Part => ({ shape: "sphere", radius: 0.006, at: [side * 0.075 + 0.006, 0.252, 0.276], color: MANDO_COLORS.eyeWhite }),
    ),
    { shape: "sphere", radius: 0.034, stretch: [1.35, 0.75, 0.35], at: [0, 0.112, 0.226], color: MANDO_COLORS.mouth },
    { shape: "sphere", radius: 0.018, stretch: [1.3, 0.6, 0.35], at: [0, 0.098, 0.234], color: MANDO_COLORS.tongue },
    ...BLUSH,
  ],
  // Closed eyes. A small mouth, a little open.
  asleep: [
    ...[1, -1].flatMap(closedEye),
    { shape: "sphere", radius: 0.016, stretch: [1, 0.75, 0.5], at: [0.01, 0.115, 0.232], color: MANDO_COLORS.mouth },
    ...BLUSH,
  ],
  // The same, but for his left eye: wide open.
  oneEye: [
    ...closedEye(-1),
    ...eyes({ radius: 0.034, stretch: [1, 1, 0.5], y: 0.244 }, { radius: 0.015, dx: 0.003, dy: -0.002 }).slice(0, 2),
    { shape: "sphere", radius: 0.016, stretch: [1, 0.75, 0.5], at: [0.01, 0.115, 0.232], color: MANDO_COLORS.mouth },
    ...BLUSH,
  ],
};

/** A hibiscus on his shirt: a pale flower, a yellow centre and a leaf, flat against the shirt at `at`. */
function hibiscus(at: Vec3, leafSide: number): Part[] {
  const [x, y, z] = at;
  return [
    { shape: "sphere", radius: 0.05, stretch: [1, 1, 0.35], at, color: MANDO_COLORS.flower },
    { shape: "sphere", radius: 0.018, at: [x, y, z + 0.015], color: MANDO_COLORS.flowerCentre },
    { shape: "sphere", radius: 0.04, stretch: [1.4, 0.6, 0.3], at: [x + leafSide * 0.06, y - 0.06, z - 0.01], color: MANDO_COLORS.leaf },
  ];
}

/** How far his arms splay out from his sides at rest (degrees), so they clear his round belly. The clips start from it. */
const ARM_SPLAY = 15;

/** One of Mando's arms, hanging from the shoulder: short coral sleeve, long furry arm, three cream claws. */
function mandoArm(name: string, side: number): PartGroup {
  return {
    name,
    pivot: [side * 0.27, 0.92, 0],
    turn: [0, 0, side * ARM_SPLAY],
    parts: [
      { shape: "capsule", radius: 0.065, length: 0.32, at: [0, -0.25, 0], color: MANDO_COLORS.fur },
      ...[-0.025, 0, 0.025].map(
        (clawX): Part => ({ shape: "capsule", radius: 0.014, length: 0.04, at: [clawX, -0.49, 0.02], color: MANDO_COLORS.claws }),
      ),
    ],
    // A marker at his claws, turned back so it lines up with his body at rest: what he holds hangs here.
    children: [
      { name: side > 0 ? "gripLeft" : "gripRight", pivot: [0, -0.5, 0.03], turn: [0, 0, -side * ARM_SPLAY], parts: [] },
      { name: side > 0 ? "wornSleeveLeft" : "wornSleeveRight", pivot: [0, 0, 0], parts: [{ shape: "capsule", radius: 0.085, length: 0.08, at: [0, -0.07, 0], color: MANDO_COLORS.shirt }] },
      { name: side > 0 ? "bareShoulderLeft" : "bareShoulderRight", pivot: [0, 0, 0], parts: [{ shape: "sphere", radius: 0.085, at: [side * -0.03, -0.03, 0], color: MANDO_COLORS.fur }] },
    ],
  };
}

/**
 * One of Mando's legs, from its hip joint: khaki shorts over the thigh, short
 * furry leg, a teal slide. `side` is +1 for his left (+x), −1 for his right.
 */
function mandoLeg(name: string, side: number): PartGroup {
  return {
    name,
    pivot: [side * 0.11, 0, 0],
    parts: [{ shape: "capsule", radius: 0.085, length: 0.2, at: [0, -0.225, 0], color: MANDO_COLORS.fur }],
    children: [
      {
        name: side > 0 ? "wornShortsAndSlideLeft" : "wornShortsAndSlideRight",
        pivot: [0, 0, 0],
        parts: [
          { shape: "capsule", radius: 0.11, length: 0.08, at: [0, -0.08, 0], color: MANDO_COLORS.shorts },
          { shape: "box", size: [0.15, 0.05, 0.26], round: 0.025, at: [0, -0.425, 0.03], color: MANDO_COLORS.slides },
        ],
      },
      {
        name: side > 0 ? "bareLegLeft" : "bareLegRight",
        pivot: [0, 0, 0],
        parts: [
          { shape: "capsule", radius: 0.09, length: 0.08, at: [0, -0.08, 0], color: MANDO_COLORS.fur },
          { shape: "sphere", radius: 0.08, stretch: [0.95, 0.55, 1.4], at: [0, -0.405, 0.035], color: MANDO_COLORS.fur },
        ],
      },
    ],
  };
}

/**
 * Placeholder Mando: a sloth of about 1.55 m with a big head (a third of his
 * height, art-style.md's head to body of about 1:2), in his coral Hawaiian
 * shirt, khaki shorts and teal slides. Feet at the origin, facing +z. Step 9 replaces this with the Blender model.
 */
const MANDO_MODEL: PartGroup = {
  name: "body",
  pivot: [0, 0, 0],
  parts: [],
  children: [
    {
      // Hips in shorts, then the round shirted belly. (What he wears is named "worn…", and the fur under it "bare…".)
      name: "wornShirtAndShorts",
      pivot: [0, 0, 0],
      parts: [
        { shape: "sphere", radius: 0.22, stretch: [1, 0.55, 0.85], at: [0, 0.5, 0], color: MANDO_COLORS.shorts },
        { shape: "sphere", radius: 0.26, stretch: [1, 1.15, 0.85], at: [0, 0.72, 0], color: MANDO_COLORS.shirt },
        ...hibiscus([0.1, 0.8, 0.2], 1),
        ...hibiscus([-0.12, 0.6, 0.18], 1),
      ],
    },
    {
      name: "bareBody",
      pivot: [0, 0, 0],
      parts: [
        { shape: "sphere", radius: 0.19, stretch: [1, 0.75, 0.9], at: [0, 0.53, 0], color: MANDO_COLORS.fur },
        { shape: "sphere", radius: 0.255, stretch: [1, 1.15, 0.85], at: [0, 0.72, 0], color: MANDO_COLORS.fur },
      ],
    },
    {
      // From the hips down, so sitting can swing both legs forward; each leg
      // also has its own hip joint, so walking can swing them in turn.
      name: "legs",
      pivot: [0, 0.45, 0],
      parts: [],
      children: [mandoLeg("legLeft", 1), mandoLeg("legRight", -1)],
    },
    {
      name: "head",
      pivot: [0, 1, 0],
      parts: [
        { shape: "sphere", radius: 0.25, at: [0, 0.24, 0], color: MANDO_COLORS.fur },
        // Cream face mask, dark droopy eye patches, big nose. The eyes and mouth are his face, which changes with his mood (below).
        { shape: "sphere", radius: 0.19, stretch: [1.05, 0.85, 0.5], at: [0, 0.21, 0.15], color: MANDO_COLORS.face },
        { shape: "sphere", radius: 0.065, stretch: [1.3, 0.8, 0.4], at: [-0.075, 0.24, 0.235], color: MANDO_COLORS.eyePatches },
        { shape: "sphere", radius: 0.065, stretch: [1.3, 0.8, 0.4], at: [0.075, 0.24, 0.235], color: MANDO_COLORS.eyePatches },
        { shape: "sphere", radius: 0.04, stretch: [1.3, 0.9, 0.8], at: [0, 0.17, 0.27], color: MANDO_COLORS.nose },
        // The scruffy tuft on top.
        { shape: "sphere", radius: 0.06, at: [0, 0.48, 0], color: MANDO_COLORS.tuft },
        { shape: "sphere", radius: 0.05, at: [-0.06, 0.465, 0.03], color: MANDO_COLORS.tuft },
        { shape: "sphere", radius: 0.05, at: [0.06, 0.465, 0.03], color: MANDO_COLORS.tuft },
      ],
      // His faces, each named "face" + its name ("faceBored"…); only one is shown at a time.
      children: MANDO_FACE_NAMES.map((face) => ({ name: faceName(face), pivot: [0, 0, 0], parts: MANDO_FACES[face] })),
    },
    // Arms are named for his own left and right (he faces +z, so his left is +x), like a rig's bones.
    mandoArm("armLeft", 1),
    mandoArm("armRight", -1),
    // A marker in front of his belly at hand height: what he carries in both arms (a box, the controller).
    { name: "gripFront", pivot: [0, 0.78, 0.32], parts: [] },
  ],
};

/** Kimi's palette (art-style.md). */
const KIMI_COLORS = {
  body: KIMI_BLUE,
  belly: "#C9B8F5",
  snout: "#7E9BF0",
  wings: "#8B6BDA",
  wingsInner: "#B29CEB",
  horns: "#7B5CCB",
  cheeks: "#F4A6C6",
  eyes: "#2A2440",
};

/** One of Kimi's wings, from where it joins her back: purple outside, lilac inside. */
function kimiWing(name: string, side: number): PartGroup {
  return {
    name,
    pivot: [side * 0.06, 0.2, -0.06],
    turn: [0, side * -30, side * 20],
    parts: [
      { shape: "sphere", radius: 0.09, stretch: [1, 0.6, 0.15], at: [side * 0.08, 0.03, 0], color: KIMI_COLORS.wings },
      { shape: "sphere", radius: 0.065, stretch: [1, 0.55, 0.15], at: [side * 0.075, 0.03, 0.01], color: KIMI_COLORS.wingsInner },
    ],
  };
}

/**
 * Placeholder Kimi: a tiny round dragon, about three quarters the height of
 * Mando's head. Her wings, tail and head are separate pieces so code can
 * animate them (step 5). Her origin is under her feet, facing +z.
 */
const KIMI_MODEL: PartGroup = {
  name: "body",
  pivot: [0, 0, 0],
  parts: [
    { shape: "sphere", radius: 0.1, stretch: [1, 1.15, 0.95], at: [0, 0.13, 0], color: KIMI_COLORS.body },
    { shape: "sphere", radius: 0.075, stretch: [0.9, 1.1, 0.5], at: [0, 0.12, 0.06], color: KIMI_COLORS.belly },
    // Little arms and feet.
    { shape: "sphere", radius: 0.025, at: [-0.09, 0.14, 0.05], color: KIMI_COLORS.body },
    { shape: "sphere", radius: 0.025, at: [0.09, 0.14, 0.05], color: KIMI_COLORS.body },
    { shape: "sphere", radius: 0.03, stretch: [1, 0.7, 1.2], at: [-0.05, 0.021, 0.03], color: KIMI_COLORS.body },
    { shape: "sphere", radius: 0.03, stretch: [1, 0.7, 1.2], at: [0.05, 0.021, 0.03], color: KIMI_COLORS.body },
  ],
  children: [
    {
      name: "head",
      pivot: [0, 0.22, 0],
      parts: [
        { shape: "sphere", radius: 0.085, at: [0, 0.08, 0], color: KIMI_COLORS.body },
        { shape: "sphere", radius: 0.05, stretch: [1.1, 0.8, 0.9], at: [0, 0.055, 0.075], color: KIMI_COLORS.snout },
        { shape: "sphere", radius: 0.014, at: [-0.04, 0.1, 0.072], color: KIMI_COLORS.eyes },
        { shape: "sphere", radius: 0.014, at: [0.04, 0.1, 0.072], color: KIMI_COLORS.eyes },
        { shape: "sphere", radius: 0.02, stretch: [1, 0.6, 0.4], at: [-0.062, 0.06, 0.06], color: KIMI_COLORS.cheeks },
        { shape: "sphere", radius: 0.02, stretch: [1, 0.6, 0.4], at: [0.062, 0.06, 0.06], color: KIMI_COLORS.cheeks },
        { shape: "capsule", radius: 0.014, length: 0.04, at: [-0.035, 0.165, -0.02], turn: [-20, 0, 15], color: KIMI_COLORS.horns },
        { shape: "capsule", radius: 0.014, length: 0.04, at: [0.035, 0.165, -0.02], turn: [-20, 0, -15], color: KIMI_COLORS.horns },
      ],
    },
    // Named for her own left and right (she faces +z, so her left is +x).
    kimiWing("wingLeft", 1),
    kimiWing("wingRight", -1),
    {
      name: "tail",
      pivot: [0, 0.07, -0.08],
      parts: [
        { shape: "capsule", radius: 0.025, length: 0.1, at: [0, -0.01, -0.06], turn: [-70, 0, 0], color: KIMI_COLORS.body },
        { shape: "sphere", radius: 0.03, stretch: [1, 0.7, 1.3], at: [0, -0.02, -0.14], color: KIMI_COLORS.wings },
      ],
    },
  ],
};

/** How Mando holds himself at a spot: standing, sitting or lying. */
export type Pose = "stand" | "sit" | "lie";

/** The names of Mando's animation clips, whether stand-ins or from a GLB. */
export const CLIP_NAMES = [
  "idle",
  "walk",
  "sit",
  "sitPhone",
  "sitGaming",
  "lieDown",
  "eat",
  "talk",
  "stir",
  "scrub",
  "wash",
  "mop",
  "carry",
  "walkCarry",
  "sitTalk",
  "vlog",
  "type",
  "search",
  "phoneUp",
  "phoneClose",
  "phoneCall",
  "cheer",
  "slump",
  "found",
  "watch",
  "turnStep",
  // His second helping of gags in the kitchen, and while he talks or searches.
  "forkOnNose",
  "sniffPlate",
  "warmClaws",
  "steamFluff",
  "thisMany",
  "goldenBox",
  "cupStuck",
  "blowHard",
  // His second helping of gags with the dishes, talking and searching.
  "slipperyPlate",
  "foamMoustache",
  "spongeSquirt",
  "stuckShrug",
  "whoMe",
  "whoMeSeated",
  "itchyBack",
  "noPockets",
  "sneaksUpOnIt",
  "tossDough",
  "spinDough",
  "throwDough",
  "stealSlice",
  // At the pizza shop, a second helping (blender/gag_clips_pizza.py).
  "wearDough",
  "tossAsleep",
  "stackBoxes",
  "pizzaFace",
  // His second helping of gags at the desk, filming, cleaning, in the shower and packing.
  "spinStool",
  "emptyMug",
  "teethInLens",
  "hairWontLie",
  "slipSave",
  "shinySpot",
  "soapWins",
  "dogShake",
  "boxGivesWay",
  "hidesInBox",
  // His gags in the kitchen, and while he talks or searches.
  "flipPan",
  "allTheSalt",
  "plateMirror",
  "lastBubble",
  "forkPlane",
  "inTheLight",
  "cantChoose",
  "whereIsIt",
  "chinOnTable",
  "endlessNoodle",
  "bigStory",
  "bigStorySeated",
  "notAtHer",
  "notAtHerSeated",
  "foundACrisp",
  "underHisFoot",
  // His gags on the couch and in bed (blender/gag_clips_couch.py).
  "raceFall",
  "jumpUp",
  "tvHides",
  "airSnack",
  "phoneOnFace",
  "phoneSideways",
  "napFall",
  "napPeek",
  "blanketFoot",
  "pillowHug",
  "postPress",
  "statsPeek",
  "statsCount",
  // In the cloud while he's out shopping (blender/gag_clips_shopping.py).
  "pushTrolley",
  "pushPile",
  "rideTrolley",
  "pushInCircles",
  // The same, a second helping (blender/gag_clips_more_shopping.py).
  "hideLettuce",
  "melonPillow",
  "tinPyramid",
  // In the cloud while he's out shopping for fun (blender/gag_clips_out_shop.py).
  "browseRail",
  "hatTower",
  "lateReflection",
  "lostInCoat",
  "coolShades",
  // In the cloud while he's at the arcade (blender/gag_clips_out_arcade.py).
  "playClaw",
  "dancesTooSoon",
  "stickComesOff",
  "moleHitsBack",
  "swapsPlaces",
  // At the beach (blender/gag_clips_out_beach.py).
  "sunbathe",
  "shareIceCream",
  "buriedSneeze",
  "upTheParasol",
  "blowUpDuck",
  // Gags at his desk, filming, cleaning, in the shower, and packing.
  "mopDance",
  "rugSweep",
  "mopGuitar",
  "holdPose",
  "knockRing",
  "practiseSurprise",
  "kissCut",
  "headOnKeys",
  "concertPianist",
  "singInShower",
  "foamStyles",
  "bottomStays",
  "hugPillow",
  // His second helping of gags on the couch and in bed (blender/gag_clips_more_couch.py).
  "ownHighFive",
  "quitsTheGame",
  "arguesWithTv",
  "nodsOffAtTv",
  "sinksScrolling",
  "heartByAccident",
  "scratchAndKick",
  "wideAwake",
  // His second helping for the bed, posting and his followers.
  "giantZ",
  "dreamDrives",
  "blanketRoll",
  "kissPhone",
  "holdsBreath",
  "sitsOnPhone",
  "armsLength",
  "wipesScreen",
] as const;
export type ClipName = (typeof CLIP_NAMES)[number];

/**
 * A stand-in clip for the placeholder, until real clips exist: how long one
 * loop takes, and for each piece a list of [seconds, x, y, z] turns in
 * degrees (the last key should match the first, so the loop is seamless).
 * Pieces it leaves out stay at their resting angle.
 */
export interface StandInClip {
  readonly seconds: number;
  readonly keys: Readonly<Record<string, readonly (readonly [seconds: number, x: number, y: number, z: number])[]>>;
}

/** A piece held still at one angle for a whole loop. */
const hold = (seconds: number, x: number, y: number, z: number): (readonly [number, number, number, number])[] => [
  [0, x, y, z],
  [seconds, x, y, z],
];

/**
 * The stand-in clips: simple poses with a little life, made only of joint
 * turns (no moving about: the director puts him in place and at the right
 * height). Negative x swings a leg or arm forward; positive x tips the head
 * down.
 */
const DRAWN_STAND_INS = {
  idle: {
    seconds: 4,
    keys: {
      head: [[0, 0, 0, 0], [2, 4, 3, 0], [4, 0, 0, 0]],
      armLeft: [[0, 0, 0, ARM_SPLAY], [2, 0, 0, ARM_SPLAY + 3], [4, 0, 0, ARM_SPLAY]],
      armRight: [[0, 0, 0, -ARM_SPLAY], [2, 0, 0, -ARM_SPLAY - 3], [4, 0, 0, -ARM_SPLAY]],
    },
  },
  walk: {
    // One stride each side, a slow sloth shuffle.
    seconds: 1.2,
    keys: {
      legLeft: [[0, 25, 0, 0], [0.6, -25, 0, 0], [1.2, 25, 0, 0]],
      legRight: [[0, -25, 0, 0], [0.6, 25, 0, 0], [1.2, -25, 0, 0]],
      armLeft: [[0, -20, 0, ARM_SPLAY], [0.6, 20, 0, ARM_SPLAY], [1.2, -20, 0, ARM_SPLAY]],
      armRight: [[0, 20, 0, -ARM_SPLAY], [0.6, -20, 0, -ARM_SPLAY], [1.2, 20, 0, -ARM_SPLAY]],
      head: [[0, 0, -3, 0], [0.6, 0, 3, 0], [1.2, 0, -3, 0]],
    },
  },
  sit: {
    seconds: 4,
    keys: {
      legs: hold(4, -90, 0, 0),
      armLeft: hold(4, -30, 0, 10),
      armRight: hold(4, -30, 0, -10),
      head: [[0, 0, 0, 0], [2, 3, -4, 0], [4, 0, 0, 0]],
    },
  },
  sitPhone: {
    // Phone up in his right claws, head down to it, thumb-scrolling.
    seconds: 2,
    keys: {
      legs: hold(2, -90, 0, 0),
      armLeft: hold(2, -30, 0, 10),
      armRight: [[0, -95, 0, 30], [1, -100, 0, 32], [2, -95, 0, 30]],
      head: hold(2, 20, 0, 0),
    },
  },
  sitGaming: {
    // Both claws out front on a controller, jiggling.
    seconds: 0.8,
    keys: {
      legs: hold(0.8, -90, 0, 0),
      armLeft: [[0, -65, 0, -28], [0.4, -69, 0, -26], [0.8, -65, 0, -28]],
      armRight: [[0, -65, 0, 28], [0.4, -61, 0, 26], [0.8, -65, 0, 28]],
      head: hold(0.8, 6, 0, 0),
    },
  },
  lieDown: {
    // On his back, arms flopped out, breathing slowly.
    seconds: 5,
    keys: {
      body: hold(5, -90, 0, 0),
      armLeft: hold(5, 0, 0, 35),
      armRight: hold(5, 0, 0, -35),
      head: [[0, 0, 0, 0], [2.5, 0, 6, 0], [5, 0, 0, 0]],
    },
  },
  eat: {
    // Sitting, right claws to his mouth and back.
    seconds: 2,
    keys: {
      legs: hold(2, -90, 0, 0),
      armLeft: hold(2, -45, 0, -5),
      armRight: [[0, -45, 0, 5], [0.8, -125, 0, 25], [1.3, -125, 0, 25], [2, -45, 0, 5]],
      head: [[0, 0, 0, 0], [0.9, -6, 0, 0], [1.4, 4, 0, 0], [2, 0, 0, 0]],
    },
  },
  talk: {
    // Standing, nodding along and waving a claw about.
    seconds: 1.6,
    keys: {
      head: [[0, 0, 0, 0], [0.4, -5, 4, 0], [0.8, 3, -2, 0], [1.2, -4, 0, 0], [1.6, 0, 0, 0]],
      armLeft: hold(1.6, 0, 0, ARM_SPLAY),
      armRight: [[0, -20, 0, -25], [0.5, -45, 0, -35], [1.1, -30, 0, -20], [1.6, -20, 0, -25]],
    },
  },
} as const satisfies Partial<Record<ClipName, StandInClip>>;

/** Every clip's stand-in: its own, or the nearest one there is (the placeholder is only seen if the real model's file is missing). */
const STAND_IN_CLIPS: Readonly<Record<ClipName, StandInClip>> = {
  ...DRAWN_STAND_INS,
  stir: DRAWN_STAND_INS.talk,
  scrub: DRAWN_STAND_INS.talk,
  wash: DRAWN_STAND_INS.talk,
  mop: DRAWN_STAND_INS.talk,
  carry: DRAWN_STAND_INS.idle,
  walkCarry: DRAWN_STAND_INS.walk,
  sitTalk: DRAWN_STAND_INS.sit,
  vlog: DRAWN_STAND_INS.talk,
  type: DRAWN_STAND_INS.sitGaming,
  search: DRAWN_STAND_INS.idle,
  phoneUp: DRAWN_STAND_INS.sitPhone,
  phoneClose: DRAWN_STAND_INS.sitPhone,
  phoneCall: DRAWN_STAND_INS.sitPhone,
  cheer: DRAWN_STAND_INS.sitPhone,
  slump: DRAWN_STAND_INS.sitPhone,
  found: DRAWN_STAND_INS.talk,
  watch: DRAWN_STAND_INS.sit,
  turnStep: DRAWN_STAND_INS.walk,
  // His second helping of gags in the kitchen, and while he talks or searches.
  forkOnNose: DRAWN_STAND_INS.eat,
  sniffPlate: DRAWN_STAND_INS.eat,
  warmClaws: DRAWN_STAND_INS.talk,
  steamFluff: DRAWN_STAND_INS.talk,
  thisMany: DRAWN_STAND_INS.eat,
  goldenBox: DRAWN_STAND_INS.eat,
  cupStuck: DRAWN_STAND_INS.eat,
  blowHard: DRAWN_STAND_INS.eat,
  // His second helping of gags with the dishes, talking and searching.
  slipperyPlate: DRAWN_STAND_INS.talk,
  foamMoustache: DRAWN_STAND_INS.talk,
  spongeSquirt: DRAWN_STAND_INS.talk,
  stuckShrug: DRAWN_STAND_INS.talk,
  whoMe: DRAWN_STAND_INS.talk,
  whoMeSeated: DRAWN_STAND_INS.eat,
  itchyBack: DRAWN_STAND_INS.talk,
  noPockets: DRAWN_STAND_INS.talk,
  sneaksUpOnIt: DRAWN_STAND_INS.talk,
  tossDough: DRAWN_STAND_INS.talk,
  spinDough: DRAWN_STAND_INS.talk,
  throwDough: DRAWN_STAND_INS.talk,
  stealSlice: DRAWN_STAND_INS.talk,
  // At the pizza shop, a second helping (blender/gag_clips_pizza.py).
  wearDough: DRAWN_STAND_INS.talk,
  tossAsleep: DRAWN_STAND_INS.talk,
  stackBoxes: DRAWN_STAND_INS.talk,
  pizzaFace: DRAWN_STAND_INS.talk,
  // His second helping of gags at the desk, filming, cleaning, in the shower and packing.
  spinStool: DRAWN_STAND_INS.sit,
  emptyMug: DRAWN_STAND_INS.sit,
  teethInLens: DRAWN_STAND_INS.sit,
  hairWontLie: DRAWN_STAND_INS.talk,
  slipSave: DRAWN_STAND_INS.talk,
  shinySpot: DRAWN_STAND_INS.talk,
  soapWins: DRAWN_STAND_INS.talk,
  dogShake: DRAWN_STAND_INS.talk,
  boxGivesWay: DRAWN_STAND_INS.idle,
  hidesInBox: DRAWN_STAND_INS.idle,
  // His gags in the kitchen, and while he talks or searches.
  flipPan: DRAWN_STAND_INS.talk,
  allTheSalt: DRAWN_STAND_INS.talk,
  plateMirror: DRAWN_STAND_INS.talk,
  lastBubble: DRAWN_STAND_INS.talk,
  forkPlane: DRAWN_STAND_INS.eat,
  inTheLight: DRAWN_STAND_INS.talk,
  cantChoose: DRAWN_STAND_INS.eat,
  whereIsIt: DRAWN_STAND_INS.eat,
  chinOnTable: DRAWN_STAND_INS.eat,
  endlessNoodle: DRAWN_STAND_INS.eat,
  bigStory: DRAWN_STAND_INS.talk,
  bigStorySeated: DRAWN_STAND_INS.eat,
  notAtHer: DRAWN_STAND_INS.talk,
  notAtHerSeated: DRAWN_STAND_INS.eat,
  foundACrisp: DRAWN_STAND_INS.talk,
  underHisFoot: DRAWN_STAND_INS.talk,
  // His gags on the couch and in bed (blender/gag_clips_couch.py).
  raceFall: DRAWN_STAND_INS.sitGaming,
  jumpUp: DRAWN_STAND_INS.sitGaming,
  tvHides: DRAWN_STAND_INS.sit,
  airSnack: DRAWN_STAND_INS.sit,
  phoneOnFace: DRAWN_STAND_INS.sitPhone,
  phoneSideways: DRAWN_STAND_INS.sitPhone,
  napFall: DRAWN_STAND_INS.lieDown,
  napPeek: DRAWN_STAND_INS.lieDown,
  blanketFoot: DRAWN_STAND_INS.lieDown,
  pillowHug: DRAWN_STAND_INS.lieDown,
  postPress: DRAWN_STAND_INS.sitPhone,
  statsPeek: DRAWN_STAND_INS.sitPhone,
  statsCount: DRAWN_STAND_INS.sitPhone,
  pushTrolley: DRAWN_STAND_INS.talk,
  pushPile: DRAWN_STAND_INS.talk,
  rideTrolley: DRAWN_STAND_INS.talk,
  pushInCircles: DRAWN_STAND_INS.talk,
  // The same, a second helping (blender/gag_clips_more_shopping.py).
  hideLettuce: DRAWN_STAND_INS.talk,
  melonPillow: DRAWN_STAND_INS.talk,
  tinPyramid: DRAWN_STAND_INS.talk,
  browseRail: DRAWN_STAND_INS.talk,
  hatTower: DRAWN_STAND_INS.talk,
  lateReflection: DRAWN_STAND_INS.talk,
  lostInCoat: DRAWN_STAND_INS.talk,
  coolShades: DRAWN_STAND_INS.talk,
  // In the cloud while he's at the arcade (blender/gag_clips_out_arcade.py).
  playClaw: DRAWN_STAND_INS.talk,
  dancesTooSoon: DRAWN_STAND_INS.talk,
  stickComesOff: DRAWN_STAND_INS.talk,
  moleHitsBack: DRAWN_STAND_INS.talk,
  swapsPlaces: DRAWN_STAND_INS.talk,
  // At the beach (blender/gag_clips_out_beach.py).
  sunbathe: DRAWN_STAND_INS.talk,
  shareIceCream: DRAWN_STAND_INS.talk,
  buriedSneeze: DRAWN_STAND_INS.talk,
  upTheParasol: DRAWN_STAND_INS.talk,
  blowUpDuck: DRAWN_STAND_INS.talk,
  // Gags at his desk, filming, cleaning, in the shower, and packing.
  mopDance: DRAWN_STAND_INS.talk,
  rugSweep: DRAWN_STAND_INS.talk,
  mopGuitar: DRAWN_STAND_INS.talk,
  holdPose: DRAWN_STAND_INS.sit,
  knockRing: DRAWN_STAND_INS.sit,
  practiseSurprise: DRAWN_STAND_INS.talk,
  kissCut: DRAWN_STAND_INS.talk,
  headOnKeys: DRAWN_STAND_INS.sit,
  concertPianist: DRAWN_STAND_INS.sit,
  singInShower: DRAWN_STAND_INS.talk,
  foamStyles: DRAWN_STAND_INS.talk,
  bottomStays: DRAWN_STAND_INS.idle,
  hugPillow: DRAWN_STAND_INS.idle,
  // His second helping of gags on the couch and in bed (blender/gag_clips_more_couch.py).
  ownHighFive: DRAWN_STAND_INS.sitGaming,
  quitsTheGame: DRAWN_STAND_INS.sitGaming,
  arguesWithTv: DRAWN_STAND_INS.sit,
  nodsOffAtTv: DRAWN_STAND_INS.sit,
  sinksScrolling: DRAWN_STAND_INS.sitPhone,
  heartByAccident: DRAWN_STAND_INS.sitPhone,
  scratchAndKick: DRAWN_STAND_INS.lieDown,
  wideAwake: DRAWN_STAND_INS.lieDown,
  // His second helping for the bed, posting and his followers.
  giantZ: DRAWN_STAND_INS.lieDown,
  dreamDrives: DRAWN_STAND_INS.lieDown,
  blanketRoll: DRAWN_STAND_INS.lieDown,
  kissPhone: DRAWN_STAND_INS.sitPhone,
  holdsBreath: DRAWN_STAND_INS.sitPhone,
  sitsOnPhone: DRAWN_STAND_INS.sitPhone,
  armsLength: DRAWN_STAND_INS.sitPhone,
  wipesScreen: DRAWN_STAND_INS.sitPhone,
};

/**
 * A place Mando goes to do something. `at` is where his feet go (standing),
 * his hips (sitting) or his feet (lying). `facing` is degrees around the
 * upright axis: 0 faces +z (towards the default camera), 90 faces +x. He
 * lies down by tipping backwards from standing, so lying with facing 0 puts
 * his head towards −z: his head points the opposite way to his facing.
 * `seat` is the height of what he sits, lies or stands on (a shower tray),
 * above the room's floor. `from` is where he stands before settling in, for
 * spots inside furniture (a test checks it's clear). `phoneRest`: where his
 * phone lies while he lies here (one of `propSpots`).
 */
export interface Spot {
  readonly room: Room;
  readonly at: FloorPoint;
  readonly facing: number;
  readonly pose: Pose;
  readonly seat?: number;
  readonly from?: FloorPoint;
  readonly phoneRest?: PhoneRest;
}

/** Where his phone lies while he lies down: on the nightstand, or the couch's arm. */
export type PhoneRest = "nightstand" | "couchArm";

const SPOTS = {
  // He faces the camera's side of the room (about 0 to 120) everywhere but at the fridge, so his face always shows.
  // Bedroom
  bedroomIdle: { room: "bedroom", at: [-2.7, -0.6], facing: 45, pose: "stand" },
  bed: { room: "bedroom", at: [-4.2, -1.95], facing: 0, pose: "lie", seat: 0.52, from: [-4.2, -1.3], phoneRest: "nightstand" },
  bedEdge: { room: "bedroom", at: [-3.53, -2.6], facing: 90, pose: "sit", seat: 0.52, from: [-2.95, -2.6] },
  deskStool: { room: "bedroom", at: [-2.07, -2.4], facing: 90, pose: "sit", seat: 0.52, from: [-2.95, -1.75] },
  // Bathroom
  bathroomIdle: { room: "bathroom", at: [-2.6, 2.9], facing: 45, pose: "stand" },
  shower: { room: "bathroom", at: [-4.85, 1.65], facing: 60, pose: "stand", seat: 0.1, from: [-3.85, 2.6] },
  toilet: { room: "bathroom", at: [-4.87, 3.3], facing: 90, pose: "sit", seat: 0.44, from: [-4.3, 3.3] },
  // Kitchen
  // To the side of the TV, which would hide his legs from further left.
  kitchenIdle: { room: "kitchen", at: [4.95, -2], facing: 20, pose: "stand" },
  // Behind the island.
  stove: { room: "kitchen", at: [0.2, -2.5], facing: 0, pose: "stand", from: [0.2, -2.65] },
  sink: { room: "kitchen", at: [1.75, -2.5], facing: 0, pose: "stand", from: [1.75, -2.65] },
  // Before the fridge, just outside the sweep of its door.
  fridge: { room: "kitchen", at: [4.8, -2.2], facing: 180, pose: "stand" },
  kitchenStool: { room: "kitchen", at: [2.75, -3.3], facing: 70, pose: "sit", seat: 0.54, from: [2.1, -3.1] },
  // Living area
  livingIdle: { room: "livingArea", at: [2.7, 1.1], facing: 45, pose: "stand" },
  couch: { room: "livingArea", at: [0.05, 1.7], facing: 95, pose: "sit", seat: 0.57, from: [0.52, 1.7] },
  // His head at the far end, his feet towards the camera.
  couchLie: { room: "livingArea", at: [-0.1, 2.5], facing: 5, pose: "lie", seat: 0.57, from: [0.52, 2.5], phoneRest: "couchArm" },
  livingFilm: { room: "livingArea", at: [2.4, 0.3], facing: 45, pose: "stand" },
  // Stops on his rounds: cleaning every room, searching for something, carrying boxes out.
  cleanBedroom: { room: "bedroom", at: [-2.9, -1.6], facing: 90, pose: "stand" },
  cleanBathroom: { room: "bathroom", at: [-3.1, 2.5], facing: 50, pose: "stand" },
  cleanKitchen: { room: "kitchen", at: [4.85, -2.2], facing: -5, pose: "stand" },
  cleanLiving: { room: "livingArea", at: [2.8, 1.7], facing: 20, pose: "stand" },
  // The desk, the fridge and the TV stand, all seen side-on. At the fridge he steps into where its door swings (it's shut: he isn't eating).
  searchBedroom: { room: "bedroom", at: [-2.42, -1.85], facing: 95, pose: "stand" },
  searchKitchen: { room: "kitchen", at: [4.2, -2.6], facing: 95, pose: "stand", from: [4.6, -2.2] },
  searchLiving: { room: "livingArea", at: [2.6, -0.9], facing: 95, pose: "stand" },
  packBedroom: { room: "bedroom", at: [-3.3, -0.4], facing: 60, pose: "stand" },
  // By the front door, which opens for him and never stands in front of him.
  boxPile: { room: "livingArea", at: [4.2, 3.1], facing: 60, pose: "stand" },
  // Behind his work clothes by the front door, as the audience sees it, so he bends down to them towards us.
  workClothes: { room: "livingArea", at: [4.05, 2.85], facing: 0, pose: "stand" },
} satisfies Record<string, Spot>;

/** The name of one of Mando's spots. */
export type SpotName = keyof typeof SPOTS;

/**
 * A place Kimi works at: where her feet are, `up` metres above the floor
 * (left out: her flying height). `facing` is which way she turns once
 * there, in degrees as for Mando's spots; `towards` is a point on the floor plan she
 * keeps facing instead, however she moves about it.
 */
export interface KimiSpot {
  readonly room: Room;
  readonly at: FloorPoint;
  readonly up?: number;
  readonly facing?: number;
  readonly towards?: FloorPoint;
}

const KIMI_SPOTS = {
  // Round the ring light (her `hops` are measured from here), and backed off from it to the right to see how it looks.
  camera: { room: "bedroom", at: [-1.3, -2.4], up: 0.9, towards: [-1.3, -2.4] },
  cameraBack: { room: "bedroom", at: [-0.72, -2.72], up: 1, towards: [-1.3, -2.4] },
  // The far end of the desk, to the right of the ring light as the audience sees it: at the near end she'd be in front of Mando when he sits there.
  desk: { room: "bedroom", at: [-1.35, -3], up: 0.89, facing: 36 },
  // The same, a little higher: the sheet with her idea is propped up.
  deskPropped: { room: "bedroom", at: [-1.33, -2.97], up: 0.94, facing: 36 },
  // Beside the ring light, at its top right as the audience sees it.
  ringSide: { room: "bedroom", at: [-1.04, -2.72], up: 1.05, towards: [-1.3, -2.56] },
  // Before the fridge, out of its door's way, and the clear bit of the island between the stove and the sink.
  fridge: { room: "kitchen", at: [4.85, -2.2], up: 1.05, towards: [4.7, -3.5] },
  island: { room: "kitchen", at: [0.86, -1.95], up: 0.8, towards: [0.86, -1.95] },
  // Over the paper, not on it: it lies in front of her (see `KIMI_THINGS`), her feet just above the table.
  kitchenTable: { room: "kitchen", at: [3.44, -3.46], up: 0.9, facing: 25 },
  // Where she gets his work clothes: the corner of the bed, clear of him asleep in it.
  clothes: { room: "bedroom", at: [-3.66, -1.98], up: 0.92, facing: 60 },
  // In front of the open door, not behind it, where the clothes go on the floor.
  byFrontDoor: { room: "livingArea", at: [4.05, 3.5], up: 0.33, facing: 30 },
  // Where she sees him off and waits for him: in the corner past the door's swing, off his way out, and low, so she's under his face and his words.
  atFrontDoor: { room: "livingArea", at: [5.05, 3.5], up: 0.75, towards: [5.42, 2.6] },
  // Over the controller on the coffee table, and where she hides it: down behind the end cushion of the couch, or past its far arm when he's lying there.
  coffeeTable: { room: "livingArea", at: [1.15, 1.7], up: 0.6, facing: 36 },
  couchCushions: { room: "livingArea", at: [-0.42, 2.5], up: 0.92, facing: 300 },
  pastCouchArm: { room: "livingArea", at: [-0.25, 0.3], up: 0.95, facing: 330 },
  // Over his phone, beside the lamp or on the couch's arm, and where she hides it: down the far side of his pillow.
  nightstand: { room: "bedroom", at: [-2.75, -3.36], up: 0.64, facing: 36 },
  couchArm: { room: "livingArea", at: [-0.12, 0.62], up: 0.86, facing: 36 },
  pastPillow: { room: "bedroom", at: [-4.74, -3.42], up: 0.95, facing: 330 },
  // Home alone (`KIMI_GAGS`). Over open floor, side-on to the audience, where she can look up at the cloud he's in.
  underCloud: { room: "livingArea", at: [2.5, 0.1], up: 1.05, facing: 115 },
  // Just over the seat of the couch, where he always sits.
  hisSeat: { room: "livingArea", at: [0.25, 1.7], up: 0.68, facing: 70 },
  // Down on open floor, to play him walking about.
  hisWalk: { room: "livingArea", at: [2, 0.75], up: 0.1, facing: 80 },
  // --- For her gags while she's useful or sneaky (`KIMI_HELPING_GAGS`) ---
  // The open floor nearest the audience, where he never stands in front of her: she skates to both sides of it, seen side-on.
  skatingFloor: { room: "livingArea", at: [2.2, 3.2], up: 0.15, facing: 126 },
  // At the near end of the couch, facing it, clear of the coffee table and of his feet.
  couchFoot: { room: "livingArea", at: [0.78, 2.82], up: 0.15, facing: 276 },
  // Side-on and down on the floor, his work clothes just past her; and behind them, where she folds them.
  besideClothes: { room: "livingArea", at: [3.5, 3.2], up: 0.1, facing: 126 },
  behindClothes: { room: "livingArea", at: [3.87, 3.14], up: 0.3, facing: 30 },
  // High over the meal, behind it as the audience sees it; and with her feet on its lid.
  overMeal: { room: "kitchen", at: [0.86, -2.3], up: 1.15, facing: 30 },
  onTheLid: { room: "kitchen", at: [0.86, -1.95], up: 0.86, facing: 36 },
  // At the edge of her plan, side-on, so she can lie along it; and standing on the desk before it, her back to the desk's edge.
  besidePlan: { room: "bedroom", at: [-1.34, -2.81], up: 0.96, facing: 126 },
  beforePlan: { room: "bedroom", at: [-1.48, -2.98], up: 0.8, facing: 85 },
  // Where he sits to film: straight before the camera.
  beforeCamera: { room: "bedroom", at: [-1.97, -2.4], up: 0.88, facing: 90 },
  // Her back to the front of the kitchen counter.
  counterFront: { room: "livingArea", at: [1.45, -1.28], up: 0.2, facing: 0 },
  // A dash away from the front door, where the audience still sees past it.
  nearFrontDoor: { room: "livingArea", at: [4.2, 2.75], up: 0.95, facing: 90 },
  // Over the bed, before his pillow, on the side where she doesn't hide it.
  byPillow: { room: "bedroom", at: [-4.5, -2.72], up: 0.8, facing: 165 },
  // Beside the lamp on the low wall, high enough to go right round it.
  besideLamp: { room: "livingArea", at: [-1.36, 3.01], up: 1, facing: 126 },
  // Beside the meal on the island, as she works on it (a gag of hers), side-on to the audience.
  besideMeal: { room: "kitchen", at: [0.5, -1.97], up: 0.78, facing: 92 },
  // Before the left of the TV, side-on to the audience, with what's in the middle of its dark screen in front of her.
  beforeTv: { room: "livingArea", at: [3.36, -0.5], up: 0.62, facing: 125 },
  // --- Her own fun, with Mando out ---
  // Over the controller on the coffee table, so that bending down puts her paws on it.
  overController: { room: "livingArea", at: [1.06, 1.57], up: 0.56, facing: 36 },
  // The middle of the living area, clear on every side, her face to the audience.
  danceFloor: { room: "livingArea", at: [2.75, 1.15], up: 0.12, facing: 36 },
  // On his pillow, so that she lies along it, her feet to the audience's side.
  onPillow: { room: "bedroom", at: [-4.08, -3.5], up: 0.7, facing: 88 },
  // --- Her free time, with Mando home (`KIMI_PASTIMES`): her feet on it, where it says she sits or lies ---
  // The near arm of the couch, towards its front, and the clear end of the kitchen island.
  onCouchArm: { room: "livingArea", at: [-0.02, 2.89], up: 0.73, facing: 60 },
  onIsland: { room: "kitchen", at: [2.3, -1.93], up: 0.71, facing: 36 },
  // Before the window, her back to us, looking out.
  atWindow: { room: "kitchen", at: [2.72, -3.48], up: 1.14, facing: 180 },
  // On the empty end of the couch; and on the near side of his bed, along his legs.
  onCushion: { room: "livingArea", at: [-0.12, 2.24], up: 0.62, facing: 85 },
  onBedCorner: { room: "bedroom", at: [-3.6, -2], up: 0.62, facing: 350 },
} as const satisfies Record<string, KimiSpot>;

/** The name of one of Kimi's spots. */
export type KimiSpotName = keyof typeof KIMI_SPOTS;

/**
 * Kimi's gestures: how she holds herself and moves while she does something,
 * on top of her hovering (characters/kimi-gestures.ts). Angles in degrees,
 * lengths in metres.
 */
export const KIMI_GESTURE_NAMES = ["none", "awake", "fidget", "talk", "praise", "guilt", "failures", "scribble", "carry", "putDown", "sneak", "tiptoe", "dive", "poke", "admire", "reach", "dash", "scrub", "hello", "sigh", "snub", "frozen", "innocent", "proudLoop", "hisSpot", "playsHim", "ducks", "waitsForIt",
  // Her gags while she does something useful, or sneaky (`KIMI_HELPING_GAGS`).
  "skatesOnCloth", "findsASock", "ridesPencil", "writesItAgain", "shirtWalks", "foldsItAgain", "sneezesOnIt", "heavyLid", "rolledInThePlan", "stepsBackTooFar",
  "ideaFlame", "actsItOut", "findsHerself", "dazzled", "flatLikeASpy", "phoneLightsUp", "tucksPhoneIn",
  // More of her gags home alone (`KIMI_GAGS`), and a second helping for what she does at home (`KIMI_MORE_GAGS`).
  "listensAtDoor", "straightensPillow", "chasesTail", "heartOnTv",
  "stampsNote", "pushesPiece", "binsIdeas", "tangles", "sniffsShirt", "laysFlower", "scrubsHerself", "clicksButton", "surfsPhone",
  "hangsUpsideDown", "drawsPlan", "clapsAway", "deflates", "tapsCross",
  // Her gags while she works on him (`KIMI_PERSUADING_GAGS`).
  "sinksBored", "copiesGaming", "copiesPhone", "copiesNap", "smokeRing", "flameCough", "otherSide", "tipsOver", "pomPoms", "dizzyLoop", "oneSpark", "faints", "ownRain", "sulksAway", "listRollsOff", "nextPage", "oneMoreThing",
  // Her own fun, with Mando out, and the same for someone who asked for less motion.
  "borrowsGame", "playsGame", "dances", "settlesDown", "napsOnBed", "wakesUp", "putsGameBack",
  "playsGameCalmly", "dancesCalmly", "napsCalmly",
  // Her free time, with Mando home (`KIMI_PASTIMES`).
  "sitsAbout", "looksOut", "curlsUp", "loopsRound", "rollsOver",
] as const;
export type KimiGestureName = (typeof KIMI_GESTURE_NAMES)[number];

/** What a gesture can move. */
export const KIMI_GESTURE_PARTS = [
  /** Her body tips forward (+) or back, and over to her right (+) or left. */
  "pitch",
  "roll",
  /** Her head: down (+) or up, round to her left (+) or right, and tipped over. */
  "nod",
  "headTurn",
  "headTilt",
  /** Her wings: up (+) or drooping, and swept back against her body. */
  "wingLift",
  "wingFold",
  /** One wing against the other: her left up and her right down (+), or the other way round, as hands go while talking. */
  "wingsApart",
  /** Her tail, round to one side (+) or the other. */
  "tail",
  /** Her place: to her left (+) or right, up or down, and forward or back, in metres. */
  "side",
  "up",
  "forward",
  /** Longer along her body (0.3 = 30%), and thinner to match. */
  "stretch",
  /** Her whole body round its own long axis, to her left (+) or right: a spin on the spot, or a roll like a log when she lies flat (`pitch` 90). */
  "spin",
  /** Away from her place, as a share of the way to what the gag `reaches` for (1 = all the way, 0 = not at all). */
  "reach",
] as const;
export type KimiGesturePart = (typeof KIMI_GESTURE_PARTS)[number];

/**
 * One movement within a gesture: `part` moves by up to `by`, over `lasts`
 * seconds, again `every` so many seconds (left out: only once), starting
 * `after` seconds. It always starts and ends at nothing, so it can repeat.
 * - "swing": to one side and the other, `times` over;
 * - "loop": out and back, `times` over (with a "swing" it makes a circle);
 * - "hold": out, stays there, and back. It takes `snap` seconds to get
 *   there, and back again (left out: a quarter of `lasts` each); `back`, if
 *   the way back takes longer, or less;
 * - "turn": right round, at one speed (`by` is 360 or -360), and so back
 *   where it began.
 */
export interface KimiMove {
  readonly part: KimiGesturePart;
  readonly by: number;
  readonly shape: "swing" | "loop" | "hold" | "turn";
  readonly lasts: number;
  readonly snap?: number;
  readonly back?: number;
  readonly every?: number;
  readonly after?: number;
  readonly times?: number;
}

/** A movement of Mando's head of its own: a nod (+ is down) or a turn (+ is to his left), in degrees, as `KimiMove` says. */
export interface GazeMove extends Omit<KimiMove, "part"> {
  readonly part: "nod" | "turn";
}

export interface KimiGesture {
  /** How she's held throughout. */
  readonly pose?: Readonly<Partial<Record<KimiGesturePart, number>>>;
  readonly moves?: readonly KimiMove[];
  /** Her usual motion, as a share of it (1 = as ever): how fast her wings beat and how far they swing, how deep she bobs, and how far her tail sways. */
  readonly wingSpeed?: number;
  readonly wingSwing?: number;
  readonly bob?: number;
  readonly sway?: number;
  /** She still turns her head to whoever speaks. Otherwise the gesture says where she looks. */
  readonly listens?: boolean;
}

const SLOW_LOOK_ROUND: KimiMove = { part: "headTurn", by: 20, shape: "swing", lasts: 6, every: 6 };

/** How she's held as she reads out his failures, clear of him: her gags with the list start from it too. */
const FAILURES_POSE = { up: 0.13, side: 0.17, forward: -0.12, pitch: 8, nod: 10, wingLift: 10 };

/** When she claps in `clapsAway`: five times, harder and harder, and twice more once she's back. */
const CLAPS = [0.3, 0.68, 1.06, 1.44, 1.82, 3.36, 3.7] as const;

/** Her own fun goes on for as long as half an hour, so each goes round and round, in seconds: how long one round is, and when its high points come. */
const GAME_ROUND = { every: 44, wins: 11.4 } as const;
const DANCE = { every: 32, finish: 23.4 } as const;
/** She turns round and lies down first. Then, each time round, counted from when she's `asleep`: she flies in her sleep, and a hiccup of flame wakes her. */
const NAP = { asleep: 4.6, every: 34, flies: 9, hiccup: 22 } as const;
/** One beat of the music she dances to. */
const BEAT = 0.8;
/** Her movements in one round of these: each comes again with the next. */
const eachRound = (every: number, from: number, moves: readonly KimiMove[]): KimiMove[] => moves.map((move) => ({ ...move, every, after: from + (move.after ?? 0) }));
const game = (moves: readonly KimiMove[]): KimiMove[] => eachRound(GAME_ROUND.every, 0, moves);
const dance = (from: number, moves: readonly KimiMove[]): KimiMove[] => eachRound(DANCE.every, from, moves);
const nap = (moves: readonly KimiMove[]): KimiMove[] => eachRound(NAP.every, NAP.asleep, moves);
/** Into a turn with all of her, controller and all: to her right (+) or left. */
const steer = (after: number, by: number, lasts: number): KimiMove[] => [
  { part: "roll", by, shape: "hold", lasts, after },
  { part: "side", by: -by * 0.003, shape: "hold", lasts, after },
  { part: "headTilt", by: by * 0.5, shape: "hold", lasts, after },
];
/** Sunk into his seat. Her head is to the TV. */
const IN_HIS_SEAT = { up: -0.1, pitch: -6, headTurn: 32, nod: -6, wingLift: -10 };
/** Flat on her back on his pillow, her wings under her, and her face to the audience. */
const ON_HIS_PILLOW = { pitch: -74, headTurn: -52, nod: 12, wingLift: -20 };

const KIMI_GESTURES: Readonly<Record<KimiGestureName, KimiGesture>> = {
  none: { listens: true },
  // With nothing to do: a slow look round, so she's plainly awake.
  awake: { listens: true, moves: [SLOW_LOOK_ROUND] },
  // The same where she has the room for it, and now and then she fidgets: a drift to the side and back, a small hop, a tilt of her head. The times don't fit into each other, so it never looks like a loop.
  fidget: {
    listens: true,
    moves: [
      SLOW_LOOK_ROUND,
      { part: "side", by: 0.14, shape: "swing", lasts: 3.4, every: 11, after: 2.5 },
      { part: "roll", by: 12, shape: "swing", lasts: 3.4, every: 11, after: 2.5 },
      { part: "up", by: 0.2, shape: "loop", lasts: 1, every: 11, after: 8.3 },
      { part: "headTilt", by: 22, shape: "hold", lasts: 1.6, every: 7, after: 4 },
    ],
  },
  // Glad he's back: two high hops, wings up and fast, once the door is open far enough for him to see them.
  hello: { listens: true, pose: { wingLift: 40 }, wingSpeed: 2, bob: 0, moves: [{ part: "up", by: 0.32, shape: "loop", lasts: 1.2, times: 2, after: 0.35 }] },
  // He's back, and she's had enough of today: sunk low, head and wings hanging, and one long sigh.
  sigh: { pose: { up: -0.22, pitch: 14, nod: 26, wingLift: -35 }, wingSpeed: 0.5, wingSwing: 8 / 35, bob: 0, moves: [{ part: "up", by: -0.06, shape: "loop", lasts: 1.6 }] },
  // Not speaking to him: nose in the air, wings folded flat, tail lashing.
  snub: { pose: { pitch: -18, nod: -16, wingLift: -45, wingFold: 60 }, wingSwing: 8 / 35, sway: 0, bob: 0.5, moves: [{ part: "tail", by: 55, shape: "swing", lasts: 1, every: 1.1 }] },
  // Level with him, turned to the audience so both her wings show, but her head to him. A phrase every `PHRASE` seconds, with one wing thrown up as a hand would be, then the other, and a bounce of her whole body.
  talk: {
    pose: { pitch: 6, headTurn: -80, nod: -8, wingLift: 5 },
    wingSwing: 0.15,
    bob: 0.5,
    moves: [
      { part: "wingsApart", by: 45, shape: "hold", lasts: PHRASE, every: 2 * PHRASE },
      { part: "wingsApart", by: -45, shape: "hold", lasts: PHRASE, every: 2 * PHRASE, after: PHRASE },
      { part: "roll", by: 12, shape: "hold", lasts: PHRASE, every: 2 * PHRASE },
      { part: "roll", by: -12, shape: "hold", lasts: PHRASE, every: 2 * PHRASE, after: PHRASE },
      { part: "up", by: 0.08, shape: "loop", lasts: PHRASE, every: PHRASE },
      { part: "nod", by: 12, shape: "loop", lasts: PHRASE, every: PHRASE, times: 2 },
    ],
  },
  // High and open: leaning back, wings wide and fast, with a little upright loop.
  praise: {
    pose: { up: 0.15, pitch: -12, roll: 10, wingLift: 35 },
    wingSpeed: 2,
    moves: [
      { part: "side", by: 0.1, shape: "swing", lasts: 0.9, every: 2.5 },
      { part: "up", by: 0.2, shape: "loop", lasts: 0.9, every: 2.5 },
    ],
  },
  // In a huff: her back to him and well away from him, sunk low, leaning back with her nose up, wings folded flat and her tail lashing from side to side. She looks back over her shoulder, and now and then away.
  guilt: {
    pose: { forward: 0.34, up: -0.26, pitch: -22, headTurn: -70, nod: -14, wingLift: -45, wingFold: 60 },
    wingSwing: 8 / 35,
    sway: 0,
    moves: [
      { part: "tail", by: 55, shape: "swing", lasts: 1.2, every: 1.8 },
      { part: "roll", by: 10, shape: "swing", lasts: 1.2, every: 1.8 },
      { part: "headTurn", by: 70, shape: "hold", lasts: 0.9, every: 3, after: 2 },
    ],
  },
  // Caught: stock still, wings flat against her.
  frozen: { pose: { wingLift: -45, wingFold: 60, pitch: -8, stretch: 0.08 }, wingSpeed: 0, wingSwing: 0, bob: 0, sway: 0 },
  // Nobody has worked out it was her: nose in the air, looking anywhere but at him.
  innocent: { pose: { headTurn: -60, nod: -25, pitch: -8 }, sway: 1.6 },
  // Reading out a long list that hangs from her paws: her head goes down it a step at a time, and back up; then she looks at him. Standing, his elbow swings out as he talks, so she hangs back from him (she's turned to the audience: away is to her left).
  failures: {
    pose: FAILURES_POSE,
    wingSpeed: 0.7,
    bob: 0.5,
    moves: [
      ...[0, 0.7, 1.4].map((after): KimiMove => ({ part: "nod", by: 14, shape: "hold", lasts: 2.4 - after, every: 4, after })),
      { part: "headTurn", by: -75, shape: "hold", lasts: 1.4, every: 4, after: 2.5 },
      { part: "nod", by: -14, shape: "hold", lasts: 1.4, every: 4, after: 2.5 },
    ],
  },
  // Bent right down over her paper, small quick strokes from side to side, then a lift to look at it.
  scribble: {
    pose: { pitch: 36, nod: 8, wingLift: 17 },
    bob: 0.3,
    moves: [
      { part: "side", by: 0.05, shape: "swing", lasts: 1, every: 1.4, times: 3 },
      { part: "up", by: 0.06, shape: "hold", lasts: 0.4, every: 1.4, after: 1 },
      { part: "pitch", by: -12, shape: "hold", lasts: 0.4, every: 1.4, after: 1 },
    ],
  },
  // Leaning back from the weight under her, head down at it, wings up and working hard.
  carry: { pose: { pitch: -8, nod: 15, wingLift: 30 }, wingSpeed: 1.5, bob: 2 },
  // Busy at something: a small poke at it each time she stops (it repeats in step with `hop`, below).
  poke: {
    pose: { pitch: 12, nod: 6, wingLift: 12 },
    moves: [
      { part: "forward", by: 0.07, shape: "loop", lasts: 0.35, every: 0.65 },
      { part: "nod", by: 14, shape: "loop", lasts: 0.35, every: 0.65 },
    ],
  },
  // Leaning back, head on one side, pleased with it.
  admire: { pose: { pitch: -10, headTilt: 24, wingLift: 28 }, moves: [{ part: "headTilt", by: -44, shape: "hold", lasts: 1.6, every: 3.4, after: 1.6 }] },
  // Dashing to the next place to clean: stretched out along her flight.
  dash: { pose: { pitch: 30, stretch: 0.35 } },
  // Bent over the floor, scrubbing in small fast circles; then up, for a look at how clean it is, before she goes on (see `rounds`).
  scrub: {
    pose: { pitch: 34, nod: 6 },
    bob: 0.2,
    moves: [
      { part: "side", by: 0.13, shape: "swing", lasts: 1.5, times: 4 },
      { part: "forward", by: 0.2, shape: "loop", lasts: 1.5, times: 4 },
      { part: "up", by: 0.14, shape: "hold", lasts: 0.9, after: 1.5 },
      { part: "pitch", by: -36, shape: "hold", lasts: 0.9, after: 1.5 },
      { part: "headTilt", by: 20, shape: "hold", lasts: 0.9, after: 1.5 },
    ],
  },
  // Reaching in for something, or putting it in.
  reach: { pose: { pitch: 10 }, moves: [{ part: "forward", by: 0.22, shape: "loop", lasts: 1, every: 2.2 }, { part: "pitch", by: 22, shape: "loop", lasts: 1, every: 2.2 }] },
  // Over what she's about to hide: a look left, a look right.
  sneak: {
    pose: { pitch: 8, wingLift: -10 },
    wingSpeed: 0.8,
    bob: 0.5,
    moves: [
      { part: "headTurn", by: 55, shape: "hold", lasts: 0.8, every: 2.4 },
      { part: "headTurn", by: -55, shape: "hold", lasts: 0.8, every: 2.4, after: 0.9 },
    ],
  },
  // Carrying something past him asleep: slow wings, hardly a bob.
  tiptoe: { pose: { pitch: 10, nod: 10, wingLift: 25 }, wingSpeed: 0.6, bob: 0.5 },
  // Head first down behind something, tail up, and back out again. Then, until the end, as guilty as can be: three pats on the spot, then up for a look one way and the other, over and over.
  dive: {
    pose: { wingLift: -15 },
    bob: 0.4,
    moves: [
      { part: "up", by: -0.28, shape: "hold", lasts: 1.6 },
      { part: "pitch", by: 75, shape: "hold", lasts: 1.6 },
      // The pats, bent over it.
      { part: "pitch", by: 38, shape: "hold", lasts: 1.6, every: 4.2, after: 2 },
      { part: "up", by: -0.16, shape: "loop", lasts: 1.2, times: 3, every: 4.2, after: 2.2 },
      // The looks: her whole body leans and slides that way, as her head is too small to see.
      { part: "headTurn", by: 70, shape: "hold", lasts: 1, every: 4.2, after: 3.9 },
      { part: "roll", by: -20, shape: "hold", lasts: 1, every: 4.2, after: 3.9 },
      { part: "side", by: 0.1, shape: "hold", lasts: 1, every: 4.2, after: 3.9 },
      { part: "headTurn", by: -70, shape: "hold", lasts: 1, every: 4.2, after: 5 },
      { part: "roll", by: 20, shape: "hold", lasts: 1, every: 4.2, after: 5 },
      { part: "side", by: -0.1, shape: "hold", lasts: 1, every: 4.2, after: 5 },
    ],
  },
  // Letting go of it, then two little pats.
  putDown: {
    pose: { nod: 15, pitch: 8 },
    moves: [
      { part: "up", by: -0.1, shape: "loop", lasts: 0.8 },
      { part: "up", by: -0.07, shape: "loop", lasts: 0.7, after: 1, times: 2 },
      { part: "pitch", by: 14, shape: "loop", lasts: 0.7, after: 1, times: 2 },
    ],
  },
  // --- Her own fun, with Mando out ---
  // Nobody about? All of her leans to look one way and the other. Then down with her paws on the controller.
  borrowsGame: {
    pose: { wingLift: -10 },
    wingSpeed: 0.8,
    bob: 0.4,
    moves: [
      { part: "headTurn", by: 70, shape: "hold", lasts: 0.95, after: 0.15 },
      { part: "roll", by: -20, shape: "hold", lasts: 0.95, after: 0.15 },
      { part: "headTurn", by: -70, shape: "hold", lasts: 0.95, after: 1.15 },
      { part: "roll", by: 20, shape: "hold", lasts: 0.95, after: 1.15 },
      { part: "pitch", by: 44, shape: "hold", lasts: 0.9, snap: 0.3, after: 2.15 },
    ],
  },
  // Into every turn with her whole body, a hop with every jump; right over on her side in a long one. Forward, closer and closer... won! Up in the air, round and round, and a wiggle as she comes down. The next time it goes wrong: flat on her back, feet up. A look at the ceiling. Up again, and this time she means it.
  playsGame: {
    pose: IN_HIS_SEAT,
    wingSwing: 0.2,
    sway: 0.4,
    bob: 0,
    moves: game([
      ...steer(0.4, 24, 1.3),
      ...steer(1.9, -24, 1.2),
      { part: "up", by: 0.09, shape: "loop", lasts: 0.4, after: 3.3 },
      { part: "up", by: 0.09, shape: "loop", lasts: 0.4, after: 3.9 },
      ...steer(4.5, 50, 2.2),
      { part: "wingsApart", by: -40, shape: "hold", lasts: 2.2, after: 4.5 },
      ...steer(6.9, -20, 1),
      // Closer and closer, shaking with it.
      { part: "pitch", by: 30, shape: "hold", lasts: 3.4, snap: 2.2, back: 0.15, after: 8 },
      { part: "forward", by: 0.1, shape: "hold", lasts: 3.4, snap: 2.2, back: 0.15, after: 8 },
      { part: "nod", by: -16, shape: "hold", lasts: 3.4, snap: 2.2, back: 0.15, after: 8 },
      { part: "side", by: 0.012, shape: "swing", lasts: 1.8, times: 14, after: 9.5 },
      // Won.
      { part: "up", by: 0.5, shape: "loop", lasts: 1, after: GAME_ROUND.wins },
      { part: "spin", by: 360, shape: "turn", lasts: 0.9, after: GAME_ROUND.wins + 0.05 },
      { part: "wingLift", by: 70, shape: "hold", lasts: 3.4, snap: 0.15, after: GAME_ROUND.wins },
      { part: "up", by: 0.16, shape: "loop", lasts: 1.2, times: 3, after: GAME_ROUND.wins + 1.1 },
      { part: "roll", by: 22, shape: "swing", lasts: 2.2, times: 4, after: GAME_ROUND.wins + 1.1 },
      { part: "tail", by: 50, shape: "swing", lasts: 2.2, times: 5, after: GAME_ROUND.wins + 1.1 },
      // Back to it.
      ...steer(16, -26, 1.4),
      ...steer(17.6, 26, 1.1),
      { part: "up", by: 0.09, shape: "loop", lasts: 0.8, times: 2, after: 19 },
      ...steer(20.2, -44, 1.9),
      { part: "wingsApart", by: 40, shape: "hold", lasts: 1.9, after: 20.2 },
      ...steer(22.4, 22, 1),
      ...steer(23.6, -22, 0.9),
      // Lost: over backwards.
      { part: "up", by: 0.12, shape: "loop", lasts: 0.35, after: 24.9 },
      { part: "pitch", by: -78, shape: "hold", lasts: 3.4, snap: 0.2, back: 0.25, after: 25.1 },
      { part: "wingLift", by: -30, shape: "hold", lasts: 3.4, snap: 0.2, after: 25.1 },
      { part: "tail", by: 45, shape: "swing", lasts: 1, times: 2, after: 26.6 },
      { part: "up", by: 0.22, shape: "loop", lasts: 0.45, after: 28.3 },
      // A shake of her head, and bent right over it.
      { part: "headTurn", by: 40, shape: "swing", lasts: 0.8, times: 3, after: 28.9 },
      { part: "pitch", by: 22, shape: "hold", lasts: 9, snap: 0.5, after: 30 },
      { part: "forward", by: 0.08, shape: "hold", lasts: 9, snap: 0.5, after: 30 },
      ...steer(30.8, 18, 0.7),
      ...steer(31.6, -18, 0.7),
      ...steer(32.4, 18, 0.7),
      ...steer(33.2, -18, 0.7),
      { part: "up", by: 0.12, shape: "loop", lasts: 1.2, times: 3, after: 34.2 },
      ...steer(35.8, 46, 2.4),
      // Phew.
      { part: "pitch", by: -14, shape: "hold", lasts: 3, snap: 0.6, after: 39.6 },
      { part: "stretch", by: -0.1, shape: "loop", lasts: 2.4, times: 2, after: 39.8 },
    ]),
  },
  // Over the table, and down with it.
  putsGameBack: { pose: { wingLift: -10 }, bob: 0.2, moves: [{ part: "pitch", by: 44, shape: "hold", lasts: 1, snap: 0.3 }] },
  // Side to side, a hop to every beat; wings up and down, one against the other; two twirls. Side-on, and backwards across the floor with her head pecking. Her back to us, and her tail. Then low, lower... and up, round and round, stars and all, down with a wing in the air, and a bow.
  dances: {
    wingSwing: 0.3,
    sway: 0.3,
    bob: 0,
    moves: [
      ...dance(0, [
        { part: "side", by: 0.24, shape: "swing", lasts: 8 * BEAT, times: 4 },
        { part: "roll", by: -20, shape: "swing", lasts: 8 * BEAT, times: 4 },
        { part: "up", by: 0.1, shape: "loop", lasts: 8 * BEAT, times: 16 },
        { part: "wingLift", by: 25, shape: "hold", lasts: 8 * BEAT, snap: 0.3 },
      ]),
      ...dance(8 * BEAT, [
        { part: "wingsApart", by: 70, shape: "swing", lasts: 4 * BEAT, times: 4 },
        { part: "headTilt", by: 26, shape: "swing", lasts: 4 * BEAT, times: 4 },
        { part: "roll", by: 12, shape: "swing", lasts: 4 * BEAT, times: 4 },
        { part: "up", by: 0.12, shape: "loop", lasts: 4 * BEAT, times: 4 },
      ]),
      ...dance(12 * BEAT, [
        { part: "spin", by: 720, shape: "turn", lasts: 2 * BEAT },
        { part: "side", by: 0.3, shape: "loop", lasts: 4 * BEAT },
        { part: "up", by: 0.22, shape: "loop", lasts: 2 * BEAT },
        { part: "spin", by: -720, shape: "turn", lasts: 2 * BEAT, after: 2 * BEAT },
        { part: "up", by: 0.22, shape: "loop", lasts: 2 * BEAT, after: 2 * BEAT },
        { part: "wingLift", by: 45, shape: "hold", lasts: 4 * BEAT, snap: 0.2 },
      ]),
      // Backwards, side-on.
      ...dance(16 * BEAT, [
        { part: "spin", by: 90, shape: "hold", lasts: 6.4 * BEAT, snap: 0.25 },
        { part: "side", by: -0.7, shape: "hold", lasts: 6.4 * BEAT, snap: 4.4 * BEAT, back: 1.6 * BEAT },
        { part: "nod", by: 26, shape: "loop", lasts: 4.4 * BEAT, times: 9 },
        { part: "wingLift", by: -35, shape: "hold", lasts: 4.6 * BEAT, snap: 0.3 },
        { part: "roll", by: 8, shape: "swing", lasts: 4.4 * BEAT, times: 4 },
      ]),
      // Her back to us, and a look over her shoulder.
      ...dance(22.4 * BEAT, [
        { part: "spin", by: 180, shape: "hold", lasts: 5 * BEAT, snap: 0.3 },
        { part: "tail", by: 65, shape: "swing", lasts: 4.4 * BEAT, times: 9, after: 0.3 },
        { part: "roll", by: 14, shape: "swing", lasts: 4.4 * BEAT, times: 9, after: 0.3 },
        { part: "headTurn", by: 80, shape: "hold", lasts: 2.4 * BEAT, snap: 0.3, after: 1.6 * BEAT },
      ]),
      // The big finish.
      ...dance(DANCE.finish - 1.4, [
        { part: "up", by: -0.06, shape: "hold", lasts: 1.4, snap: 0.9, back: 0.1 },
        { part: "pitch", by: 18, shape: "hold", lasts: 1.4, snap: 0.9, back: 0.15 },
        { part: "wingLift", by: -40, shape: "hold", lasts: 1.4, snap: 0.9, back: 0.1 },
        { part: "up", by: 1, shape: "hold", lasts: 2.2, snap: 0.6, back: 0.55, after: 1.4 },
        { part: "spin", by: 1080, shape: "turn", lasts: 1.6, after: 1.4 },
        { part: "wingLift", by: 60, shape: "hold", lasts: 2, snap: 0.3, after: 1.4 },
        // One wing up, one hip out, and held.
        { part: "wingsApart", by: 75, shape: "hold", lasts: 2.2, snap: 0.12, after: 3.5 },
        { part: "roll", by: 24, shape: "hold", lasts: 2.2, snap: 0.12, after: 3.5 },
        { part: "headTilt", by: -26, shape: "hold", lasts: 2.2, snap: 0.12, after: 3.5 },
        // A bow.
        { part: "pitch", by: 52, shape: "hold", lasts: 1.6, snap: 0.4, after: 6.1 },
        { part: "nod", by: 20, shape: "hold", lasts: 1.6, snap: 0.4, after: 6.1 },
      ]),
    ],
  },
  // Round and round on his pillow first, as a cat does; then over backwards.
  settlesDown: {
    wingSwing: 0.12,
    wingSpeed: 0.5,
    sway: 0.15,
    bob: 0,
    moves: [
      { part: "nod", by: 26, shape: "hold", lasts: 3.4, snap: 0.3 },
      { part: "spin", by: 720, shape: "turn", lasts: 2.8, after: 0.4 },
      { part: "up", by: 0.05, shape: "loop", lasts: 2.8, times: 5, after: 0.4 },
      { part: "up", by: 0.2, shape: "loop", lasts: 0.7, after: 3.3 },
      // Held until what comes next (`napsOnBed`) has her lying there.
      ...Object.entries(ON_HIS_PILLOW).map(([part, by]): KimiMove => ({ part: part as KimiGesturePart, by, shape: "hold", lasts: 4, snap: 0.3, after: 3.7 })),
    ],
  },
  // She breathes slow and deep, and her tail twitches. She dreams she's flying: up she floats, wings going, over to one side, and down with a bump. Later a hiccup of flame wakes her: up on end, a look each way. Nothing. Down again.
  napsOnBed: {
    pose: ON_HIS_PILLOW,
    wingSwing: 0.12,
    wingSpeed: 0.5,
    sway: 0.15,
    bob: 0,
    moves: [
      // Breathing.
      { part: "stretch", by: -0.16, shape: "loop", lasts: 3.4, every: 3.4, after: NAP.asleep },
      { part: "up", by: 0.03, shape: "loop", lasts: 3.4, every: 3.4, after: NAP.asleep },
      ...nap([
        { part: "tail", by: 45, shape: "swing", lasts: 0.8, times: 3, after: 4.4 },
        // Flying.
        { part: "up", by: 0.42, shape: "hold", lasts: 5.6, snap: 1.6, back: 0.28, after: NAP.flies },
        { part: "wingsApart", by: 30, shape: "swing", lasts: 4.8, times: 22, after: NAP.flies + 0.3 },
        { part: "side", by: 0.16, shape: "swing", lasts: 4.6, times: 1, after: NAP.flies + 0.5 },
        { part: "roll", by: 26, shape: "swing", lasts: 4.6, times: 1, after: NAP.flies + 0.5 },
        { part: "up", by: 0.07, shape: "loop", lasts: 0.35, after: NAP.flies + 5.6 },
        { part: "headTilt", by: 24, shape: "hold", lasts: 4, after: NAP.flies + 6.4 },
        // Woken.
        { part: "pitch", by: 70, shape: "hold", lasts: 3.2, snap: 0.12, back: 0.35, after: NAP.hiccup + 0.35 },
        { part: "up", by: 0.2, shape: "loop", lasts: 0.4, after: NAP.hiccup + 0.35 },
        { part: "wingLift", by: 60, shape: "hold", lasts: 1, snap: 0.1, after: NAP.hiccup + 0.35 },
        { part: "headTurn", by: 65, shape: "hold", lasts: 0.8, snap: 0.12, after: NAP.hiccup + 1 },
        { part: "headTurn", by: -65, shape: "hold", lasts: 0.8, snap: 0.12, after: NAP.hiccup + 1.9 },
        { part: "tail", by: -45, shape: "swing", lasts: 0.8, times: 3, after: 29.5 },
      ]),
    ],
  },
  // Up on end at once, and a shake to get the sleep out.
  wakesUp: { wingSwing: 0.4, bob: 0.3, moves: [{ part: "up", by: 0.28, shape: "loop", lasts: 0.5 }, { part: "wingLift", by: 60, shape: "hold", lasts: 0.7, snap: 0.1 }, { part: "headTurn", by: 45, shape: "swing", lasts: 0.7, times: 3, after: 0.4 }] },
  // The three again, hardly moving: a slow lean now and then; a gentle sway; only her breath.
  playsGameCalmly: { pose: IN_HIS_SEAT, wingSwing: 0.1, sway: 0.2, bob: 0, moves: [{ part: "roll", by: 9, shape: "swing", lasts: 7, every: 9, after: 1 }] },
  dancesCalmly: { pose: { wingLift: 20 }, wingSwing: 0.1, sway: 0.3, bob: 0, moves: [{ part: "side", by: 0.07, shape: "swing", lasts: 4, every: 4 }, { part: "roll", by: -9, shape: "swing", lasts: 4, every: 4 }] },
  napsCalmly: { pose: ON_HIS_PILLOW, wingSwing: 0, wingSpeed: 0, sway: 0, bob: 0, moves: [{ part: "stretch", by: -0.12, shape: "loop", lasts: 4, every: 4 }] },
  // --- Her free time, with Mando home (`KIMI_PASTIMES`) ---
  // Sitting: wings folded, her tail going from side to side. She looks about, stretches her wings once in a while, and bounces to a tune of her own.
  sitsAbout: {
    listens: true,
    pose: { pitch: -8, wingLift: -30, wingFold: 35 },
    wingSwing: 0.06,
    wingSpeed: 0.5,
    sway: 1.5,
    bob: 0,
    moves: [
      { part: "headTurn", by: 38, shape: "swing", lasts: 7, every: 9 },
      { part: "headTilt", by: 20, shape: "hold", lasts: 2, every: 9, after: 7 },
      { part: "wingLift", by: 85, shape: "hold", lasts: 1.8, every: 13, after: 5 },
      { part: "wingFold", by: -35, shape: "hold", lasts: 1.8, every: 13, after: 5 },
      { part: "stretch", by: 0.14, shape: "hold", lasts: 1.8, every: 13, after: 5 },
      { part: "roll", by: 9, shape: "swing", lasts: 3.2, every: 13, times: 4, after: 8.4 },
      { part: "headTilt", by: -12, shape: "swing", lasts: 3.2, every: 13, times: 4, after: 8.4 },
    ],
  },
  // Nose to the window. Something goes by out there, and her head follows it; up on her toes to see where it went.
  looksOut: {
    wingSpeed: 0.7,
    wingSwing: 0.5,
    sway: 1.3,
    bob: 0.7,
    moves: [
      { part: "headTurn", by: -45, shape: "hold", lasts: 1.6, snap: 0.5, every: 11, after: 1 },
      { part: "headTurn", by: 48, shape: "hold", lasts: 3.4, snap: 1.6, every: 11, after: 2.6 },
      { part: "side", by: 0.12, shape: "hold", lasts: 3.4, snap: 1.6, every: 11, after: 2.6 },
      { part: "up", by: 0.12, shape: "hold", lasts: 1.6, snap: 0.3, every: 11, after: 4.6 },
      { part: "headTilt", by: 18, shape: "hold", lasts: 3, every: 11, after: 7 },
      { part: "tail", by: 30, shape: "swing", lasts: 1, times: 3, every: 11, after: 4.6 },
    ],
  },
  // Flat out, her wings tucked in, on top of what's under her and not in it. She breathes slow and deep; now and then her tail twitches.
  curlsUp: {
    wingSwing: 0,
    wingSpeed: 0.4,
    sway: 0.1,
    bob: 0,
    pose: { up: 0.13, pitch: -80, wingLift: -20, headTurn: -52, nod: 12 },
    moves: [
      { part: "stretch", by: -0.16, shape: "loop", lasts: 3.8, every: 3.8, after: 1 },
      { part: "tail", by: 40, shape: "swing", lasts: 0.8, times: 2, every: 11, after: 6 },
      { part: "headTilt", by: 20, shape: "hold", lasts: 4, every: 17, after: 9 },
    ],
  },
  // A dip, and right over backwards, big and easy: just because she can.
  loopsRound: {
    wingSpeed: 1.4,
    bob: 0.4,
    moves: [
      { part: "up", by: -0.16, shape: "loop", lasts: 0.6 },
      { part: "pitch", by: -360, shape: "turn", lasts: 1.5, after: 0.5 },
      { part: "up", by: 0.7, shape: "loop", lasts: 1.5, after: 0.5 },
      { part: "forward", by: 0.36, shape: "swing", lasts: 1.5, after: 0.5 },
      { part: "wingLift", by: 40, shape: "hold", lasts: 1, snap: 0.2, after: 2 },
    ],
  },
  // Round her own long axis like a barrel, and a shake of her head: whoa.
  rollsOver: {
    wingSpeed: 1.6,
    bob: 0.4,
    moves: [
      { part: "up", by: 0.25, shape: "loop", lasts: 1.1, after: 0.1 },
      { part: "roll", by: 360, shape: "turn", lasts: 0.8, after: 0.2 },
      { part: "headTilt", by: 18, shape: "swing", lasts: 0.8, times: 3, after: 1.1 },
    ],
  },
  // --- Home alone (`KIMI_GAGS`) ---
  // She looks up at him in his cloud, leaning back to see. He's working! A dip to get going, one big slow loop, nose first, and then she hangs there with her chest out and looks round at us, as proud as if she'd done it herself.
  proudLoop: {
    wingSpeed: 1.2,
    bob: 0.4,
    moves: [
      { part: "nod", by: -32, shape: "hold", lasts: 2.2, snap: 0.4 },
      { part: "pitch", by: -14, shape: "hold", lasts: 2.2, snap: 0.5 },
      { part: "up", by: 0.12, shape: "loop", lasts: 0.4, after: 1.2 },
      { part: "up", by: -0.2, shape: "loop", lasts: 0.7, after: 2 },
      { part: "pitch", by: -360, shape: "turn", lasts: 2.2, after: 2.6 },
      { part: "up", by: 0.75, shape: "loop", lasts: 2.2, after: 2.6 },
      { part: "forward", by: 0.42, shape: "swing", lasts: 2.2, after: 2.6 },
      { part: "pitch", by: -24, shape: "hold", lasts: 2.2, snap: 0.35, after: 4.8 },
      { part: "headTurn", by: -75, shape: "hold", lasts: 1.5, snap: 0.2, after: 5.4 },
      { part: "nod", by: -14, shape: "hold", lasts: 2.2, snap: 0.35, after: 4.8 },
      { part: "wingLift", by: 45, shape: "hold", lasts: 2.2, snap: 0.3, after: 4.8 },
      { part: "stretch", by: -0.12, shape: "hold", lasts: 2.2, snap: 0.3, after: 4.8 },
    ],
  },
  // Down she plumps in his seat, very upright. Now lean back, like him: but the back of the couch is a long way off for someone her size, and over she goes, flat out with her feet up. A long look at the ceiling. Up like a spring, a look each way. Then again, carefully: all of her slouched to one side, and held there, not at all comfortable.
  hisSpot: {
    wingSwing: 0.25,
    sway: 0.3,
    bob: 0,
    moves: [
      { part: "nod", by: 24, shape: "hold", lasts: 0.9, snap: 0.25 },
      { part: "up", by: 0.12, shape: "hold", lasts: 0.8, snap: 0.2 },
      { part: "up", by: -0.1, shape: "hold", lasts: 3.9, snap: 0.14, after: 0.7 },
      { part: "stretch", by: 0.2, shape: "loop", lasts: 0.3, after: 0.8 },
      { part: "side", by: 0.03, shape: "swing", lasts: 0.7, times: 2, after: 1.3 },
      { part: "pitch", by: -20, shape: "hold", lasts: 1.1, snap: 0.5, after: 2.1 },
      { part: "pitch", by: -88, shape: "hold", lasts: 2, snap: 0.16, after: 2.7 },
      { part: "wingLift", by: -30, shape: "hold", lasts: 2, snap: 0.16, after: 2.7 },
      { part: "up", by: 0.22, shape: "loop", lasts: 0.45, after: 4.6 },
      { part: "headTurn", by: 60, shape: "hold", lasts: 0.5, snap: 0.1, after: 5.05 },
      { part: "headTurn", by: -60, shape: "hold", lasts: 0.5, snap: 0.1, after: 5.55 },
      { part: "up", by: -0.1, shape: "hold", lasts: 3.7, snap: 0.2, after: 5.2 },
      { part: "pitch", by: -32, shape: "hold", lasts: 2.6, snap: 0.5, after: 6.2 },
      { part: "roll", by: 30, shape: "hold", lasts: 2.6, snap: 0.5, after: 6.2 },
      { part: "headTilt", by: 24, shape: "hold", lasts: 2.6, snap: 0.5, after: 6.2 },
      { part: "wingsApart", by: 40, shape: "hold", lasts: 2.6, snap: 0.5, after: 6.2 },
    ],
  },
  // In a shirt like his, belly out and wings hanging, she shuffles along the floor from one foot to the other. She stops, and remembers herself. Off with it, a good shake, and she's back in the air with her nose up, as if nothing had happened.
  playsHim: {
    wingSwing: 0.1,
    sway: 0.2,
    bob: 0,
    moves: [
      { part: "up", by: -0.1, shape: "hold", lasts: 6.9, snap: 0.4 },
      { part: "pitch", by: -24, shape: "hold", lasts: 5, snap: 0.4, after: 1.3 },
      { part: "nod", by: 22, shape: "hold", lasts: 4.4, snap: 0.4, after: 1.3 },
      { part: "wingLift", by: -50, shape: "hold", lasts: 5.4, snap: 0.4, after: 1.2 },
      { part: "forward", by: 0.8, shape: "hold", lasts: 7.6, snap: 3.4, after: 1.6 },
      { part: "roll", by: 17, shape: "swing", lasts: 3.4, times: 3, after: 1.6 },
      { part: "up", by: 0.04, shape: "loop", lasts: 3.4, times: 6, after: 1.6 },
      { part: "headTurn", by: -48, shape: "hold", lasts: 1.2, snap: 0.12, after: 5.7 },
      { part: "stretch", by: -0.15, shape: "hold", lasts: 1.2, snap: 0.1, after: 5.7 },
      { part: "up", by: 0.5, shape: "hold", lasts: 2.8, snap: 0.3, after: 6.8 },
      { part: "roll", by: 30, shape: "swing", lasts: 0.8, times: 4, after: 7 },
      { part: "nod", by: -26, shape: "hold", lasts: 1.8, snap: 0.2, after: 7.8 },
      { part: "headTurn", by: 60, shape: "hold", lasts: 1.8, snap: 0.2, after: 7.8 },
    ],
  },
  // His arm comes past, and back: down under it each time, wings in, still looking the other way. Then up again as if nothing had been.
  ducks: {
    moves: [
      ...[1.02, 1.95].flatMap((after): KimiMove[] => [
        { part: "up", by: -0.34, shape: "hold", lasts: 0.8, snap: 0.14, after },
        { part: "pitch", by: 26, shape: "hold", lasts: 0.8, snap: 0.14, after },
        { part: "wingFold", by: 50, shape: "hold", lasts: 0.8, snap: 0.14, after },
      ]),
      { part: "headTurn", by: -50, shape: "hold", lasts: 4.6, snap: 0.4, after: 0.2 },
      { part: "headTilt", by: 18, shape: "hold", lasts: 1.6, snap: 0.3, after: 4.9 },
    ],
  },
  // He won't look at her. Her head goes over to one side, and then to the other.
  waitsForIt: {
    moves: [
      { part: "headTilt", by: 26, shape: "hold", lasts: 2.2, snap: 0.3, after: 1.4 },
      { part: "headTilt", by: -26, shape: "hold", lasts: 2.4, snap: 0.3, after: 4.6 },
      { part: "pitch", by: 12, shape: "hold", lasts: 2.4, snap: 0.4, after: 4.6 },
    ],
  },
  // --- While she's useful or sneaky (`KIMI_HELPING_GAGS`) ---
  // Back for a run-up, crouched; then a long glide over the floor on the cloth, a double spin, and a pose on one foot for the audience, as at the end of a show. Nobody claps. She glides home backwards, looking where she's going.
  skatesOnCloth: {
    wingSwing: 0.2,
    sway: 0.2,
    bob: 0,
    moves: [
      { part: "forward", by: -0.6, shape: "hold", lasts: 1.2, snap: 0.45 },
      { part: "pitch", by: 26, shape: "hold", lasts: 1.6, snap: 0.3, after: 0.1 },
      { part: "wingFold", by: 50, shape: "hold", lasts: 1.3, snap: 0.2, after: 0.5 },
      { part: "forward", by: 0.65, shape: "hold", lasts: 3.35, snap: 0.75, after: 0.75 },
      { part: "stretch", by: 0.2, shape: "hold", lasts: 0.8, after: 0.75 },
      { part: "spin", by: 720, shape: "turn", lasts: 0.75, after: 1.45 },
      { part: "wingLift", by: 60, shape: "hold", lasts: 1.75, snap: 0.2, after: 1.5 },
      { part: "pitch", by: 42, shape: "hold", lasts: 1.1, snap: 0.15, after: 2.15 },
      { part: "nod", by: -42, shape: "hold", lasts: 1.1, snap: 0.15, after: 2.15 },
      { part: "headTurn", by: -70, shape: "hold", lasts: 1.1, snap: 0.15, after: 2.15 },
      { part: "tail", by: 35, shape: "hold", lasts: 1.1, snap: 0.15, after: 2.15 },
      { part: "headTurn", by: 70, shape: "hold", lasts: 0.85, snap: 0.15, after: 3.2 },
      { part: "pitch", by: -14, shape: "hold", lasts: 0.8, snap: 0.2, after: 3.25 },
    ],
  },
  // What's that, under there? Head first in after it, tail wagging. Out she comes with a sock, as far away from her as her paw goes, the rest of her leaning the other way. A long look at where he always sits. Back to the sock. One small flame, and that's that.
  findsASock: {
    wingSwing: 0.4,
    sway: 0.3,
    bob: 0.2,
    moves: [
      { part: "pitch", by: 60, shape: "hold", lasts: 1.2, snap: 0.25 },
      { part: "forward", by: 0.1, shape: "hold", lasts: 1.2, snap: 0.25 },
      { part: "tail", by: 45, shape: "swing", lasts: 0.8, times: 3, after: 0.25 },
      { part: "side", by: 0.06, shape: "swing", lasts: 0.8, times: 2, after: 0.25 },
      { part: "up", by: 0.4, shape: "hold", lasts: 3.15, snap: 0.2, after: 1.05 },
      { part: "stretch", by: 0.25, shape: "loop", lasts: 0.35, after: 1.05 },
      { part: "roll", by: 26, shape: "hold", lasts: 2.6, snap: 0.2, after: 1.2 },
      { part: "headTilt", by: 14, shape: "hold", lasts: 2.6, snap: 0.2, after: 1.2 },
      { part: "headTurn", by: 60, shape: "hold", lasts: 0.95, snap: 0.15, after: 1.2 },
      { part: "headTurn", by: -70, shape: "hold", lasts: 0.95, snap: 0.22, after: 2.1 },
      { part: "wingLift", by: -45, shape: "hold", lasts: 1.1, snap: 0.2, after: 2.1 },
      { part: "headTurn", by: 70, shape: "hold", lasts: 0.8, snap: 0.15, after: 3 },
      { part: "nod", by: 20, shape: "loop", lasts: 0.35, after: 3.2 },
      { part: "nod", by: -18, shape: "hold", lasts: 0.5, after: 3.7 },
    ],
  },
  // A crouch, and up onto a pencil twice her size. It bucks one way and the other, each time further, its point on the paper all along, one wing in the air like at a rodeo. Round and round with it; a bow from the saddle; and down.
  ridesPencil: {
    wingSwing: 0.4,
    sway: 0.4,
    bob: 0,
    moves: [
      { part: "pitch", by: 24, shape: "loop", lasts: 0.45 },
      { part: "up", by: 0.24, shape: "hold", lasts: 3.35, snap: 0.3, after: 0.4 },
      // Over the paper, for the point behind her to be on it.
      { part: "forward", by: 0.26, shape: "hold", lasts: 3.45, snap: 0.3, after: 0.3 },
      { part: "roll", by: 22, shape: "swing", lasts: 0.9, after: 0.75 },
      { part: "side", by: -0.13, shape: "swing", lasts: 0.9, after: 0.75 },
      { part: "roll", by: 36, shape: "swing", lasts: 1, after: 1.65 },
      { part: "side", by: -0.2, shape: "swing", lasts: 1, after: 1.65 },
      { part: "wingsApart", by: 60, shape: "hold", lasts: 1.9, snap: 0.2, after: 0.85 },
      { part: "nod", by: -18, shape: "hold", lasts: 1.9, snap: 0.2, after: 0.85 },
      { part: "spin", by: 720, shape: "turn", lasts: 0.6, after: 2.65 },
      { part: "roll", by: -28, shape: "hold", lasts: 0.55, snap: 0.12, after: 3.2 },
      { part: "side", by: 0.16, shape: "hold", lasts: 0.55, snap: 0.12, after: 3.2 },
      { part: "wingLift", by: 60, shape: "hold", lasts: 0.55, snap: 0.12, after: 3.2 },
    ],
  },
  // Busy strokes; up with it to read it, head on one side. No. Down, and two great slashes through it. Up with it: that's better gone. Then the very same strokes, and the very same look. Now it's right.
  writesItAgain: {
    bob: 0.2,
    moves: [
      ...[0, 2.6].flatMap((after): KimiMove[] => [
        { part: "pitch", by: 40, shape: "hold", lasts: 0.65, snap: 0.14, after },
        { part: "side", by: 0.07, shape: "swing", lasts: 0.6, times: 3, after },
        { part: "up", by: 0.16, shape: "hold", lasts: 0.85, snap: 0.16, after: after + 0.65 },
        { part: "nod", by: -34, shape: "hold", lasts: 0.85, snap: 0.16, after: after + 0.65 },
        { part: "wingLift", by: 45, shape: "hold", lasts: 0.85, snap: 0.16, after: after + 0.65 },
        { part: "roll", by: 14, shape: "hold", lasts: 0.65, snap: 0.15, after: after + 0.8 },
      ]),
      // The cross.
      { part: "pitch", by: 42, shape: "hold", lasts: 0.55, snap: 0.1, after: 1.5 },
      { part: "side", by: 0.18, shape: "swing", lasts: 0.5, after: 1.52 },
      { part: "roll", by: -24, shape: "swing", lasts: 0.5, after: 1.52 },
      { part: "up", by: 0.1, shape: "hold", lasts: 0.6, snap: 0.12, after: 2.02 },
      { part: "pitch", by: -16, shape: "hold", lasts: 0.6, snap: 0.12, after: 2.02 },
      { part: "nod", by: -30, shape: "hold", lasts: 0.6, snap: 0.12, after: 2.02 },
      { part: "wingLift", by: -40, shape: "hold", lasts: 0.6, snap: 0.12, after: 2.02 },
    ],
  },
  // She pulls the shirt off the pile and it comes down over all of her. Stock still. A wriggle; then off it waddles, by itself as far as anyone can see, stops, turns round, waddles back. And up she pops, out of the top.
  shirtWalks: {
    wingSwing: 0.1,
    sway: 0.4,
    bob: 0,
    moves: [
      { part: "headTurn", by: 60, shape: "hold", lasts: 0.6, snap: 0.15 },
      { part: "roll", by: -16, shape: "hold", lasts: 0.6, snap: 0.15 },
      { part: "nod", by: -35, shape: "hold", lasts: 0.45, snap: 0.15, after: 0.5 },
      { part: "wingLift", by: -50, shape: "hold", lasts: 2.75, snap: 0.15, after: 0.75 },
      { part: "wingFold", by: 60, shape: "hold", lasts: 2.75, snap: 0.15, after: 0.75 },
      { part: "spin", by: 26, shape: "swing", lasts: 0.4, times: 2, after: 1.25 },
      { part: "forward", by: 0.5, shape: "hold", lasts: 1.8, snap: 0.75, after: 1.65 },
      { part: "roll", by: 15, shape: "swing", lasts: 0.8, times: 2, after: 1.65 },
      { part: "up", by: 0.04, shape: "loop", lasts: 0.8, times: 4, after: 1.65 },
      { part: "spin", by: 180, shape: "hold", lasts: 1.05, snap: 0.2, after: 2.45 },
      { part: "roll", by: 15, shape: "swing", lasts: 0.8, times: 2, after: 2.65 },
      { part: "up", by: 0.04, shape: "loop", lasts: 0.8, times: 4, after: 2.65 },
      { part: "up", by: 0.5, shape: "hold", lasts: 0.85, snap: 0.18, after: 3.4 },
      { part: "wingLift", by: 50, shape: "hold", lasts: 0.7, snap: 0.12, after: 3.5 },
      { part: "roll", by: 22, shape: "swing", lasts: 0.45, times: 3, after: 3.6 },
    ],
  },
  // One sleeve in, a pat; the other, a pat. Perfect: chest out, nose up. A sleeve falls out. She looks at it. In again, with two good pats, and the very same pose. And when she has held it long enough, both fall out.
  foldsItAgain: {
    bob: 0.3,
    moves: [
      ...[0.15, 0.55, 2.15, 2.45].flatMap((after): KimiMove[] => [
        { part: "pitch", by: 45, shape: "loop", lasts: 0.4, after },
        { part: "up", by: -0.1, shape: "loop", lasts: 0.4, after },
        { part: "forward", by: 0.1, shape: "loop", lasts: 0.4, after },
      ]),
      ...[1, 2.9].flatMap((after): KimiMove[] => [
        { part: "up", by: 0.2, shape: "hold", lasts: 0.75, snap: 0.14, after },
        { part: "pitch", by: -20, shape: "hold", lasts: 0.75, snap: 0.14, after },
        { part: "nod", by: -22, shape: "hold", lasts: 0.75, snap: 0.14, after },
        { part: "wingLift", by: 55, shape: "hold", lasts: 0.75, snap: 0.14, after },
      ]),
      { part: "nod", by: 40, shape: "hold", lasts: 0.5, snap: 0.1, after: 1.72 },
      { part: "wingLift", by: -50, shape: "hold", lasts: 0.5, snap: 0.1, after: 1.72 },
      { part: "headTurn", by: 75, shape: "hold", lasts: 0.55, snap: 0.15, after: 3.6 },
    ],
  },
  // Seasoned from on high, one paw out and not even looking. Ah… ah… and out it comes, all of it fire. She hangs there. It's toast. She thinks about that, head one way and the other; and nods, as if that had been the plan.
  sneezesOnIt: {
    bob: 0.3,
    moves: [
      { part: "roll", by: 18, shape: "hold", lasts: 1.35, snap: 0.2 },
      { part: "headTurn", by: 60, shape: "hold", lasts: 1.25, snap: 0.2, after: 0.1 },
      { part: "nod", by: -20, shape: "hold", lasts: 1.25, snap: 0.2, after: 0.1 },
      { part: "side", by: 0.05, shape: "swing", lasts: 1, times: 4, after: 0.25 },
      { part: "wingsApart", by: -40, shape: "hold", lasts: 1.35, snap: 0.2 },
      { part: "pitch", by: -16, shape: "hold", lasts: 0.4, snap: 0.15, after: 1.35 },
      { part: "pitch", by: -34, shape: "hold", lasts: 0.45, snap: 0.2, after: 1.7 },
      { part: "nod", by: -30, shape: "hold", lasts: 0.75, snap: 0.2, after: 1.4 },
      { part: "wingLift", by: 60, shape: "hold", lasts: 0.8, snap: 0.3, after: 1.35 },
      { part: "pitch", by: 46, shape: "hold", lasts: 0.5, snap: 0.08, after: 2.12 },
      { part: "stretch", by: 0.35, shape: "hold", lasts: 0.4, snap: 0.08, after: 2.12 },
      { part: "forward", by: -0.12, shape: "hold", lasts: 0.7, snap: 0.1, after: 2.15 },
      { part: "wingLift", by: -45, shape: "hold", lasts: 1.05, snap: 0.15, after: 2.6 },
      { part: "nod", by: 30, shape: "hold", lasts: 1.05, snap: 0.15, after: 2.6 },
      { part: "headTilt", by: 30, shape: "hold", lasts: 0.4, snap: 0.1, after: 2.85 },
      { part: "headTilt", by: -30, shape: "hold", lasts: 0.4, snap: 0.1, after: 3.25 },
      { part: "pitch", by: 26, shape: "loop", lasts: 0.5, times: 2, after: 3.65 },
    ],
  },
  // A quick look inside first. Up comes the lid, and nearly doesn't: wings going like mad, dragged one way and the other. That's all she had: it falls back on, crooked. She looks at it. A jump; not quite. A bigger one. Shut. She sits there as if it had been easy.
  heavyLid: {
    wingSpeed: 2.2,
    bob: 0,
    sway: 0.5,
    moves: [
      { part: "pitch", by: 24, shape: "hold", lasts: 0.4, snap: 0.15 },
      { part: "up", by: 0.4, shape: "hold", lasts: 2.26, snap: 0.5, after: 0.2 },
      { part: "roll", by: 20, shape: "swing", lasts: 1.2, times: 2, after: 0.45 },
      { part: "side", by: 0.08, shape: "swing", lasts: 1.2, times: 2, after: 0.45 },
      { part: "wingLift", by: 35, shape: "hold", lasts: 1.4, snap: 0.2, after: 0.2 },
      { part: "pitch", by: 26, shape: "loop", lasts: 0.3, after: 1.48 },
      { part: "nod", by: 34, shape: "hold", lasts: 0.5, snap: 0.1, after: 1.65 },
      { part: "headTilt", by: 24, shape: "hold", lasts: 0.45, snap: 0.1, after: 1.68 },
      { part: "up", by: 0.12, shape: "loop", lasts: 0.3, after: 2 },
      { part: "roll", by: 6, shape: "hold", lasts: 0.2, snap: 0.05, after: 2.43 },
      { part: "up", by: 0.5, shape: "loop", lasts: 0.5, after: 2.55 },
      { part: "stretch", by: 0.35, shape: "loop", lasts: 0.25, after: 3.02 },
      { part: "pitch", by: -18, shape: "hold", lasts: 0.85, snap: 0.15, after: 3.1 },
      { part: "nod", by: -24, shape: "hold", lasts: 0.85, snap: 0.15, after: 3.1 },
      { part: "wingLift", by: -45, shape: "hold", lasts: 0.85, snap: 0.15, after: 3.1 },
      { part: "tail", by: 40, shape: "swing", lasts: 0.8, times: 2, after: 3.15 },
    ],
  },
  // A tug at the corner of the sheet, and it rolls itself up with her in it. There she lies, wrapped like a present, her head out of one end. She looks up at the audience. She rocks one way, the other way, harder. Then it all goes the other way round, up in the air, and out she comes.
  rolledInThePlan: {
    wingSwing: 0.1,
    sway: 0.3,
    bob: 0,
    moves: [
      { part: "nod", by: 25, shape: "hold", lasts: 0.45, snap: 0.15 },
      { part: "up", by: 0.12, shape: "loop", lasts: 0.4, after: 0.2 },
      { part: "pitch", by: 88, shape: "hold", lasts: 2.7, snap: 0.3, after: 0.4 },
      { part: "wingLift", by: -60, shape: "hold", lasts: 2.6, snap: 0.15, after: 0.35 },
      { part: "wingFold", by: 85, shape: "hold", lasts: 2.6, snap: 0.15, after: 0.35 },
      { part: "spin", by: -720, shape: "turn", lasts: 0.8, after: 0.45 },
      { part: "spin", by: -110, shape: "hold", lasts: 1.7, snap: 0.2, after: 1.15 },
      { part: "headTilt", by: 24, shape: "swing", lasts: 0.7, after: 1.4 },
      { part: "spin", by: 22, shape: "swing", lasts: 0.35, after: 2.05 },
      { part: "spin", by: 40, shape: "swing", lasts: 0.35, after: 2.4 },
      { part: "spin", by: 1080, shape: "turn", lasts: 0.65, after: 2.75 },
      { part: "up", by: 0.4, shape: "hold", lasts: 1.2, snap: 0.3, after: 2.75 },
      { part: "wingLift", by: 55, shape: "hold", lasts: 0.75, snap: 0.15, after: 3.2 },
      { part: "roll", by: 18, shape: "swing", lasts: 0.5, times: 2, after: 3.4 },
    ],
  },
  // On foot for once, arms folded. She steps back to see it better. Another step. It's a fine plan. Another; that one's past the edge of the desk. She's still admiring it. Then she looks down. Gone. A puff of smoke comes up, and so does she, nose in the air: nobody saw that.
  stepsBackTooFar: {
    wingSwing: 0.06,
    sway: 0.3,
    bob: 0,
    moves: [
      { part: "wingLift", by: -40, shape: "hold", lasts: 2.15, snap: 0.2 },
      { part: "headTilt", by: 24, shape: "hold", lasts: 0.8, snap: 0.2, after: 0.1 },
      { part: "headTilt", by: -24, shape: "hold", lasts: 0.8, snap: 0.2, after: 0.9 },
      // Three steps, each a small hop back.
      { part: "forward", by: -0.14, shape: "hold", lasts: 2.9, snap: 0.2, after: 0.35 },
      { part: "forward", by: -0.14, shape: "hold", lasts: 2.5, snap: 0.2, after: 0.85 },
      { part: "forward", by: -0.18, shape: "hold", lasts: 2, snap: 0.25, after: 1.35 },
      ...[0.35, 0.85, 1.35].flatMap((after): KimiMove[] => [
        { part: "up", by: 0.06, shape: "loop", lasts: 0.24, after },
        { part: "pitch", by: -12, shape: "loop", lasts: 0.3, after },
      ]),
      // Over nothing.
      { part: "nod", by: 42, shape: "hold", lasts: 0.55, snap: 0.1, after: 1.8 },
      { part: "wingLift", by: 70, shape: "hold", lasts: 0.5, snap: 0.08, after: 2.12 },
      { part: "stretch", by: -0.2, shape: "hold", lasts: 0.5, snap: 0.08, after: 2.12 },
      { part: "up", by: -0.66, shape: "hold", lasts: 0.95, snap: 0.2, after: 2.2 },
      // Back, and over where she was.
      { part: "up", by: 0.2, shape: "hold", lasts: 1.1, snap: 0.2, after: 2.95 },
      { part: "nod", by: -28, shape: "hold", lasts: 0.95, snap: 0.15, after: 3.1 },
      { part: "pitch", by: -16, shape: "hold", lasts: 0.95, snap: 0.15, after: 3.1 },
    ],
  },
  // Stuck: she sinks, her head to one side, then the other. A last breath down, and ping! Straight up, wings wide, a flame lit over her head like a light bulb. She has it! And quick, down to write before it's gone.
  ideaFlame: {
    wingSwing: 0.5,
    bob: 0.3,
    moves: [
      { part: "up", by: -0.05, shape: "hold", lasts: 1.2, snap: 0.3 },
      { part: "wingLift", by: -45, shape: "hold", lasts: 1.15, snap: 0.25 },
      { part: "roll", by: 22, shape: "hold", lasts: 0.6, snap: 0.15, after: 0.05 },
      { part: "headTilt", by: 22, shape: "hold", lasts: 0.6, snap: 0.15, after: 0.05 },
      { part: "roll", by: -22, shape: "hold", lasts: 0.55, snap: 0.15, after: 0.62 },
      { part: "headTilt", by: -22, shape: "hold", lasts: 0.55, snap: 0.15, after: 0.62 },
      { part: "up", by: 0.34, shape: "hold", lasts: 1.35, snap: 0.14, after: 1.2 },
      { part: "stretch", by: -0.2, shape: "hold", lasts: 0.3, snap: 0.08, after: 1.2 },
      { part: "wingLift", by: 60, shape: "hold", lasts: 1.3, snap: 0.1, after: 1.2 },
      { part: "pitch", by: -14, shape: "hold", lasts: 1.2, snap: 0.14, after: 1.25 },
      { part: "nod", by: -16, shape: "hold", lasts: 1.2, snap: 0.14, after: 1.25 },
      { part: "pitch", by: 42, shape: "hold", lasts: 0.95, snap: 0.15, after: 2.6 },
      { part: "side", by: 0.07, shape: "swing", lasts: 0.8, times: 6, after: 2.7 },
      { part: "nod", by: -20, shape: "loop", lasts: 0.4, after: 3.5 },
    ],
  },
  // Him first: to the right, belly out, shoulders hanging, one slow wave at the camera. Now everyone watching: to the left, up and down, wings in the air, stars everywhere. Him again, cooler still. And they go wild. A small bow.
  actsItOut: {
    wingSwing: 0.4,
    sway: 0.5,
    bob: 0,
    moves: [
      { part: "up", by: 0.1, shape: "hold", lasts: 4.1, snap: 0.25 },
      ...[[0.1, 1.15], [2, 0.95]].flatMap(([after, lasts]): KimiMove[] => [
        { part: "side", by: -0.24, shape: "hold", lasts: lasts!, snap: 0.2, after: after! },
        { part: "pitch", by: -26, shape: "hold", lasts: lasts!, snap: 0.2, after: after! },
        { part: "nod", by: 18, shape: "hold", lasts: lasts!, snap: 0.2, after: after! },
        { part: "wingLift", by: -40, shape: "hold", lasts: lasts!, snap: 0.2, after: after! },
        { part: "wingsApart", by: 65, shape: "loop", lasts: lasts! - 0.4, times: 2, after: after! + 0.2 },
        { part: "roll", by: 14, shape: "swing", lasts: lasts! - 0.2, after: after! + 0.1 },
      ]),
      ...[[1.25, 0.75], [2.95, 0.9]].flatMap(([after, lasts]): KimiMove[] => [
        { part: "side", by: 0.2, shape: "hold", lasts: lasts!, snap: 0.14, after: after! },
        { part: "up", by: 0.28, shape: "loop", lasts: lasts!, times: 3, after: after! },
        { part: "wingLift", by: 60, shape: "hold", lasts: lasts!, snap: 0.14, after: after! },
        { part: "roll", by: 20, shape: "swing", lasts: lasts!, times: 2, after: after! },
      ]),
      { part: "pitch", by: 40, shape: "loop", lasts: 0.4, after: 3.85 },
    ],
  },
  // Nose up to the lens: is it on? Somebody in there! She jumps back. Comes closer again, slowly, head to one side; it tilts its head too. Oh. It's her. So: one horn straight, then the other, and a step back for the pose.
  findsHerself: {
    bob: 0.2,
    moves: [
      { part: "forward", by: 0.1, shape: "hold", lasts: 0.7, snap: 0.25 },
      { part: "pitch", by: 16, shape: "hold", lasts: 0.7, snap: 0.25 },
      { part: "forward", by: -0.2, shape: "hold", lasts: 0.75, snap: 0.1, after: 0.68 },
      { part: "up", by: 0.2, shape: "hold", lasts: 0.6, snap: 0.1, after: 0.68 },
      { part: "wingLift", by: 65, shape: "hold", lasts: 0.7, snap: 0.08, after: 0.68 },
      { part: "forward", by: 0.1, shape: "hold", lasts: 1.35, snap: 0.3, after: 1.4 },
      { part: "roll", by: 22, shape: "hold", lasts: 0.45, snap: 0.15, after: 1.5 },
      { part: "headTilt", by: 34, shape: "hold", lasts: 0.55, snap: 0.12, after: 1.95 },
      { part: "wingsApart", by: -75, shape: "hold", lasts: 0.55, snap: 0.12, after: 1.95 },
      { part: "headTilt", by: -34, shape: "hold", lasts: 0.45, snap: 0.12, after: 2.45 },
      { part: "wingsApart", by: 75, shape: "hold", lasts: 0.45, snap: 0.12, after: 2.45 },
      { part: "forward", by: -0.12, shape: "hold", lasts: 1.1, snap: 0.15, after: 2.85 },
      { part: "spin", by: -40, shape: "hold", lasts: 1.1, snap: 0.15, after: 2.85 },
      { part: "pitch", by: -18, shape: "hold", lasts: 1.1, snap: 0.15, after: 2.85 },
      { part: "nod", by: -14, shape: "hold", lasts: 1.1, snap: 0.15, after: 2.85 },
      { part: "wingLift", by: 60, shape: "hold", lasts: 1.1, snap: 0.15, after: 2.85 },
      { part: "tail", by: 45, shape: "hold", lasts: 1.1, snap: 0.15, after: 2.85 },
    ],
  },
  // Nose right up to the dark ring. Tap. Tap. All of it comes on at once, in her face. Back she goes, tumbling, can't see a thing, and flies off very surely the wrong way, right into nothing. Stars round her head; she shakes them off, and turns round.
  dazzled: {
    bob: 0.2,
    moves: [
      { part: "forward", by: 0.1, shape: "hold", lasts: 0.95, snap: 0.2 },
      { part: "pitch", by: 20, shape: "loop", lasts: 0.6, times: 2, after: 0.2 },
      { part: "pitch", by: -360, shape: "turn", lasts: 0.55, after: 0.95 },
      { part: "forward", by: -0.4, shape: "hold", lasts: 3, snap: 0.35, after: 0.95 },
      { part: "up", by: 0.35, shape: "hold", lasts: 2.8, snap: 0.35, after: 0.95 },
      { part: "wingLift", by: 60, shape: "hold", lasts: 0.9, snap: 0.1, after: 0.95 },
      { part: "spin", by: 180, shape: "hold", lasts: 2.1, snap: 0.25, after: 1.45 },
      { part: "forward", by: -0.22, shape: "hold", lasts: 1.5, snap: 0.3, after: 1.75 },
      { part: "pitch", by: 24, shape: "hold", lasts: 0.45, snap: 0.15, after: 1.7 },
      { part: "stretch", by: -0.3, shape: "hold", lasts: 0.3, snap: 0.05, after: 2.12 },
      { part: "pitch", by: -26, shape: "hold", lasts: 0.8, snap: 0.08, after: 2.12 },
      { part: "wingLift", by: -50, shape: "hold", lasts: 0.95, snap: 0.15, after: 2.15 },
      { part: "roll", by: 20, shape: "swing", lasts: 0.8, after: 2.25 },
      { part: "headTilt", by: 34, shape: "swing", lasts: 0.5, times: 3, after: 2.95 },
    ],
  },
  // Flat against the counter, like a stamp. A look left. A look right. Clear! She rolls on along it. Flat. Left. Right. Then she sees us. A long moment. And she rolls back the way she came.
  flatLikeASpy: {
    wingSwing: 0,
    sway: 0,
    bob: 0,
    moves: [
      { part: "forward", by: -0.21, shape: "hold", lasts: 3.75, snap: 0.14 },
      { part: "stretch", by: -0.4, shape: "hold", lasts: 3.75, snap: 0.14 },
      { part: "wingLift", by: 12, shape: "hold", lasts: 3.75, snap: 0.14 },
      { part: "wingFold", by: -45, shape: "hold", lasts: 3.75, snap: 0.14 },
      { part: "tail", by: 80, shape: "hold", lasts: 3.75, snap: 0.14 },
      ...[0.3, 1.8].flatMap((after): KimiMove[] => [
        { part: "headTurn", by: -75, shape: "hold", lasts: 0.45, snap: 0.07, after },
        { part: "headTurn", by: 75, shape: "hold", lasts: 0.45, snap: 0.07, after: after + 0.42 },
      ]),
      { part: "spin", by: 360, shape: "turn", lasts: 0.5, after: 1.25 },
      { part: "side", by: 0.55, shape: "hold", lasts: 2.5, snap: 0.5, after: 1.25 },
      { part: "nod", by: -14, shape: "hold", lasts: 0.6, snap: 0.08, after: 2.68 },
      { part: "stretch", by: -0.12, shape: "hold", lasts: 0.6, snap: 0.08, after: 2.68 },
      { part: "spin", by: -360, shape: "turn", lasts: 0.5, after: 3.25 },
    ],
  },
  // She has it; a look each way. It lights up in her paws! She jumps; and then throws herself flat on top of it. The light comes out from under her all round. She lies there, wings spread over it, looking at him. A peek. Still on! Flat again. Dark, at last. All the air goes out of her.
  phoneLightsUp: {
    wingSwing: 0.2,
    sway: 0.2,
    bob: 0.2,
    moves: [
      { part: "up", by: 0.16, shape: "hold", lasts: 1.3, snap: 0.25, after: 0.1 },
      { part: "up", by: 0.2, shape: "hold", lasts: 0.55, snap: 0.07, after: 0.75 },
      { part: "wingLift", by: 70, shape: "hold", lasts: 0.55, snap: 0.07, after: 0.75 },
      { part: "pitch", by: -16, shape: "hold", lasts: 0.5, snap: 0.07, after: 0.75 },
      { part: "pitch", by: 82, shape: "hold", lasts: 2, snap: 0.14, after: 1.25 },
      { part: "forward", by: -0.2, shape: "hold", lasts: 2, snap: 0.14, after: 1.25 },
      { part: "up", by: 0.03, shape: "hold", lasts: 2, snap: 0.14, after: 1.25 },
      { part: "wingLift", by: 14, shape: "hold", lasts: 2, snap: 0.14, after: 1.25 },
      { part: "nod", by: -55, shape: "hold", lasts: 1.9, snap: 0.2, after: 1.35 },
      { part: "pitch", by: -42, shape: "hold", lasts: 0.4, snap: 0.12, after: 2.1 },
      { part: "tail", by: 40, shape: "swing", lasts: 0.5, times: 2, after: 1.5 },
      { part: "up", by: 0.08, shape: "hold", lasts: 0.55, snap: 0.2, after: 3.2 },
      { part: "nod", by: 30, shape: "hold", lasts: 0.6, snap: 0.2, after: 3.2 },
      { part: "wingLift", by: -45, shape: "hold", lasts: 0.6, snap: 0.2, after: 3.2 },
    ],
  },
  // His phone, wrapped up in her paws like a baby. She rocks it, slowly, one way and the other. A pat. Another pat. She bends over it: sleep well. Then, very softly, back to where it was.
  tucksPhoneIn: {
    wingSpeed: 0.6,
    wingSwing: 0.5,
    sway: 0.5,
    bob: 0.3,
    moves: [
      { part: "up", by: 0.22, shape: "hold", lasts: 3.6, snap: 0.4, after: 0.15 },
      { part: "nod", by: 26, shape: "hold", lasts: 3.3, snap: 0.3, after: 0.3 },
      { part: "roll", by: 20, shape: "swing", lasts: 1.9, times: 2, after: 0.55 },
      { part: "side", by: -0.1, shape: "swing", lasts: 1.9, times: 2, after: 0.55 },
      { part: "pitch", by: 22, shape: "loop", lasts: 0.7, times: 2, after: 2.5 },
      { part: "wingsApart", by: 55, shape: "loop", lasts: 0.7, times: 2, after: 2.5 },
      { part: "pitch", by: 30, shape: "hold", lasts: 0.5, snap: 0.2, after: 3.2 },
    ],
  },
  // Was that him? She perks up, dashes to the front door and leans her ear on it, not breathing. Nothing. Back she goes, her back to it, sunk: she isn't waiting for anyone. Then her head comes up, and she's at the door again, faster. Still nothing.
  listensAtDoor: {
    wingSpeed: 1.3,
    bob: 0.2,
    moves: [
      { part: "up", by: 0.16, shape: "loop", lasts: 0.5 },
      { part: "forward", by: 0.86, shape: "hold", lasts: 3.3, snap: 0.45, after: 0.5 },
      { part: "spin", by: -90, shape: "hold", lasts: 2.6, snap: 0.3, after: 0.8 },
      { part: "roll", by: -26, shape: "hold", lasts: 2, snap: 0.25, after: 1.1 },
      { part: "wingFold", by: 50, shape: "hold", lasts: 2, snap: 0.25, after: 1.1 },
      { part: "wingLift", by: -30, shape: "hold", lasts: 2, snap: 0.25, after: 1.1 },
      { part: "spin", by: -180, shape: "hold", lasts: 2, snap: 0.3, after: 3.1 },
      { part: "up", by: -0.2, shape: "hold", lasts: 1.5, snap: 0.4, after: 3.4 },
      { part: "wingLift", by: -45, shape: "hold", lasts: 1.5, snap: 0.4, after: 3.4 },
      { part: "nod", by: 28, shape: "hold", lasts: 1.2, snap: 0.3, after: 3.4 },
      { part: "stretch", by: -0.14, shape: "hold", lasts: 0.5, snap: 0.1, after: 4.6 },
      { part: "forward", by: 0.86, shape: "hold", lasts: 3.1, snap: 0.3, after: 4.9 },
      { part: "spin", by: -90, shape: "hold", lasts: 2.5, snap: 0.25, after: 5 },
      { part: "roll", by: -30, shape: "hold", lasts: 2.1, snap: 0.2, after: 5.2 },
      { part: "wingFold", by: 50, shape: "hold", lasts: 2.1, snap: 0.2, after: 5.2 },
      { part: "up", by: 0.09, shape: "swing", lasts: 1.2, times: 2, after: 5.7 },
      { part: "up", by: -0.22, shape: "hold", lasts: 1.6, snap: 0.5, after: 7.3 },
      { part: "nod", by: 26, shape: "hold", lasts: 1.5, snap: 0.3, after: 7.3 },
      { part: "wingLift", by: -45, shape: "hold", lasts: 1.5, snap: 0.3, after: 7.3 },
    ],
  },
  // His pillow isn't straight. She looks at it from one side and from the other, pushes the end of it a little, and backs off for a look. No. She pulls it back to exactly where it was, and turns round to us, very pleased (the pillow itself is moved by `KIMI_GAGS`).
  straightensPillow: {
    bob: 0.3,
    moves: [
      { part: "roll", by: 24, shape: "hold", lasts: 0.8, snap: 0.2, after: 0.1 },
      { part: "roll", by: -24, shape: "hold", lasts: 0.8, snap: 0.2, after: 0.8 },
      { part: "forward", by: 0.42, shape: "hold", lasts: 1.4, snap: 0.35, after: 1.6 },
      { part: "pitch", by: 30, shape: "hold", lasts: 1.2, snap: 0.25, after: 1.7 },
      { part: "wingLift", by: 35, shape: "hold", lasts: 1.2, snap: 0.25, after: 1.7 },
      { part: "forward", by: -0.2, shape: "hold", lasts: 1.9, snap: 0.3, after: 2.9 },
      { part: "up", by: 0.12, shape: "hold", lasts: 1.9, snap: 0.3, after: 2.9 },
      { part: "roll", by: 30, shape: "hold", lasts: 1, snap: 0.3, after: 3.1 },
      { part: "roll", by: -30, shape: "hold", lasts: 0.8, snap: 0.25, after: 4 },
      { part: "forward", by: 0.42, shape: "hold", lasts: 1.5, snap: 0.3, after: 4.7 },
      { part: "pitch", by: 26, shape: "hold", lasts: 0.6, snap: 0.2, after: 4.8 },
      { part: "pitch", by: -24, shape: "hold", lasts: 0.8, snap: 0.2, after: 5.3 },
      { part: "spin", by: -130, shape: "hold", lasts: 1.9, snap: 0.35, after: 6.3 },
      { part: "up", by: 0.16, shape: "hold", lasts: 1.8, snap: 0.3, after: 6.4 },
      { part: "wingLift", by: 45, shape: "hold", lasts: 1.7, snap: 0.3, after: 6.5 },
      { part: "nod", by: -16, shape: "hold", lasts: 1.6, snap: 0.3, after: 6.5 },
    ],
  },
  // There goes her tail, and she's after it: round the lamp, faster and faster. Then she stops dead, flat as a board, and looks over at the door. Nobody. Nose up, as if she never did.
  chasesTail: {
    wingSpeed: 1.4,
    bob: 0.2,
    moves: [
      { part: "tail", by: 60, shape: "swing", lasts: 0.8, times: 2 },
      { part: "headTurn", by: 70, shape: "hold", lasts: 0.8, snap: 0.15, after: 0.1 },
      { part: "spin", by: 90, shape: "hold", lasts: 4.5, snap: 0.25, after: 0.75 },
      { part: "stretch", by: 0.3, shape: "hold", lasts: 4.1, snap: 0.5, after: 1 },
      { part: "roll", by: 30, shape: "hold", lasts: 4.1, snap: 0.5, after: 1 },
      // Once round each time.
      ...([[1, 1.2], [2.2, 0.85], [3.05, 0.7], [3.75, 0.65], [4.4, 0.65]] as const).flatMap(([after, lasts]): KimiMove[] => [
        { part: "side", by: 0.44, shape: "swing", lasts, after },
        { part: "forward", by: 0.88, shape: "loop", lasts, after },
        { part: "spin", by: -360, shape: "turn", lasts, after },
      ]),
      { part: "wingLift", by: -45, shape: "hold", lasts: 1.6, snap: 0.08, after: 5.05 },
      { part: "wingFold", by: 60, shape: "hold", lasts: 1.6, snap: 0.08, after: 5.05 },
      { part: "stretch", by: -0.14, shape: "hold", lasts: 1.6, snap: 0.08, after: 5.05 },
      { part: "spin", by: -46, shape: "hold", lasts: 2.7, snap: 0.12, after: 5.5 },
      { part: "nod", by: -26, shape: "hold", lasts: 1.6, snap: 0.3, after: 6.6 },
      { part: "pitch", by: -14, shape: "hold", lasts: 1.6, snap: 0.3, after: 6.6 },
      { part: "tail", by: 40, shape: "swing", lasts: 1.6, after: 6.6 },
    ],
  },
  // She leans back, huffs on the TV's dark screen, and draws a heart in it. She looks at it, swaying. Then she remembers us, stock still; and it's wiped off at once, and her nose is in the air.
  heartOnTv: {
    bob: 0.3,
    moves: [
      { part: "pitch", by: -26, shape: "hold", lasts: 1, snap: 0.4, after: 0.3 },
      { part: "up", by: 0.12, shape: "hold", lasts: 1, snap: 0.4, after: 0.3 },
      { part: "pitch", by: 26, shape: "hold", lasts: 0.9, snap: 0.2, after: 1.2 },
      { part: "forward", by: 0.2, shape: "hold", lasts: 2.9, snap: 0.25, after: 1.2 },
      // Round the heart, down one side and the other.
      { part: "up", by: 0.12, shape: "swing", lasts: 1.2, times: 2, after: 2.4 },
      { part: "roll", by: 14, shape: "swing", lasts: 1.2, times: 2, after: 2.4 },
      { part: "wingsApart", by: 50, shape: "hold", lasts: 1.6, snap: 0.2, after: 2.2 },
      { part: "forward", by: -0.12, shape: "hold", lasts: 1.6, snap: 0.3, after: 4 },
      { part: "roll", by: 24, shape: "swing", lasts: 1.6, after: 4 },
      { part: "side", by: 0.06, shape: "swing", lasts: 1.6, after: 4 },
      { part: "spin", by: -70, shape: "hold", lasts: 0.9, snap: 0.12, after: 5.6 },
      { part: "wingLift", by: -45, shape: "hold", lasts: 0.9, snap: 0.1, after: 5.6 },
      { part: "stretch", by: -0.14, shape: "hold", lasts: 0.9, snap: 0.1, after: 5.6 },
      { part: "forward", by: 0.24, shape: "hold", lasts: 1.2, snap: 0.15, after: 6.4 },
      { part: "pitch", by: 20, shape: "hold", lasts: 1.2, snap: 0.15, after: 6.4 },
      { part: "up", by: 0.14, shape: "swing", lasts: 0.9, times: 4, after: 6.5 },
      { part: "roll", by: 20, shape: "swing", lasts: 0.9, times: 4, after: 6.5 },
      { part: "spin", by: -76, shape: "hold", lasts: 1.5, snap: 0.25, after: 7.5 },
      { part: "nod", by: -26, shape: "hold", lasts: 1.4, snap: 0.25, after: 7.6 },
      { part: "pitch", by: -14, shape: "hold", lasts: 1.4, snap: 0.25, after: 7.6 },
      { part: "wingLift", by: 25, shape: "hold", lasts: 1.4, snap: 0.25, after: 7.6 },
    ],
  },
  // --- A second helping for what she does at home (`KIMI_MORE_GAGS`) ---
  // Her stamp on the note is her own foot. Up she goes, hangs there, and comes down on it with all her weight. She grinds it in, hops back, and looks at it with her head on one side: official.
  stampsNote: {
    wingSpeed: 1.3,
    bob: 0.2,
    moves: [
      { part: "up", by: 0.42, shape: "hold", lasts: 1.2, snap: 0.45 },
      { part: "wingLift", by: 50, shape: "hold", lasts: 1.1, snap: 0.3, after: 0.1 },
      { part: "up", by: -0.1, shape: "hold", lasts: 1.2, snap: 0.1, after: 1.15 },
      { part: "forward", by: 0.14, shape: "hold", lasts: 1.9, snap: 0.5, after: 0.5 },
      { part: "wingLift", by: -45, shape: "hold", lasts: 1.2, snap: 0.1, after: 1.15 },
      { part: "spin", by: 34, shape: "swing", lasts: 0.8, times: 2, after: 1.45 },
      { part: "up", by: 0.14, shape: "hold", lasts: 1.6, snap: 0.2, after: 2.3 },
      { part: "forward", by: -0.14, shape: "hold", lasts: 1.6, snap: 0.25, after: 2.3 },
      { part: "pitch", by: 14, shape: "hold", lasts: 1.4, snap: 0.25, after: 2.4 },
      { part: "roll", by: 22, shape: "hold", lasts: 1.2, snap: 0.25, after: 2.6 },
    ],
  },
  // She moves her pieces over the plan like a general, the coral one above all. It falls over. She stares at it, and stands it up again. She turns her back, satisfied, and down it goes.
  pushesPiece: {
    bob: 0.2,
    moves: [
      // Back a little, so she's behind her pieces and not over them.
      { part: "forward", by: -0.16, shape: "hold", lasts: 4, snap: 0.25 },
      { part: "up", by: 0.1, shape: "hold", lasts: 0.7, snap: 0.2 },
      { part: "pitch", by: 30, shape: "hold", lasts: 0.9, snap: 0.2, after: 0.5 },
      { part: "side", by: 0.1, shape: "swing", lasts: 0.9, after: 0.5 },
      { part: "up", by: 0.12, shape: "hold", lasts: 1, snap: 0.12, after: 1.5 },
      { part: "pitch", by: -14, shape: "hold", lasts: 1, snap: 0.12, after: 1.5 },
      { part: "roll", by: 20, shape: "hold", lasts: 0.8, snap: 0.2, after: 1.7 },
      { part: "pitch", by: 34, shape: "loop", lasts: 0.5, after: 2.4 },
      { part: "spin", by: 170, shape: "hold", lasts: 1.2, snap: 0.25, after: 2.8 },
      { part: "nod", by: -18, shape: "hold", lasts: 0.7, snap: 0.15, after: 2.95 },
      { part: "wingLift", by: 35, shape: "hold", lasts: 0.7, snap: 0.15, after: 2.95 },
      { part: "stretch", by: -0.14, shape: "hold", lasts: 0.5, snap: 0.08, after: 3.3 },
    ],
  },
  // A look at each sheet, and it's crushed. No. No. Two balls of paper go over her shoulder, and she doesn't look where. The third goes straight up, and comes down on her head.
  binsIdeas: {
    bob: 0.2,
    moves: [
      ...[0.2, 1.1].flatMap((after): KimiMove[] => [
        { part: "pitch", by: 32, shape: "loop", lasts: 0.5, after },
        { part: "pitch", by: -24, shape: "loop", lasts: 0.45, after: after + 0.4 },
        { part: "up", by: 0.1, shape: "loop", lasts: 0.45, after: after + 0.4 },
        { part: "wingsApart", by: 60, shape: "loop", lasts: 0.45, after: after + 0.4 },
      ]),
      { part: "pitch", by: 32, shape: "loop", lasts: 0.5, after: 2 },
      { part: "wingLift", by: 60, shape: "loop", lasts: 0.4, after: 2.35 },
      { part: "up", by: -0.16, shape: "loop", lasts: 0.35, after: 3 },
      { part: "stretch", by: -0.2, shape: "loop", lasts: 0.35, after: 3 },
      { part: "nod", by: -24, shape: "hold", lasts: 0.8, snap: 0.15, after: 3.2 },
      { part: "wingLift", by: -40, shape: "hold", lasts: 0.9, snap: 0.1, after: 3.05 },
    ],
  },
  // Round and round she goes with the cable, until it has her wings. She can't. She wriggles. One great spin the other way, and it flies off her; the room takes a moment longer to stop.
  tangles: {
    wingSpeed: 1.4,
    bob: 0.2,
    moves: [
      { part: "spin", by: -1080, shape: "turn", lasts: 1.2, after: 0.1 },
      { part: "wingFold", by: 70, shape: "hold", lasts: 1.9, snap: 0.5, after: 0.7 },
      { part: "wingLift", by: -50, shape: "hold", lasts: 1.9, snap: 0.5, after: 0.7 },
      { part: "up", by: -0.08, shape: "hold", lasts: 1.4, snap: 0.2, after: 1.3 },
      { part: "roll", by: 26, shape: "swing", lasts: 0.9, times: 3, after: 1.6 },
      { part: "spin", by: 1080, shape: "turn", lasts: 0.8, after: 2.6 },
      { part: "up", by: 0.12, shape: "loop", lasts: 0.8, after: 2.6 },
      { part: "roll", by: 22, shape: "swing", lasts: 1, times: 1, after: 3.3 },
      { part: "headTilt", by: 24, shape: "swing", lasts: 1, times: 1, after: 3.3 },
    ],
  },
  // A sniff at his shirt. It throws her right back, stiff as a board. She comes back, brave, and goes over it with warm smoke, like an iron.
  sniffsShirt: {
    bob: 0.2,
    moves: [
      { part: "pitch", by: 46, shape: "hold", lasts: 1, snap: 0.25, after: 0.1 },
      { part: "nod", by: 14, shape: "loop", lasts: 0.6, times: 2, after: 0.35 },
      { part: "up", by: 0.5, shape: "hold", lasts: 1.3, snap: 0.14, after: 0.95 },
      { part: "forward", by: -0.3, shape: "hold", lasts: 1.3, snap: 0.14, after: 0.95 },
      { part: "pitch", by: -38, shape: "hold", lasts: 1.2, snap: 0.12, after: 0.97 },
      { part: "wingLift", by: 60, shape: "hold", lasts: 1.2, snap: 0.1, after: 0.97 },
      { part: "pitch", by: 40, shape: "hold", lasts: 1.6, snap: 0.25, after: 2.2 },
      { part: "up", by: 0.1, shape: "hold", lasts: 1.6, snap: 0.25, after: 2.2 },
      { part: "side", by: 0.2, shape: "swing", lasts: 1.3, times: 2, after: 2.4 },
    ],
  },
  // The last touch: a flower on top. A little that way. She backs off. No: a little this way, where it was. Perfect. And then she'd rather have it herself.
  laysFlower: {
    bob: 0.2,
    moves: [
      { part: "pitch", by: 24, shape: "hold", lasts: 0.7, snap: 0.2, after: 0.1 },
      { part: "forward", by: 0.07, shape: "hold", lasts: 0.7, snap: 0.2, after: 0.1 },
      { part: "forward", by: -0.14, shape: "hold", lasts: 0.7, snap: 0.2, after: 0.75 },
      { part: "roll", by: 24, shape: "hold", lasts: 0.6, snap: 0.15, after: 0.85 },
      { part: "pitch", by: 24, shape: "hold", lasts: 0.6, snap: 0.15, after: 1.35 },
      { part: "forward", by: 0.07, shape: "hold", lasts: 0.6, snap: 0.15, after: 1.35 },
      { part: "forward", by: -0.16, shape: "hold", lasts: 0.9, snap: 0.2, after: 1.9 },
      { part: "roll", by: -24, shape: "hold", lasts: 0.8, snap: 0.2, after: 2 },
      { part: "pitch", by: 26, shape: "loop", lasts: 0.5, after: 2.65 },
      { part: "spin", by: -56, shape: "hold", lasts: 1, snap: 0.2, after: 3 },
      { part: "up", by: 0.18, shape: "hold", lasts: 0.95, snap: 0.2, after: 3.05 },
      { part: "wingLift", by: 45, shape: "hold", lasts: 0.9, snap: 0.2, after: 3.05 },
    ],
  },
  // She leans into it, harder and harder, until it's her that goes round, and the cloth that stays where it is. Then she has to wait for the floor to stop.
  scrubsHerself: {
    wingSwing: 0.2,
    bob: 0,
    moves: [
      { part: "pitch", by: 26, shape: "hold", lasts: 0.9, snap: 0.15 },
      { part: "side", by: 0.07, shape: "swing", lasts: 0.8, times: 3, after: 0.1 },
      { part: "spin", by: -360, shape: "turn", lasts: 0.5, after: 0.8 },
      { part: "spin", by: -1440, shape: "turn", lasts: 1.1, after: 1.3 },
      { part: "wingLift", by: 30, shape: "hold", lasts: 1.8, snap: 0.4, after: 0.8 },
      { part: "up", by: 0.05, shape: "hold", lasts: 1.6, snap: 0.2, after: 0.85 },
      { part: "roll", by: 34, shape: "swing", lasts: 1.4, times: 2, after: 2.4 },
      { part: "side", by: 0.08, shape: "swing", lasts: 1.4, times: 2, after: 2.4 },
      { part: "wingLift", by: -40, shape: "hold", lasts: 1.5, snap: 0.2, after: 2.4 },
    ],
  },
  // Down to it, ever so slowly, and it clicks. Up she shoots, and there she stays, without a wingbeat, for far too long. Nobody. She breathes out.
  clicksButton: {
    wingSpeed: 0.6,
    bob: 0.1,
    moves: [
      { part: "up", by: -0.06, shape: "hold", lasts: 0.9, snap: 0.6 },
      { part: "pitch", by: 34, shape: "hold", lasts: 0.95, snap: 0.6 },
      { part: "up", by: 0.34, shape: "hold", lasts: 2.5, snap: 0.1, after: 0.88 },
      { part: "pitch", by: -14, shape: "hold", lasts: 2.2, snap: 0.08, after: 0.9 },
      { part: "stretch", by: -0.2, shape: "hold", lasts: 2.2, snap: 0.08, after: 0.9 },
      { part: "wingLift", by: 60, shape: "hold", lasts: 2.2, snap: 0.08, after: 0.9 },
      { part: "headTurn", by: 60, shape: "hold", lasts: 0.6, snap: 0.12, after: 1.8 },
      { part: "headTurn", by: -60, shape: "hold", lasts: 0.6, snap: 0.12, after: 2.35 },
      { part: "wingLift", by: -40, shape: "hold", lasts: 0.8, snap: 0.2, after: 3.1 },
      { part: "nod", by: 22, shape: "hold", lasts: 0.7, snap: 0.2, after: 3.2 },
    ],
  },
  // She has it for a moment, and it's just the size of a surfboard. One wave, a second one; then she sees herself, stock still, and puts it back.
  surfsPhone: {
    wingSwing: 0.15,
    bob: 0,
    moves: [
      { part: "up", by: 0.34, shape: "hold", lasts: 3.2, snap: 0.4, after: 0.25 },
      { part: "forward", by: 0.2, shape: "hold", lasts: 3.1, snap: 0.4, after: 0.3 },
      { part: "wingLift", by: 25, shape: "hold", lasts: 2, snap: 0.2, after: 0.5 },
      { part: "side", by: 0.32, shape: "swing", lasts: 1.7, after: 0.7 },
      { part: "up", by: 0.12, shape: "swing", lasts: 1.7, times: 2, after: 0.7 },
      { part: "roll", by: 30, shape: "swing", lasts: 1.7, times: 2, after: 0.7 },
      { part: "wingLift", by: -60, shape: "hold", lasts: 0.9, snap: 0.08, after: 2.45 },
      { part: "stretch", by: -0.14, shape: "hold", lasts: 0.8, snap: 0.08, after: 2.45 },
      { part: "headTurn", by: -60, shape: "hold", lasts: 0.8, snap: 0.12, after: 2.5 },
    ],
  },
  // Does he make more sense the other way up? Over she goes, and hangs there like a bat, looking at him. No. Back she comes.
  hangsUpsideDown: {
    bob: 0.4,
    moves: [
      { part: "headTilt", by: 24, shape: "hold", lasts: 0.8, snap: 0.2 },
      { part: "roll", by: -180, shape: "hold", lasts: 2.7, snap: 0.45, after: 0.6 },
      { part: "up", by: 0.42, shape: "hold", lasts: 2.7, snap: 0.45, after: 0.6 },
      { part: "headTurn", by: 60, shape: "hold", lasts: 1.6, snap: 0.2, after: 1.1 },
      { part: "wingLift", by: -50, shape: "hold", lasts: 1.9, snap: 0.2, after: 1 },
      { part: "side", by: 0.05, shape: "swing", lasts: 1.6, after: 1.1 },
      { part: "headTurn", by: -24, shape: "swing", lasts: 0.7, times: 2, after: 3.3 },
    ],
  },
  // She draws the whole plan in the air, with her wing: along, round in a loop, and there's the star. She shows it to him. It stays up for as long as that, and drops.
  drawsPlan: {
    wingSwing: 0.15,
    bob: 0.2,
    moves: [
      { part: "wingsApart", by: 50, shape: "hold", lasts: 2, snap: 0.2 },
      // Along with it, round with the loop, and back to him.
      { part: "side", by: 0.5, shape: "loop", lasts: 1.7, after: 0.2 },
      { part: "up", by: 0.22, shape: "loop", lasts: 0.7, after: 0.6 },
      { part: "headTurn", by: -70, shape: "hold", lasts: 1.6, snap: 0.2, after: 2 },
      { part: "wingLift", by: 45, shape: "hold", lasts: 1.1, snap: 0.2, after: 2 },
      { part: "up", by: 0.12, shape: "hold", lasts: 1.1, snap: 0.2, after: 2 },
      { part: "up", by: -0.12, shape: "hold", lasts: 0.8, snap: 0.15, after: 3.1 },
      { part: "nod", by: 24, shape: "hold", lasts: 0.8, snap: 0.15, after: 3.1 },
      { part: "wingLift", by: -40, shape: "hold", lasts: 0.8, snap: 0.15, after: 3.1 },
    ],
  },
  // She claps so hard that each clap pushes her away, and further. She stops. Where's he gone? Back she dashes, and claps on, a little less.
  clapsAway: {
    wingSwing: 0,
    bob: 0,
    moves: [
      ...CLAPS.map((at): KimiMove => ({ part: "wingFold", by: -80, shape: "loop", lasts: 0.32, after: at - 0.16 })),
      ...CLAPS.map((at): KimiMove => ({ part: "up", by: 0.05, shape: "loop", lasts: 0.3, after: at })),
      // Five pushes, each a hop away from him.
      ...CLAPS.slice(0, 5).map((at, clap): KimiMove => ({ part: "side", by: 0.14, shape: "hold", lasts: 3.15 - at, snap: 0.14, back: 0.6 - clap * 0.05, after: at })),
      { part: "roll", by: -14, shape: "hold", lasts: 1.9, snap: 0.3, after: 0.2 },
      { part: "headTurn", by: -65, shape: "hold", lasts: 0.8, snap: 0.15, after: 2.05 },
      { part: "roll", by: 24, shape: "hold", lasts: 0.8, snap: 0.2, after: 2.35 },
    ],
  },
  // She's so hurt that she swells up with it, rounder and rounder. And it all gets out at once: this way, that way, round and down, and flat on her back on the floor. Her head comes up for a look. Well?
  deflates: {
    wingSwing: 0.2,
    bob: 0,
    moves: [
      { part: "up", by: 0.12, shape: "hold", lasts: 1.1, snap: 0.5 },
      { part: "stretch", by: -0.36, shape: "hold", lasts: 1.1, snap: 0.5 },
      { part: "wingLift", by: 50, shape: "hold", lasts: 1.1, snap: 0.5 },
      { part: "reach", by: 1, shape: "hold", lasts: 3.2, snap: 1.15, after: 1 },
      // All of it on the side away from him.
      { part: "side", by: 0.34, shape: "hold", lasts: 3.1, snap: 0.42, after: 1 },
      { part: "side", by: 0.3, shape: "swing", lasts: 1.2, times: 2, after: 1.05 },
      { part: "roll", by: 45, shape: "swing", lasts: 1.2, times: 2, after: 1.05 },
      { part: "spin", by: -720, shape: "turn", lasts: 1.2, after: 1 },
      // Flat on her back, belly up.
      { part: "pitch", by: -86, shape: "hold", lasts: 1.3, snap: 0.18, after: 2.1 },
      { part: "up", by: 0.1, shape: "hold", lasts: 1.3, snap: 0.18, after: 2.1 },
      { part: "wingLift", by: -30, shape: "hold", lasts: 1.3, snap: 0.2, after: 2.1 },
      { part: "nod", by: 34, shape: "hold", lasts: 0.8, snap: 0.15, after: 2.6 },
    ],
  },
  // This one. She taps it. And this one: this one really hurt. She can't even look.
  tapsCross: {
    pose: { up: 0.13, side: 0.17, forward: -0.12, pitch: 8, nod: 10, wingLift: 10 },
    wingSwing: 0.2,
    bob: 0,
    moves: [
      { part: "wingsApart", by: 50, shape: "hold", lasts: 2.2, snap: 0.2, after: 0.2 },
      { part: "up", by: -0.1, shape: "loop", lasts: 0.4, after: 0.5 },
      { part: "pitch", by: 20, shape: "loop", lasts: 0.4, after: 0.5 },
      { part: "up", by: -0.16, shape: "loop", lasts: 0.4, after: 1.4 },
      { part: "pitch", by: 30, shape: "loop", lasts: 0.4, after: 1.4 },
      { part: "pitch", by: -32, shape: "hold", lasts: 1.6, snap: 0.15, after: 1.9 },
      { part: "nod", by: -20, shape: "hold", lasts: 1.6, snap: 0.15, after: 1.9 },
      { part: "headTurn", by: 60, shape: "hold", lasts: 1.6, snap: 0.2, after: 1.9 },
      { part: "wingLift", by: -50, shape: "hold", lasts: 1.6, snap: 0.2, after: 1.9 },
      { part: "roll", by: 8, shape: "swing", lasts: 0.8, times: 4, after: 2.2 },
    ],
  },
  // --- While she works on him (`KIMI_PERSUADING_GAGS`) ---
  // For most of these she's turned to the audience: then her left is their right, away from him, and he's on her right.
  // Wait 1. She sags, and sinks a bit, and a bit more, until her feet touch something. She looks down at it, startled. Up like a cork, and she has been up here all along.
  sinksBored: {
    wingSpeed: 0.6,
    wingSwing: 0.5,
    sway: 0.3,
    bob: 0,
    moves: [
      // A bit further from him: his arm may come round there (he waves it when he films).
      { part: "side", by: 0.2, shape: "hold", lasts: 7.4, snap: 0.5, back: 0.8 },
      { part: "nod", by: 24, shape: "hold", lasts: 5.6, snap: 0.8, back: 0.2 },
      { part: "wingLift", by: -32, shape: "hold", lasts: 5.6, snap: 0.8, back: 0.15 },
      { part: "roll", by: -12, shape: "hold", lasts: 5.2, snap: 1, back: 0.2 },
      { part: "reach", by: 0.3, shape: "hold", lasts: 5.7, snap: 0.9, back: 0.3, after: 0.4 },
      { part: "reach", by: 0.3, shape: "hold", lasts: 4.4, snap: 0.9, back: 0.3, after: 1.7 },
      { part: "reach", by: 0.4, shape: "hold", lasts: 3.1, snap: 0.9, back: 0.3, after: 3 },
      { part: "stretch", by: -0.22, shape: "loop", lasts: 0.35, after: 3.85 },
      { part: "nod", by: 30, shape: "hold", lasts: 1.1, snap: 0.12, after: 4.4 },
      { part: "stretch", by: 0.25, shape: "loop", lasts: 0.5, after: 5.75 },
      { part: "up", by: 0.3, shape: "loop", lasts: 0.7, after: 5.8 },
      { part: "pitch", by: -14, shape: "hold", lasts: 1.6, snap: 0.2, back: 0.4, after: 6 },
      { part: "wingLift", by: 30, shape: "hold", lasts: 1.6, snap: 0.2, back: 0.4, after: 6 },
      { part: "nod", by: -18, shape: "hold", lasts: 1.6, snap: 0.2, back: 0.4, after: 6 },
      { part: "headTurn", by: -60, shape: "hold", lasts: 0.9, snap: 0.12, after: 6.6 },
    ],
  },
  // Wait 2, while he games. A tiny controller, and she plays it with all of her: over one way, over the other, a jump. Then a look at him, and it's gone.
  copiesGaming: {
    wingSwing: 0.4,
    bob: 0.3,
    moves: [
      { part: "nod", by: 12, shape: "hold", lasts: 4.6, snap: 0.3 },
      // She has him on her right: that way she leans less, and from further off.
      { part: "side", by: 0.12, shape: "hold", lasts: 4.6, snap: 0.4 },
      { part: "roll", by: 34, shape: "hold", lasts: 1.1, snap: 0.3, after: 0.6 },
      { part: "roll", by: -55, shape: "hold", lasts: 1.3, snap: 0.3, after: 1.6 },
      { part: "side", by: 0.14, shape: "hold", lasts: 1.3, snap: 0.3, after: 1.6 },
      { part: "stretch", by: -0.15, shape: "loop", lasts: 0.4, after: 2.8 },
      { part: "up", by: 0.32, shape: "loop", lasts: 1.3, times: 2, after: 3.1 },
      { part: "wingLift", by: 30, shape: "hold", lasts: 1.3, snap: 0.2, after: 3.1 },
      { part: "pitch", by: -14, shape: "hold", lasts: 1.6, snap: 0.15, after: 4.6 },
      { part: "nod", by: -26, shape: "hold", lasts: 1.6, snap: 0.15, after: 4.6 },
      { part: "headTurn", by: 65, shape: "hold", lasts: 1.5, snap: 0.25, after: 4.6 },
    ],
  },
  // Wait 2, while he's on his phone. Slouched right back with her belly out and her head down to a tiny phone, scrolling; a laugh that shakes all of her; and bolt upright again.
  copiesPhone: {
    wingSwing: 0.15,
    sway: 0.2,
    bob: 0.3,
    moves: [
      { part: "pitch", by: -40, shape: "hold", lasts: 5, snap: 0.6, back: 0.15 },
      { part: "nod", by: 34, shape: "hold", lasts: 5, snap: 0.6, back: 0.15 },
      { part: "wingLift", by: -40, shape: "hold", lasts: 5, snap: 0.6, back: 0.15 },
      { part: "up", by: -0.1, shape: "hold", lasts: 5, snap: 0.6, back: 0.15 },
      { part: "nod", by: 12, shape: "loop", lasts: 1.8, times: 3, after: 0.9 },
      { part: "up", by: 0.07, shape: "loop", lasts: 1.2, times: 5, after: 3 },
      { part: "roll", by: 16, shape: "swing", lasts: 1.2, times: 3, after: 3 },
      { part: "up", by: 0.16, shape: "loop", lasts: 0.5, after: 4.9 },
      { part: "nod", by: -16, shape: "hold", lasts: 1.4, snap: 0.15, after: 4.9 },
      { part: "headTurn", by: 60, shape: "hold", lasts: 1.3, snap: 0.2, after: 5 },
    ],
  },
  // Wait 2, while he lies down. Flat on her back in the air, all of her rising and falling with each enormous breath, and a kick. She lifts her head: he hasn't noticed. She gets up.
  copiesNap: {
    wingSwing: 0.1,
    wingSpeed: 0.6,
    sway: 0.1,
    bob: 0,
    moves: [
      { part: "up", by: 0.2, shape: "hold", lasts: 6, snap: 0.5, back: 0.4 },
      { part: "pitch", by: -88, shape: "hold", lasts: 6, snap: 0.45, back: 0.35 },
      { part: "wingLift", by: -35, shape: "hold", lasts: 6, snap: 0.5 },
      { part: "up", by: 0.13, shape: "loop", lasts: 3.6, times: 2, after: 0.8 },
      { part: "stretch", by: -0.2, shape: "loop", lasts: 3.6, times: 2, after: 0.8 },
      { part: "tail", by: 50, shape: "swing", lasts: 0.6, times: 3, after: 3.5 },
      { part: "nod", by: 45, shape: "hold", lasts: 1.2, snap: 0.2, after: 4.5 },
      { part: "headTurn", by: -40, shape: "hold", lasts: 1, snap: 0.2, after: 4.6 },
    ],
  },
  // Wait 3. She fills up with air, and out comes a ring of smoke. It grows. A run-up, wings flat, and straight through the middle. Wings up, round to him: did you see that? He didn't. Her wings come down.
  smokeRing: {
    wingSwing: 0.6,
    bob: 0.2,
    moves: [
      { part: "side", by: 0.08, shape: "hold", lasts: 7.3, snap: 0.5, back: 0.8 },
      { part: "pitch", by: -24, shape: "hold", lasts: 0.8, snap: 0.5, back: 0.12 },
      { part: "stretch", by: -0.16, shape: "hold", lasts: 0.8, snap: 0.5, back: 0.12 },
      { part: "pitch", by: 24, shape: "loop", lasts: 0.5, after: 0.75 },
      { part: "forward", by: 0.08, shape: "loop", lasts: 0.5, after: 0.75 },
      // The run-up, and through.
      { part: "forward", by: -0.14, shape: "hold", lasts: 0.95, snap: 0.5, back: 0.15, after: 1.5 },
      { part: "pitch", by: -12, shape: "hold", lasts: 0.95, snap: 0.5, back: 0.15, after: 1.5 },
      { part: "forward", by: 0.78, shape: "hold", lasts: 5, snap: 0.45, back: 1.2, after: 2.3 },
      { part: "pitch", by: 55, shape: "hold", lasts: 0.6, snap: 0.15, after: 2.3 },
      { part: "stretch", by: 0.35, shape: "loop", lasts: 0.6, after: 2.3 },
      { part: "wingFold", by: 70, shape: "hold", lasts: 0.65, snap: 0.15, after: 2.25 },
      // Round to him, as proud as can be; and then not.
      { part: "spin", by: -110, shape: "hold", lasts: 4.4, snap: 0.3, back: 0.7, after: 2.85 },
      { part: "up", by: 0.2, shape: "loop", lasts: 0.5, after: 2.9 },
      { part: "wingLift", by: 30, shape: "hold", lasts: 1.9, snap: 0.2, back: 0.6, after: 2.9 },
      { part: "nod", by: -16, shape: "hold", lasts: 1.9, snap: 0.2, back: 0.6, after: 2.9 },
      { part: "wingLift", by: -40, shape: "hold", lasts: 1.9, snap: 0.5, after: 4.8 },
      { part: "nod", by: 28, shape: "hold", lasts: 1.9, snap: 0.5, after: 4.8 },
      { part: "up", by: -0.16, shape: "hold", lasts: 1.9, snap: 0.6, after: 4.8 },
    ],
  },
  // Talk 1. She clears her throat, twice, very proper. A deep breath, and out comes a flame. It blows her backwards. She stops dead, wings up. A look at him: did he see? Then she looks at the ceiling, as if it had been somebody else.
  flameCough: {
    wingSwing: 0.2,
    bob: 0.3,
    moves: [
      { part: "pitch", by: 22, shape: "loop", lasts: 0.8, times: 2, after: 0.1 },
      { part: "up", by: 0.07, shape: "loop", lasts: 0.8, times: 2, after: 0.1 },
      // A bit forward first, so there's room to be blown back in.
      { part: "forward", by: 0.24, shape: "hold", lasts: 2.3, snap: 0.7, back: 0.22, after: 0 },
      { part: "pitch", by: -28, shape: "hold", lasts: 0.95, snap: 0.6, back: 0.1, after: 1 },
      { part: "up", by: 0.14, shape: "hold", lasts: 0.95, snap: 0.6, back: 0.1, after: 1 },
      { part: "wingLift", by: 35, shape: "hold", lasts: 0.95, snap: 0.6, back: 0.1, after: 1 },
      { part: "pitch", by: 20, shape: "hold", lasts: 0.45, snap: 0.08, back: 0.15, after: 1.9 },
      { part: "pitch", by: -16, shape: "hold", lasts: 3, snap: 0.2, back: 0.6, after: 2.3 },
      { part: "up", by: 0.1, shape: "loop", lasts: 0.4, after: 2.1 },
      // Round to us, stiff as a post with her wings straight up.
      { part: "spin", by: -45, shape: "hold", lasts: 4.4, snap: 0.2, back: 0.6, after: 2.4 },
      { part: "wingLift", by: 28, shape: "hold", lasts: 2, snap: 0.12, back: 0.5, after: 2.4 },
      { part: "stretch", by: 0.22, shape: "hold", lasts: 2, snap: 0.12, back: 0.5, after: 2.4 },
      { part: "headTurn", by: -65, shape: "hold", lasts: 1.1, snap: 0.12, after: 3.3 },
      // Nothing happened. She looks up and away, rocking a bit, and one last puff comes out.
      { part: "wingLift", by: -35, shape: "hold", lasts: 2.3, snap: 0.4, after: 4.4 },
      { part: "headTurn", by: 45, shape: "hold", lasts: 2.3, snap: 0.3, after: 4.4 },
      { part: "nod", by: -24, shape: "hold", lasts: 2.3, snap: 0.3, after: 4.4 },
      { part: "roll", by: 9, shape: "swing", lasts: 2, times: 2, after: 4.6 },
    ],
  },
  // Talk 2. She's well into it when he turns his head away. She stops. Right: round in front of him to his other side, and on she goes. He turns back. She hangs there, and flies all the way back. He turns away.
  otherSide: {
    wingSwing: 0.4,
    bob: 0.4,
    moves: [
      { part: "wingsApart", by: 45, shape: "swing", lasts: 1, after: 0 },
      { part: "nod", by: 14, shape: "loop", lasts: 1, times: 2 },
      { part: "headTurn", by: -50, shape: "hold", lasts: 1.6, snap: 0.2 },
      { part: "headTilt", by: 24, shape: "hold", lasts: 0.7, snap: 0.12, after: 1 },
      // Round to the other side of him, and later back. Further out on the way than at either end: round him, not through him.
      { part: "side", by: -1.3, shape: "hold", lasts: 4.7, snap: 0.9, after: 1.7 },
      { part: "forward", by: 0.35, shape: "hold", lasts: 4.7, snap: 0.9, after: 1.7 },
      { part: "forward", by: 0.36, shape: "loop", lasts: 0.95, after: 1.7 },
      { part: "forward", by: 0.36, shape: "loop", lasts: 0.95, after: 5.45 },
      { part: "roll", by: 24, shape: "loop", lasts: 0.8, after: 1.7 },
      { part: "roll", by: -24, shape: "loop", lasts: 0.8, after: 5.5 },
      { part: "headTurn", by: 60, shape: "hold", lasts: 3, snap: 0.3, after: 2.4 },
      { part: "wingsApart", by: 45, shape: "swing", lasts: 1.2, after: 2.7 },
      { part: "nod", by: 14, shape: "loop", lasts: 1.2, times: 2, after: 2.7 },
      { part: "up", by: 0.08, shape: "loop", lasts: 1.2, times: 2, after: 2.7 },
      { part: "headTilt", by: -26, shape: "hold", lasts: 1.2, snap: 0.15, after: 4.2 },
      { part: "wingLift", by: -35, shape: "hold", lasts: 1.2, snap: 0.3, after: 4.2 },
      // Back where she began, and he's looking the other way again.
      { part: "up", by: -0.18, shape: "hold", lasts: 1.7, snap: 0.5, after: 6.7 },
      { part: "nod", by: 28, shape: "hold", lasts: 1.7, snap: 0.5, after: 6.7 },
      { part: "wingLift", by: -40, shape: "hold", lasts: 1.7, snap: 0.5, after: 6.7 },
    ],
  },
  // Talk 3. She has asked him something, and waits with her head on one side. No answer. A little further over. And further. And further, until she goes right over, and round. She looks at him as if that had been the plan.
  tipsOver: {
    wingSwing: 0.25,
    sway: 0.3,
    bob: 0.2,
    moves: [
      { part: "side", by: 0.08, shape: "hold", lasts: 7.3, snap: 0.5, back: 0.8 },
      { part: "headTurn", by: -55, shape: "hold", lasts: 5, snap: 0.3 },
      { part: "headTilt", by: 24, shape: "hold", lasts: 5, snap: 0.3 },
      // The tips: each stays, until she goes over.
      { part: "roll", by: -18, shape: "hold", lasts: 4.9, snap: 0.2, back: 0.7, after: 0.7 },
      { part: "roll", by: -20, shape: "hold", lasts: 4, snap: 0.2, back: 0.7, after: 1.6 },
      { part: "roll", by: -20, shape: "hold", lasts: 3.1, snap: 0.2, back: 0.7, after: 2.5 },
      { part: "roll", by: -22, shape: "hold", lasts: 2.2, snap: 0.2, back: 0.7, after: 3.4 },
      { part: "roll", by: -360, shape: "turn", lasts: 0.7, after: 4.9 },
      { part: "up", by: -0.3, shape: "loop", lasts: 0.9, after: 4.95 },
      { part: "wingLift", by: 55, shape: "swing", lasts: 0.8, times: 3, after: 4.9 },
      { part: "roll", by: 12, shape: "swing", lasts: 0.6, times: 2, after: 5.6 },
      { part: "pitch", by: -14, shape: "hold", lasts: 1.2, snap: 0.2, after: 6 },
      { part: "nod", by: -18, shape: "hold", lasts: 1.2, snap: 0.2, after: 6 },
    ],
  },
  // Praise 1. Two puffs of smoke, one for each wing, and a routine: left, right, left, right, a jump with a spin in it, and the last pose, held for as long as it takes.
  pomPoms: {
    wingSwing: 0,
    bob: 0,
    moves: [
      { part: "pitch", by: 16, shape: "loop", lasts: 0.6 },
      { part: "wingLift", by: 15, shape: "hold", lasts: 6.6, snap: 0.3 },
      { part: "wingsApart", by: 55, shape: "swing", lasts: 2, times: 2, after: 0.8 },
      { part: "roll", by: -18, shape: "swing", lasts: 2, times: 2, after: 0.8 },
      { part: "side", by: 0.14, shape: "swing", lasts: 2, times: 2, after: 0.8 },
      { part: "up", by: 0.12, shape: "loop", lasts: 2, times: 4, after: 0.8 },
      { part: "up", by: -0.12, shape: "loop", lasts: 0.4, after: 2.8 },
      { part: "stretch", by: -0.2, shape: "loop", lasts: 0.4, after: 2.8 },
      { part: "up", by: 0.5, shape: "loop", lasts: 0.9, after: 3.1 },
      { part: "spin", by: 360, shape: "turn", lasts: 0.8, after: 3.15 },
      { part: "wingLift", by: 45, shape: "hold", lasts: 1, snap: 0.15, after: 3.15 },
      // The last pose: one wing up, the other out.
      { part: "roll", by: -20, shape: "hold", lasts: 2.2, snap: 0.12, back: 0.4, after: 4 },
      { part: "wingsApart", by: 50, shape: "hold", lasts: 2.2, snap: 0.12, back: 0.4, after: 4 },
      { part: "pitch", by: -14, shape: "hold", lasts: 2.2, snap: 0.12, back: 0.4, after: 4 },
      { part: "headTurn", by: -50, shape: "hold", lasts: 1, snap: 0.12, after: 4.9 },
    ],
  },
  // Praise 2. A double loop, just for him! She comes out of it with the room going round, rolling about like a boat. There: wings up, ta-da! To the wall. She looks for him, one side, the other. Oh. Round she goes.
  dizzyLoop: {
    wingSwing: 0.4,
    bob: 0,
    moves: [
      { part: "up", by: -0.1, shape: "hold", lasts: 0.5, snap: 0.3, back: 0.1 },
      { part: "stretch", by: -0.2, shape: "hold", lasts: 0.5, snap: 0.3, back: 0.1 },
      { part: "up", by: 0.5, shape: "loop", lasts: 1.5, after: 0.45 },
      { part: "pitch", by: -720, shape: "turn", lasts: 1.4, after: 0.5 },
      // Dizzy: all of her rolls, and bit by bit she comes round the wrong way.
      { part: "roll", by: 30, shape: "swing", lasts: 2.1, times: 2, after: 1.9 },
      { part: "headTilt", by: 34, shape: "swing", lasts: 2.1, times: 3, after: 1.9 },
      { part: "side", by: 0.1, shape: "swing", lasts: 2.1, times: 2, after: 1.9 },
      { part: "wingLift", by: -35, shape: "hold", lasts: 2, snap: 0.3, back: 0.2, after: 1.9 },
      { part: "spin", by: 165, shape: "hold", lasts: 4.1, snap: 1.8, back: 0.35, after: 2.1 },
      // Ta-da.
      { part: "up", by: 0.14, shape: "hold", lasts: 1.9, snap: 0.15, back: 0.2, after: 4.1 },
      { part: "pitch", by: -14, shape: "hold", lasts: 1.9, snap: 0.15, back: 0.2, after: 4.1 },
      { part: "wingLift", by: 30, shape: "hold", lasts: 1.9, snap: 0.15, back: 0.2, after: 4.1 },
      { part: "headTurn", by: 65, shape: "swing", lasts: 0.9, after: 5.1 },
      // Oh.
      { part: "up", by: 0.16, shape: "loop", lasts: 0.4, after: 6 },
      { part: "headTurn", by: -50, shape: "hold", lasts: 0.9, snap: 0.15, after: 6.4 },
      { part: "wingLift", by: 28, shape: "hold", lasts: 0.9, snap: 0.15, after: 6.4 },
    ],
  },
  // Praise 3. A firework, just for him. She crouches, shaking like a fuse; up she shoots, spinning; and at the top: one very small spark. She shows it off with both wings as if it filled the sky.
  oneSpark: {
    wingSwing: 0.3,
    bob: 0,
    moves: [
      { part: "up", by: -0.16, shape: "hold", lasts: 1.5, snap: 0.4, back: 0.1 },
      { part: "stretch", by: -0.22, shape: "hold", lasts: 1.5, snap: 0.4, back: 0.1 },
      { part: "side", by: 0.02, shape: "swing", lasts: 1, times: 9, after: 0.45 },
      { part: "up", by: 0.42, shape: "hold", lasts: 4.6, snap: 0.45, back: 1.3, after: 1.45 },
      { part: "spin", by: 720, shape: "turn", lasts: 0.7, after: 1.4 },
      { part: "stretch", by: 0.35, shape: "loop", lasts: 0.6, after: 1.4 },
      { part: "wingFold", by: 70, shape: "hold", lasts: 0.65, snap: 0.1, after: 1.4 },
      // Nothing, for a moment. Then the spark, and her wings out to it.
      { part: "nod", by: -26, shape: "hold", lasts: 2.6, snap: 0.2, after: 2.2 },
      { part: "headTurn", by: 50, shape: "hold", lasts: 1.9, snap: 0.2, after: 2.2 },
      { part: "pitch", by: -12, shape: "hold", lasts: 3, snap: 0.3, after: 2.9 },
      { part: "wingLift", by: 28, shape: "hold", lasts: 3, snap: 0.3, after: 2.9 },
      { part: "headTurn", by: -55, shape: "hold", lasts: 1.2, snap: 0.2, after: 4.3 },
    ],
  },
  // Guilt 1. She's turned to him, one wing to her forehead: oh! She sways, and falls flat on her back in the air, away from him, sinking. Quite still. Her head comes up: is he looking? Down again at once. She checks once more.
  faints: {
    wingSwing: 0.1,
    sway: 0.1,
    bob: 0,
    moves: [
      { part: "pitch", by: -14, shape: "hold", lasts: 1.5, snap: 0.3, back: 0.2, after: 0.1 },
      { part: "nod", by: -20, shape: "hold", lasts: 1.4, snap: 0.3, back: 0.2, after: 0.1 },
      { part: "wingsApart", by: 60, shape: "hold", lasts: 1.6, snap: 0.25, after: 0.1 },
      { part: "roll", by: 10, shape: "swing", lasts: 1, times: 1, after: 0.5 },
      { part: "pitch", by: -90, shape: "hold", lasts: 5.5, snap: 0.5, back: 0.4, after: 1.4 },
      { part: "up", by: -0.1, shape: "hold", lasts: 5.5, snap: 1.6, back: 0.4, after: 1.5 },
      { part: "up", by: 0.06, shape: "loop", lasts: 0.35, after: 1.85 },
      { part: "wingLift", by: 35, shape: "hold", lasts: 5.4, snap: 0.3, after: 1.5 },
      { part: "pitch", by: 26, shape: "hold", lasts: 0.95, snap: 0.25, back: 0.1, after: 3.2 },
      { part: "nod", by: 50, shape: "hold", lasts: 0.95, snap: 0.25, back: 0.1, after: 3.2 },
      { part: "pitch", by: 40, shape: "hold", lasts: 1.1, snap: 0.35, back: 0.1, after: 4.9 },
      { part: "nod", by: 50, shape: "hold", lasts: 1.1, snap: 0.35, back: 0.1, after: 4.9 },
    ],
  },
  // Guilt 2. She looks up and puffs, and there's her own little rain cloud. She sits under it, dripping. She moves out from under it. It comes too. She sighs, and stays.
  ownRain: {
    pose: { wingLift: -10 },
    wingSwing: 0.15,
    sway: 0.1,
    bob: 0.2,
    moves: [
      { part: "nod", by: -32, shape: "hold", lasts: 1.2, snap: 0.3 },
      { part: "pitch", by: -10, shape: "hold", lasts: 1.2, snap: 0.3 },
      { part: "nod", by: 30, shape: "hold", lasts: 6, snap: 0.5, after: 1.3 },
      { part: "pitch", by: 12, shape: "hold", lasts: 6, snap: 0.5, after: 1.3 },
      { part: "wingLift", by: -40, shape: "hold", lasts: 6, snap: 0.5, after: 1.3 },
      { part: "up", by: -0.16, shape: "hold", lasts: 6, snap: 0.6, after: 1.3 },
      { part: "side", by: 0.4, shape: "hold", lasts: 4.7, snap: 0.4, back: 0.8, after: 2.9 },
      { part: "headTurn", by: -60, shape: "hold", lasts: 0.9, snap: 0.2, after: 3.5 },
      { part: "up", by: -0.1, shape: "loop", lasts: 1.2, after: 5.2 },
      { part: "stretch", by: -0.1, shape: "loop", lasts: 1.2, after: 5.2 },
    ],
  },
  // Guilt 3. Off she flies, as far as she can get from him, her back turned and her nose in the air. A look over her shoulder: can he see it from there? She moves back a bit. And a bit.
  sulksAway: {
    pose: { pitch: -10, nod: -12 },
    wingSwing: 0.3,
    bob: 0.2,
    moves: [
      { part: "wingLift", by: -35, shape: "hold", lasts: 6.4, snap: 0.4, back: 0.6, after: 0.6 },
      { part: "wingFold", by: 50, shape: "hold", lasts: 6.4, snap: 0.4, back: 0.6, after: 0.6 },
      { part: "pitch", by: 34, shape: "loop", lasts: 0.8 },
      // All the way off. Then back in two hops, still with her back to him.
      { part: "forward", by: 0.22, shape: "hold", lasts: 3.9, snap: 0.7, back: 0.3 },
      { part: "forward", by: 0.22, shape: "hold", lasts: 5.4, snap: 0.7, back: 0.3 },
      { part: "forward", by: 0.22, shape: "hold", lasts: 7.6, snap: 0.7, back: 0.6 },
      { part: "up", by: 0.12, shape: "loop", lasts: 0.35, after: 3.6 },
      { part: "up", by: 0.12, shape: "loop", lasts: 0.35, after: 5.1 },
      // Looks over her shoulder: all of her comes round a bit, as a head alone won't show.
      ...[1.7, 4.2, 5.8].flatMap((after): KimiMove[] => [
        { part: "headTurn", by: 75, shape: "hold", lasts: 0.9, snap: 0.15, after },
        { part: "spin", by: 55, shape: "hold", lasts: 0.9, snap: 0.15, after },
      ]),
      { part: "tail", by: 55, shape: "swing", lasts: 0.8, after: 2.7 },
    ],
  },
  // Failures 1. The list drops to the floor, and goes on unrolling, away across it. She watches it go. She looks at him.
  listRollsOff: {
    pose: FAILURES_POSE,
    wingSpeed: 0.7,
    bob: 0,
    moves: [
      { part: "up", by: 0.06, shape: "loop", lasts: 0.4, after: 0.3 },
      // Down with it, and along with it.
      { part: "nod", by: 26, shape: "hold", lasts: 3.4, snap: 0.4, after: 0.5 },
      { part: "pitch", by: 14, shape: "hold", lasts: 2.6, snap: 0.5, after: 1 },
      { part: "nod", by: -22, shape: "hold", lasts: 1.6, snap: 0.8, after: 1.4 },
      // Round to him.
      { part: "headTurn", by: -75, shape: "hold", lasts: 1.5, snap: 0.2, after: 3.6 },
      { part: "nod", by: -14, shape: "hold", lasts: 1.5, snap: 0.2, after: 3.6 },
      // And all of it in again, hand over hand.
      { part: "up", by: 0.04, shape: "loop", lasts: 1.4, times: 7, after: 5.2 },
      { part: "roll", by: 10, shape: "swing", lasts: 1.4, times: 4, after: 5.2 },
    ],
  },
  // Failures 2. She licks a claw and throws the page away. There's another one. And another.
  nextPage: {
    pose: FAILURES_POSE,
    wingSpeed: 0.7,
    bob: 0.5,
    moves: [
      { part: "nod", by: 14, shape: "hold", lasts: 0.8, snap: 0.2 },
      // A lick, and away with it.
      ...[0.8, 2.7].flatMap((after): KimiMove[] => [
        { part: "wingsApart", by: 60, shape: "hold", lasts: 0.6, snap: 0.2, after },
        { part: "headTurn", by: 40, shape: "hold", lasts: 0.6, snap: 0.15, after },
        { part: "roll", by: -16, shape: "loop", lasts: 0.5, after: after + 0.6 },
        { part: "up", by: 0.08, shape: "loop", lasts: 0.5, after: after + 0.6 },
      ]),
      // There's another. She reads that too.
      { part: "nod", by: 16, shape: "hold", lasts: 0.9, snap: 0.2, after: 1.8 },
      // Faster: one, two, three.
      { part: "roll", by: -14, shape: "loop", lasts: 1.2, times: 3, after: 3.9 },
      { part: "up", by: 0.07, shape: "loop", lasts: 1.2, times: 3, after: 3.9 },
      { part: "headTurn", by: -75, shape: "hold", lasts: 1.2, snap: 0.15, after: 5.2 },
      { part: "nod", by: -16, shape: "hold", lasts: 1.2, snap: 0.15, after: 5.2 },
    ],
  },
  // Failures 3. That's all. The list goes up, and so does she, and off. She stops. One more thing.
  oneMoreThing: {
    pose: FAILURES_POSE,
    wingSpeed: 0.8,
    bob: 0.5,
    moves: [
      // A nod: that's all of them. She breathes out, turns, and off she goes.
      { part: "nod", by: 18, shape: "loop", lasts: 0.6 },
      { part: "up", by: -0.08, shape: "loop", lasts: 0.8, after: 0.9 },
      { part: "spin", by: 90, shape: "hold", lasts: 2.6, snap: 0.4, back: 0.2, after: 1.5 },
      { part: "side", by: 0.5, shape: "hold", lasts: 2.7, snap: 1, back: 0.4, after: 1.6 },
      { part: "nod", by: -16, shape: "hold", lasts: 1.1, snap: 0.3, after: 1.5 },
      // She stops dead. Oh!
      { part: "headTilt", by: 26, shape: "hold", lasts: 0.7, snap: 0.1, after: 2.8 },
      { part: "up", by: 0.2, shape: "loop", lasts: 0.4, after: 3.5 },
      { part: "wingLift", by: 30, shape: "hold", lasts: 0.8, snap: 0.1, after: 3.45 },
      // And on with it.
      { part: "nod", by: 14, shape: "loop", lasts: 1.2, times: 2, after: 5 },
      { part: "headTurn", by: -75, shape: "hold", lasts: 0.8, snap: 0.15, after: 6.1 },
    ],
  },
};

/** The things Mando can hold while he does something (their shapes are in `PROPS`). */
export const PROP_NAMES = [
  "controller",
  "spatula",
  "plate",
  "sponge",
  "box",
  "foodPlate",
  "preppedBox",
  "noodleCup",
  "chopsticks",
  "takeoutBox",
  "fork",
  "mop",
  "mopUpright",
  "phone",
  "phoneChart",
  "phonePost",
  "menu",
  "workPile",
] as const;
export type PropName = (typeof PROP_NAMES)[number];

/**
 * How the card on his phone's screen is sent off: up over the top edge
 * between the two seconds of `away` in his `clip`. Then the bar behind it
 * fills up, between those of `fills`; and for the next time round the card
 * grows back over it, between those of `back`. During any other clip (his
 * cheer at the news) the card is gone and the bar full. `screen` and `card` are half the height
 * of each, in metres: past the screen's edge the card doesn't show.
 */
export interface Sending {
  readonly clip: ClipName;
  readonly away: readonly [from: number, to: number];
  readonly fills: readonly [from: number, to: number];
  /** How much of the bar that is; left out: all of it. Less in a gag, where nothing has been posted yet. */
  readonly fillsTo?: number;
  readonly back: readonly [from: number, to: number];
  readonly screen: number;
  readonly card: number;
}

/** Something he holds, and where: in his right or left claws, or in front of him in both arms. */
export interface PropHold {
  readonly prop: PropName;
  readonly hand: "right" | "left" | "front";
  /** How far from the grip it's held, in metres (x to his left, y up, z forward); left out: right at it. */
  readonly at?: Vec3;
  /** How it's turned, in degrees round x, y and z; left out: upright and facing the way he faces. */
  readonly turn?: Vec3;
  /** It leans and turns with his body (a box against his chest) instead of staying upright. */
  readonly leans?: boolean;
  /** It stays this high above the floor, in metres (measured at the grip), sliding through his claws as his hand goes up and down; left out: it goes with his hand. */
  readonly height?: number;
  /** The colour its glowing part (his phone's screen) shines; left out: it's dark. */
  readonly glow?: string;
  /** The card on its screen (its piece "card") slides up and off, and the bar behind it ("fill") fills up, at these moments of his clip. */
  readonly sends?: Sending;
  /** Which of the two charts is on its screen (its pieces "rising" and "falling"), if it has them. */
  readonly shows?: "rising" | "falling";
}

/** What can change within a look: the clip, what he holds, how he holds his phone, and what the room does. */
export interface LookChange {
  readonly clip?: ClipName;
  readonly holds?: readonly PropHold[];
  /** How he holds his phone, if he has it; left out: it's put away. */
  readonly phone?: PropHold;
  /** What the furniture does while he's at it. */
  readonly room?: readonly ReactionName[];
  /** The particles it lets out. */
  readonly effects?: readonly EffectName[];
  /** What he carries in front of him from his stop on the way (`via`) to where he does it; left out: what he'd have walking anywhere. */
  readonly fromStop?: readonly PropHold[];
}

/** A part of an action, from `from` (0 = its start, 1 = its end) until the next part. */
export interface LookPhase extends LookChange {
  readonly from: number;
}

/** One stop on a round of the home (or of one room), and what he does there (default: what the look says). */
export interface RouteStop {
  readonly spot: SpotName;
  readonly clip?: ClipName;
  readonly holds?: readonly PropHold[];
  /** What the furniture does, and the particles let out, while he's at it there. */
  readonly room?: readonly ReactionName[];
  readonly effects?: readonly EffectName[];
  /** How many of his moving boxes are on the pile by the door, once he's there. */
  readonly boxes?: number;
  /** What he plays and holds on his way there (left out: he walks there empty-handed). */
  readonly walkClip?: ClipName;
  readonly walkHolds?: readonly PropHold[];
  /** The particles what he carries lets out on the way. */
  readonly walkEffects?: readonly EffectName[];
}

/**
 * How one of Mando's actions looks.
 * - `where`: the spot for each room (a room not listed: its idle spot);
 *   "phoneSpot", the room's phone spot; "stay", where he already is; or a
 *   `route` of stops he works through in turn, an equal share of the action
 *   at each, which may take him round other rooms.
 * - `clip`: what he plays there (default: his pose's basic clip). Walking, he
 *   plays walk, unless the stop he's going to says otherwise.
 * - `inRoom`: changes in one room (filming at the desk or with his phone).
 * - `preppedMeal`: changes when he's eating a meal Kimi prepped.
 * - `seatedClip`: what he plays instead if he's seated (talking to Kimi from
 *   the couch).
 * - `phases`: changes for later parts of the action.
 * - `via`: a spot he stops at for a moment on his way there, when he starts
 *   the action (the fridge, to get the food); with `viaFor`, only if that
 *   was lying there for him and he has the time; `viaClip`: what he plays there.
 * - `usesFridge`: the fridge opens for him while he's near it.
 * - `asleep`: once he's there his eyes are closed, whatever his mood.
 * - `undressedAt`: the spot where he has his clothes off, while he's at it there.
 * - `gagsOf`: another action that looks the same, whose gags it has too.
 */
export interface MandoLook extends LookChange {
  readonly where:
    | { readonly spots: Readonly<Partial<Record<Room, SpotName>>> }
    | "phoneSpot"
    | "stay"
    | { readonly route: readonly RouteStop[] };
  readonly inRoom?: Readonly<Partial<Record<Room, LookChange>>>;
  readonly preppedMeal?: LookChange;
  readonly seatedClip?: ClipName;
  readonly phases?: readonly LookPhase[];
  readonly via?: SpotName;
  readonly viaFor?: KimiThingName;
  readonly viaClip?: ClipName;
  readonly usesFridge?: boolean;
  readonly asleep?: boolean;
  readonly undressedAt?: SpotName;
  readonly gagsOf?: MandoActionName;
}

/**
 * One part of one of Kimi's actions, from `from` (0 = its start, 1 = its
 * end) until the next. She never skips ahead: the next part waits until
 * she has got to this one's place.
 * - `at`: one of her spots, beside Mando, wandering the rooms, or "rounds":
 *   from place to place on the floor, cleaning at each (`kimi.rounds`).
 * - `turned`: how far she's turned from facing Mando, in degrees.
 * - `gesture`: what she does once there; `flying`: on her way there
 *   (default: none).
 * - `effects`: the particles she lets out, once there.
 * - `holds`: what she has with her; with `letsGoAfter`, until that many
 *   seconds after she gets there, and then `leaves` is there instead.
 * - `shows`: what she's working on, lying there throughout.
 * - `takes`: the thing of his she has lifted by then. The part waits until
 *   it's lying there to be lifted, and from then on it's only with her.
 * - `pace`: how fast she flies there, as a share of her top speed.
 * - `hops`: points round her place, measured from it in the room's own
 *   directions ([x, y, z]), that she hops between as she works, stopping at each.
 * - `ringLight`: she has it on from here: "flickers" on as she gets it going,
 *   or plainly "on".
 */
export interface KimiStage {
  readonly from: number;
  readonly at: KimiSpotName | "mando" | "wander" | "rounds";
  readonly turned?: number;
  readonly gesture: KimiGestureName;
  readonly flying?: KimiGestureName;
  readonly effects?: readonly EffectName[];
  readonly holds?: KimiHoldName;
  readonly letsGoAfter?: number;
  /** She takes out what she holds only once she's in her place there, turned the right way, and puts it away as soon as she has to move on (`takesOut`). */
  readonly onlyThere?: boolean;
  readonly leaves?: KimiThingName;
  readonly shows?: readonly KimiThingName[];
  readonly takes?: "controller" | "phone";
  readonly pace?: number;
  readonly hops?: readonly Vec3[];
  readonly ringLight?: "flickers" | "on";
  /** Beside Mando, she comes round to where he can look at her (`beside.talking`). */
  readonly comesRound?: boolean;
  /** Near this point on the floor plan (nearer than `within` metres), she keeps at least `up` metres above the floor, so what she holds isn't in front of what's there. */
  readonly staysAbove?: { readonly at: FloorPoint; readonly within: number; readonly up: number };
  /** What the room does for her once she's there, as for him (`LookChange.room`): the TV. */
  readonly room?: readonly ReactionName[];
  /** She stays at it for at least this many seconds, even if it's time for the next part. */
  readonly atLeast?: number;
  /** What changes as she goes on with it, over and over: from `after` seconds in, the same steps `every` so many seconds. The gesture's moves keep time with it. */
  readonly round?: { readonly after: number; readonly every: number; readonly steps: readonly KimiGagStep[] };
  /** Wandering: how long she lingers at each point, from and to, in seconds. Left out: `wanderPause`. */
  readonly lingers?: readonly [number, number];
  /** For someone who asked for less motion: what she does instead, with no `round`. */
  readonly calm?: Partial<Pick<KimiStage, "gesture" | "holds" | "effects">>;
}

/**
 * What's left for her to do once the action is over, before she's on to
 * anything else: `lasts` seconds once she's in her place for it. `caught`:
 * only if it's over because he's home. What she had of his she brings back,
 * from wherever she is; the rest only if she was in her place as it ended.
 */
export interface KimiAfter extends Omit<KimiStage, "from"> {
  readonly lasts: number;
  readonly caught?: boolean;
}

/**
 * What Kimi does when he finds what she hid, if she's beside him (`from` is
 * in seconds here). Caught: she comes round to where he can look at her,
 * freezes, then turns her back, low and well away from him. He didn't work
 * it out: she looks anywhere but at him.
 */
const KIMI_FOUND_OUT: Readonly<Record<"caught" | "unseen", readonly KimiStage[]>> = {
  caught: [
    { from: 0, at: "mando", comesRound: true, gesture: "none" },
    { from: 0.7, at: "mando", comesRound: true, turned: 0, gesture: "frozen" },
    { from: 1.4, at: "mando", comesRound: true, turned: 180, gesture: "guilt" },
  ],
  unseen: [{ from: 0, at: "mando", gesture: "innocent" }],
};

/** How one of Kimi's actions looks: its parts (`onCouch`: other ones, for while he lies on the couch), whether the fridge opens for her, and what she still does when it's over. */
export interface KimiLook {
  readonly stages: readonly KimiStage[];
  readonly onCouch?: readonly KimiStage[];
  readonly usesFridge?: boolean;
  readonly after?: readonly KimiAfter[];
  /** It's only for while he's out (the rules see to that; here it's for the studio page and the tests). */
  readonly whileOut?: boolean;
}

/** His work clothes: trousers folded underneath, his red shirt laid over them with its sleeves out and a cream collar, and the pizza cap in front. Too big for life: it's the sleeves that say "clothes" and the cap that says "work". */
const WORK_SHIRT = "#E0603A";
const WORK_TROUSERS: Part = { shape: "box", size: [0.4, 0.08, 0.48], round: 0.035, at: [0, 0.04, 0.04], color: "#4A4F6A" };
/** One of its sleeves (1 = its left, -1 = its right), measured from `from`. */
const workSleeve = (side: number, from: Vec3 = [0, 0, 0]): Part => ({ shape: "box", size: [0.26, 0.055, 0.17], round: 0.025, at: [side * 0.24 - from[0], 0.095 - from[1], -0.12 - from[2]], turn: [0, side * -32, side * -14], color: WORK_SHIRT });
/** The shirt on top without its sleeves; and the cap. */
const WORK_TOP: readonly Part[] = [
  { shape: "box", size: [0.36, 0.06, 0.4], round: 0.025, at: [0, 0.11, -0.04], color: WORK_SHIRT },
  // Its collar, open at the front, and buttons down from there.
  ...[1, -1].map((side): Part => ({ shape: "capsule", radius: 0.022, length: 0.08, at: [side * 0.045, 0.145, -0.17], turn: [0, side * 35, 90], color: "#FFF1E0" })),
  ...[-0.09, -0.02].map((z): Part => ({ shape: "sphere", radius: 0.016, at: [0, 0.142, z], color: "#FFF1E0" })),
];
const WORK_CAP: readonly Part[] = [
  { shape: "sphere", radius: 0.125, stretch: [1, 0.85, 1], at: [0.02, 0.15, 0.14], color: WORK_SHIRT },
  { shape: "sphere", radius: 0.12, stretch: [1, 0.16, 0.85], at: [0.02, 0.15, 0.25], color: "#C94F2C" },
  { shape: "sphere", radius: 0.05, stretch: [1, 1, 0.4], at: [0.02, 0.2, 0.245], color: "#F2C14E" },
];
const WORK_PILE: readonly Part[] = [WORK_TROUSERS, ...WORK_TOP, workSleeve(1), workSleeve(-1), ...WORK_CAP];

/** Paper, the blue of what Kimi writes on it, and a faint glow that keeps it bright in the shade (it's small, and has to be found at a glance). */
const PAPER = { white: "#FFFFFF", whiteGlow: "#57534E", yellow: "#FFD84A", yellowGlow: "#6B5410", blue: KIMI_COLORS.body };

/** A big dark play sign, as on a video, pointing to +x. It shows on both sides of a thin sheet. `size` 1 is as on Kimi's idea card. */
const playSign = (size: number): Part[] =>
  [
    // Its three sides, then the lines that fill it: [x, y, length, turn].
    [-0.055, 0, 0.14, 0],
    [0.006, 0.036, 0.14, 60],
    [0.006, -0.036, 0.14, -60],
    [-0.028, 0, 0.1, 0],
    [0, 0, 0.05, 0],
    [0.025, 0, 0.02, 0],
  ].map(([x, y, length, turn]): Part => ({ shape: "capsule", radius: 0.02 * size, length: length! * size, at: [x! * size, y! * size, 0], turn: [0, 0, turn!], color: GADGET }));

/** The bars of the chart on his phone, from left to right, all standing on one line. */
const chartBars = (heights: readonly number[], color: string): Part[] =>
  heights.map((height, bar) => ({ shape: "box", size: [0.04, height, 0.016], round: 0.006, at: [-0.081 + bar * 0.054, -0.064 + height / 2, 0.014], color }));

/**
 * The shapes of the things he holds, each around the point it's held by (the
 * grip: x to his left, y up, z forward, as he stands at rest). All are
 * bigger than life, as in a toy box: 10 cm is only about 10 pixels from the
 * audience's camera.
 */
const PROPS = {
  controller: {
    name: "controller",
    pivot: [0, 0, 0],
    parts: [
      { shape: "box", size: [0.24, 0.05, 0.13], round: 0.025, at: [0, 0, 0], color: GADGET },
      // A handle for each claw.
      { shape: "sphere", radius: 0.05, stretch: [1, 0.7, 1.3], at: [-0.1, -0.012, -0.03], color: GADGET },
      { shape: "sphere", radius: 0.05, stretch: [1, 0.7, 1.3], at: [0.1, -0.012, -0.03], color: GADGET },
      { shape: "sphere", radius: 0.017, at: [0.05, 0.028, 0.015], color: "#E0603A" },
    ],
  },
  spatula: {
    // Blade down, its handle up through his claws. The blade reaches 13 cm below them, into the pan.
    name: "spatula",
    pivot: [0, 0, 0],
    parts: [
      { shape: "capsule", radius: 0.018, length: 0.25, at: [0, 0.07, 0], color: WOOD.mid },
      { shape: "box", size: [0.1, 0.1, 0.025], round: 0.012, at: [0, -0.085, 0], color: "#A9B2B8" },
    ],
  },
  plate: {
    name: "plate",
    pivot: [0, 0, 0],
    parts: [plate([0, 0, 0], "#FFF6E8")],
  },
  sponge: {
    name: "sponge",
    pivot: [0, 0, 0],
    parts: [{ shape: "box", size: [0.12, 0.06, 0.085], round: 0.02, at: [0, -0.01, 0], color: "#F2C14E" }],
  },
  box: {
    name: "box",
    pivot: [0, 0, 0],
    parts: [
      { shape: "box", size: [0.45, 0.32, 0.36], round: 0.03, at: [0, 0, 0.12], color: CARDBOARD.box },
      { shape: "box", size: [0.06, 0.322, 0.362], round: 0.005, at: [0, 0, 0.12], color: CARDBOARD.tape },
    ],
  },
  foodPlate: {
    name: "foodPlate",
    pivot: [0, 0, 0],
    parts: [
      plate([0, 0.02, 0.1], "#FFF6E8"),
      { shape: "sphere", radius: 0.06, stretch: [1.2, 0.6, 1], at: [-0.03, 0.045, 0.085], color: "#E9A93A" },
      { shape: "sphere", radius: 0.042, at: [0.05, 0.045, 0.125], color: "#4FA37A" },
    ],
  },
  preppedBox: {
    name: "preppedBox",
    pivot: [0, 0, 0],
    parts: [
      { shape: "box", size: [0.22, 0.085, 0.155], round: 0.025, at: [0, 0.03, 0.07], color: "#FFF6E8" },
      // Kimi's blue lid: she made it.
      { shape: "box", size: [0.23, 0.028, 0.16], round: 0.01, at: [0, 0.085, 0.07], color: "#5C7FE8" },
    ],
  },
  // Too big for life: smaller, it looked like a plate of food from the far view.
  noodleCup: {
    name: "noodleCup",
    pivot: [0, 0, 0],
    parts: [
      { shape: "cylinder", radius: 0.09, height: 0.18, at: [0, 0.07, 0.06], color: NOODLES.cup },
      { shape: "cylinder", radius: 0.094, height: 0.06, at: [0, 0.1, 0.06], color: NOODLES.band },
    ],
  },
  chopsticks: {
    // Like the fork: pointing up from his claws, the tips (17 cm away) together.
    name: "chopsticks",
    pivot: [0, 0, 0],
    parts: [
      { shape: "capsule", radius: 0.0075, length: 0.27, at: [-0.012, 0.028, 0], color: WOOD.light, turn: [0, 0, -4] },
      { shape: "capsule", radius: 0.0075, length: 0.27, at: [0.012, 0.028, 0], color: WOOD.light, turn: [0, 0, 4] },
    ],
  },
  fork: {
    // Pointing up from his claws: its tips are 17 cm away.
    name: "fork",
    pivot: [0, 0, 0],
    parts: [
      { shape: "capsule", radius: 0.011, length: 0.16, at: [0, 0.01, 0], color: METAL },
      { shape: "box", size: [0.056, 0.035, 0.018], round: 0.008, at: [0, 0.107, 0], color: METAL },
      ...[-0.02, 0, 0.02].map((x): Part => ({ shape: "capsule", radius: 0.007, length: 0.04, at: [x, 0.143, 0], color: METAL })),
    ],
  },
  mop: {
    // Hangs from the front grip and goes down to the floor, a little to his
    // left; both his claws are on the handle. The numbers at its head allow
    // for him leaning 6 degrees forward as he mops.
    name: "mop",
    pivot: [0, 0, 0],
    parts: [
      { shape: "capsule", radius: 0.019, length: 1.1, at: [0.04, -0.1825, 0.12], turn: [0, -56.3, 23.3], color: WOOD.mid },
      { shape: "box", size: [0.3, 0.07, 0.15], round: 0.034, at: [0.16, -0.685, 0.3], color: "#8CC4DE" },
      { shape: "box", size: [0.16, 0.05, 0.09], round: 0.02, at: [0.155, -0.64, 0.295], color: "#FFF6E8" },
    ],
  },
  mopUpright: {
    // The same mop, carried: straight up and down, the pole through his claws and its head 45 cm below them.
    name: "mopUpright",
    pivot: [0, 0, 0],
    parts: [
      { shape: "capsule", radius: 0.019, length: 1.1, at: [0, 0.16, 0], color: WOOD.mid },
      { shape: "box", size: [0.15, 0.07, 0.3], round: 0.034, at: [0, -0.42, 0], color: "#8CC4DE" },
      { shape: "box", size: [0.09, 0.05, 0.16], round: 0.02, at: [0, -0.375, 0], color: "#FFF6E8" },
    ],
  },
  phone: {
    // Upright, its screen towards his face. The screen is a little bigger than
    // the rest, so its glow shows round the edge to us, who see its back.
    name: "phone",
    pivot: [0, 0, 0],
    parts: [
      { shape: "box", size: [0.11, 0.21, 0.02], round: 0.01, at: [0, 0, 0.004], color: GADGET },
      { shape: "box", size: [0.126, 0.226, 0.012], round: 0.006, at: [0, 0, -0.01], color: "#2E3A55", glow: "#FFFFFF" },
    ],
  },
  phoneChart: {
    // His phone on its side, showing his follower numbers: chunky bars on a
    // bright screen, green and going up, or red and going down (his hold says
    // which, `shows`). The audience has to read it, so it's a size bigger
    // than his phone is otherwise. Its screen is its front here (towards +z),
    // not its back.
    name: "phoneChart",
    pivot: [0, 0, 0],
    parts: [
      { shape: "box", size: [0.27, 0.18, 0.02], round: 0.01, at: [0, 0, 0], color: GADGET },
      { shape: "box", size: [0.245, 0.155, 0.01], round: 0.004, at: [0, 0, 0.008], color: "#E9F7EC", glow: "#FFFFFF" },
    ],
    children: [
      { name: "rising", pivot: [0, 0, 0], parts: chartBars([0.045, 0.08, 0.06, 0.125], "#1E9E52") },
      { name: "falling", pivot: [0, 0, 0], parts: chartBars([0.125, 0.085, 0.06, 0.03], "#D8392B") },
    ],
  },
  phonePost: {
    // His phone with the video he's posting on its bright screen: a small copy
    // of the yellow card with the play sign that was Kimi's idea for it. As
    // big as the phone with the chart, and like it, with its screen at the
    // front. The card slides off the screen as he sends it, and the bar that
    // was behind it fills up while he waits (`SENDS` says when).
    name: "phonePost",
    pivot: [0, 0, 0],
    parts: [
      { shape: "box", size: [0.2, 0.29, 0.03], round: 0.012, at: [0, 0, -0.008], color: GADGET },
      { shape: "box", size: [0.172, 0.245, 0.012], round: 0.005, at: [0, 0, 0.005], color: "#E6EEFA", glow: "#FFFFFF" },
      { shape: "box", size: [0.15, 0.044, 0.012], round: 0.005, at: [0, 0, 0.0055], color: "#8C97B4" },
    ],
    children: [
      // From its left end, so it fills to the right.
      { name: "fill", pivot: [-0.075, 0, 0], parts: [{ shape: "box", size: [0.15, 0.044, 0.016], round: 0.005, at: [0.075, 0, 0.006], color: "#FF6A4D" }] },
      { name: "card", pivot: [0, 0, 0.009], parts: [{ shape: "box", size: [0.16, 0.16, 0.016], round: 0.005, at: [0, 0, 0], color: PAPER.yellow }, ...playSign(0.75)] },
    ],
  },
  menu: {
    // A takeaway's menu, folded down the middle: a red strip along the top and a plate of food in each corner.
    name: "menu",
    pivot: [0, 0, 0],
    parts: [-1, 1].flatMap((side): Part[] => [
      { shape: "box", size: [0.15, 0.27, 0.01], round: 0.004, at: [side * 0.073, 0, 0], turn: [0, side * -12, 0], color: "#FFF6E8" },
      { shape: "box", size: [0.152, 0.06, 0.012], round: 0.004, at: [side * 0.073, 0.106, 0.002], turn: [0, side * -12, 0], color: "#D8392B" },
      { shape: "cylinder", radius: 0.045, height: 0.02, at: [side * 0.073, 0.02, 0.004], turn: [90, 0, side * 12], color: side < 0 ? "#F2B632" : "#4FA37A" },
      { shape: "cylinder", radius: 0.045, height: 0.02, at: [side * 0.073, -0.08, 0.004], turn: [90, 0, side * 12], color: side < 0 ? "#C8643A" : "#F2B632" },
    ]),
  },
  takeoutBox: {
    name: "takeoutBox",
    pivot: [0, 0, 0],
    parts: [
      { shape: "box", size: [0.17, 0.14, 0.17], round: 0.02, at: [0, 0.056, 0.075], color: "#FFFFFF" },
      // The wire handle over the top.
      { shape: "capsule", radius: 0.006, length: 0.155, at: [0, 0.154, 0.075], color: "#A9B2B8", turn: [0, 0, 90] },
      { shape: "box", size: [0.173, 0.021, 0.173], round: 0.006, at: [0, 0.028, 0.075], color: "#E0603A" },
    ],
  },
  workPile: { name: "workPile", pivot: [0, 0, 0], parts: WORK_PILE },
} as const satisfies Record<PropName, PartGroup>;

/** Her idea for a video, standing up. */
const IDEA_SQUARE: readonly Part[] = [{ shape: "box", size: [0.26, 0.26, 0.02], round: 0.008, at: [0, 0, 0], color: PAPER.yellow, glow: PAPER.yellowGlow }, ...playSign(1)];

/** Everything he has got wrong: a long sheet hanging from its top edge, curled up at the end, with a red cross at each line. */
const FAILURE_LIST: readonly Part[] = [
  { shape: "box", size: [0.27, 0.62, 0.014], round: 0.006, at: [0, -0.31, 0], color: PAPER.white, glow: PAPER.whiteGlow },
  { shape: "capsule", radius: 0.028, length: 0.215, at: [0, -0.63, 0.014], turn: [0, 0, 90], color: PAPER.white, glow: PAPER.whiteGlow },
  ...[-0.1, -0.24, -0.38, -0.52].flatMap((y): Part[] => [
    ...[45, -45].map((turn): Part => ({ shape: "capsule", radius: 0.014, length: 0.085, at: [-0.065, y, 0.008], turn: [0, 0, turn], color: "#E23B3B", glow: "#5A1010" })),
    { shape: "capsule", radius: 0.012, length: 0.07, at: [0.06, y, 0.006], turn: [0, 0, 90], color: "#8B8699" },
  ]),
];

/** Her eyes, shut: a lid over each, and a line where it closes. Measured from her neck. */
const SHUT_EYES: readonly Part[] = [1, -1].flatMap((side): Part[] => [
  { shape: "sphere", radius: 0.024, stretch: [1, 1.05, 0.5], at: [side * 0.041, 0.1, 0.07], color: KIMI_COLORS.body },
  { shape: "pipe", radius: 0.004, path: [[side * 0.022, 0.1, 0.084], [side * 0.041, 0.09, 0.083], [side * 0.058, 0.099, 0.07]], at: [0, 0, 0], color: KIMI_COLORS.eyes },
]);

/** His shirt over her as a blanket, as she lies on her back: thick over her belly, and spread out to each side. */
const SHIRT_OVER_HER: readonly Part[] = [
  { shape: "sphere", radius: 0.14, stretch: [1.05, 0.85, 0.75], at: [0, 0.085, 0.035], color: MANDO_COLORS.shirt },
  { shape: "cushion", size: [0.4, 0.05, 0.24], corner: 0.5, puff: 0.5, at: [0, 0.06, -0.03], turn: [90, 0, 0], color: MANDO_COLORS.shirt },
  ...[1, -1].map((side): Part => ({ shape: "capsule", radius: 0.042, length: 0.08, at: [side * 0.2, 0.13, -0.02], turn: [0, 0, side * -52], color: MANDO_COLORS.shirt })),
  ...([[0.06, 0.12, 0.125], [-0.07, 0.06, 0.12], [0.03, 0.02, 0.118], [-0.13, 0.13, 0.06], [0.135, 0.05, 0.055]] as const).flatMap(([x, y, z]): Part[] => [
    { shape: "sphere", radius: 0.032, stretch: [1, 1, 0.45], at: [x, y, z], color: MANDO_COLORS.flower },
    { shape: "sphere", radius: 0.012, at: [x, y, z + 0.013], color: MANDO_COLORS.flowerCentre },
  ]),
];

/** Something she holds. `unrolls`: it comes down from its top edge as she takes it out, and goes back up as she puts it away, over these many seconds. `worn`: it's on her body, and goes with it however she tips. `face`: what comes with it on her head, measured from her neck. */
export interface KimiHold extends PartGroup {
  readonly worn?: boolean;
  readonly face?: readonly Part[];
  readonly unrolls?: { readonly opens: number; readonly shuts: number };
}

/**
 * What Kimi holds or carries. Each is measured from between her feet as she
 * hovers level (x to her left, y up, z forward), and hangs there however
 * she tips.
 */
const KIMI_HOLDS = {
  pencil: {
    name: "pencil",
    pivot: [0, -0.12, 0.15],
    // Out past her right paw, not up into her belly.
    turn: [-10, 0, 42],
    parts: [
      { shape: "capsule", radius: 0.017, length: 0.2, at: [0, 0.145, 0], color: "#F2A93A" },
      { shape: "sphere", radius: 0.013, stretch: [1, 1.8, 1], at: [0, 0.022, 0], color: GADGET },
    ],
  },
  ideaSquare: {
    name: "ideaSquare",
    // Out in front of her, between her paws, its sign towards the audience as she flies to the ring light.
    pivot: [0, 0.08, 0.2],
    turn: [0, 75, 0],
    parts: IDEA_SQUARE,
  },
  // From both paws, down past her feet. It unrolls as she takes it out.
  failureList: { name: "failureList", pivot: [0, 0.1, 0.13], turn: [0, 35, 0], parts: FAILURE_LIST, unrolls: { opens: 0.5, shuts: 0.15 } },
  // Under her claws, on the floor she's cleaning.
  cloth: { name: "cloth", pivot: [0, -0.13, 0.05], parts: [{ shape: "box", size: [0.26, 0.03, 0.2], round: 0.014, at: [0, 0, 0], color: "#FFD23F" }] },
  mealOpen: { name: "mealOpen", pivot: [0, -0.2, 0.02], parts: MEAL_OPEN },
  mealShut: { name: "mealShut", pivot: [0, -0.22, 0.02], parts: MEAL_SHUT },
  workPile: { name: "workPile", pivot: [0, -0.33, 0.02], parts: WORK_PILE },
  // Hanging by one edge, so its face shows: flat, it would be a thin dark line.
  controller: { name: "carriedController", pivot: [0, -0.05, 0.06], turn: [55, 0, 0], parts: PROPS.controller.parts },
  phone: {
    name: "carriedPhone",
    // Its top edge in front of her feet, so she has hold of it.
    pivot: [0, -0.06, 0.07],
    parts: [
      { shape: "box", size: [0.12, 0.21, 0.022], round: 0.01, at: [0, 0, 0], color: GADGET },
      { shape: "box", size: [0.1, 0.18, 0.01], round: 0.004, at: [0, 0, 0.009], color: "#7FA6D9" },
    ],
  },
  // A shirt like his, round her middle, far too wide for her: to play him in.
  hisShirt: {
    name: "hisShirt",
    pivot: [0, 0.13, 0.005],
    worn: true,
    unrolls: { opens: 0.25, shuts: 0.12 },
    parts: [
      { shape: "sphere", radius: 0.135, stretch: [1.08, 0.95, 1.05], at: [0, 0, 0], color: MANDO_COLORS.shirt },
      ...[1, -1].map((side): Part => ({ shape: "capsule", radius: 0.05, length: 0.05, at: [side * 0.135, 0.02, 0.02], turn: [0, 0, side * 40], color: MANDO_COLORS.shirt })),
      ...([[0.06, 0.05], [-0.065, -0.03], [0.04, -0.075]] as const).flatMap(([x, y]): Part[] => [
        { shape: "sphere", radius: 0.032, stretch: [1, 1, 0.4], at: [x, y, 0.128], color: MANDO_COLORS.flower },
        { shape: "sphere", radius: 0.012, at: [x, y, 0.143], color: MANDO_COLORS.flowerCentre },
      ]),
    ],
  },
  // --- For her gags while she's useful or sneaky (`KIMI_HELPING_GAGS`) ---
  // His sock, held by the top in her left paw, as far off as it goes: striped, and much too long for anything to be in it but a smell.
  sock: {
    name: "sock",
    pivot: [0.2, 0.3, 0.05],
    turn: [0, 40, 10],
    parts: [
      ...["#F2C14E", "#E0603A", "#F2C14E", "#E0603A"].map((color, band): Part => ({ shape: "cylinder", radius: 0.055, height: 0.06, at: [0, -0.03 - band * 0.058, 0], color })),
      { shape: "capsule", radius: 0.055, length: 0.1, at: [0, -0.25, 0.045], turn: [78, 0, 0], color: "#F2C14E" },
      { shape: "sphere", radius: 0.052, at: [0, -0.26, 0.115], color: "#E0603A" },
    ],
  },
  // A pencil twice her size, which she rides: behind her, so her face shows. It shoots up out of the paper, and goes with her however she leans, its point a good way under her feet.
  tallPencil: {
    name: "tallPencil",
    pivot: [0, -0.34, -0.13],
    worn: true,
    unrolls: { opens: 0.3, shuts: 0.15 },
    parts: [
      { shape: "sphere", radius: 0.022, stretch: [1, 1.6, 1], at: [0, 0.03, 0], color: GADGET },
      { shape: "sphere", radius: 0.042, stretch: [1, 2, 1], at: [0, 0.1, 0], color: "#F6D9A8" },
      { shape: "cylinder", radius: 0.046, height: 0.68, at: [0, 0.47, 0], color: "#F2A93A" },
      { shape: "cylinder", radius: 0.049, height: 0.05, at: [0, 0.82, 0], color: METAL },
      { shape: "sphere", radius: 0.048, stretch: [1, 1.1, 1], at: [0, 0.87, 0], color: KIMI_COLORS.cheeks },
    ],
  },
  // His work shirt over all of her, from her horns down: she can't see a thing. It comes down from its top.
  overHerHead: {
    name: "overHerHead",
    pivot: [0, 0.48, 0],
    worn: true,
    unrolls: { opens: 0.15, shuts: 0.12 },
    parts: [
      { shape: "sphere", radius: 0.14, stretch: [1.1, 0.8, 1.1], at: [0, -0.1, 0], color: WORK_SHIRT },
      { shape: "cylinder", radius: 0.185, height: 0.3, at: [0, -0.28, 0], color: WORK_SHIRT },
      ...[1, -1].map((side): Part => ({ shape: "capsule", radius: 0.055, length: 0.16, at: [side * 0.2, -0.24, 0.02], turn: [0, 0, side * 24], color: WORK_SHIRT })),
      ...[1, -1].map((side): Part => ({ shape: "capsule", radius: 0.026, length: 0.07, at: [side * 0.045, -0.05, 0.11], turn: [30, 0, side * 50], color: "#FFF1E0" })),
      ...[-0.18, -0.26, -0.34].map((y): Part => ({ shape: "sphere", radius: 0.02, at: [0, y, 0.18], color: "#FFF1E0" })),
    ],
  },
  // Her plan, rolled up with her inside: her head out of one end and her feet out of the other.
  planRoll: {
    name: "planRoll",
    pivot: [0, 0.13, 0],
    worn: true,
    parts: [
      { shape: "cylinder", radius: 0.175, height: 0.26, at: [0, 0, 0], color: PAPER.white, glow: PAPER.whiteGlow },
      ...[-0.08, 0, 0.08].map((y): Part => ({ shape: "cylinder", radius: 0.179, height: 0.022, at: [0, y, 0], color: PAPER.blue })),
      // Its loose end.
      { shape: "box", size: [0.12, 0.26, 0.012], round: 0.005, at: [0.1, 0, 0.155], turn: [0, 22, 0], color: PAPER.white, glow: PAPER.whiteGlow },
    ],
  },
  // --- Her own fun, with Mando out ---
  // His controller up in both paws, wider than she is, and leaning with her. Tipped up, so its face shows from the side.
  gamePad: { name: "gamePad", pivot: [0, 0.115, 0.165], turn: [38, 0, 0], worn: true, parts: PROPS.controller.parts },
  // In bed under his shirt: awake, and asleep.
  underShirt: { name: "underShirt", pivot: [0, 0, 0], worn: true, parts: SHIRT_OVER_HER },
  underShirtAsleep: { name: "underShirtAsleep", pivot: [0, 0, 0], worn: true, parts: SHIRT_OVER_HER, face: SHUT_EYES },
} as const satisfies Record<string, KimiHold>;
export type KimiHoldName = keyof typeof KIMI_HOLDS;

/**
 * What Kimi's work leaves lying about: what she's working on, and the
 * results that stay while the world's state says they're there. `at` is [x, y, z],
 * y above the floor; `turn` in degrees. Results stand up and face the
 * audience: lying flat, a sheet is seen at a slant and shrinks to a sliver.
 */
export interface KimiThing {
  readonly at: Vec3;
  readonly turn: Vec3;
  readonly parts: readonly Part[];
}
const KIMI_THINGS = {
  // While she writes.
  notePaper: { at: [3.5, 0.785, -3.32], turn: [0, 25, 0], parts: [{ shape: "box", size: [0.22, 0.01, 0.16], round: 0.004, at: [0, 0, 0], color: PAPER.white, glow: PAPER.whiteGlow }] },
  // Her plan: a wide white sheet with blue lines on it.
  planPaper: {
    at: [-1.26, 0.775, -2.87],
    turn: [0, 36, 0],
    parts: [
      { shape: "box", size: [0.34, 0.01, 0.26], round: 0.004, at: [0, 0, 0], color: PAPER.white, glow: PAPER.whiteGlow },
      ...[-0.07, 0, 0.07].map((z): Part => ({ shape: "box", size: [0.24, 0.006, 0.022], round: 0.002, at: [0, 0.007, z], color: PAPER.blue })),
    ],
  },
  // Her idea for a video: a big yellow square with a play sign, its far edge propped up so the audience sees the sign.
  ideaPaper: { at: [-1.26, 0.83, -2.83], turn: [-66, 36, 0], parts: IDEA_SQUARE },
  // The meal on the island while she works on it: its lid lying beside it, then on.
  mealOpen: {
    at: [0.86, 0.7, -1.95],
    turn: [0, 15, 0],
    parts: [...MEAL_OPEN, { shape: "box", size: [0.32, 0.035, 0.22], round: 0.015, at: [0.34, 0.018, 0.02], color: KIMI_COLORS.body }],
  },
  mealShut: { at: [0.86, 0.7, -1.95], turn: [0, 15, 0], parts: MEAL_SHUT },
  // The same without its lid, while she has that (`heavyLid`).
  mealLidOff: { at: [0.86, 0.7, -1.95], turn: [0, 15, 0], parts: MEAL_OPEN },
  // The pile by the door without the shirt, while that's over her head (`shirtWalks`).
  clothesNoShirt: { at: [4.05, 0, 3.5], turn: [0, 30, 0], parts: [WORK_TROUSERS, ...WORK_CAP.map((part): Part => ({ ...part, at: [part.at[0], part.at[1] - 0.06, part.at[2]] }))] },
  // His work clothes: where she finds them, on the corner of the bed, and laid out by the front door.
  clothesOnBed: { at: [-3.66, 0.585, -1.98], turn: [0, 60, 0], parts: WORK_PILE },
  workClothes: { at: [4.05, 0, 3.5], turn: [0, 30, 0], parts: WORK_PILE },
  // A folded card standing on the kitchen table, with a blue bottom edge.
  noteCard: {
    at: [3.5, 0.78, -3.3],
    turn: [0, 35, 0],
    parts: [
      { shape: "box", size: [0.24, 0.17, 0.012], round: 0.005, at: [0, 0.085, 0.035], turn: [-20, 0, 0], color: PAPER.white, glow: PAPER.whiteGlow },
      { shape: "box", size: [0.24, 0.17, 0.012], round: 0.005, at: [0, 0.085, -0.035], turn: [20, 0, 0], color: PAPER.white, glow: PAPER.whiteGlow },
      { shape: "box", size: [0.242, 0.045, 0.014], round: 0.005, at: [0, 0.026, 0.058], turn: [-20, 0, 0], color: PAPER.blue },
    ],
  },
  // Her plan for the day: a sheet on a little clip on the desk, with three blue lines.
  planSheet: {
    at: [-1.27, 0.77, -2.88],
    turn: [0, 36, 0],
    parts: [
      { shape: "box", size: [0.12, 0.03, 0.06], round: 0.012, at: [0, 0.015, 0], color: GADGET },
      { shape: "box", size: [0.28, 0.22, 0.014], round: 0.006, at: [0, 0.135, 0], turn: [-8, 0, 0], color: PAPER.white, glow: PAPER.whiteGlow },
      ...[0.19, 0.14, 0.09].map((height, row): Part => ({
        shape: "box",
        size: [row === 2 ? 0.13 : 0.2, 0.022, 0.01],
        round: 0.004,
        at: [row === 2 ? -0.035 : 0, height, 0.008 - (height - 0.135) * 0.14],
        turn: [-8, 0, 0],
        color: PAPER.blue,
      })),
    ],
  },
  // Her content idea, stuck to the ring light's top right: its left edge is against the ring.
  ideaSquare: { at: [-1.27, 1.17, -2.57], turn: [0, 66, 0], parts: IDEA_SQUARE },
} as const satisfies Record<string, KimiThing>;
export type KimiThingName = keyof typeof KIMI_THINGS;

/** Where the phone and controller lie when nobody holds them: [x, y, z] (y above the floor) and a turn in degrees. */
const PROP_SPOTS = {
  coffeeTable: { at: [1.15, 0.505, 1.7], turn: [0, 20, 0] },
  // Beside the lamp, not under it.
  nightstand: { at: [-2.87, 0.5, -3.51], turn: [0, -8, 0] },
  // Along the top of the arm by his head.
  couchArm: { at: [-0.12, 0.725, 0.62], turn: [0, 98, 0] },
  // His clothes while he showers: between the tray and the toilet, out of his way to either.
  bathroomFloor: { at: [-4.98, 0, 2.65], turn: [0, 4, 0] },
} as const satisfies Record<"coffeeTable" | "bathroomFloor" | PhoneRest, { readonly at: Vec3; readonly turn: Vec3 }>;

/** Everything about a hold but the thing and the hand. */
type HoldWay = Omit<PropHold, "prop" | "hand">;
const right = (prop: PropName, way: HoldWay = {}): PropHold => ({ prop, hand: "right", ...way });
const left = (prop: PropName, way: HoldWay = {}): PropHold => ({ prop, hand: "left", ...way });
const front = (prop: PropName, way: HoldWay = {}): PropHold => ({ prop, hand: "front", ...way });

/** A fork or chopsticks, pointing up and in from his right claws: at his mouth when they're up, at the food when they dip. */
const TO_MOUTH: HoldWay = { turn: [0, 34, -66] };
/** The box he carries: against his chest, leaning as he leans. */
const BOX_IN_ARMS: PropHold = front("box", { leans: true });
/** The mop between rooms: upright beside his right leg, its head 2 cm off the floor however his arm swings. */
const MOP_AT_HIS_SIDE: PropHold = right("mopUpright", { height: 0.475 });
/** His phone when he's only carrying it: flat along his claws, going with his hand. */
const PHONE_IN_HAND: PropHold = right("phone", { at: [0.02, -0.03, -0.03], turn: [90, 0, 90], leans: true });
/** His phone when he's using it, its lower part in his claws and its top tipped back, so the screen faces him. */
const TO_HIS_FACE = { at: [0.02, 0.06, 0.02], turn: [25, -20, 0] } as const satisfies HoldWay;
/** His phone at his right ear: its screen against his head, its lower end towards his mouth. */
const AT_HIS_EAR: HoldWay = { at: [0.014, 0.052, -0.017], turn: [55, -65, 70] };
/** The menu in his left claws: open towards his face, and leaning over to his right so the audience sees what's on it. */
const MENU_IN_HAND: HoldWay = { at: [-0.07, 0.08, 0.03], turn: [-74, -25, -56] };
/** The colour his phone's screen shines for what he's doing on it, so each is told apart from afar. */
const PHONE_GLOW = { scroll: "#6FC3F2", post: "#C9D8EE", stats: "#CFEFD8", lost: "#F3CFCB" };

/** When the video leaves his screen: with the swipe of his left claws in `phoneUp`. */
const SENDS: Sending = { clip: "phoneUp", away: [1.8, 2.5], fills: [2.5, 4.2], back: [4.5, 4.8], screen: 0.1225, card: 0.08 };
/** The video he's posting: tipped as the chart is, so both he and the audience see it, his right claws at its lower edge. */
const POST_IN_HAND: PropHold = right("phonePost", { at: [0.111, 0.075, -0.066], turn: [-74, -25, -56], glow: PHONE_GLOW.post, sends: SENDS });

/** His follower numbers, held low: the screen faces up to him and over to his right, where the audience is. */
const CHART_IN_HAND: PropHold = right("phoneChart", { at: [0.07, 0.06, 0.05], turn: [-74, -25, -56], glow: PHONE_GLOW.stats, shows: "rising" });
/** The same phone when he has lost followers: red bars going down. */
const FALLING_CHART: PropHold = { ...CHART_IN_HAND, glow: PHONE_GLOW.lost, shows: "falling" };

/**
 * What he does when his followers answer, or the rent is taken, if he's sitting there with his phone in his hand,
 * and how many seconds he stays for it before he goes on (only the picture
 * waits). A clip gets its full length, so he's back as he was by the end.
 * With none he just looks: nobody new is nothing to cheer or slump about.
 * `phone` is what he holds meanwhile in place of his phone as it was; left out: it stays as it was.
 */
const POP_REACTIONS: Readonly<Record<EventPopName, { readonly clip: ClipName | null; readonly seconds: number; readonly phone?: PropHold }>> = {
  viral: { clip: "cheer", seconds: 1.6 },
  big: { clip: "cheer", seconds: 1.6 },
  decent: { clip: "cheer", seconds: 1.6 },
  // Nothing to cheer about, and nothing to sink over.
  eh: { clip: null, seconds: 1.6 },
  dead: { clip: "slump", seconds: 3 },
  gained: { clip: "cheer", seconds: 1.6 },
  noGain: { clip: null, seconds: 1.6 },
  lost: { clip: "slump", seconds: 3, phone: FALLING_CHART },
  rentPaid: { clip: "cheer", seconds: 1.6 },
  evicted: { clip: "slump", seconds: 3 },
};

/** Found: held up in his right claws, the screen or the buttons towards the audience (from where he searches the living area). */
const FOUND_PHONE: PropHold = right("phone", { at: [-0.02, 0.09, 0.02], turn: [128, 53, -135], glow: PHONE_GLOW.scroll });
const FOUND_CONTROLLER: PropHold = right("controller", { at: [-0.02, 0.07, 0.02], turn: [77, -25, 62] });

/**
 * How each of Mando's actions looks (packages/viewer/plans/2026-12-12-viewer-actions-design.md,
 * section 3). Away actions have no look at home: he's out of the apartment.
 */
const MANDO_LOOKS = {
  // He takes his work clothes from by the door, if Kimi laid them out.
  workShift: { where: { spots: {} }, via: "workClothes", viaFor: "workClothes", viaClip: "search", fromStop: [front("workPile", { at: vec3(0, -0.13, 0) })] },
  groceryRun: { where: { spots: {} } },
  beachTrip: { where: { spots: {} } },
  shoppingSpree: { where: { spots: {} } },
  arcadeTrip: { where: { spots: {} } },
  hobbyTrip: { where: { spots: {} } },
  lateNightGrind: { where: { spots: { bedroom: "deskStool" } }, clip: "type", room: ["laptop"] },
  editVideo: { where: { spots: { bedroom: "deskStool" } }, clip: "type", room: ["laptop"], gagsOf: "lateNightGrind" },
  // He types it in, sits back and reads; then something in there makes him look up one more thing.
  research: {
    where: { spots: { bedroom: "deskStool" } },
    phases: [
      { from: 0, clip: "type", room: ["laptopPages"] },
      { from: 0.12, clip: "watch", room: ["laptopPages"] },
      { from: 0.7, clip: "type", room: ["laptopPages"] },
      { from: 0.8, clip: "watch", room: ["laptopPages"] },
    ],
  },
  // He looks through what there is, and then writes down what he wants.
  requestItem: {
    where: { spots: { bedroom: "deskStool" } },
    phases: [
      { from: 0, clip: "watch", room: ["laptopPages"] },
      { from: 0.55, clip: "type", room: ["laptopPages"] },
    ],
    gagsOf: "research",
  },
  // It can be any hobby, so nothing says which: somebody on the TV shows how it's done, and he tries it with his own claws, twice over.
  practiseHobby: {
    where: { spots: { livingArea: "couch" } },
    phases: [
      { from: 0, clip: "watch", room: ["tvSoft"] },
      { from: 0.2, clip: "sitGaming", room: ["tvSoft"] },
      { from: 0.55, clip: "watch", room: ["tvSoft"] },
      { from: 0.65, clip: "sitGaming", room: ["tvSoft"] },
    ],
  },
  // On his feet in front of her: he tells her, then shows her with both claws, twice over.
  teachKimi: {
    where: { spots: { livingArea: "livingFilm" } },
    phases: [
      { from: 0, clip: "talk" },
      { from: 0.3, clip: "scrub" },
      { from: 0.5, clip: "talk" },
      { from: 0.75, clip: "scrub" },
    ],
  },
  filmContent: {
    where: { spots: { bedroom: "deskStool", livingArea: "livingFilm" } },
    // At the desk the ring light and the camera are on; in the living area he films himself, his phone held out and turned to his face.
    inRoom: {
      bedroom: { clip: "sitTalk", room: ["ringLight", "cameraLight"] },
      livingArea: { clip: "vlog", phone: right("phone", { at: [0, 0.06, 0], turn: [8, -45, 0] }) },
    },
  },
  gamingMarathon: { where: { spots: { livingArea: "couch" } }, clip: "sitGaming", holds: [front("controller", { at: [0, 0.07, 0.065], turn: [-20, 0, 0], leans: true })], room: ["tvGame"] },
  sleep: { where: { spots: { bedroom: "bed" } }, clip: "lieDown", asleep: true, room: ["blanket"], effects: ["sleepZs"] },
  // On top of the covers.
  nap: { where: { spots: { bedroom: "bed", livingArea: "couchLie" } }, clip: "lieDown", asleep: true, effects: ["napZs"] },
  deepClean: {
    where: {
      // From one end of the home to the other, so no walk between stops is long.
      route: [
        { spot: "cleanKitchen" },
        { spot: "cleanLiving", walkHolds: [MOP_AT_HIS_SIDE] },
        { spot: "cleanBedroom", walkHolds: [MOP_AT_HIS_SIDE] },
        { spot: "cleanBathroom", walkHolds: [MOP_AT_HIS_SIDE] },
      ],
    },
    clip: "mop",
    holds: [front("mop", { leans: true })],
    effects: ["mopSparkle"],
  },
  searchForItem: {
    where: { route: [{ spot: "searchBedroom" }, { spot: "searchKitchen" }, { spot: "searchLiving" }] },
    clip: "search",
  },
  movingOut: {
    where: {
      // A box from the bedroom to the pile by the door, where he puts it down, and back with empty hands for another.
      route: [
        { spot: "packBedroom" },
        { spot: "boxPile", walkClip: "walkCarry", walkHolds: [BOX_IN_ARMS], clip: "idle", holds: [], boxes: 1 },
        { spot: "packBedroom", boxes: 1 },
        { spot: "boxPile", walkClip: "walkCarry", walkHolds: [BOX_IN_ARMS], clip: "idle", holds: [], boxes: 2 },
      ],
    },
    clip: "carry",
    holds: [BOX_IN_ARMS],
  },
  eatFromFridge: {
    where: { spots: { kitchen: "kitchenStool" } },
    clip: "eat",
    holds: [left("foodPlate"), right("fork", TO_MOUTH)],
    preppedMeal: { holds: [left("preppedBox"), right("fork", TO_MOUTH)], fromStop: [front("preppedBox")] },
    fromStop: [front("foodPlate")],
    via: "fridge",
    usesFridge: true,
  },
  eatInstantNoodles: {
    where: {
      // He makes them at the stove, stirring with his chopsticks, and takes the steaming cup to the table.
      route: [
        { spot: "stove", clip: "stir", holds: [right("chopsticks", { at: [0, 0.02, 0], turn: [-12, 0, 0] })], room: ["stoveNoodles"], effects: ["cookSteam"] },
        { spot: "kitchenStool", walkClip: "walkCarry", walkHolds: [left("noodleCup")], walkEffects: ["noodleSteam"] },
      ],
    },
    clip: "eat", holds: [left("noodleCup"), right("chopsticks", TO_MOUTH)],
    effects: ["noodleSteam"],
  },
  cookMeal: { where: { spots: { kitchen: "stove" } }, clip: "stir", holds: [right("spatula", { turn: [-12, 0, 0] })], room: ["stoveOn"], effects: ["cookSteam"], via: "fridge", fromStop: [front("foodPlate")], usesFridge: true },
  doDishes: {
    where: { spots: { kitchen: "sink" } },
    clip: "scrub",
    // The plate between his hands, its face tipped up and towards the audience; the sponge flat on it.
    holds: [left("plate", { at: [-0.16, 0.01, 0.04], turn: [20, 0, 0] }), right("sponge", { turn: [20, 0, 0] })],
    room: ["sinkOn", "cleanPlates"],
    effects: ["dishBubbles"],
  },
  shower: { where: { spots: { bathroom: "shower" } }, clip: "wash", effects: ["showerWater", "showerSteam"], undressedAt: "shower" },
  orderTakeout: {
    where: "phoneSpot",
    // Ringing up to order, then eating it when it comes.
    phases: [
      { from: 0, clip: "phoneCall", phone: right("phone", AT_HIS_EAR), holds: [left("menu", MENU_IN_HAND)] },
      { from: 2 / 3, clip: "eat", holds: [left("takeoutBox"), right("fork", TO_MOUTH)] },
    ],
  },
  scrollPhone: { where: "phoneSpot", clip: "sitPhone", phone: right("phone", { ...TO_HIS_FACE, glow: PHONE_GLOW.scroll }) },
  postContent: { where: "phoneSpot", clip: "phoneUp", phone: POST_IN_HAND },
  // A chart the audience can read too; he counts along its bars with his left claws.
  checkFollowerStats: { where: "phoneSpot", clip: "phoneClose", phone: CHART_IN_HAND },
  watchTv: { where: { spots: { livingArea: "couch" } }, clip: "watch", room: ["tvSoft"] },
  // His phone stays in his pocket: up in his claws, he seemed to be filming himself.
  talkToKimi: { where: "stay", clip: "talk", seatedClip: "sitTalk" },
} as const satisfies Record<MandoActionName, MandoLook>;

/** An action that's one thing from start to end. */
const all = (stage: Omit<KimiStage, "from">): KimiLook => ({ stages: [{ from: 0, ...stage }] });

/** Hiding something of his: over it with a look left and right, off with it, and head first down behind something. */
function hiding(what: "controller" | "phone", from: KimiSpotName, to: KimiSpotName, flying: KimiGestureName, pace: number): readonly KimiStage[] {
  return [
    { from: 0, at: from, gesture: "sneak" },
    // `letsGoAfter`: at the bottom of her dive.
    { from: 0.35, at: to, flying, pace, gesture: "dive", takes: what, holds: what, letsGoAfter: 0.6 },
  ];
}

/** Round the ring light: its left as the audience sees it, above it, its right, and in front. */
const ROUND_THE_RING: readonly Vec3[] = [
  [-0.34, 0, 0.26],
  [-0.06, 0.36, -0.12],
  [0.36, 0.05, -0.26],
  [0.22, 0.02, 0.3],
];
/** Round the meal on the island: to each side and behind it, so it's always in view. */
const ROUND_THE_MEAL: readonly Vec3[] = [
  [-0.32, 0, 0.02],
  [0, 0.2, -0.24],
  [0.34, 0, 0.02],
];

/** How each of Kimi's actions looks (packages/viewer/plans/2026-12-12-viewer-looks-kimi.md). */
const KIMI_LOOKS = {
  wait: all({ at: "mando", gesture: "fidget" }),
  // The four ways she talks to him are told apart by height, by which way she's turned and by what comes with it: her head is too small to see.
  talkToMando: all({ at: "mando", comesRound: true, turned: 100, gesture: "talk", effects: ["speech"] }),
  encourageOrPraise: all({ at: "mando", comesRound: true, turned: 0, gesture: "praise", effects: ["hearts"] }),
  guiltTrip: all({ at: "mando", comesRound: true, turned: 180, gesture: "guilt", effects: ["kimiSmoke"] }),
  // While he films, the ring light is right where her list would hang: she holds it over that.
  bringUpPastFailures: all({ at: "mando", comesRound: true, turned: 80, gesture: "failures", holds: "failureList", onlyThere: true, staysAbove: { at: [-1.3, -2.4], within: 0.5, up: 1.82 } }),
  // He's always asleep, so she goes on tiptoe.
  hidePhone: {
    stages: hiding("phone", "nightstand", "pastPillow", "tiptoe", 0.5),
    onCouch: hiding("phone", "couchArm", "pastCouchArm", "tiptoe", 0.5),
  },
  // Writing: bent over her paper. What it leaves (the card, the sheet, the square) shows once the state has it.
  leaveNote: all({ at: "kitchenTable", gesture: "scribble", holds: "pencil", shows: ["notePaper"] }),
  makePlan: all({ at: "desk", gesture: "scribble", holds: "pencil", shows: ["planPaper"] }),
  prepareContentIdea: {
    stages: [
      { from: 0, at: "deskPropped", gesture: "scribble", holds: "pencil", shows: ["ideaPaper"] },
      // Then she takes it to the ring light and sticks it on.
      { from: 0.6, at: "ringSide", flying: "carry", gesture: "putDown", holds: "ideaSquare", letsGoAfter: 0.4, leaves: "ideaSquare" },
    ],
  },
  // Fussing round the ring light until it flickers on, then backing off to admire it.
  setUpCamera: {
    stages: [
      { from: 0, at: "camera", gesture: "poke", hops: ROUND_THE_RING },
      { from: 0.5, at: "camera", gesture: "poke", hops: ROUND_THE_RING, ringLight: "flickers" },
      { from: 0.75, at: "cameraBack", gesture: "admire", ringLight: "on" },
    ],
  },
  layOutWorkStuff: {
    stages: [
      { from: 0, at: "clothes", gesture: "none", shows: ["clothesOnBed"] },
      { from: 0.15, at: "byFrontDoor", flying: "carry", pace: 0.7, gesture: "putDown", holds: "workPile", letsGoAfter: 0.4, leaves: "workClothes" },
    ],
  },
  // Something out of the fridge, worked on at the island, its lid on, and back it goes.
  prepMeal: {
    stages: [
      { from: 0, at: "fridge", gesture: "reach" },
      { from: 0.15, at: "island", flying: "carry", pace: 0.7, gesture: "poke", hops: ROUND_THE_MEAL, holds: "mealOpen", letsGoAfter: 0.2, leaves: "mealOpen" },
      { from: 0.65, at: "island", gesture: "poke", hops: ROUND_THE_MEAL, shows: ["mealShut"] },
      { from: 0.75, at: "fridge", flying: "carry", pace: 0.7, gesture: "reach", holds: "mealShut", letsGoAfter: 0.6 },
    ],
    usesFridge: true,
  },
  // Low, fast and busy, so it can't be taken for wandering. Only the state says when the mess changes.
  tidyApartment: all({ at: "rounds", flying: "dash", pace: 2, gesture: "scrub", holds: "cloth", effects: ["sparkles"] }),
  hideController: {
    stages: hiding("controller", "coffeeTable", "couchCushions", "carry", 0.7),
    onCouch: hiding("controller", "coffeeTable", "pastCouchArm", "carry", 0.7),
  },
  // --- Her own fun, with Mando out ---
  // A look left, a look right, and his controller is hers: off to his seat with it, and the TV on. Caught, she freezes; and it goes back where it was.
  playHisGame: {
    whileOut: true,
    stages: [
      { from: 0, at: "overController", gesture: "borrowsGame", atLeast: 2.6, calm: { gesture: "none" } },
      {
        from: 0.001, at: "hisSeat", flying: "carry", gesture: "playsGame", takes: "controller", holds: "gamePad", room: ["tvGame"],
        round: { after: 0, every: GAME_ROUND.every, steps: [{ after: GAME_ROUND.wins, effects: ["danceStars"] }, { after: GAME_ROUND.wins + 1.2 }] },
        calm: { gesture: "playsGameCalmly" },
      },
    ],
    after: [
      { at: "hisSeat", gesture: "frozen", takes: "controller", holds: "gamePad", lasts: 0.8, caught: true },
      { at: "overController", flying: "carry", gesture: "putsGameBack", takes: "controller", holds: "gamePad", lasts: 0.45 },
    ],
  },
  // The whole living room is her dance floor.
  danceAround: {
    whileOut: true,
    stages: [
      {
        from: 0, at: "danceFloor", gesture: "dances", effects: ["danceNotes"],
        round: { after: 0, every: DANCE.every, steps: [{ after: DANCE.finish, effects: ["danceNotes", "danceStars"] }, { after: DANCE.finish + 1.2 }] },
        calm: { gesture: "dancesCalmly" },
      },
    ],
    after: [{ at: "danceFloor", gesture: "frozen", lasts: 0.8, caught: true }],
  },
  // On his pillow, under his shirt.
  napOnHisBed: {
    whileOut: true,
    stages: [
      { from: 0, at: "onPillow", gesture: "settlesDown", atLeast: NAP.asleep, calm: { gesture: "napsCalmly", holds: "underShirtAsleep", effects: ["kimiZs"] } },
      {
        from: 0.001, at: "onPillow", gesture: "napsOnBed", holds: "underShirtAsleep",
        round: {
          after: NAP.asleep,
          every: NAP.every,
          steps: [
            { after: 0, effects: ["kimiZs"] },
            { after: NAP.hiccup, effects: ["dreamFlame"] },
            { after: NAP.hiccup + 0.35, holds: "underShirt" },
            { after: NAP.hiccup + 3.4 },
            { after: NAP.hiccup + 4.2, effects: ["kimiZs"] },
          ],
        },
        calm: { gesture: "napsCalmly", effects: ["kimiZs"] },
      },
    ],
    after: [{ at: "onPillow", gesture: "wakesUp", lasts: 1.1 }],
  },
} satisfies Record<KimiActionName, KimiLook>;

// --- Gags: the cloud, and Kimi home alone ---------------------------------------
// Little jokes, only for show (plans/2026-12-12-viewer-gags.md has them all).
// Whose turn it is for one: characters/gag-turns.ts, by the numbers in `GAGS`.

/**
 * Where a thing in the cloud is at one moment of an act, `at` seconds in.
 * `to` is measured from the cloud's floor between his feet ("set"), from the
 * claws of one hand, or from his neck ("head": then it tips with his head
 * too). `turn` is in degrees, the turn about its own upright axis first, so
 * a tilted dough still spins. `size` is its size each way ([1, 1, 1] is as
 * made, the default). `by` is how it gets there from the moment before:
 * gently (left out), slowing down as it goes "up", faster and faster as it
 * comes "down", "evenly", or at once ("jump").
 */
export interface CloudKey {
  readonly at: number;
  readonly on: "set" | "right" | "left" | "head";
  readonly to: Vec3;
  readonly turn?: Vec3;
  readonly size?: Vec3;
  readonly by?: "up" | "down" | "evenly" | "jump";
}

/** One thing he does in the cloud: his clip (it lasts `seconds`, as in build_mando.py), which face he has from when on, and where each thing is meanwhile. A thing left out isn't there. */
export interface CloudAct {
  readonly clip: ClipName;
  readonly seconds: number;
  readonly faces: readonly { readonly at: number; readonly face: MandoFaceName }[];
  readonly things: Readonly<Record<string, readonly CloudKey[]>>;
  /** Where he is on the stage meanwhile, if he doesn't just stand in its middle. Measured from its floor ("set"). */
  readonly him?: readonly CloudKey[];
}

/**
 * What's in the cloud during one of his actions away from home. For another
 * one, add it to `CLOUD_SCENES`, and its clips to blender/build_mando.py.
 */
export interface CloudScene {
  /** How big everything on the stage is (1: as at home), and how high its floor is. Left out: 1, with the floor out of sight under the cloud. */
  readonly stage?: { readonly size: number; readonly up: number };
  /** Which way he faces, in degrees (0: straight at us), unless the act says where he is. */
  readonly turned: number;
  /** What of him can't be seen here anyway, so it needn't be drawn (the bones in his file). */
  readonly hides?: readonly string[];
  /** What stands there throughout, measured from the cloud's floor between his feet. */
  readonly set: PartGroup;
  /** What he wears for it, each on one of his bones (the names in his file), measured from where that bone begins. */
  readonly wears: readonly { readonly on: string; readonly group: PartGroup }[];
  /** The things that move: their shapes. */
  readonly things: Readonly<Record<string, readonly Part[]>>;
  /** Which of those go along with him wherever he goes and turns: their "set" is measured from him. */
  readonly goWithHim?: readonly string[];
  /** Which of those are made of cloud: they take its colour, by day and at night. */
  readonly ofCloud?: readonly string[];
  /** What he does between gags, over and over. Every gag starts and ends in its first pose. */
  readonly plain: CloudAct;
  readonly gags: Readonly<Record<string, CloudAct>>;
}

const PIZZA = { dough: "#F6DFB4", flour: "#FFF6E3", crust: "#E0A860", sauce: "#E2553A", cheese: "#FFD56B", pepperoni: "#B93A28", card: "#F1E0C4", cardLine: "#E0603A", brick: "#C9785A", brickDark: "#8F4B3A", fire: "#FFB23E", counter: "#E3B583", counterTop: "#F5E3C8", hat: "#D93F36", hatDark: "#B8322B" };

/** One slice of pizza, its point towards -x, its middle at [x, z], and turned about the upright axis. `out` is how far its middle is from its point. */
function pizzaSlice(turn = 0, [x, z]: readonly [number, number] = [0, 0]): Part[] {
  const along = (far: number, aside = 0): [number, number] => {
    const angle = degrees(turn);
    return [x + far * Math.cos(angle) + aside * Math.sin(angle), z - far * Math.sin(angle) + aside * Math.cos(angle)];
  };
  const [tipX, tipZ] = along(-0.12);
  const [sauceX, sauceZ] = along(-0.1);
  const [crustX, crustZ] = along(0.115);
  return [
    { shape: "slice", radius: 0.24, height: 0.03, angle: 56, round: 0.012, at: [tipX, 0, tipZ], turn: [0, turn, 0], color: PIZZA.dough },
    { shape: "slice", radius: 0.2, height: 0.03, angle: 50, round: 0.012, at: [sauceX, 0.014, sauceZ], turn: [0, turn, 0], color: PIZZA.cheese },
    { shape: "capsule", radius: 0.026, length: 0.18, at: [crustX, 0.012, crustZ], turn: [90, turn, 0], color: PIZZA.crust },
    ...([[0.045, 0.045], [0.04, -0.05], [-0.03, 0]] as const).map(([far, aside]): Part => {
      const [px, pz] = along(far, aside);
      return { shape: "cylinder", radius: 0.026, height: 0.014, at: [px, 0.034, pz], color: PIZZA.pepperoni };
    }),
  ];
}
/** The middle of the slice that points `turn` degrees round, from the middle of the pizza. */
const sliceMiddle = (turn: number): [number, number] => [0.125 * Math.cos(degrees(turn)), -0.125 * Math.sin(degrees(turn))];
/** The two slices he takes: the two nearest us. */
const TAKEN = { first: -60, second: -120 };

/** A dough's floury side, so it's plain to see it spin. */
const DOUGH: readonly Part[] = [
  { shape: "cylinder", radius: 0.25, height: 0.05, at: [0, 0, 0], color: PIZZA.dough },
  { shape: "torus", radius: 0.215, tube: 0.032, at: [0, 0.008, 0], turn: [90, 0, 0], color: PIZZA.dough },
  ...([[0.1, 0.05, 0.055], [-0.06, 0.1, 0.04], [-0.07, -0.09, 0.05], [0.07, -0.1, 0.03]] as const).map(([x, z, radius]): Part => ({ shape: "sphere", radius, stretch: [1, 0.25, 1], at: [x, 0.024, z], color: PIZZA.flour })),
];
/** The same dough, hanging over his head: down over his eyes, but not his mouth. */
const DOUGH_ON_HEAD: readonly Part[] = [
  { shape: "sphere", radius: 0.34, stretch: [1, 0.58, 1.18], at: [0, 0.45, 0.05], color: PIZZA.dough },
  ...([[90, 0.37, 0.085], [52, 0.33, 0.1], [128, 0.31, 0.105], [12, 0.24, 0.11], [168, 0.31, 0.11], [215, 0.27, 0.1], [270, 0.24, 0.1], [325, 0.27, 0.1]] as const).map(([angle, up, radius]): Part => ({
    shape: "sphere",
    radius,
    stretch: [1.15, 1.25, 0.8],
    at: [0.26 * Math.cos(degrees(angle)), up, 0.05 + 0.31 * Math.sin(degrees(angle))],
    color: PIZZA.dough,
  })),
  ...([[0.1, 0.632, 0.12, 0.055], [-0.14, 0.6, 0.18, 0.045], [0.02, 0.575, 0.3, 0.04]] as const).map(([x, y, z, radius]): Part => ({ shape: "sphere", radius, stretch: [1, 0.4, 1], at: [x, y, z], color: PIZZA.flour })),
];

/** The pizza box, open towards us. */
const PIZZA_BOX: readonly Part[] = [
  { shape: "box", size: [0.46, 0.04, 0.4], round: 0.015, at: [0, 0, 0], color: PIZZA.card },
  ...[1, -1].map((side): Part => ({ shape: "box", size: [0.03, 0.07, 0.4], round: 0.012, at: [side * 0.225, 0.03, 0], color: PIZZA.card })),
  { shape: "box", size: [0.46, 0.07, 0.03], round: 0.012, at: [0, 0.03, 0.195], color: PIZZA.card },
  { shape: "box", size: [0.46, 0.36, 0.03], round: 0.012, at: [0, 0.19, -0.24], turn: [-16, 0, 0], color: PIZZA.card },
  { shape: "cylinder", radius: 0.1, height: 0.012, at: [0, 0.2, -0.222], turn: [74, 0, 0], color: PIZZA.cardLine },
];

/** The dough in his right claws, and how it goes up and comes down again in his plain toss. */
const IN_HAND: Vec3 = [0.01, 0.07, 0.02];
const HELD = { on: "right", to: IN_HAND, turn: vec3(16, 0, 0) } as const;
/** The dough spinning on one raised claw, tipped to us. */
const ON_CLAW = { on: "right", to: vec3(0, 0.08, 0.02) } as const;
/** The dough in both claws. */
const IN_BOTH = { on: "right", to: vec3(0.16, 0.07, 0.04), turn: vec3(16, 0, 0) } as const;
/** Under the counter, out of sight. */
const NONE: Vec3 = [0, 0, 0];
const PIZZA_AT: Vec3 = [-0.36, 0.71, 0.48];
const BOX_AT: Vec3 = [0.42, 0.71, 0.5];
const [firstX, firstZ] = sliceMiddle(TAKEN.first);
const [secondX, secondZ] = sliceMiddle(TAKEN.second);
/** From under the counter up onto it, and down again at the end. */
const onCounter = ([x, y, z]: Vec3): { readonly up: readonly CloudKey[]; readonly away: readonly CloudKey[] } => ({
  up: [
    { at: 0.55, on: "set", to: [x, y - 0.3, z - 0.15], size: NONE },
    { at: 0.6, on: "set", to: [x, y - 0.3, z - 0.15], by: "jump" },
    { at: 1, on: "set", to: [x, y, z] },
  ],
  away: [
    { at: 9.5, on: "set", to: [x, y, z] },
    { at: 10, on: "set", to: [x, y - 0.3, z - 0.15] },
    { at: 10.05, on: "set", to: [x, y - 0.3, z - 0.15], size: NONE, by: "jump" },
  ],
});
const [pizza, box] = [onCounter(PIZZA_AT), onCounter(BOX_AT)];
const firstSlice = onCounter([PIZZA_AT[0] + firstX, PIZZA_AT[1], PIZZA_AT[2] + firstZ]);
const secondSlice = onCounter([PIZZA_AT[0] + secondX, PIZZA_AT[1], PIZZA_AT[2] + secondZ]);
/** His cheeks, full. */
const CHEEKS = { on: "head", to: vec3(0, 0.125, 0.15) } as const;
/** A slice hanging out of his mouth, its crust down. */
const IN_MOUTH = { on: "head", turn: vec3(72, -90, 0) } as const;

// --- The pizza shop, a second helping ---
/** Which way he faces there, in degrees: a little to the home. */
const SHOP_TURNED = -4;
/** The dough as a poncho, measured from his neck: over his shoulders, with drips all round and a thick collar. */
const PONCHO: readonly Part[] = [
  { shape: "sphere", radius: 0.46, stretch: [1, 0.5, 0.8], at: [0, -0.03, 0.02], color: PIZZA.dough },
  ...Array.from({ length: 12 }, (_, index): Part => {
    const angle = degrees(index * 30);
    return { shape: "sphere", radius: 0.1 + (index % 2) * 0.02, stretch: [1, 1.05, 0.85], at: [0.4 * Math.cos(angle), -0.08, 0.02 + 0.31 * Math.sin(angle)], color: PIZZA.dough };
  }),
  { shape: "torus", radius: 0.19, tube: 0.055, at: [0, 0.14, 0.03], turn: [90, 0, 0], color: PIZZA.dough },
  ...([[0.2, 0.09, 0.28, 0.05], [-0.14, 0.06, 0.33, 0.06], [-0.32, 0.07, 0.15, 0.045], [0.05, -0.02, 0.39, 0.035]] as const).map(([x, y, z, radius]): Part => ({ shape: "sphere", radius, stretch: [1, 0.6, 0.6], at: [x, y, z], color: PIZZA.flour })),
];
/** The bubble at his nose as he sleeps, and the drops when it pops. */
const SNORE: readonly Part[] = [
  { shape: "sphere", radius: 0.1, at: [0, 0, 0], color: "#BFE6F2" },
  { shape: "sphere", radius: 0.022, at: [-0.04, 0.045, 0.078], color: "#FFFFFF" },
];
const DROPS: readonly Part[] = Array.from({ length: 8 }, (_, index): Part => ({ shape: "capsule", radius: 0.013, length: 0.035, at: [0.13 * Math.cos(degrees(index * 45)), 0.13 * Math.sin(degrees(index * 45)), 0], turn: [0, 0, index * 45 - 90], color: "#BFE6F2" }));
const SNORE_Z: readonly Part[] = [
  { shape: "capsule", radius: 0.018, length: 0.1, at: [0, 0.065, 0], turn: [0, 0, 90], color: "#3E8E9B" },
  { shape: "capsule", radius: 0.018, length: 0.15, at: [0, 0, 0], turn: [0, 0, -40], color: "#3E8E9B" },
  { shape: "capsule", radius: 0.018, length: 0.1, at: [0, -0.065, 0], turn: [0, 0, 90], color: "#3E8E9B" },
];

/** How far he steps to his left to stack the boxes, in metres. */
const BOX_PILE_STEP = 0.13;
/** His pile of boxes, beside him on the counter: three at a time, three times. */
const BOX_PILE = { boxes: 9, at: [0.56, 0.36] as const, from: 0.685, tall: 0.095, lifts: [0.5, 1.85, 3.2] as const };
const pileName = (index: number): string => `pile${index}`;
/** One of the boxes, every other one in the lighter card. */
const boxInPile = (index: number): readonly Part[] => [
  { shape: "box", size: [0.42, 0.088, 0.34], round: 0.018, at: [0, 0, 0], color: index % 2 ? "#F8ECD6" : PIZZA.card },
  { shape: "box", size: [0.2, 0.042, 0.02], round: 0.009, at: [0, 0, 0.167], color: PIZZA.cardLine },
];
/** How far it leans, in degrees, by when: to his left, away from him (+), or over him. It bends, as each box leans a little more than the one under it. */
const BOX_PILE_LEANS = [[4.3, 0], [4.55, 2], [4.8, 0], [5.3, 0], [6.4, 11], [7.2, 16], [7.9, -8], [8.75, 24], [9.15, 28]] as const;
function inPile(index: number, lean: number): Pick<CloudKey, "to" | "turn"> {
  let [x, y] = [BOX_PILE.at[0], BOX_PILE.from];
  for (let under = 0; under < index; under++) {
    const angle = degrees((lean * (under + 1)) / BOX_PILE.boxes);
    x += BOX_PILE.tall * Math.sin(angle);
    y += BOX_PILE.tall * Math.cos(angle);
  }
  return { to: [x, y + BOX_PILE.tall / 2, BOX_PILE.at[1]], turn: [0, ((index * 5) % 9) - 4, (-lean * (index + 1)) / BOX_PILE.boxes] };
}
/** A box's way: up from under the counter in his claws with two others, onto the pile, along as it leans, and off with the rest, over the side of the cloud. */
function pileKeys(index: number): readonly CloudKey[] {
  const from = BOX_PILE.lifts[Math.floor(index / 3)]!;
  const carried = { on: "right", to: vec3(0.2, (index < 6 ? -0.0525 : 0.0075) + (index % 3) * BOX_PILE.tall, 0) } as const;
  const last = inPile(index, 28);
  const falls = 9.15 + (BOX_PILE.boxes - index) * 0.045;
  return [
    { at: from, ...carried, size: NONE },
    { at: from + 0.06, ...carried, by: "jump" },
    { at: from + 0.8, ...carried },
    { at: from + 0.92, on: "set", ...inPile(index, 0) },
    ...BOX_PILE_LEANS.map(([at, lean]): CloudKey => ({ at, on: "set", ...inPile(index, lean) })),
    { at: falls, on: "set", ...last },
    { at: falls + 0.2, on: "set", to: [last.to[0] + 0.08, last.to[1] - 0.08, BOX_PILE.at[1]], turn: [0, 0, -50 - index * 4], by: "evenly" },
    { at: falls + 0.7, on: "set", to: [0.98 + index * 0.02, -0.5, BOX_PILE.at[1]], turn: [0, 0, -170 - index * 12], by: "down" },
    { at: falls + 0.71, on: "set", to: [0.98, -0.5, BOX_PILE.at[1]], size: NONE, by: "jump" },
  ];
}

/** The pizza he puts a face on: where its middle is, and how far it's tipped up to us. */
const FACE_PIZZA = { at: vec3(-0.3, 0.93, 0.44), tipped: 60 };
const FACE_COLORS = { olive: "#37313F", mozzarella: "#FFF8E8", onion: "#8A5CC9", pepper: "#4F9A4A", pineapple: "#F2B632", pineappleDark: "#D08A22", leaf: "#3F9A55" };
/** A place on it: to its left, and down from its middle as we see it. `off` is how far off its crust that is. */
const onFace = (x: number, down: number, off = 0.03): Vec3 => {
  const [sin, cos] = [Math.sin(degrees(FACE_PIZZA.tipped)), Math.cos(degrees(FACE_PIZZA.tipped))];
  return [FACE_PIZZA.at[0] + x, FACE_PIZZA.at[1] + off * cos - down * sin, FACE_PIZZA.at[2] + off * sin + down * cos];
};
const lower = ([x, y, z]: Vec3): Vec3 => [x, y - 0.45, z - 0.1];
const FACE_TURN = vec3(FACE_PIZZA.tipped, 0, 0);
const FACE_GOES = [9.75, 10.2] as const;
/** Something on the pizza goes back under the counter with it. */
const goesUnder = (to: Vec3): readonly CloudKey[] => [
  { at: FACE_GOES[0], on: "set", to, turn: FACE_TURN },
  { at: FACE_GOES[1], on: "set", to: lower(to), turn: FACE_TURN },
  { at: FACE_GOES[1] + 0.05, on: "set", to: lower(to), turn: FACE_TURN, size: NONE, by: "jump" },
];
/** What he takes in the tips of his claws at `from`, and puts on the pizza half a second later. */
const putOn = (from: number, to: Vec3): readonly CloudKey[] => [
  { at: from, on: "right", to: [0.01, -0.06, 0], turn: FACE_TURN, size: NONE },
  { at: from + 0.08, on: "right", to: [0.01, -0.06, 0], turn: FACE_TURN },
  { at: from + 0.4, on: "right", to: [0.01, -0.03, -0.045], turn: FACE_TURN },
  { at: from + 0.48, on: "set", to, turn: FACE_TURN },
  ...goesUnder(to),
];
const OLIVE_EYE: readonly Part[] = [
  { shape: "cylinder", radius: 0.05, height: 0.014, at: [0, 0, 0], color: FACE_COLORS.mozzarella },
  { shape: "sphere", radius: 0.036, stretch: [1, 0.6, 1], at: [0, 0.014, 0], color: FACE_COLORS.olive },
];
/** Where the pineapple stands: on top of the pizza's edge, like a hairdo. */
const ON_TOP_OF_FACE: Vec3 = [onFace(0, -0.26)[0], onFace(0, -0.26)[1] + 0.1, onFace(0, -0.26)[2]];
const IN_CLAW = { on: "right", to: vec3(0.11, 0.01, 0.03) } as const;

const PIZZA_SHOP_MORE_THINGS: Readonly<Record<string, readonly Part[]>> = {
  poncho: PONCHO,
  snore: SNORE,
  drops: DROPS,
  snoreZ: SNORE_Z,
  nextSnoreZ: SNORE_Z,
  ...Object.fromEntries(Array.from({ length: BOX_PILE.boxes }, (_, index) => [pileName(index), boxInPile(index)])),
  // Two slices of pepperoni are her cheeks already.
  facePizza: [
    { shape: "cylinder", radius: 0.26, height: 0.035, at: [0, 0, 0], color: PIZZA.dough },
    { shape: "torus", radius: 0.245, tube: 0.032, at: [0, 0.01, 0], turn: [90, 0, 0], color: PIZZA.crust },
    { shape: "cylinder", radius: 0.22, height: 0.03, at: [0, 0.012, 0], color: PIZZA.cheese },
    ...[1, -1].map((side): Part => ({ shape: "cylinder", radius: 0.036, height: 0.014, at: [side * 0.145, 0.03, 0.06], color: PIZZA.pepperoni })),
  ],
  oneEye: OLIVE_EYE,
  otherEye: OLIVE_EYE,
  // She's sure she's right, in strips of olive.
  mouth: ([[-0.036, -0.01, 115], [0, 0, 90], [0.036, -0.01, 65]] as const).map(([x, z, turn]): Part => ({ shape: "capsule", radius: 0.011, length: 0.03, at: [x, 0.005, z], turn: [90, 0, turn], color: FACE_COLORS.olive })),
  // Her two horns, of red onion, and a frown of green pepper.
  hornsAndBrows: [1, -1].flatMap((side): Part[] => [
    { shape: "capsule", radius: 0.026, length: 0.06, at: [side * 0.1, 0.005, -0.02], turn: [90, 0, side * 24], color: FACE_COLORS.onion },
    { shape: "capsule", radius: 0.012, length: 0.06, at: [side * 0.08, 0.018, 0.078], turn: [90, 0, side * 66], color: FACE_COLORS.pepper },
  ]),
  pineapple: [
    { shape: "sphere", radius: 0.095, stretch: [1, 1.2, 1], at: [0, 0, 0], color: FACE_COLORS.pineapple },
    ...[-0.06, 0, 0.06].flatMap((y, row) => [-50, 0, 50].map((turn): Part => {
      const [angle, out] = [degrees(turn + (row % 2) * 25), 0.093 * Math.sqrt(1 - (y / 0.114) ** 2)];
      return { shape: "sphere", radius: 0.013, at: [out * Math.sin(angle), y, out * Math.cos(angle)], color: FACE_COLORS.pineappleDark };
    })),
    ...([[0, 0, 0.11], [0.032, -34, 0.08], [-0.032, 34, 0.08], [0.055, -62, 0.05], [-0.055, 62, 0.05]] as const).map(([x, turn, length]): Part => ({ shape: "capsule", radius: 0.021, length, at: [x, 0.15 - Math.abs(x) * 0.4, 0], turn: [0, 0, turn], color: FACE_COLORS.leaf })),
  ],
};

/** The dough goes under the counter for a while, and is back in his claws before the end. */
const doughAway = (from: number, to: number, end: number): readonly CloudKey[] => [
  { at: 0, ...HELD },
  { at: from, ...HELD },
  { at: from + 0.05, ...HELD, size: NONE, by: "jump" },
  { at: to, ...HELD, by: "jump" },
  { at: end, ...HELD },
];
/** The dough on his claw, `size` times as wide, tipped to us, and turned so far. */
const wideOnClaw = (at: number, size: number, turned: number): CloudKey => ({ at, on: "right", to: [-0.02, 0.08 + (size - 1) * 0.06, 0.02 + (size - 1) * 0.16], turn: [34 + (size - 1) * 30, turned, 0], size: [size, 1, size], by: "evenly" });
/** His nose, and the bubble on it, `size` times as big. */
const atNose = (size: number): Pick<CloudKey, "on" | "to" | "size"> => ({ on: "head", to: [0.01, 0.14, 0.28 + 0.09 * size], size: [size, size, size] });
/** The dough goes up as he breathes in, and comes down as he breathes out. */
const slowToss = (from: number, high: number, turned: number): readonly CloudKey[] => [
  { at: from + 0.1, ...HELD, turn: [16, turned, 0] },
  { at: from + 0.3, ...HELD, turn: [16, turned, 0] },
  { at: from + 1, on: "set", to: [-0.4, high, 0.38], turn: [30, turned + 180, 0], by: "up" },
  { at: from + 1.75, ...HELD, turn: [16, turned + 360, 0], by: "down" },
];
const snoreFloatsUp = (from: number): readonly CloudKey[] => [
  { at: from, on: "set", to: [0.26, 1.42, 0.36], size: NONE },
  { at: from + 0.3, on: "set", to: [0.31, 1.52, 0.36], turn: [0, 0, -8] },
  { at: from + 1.1, on: "set", to: [0.45, 1.8, 0.36], turn: [0, 0, 8], size: [1.4, 1.4, 1.4], by: "evenly" },
  { at: from + 1.35, on: "set", to: [0.48, 1.88, 0.36], size: NONE, by: "evenly" },
];

const PIZZA_SHOP_MORE_GAGS: Readonly<Record<string, CloudAct>> = {
  // The dough gets wider with every spin, until it's wearing him like a poncho.
  doughPoncho: {
    clip: "wearDough",
    seconds: 10,
    faces: [
      { at: 0, face: "bored" },
      { at: 0.9, face: "smug" },
      { at: 2.3, face: "excited" },
      { at: 4.65, face: "bored" },
      { at: 7.05, face: "smug" },
      { at: 8.7, face: "bored" },
    ],
    things: {
      dough: [
        { at: 0, ...HELD },
        { at: 0.45, ...HELD },
        wideOnClaw(0.95, 1, 360),
        wideOnClaw(1.6, 1, 1080),
        wideOnClaw(1.8, 1.35, 1300),
        wideOnClaw(2.3, 1.35, 1840),
        wideOnClaw(2.5, 1.7, 2060),
        wideOnClaw(3, 1.7, 2600),
        // Both arms for it now, and up.
        { at: 3.4, on: "right", to: [0.34, 0.06, 0.16], turn: [74, 2880, 0], size: [1.9, 1, 1.9] },
        { at: 3.62, on: "right", to: [0.32, 0.1, 0.2], turn: [44, 2950, 0], size: [1.9, 1, 1.9] },
        { at: 4.05, on: "set", to: [0, 1.7, 0.2], turn: [14, 3240, 0], size: [2.2, 1, 2.2], by: "up" },
        { at: 4.3, on: "set", to: [0, 1.7, 0.12], turn: [6, 3420, 0], size: [2.2, 1, 2.2], by: "evenly" },
        { at: 4.66, on: "set", to: [0, 1.12, 0.02], turn: [0, 3600, 0], size: [2, 1, 1.8], by: "down" },
        { at: 4.67, on: "set", to: [0, 1.12, 0.02], size: NONE, by: "jump" },
        // Off over his head, and back into his claws.
        { at: 9.15, on: "right", to: IN_HAND, turn: [60, 0, 0], size: NONE, by: "jump" },
        { at: 9.3, on: "right", to: IN_HAND, turn: [50, 0, 0], size: [1.15, 1, 1.15] },
        { at: 9.6, ...HELD },
        { at: 10, ...HELD },
      ],
      poncho: [
        { at: 4.66, on: "set", to: [0, 0.97, 0.02], size: [1.15, 0.75, 1.15], by: "jump" },
        { at: 4.85, on: "set", to: [0, 0.9, 0.02], size: [0.95, 1.1, 0.95] },
        { at: 5.05, on: "set", to: [0, 0.905, 0] },
        { at: 6.9, on: "set", to: [0, 0.905, 0] },
        // It swings a little further than he turns.
        { at: 7.3, on: "set", to: [0, 0.915, 0], turn: [0, -36, 4], size: [1.06, 1, 1.06] },
        { at: 7.55, on: "set", to: [0, 0.905, 0], turn: [0, -24, 0] },
        { at: 7.8, on: "set", to: [0, 0.905, 0], turn: [0, -24, 0] },
        { at: 8.2, on: "set", to: [0, 0.915, 0], turn: [0, 36, -4], size: [1.06, 1, 1.06] },
        { at: 8.4, on: "set", to: [0, 0.905, 0], turn: [0, 24, 0] },
        { at: 8.6, on: "set", to: [0, 0.905, 0], turn: [0, 24, 0] },
        { at: 8.85, on: "set", to: [0, 0.98, 0.04], size: [0.95, 1, 0.95] },
        { at: 9.15, on: "set", to: [-0.06, 1.42, 0.12], size: [0.75, 0.9, 0.75] },
        { at: 9.28, on: "set", to: [-0.2, 1.42, 0.22], size: NONE, by: "evenly" },
      ],
    },
  },
  // He falls asleep on his claw, still tossing, and the dough keeps time with his snoring.
  tossingAsleep: {
    clip: "tossAsleep",
    seconds: 10.2,
    faces: [
      { at: 0, face: "bored" },
      { at: 1.2, face: "asleep" },
      { at: 7.7, face: "excited" },
      { at: 8.75, face: "guilty" },
      { at: 9.7, face: "bored" },
    ],
    things: {
      dough: [
        { at: 0, ...HELD },
        { at: 0.52, ...HELD },
        { at: 0.93, on: "set", to: [-0.4, 1.5, 0.38], turn: [30, 180, 0], by: "up" },
        { at: 1.34, ...HELD, turn: [16, 360, 0], by: "down" },
        ...slowToss(2.4, 1.6, 360),
        ...slowToss(4.4, 1.7, 720),
        // So deep a breath that it's gone from the picture for a moment.
        { at: 6.5, ...HELD, turn: [16, 1080, 0] },
        { at: 6.7, ...HELD, turn: [16, 1080, 0] },
        { at: 7.65, on: "set", to: [-0.38, 2.15, 0.38], turn: [30, 1350, 0], by: "up" },
        { at: 8.35, ...IN_BOTH, turn: [16, 1800, 0], by: "down" },
        { at: 9.5, ...IN_BOTH, turn: [16, 1800, 0] },
        { at: 10, ...HELD, turn: [16, 1800, 0] },
        { at: 10.2, ...HELD, turn: [16, 1800, 0] },
      ],
      snore: [
        { at: 2.2, ...atNose(0.1), size: NONE },
        ...[2.4, 4.4].flatMap((at): CloudKey[] => [
          { at, ...atNose(0.25) },
          { at: at + 1, ...atNose(1.1) },
          { at: at + 1.8, ...atNose(0.25) },
        ]),
        { at: 6.4, ...atNose(0.25) },
        { at: 7.4, ...atNose(1.8) },
        { at: 7.68, ...atNose(2) },
        { at: 7.69, ...atNose(2), size: NONE, by: "jump" },
      ],
      drops: [
        { at: 7.69, ...atNose(1.2) },
        { at: 7.95, ...atNose(2.2), by: "up" },
        { at: 8.05, ...atNose(2.4), size: NONE, by: "evenly" },
      ],
      snoreZ: snoreFloatsUp(3.3),
      nextSnoreZ: snoreFloatsUp(5.3),
    },
  },
  // He stacks the boxes, proud. It leans. So does he.
  leaningPile: {
    clip: "stackBoxes",
    seconds: 11.7,
    faces: [
      { at: 0, face: "bored" },
      { at: 4.5, face: "smug" },
      { at: 6.6, face: "excited" },
      { at: 9.95, face: "guilty" },
      { at: 11, face: "bored" },
    ],
    // A step over to the pile, and back.
    him: ([[0, 0], [0.5, 0], [1.25, BOX_PILE_STEP], [4, BOX_PILE_STEP], [4.6, 0]] as const).map(([at, x]): CloudKey => ({ at, on: "set", to: [x, 0, 0], turn: [0, SHOP_TURNED, 0] })),
    things: {
      dough: doughAway(0.45, 11.05, 11.7),
      ...Object.fromEntries(Array.from({ length: BOX_PILE.boxes }, (_, index) => [pileName(index), pileKeys(index)])),
    },
  },
  // Olives, one at a time, with great care: it's a face, and it's hers. Then a pineapple on top.
  pizzaWithHerFace: {
    clip: "pizzaFace",
    seconds: 11,
    faces: [
      { at: 0, face: "bored" },
      { at: 4.6, face: "smug" },
      { at: 6.2, face: "excited" },
      { at: 7.9, face: "smug" },
      { at: 10.2, face: "bored" },
    ],
    things: {
      dough: doughAway(0.45, 10.35, 11),
      facePizza: [
        { at: 0.6, on: "set", to: lower(FACE_PIZZA.at), turn: FACE_TURN },
        { at: 1, on: "set", to: FACE_PIZZA.at, turn: FACE_TURN },
        ...goesUnder(FACE_PIZZA.at),
      ],
      oneEye: putOn(1.35, onFace(0.085, -0.02)),
      otherEye: putOn(2.1, onFace(-0.085, -0.02)),
      mouth: putOn(2.85, onFace(0, 0.1)),
      hornsAndBrows: putOn(3.7, onFace(0, -0.16)),
      pineapple: [
        { at: 5.9, ...IN_CLAW, size: NONE },
        { at: 5.98, ...IN_CLAW, by: "jump" },
        { at: 7.2, ...IN_CLAW },
        { at: 7.38, on: "set", to: [ON_TOP_OF_FACE[0], ON_TOP_OF_FACE[1] - 0.01, ON_TOP_OF_FACE[2]], size: [1.12, 0.82, 1.12], by: "down" },
        { at: 7.55, on: "set", to: ON_TOP_OF_FACE, size: [0.94, 1.1, 0.94] },
        { at: 7.7, on: "set", to: ON_TOP_OF_FACE },
        { at: FACE_GOES[0], on: "set", to: ON_TOP_OF_FACE },
        { at: FACE_GOES[1], on: "set", to: lower(ON_TOP_OF_FACE) },
        { at: FACE_GOES[1] + 0.05, on: "set", to: lower(ON_TOP_OF_FACE), size: NONE, by: "jump" },
      ],
    },
  },
};

const PIZZA_SHOP: CloudScene = {
  // His legs are behind the counter.
  turned: SHOP_TURNED,
  hides: ["mixamorigLeftUpLeg", "mixamorigRightUpLeg"],
  set: {
    name: "pizzaShop",
    pivot: [0, 0, 0],
    parts: [
      { shape: "box", size: [1.5, 0.3, 0.46], round: 0.05, at: [0, 0.5, 0.49], color: PIZZA.counter },
      { shape: "box", size: [1.58, 0.06, 0.54], round: 0.028, at: [0, 0.655, 0.49], color: PIZZA.counterTop },
      // The oven, its fire glowing behind him.
      { shape: "sphere", radius: 0.44, stretch: [1, 0.98, 0.6], at: [-0.56, 0.78, -0.36], color: PIZZA.brick },
      { shape: "cylinder", radius: 0.06, height: 0.34, at: [-0.66, 1.26, -0.4], color: PIZZA.brick },
      { shape: "sphere", radius: 0.27, stretch: [1, 0.9, 0.3], at: [-0.56, 0.84, -0.13], color: PIZZA.brickDark },
      { shape: "sphere", radius: 0.22, stretch: [1, 0.85, 0.3], at: [-0.56, 0.81, -0.1], color: PIZZA.fire, glow: "#FF8A2A" },
      // Boxes ready to go.
      ...[0, 1, 2].map((index): Part => ({ shape: "box", size: [0.42, 0.075, 0.36], round: 0.02, at: [0.6 + (index % 2) * 0.03, 0.72 + index * 0.085, -0.3], turn: [0, index * 7 - 6, 0], color: index === 1 ? "#F8ECD6" : PIZZA.card })),
    ],
  },
  wears: [
    {
      on: "mixamorigHead",
      group: {
        name: "cap",
        pivot: [0, 0, 0],
        parts: [
          { shape: "sphere", radius: 0.245, stretch: [1, 0.72, 1], at: [0, 0.4, -0.015], color: PIZZA.hat },
          { shape: "torus", radius: 0.232, tube: 0.022, at: [0, 0.385, -0.012], turn: [84, 0, 0], color: PIZZA.hatDark },
          { shape: "sphere", radius: 0.18, stretch: [1, 0.14, 0.95], at: [0, 0.385, 0.2], color: PIZZA.hatDark },
          { shape: "sphere", radius: 0.07, stretch: [1, 1, 0.35], at: [0, 0.475, 0.205], color: "#F2C14E" },
        ],
      },
    },
    {
      // A cream bib that comes up out of his shirt, and its two straps.
      on: "mixamorigSpine1",
      group: {
        name: "apron",
        pivot: [0, 0, 0],
        parts: [
          { shape: "sphere", radius: 0.25, stretch: [0.86, 1.04, 0.86], at: [0, -0.02, 0.045], color: "#FFF6E6" },
          ...[1, -1].map((side): Part => ({ shape: "capsule", radius: 0.02, length: 0.17, at: [side * 0.125, 0.185, 0.115], turn: [-38, 0, side * -8], color: "#FFF6E6" })),
          { shape: "sphere", radius: 0.06, stretch: [1, 1, 0.3], at: [0, 0.06, 0.252], color: PIZZA.hat },
        ],
      },
    },
  ],
  things: {
    dough: DOUGH,
    doughOnHead: DOUGH_ON_HEAD,
    pizza: [0, 60, 120, 180].flatMap((turn) => pizzaSlice(turn, sliceMiddle(turn))),
    firstSlice: pizzaSlice(),
    secondSlice: pizzaSlice(),
    box: PIZZA_BOX,
    cheeks: [1, -1].map((side): Part => ({ shape: "sphere", radius: 0.085, at: [side * 0.125, 0, 0.02], color: MANDO_COLORS.face })),
    ...PIZZA_SHOP_MORE_THINGS,
  },
  // Chin in his claws, he tosses it without looking, and sighs.
  plain: {
    clip: "tossDough",
    seconds: 3.4,
    faces: [{ at: 0, face: "bored" }],
    things: {
      dough: [
        { at: 0, ...HELD },
        { at: 0.52, ...HELD },
        { at: 0.93, on: "set", to: [-0.4, 1.5, 0.38], turn: [30, 180, 0], by: "up" },
        { at: 1.34, ...HELD, turn: [16, 360, 0], by: "down" },
        { at: 3.4, ...HELD, turn: [16, 360, 0] },
      ],
    },
  },
  gags: {
    // The dough spins perfectly on one claw. He looks at us, smug. It lands on his head.
    spinningDough: {
      clip: "spinDough",
      seconds: 8,
      faces: [
        { at: 0, face: "bored" },
        { at: 2.5, face: "smug" },
        { at: 5.5, face: "bored" },
      ],
      things: {
        dough: [
          { at: 0, ...HELD },
          { at: 0.45, ...HELD },
          { at: 0.95, ...ON_CLAW, turn: [34, 360, 0] },
          { at: 3.5, ...ON_CLAW, turn: [34, 3240, 0], by: "evenly" },
          // It slows, wobbles and creeps towards his head, while he looks at us.
          { at: 3.75, on: "right", to: [0.05, 0.1, 0.02], turn: [30, 3440, 16], by: "evenly" },
          { at: 4, on: "right", to: [0.11, 0.13, 0.02], turn: [38, 3580, -14], by: "evenly" },
          { at: 4.25, on: "right", to: [0.2, 0.2, 0], turn: [24, 3680, -22], by: "evenly" },
          { at: 4.42, on: "head", to: [-0.08, 0.84, 0], turn: [8, 3720, -10], by: "up" },
          { at: 4.65, on: "head", to: [0, 0.6, 0.02], turn: [0, 3740, 0], by: "down" },
          { at: 4.66, on: "head", to: [0, 0.6, 0.02], size: NONE, by: "jump" },
          // Off his head, and back into his claws.
          { at: 6.7, on: "right", to: IN_HAND, turn: [60, 0, 0], size: NONE, by: "jump" },
          { at: 6.95, on: "right", to: IN_HAND, turn: [60, 0, 0], size: [0.9, 1, 0.9] },
          { at: 7.4, ...HELD },
          { at: 8, ...HELD },
        ],
        doughOnHead: [
          { at: 4.65, on: "head", to: [0, 0, 0], size: [1.15, 0.8, 1.15], by: "jump" },
          { at: 4.82, on: "head", to: [0, 0, 0], size: [0.97, 1.06, 0.97] },
          { at: 5, on: "head", to: [0, 0, 0] },
          { at: 6.5, on: "head", to: [0, -0.02, 0] },
          { at: 6.85, on: "head", to: [-0.14, 0.12, 0.16], size: [0.7, 0.7, 0.7] },
          { at: 6.95, on: "head", to: [-0.18, 0.1, 0.2], size: NONE, by: "evenly" },
        ],
      },
    },
    // Up it goes. It doesn't come down.
    doughNeverLands: {
      clip: "throwDough",
      seconds: 8.4,
      faces: [{ at: 0, face: "bored" }],
      things: {
        dough: [
          { at: 0, ...HELD },
          { at: 0.45, ...IN_BOTH },
          { at: 1, ...IN_BOTH },
          { at: 1.45, on: "set", to: [0, 4, 0.2], turn: [30, 300, 0], by: "evenly" },
          { at: 1.46, on: "set", to: [0, 4, 0.2], size: NONE, by: "jump" },
          // The next one.
          { at: 7.1, on: "right", to: IN_HAND, size: NONE, by: "jump" },
          { at: 7.15, ...HELD, by: "jump" },
          { at: 8.4, ...HELD },
        ],
      },
    },
    // One slice for the box, one for him. Nobody saw.
    oneForMe: {
      clip: "stealSlice",
      seconds: 10.8,
      faces: [
        { at: 0, face: "bored" },
        { at: 2.4, face: "smug" },
        { at: 3.6, face: "guilty" },
        { at: 5.5, face: "smug" },
        { at: 7.5, face: "guilty" },
        { at: 9.45, face: "smug" },
        { at: 10.4, face: "bored" },
      ],
      things: {
        dough: [
          { at: 0, ...HELD },
          { at: 0.5, ...HELD },
          { at: 0.55, ...HELD, size: NONE, by: "jump" },
          { at: 10.05, ...HELD, by: "jump" },
          { at: 10.8, ...HELD },
        ],
        pizza: [...pizza.up, ...pizza.away],
        box: [...box.up, ...box.away],
        firstSlice: [
          ...firstSlice.up.map((key) => ({ ...key, turn: vec3(0, TAKEN.first, 0) })),
          { at: 1.4, on: "set", to: [PIZZA_AT[0] + firstX, PIZZA_AT[1], PIZZA_AT[2] + firstZ], turn: [0, TAKEN.first, 0] },
          { at: 1.65, on: "right", to: [0.03, 0, 0.1], turn: [58, -90, 0] },
          { at: 2.1, on: "right", to: [0.03, 0, 0.1], turn: [58, -90, 0] },
          { at: 2.35, on: "set", to: [BOX_AT[0] - 0.02, BOX_AT[1] + 0.045, BOX_AT[2]], turn: [0, -90, 0], by: "down" },
          { at: 9.5, on: "set", to: [BOX_AT[0] - 0.02, BOX_AT[1] + 0.045, BOX_AT[2]], turn: [0, -90, 0] },
          { at: 10, on: "set", to: [BOX_AT[0] - 0.02, BOX_AT[1] - 0.25, BOX_AT[2]], turn: [0, -90, 0] },
          { at: 10.05, on: "set", to: [BOX_AT[0] - 0.02, BOX_AT[1] - 0.25, BOX_AT[2]], size: NONE, by: "jump" },
        ],
        secondSlice: [
          ...secondSlice.up.map((key) => ({ ...key, turn: vec3(0, TAKEN.second, 0) })),
          { at: 3.1, on: "set", to: [PIZZA_AT[0] + secondX, PIZZA_AT[1], PIZZA_AT[2] + secondZ], turn: [0, TAKEN.second, 0] },
          { at: 3.35, on: "right", to: [0.03, 0, 0.1], turn: [62, -90, 0] },
          { at: 5.28, on: "right", to: [0.03, 0, 0.1], turn: [62, -90, 0] },
          { at: 5.48, ...IN_MOUTH, to: [0, 0.01, 0.31], by: "evenly" },
          { at: 5.7, ...IN_MOUTH, to: [0, 0.01, 0.31] },
          { at: 6, ...IN_MOUTH, to: [0, 0.04, 0.29], size: [0.85, 0.9, 0.9] },
          { at: 6.4, ...IN_MOUTH, to: [0, 0.04, 0.29], size: [0.85, 0.9, 0.9] },
          { at: 6.7, ...IN_MOUTH, to: [0, 0.06, 0.28], size: [0.7, 0.9, 0.8] },
          { at: 8.6, ...IN_MOUTH, to: [0, 0.06, 0.28], size: [0.7, 0.9, 0.8] },
          { at: 8.95, ...IN_MOUTH, to: [0, 0.12, 0.24], size: [0.1, 0.4, 0.3] },
          { at: 9, ...IN_MOUTH, to: [0, 0.12, 0.2], size: NONE, by: "jump" },
        ],
        cheeks: [
          { at: 5.4, ...CHEEKS, size: NONE },
          { at: 5.6, ...CHEEKS },
          ...[5.8, 6.45].flatMap((at): CloudKey[] => [
            { at, ...CHEEKS, size: [1.05, 0.8, 1] },
            { at: at + 0.3, ...CHEEKS, size: [1.1, 1.1, 1.1] },
          ]),
          { at: 7.1, ...CHEEKS, size: [1.08, 1.05, 1.05] },
          { at: 8.6, ...CHEEKS, size: [1.08, 1.05, 1.05] },
          { at: 8.9, ...CHEEKS, size: [1, 0.75, 1] },
          { at: 9.2, ...CHEEKS, size: [1.1, 1.1, 1.1] },
          { at: 9.45, ...CHEEKS, size: NONE },
        ],
      },
    },
    ...PIZZA_SHOP_MORE_GAGS,
  },
};

// --- The supermarket: the cloud while he's out shopping -------------------------
const MARKET = {
  shelf: "#E9D3B4", shelfEdge: "#D9B98F", tiles: "#F3E7D6", wire: "#9DB4C0", handle: "#D93F36", wheel: "#4B4350", hub: "#F2C14E",
  teal: "#6FB7B0", mint: "#A9D6B5", pink: "#EBA6A0", lilac: "#B9A7DB", cream: "#FFF3DF", yellow: "#F6CF63", red: "#D9564A", green: "#7DB86B", leaf: "#4FA37A", blue: "#7FA8D9", bread: "#DDA35F", paper: "#FFFFFF",
};
/** Where he stands pushing his trolley, and which way he goes: to the right, turned a little to us. The trolley is in front of him. */
const IN_AISLE = { to: vec3(-0.5, 0, 0.36), turned: 64 };
/** The middle of the trolley, measured from him, and the wheel with ideas of its own: at its front, on our side. */
const TROLLEY_MIDDLE = 0.78;
const BAD_WHEEL: Vec3 = [-0.23, 0, 1.03];

/** The shelves' goods slide past behind him: one set of them every `gap` metres. They come and go behind the puffs at the cloud's sides, `edge` from the middle, over `fades` metres. */
const GOODS = { gap: 0.5, sets: 8, first: -1, edge: 1.14, fades: 0.16, z: -0.31 };
const goodsName = (index: number): string => `goods${index}`;
/**
 * The goods' way through an act: `way` is how many metres he has gone by when.
 * By the end that has to be a whole number of sets, so the act after it
 * begins with the shelves as they are.
 */
function goodsPast(way: readonly (readonly [at: number, metres: number])[]): Record<string, readonly CloudKey[]> {
  const { gap, sets, first, edge, fades, z } = GOODS;
  return Object.fromEntries(
    Array.from({ length: sets }, (_, index) => {
      const start = first + index * gap;
      const times = new Set(way.map(([at]) => at));
      way.slice(1).forEach(([to, after], leg) => {
        const [from, before] = way[leg]!;
        // Also the moments it begins and ends to grow or shrink.
        for (const place of [edge, edge - fades, fades - edge, -edge]) {
          const share = (start - place - before) / (after - before);
          if (share > 0 && share < 1) times.add(from + share * (to - from));
        }
      });
      const keys = [...times].toSorted((one, other) => one - other).map((at): CloudKey => {
        const leg = Math.max(1, way.findIndex(([to]) => to >= at));
        const [[from, before], [to, after]] = [way[leg - 1]!, way[leg]!];
        const x = start - (before + ((at - from) / (to - from)) * (after - before));
        const size = Math.min(1, Math.max(0, (edge - Math.abs(x)) / fades));
        return { at, on: "set", to: [x, 0, z], size: [size, 1, size], by: "evenly" };
      });
      return [goodsName(index), keys];
    }),
  );
}
/** One set of goods, on its three shelves. */
const GOODS_SET: readonly Part[] = [
  // Below: big bottles of something blue, and paper.
  ...[-0.17, -0.05].flatMap((x): Part[] => [
    { shape: "capsule", radius: 0.05, length: 0.14, at: [x, 0.27, 0], color: MARKET.blue },
    { shape: "cylinder", radius: 0.026, height: 0.05, at: [x, 0.42, 0], color: MARKET.cream },
  ]),
  ...([[0.08, 0.22], [0.18, 0.22], [0.13, 0.35]] as const).map(([x, y]): Part => ({ shape: "cylinder", radius: 0.052, height: 0.12, at: [x, y, 0], color: MARKET.paper })),
  // In the middle: tins, and a melon.
  ...([[-0.18, 0.7], [-0.07, 0.7], [-0.125, 0.83]] as const).flatMap(([x, y]): Part[] => [
    { shape: "cylinder", radius: 0.05, height: 0.125, at: [x, y, 0], color: MARKET.teal },
    { shape: "cylinder", radius: 0.0515, height: 0.05, at: [x, y, 0], color: MARKET.cream },
  ]),
  { shape: "sphere", radius: 0.1, stretch: [1, 0.95, 0.9], at: [0.12, 0.74, 0], color: MARKET.mint },
  // On top: boxes, and a jar.
  { shape: "box", size: [0.14, 0.24, 0.08], round: 0.015, at: [-0.16, 1.24, 0], color: MARKET.pink },
  { shape: "box", size: [0.12, 0.19, 0.08], round: 0.015, at: [-0.01, 1.215, 0], turn: [0, 8, 0], color: MARKET.lilac },
  { shape: "cylinder", radius: 0.05, height: 0.13, at: [0.14, 1.185, 0], color: MARKET.yellow },
  { shape: "cylinder", radius: 0.053, height: 0.03, at: [0.14, 1.26, 0], color: MARKET.red },
];

const bar = (size: Vec3, at: Vec3): Part => ({ shape: "box", size, round: 0.011, at, color: MARKET.wire });
/** The trolley: a basket of thick wire on wheels, a red handle, and a bar between its back wheels. Measured from him, pushing it. */
const TROLLEY: readonly Part[] = [
  { shape: "capsule", radius: 0.03, length: 0.5, at: [0, 0.79, 0.42], turn: [0, 0, 90], color: MARKET.handle },
  ...[1, -1].flatMap((side): Part[] => [
    bar([0.03, 0.66, 0.03], [side * 0.26, 0.46, 0.45]),
    bar([0.03, 0.03, 0.66], [side * 0.23, 0.14, 0.75]),
    ...[0.46, 0.57, 0.68, 0.79].map((y) => bar([0.024, 0.024, 0.66], [side * 0.28, y, 0.8])),
    ...[0.5, 0.65, 0.8, 0.95, 1.1].map((z) => bar([0.02, 0.35, 0.02], [side * 0.28, 0.62, z])),
  ]),
  ...[0.46, 0.57, 0.68, 0.79].flatMap((y) => [0.48, 1.12].map((z) => bar([0.56, 0.024, 0.024], [0, y, z]))),
  ...[-0.15, 0, 0.15].map((x) => bar([0.02, 0.35, 0.02], [x, 0.62, 1.12])),
  bar([0.56, 0.03, 0.64], [0, 0.44, 0.8]),
  { shape: "box", size: [0.5, 0.035, 0.09], round: 0.015, at: [0, 0.15, 0.4], color: MARKET.wire },
  // Three good wheels.
  ...([[0.23, 0.48], [-0.23, 0.48], [0.23, 1.03]] as const).map(([x, z]): Part => ({ shape: "cylinder", radius: 0.06, height: 0.045, at: [x, 0.06, z], turn: [0, 0, 90], color: MARKET.wheel })),
];
/** The fourth, measured from where it's fixed. */
const WHEEL: readonly Part[] = [
  { shape: "cylinder", radius: 0.085, height: 0.06, at: [0, 0.085, -0.02], turn: [0, 0, 90], color: MARKET.wheel },
  { shape: "cylinder", radius: 0.04, height: 0.068, at: [0, 0.085, -0.02], turn: [0, 0, 90], color: MARKET.hub },
];
/** What he has bought so far. */
const BOUGHT: readonly Part[] = [
  { shape: "box", size: [0.2, 0.34, 0.12], round: 0.04, at: [-0.12, 0.72, 0.64], turn: [0, 20, 8], color: MARKET.yellow },
  { shape: "sphere", radius: 0.11, at: [0.12, 0.8, 0.7], color: MARKET.green },
  { shape: "capsule", radius: 0.045, length: 0.36, at: [0.02, 0.88, 0.95], turn: [-30, 0, 18], color: MARKET.bread },
  ...([[-0.14, 0.9], [-0.14, 1.02]] as const).map(([x, z]): Part => ({ shape: "cylinder", radius: 0.065, height: 0.13, at: [x, 0.83, z], color: MARKET.paper })),
  { shape: "box", size: [0.46, 0.22, 0.52], round: 0.03, at: [0, 0.57, 0.8], color: MARKET.pink },
];
/** Far too much. It hides all of him but his slippers. */
const PILE: readonly Part[] = [
  { shape: "box", size: [0.5, 0.3, 0.58], round: 0.03, at: [0, 0.6, 0.8], color: MARKET.pink },
  // Boxes and sacks, wider than the trolley.
  { shape: "box", size: [0.36, 0.28, 0.4], round: 0.03, at: [-0.18, 0.9, 0.82], turn: [0, 6, 2], color: MARKET.yellow },
  { shape: "box", size: [0.4, 0.27, 0.4], round: 0.07, at: [0.21, 0.89, 0.82], turn: [0, -8, -2], color: MARKET.lilac },
  { shape: "sphere", radius: 0.165, stretch: [1, 0.95, 1], at: [-0.19, 1.18, 0.84], color: MARKET.green },
  { shape: "box", size: [0.4, 0.25, 0.36], round: 0.03, at: [0.17, 1.14, 0.8], turn: [0, 10, 3], color: MARKET.teal },
  ...([[-0.15, 1.37], [0.01, 1.35], [-0.07, 1.5]] as const).flatMap(([x, y]): Part[] => [
    { shape: "cylinder", radius: 0.085, height: 0.19, at: [x, y, 0.82], turn: [90, 0, 0], color: MARKET.paper },
    { shape: "cylinder", radius: 0.03, height: 0.196, at: [x, y, 0.82], turn: [90, 0, 0], color: MARKET.bread },
  ]),
  { shape: "box", size: [0.22, 0.32, 0.14], round: 0.02, at: [0.22, 1.42, 0.82], turn: [0, -12, -6], color: MARKET.red },
  { shape: "box", size: [0.14, 0.11, 0.145], round: 0.02, at: [0.22, 1.44, 0.825], turn: [0, -12, -6], color: MARKET.cream },
  { shape: "capsule", radius: 0.045, length: 0.36, at: [0.4, 1.14, 0.9], turn: [0, 0, -14], color: MARKET.bread },
  // A paper bag at the back: no gap to see him through.
  { shape: "box", size: [0.5, 0.62, 0.16], round: 0.03, at: [0, 1.22, 0.64], color: MARKET.shelfEdge },
];
/** Where the apple lies on it, seen from him, once it has landed. */
const ON_TOP: Vec3 = [-0.07, 1.66, 0.82];
const APPLE: readonly Part[] = [
  { shape: "sphere", radius: 0.085, stretch: [1, 0.92, 1], at: [0, 0, 0], color: MARKET.red },
  { shape: "capsule", radius: 0.012, length: 0.04, at: [0, 0.095, 0], color: MANDO_COLORS.nose },
  { shape: "sphere", radius: 0.035, stretch: [1, 0.35, 0.6], at: [0.04, 0.1, 0], color: MARKET.leaf },
];
/** A snail, on its way to the right. */
const SNAIL: readonly Part[] = [
  { shape: "capsule", radius: 0.045, length: 0.24, at: [0.02, 0.045, 0], turn: [0, 0, 90], color: "#F3D9A4" },
  { shape: "capsule", radius: 0.04, length: 0.1, at: [0.16, 0.11, 0], turn: [0, 0, -18], color: "#F3D9A4" },
  ...[0.04, -0.04].flatMap((z): Part[] => [
    { shape: "capsule", radius: 0.011, length: 0.08, at: [0.2, 0.21, z], turn: [0, 0, -14], color: "#F3D9A4" },
    { shape: "sphere", radius: 0.024, at: [0.21, 0.26, z], color: MANDO_COLORS.nose },
  ]),
  { shape: "sphere", radius: 0.12, stretch: [1, 1, 0.6], at: [-0.03, 0.17, 0], color: MARKET.lilac },
  { shape: "torus", radius: 0.068, tube: 0.018, at: [-0.03, 0.17, 0.062], color: MARKET.cream },
  { shape: "sphere", radius: 0.026, at: [-0.03, 0.17, 0.078], color: MARKET.cream },
];
/** The cloud's own edge: puffs along the front of the floor, and up both sides, over the ends of the shelves. */
const RIM: readonly Part[] = (
  [
    [-0.35, -0.2, 1.4, 0.2], [-0.02, -0.2, 1.4, 0.23], [0.34, -0.2, 1.4, 0.2], [0.66, -0.2, 1.4, 0.24], [0.96, -0.12, 1.4, 0.26], [1.28, 0.02, 1.35, 0.38],
    [-1.3, 0.35, 0, 0.33], [-1.32, 0.8, -0.05, 0.36], [-1.22, 1.26, -0.12, 0.31], [1.16, 0.46, 0, 0.26], [1.12, 0.84, -0.05, 0.27], [1.08, 1.24, -0.12, 0.27],
  ] as const
).map(([x, y, z, radius]): Part => ({ shape: "sphere", radius, at: [x, y, z], color: "#FFFFFF" }));
const SNAIL_WAY = { z: 1.1, size: vec3(1.3, 1.3, 1.3) };
/** A puff of the cloud itself, big enough to change everything behind. */
const COVER: readonly Part[] = ([[0, 0, 0, 0.72], [-0.5, 0.28, -0.1, 0.5], [0.5, 0.3, -0.1, 0.48], [-0.48, -0.42, -0.1, 0.46], [0.5, -0.4, -0.1, 0.48], [0.02, 0.62, -0.1, 0.46]] as const).map(
  ([x, y, z, radius]): Part => ({ shape: "sphere", radius, stretch: [1, 1, 0.5], at: [x, y, z], color: "#FFFFFF" }),
);
const COVERS: Vec3 = [0, 0.8, 1.7];
/** It comes at `at`, hides everything 0.35 s later, for a moment, and is gone again 0.4 s after that. */
const cover = (at: number): CloudKey[] => [
  { at, on: "set", to: COVERS, size: [0, 0, 0] },
  { at: at + 0.35, on: "set", to: COVERS, by: "up" },
  { at: at + 0.5, on: "set", to: COVERS, size: [1.03, 1.03, 1.03] },
  { at: at + 0.9, on: "set", to: COVERS, size: [0, 0, 0], by: "down" },
];

/** A spot on the floor plan of something at `to` from him, when he stands at `him` facing `turned`. */
const fromHim = ([x, , z]: Vec3, to: readonly [x: number, z: number], turned: number): Vec3 => {
  const [sin, cos] = [Math.sin(degrees(turned)), Math.cos(degrees(turned))];
  return [x + to[0] * cos + to[1] * sin, 0, z - to[0] * sin + to[1] * cos];
};
const ahead = (metres: number): CloudKey => ({ at: 0, on: "set", to: fromHim(IN_AISLE.to, [0, metres], IN_AISLE.turned), turn: [0, IN_AISLE.turned, 0] });
/** Round and round, once for each [from, to] in seconds: him behind the trolley all the way, and both round a point between them. Towards us first, so his face is seen. */
const PIVOT_AHEAD = 0.5;
const PIVOT = fromHim(IN_AISLE.to, [0, PIVOT_AHEAD], IN_AISLE.turned);
const STEPS_ROUND = 18;
const roundAndRound = (laps: readonly (readonly [from: number, to: number])[]): CloudKey[] => [
  ahead(0),
  ...laps.flatMap(([from, to], lap) =>
    Array.from({ length: STEPS_ROUND + 1 }, (_, step): CloudKey => {
      const turned = IN_AISLE.turned - 360 * (lap + step / STEPS_ROUND);
      return { at: from + ((to - from) * step) / STEPS_ROUND, on: "set", to: fromHim(PIVOT, [0, -PIVOT_AHEAD], turned), turn: [0, turned, 0], by: "evenly" };
    }),
  ),
];
/** The same for the trolley alone, seen from him. `part` is where on it a thing is, and `own` how far that has turned by itself by then, in degrees. */
const trolleyAlone = ([from, to]: readonly [number, number], part: Vec3 = [0, 0, 0], own: (at: number) => number = () => 0): CloudKey[] =>
  Array.from({ length: STEPS_ROUND + 1 }, (_, step): CloudKey => {
    const at = from + ((to - from) * step) / STEPS_ROUND;
    const turned = (-360 * step) / STEPS_ROUND;
    return { at, on: "set", to: fromHim([0, 0, TROLLEY_MIDDLE], [part[0], part[2] - TROLLEY_MIDDLE], turned), turn: [0, turned + own(at), 0], by: "evenly" };
  });

const STILL: readonly CloudKey[] = [{ at: 0, on: "set", to: [0, 0, 0] }];
const WHEEL_STILL: readonly CloudKey[] = [{ at: 0, on: "set", to: BAD_WHEEL }];
/** What's the same all through an act, unless it says otherwise. */
const WITH_TROLLEY = { trolley: STILL, bought: STILL, wheel: WHEEL_STILL, rim: STILL };
/** When he goes round, pushing, and when the trolley does alone. */
const LAPS = { his: [[1.1, 3.6], [5.1, 7]], alone: [7.2, 9.35] } as const;
/** How far the wheel has turned by itself by `at`: it spins as he pushes, and it doesn't stop when he does. Whole turns by the end. */
const wheelSpin = (at: number): number => 360 * Math.round(at * 1.5);
const PILE_FROM = 0.95;
const PILE_TO = 9.75;
/** Where he is with it: as it comes out of the puff, where he stops, and where the next puff takes him. */
const PILE_WAY: readonly [Vec3, Vec3, Vec3] = [[0.04, 0, 0.14], [0.27, 0, 0.2], [0.32, 0, 0.2]];
/** The apple on top, where he stands with the pile by then. */
const onTop = (way: Vec3, up = 0): Vec3 => [way[0] + ON_TOP[0], ON_TOP[1] + up, way[2] + ON_TOP[2]];

// --- The supermarket, a second helping ---
/** Where he stops to look at something: turned more to us, the trolley still in front of him. */
const STOPS = { to: vec3(-0.34, 0, 0.2), turned: 30 };
/** He stops there between `from` and `until`. */
const stopsBetween = (from: number, until: number): readonly CloudKey[] => [
  ahead(0),
  ...([[from - 0.6, IN_AISLE], [from, STOPS], [until, STOPS], [until + 0.8, IN_AISLE]] as const).map(([at, { to, turned }]): CloudKey => ({ at, on: "set", to, turn: [0, turned, 0] })),
];
/** A place measured from him as he stands there: where that is in the shop. */
const fromThere = ([x, y, z]: Vec3): Vec3 => {
  const [placeX, , placeZ] = fromHim(STOPS.to, [x, z], STOPS.turned);
  return [placeX, y, placeZ];
};
/** The same for how far something is from his claws. */
const offClaws = ([x, y, z]: Vec3): Vec3 => {
  const [offX, , offZ] = fromHim([0, 0, 0], [x, z], STOPS.turned);
  return [offX, y, offZ];
};
const THERE_TURN = vec3(0, STOPS.turned, 0);

const LETTUCE: readonly Part[] = [
  { shape: "sphere", radius: 0.12, at: [0, 0, 0], color: "#A9D57C" },
  ...Array.from({ length: 10 }, (_, index): Part => {
    const angle = degrees(index * 72 + (index < 5 ? 0 : 36));
    return { shape: "sphere", radius: 0.085, stretch: [1, index < 5 ? 0.9 : 0.7, 1], at: [0.085 * Math.cos(angle), index < 5 ? -0.035 : 0.045, 0.085 * Math.sin(angle)], color: index < 5 ? MARKET.green : "#93C96C" };
  }),
];
/** A big bag of crisps, standing up, with a crisp on it. */
const CRISPS: readonly Part[] = [
  { shape: "box", size: [0.3, 0.34, 0.13], round: 0.06, at: [0, 0, 0], color: MARKET.red },
  ...[1, -1].map((side): Part => ({ shape: "box", size: [0.3, 0.04, 0.025], round: 0.01, at: [0, side * 0.178, 0], color: MARKET.yellow })),
  { shape: "sphere", radius: 0.09, stretch: [1.1, 0.8, 0.3], at: [0, 0, 0.06], color: MARKET.yellow },
];
const MELON: readonly Part[] = [
  { shape: "sphere", radius: 0.155, at: [0, 0, 0], color: "#9CCF7E" },
  ...[0, 45, 90, 135].map((turn): Part => ({ shape: "torus", radius: 0.148, tube: 0.014, at: [0, 0, 0], turn: [0, turn, 0], color: MARKET.leaf })),
  { shape: "capsule", radius: 0.012, length: 0.04, at: [0, 0.165, 0], color: MARKET.bread },
];
/** A pyramid of tins on a low table: `rows` of them, the lowest one the longest. He takes the first of that one. */
const TINS = { rows: 4, first: vec3(-0.04, 0.405, 0.5), wide: 0.205, tall: 0.2 };
const TIN_PLACES = Array.from({ length: TINS.rows }, (_, row) => Array.from({ length: TINS.rows - row }, (_, place) => ({ row, place }))).flat();
const tinName = (index: number): string => `tin${index}`;
const tin = (index: number): readonly Part[] => [
  { shape: "cylinder", radius: 0.095, height: 0.19, at: [0, 0, 0], color: index % 2 ? MARKET.teal : MARKET.red },
  { shape: "cylinder", radius: 0.098, height: 0.08, at: [0, 0, 0], color: MARKET.cream },
];
/** When the puff has hidden everything: the table is there, or gone. */
const TINS_FROM = 0.9;
const TINS_TO = 10.6;
/** One of the tins that stay: it sways as the first one goes, the more the higher it is, and then holds. Until he breathes out. */
function tinKeys(index: number): readonly CloudKey[] {
  const { row, place } = TIN_PLACES[index]!;
  const { first, wide, tall } = TINS;
  const at = (aside = 0): Vec3 => [first[0] + (place + row / 2) * wide + aside * row, first[1] + row * tall, first[2]];
  const falls = 6.5 + row * 0.05 + place * 0.04;
  // Each has its own place on the floor to come down, and rolls on from there.
  const spread = (index * 5) % 9;
  const down: Vec3 = [-0.12 + spread * 0.105, 0.095, 0.82 + (spread % 3) * 0.13];
  const rolls = spread < 4 ? -0.12 : 0.16;
  const lying = (spin: number): Vec3 => [90, spin, 0];
  return [
    { at: TINS_FROM, on: "set", to: at() },
    ...([[3.35, 0], [3.5, 0.022], [3.7, -0.026], [3.9, 0.016], [4.1, -0.01], [4.3, 0], [6.4, 0]] as const).map(([when, aside]): CloudKey => ({ at: when, on: "set", to: at(aside) })),
    { at: falls, on: "set", to: at(-0.03) },
    { at: falls + 0.12, on: "set", to: [at()[0], at()[1] + 0.03, 0.72], turn: [40, 0, 0], by: "evenly" },
    { at: falls + 0.4, on: "set", to: down, turn: lying(0), by: "down" },
    { at: falls + 0.52, on: "set", to: [down[0] + rolls * 0.2, 0.2, down[2]], turn: lying(rolls * 200), by: "up" },
    { at: falls + 0.64, on: "set", to: [down[0] + rolls * 0.4, 0.095, down[2]], turn: lying(rolls * 400), by: "down" },
    { at: falls + 1.5, on: "set", to: [down[0] + rolls, 0.095, down[2]], turn: lying(rolls * 800), by: "up" },
    { at: TINS_TO, on: "set", to: [down[0] + rolls, 0.095, down[2]], turn: lying(rolls * 800) },
    { at: TINS_TO + 0.01, on: "set", to: down, size: NONE, by: "jump" },
  ];
}
const IN_CLAWS_TIN = { on: "right", to: vec3(0.11, 0.01, 0.02) } as const;
const TIN_BACK: Vec3 = [TINS.first[0] + 0.06, TINS.first[1], TINS.first[2] + 0.02];

/** There but for the time between, when the puff hides it. */
const butBetween = (place: CloudKey, from: number, until: number): readonly CloudKey[] => [
  place,
  { ...place, at: from, size: NONE, by: "jump" },
  { ...place, at: until - 0.01, size: NONE },
  { ...place, at: until, by: "jump" },
];
const floatsOff = (from: number): readonly CloudKey[] => [
  { at: from, on: "set", to: [0.12, 1.5, 0.5], size: NONE },
  { at: from + 0.3, on: "set", to: [0.17, 1.57, 0.5], turn: [0, 0, -8], size: [1.2, 1.2, 1.2] },
  { at: from + 1.3, on: "set", to: [0.36, 1.67, 0.5], turn: [0, 0, 8], size: [1.5, 1.5, 1.5], by: "evenly" },
  { at: from + 1.6, on: "set", to: [0.41, 1.7, 0.5], size: NONE, by: "evenly" },
];
/** Into the trolley for good: from where it lies on top, down among what he has bought already. */
const sinksIn = (from: number, to: Vec3, turn: Vec3, size: number): readonly CloudKey[] => [
  { at: from, on: "set", to, turn },
  { at: from + 0.9, on: "set", to: [0, 0.57, 0.8], turn, size: [size, size, size] },
  { at: from + 0.91, on: "set", to: [0, 0.57, 0.8], turn, size: NONE, by: "jump" },
];

const SUPERMARKET_MORE_THINGS: Readonly<Record<string, readonly Part[]>> = {
  lettuce: LETTUCE,
  crisps: CRISPS,
  crispsInTrolley: CRISPS,
  melon: MELON,
  melonInTrolley: MELON,
  melonZ: SNORE_Z,
  nextMelonZ: SNORE_Z,
  tinTable: [
    { shape: "box", size: [0.98, 0.28, 0.3], round: 0.03, at: [0.27, 0.14, 0.5], color: MARKET.cream },
    { shape: "box", size: [1.02, 0.04, 0.34], round: 0.015, at: [0.27, 0.29, 0.5], color: MARKET.handle },
  ],
  ...Object.fromEntries(TIN_PLACES.map((_, index) => [tinName(index), tin(index)])),
};
const SUPERMARKET_MORE_WITH_HIM: readonly string[] = ["crispsInTrolley", "melonInTrolley"];

const CRISPS_AT = { to: vec3(0.02, 1, 0.7), turn: vec3(-72, 0, 0) };
const MELON_AT: Vec3 = [0, 0.95, 0.68];
/** The melon between his claws, `apart` from the middle of it, and squeezed so much. */
const melonHeld = (at: number, apart = 0.15, squeezed = 0): CloudKey => ({ at, on: "right", to: offClaws([apart, 0, 0.02]), turn: THERE_TURN, size: [1 - squeezed, 1 + squeezed * 0.5, 1 + squeezed * 0.3] });
/** The melon at his ear, or under his cheek. */
const melonAtEar = (at: number): CloudKey => ({ at, on: "right", to: offClaws([0.25, 0.04, -0.1]), turn: [0, STOPS.turned, -30] });

const SUPERMARKET_MORE_GAGS: Readonly<Record<string, CloudAct>> = {
  // A lettuce. Crisps. The lettuce goes under the crisps.
  lettuceUnderCrisps: {
    clip: "hideLettuce",
    seconds: 10.5,
    faces: [
      { at: 0, face: "bored" },
      { at: 3.2, face: "excited" },
      { at: 4.1, face: "bored" },
      { at: 4.75, face: "excited" },
      { at: 5.5, face: "bored" },
      { at: 6, face: "guilty" },
      { at: 7.2, face: "smug" },
      { at: 9.6, face: "bored" },
    ],
    him: stopsBetween(1.1, 8.9),
    things: {
      ...WITH_TROLLEY,
      ...goodsPast([[0, 0], [0.75, 0.2], [9.5, 0.2], [10.5, 0.5]]),
      lettuce: [
        { at: 1.25, on: "right", to: offClaws([0.02, 0.08, 0.05]), size: NONE },
        { at: 1.42, on: "right", to: offClaws([0.02, 0.08, 0.05]) },
        { at: 5.85, on: "right", to: offClaws([0.02, 0.08, 0.05]) },
        { at: 6.02, on: "set", to: fromThere([-0.02, 0.97, 0.7]), by: "down" },
        { at: 7.4, on: "set", to: fromThere([-0.02, 0.97, 0.7]) },
        { at: 7.5, on: "set", to: fromThere([-0.02, 0.88, 0.7]), size: [1.15, 0.7, 1.15] },
        { at: 7.85, on: "set", to: fromThere([0, 0.78, 0.74]), size: [1, 0.7, 1] },
        { at: 8.25, on: "set", to: fromThere([0, 0.58, 0.8]), size: [0.7, 0.6, 0.7] },
        { at: 8.3, on: "set", to: fromThere([0, 0.58, 0.8]), size: NONE, by: "jump" },
      ],
      crisps: [
        { at: 2.75, on: "left", to: offClaws([-0.02, 0.12, 0.06]), turn: [0, 10, 0], size: NONE },
        { at: 2.92, on: "left", to: offClaws([-0.02, 0.12, 0.06]), turn: [0, 10, 0] },
        { at: 7.25, on: "left", to: offClaws([-0.02, 0.12, 0.06]), turn: [0, 10, 0] },
        { at: 7.43, on: "set", to: fromThere([CRISPS_AT.to[0], 1.06, CRISPS_AT.to[2]]), turn: [-72, 0, 0], by: "down" },
        { at: 7.6, on: "set", to: fromThere([CRISPS_AT.to[0], 1.05, CRISPS_AT.to[2]]), turn: [-72, 0, 0] },
        { at: 7.85, on: "set", to: fromThere([CRISPS_AT.to[0], 1.02, CRISPS_AT.to[2]]), turn: [-72, 0, 0], size: [1.06, 1.06, 0.85] },
        { at: 8.05, on: "set", to: fromThere([CRISPS_AT.to[0], 1.03, CRISPS_AT.to[2]]), turn: [-72, 0, 0] },
        { at: 8.25, on: "set", to: fromThere(CRISPS_AT.to), turn: [-72, 0, 0], size: [1.06, 1.06, 0.85] },
        { at: 8.45, on: "set", to: fromThere(CRISPS_AT.to), turn: [-72, 0, 0] },
        { at: 8.8, on: "set", to: fromThere(CRISPS_AT.to), turn: [-72, 0, 0] },
        { at: 8.81, on: "set", to: fromThere(CRISPS_AT.to), size: NONE, by: "jump" },
      ],
      crispsInTrolley: [{ at: 8.81, on: "set", to: CRISPS_AT.to, turn: [-72, -STOPS.turned, 0] }, ...sinksIn(9.2, CRISPS_AT.to, [-72, -STOPS.turned, 0], 0.5)],
    },
  },
  // Is the melon ripe? He listens to it, and it's a very good pillow.
  melonPillow: {
    clip: "melonPillow",
    seconds: 11.5,
    faces: [
      { at: 0, face: "bored" },
      { at: 4, face: "asleep" },
      { at: 8.55, face: "excited" },
      { at: 9, face: "guilty" },
      { at: 9.8, face: "smug" },
      { at: 10.8, face: "bored" },
    ],
    him: stopsBetween(1.1, 10.4),
    things: {
      ...WITH_TROLLEY,
      ...goodsPast([[0, 0], [0.75, 0.2], [10.5, 0.2], [11.5, 0.5]]),
      melon: [
        { ...melonHeld(1), size: NONE },
        melonHeld(1.2),
        melonHeld(1.75),
        melonHeld(2.05, 0.11, 0.24),
        melonHeld(2.25),
        melonHeld(2.5, 0.1, 0.28),
        melonHeld(2.75),
        melonAtEar(3.3),
        melonAtEar(8.4),
        melonHeld(8.65),
        melonHeld(9.82),
        { at: 9.95, on: "set", to: fromThere([0, 0.99, 0.68]), turn: THERE_TURN, by: "down" },
        { at: 10.15, on: "set", to: fromThere([0, 0.99, 0.68]), turn: THERE_TURN },
        { at: 10.25, on: "set", to: fromThere(MELON_AT), turn: THERE_TURN },
        { at: 10.35, on: "set", to: fromThere(MELON_AT), turn: THERE_TURN },
        { at: 10.36, on: "set", to: fromThere(MELON_AT), size: NONE, by: "jump" },
      ],
      melonInTrolley: [{ at: 10.36, on: "set", to: MELON_AT }, ...sinksIn(10.4, MELON_AT, [0, 0, 0], 0.6)],
      melonZ: floatsOff(4.8),
      nextMelonZ: floatsOff(6.6),
    },
  },
  // One tin from the bottom of the pyramid. It holds. He breathes out. It doesn't hold.
  tinPyramid: {
    clip: "tinPyramid",
    seconds: 11.5,
    faces: [
      { at: 0, face: "bored" },
      { at: 2.1, face: "smug" },
      { at: 3.4, face: "excited" },
      { at: 5.6, face: "smug" },
      { at: 6.6, face: "excited" },
      { at: 7.8, face: "guilty" },
      { at: 10.7, face: "bored" },
    ],
    him: [
      ahead(0),
      { at: TINS_FROM - 0.01, on: "set", to: IN_AISLE.to, turn: [0, IN_AISLE.turned, 0] },
      { at: TINS_FROM, on: "set", to: [-0.55, 0, 0.3], turn: [0, 64, 0], by: "jump" },
      { at: TINS_TO - 0.01, on: "set", to: [-0.55, 0, 0.3], turn: [0, 64, 0] },
      { at: TINS_TO, on: "set", to: IN_AISLE.to, turn: [0, IN_AISLE.turned, 0], by: "jump" },
    ],
    things: {
      ...WITH_TROLLEY,
      ...goodsPast([[0, 0], [0.85, 0.22], [10.6, 0.22], [11.5, 0.5]]),
      cover: [...cover(TINS_FROM - 0.43), ...cover(TINS_TO - 0.43)],
      trolley: butBetween(STILL[0]!, TINS_FROM, TINS_TO),
      bought: butBetween(STILL[0]!, TINS_FROM, TINS_TO),
      wheel: butBetween(WHEEL_STILL[0]!, TINS_FROM, TINS_TO),
      tinTable: [
        { at: TINS_FROM, on: "set", to: [0, 0, 0] },
        { at: TINS_TO, on: "set", to: [0, 0, 0] },
        { at: TINS_TO + 0.01, on: "set", to: [0, 0, 0], size: NONE, by: "jump" },
      ],
      ...Object.fromEntries(TIN_PLACES.map((_, index) => [tinName(index), tinKeys(index)])),
      // His own.
      tin0: [
        { at: TINS_FROM, on: "set", to: TINS.first },
        { at: 3.35, on: "set", to: TINS.first },
        { at: 3.5, ...IN_CLAWS_TIN },
        { at: 9.5, ...IN_CLAWS_TIN },
        { at: 9.62, on: "set", to: TIN_BACK },
        { at: TINS_TO, on: "set", to: TIN_BACK },
        { at: TINS_TO + 0.01, on: "set", to: TIN_BACK, size: NONE, by: "jump" },
      ],
    },
  },
};

const SUPERMARKET: CloudScene = {
  stage: { size: 0.66, up: 0.745 },
  turned: IN_AISLE.turned,
  set: {
    name: "supermarket",
    pivot: [0, 0, 0],
    parts: [
      { shape: "box", size: [2.3, 0.1, 1.8], round: 0.04, at: [0, -0.05, 0.5], color: MARKET.tiles },
      ...[0.14, 0.62, 1.1].flatMap((y): Part[] => [
        { shape: "box", size: [2.3, 0.04, 0.22], round: 0.015, at: [0, y - 0.02, -0.33], color: MARKET.shelf },
        { shape: "box", size: [2.3, 0.06, 0.02], round: 0.009, at: [0, y - 0.02, -0.215], color: MARKET.shelfEdge },
      ]),
    ],
  },
  wears: [],
  things: {
    ...Object.fromEntries(Array.from({ length: GOODS.sets }, (_, index) => [goodsName(index), GOODS_SET])),
    trolley: TROLLEY,
    wheel: WHEEL,
    bought: BOUGHT,
    pile: PILE,
    apple: APPLE,
    snail: SNAIL,
    cover: COVER,
    rim: RIM,
    ...SUPERMARKET_MORE_THINGS,
  },
  goWithHim: ["trolley", "wheel", "bought", "pile", ...SUPERMARKET_MORE_WITH_HIM],
  ofCloud: ["cover", "rim"],
  // He shuffles along behind his trolley, leaning on it.
  plain: {
    clip: "pushTrolley",
    seconds: 3.4,
    faces: [{ at: 0, face: "bored" }],
    him: [ahead(0)],
    things: { ...WITH_TROLLEY, ...goodsPast([[0, 0], [3.4, 1]]) },
  },
  gags: {
    // A trolley piled far over his head comes along, with two slippers under it. One more apple.
    trolleyTooFull: {
      clip: "pushPile",
      seconds: 10.4,
      faces: [
        { at: 0, face: "bored" },
        { at: 7.35, face: "smug" },
        { at: 8.2, face: "bored" },
      ],
      him: [
        ahead(0),
        { at: PILE_FROM - 0.01, on: "set", to: IN_AISLE.to, turn: [0, IN_AISLE.turned, 0] },
        // Towards us now, with a waddle.
        { at: PILE_FROM, on: "set", to: PILE_WAY[0], turn: [0, 8, 0], by: "jump" },
        ...[1.5, 1.95, 2.4, 2.85, 3.3, 3.75, 4.2].map((at, index): CloudKey => ({ at, on: "set", to: [PILE_WAY[0][0] + ((index + 1) / 7) * (PILE_WAY[1][0] - PILE_WAY[0][0]), 0, PILE_WAY[1][2]], turn: [0, index === 6 ? 0 : index % 2 ? 4 : -4, 0] })),
        { at: 8.4, on: "set", to: PILE_WAY[1] },
        { at: PILE_TO - 0.01, on: "set", to: PILE_WAY[2], turn: [0, 4, 0] },
        { at: PILE_TO, on: "set", to: IN_AISLE.to, turn: [0, IN_AISLE.turned, 0], by: "jump" },
      ],
      things: {
        ...goodsPast([[0, 0], [PILE_FROM - 0.4, 0.17], [PILE_FROM, 0.17], [PILE_TO, 0.31], [10.4, 0.5]]),
        ...WITH_TROLLEY,
        cover: [...cover(PILE_FROM - 0.4), ...cover(PILE_TO - 0.4)],
        bought: [
          { at: 0, on: "set", to: [0, 0, 0] },
          { at: PILE_FROM, on: "set", to: [0, 0, 0], size: [0, 0, 0], by: "jump" },
          { at: PILE_TO - 0.01, on: "set", to: [0, 0, 0], size: [0, 0, 0] },
          { at: PILE_TO, on: "set", to: [0, 0, 0], by: "jump" },
        ],
        // It rocks as he goes, and goes on rocking when he stops. The apple lands.
        pile: [
          { at: PILE_FROM, on: "set", to: [0, 0, 0] },
          ...[1.5, 1.95, 2.4, 2.85, 3.3, 3.75, 4.2, 4.5, 4.8].map((at, index): CloudKey => ({ at, on: "set", to: [0, 0, 0], turn: [0, 0, (index % 2 ? 2.2 : -2.2) * (index === 8 ? 0.3 : 1)] })),
          { at: 5.1, on: "set", to: [0, 0, 0] },
          { at: 7.05, on: "set", to: [0, 0, 0] },
          { at: 7.15, on: "set", to: [0, 0.02, 0], size: [1.03, 0.95, 1.03] },
          { at: 7.3, on: "set", to: [0, 0, 0], size: [0.99, 1.02, 0.99] },
          { at: 7.45, on: "set", to: [0, 0, 0] },
          { at: 8.4, on: "set", to: [0, 0, 0] },
          { at: 8.8, on: "set", to: [0, 0, 0], turn: [0, 0, 2.2] },
          { at: 9.25, on: "set", to: [0, 0, 0], turn: [0, 0, -2.2] },
          { at: PILE_TO - 0.01, on: "set", to: [0, 0, 0] },
          { at: PILE_TO, on: "set", to: [0, 0, 0], size: [0, 0, 0], by: "jump" },
        ],
        apple: [
          { at: 5.9, on: "right", to: [0, 0.06, 0.04], size: [0, 0, 0] },
          { at: 6.05, on: "right", to: [0, 0.06, 0.04] },
          { at: 6.55, on: "right", to: [0, 0.06, 0.04] },
          { at: 6.8, on: "set", to: [0, 1.73, 0.9], turn: [0, 0, -160], by: "up" },
          { at: 7.05, on: "set", to: onTop(PILE_WAY[1]), turn: [0, 0, -360], by: "down" },
          { at: 7.15, on: "set", to: onTop(PILE_WAY[1], -0.07), turn: [0, 0, -360] },
          { at: 7.3, on: "set", to: onTop(PILE_WAY[1], 0.015), turn: [0, 0, -360] },
          { at: 7.45, on: "set", to: onTop(PILE_WAY[1]), turn: [0, 0, -360] },
          { at: 8.4, on: "set", to: onTop(PILE_WAY[1]), turn: [0, 0, -360] },
          { at: 8.8, on: "set", to: [PILE_WAY[1][0] - 0.13, ON_TOP[1], 1.02], turn: [0, 0, -358] },
          { at: 9.25, on: "set", to: [PILE_WAY[2][0], ON_TOP[1], 1.02], turn: [0, 0, -362] },
          { at: PILE_TO - 0.01, on: "set", to: onTop(PILE_WAY[2]), turn: [0, 0, -360] },
          { at: PILE_TO, on: "set", to: onTop(PILE_WAY[2]), size: [0, 0, 0], by: "jump" },
        ],
      },
    },
    // He rides on the back, arms out, as if it flew. A snail goes past him.
    slowRide: {
      clip: "rideTrolley",
      seconds: 8.8,
      faces: [
        { at: 0, face: "bored" },
        { at: 1.25, face: "excited" },
        { at: 4.1, face: "bored" },
      ],
      him: [
        ahead(0),
        { at: 0.5, on: "set", to: IN_AISLE.to, turn: [0, IN_AISLE.turned, 0] },
        { at: 1.5, on: "set", to: [-0.36, 0, 0.16], turn: [0, 34, 0] },
        { at: 2.2, on: "set", to: [-0.34, 0, 0.16], turn: [0, 34, 0] },
        { at: 6.9, on: "set", to: [-0.3, 0, 0.18], turn: [0, 34, 0] },
        { at: 8, on: "set", to: IN_AISLE.to, turn: [0, IN_AISLE.turned, 0] },
      ],
      things: {
        ...WITH_TROLLEY,
        ...goodsPast([[0, 0], [0.5, 0.15], [1.25, 0.8], [1.7, 0.98], [2.2, 1.04], [6.9, 1.12], [7.4, 1.14], [8.8, 1.5]]),
        snail: [
          { at: 2.5, on: "set", to: [-1.05, 0, SNAIL_WAY.z], size: [0, 0, 0] },
          { at: 2.8, on: "set", to: [-0.97, 0, SNAIL_WAY.z], size: SNAIL_WAY.size, by: "evenly" },
          // In little pulls, as a snail goes: it gets longer, then catches up with itself.
          ...Array.from({ length: 12 }, (_, pull): CloudKey[] => {
            const [at, x, big] = [2.8 + pull * 0.32, -0.97 + pull * 0.163, SNAIL_WAY.size[0]];
            return [
              { at: at + 0.14, on: "set", to: [x + 0.05, 0, SNAIL_WAY.z], size: [big * 1.14, big * 0.94, big] },
              { at: at + 0.32, on: "set", to: [x + 0.163, 0, SNAIL_WAY.z], size: [big * 0.95, big * 1.04, big] },
            ];
          }).flat(),
          { at: 6.95, on: "set", to: [1.06, 0, SNAIL_WAY.z], size: [0, 0, 0], by: "evenly" },
        ],
      },
    },
    // One wheel has ideas of its own. He pushes straight ahead, and goes round in a circle.
    wheelOfItsOwn: {
      clip: "pushInCircles",
      seconds: 11,
      faces: [
        { at: 0, face: "bored" },
        { at: 5, face: "excited" },
        { at: 7.1, face: "bored" },
      ],
      him: roundAndRound(LAPS.his),
      things: {
        ...WITH_TROLLEY,
        ...goodsPast([[0, 0], [0.6, 0.12], [9.5, 0.12], [11, 0.5]]),
        trolley: [...STILL, ...trolleyAlone(LAPS.alone)],
        bought: [...STILL, ...trolleyAlone(LAPS.alone)],
        wheel: [
          ...WHEEL_STILL,
          // It shakes itself loose first.
          ...[0.55, 0.62, 0.69, 0.76, 0.83, 0.9, 0.97].map((at, index): CloudKey => ({ at, on: "set", to: BAD_WHEEL, turn: [0, index === 6 ? 0 : index % 2 ? 50 : -50, 0] })),
          { at: 1.1, on: "set", to: BAD_WHEEL, turn: [0, 0, 0] },
          { at: 7.2, on: "set", to: BAD_WHEEL, turn: [0, -wheelSpin(6.1), 0], by: "evenly" },
          ...trolleyAlone(LAPS.alone, BAD_WHEEL, (at) => -wheelSpin(6.1) - (360 * 3 * (at - LAPS.alone[0])) / (LAPS.alone[1] - LAPS.alone[0])),
        ],
      },
    },
    ...SUPERMARKET_MORE_GAGS,
  },
};

// --- The clothes shop: the cloud while he's out shopping for fun ------------------
// He tries everything on, and hangs all of it back: he comes home with nothing.
const SPREE = {
  floor: "#EBCBD6", rug: "#F9ECE8", brass: "#E3B45C", glass: "#CDE8F2", shine: "#F4FBFF", frame: "#F7E3B4", wood: "#B98A5E",
  teal: "#5FB3AE", navy: "#5B6FA8", yellow: "#F6CF63", red: "#D9564A", cream: "#FFF3DF", plum: "#6A5590", mint: "#A9D6B5", pink: "#EE8FB4", fluff: "#FFE9EF", dark: "#4A3550", lens: "#3B2F45", straw: "#F1D48C", gold: "#F2C14E",
};
/** Where he stands looking through the rail, and which way he faces: to the rail, half turned to us. */
const SPREE_STANDS = { to: vec3(0.02, 0, 0.4), turned: -30 };
/** Where he is at one moment of an act. */
const spreeHim = (at: number, [x, z]: readonly [x: number, z: number], turned: number, by?: CloudKey["by"]): CloudKey => ({ at, on: "set", to: [x, 0, z], turn: [0, turned, 0], ...(by && { by }) });
const spreeHome = (at: number): CloudKey => spreeHim(at, [SPREE_STANDS.to[0], SPREE_STANDS.to[2]], SPREE_STANDS.turned);

// The rail: a bar this high, from one end to the other.
const SPREE_RAIL = { y: 1.15, from: -1.02, to: -0.04 };
/** A shirt on its hanger, measured from the bar it hangs on. */
const spreeShirt = (color: string, trim: string): readonly Part[] => [
  { shape: "torus", radius: 0.03, tube: 0.009, at: [0, 0.005, 0], color: SPREE.wood },
  { shape: "box", size: [0.3, 0.42, 0.1], round: 0.045, at: [0, -0.31, 0], color },
  ...[1, -1].map((side): Part => ({ shape: "capsule", radius: 0.055, length: 0.13, at: [side * 0.165, -0.2, 0], turn: [0, 0, side * 28], color })),
  { shape: "torus", radius: 0.05, tube: 0.016, at: [0, -0.105, 0.02], turn: [70, 0, 0], color: trim },
  ...[-0.25, -0.37].map((y): Part => ({ shape: "box", size: [0.306, 0.045, 0.106], round: 0.02, at: [0, y, 0], color: trim })),
];
/** A dress, as wide as it can be at its hem. */
const SPREE_DRESS: readonly Part[] = [
  { shape: "torus", radius: 0.03, tube: 0.009, at: [0, 0.005, 0], color: SPREE.wood },
  { shape: "box", size: [0.22, 0.26, 0.09], round: 0.04, at: [0, -0.2, 0], color: SPREE.yellow },
  { shape: "sphere", radius: 0.2, stretch: [1, 1.1, 0.4], at: [0, -0.47, 0], color: SPREE.yellow },
  { shape: "box", size: [0.23, 0.04, 0.1], round: 0.018, at: [0, -0.31, 0], color: SPREE.red },
  ...([[-0.09, -0.42], [0.08, -0.46], [-0.02, -0.55], [0.11, -0.57], [-0.12, -0.57]] as const).map(([x, y]): Part => ({ shape: "sphere", radius: 0.024, stretch: [1, 1, 0.4], at: [x, y, 0.07], color: SPREE.cream })),
];
/** The three he pushes along: where each is when they're near him, and how far he pushes it. */
const SPREE_SHIRTS = [{ name: "tealShirt", x: -0.4, look: spreeShirt(SPREE.teal, SPREE.cream) }, { name: "redShirt", x: -0.31, look: spreeShirt(SPREE.red, SPREE.yellow) }, { name: "navyShirt", x: -0.22, look: spreeShirt(SPREE.navy, SPREE.mint) }] as const;
const SPREE_PUSH = 0.25;
const spreeShirtAt = (at: number, x: number, swing = 0): CloudKey => ({ at, on: "set", to: [x, SPREE_RAIL.y, 0], turn: [0, 38, swing] });

// The hat stand, and how his hats sit on it and on him.
const SPREE_STAND = { x: -1.12, z: 0.5 };
interface SpreeHat {
  readonly name: string;
  /** Where it hangs on the stand. */
  readonly hangs: Vec3;
  /** How high over his neck its lower edge is, with the others under it. */
  readonly worn: number;
  /** How far over its place it flies on the way there: less for the upper ones, so it all stays in the window. */
  readonly over: number;
  /** When he has it in his claws, and when he throws it up. */
  readonly takes: number;
  readonly throws: number;
}
const SPREE_HATS: readonly SpreeHat[] = [
  { name: "beanie", hangs: [-0.97, 0.98, 0.54], worn: 0.3, over: 0.3, takes: 1.42, throws: 1.8 },
  { name: "strawHat", hangs: [-1.12, 1.3, 0.5], worn: 0.55, over: 0.2, takes: 2.37, throws: 2.75 },
  { name: "topHat", hangs: [-1.27, 1.02, 0.54], worn: 0.655, over: 0.14, takes: 3.17, throws: 3.5 },
  { name: "smallHat", hangs: [-0.99, 0.72, 0.6], worn: 0.79, over: 0.06, takes: 3.84, throws: 4.1 },
];
const SPREE_HAT_LOOKS: Readonly<Record<string, readonly Part[]>> = {
  beanie: [
    { shape: "cylinder", radius: 0.25, height: 0.18, at: [0, 0.09, 0], color: SPREE.teal },
    { shape: "sphere", radius: 0.25, stretch: [1, 0.55, 1], at: [0, 0.16, 0], color: SPREE.teal },
    { shape: "torus", radius: 0.235, tube: 0.038, at: [0, 0.025, 0], turn: [90, 0, 0], color: SPREE.cream },
  ],
  strawHat: [
    { shape: "cylinder", radius: 0.33, height: 0.03, at: [0, 0, 0], color: SPREE.straw },
    { shape: "cylinder", radius: 0.19, height: 0.105, at: [0, 0.0525, 0], color: SPREE.straw },
    { shape: "cylinder", radius: 0.196, height: 0.05, at: [0, 0.045, 0], color: SPREE.red },
  ],
  topHat: [
    { shape: "cylinder", radius: 0.21, height: 0.028, at: [0, 0, 0], color: SPREE.plum },
    { shape: "cylinder", radius: 0.135, height: 0.135, at: [0, 0.0675, 0], color: SPREE.plum },
    { shape: "cylinder", radius: 0.141, height: 0.045, at: [0, 0.04, 0], color: SPREE.pink },
  ],
  smallHat: [
    { shape: "cylinder", radius: 0.085, height: 0.095, at: [0, 0.0475, 0], color: SPREE.red },
    { shape: "sphere", radius: 0.022, at: [0, 0.102, 0], color: SPREE.gold },
    { shape: "capsule", radius: 0.012, length: 0.06, at: [0.085, 0.07, 0.03], turn: [0, 0, 12], color: SPREE.gold },
  ],
};
/** How big a hat is on the stand, next to how big it is on him. */
const SPREE_HUNG_SIZE = 0.8;
const SPREE_HUNG = vec3(SPREE_HUNG_SIZE, SPREE_HUNG_SIZE, SPREE_HUNG_SIZE);
const spreeHatHangs = ({ hangs }: SpreeHat, at: number): CloudKey => ({ at, on: "set", to: hangs, size: SPREE_HUNG });
/** When the tower comes down over his eyes, how far, and when his bow throws it off. */
const SPREE_TOWER = { falls: 5.85, by: 0.13, bows: 7.3 };
/** One hat's way: off the stand, up on top of the others, swaying the more the higher it is, down over his eyes, and back. */
function spreeHatKeys(hat: SpreeHat, index: number): readonly CloudKey[] {
  const { worn, over, takes, throws } = hat;
  const { falls, by, bows } = SPREE_TOWER;
  const inClaws = (at: number): CloudKey => ({ at, on: "right", to: [-0.1, 0.02, 0.03], turn: [0, 0, 10] });
  const onHead = (at: number, aside = 0, up = 0, size = 1): CloudKey => ({ at, on: "head", to: [aside * (index + 0.3), worn + up, 0], turn: [0, 0, -aside * 110], size: [size, 2 - size, size] });
  const down = (at: number, up = 0): CloudKey => ({ at, on: "head", to: [0.012 * (index % 2 ? 1 : -1), worn - by + up, 0.01], turn: [0, 0, index % 2 ? 5 : -4], size: index === 0 ? [1.1, 1, 1.12] : [1, 1, 1] });
  // Whatever lies on his head gives a little as the next one lands.
  const landings = SPREE_HATS.slice(index + 1).flatMap((next) => [onHead(next.throws + 0.28), onHead(next.throws + 0.34, 0, -0.012, 1.04), onHead(next.throws + 0.46)]);
  const leaves = bows + (SPREE_HATS.length - 1 - index) * 0.09;
  return [
    spreeHatHangs(hat, 0),
    spreeHatHangs(hat, takes),
    inClaws(takes + 0.14),
    inClaws(throws),
    { at: throws + 0.15, on: "head", to: [-0.12, worn + over, 0.05], turn: [0, 0, 30], by: "up" },
    { ...onHead(throws + 0.28), by: "down" },
    onHead(throws + 0.34, 0, -0.012, 1.05),
    onHead(throws + 0.44),
    ...landings,
    onHead(4.58),
    onHead(4.83, -0.03),
    onHead(5.15, 0.035),
    onHead(5.5, -0.022),
    onHead(5.75),
    { ...down(falls + 0.14, -0.02), by: "down" },
    down(falls + 0.28, 0.01),
    down(falls + 0.4),
    down(leaves),
    { at: leaves + 0.22, on: "set", to: [-0.9 + index * 0.03, 1.62 + index * 0.05, 0.75], turn: [0, 0, 150], size: [0.95, 0.95, 0.95], by: "up" },
    { at: leaves + 0.45, on: "set", to: hat.hangs, turn: [0, 0, 360], size: SPREE_HUNG, by: "down" },
    { at: leaves + 0.55, on: "set", to: hat.hangs, turn: [0, 0, 372], size: SPREE_HUNG },
    { at: leaves + 0.7, on: "set", to: hat.hangs, turn: [0, 0, 355], size: SPREE_HUNG },
    { at: leaves + 0.85, on: "set", to: hat.hangs, turn: [0, 0, 360], size: SPREE_HUNG },
  ];
}

// The mirror, and the one who lives in it: him again, smaller, and flat.
const SPREE_MIRROR = { x: 0.52, y: 0.74, z: -0.05, wide: 0.6, high: 1.26 };
const SPREE_IN_MIRROR = { floor: 0.17, size: 0.6, thin: 0.16, z: SPREE_MIRROR.z + 0.04 };
/** One arm of his reflection, straight out from his shoulder. */
const spreeArm = (side: 1 | -1): readonly Part[] => [
  { shape: "capsule", radius: 0.085, length: 0.08, at: [side * 0.04, 0, 0], turn: [0, 0, 90], color: MANDO_COLORS.shirt },
  { shape: "capsule", radius: 0.066, length: 0.28, at: [side * 0.24, 0, 0], turn: [0, 0, 90], color: MANDO_COLORS.fur },
  ...[-1, 0, 1].map((claw): Part => ({ shape: "capsule", radius: 0.016, length: 0.06, at: [side * 0.47, claw * 0.035, 0], turn: [0, 0, 90], color: MANDO_COLORS.claws })),
];
const spreeHead = (face: readonly Part[]): readonly Part[] => [
  { shape: "sphere", radius: 0.25, at: [0, 0.24, 0], color: MANDO_COLORS.fur },
  { shape: "sphere", radius: 0.19, stretch: [1.05, 0.85, 0.5], at: [0, 0.21, 0.15], color: MANDO_COLORS.face },
  ...[1, -1].map((side): Part => ({ shape: "sphere", radius: 0.065, stretch: [1.3, 0.8, 0.4], at: [side * 0.075, 0.24, 0.235], color: MANDO_COLORS.eyePatches })),
  { shape: "sphere", radius: 0.04, stretch: [1.3, 0.9, 0.8], at: [0, 0.17, 0.27], color: MANDO_COLORS.nose },
  ...([[0, 0.48, 0.06], [-0.06, 0.465, 0.05], [0.06, 0.465, 0.05]] as const).map(([x, y, radius]): Part => ({ shape: "sphere", radius, at: [x, y, 0], color: MANDO_COLORS.tuft })),
  ...face,
];
const SPREE_REFLECTION: Readonly<Record<string, readonly Part[]>> = {
  mirrorBody: [
    ...[1, -1].flatMap((side): Part[] => [
      { shape: "capsule", radius: 0.085, length: 0.24, at: [side * 0.11, 0.22, 0], color: MANDO_COLORS.fur },
      { shape: "capsule", radius: 0.11, length: 0.08, at: [side * 0.11, 0.38, 0], color: MANDO_COLORS.shorts },
      { shape: "box", size: [0.15, 0.05, 0.26], round: 0.02, at: [side * 0.11, 0.03, 0.03], color: MANDO_COLORS.slides },
    ]),
    { shape: "sphere", radius: 0.22, stretch: [1, 0.55, 0.85], at: [0, 0.5, 0], color: MANDO_COLORS.shorts },
    { shape: "sphere", radius: 0.26, stretch: [1, 1.15, 0.85], at: [0, 0.72, 0], color: MANDO_COLORS.shirt },
    ...hibiscus([0.1, 0.8, 0.2], 1),
    ...hibiscus([-0.12, 0.6, 0.18], 1),
  ],
  mirrorHead: spreeHead(MANDO_FACES.bored),
  mirrorWink: spreeHead([...closedEye(-1), ...MANDO_FACES.excited.filter(({ at }) => at[0] >= 0)]),
  mirrorRight: spreeArm(-1),
  mirrorLeft: spreeArm(1),
};
/** His reflection at one moment: how far up each arm is (0: straight out), how far it leans, how near it is, and whether it winks. `gone`: it has stepped out of the mirror. */
interface SpreeReflected {
  readonly at: number;
  readonly right: number;
  readonly left: number;
  readonly leans?: number;
  readonly near?: number;
  readonly winks?: boolean;
  readonly gone?: boolean;
}
function spreeReflection(moments: readonly SpreeReflected[]): Record<string, readonly CloudKey[]> {
  const { floor, size, thin, z } = SPREE_IN_MIRROR;
  /** A thing of his at [x, y] from between its feet, turned by `turn`. */
  const key = ({ at, leans = 0, near = 1, gone = false }: SpreeReflected, [x, y]: readonly [number, number], forward: number, turn = 0, shown = true): CloudKey => {
    const angle = degrees(leans);
    const big = size * near;
    return {
      at,
      on: "set",
      to: [SPREE_MIRROR.x + (gone ? 0.26 : 0) + (gone ? 0 : big * (x * Math.cos(angle) - y * Math.sin(angle))), floor - (near - 1) * 0.42 + big * (x * Math.sin(angle) + y * Math.cos(angle)), z + forward],
      turn: [0, 0, leans + turn],
      size: !shown || gone ? [0, big, thin] : [big, big, thin],
    };
  };
  const first = moments.find(({ winks }) => winks)!.at;
  const last = moments.findLast(({ winks }) => winks)!.at;
  const faces = (shows: (at: number) => boolean): readonly CloudKey[] =>
    moments.flatMap((moment): CloudKey[] => {
      const nod = moment.winks ? -8 : 0;
      const here = key(moment, [0, 1], 0.02, nod, shows(moment.at));
      // One face goes as the other comes.
      return moment.at === first || moment.at === last + 0.01 ? [{ ...here, by: "jump" }] : [here];
    });
  /** An arm. It bends as it swings past straight out, or it would reach out of the mirror. */
  const arm = (side: 1 | -1, up: (moment: SpreeReflected) => number): readonly CloudKey[] =>
    moments.flatMap((moment, index): CloudKey[] => {
      const at = (each: SpreeReflected): CloudKey => key(each, [side * 0.25, 0.92], 0.01, side * up(each));
      const before = moments[index - 1];
      if (!before || before.gone || moment.gone || up(before) * up(moment) > 0) return [at(moment)];
      const [one, other] = [at(before), at(moment)];
      const between = (a: Vec3, b: Vec3): Vec3 => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2];
      return [{ at: (one.at + other.at) / 2, on: "set", to: between(one.to, other.to), turn: [0, 0, side * 5], size: [size * 0.45, size, thin] }, other];
    });
  return {
    mirrorBody: moments.map((moment) => key(moment, [0, 0], 0)),
    mirrorHead: faces((at) => at < first || at > last),
    mirrorWink: faces((at) => at >= first && at <= last).slice(moments.findIndex(({ at }) => at === first) - 1),
    mirrorRight: arm(-1, ({ right }) => right),
    mirrorLeft: arm(1, ({ left }) => left),
  };
}
/** Its two poses, and how it stands between them. */
const SPREE_POSE = { first: { right: 70, left: -68, leans: 3 }, second: { right: -68, left: 70, leans: -3 }, still: { right: -74, left: -74 } } as const;

// The coat: as big as all of him, with his slippers under it. Measured from the floor between his feet.
const SPREE_COAT: readonly Part[] = [
  { shape: "sphere", radius: 0.4, stretch: [1, 1.62, 0.95], at: [0, 0.78, 0], color: SPREE.pink },
  { shape: "sphere", radius: 0.35, at: [0, 1.25, 0.04], color: SPREE.pink },
  { shape: "torus", radius: 0.315, tube: 0.085, at: [0, 0.25, 0], turn: [90, 0, 0], color: SPREE.fluff },
  { shape: "torus", radius: 0.17, tube: 0.085, at: [0, 1.53, 0], turn: [90, 0, 0], color: SPREE.fluff },
  { shape: "sphere", radius: 0.14, stretch: [1, 0.2, 1], at: [0, 1.6, 0], color: SPREE.dark },
  { shape: "capsule", radius: 0.02, length: 0.62, at: [0.06, 0.83, 0.385], color: SPREE.fluff },
  ...([[1.06, 0.365], [0.86, 0.39], [0.6, 0.37]] as const).map(([y, z]): Part => ({ shape: "sphere", radius: 0.045, stretch: [1, 1, 0.5], at: [-0.03, y, z], color: SPREE.gold })),
];
/** How far out and how high the shoulders are, and how far the sleeves stand off as they hang. */
const SPREE_SHOULDER = { out: 0.3, up: 1.16, hangs: 12 };
/** A sleeve, hanging from its shoulder. */
const SPREE_SLEEVE: readonly Part[] = [
  { shape: "capsule", radius: 0.105, length: 0.42, at: [0, -0.2, 0], color: SPREE.pink },
  { shape: "torus", radius: 0.075, tube: 0.06, at: [0, -0.46, 0], turn: [90, 0, 0], color: SPREE.fluff },
];
/** The coat at one moment: where, how big, which way, and how far each of its sleeves is up, in degrees. */
interface SpreeCoatAt {
  readonly at: number;
  readonly to: Vec3;
  readonly size?: Vec3;
  readonly turned?: number;
  readonly tips?: number;
  readonly right?: number;
  readonly left?: number;
  readonly by?: CloudKey["by"];
}
function spreeCoat(moments: readonly SpreeCoatAt[]): Record<string, readonly CloudKey[]> {
  const sleeve = (side: 1 | -1): readonly CloudKey[] =>
    moments.map(({ at, to: [x, y, z], size = [1, 1, 1], turned = 0, tips = 0, right = SPREE_SHOULDER.hangs, left = SPREE_SHOULDER.hangs, by }) => {
      const [tip, turn] = [degrees(tips), degrees(turned)];
      const [out, up] = [side * SPREE_SHOULDER.out * size[0], SPREE_SHOULDER.up * size[1]];
      const across = out * Math.cos(turn);
      return {
        at,
        on: "set",
        to: [x + across * Math.cos(tip) - up * Math.sin(tip), y + across * Math.sin(tip) + up * Math.cos(tip), z - out * Math.sin(turn)],
        turn: [0, turned, tips + side * (side > 0 ? left : right)],
        size: [size[0], size[0], size[2]],
        ...(by && { by }),
      };
    });
  return {
    coat: moments.map(({ at, to, size = [1, 1, 1], turned = 0, tips = 0, by }) => ({ at, on: "set", to, size, turn: [0, turned, tips], ...(by && { by }) })),
    coatRight: sleeve(-1),
    coatLeft: sleeve(1),
  };
}
const spreeCoatHangs = (at: number, tips = 0, turned = 32): SpreeCoatAt => ({ at, to: [-0.8 + tips * 0.012, 0.34, 0], size: [0.5, 0.5, 0.36], turned, tips });
/** Where he is as he wears it. */
const SPREE_WEARS: Vec3 = [0, 0, 0.42];

// The sunglasses, lying on top of the mirror, with their price on a string.
const SPREE_SHADES: readonly Part[] = [
  ...[1, -1].flatMap((side): Part[] => [
    { shape: "sphere", radius: 0.085, stretch: [1, 0.86, 0.3], at: [side * 0.092, 0, 0], color: SPREE.lens },
    { shape: "torus", radius: 0.085, tube: 0.02, at: [side * 0.092, 0, 0], color: SPREE.yellow },
    { shape: "capsule", radius: 0.013, length: 0.07, at: [side * 0.2, 0.015, -0.03], turn: [0, side * 50, 90], color: SPREE.yellow },
    { shape: "capsule", radius: 0.009, length: 0.04, at: [side * 0.092 - 0.025, 0.02, 0.026], turn: [0, 0, -35], color: SPREE.shine },
  ]),
  { shape: "capsule", radius: 0.014, length: 0.03, at: [0, 0.015, 0.01], turn: [0, 0, 90], color: SPREE.yellow },
];
const SPREE_TAG: readonly Part[] = [
  { shape: "capsule", radius: 0.007, length: 0.09, at: [0, -0.045, 0], color: SPREE.red },
  { shape: "box", size: [0.11, 0.13, 0.014], round: 0.006, corner: 0.02, at: [0, -0.15, 0], color: SPREE.cream },
  { shape: "sphere", radius: 0.03, stretch: [1, 1, 0.3], at: [0, -0.155, 0.008], color: SPREE.gold },
];
/** The same tag, all of it: one coin under the other, down to the floor. */
const SPREE_LONG_TAG: readonly Part[] = [
  { shape: "box", size: [0.2, 1, 0.014], round: 0.006, at: [0, -0.5, 0], color: SPREE.cream },
  { shape: "capsule", radius: 0.03, length: 0.16, at: [0, -1, 0.02], turn: [0, 0, 90], color: SPREE.cream },
  ...Array.from({ length: 9 }, (_, row) => [-0.045, 0.045].map((x): Part => ({ shape: "sphere", radius: 0.032, stretch: [1, 1, 0.3], at: [x, -0.07 - row * 0.1, 0.008], color: SPREE.gold }))).flat(),
];
const SPREE_SHADES_HANG: Vec3 = [0.4, 1.5, -0.03];
const spreeShadesHang = (at: number, tips = 0): CloudKey => ({ at, on: "set", to: SPREE_SHADES_HANG, turn: [0, 0, tips] });
const spreeTagHangs = (at: number, tips = 0): CloudKey => ({ at, on: "set", to: [SPREE_SHADES_HANG[0] - 0.22, SPREE_SHADES_HANG[1] - 0.02, 0], turn: [0, 0, tips] });
const spreeTagAtEar = (at: number, tips = 0): CloudKey => ({ at, on: "head", to: [-0.2, 0.2, 0.2], turn: [0, 0, tips] });
const spreeShadesOn = (at: number): CloudKey => ({ at, on: "head", to: [0, 0.238, 0.275] });

/** What he doesn't touch in an act hangs there as one thing: each thing more is one more for the graphics card to draw. */
const SPREE_HUNG_LOOKS: Readonly<Record<string, readonly Part[]>> = {
  shirtsHung: SPREE_SHIRTS.map(({ x, look }) => ({ shape: "joined", parts: look, at: [x, SPREE_RAIL.y, 0], turn: [0, 38, 0], color: "#FFFFFF" })),
  hatsHung: SPREE_HATS.map(({ name, hangs: [x, y, z] }) => ({ shape: "joined", parts: SPREE_HAT_LOOKS[name]!, at: [x / SPREE_HUNG_SIZE, y / SPREE_HUNG_SIZE, z / SPREE_HUNG_SIZE], color: "#FFFFFF" })),
  coatHung: [...SPREE_COAT, ...[1, -1].map((side): Part => ({ shape: "joined", parts: SPREE_SLEEVE, at: [side * SPREE_SHOULDER.out, SPREE_SHOULDER.up, 0], turn: [0, 0, side * SPREE_SHOULDER.hangs], color: "#FFFFFF" }))],
  shadesHung: [
    { shape: "joined", parts: SPREE_SHADES, at: spreeShadesHang(0).to, color: "#FFFFFF" },
    { shape: "joined", parts: SPREE_TAG, at: spreeTagHangs(0).to, color: "#FFFFFF" },
  ],
};
/** Everything in its place, as each act begins and ends. Only the shirts are on their own there, as he pushes those along. */
const SPREE_IN_PLACE: Readonly<Record<string, readonly CloudKey[]>> = {
  rim: [{ at: 0, on: "set", to: [0, 0, 0] }],
  ...Object.fromEntries(SPREE_SHIRTS.map(({ name, x }) => [name, [spreeShirtAt(0, x)]])),
  hatsHung: [{ at: 0, on: "set", to: [0, 0, 0], size: SPREE_HUNG }],
  coatHung: spreeCoat([spreeCoatHangs(0)]).coat!,
  shadesHung: [{ at: 0, on: "set", to: [0, 0, 0] }],
};
/** This long after a gag begins, and before it ends, the things that hang as one change places with the same things on their own. */
const SPREE_SWAP = 0.05;
/**
 * The things in a gag of so many seconds. What he takes (`its`, which hangs as
 * `hung` before and after) is on its own for as long as it lasts, and the
 * shirts are one thing meanwhile.
 */
function spreeThings(seconds: number, hung: "hatsHung" | "coatHung" | "shadesHung" | null = null, its: Readonly<Record<string, readonly CloudKey[]>> = {}): Record<string, readonly CloudKey[]> {
  const [from, until] = [SPREE_SWAP, seconds - SPREE_SWAP];
  const meanwhile = (keys: readonly CloudKey[]): readonly CloudKey[] => [{ ...keys[0]!, at: from }, ...keys.slice(1), { ...keys.at(-1)!, at: until, size: NONE, by: "jump" }];
  const otherwise = ([key]: readonly CloudKey[]): readonly CloudKey[] => [key!, { ...key!, at: from, size: NONE, by: "jump" }, { ...key!, at: until, by: "jump" }];
  const away = [...SPREE_SHIRTS.map(({ name }): string => name), hung];
  return {
    ...Object.fromEntries(Object.entries(SPREE_IN_PLACE).map(([name, keys]) => [name, away.includes(name) ? otherwise(keys) : keys])),
    shirtsHung: meanwhile([{ at: 0, on: "set", to: [0, 0, 0] }]),
    ...Object.fromEntries(Object.entries(its).map(([name, keys]) => [name, meanwhile(keys)])),
  };
}

const SPREE_SHOP: CloudScene = {
  stage: { size: 0.64, up: 0.68 },
  turned: SPREE_STANDS.turned,
  set: {
    name: "clothesShop",
    pivot: [0, 0, 0],
    parts: [
      { shape: "box", size: [2.5, 0.1, 1.7], round: 0.04, corner: 0.2, at: [0, -0.05, 0.4], color: SPREE.floor },
      { shape: "cylinder", radius: 0.52, height: 0.02, at: [0.1, 0.005, 0.45], color: SPREE.rug },
      // The rail, on little wheels.
      { shape: "capsule", radius: 0.022, length: SPREE_RAIL.to - SPREE_RAIL.from, at: [(SPREE_RAIL.from + SPREE_RAIL.to) / 2, SPREE_RAIL.y, 0], turn: [0, 0, 90], color: SPREE.brass },
      ...[SPREE_RAIL.from, SPREE_RAIL.to].flatMap((x): Part[] => [
        { shape: "capsule", radius: 0.024, length: SPREE_RAIL.y - 0.09, at: [x, SPREE_RAIL.y / 2 + 0.04, 0], color: SPREE.brass },
        { shape: "capsule", radius: 0.024, length: 0.34, at: [x, 0.09, 0], turn: [90, 0, 0], color: SPREE.brass },
        ...[0.17, -0.17].map((z): Part => ({ shape: "sphere", radius: 0.04, at: [x, 0.04, z], color: SPREE.dark })),
      ]),
      { shape: "joined", parts: SPREE_DRESS, at: [-0.62, SPREE_RAIL.y, 0], turn: [0, 38, 0], color: "#FFFFFF" },
      // The hat stand.
      { shape: "cylinder", radius: 0.17, height: 0.05, at: [SPREE_STAND.x, 0.025, SPREE_STAND.z], color: SPREE.wood },
      { shape: "capsule", radius: 0.028, length: 1.2, at: [SPREE_STAND.x, 0.66, SPREE_STAND.z], color: SPREE.wood },
      ...([[0.1, 1.0, -55], [-0.1, 1.04, 55], [0.09, 0.74, -55]] as const).map(([x, y, turn]): Part => ({ shape: "capsule", radius: 0.02, length: 0.16, at: [SPREE_STAND.x + x, y, SPREE_STAND.z + 0.03], turn: [0, 0, turn], color: SPREE.wood })),
      // The mirror.
      { shape: "box", size: [SPREE_MIRROR.wide + 0.1, 0.06, SPREE_MIRROR.high + 0.1], round: 0.025, corner: 0.24, at: [SPREE_MIRROR.x, SPREE_MIRROR.y, SPREE_MIRROR.z - 0.02], turn: [90, 0, 0], color: SPREE.frame },
      { shape: "box", size: [SPREE_MIRROR.wide, 0.04, SPREE_MIRROR.high], round: 0.01, corner: 0.2, at: [SPREE_MIRROR.x, SPREE_MIRROR.y, SPREE_MIRROR.z], turn: [90, 0, 0], color: SPREE.glass },
      ...([[-0.14, 1.14, 0.2], [-0.08, 1.11, 0.3], [0.13, 0.36, 0.24]] as const).map(([x, y, length]): Part => ({ shape: "capsule", radius: 0.014, length, at: [SPREE_MIRROR.x + x, y, SPREE_MIRROR.z + 0.016], turn: [0, 0, -38], color: SPREE.shine })),
      ...[1, -1].map((side): Part => ({ shape: "capsule", radius: 0.03, length: 0.26, at: [SPREE_MIRROR.x + side * 0.24, 0.04, 0], turn: [90, 0, 0], color: SPREE.frame })),
    ],
  },
  wears: [],
  things: {
    ...Object.fromEntries(SPREE_SHIRTS.map(({ name, look }) => [name, look])),
    ...SPREE_HAT_LOOKS,
    ...SPREE_REFLECTION,
    ...SPREE_HUNG_LOOKS,
    coat: SPREE_COAT,
    coatRight: SPREE_SLEEVE,
    coatLeft: SPREE_SLEEVE,
    shades: SPREE_SHADES,
    tag: SPREE_TAG,
    longTag: SPREE_LONG_TAG,
    rim: ([[-0.35, -0.2, 1.35, 0.2], [-0.02, -0.21, 1.35, 0.23], [0.34, -0.2, 1.35, 0.2], [0.66, -0.2, 1.35, 0.24], [0.96, -0.12, 1.35, 0.26], [1.28, 0.02, 1.3, 0.38]] as const).map(([x, y, z, radius]): Part => ({ shape: "sphere", radius, at: [x, y, z], color: "#FFFFFF" })),
  },
  ofCloud: ["rim"],
  // He looks through the rail, one thing after another, and pushes them all back.
  plain: {
    clip: "browseRail",
    seconds: 4.6,
    faces: [{ at: 0, face: "bored" }],
    him: [spreeHome(0)],
    things: {
      ...SPREE_IN_PLACE,
      ...Object.fromEntries(
        SPREE_SHIRTS.map(({ name, x }, index) => {
          const from = 0.45 + index * 0.75;
          return [name, [spreeShirtAt(0, x), spreeShirtAt(from, x), spreeShirtAt(from + 0.35, x - SPREE_PUSH, -10), spreeShirtAt(from + 0.55, x - SPREE_PUSH, 7), spreeShirtAt(from + 0.8, x - SPREE_PUSH), spreeShirtAt(3.5 + index * 0.06, x - SPREE_PUSH), spreeShirtAt(4.05, x, 12), spreeShirtAt(4.3, x, -6), spreeShirtAt(4.6, x)]];
        }),
      ),
    },
  },
  gags: {
    // A hat on a hat on a hat on a hat.
    hatTower: {
      clip: "hatTower",
      seconds: 10.2,
      faces: [{ at: 0, face: "bored" }, { at: 2, face: "smug" }, { at: 4.45, face: "excited" }, { at: 5.6, face: "smug" }, { at: 5.95, face: "bored" }, { at: 7.9, face: "smug" }, { at: 9.6, face: "bored" }],
      him: [spreeHome(0), spreeHome(0.15), spreeHim(0.45, [-0.08, 0.44], -70), spreeHim(0.85, [-0.4, 0.53], -70), spreeHim(1.2, [-0.52, 0.55], -8), spreeHim(8.25, [-0.52, 0.55], 0), spreeHim(8.6, [-0.42, 0.53], 72), spreeHim(9.15, [-0.08, 0.43], 72), spreeHome(9.65)],
      things: spreeThings(10.2, "hatsHung", Object.fromEntries(SPREE_HATS.map((hat, index) => [hat.name, spreeHatKeys(hat, index)]))),
    },
    // He poses for the mirror. The one in it does too, a little later, and stays a little longer.
    lateReflection: {
      clip: "lateReflection",
      seconds: 10,
      faces: [{ at: 0, face: "bored" }, { at: 1.3, face: "smug" }, { at: 3.5, face: "excited" }, { at: 4.8, face: "bored" }, { at: 8.8, face: "excited" }, { at: 9.2, face: "bored" }],
      him: [spreeHome(0), spreeHome(0.15), spreeHim(0.85, [-0.3, 0.5], 46), spreeHim(6.95, [-0.3, 0.5], 46), spreeHim(7.7, [-0.3, 0.5], SPREE_STANDS.turned), spreeHim(9.4, [-0.3, 0.5], SPREE_STANDS.turned), spreeHome(9.9)],
      things: {
        ...spreeThings(10),
        ...spreeReflection([
          { at: 0.7, ...SPREE_POSE.still, gone: true },
          { at: 0.95, ...SPREE_POSE.still },
          { at: 1.75, ...SPREE_POSE.still },
          { at: 1.93, ...SPREE_POSE.first },
          { at: 2.9, ...SPREE_POSE.first },
          { at: 3.08, ...SPREE_POSE.second },
          { at: 3.95, ...SPREE_POSE.second },
          { at: 4.1, ...SPREE_POSE.first },
          { at: 4.3, ...SPREE_POSE.first },
          { at: 4.45, ...SPREE_POSE.second },
          { at: 4.65, ...SPREE_POSE.second },
          { at: 4.8, ...SPREE_POSE.first },
          { at: 5.3, ...SPREE_POSE.first },
          { at: 5.5, ...SPREE_POSE.still },
          { at: 5.8, ...SPREE_POSE.still },
          { at: 6.15, ...SPREE_POSE.still, near: 1.16 },
          { at: 7, ...SPREE_POSE.still, near: 1.16 },
          { at: 7.35, ...SPREE_POSE.still },
          { at: 7.64, ...SPREE_POSE.still },
          { at: 7.65, ...SPREE_POSE.still, winks: true },
          ...[7.85, 8.05, 8.25, 8.45, 8.65, 8.78].map((at, index) => ({ at, right: -74, left: index % 2 ? 62 : 84, winks: true })),
          { at: 8.79, right: -74, left: 66 },
          { at: 8.88, ...SPREE_POSE.still },
          { at: 9.4, ...SPREE_POSE.still },
          { at: 9.65, ...SPREE_POSE.still, gone: true },
        ]),
      },
    },
    // Somewhere in this coat there's a way out.
    lostInCoat: {
      clip: "lostInCoat",
      seconds: 10.8,
      faces: [{ at: 0, face: "bored" }, { at: 1, face: "excited" }, { at: 1.8, face: "guilty" }, { at: 8, face: "excited" }, { at: 8.45, face: "bored" }],
      him: [
        spreeHome(0),
        spreeHome(0.1),
        spreeHim(0.7, [-0.22, 0.4], -30),
        spreeHim(1.1, [-0.22, 0.4], -30),
        spreeHim(1.7, [0, 0.42], 0),
        spreeHim(2.5, [0, 0.42], 0),
        ...([[2.65, -24], [2.9, 24], [3.15, -24], [3.4, 0], [6.25, 0]] as const).map(([at, turned]) => spreeHim(at, [0, 0.42], turned)),
        spreeHim(7.65, [0, 0.42], 360, "evenly"),
        spreeHim(9.4, [0, 0.42], 360),
        { ...spreeHome(10.4), turn: [0, 360 + SPREE_STANDS.turned, 0] },
      ],
      things: spreeThings(
        10.8,
        "coatHung",
        spreeCoat([
          spreeCoatHangs(0),
          spreeCoatHangs(0.8),
          { at: 1.1, to: [-0.42, 0.5, 0.95], size: [0.72, 0.72, 0.6], turned: 10, tips: -10, right: 40, left: 40 },
          // Bunched up as it goes over his head, and then down to its full length.
          { at: 1.4, to: [-0.04, 0.6, 0.5], size: [0.95, 0.68, 0.95], right: 70, left: 70, by: "up" },
          { at: 1.48, to: [-0.02, 0.61, 0.46], size: [0.97, 0.68, 0.97], right: 75, left: 75 },
          { at: 1.75, to: SPREE_WEARS, right: 100, left: 100, by: "down" },
          { at: 1.84, to: SPREE_WEARS, size: [1.07, 0.93, 1.07], right: 60, left: 60 },
          { at: 2, to: SPREE_WEARS, right: 5, left: 5 },
          { at: 2.5, to: SPREE_WEARS },
          ...([[2.65, -24, 5], [2.9, 24, -6], [3.15, -24, 6], [3.4, 0, 0]] as const).map(([at, turned, tips]) => ({ at, to: SPREE_WEARS, turned, tips, right: 12 + Math.abs(turned) * 1.6, left: 12 + Math.abs(turned) * 1.6 })),
          // One sleeve, the other one: nobody there.
          { at: 3.6, to: SPREE_WEARS, right: 150 },
          { at: 3.8, to: SPREE_WEARS, right: 125 },
          { at: 3.95, to: SPREE_WEARS, right: 150 },
          { at: 4.15, to: SPREE_WEARS, right: 12, left: 150 },
          { at: 4.3, to: SPREE_WEARS, left: 125 },
          { at: 4.45, to: SPREE_WEARS, left: 150 },
          { at: 4.7, to: SPREE_WEARS },
          { at: 6.25, to: SPREE_WEARS },
          ...Array.from({ length: 12 }, (_, step) => ({ at: 6.25 + ((step + 1) * 1.4) / 12, to: [SPREE_WEARS[0], step % 2 ? 0 : 0.035, SPREE_WEARS[2]] as Vec3, turned: (step + 1) * 30, right: 30, left: 30, by: "evenly" as const })),
          { at: 7.9, to: SPREE_WEARS, turned: 360, size: [1.08, 0.94, 1.08] },
          { at: 8.1, to: SPREE_WEARS, turned: 360, size: [1.1, 0.66, 1.06], right: 8, left: 8 },
          { at: 8.2, to: SPREE_WEARS, turned: 360, size: [1.08, 0.7, 1.05], right: 14, left: 14 },
          { at: 9.1, to: SPREE_WEARS, turned: 360, size: [1.08, 0.69, 1.05] },
          { at: 9.35, to: [-0.5, 0.34, 0.5], turned: 375, size: [0.8, 0.66, 0.6], tips: 20, right: 40, left: 60 },
          { ...spreeCoatHangs(9.6, 10, 392) },
          { ...spreeCoatHangs(9.85, -6, 392) },
          { ...spreeCoatHangs(10.1, 3, 392) },
          { ...spreeCoatHangs(10.35, 0, 392) },
        ]),
      ),
    },
    // Sunglasses. Then he sees what they cost.
    coolShades: {
      clip: "coolShades",
      seconds: 10.2,
      faces: [{ at: 0, face: "bored" }, { at: 1.4, face: "smug" }, { at: 3.6, face: "bored" }, { at: 4.2, face: "excited" }, { at: 4.75, face: "guilty" }, { at: 8.9, face: "smug" }, { at: 9.7, face: "bored" }],
      him: [spreeHome(0), spreeHome(0.05), spreeHim(0.7, [-0.07, 0.4], 45), spreeHim(1.05, [-0.07, 0.4], 45), spreeHim(1.4, [-0.05, 0.42], 4), spreeHim(6.3, [-0.05, 0.42], 4), spreeHim(7.8, [-0.07, 0.4], 45), spreeHim(8.5, [-0.07, 0.4], 45), spreeHim(8.9, [-0.06, 0.4], 10), spreeHim(9.1, [-0.06, 0.4], 10), spreeHome(9.75)],
      things: {
        ...spreeThings(10.2, "shadesHung", {
          shades: [
            spreeShadesHang(0),
            spreeShadesHang(0.95),
            { at: 1.08, on: "left", to: [-0.04, 0.03, 0.05], turn: [0, 30, 0] },
            { at: 1.32, on: "left", to: [-0.12, 0.02, 0.04], turn: [0, 8, 0] },
            spreeShadesOn(1.45),
            spreeShadesOn(4.15),
            // Down his nose, so he can see it with his own eyes.
            { at: 4.35, on: "head", to: [0, 0.165, 0.3], turn: [-8, 0, 0], by: "down" },
            { at: 5.7, on: "head", to: [0, 0.165, 0.3], turn: [-8, 0, 0] },
            { at: 6, on: "head", to: [0, 0.2, 0.3] },
            { at: 6.2, on: "head", to: [0, 0.2, 0.3] },
            { at: 6.6, on: "left", to: [-0.13, 0.02, 0.05], turn: [0, 8, 0] },
            { at: 7.8, on: "left", to: [-0.02, 0.03, 0.04], turn: [0, 20, 0] },
            spreeShadesHang(8.15),
            spreeShadesHang(8.4),
            spreeShadesHang(8.6, 12),
            spreeShadesHang(8.8, -8),
            spreeShadesHang(9, 4),
            spreeShadesHang(9.2),
          ],
          tag: [
            spreeTagHangs(0),
            spreeTagHangs(0.95),
            { at: 1.1, on: "left", to: [-0.2, 0, 0.06], turn: [0, 0, 25] },
            { at: 1.32, on: "left", to: [-0.3, 0, 0.06], turn: [0, 0, -20] },
            ...([[1.45, 20], [1.65, -25], [1.85, 30], [2.1, -18], [2.35, 14], [2.5, -28], [2.7, 24], [2.95, -16], [3.2, 12], [3.45, -8], [3.75, 4]] as const).map(([at, tips]) => spreeTagAtEar(at, tips)),
            { at: 3.95, on: "right", to: [0.02, 0.04, 0.04] },
            { at: 4, on: "right", to: [0.02, 0.04, 0.04] },
            { at: 4.01, on: "right", to: [0.02, 0.04, 0.04], size: NONE, by: "jump" },
            { at: 5.64, on: "right", to: [0.02, 0.04, 0.04], size: NONE },
            { at: 5.65, on: "right", to: [0.02, 0.04, 0.04], by: "jump" },
            spreeTagAtEar(5.85),
            spreeTagAtEar(6.2),
            { at: 6.6, on: "left", to: [-0.3, 0, 0.06], turn: [0, 0, 8] },
            { at: 7.8, on: "left", to: [-0.24, -0.02, 0.04], turn: [0, 0, -4] },
            spreeTagHangs(8.15),
            ...([[8.4, 0], [8.6, 16], [8.85, -12], [9.1, 6], [9.4, 0]] as const).map(([at, tips]) => spreeTagHangs(at, tips)),
          ],
        }),
        longTag: [
          { at: 4, on: "right", to: [0.02, 0.02, 0.05], size: [0.6, 0.15, 1] },
          { at: 4.15, on: "right", to: [0.02, 0.02, 0.05], size: [1, 0.25, 1] },
          { at: 4.4, on: "right", to: [0.02, 0.02, 0.05], by: "down" },
          { at: 4.5, on: "right", to: [0.02, 0.02, 0.05], size: [1, 0.9, 1] },
          { at: 4.62, on: "right", to: [0.02, 0.02, 0.05] },
          { at: 5.35, on: "right", to: [0.02, 0.02, 0.05] },
          { at: 5.6, on: "right", to: [0.02, 0.02, 0.05], size: [0.7, 0.14, 1] },
          { at: 5.65, on: "right", to: [0.02, 0.02, 0.05], size: NONE },
        ],
      },
    },
  },
};

// --- The arcade: the cloud while he's out playing the machines -----------------
const ARCADE_COLORS = {
  floor: "#8E7CC3", dot: "#F6CF63", dotTwo: "#7FD0C7", pink: "#EF7F92", pinkDark: "#D9607A", inside: "#54468C", post: "#FFE9C9", sign: "#FFD35C",
  teal: "#5DB7AE", tealDark: "#43958D", top: "#FFF0D2", hole: "#3B3350", metal: "#DDE4EC", red: "#E4483B", mint: "#8FE3C4", rose: "#FF9DBB", knob: "#63BEF7", blue: "#86B6F2",
  bear: "#C68A54", duck: "#F8D25C", beak: "#F08A3C", frog: "#8CCB7A", bunny: "#FFF7EE", bunnyInner: "#F5A9B8", eye: "#2E2530", mole: "#8A6248", moleFace: "#E9C9A4", moleNose: "#F07F93",
};
/** Where the claw machine stands, and the one with the moles. He's between them, and turns round from one to the other. */
const ARCADE_CLAW: Vec3 = [-0.86, 0, 0.04];
const ARCADE_MOLES: Vec3 = [0.88, 0, 0.04];
const ARCADE_HIM = { to: vec3(-0.07, 0, -0.2), claw: -58, moles: 60 };
/** The claw machine's glass: from its toys up to its roof. */
const ARCADE_GLASS = { from: 0.5, to: 1.27 };
/** Its joystick stands on a shelf at its side, with a button behind it. */
const ARCADE_STICK: Vec3 = [-0.38, 0.69, 0.14];

/** These parts of a machine, where it stands. */
const arcadeAt = ([x, , z]: Vec3, parts: readonly Part[]): Part[] => parts.map((part) => ({ ...part, at: [part.at[0] + x, part.at[1], part.at[2] + z] }));
const arcadeEyes = (y: number, z: number, apart = 0.035, radius = 0.014): Part[] => [-1, 1].map((side): Part => ({ shape: "sphere", radius, at: [side * apart, y, z], color: ARCADE_COLORS.eye }));
/** A toy of the claw machine, standing at `at`: a head on a belly, with these ears. */
const arcadeToy = ([x, y, z]: Vec3, color: string, ears: readonly Part[]): Part[] => [
  { shape: "sphere", radius: 0.1, at: [x, y + 0.08, z], color },
  ...[{ shape: "sphere", radius: 0.095, at: [0, 0.22, 0.01], color } as const, ...arcadeEyes(0.235, 0.1), ...ears].map((part): Part => ({ ...part, at: [part.at[0] + x, part.at[1] + y, part.at[2] + z] })),
];
const arcadeRoundEars = (color: string): Part[] => [-1, 1].map((side): Part => ({ shape: "sphere", radius: 0.038, at: [side * 0.07, 0.3, 0], color }));
/** The rabbit: the one toy that gets anywhere. Its ears are what the claw takes it by. */
const ARCADE_BUNNY: readonly Part[] = [
  ...arcadeToy([0, 0, 0], ARCADE_COLORS.bunny, [
    ...[-1, 1].flatMap((side): Part[] => [
      { shape: "capsule", radius: 0.032, length: 0.12, at: [side * 0.045, 0.37, -0.01], turn: [0, 0, side * -9], color: ARCADE_COLORS.bunny },
      { shape: "capsule", radius: 0.016, length: 0.09, at: [side * 0.046, 0.37, 0.014], turn: [0, 0, side * -9], color: ARCADE_COLORS.bunnyInner },
    ]),
    { shape: "sphere", radius: 0.018, at: [0, 0.2, 0.105], color: ARCADE_COLORS.bunnyInner },
  ]),
  ...[-1, 1].flatMap((side): Part[] => [
    { shape: "capsule", radius: 0.028, length: 0.06, at: [side * 0.095, 0.1, 0.04], turn: [-50, 0, side * 30], color: ARCADE_COLORS.bunny },
    { shape: "sphere", radius: 0.042, at: [side * 0.06, 0.025, 0.08], color: ARCADE_COLORS.bunny },
  ]),
];
/** Three fingers round a hub, on a cable that goes up into the roof. They close by the whole of it getting narrower. */
const ARCADE_GRABBER: readonly Part[] = [
  { shape: "capsule", radius: 0.014, length: 0.3, at: [0, 0.19, 0], color: ARCADE_COLORS.post },
  { shape: "sphere", radius: 0.06, at: [0, 0, 0], color: ARCADE_COLORS.red },
  ...[-90, 30, 150].flatMap((round): Part[] => {
    const [x, z] = [Math.sin(degrees(round)), Math.cos(degrees(round))];
    return [
      { shape: "pipe", radius: 0.02, path: [[0, 0, 0], [x * 0.12, -0.02, z * 0.12], [x * 0.15, -0.11, z * 0.15], [x * 0.07, -0.19, z * 0.07]], at: [0, 0, 0], color: ARCADE_COLORS.metal },
    ];
  }),
];
const ARCADE_JOYSTICK: readonly Part[] = [
  { shape: "capsule", radius: 0.016, length: 0.1, at: [0, 0.06, 0], color: ARCADE_COLORS.post },
  { shape: "sphere", radius: 0.06, at: [0, 0.15, 0], color: ARCADE_COLORS.knob },
];
/** A soft hammer: its handle up from where it's held, its head across the top. */
const ARCADE_HAMMER: readonly Part[] = [
  { shape: "capsule", radius: 0.02, length: 0.3, at: [0, 0.12, 0], color: ARCADE_COLORS.sign },
  { shape: "cylinder", radius: 0.085, height: 0.2, at: [0, 0.32, 0], turn: [0, 0, 90], color: ARCADE_COLORS.red },
  ...[-1, 1].map((side): Part => ({ shape: "cylinder", radius: 0.095, height: 0.035, at: [side * 0.1, 0.32, 0], turn: [0, 0, 90], color: ARCADE_COLORS.sign })),
];
/** A mole, from the top of its hole up. */
const ARCADE_MOLE: readonly Part[] = [
  { shape: "capsule", radius: 0.09, length: 0.2, at: [0, 0.02, 0], color: ARCADE_COLORS.mole },
  { shape: "sphere", radius: 0.058, stretch: [1.15, 0.8, 0.7], at: [0, 0.1, 0.065], color: ARCADE_COLORS.moleFace },
  { shape: "sphere", radius: 0.027, at: [0, 0.125, 0.108], color: ARCADE_COLORS.moleNose },
  ...arcadeEyes(0.165, 0.076, 0.034, 0.015),
];
/** Where the holes are, and the moles' names. */
const ARCADE_HOLES: Readonly<Record<"moleOne" | "moleTwo" | "moleThree", Vec3>> = { moleOne: [0.68, 0.6, 0.14], moleTwo: [0.92, 0.6, -0.06], moleThree: [1.16, 0.6, 0.14] };
type ArcadeMole = keyof typeof ARCADE_HOLES;
/** A mole that comes up at each of these moments, for so long, and goes down again. It's not there for the rest. */
const arcadeMole = (mole: ArcadeMole, ups: readonly (readonly [at: number, down: number, high?: number])[] = []): CloudKey[] => {
  const [x, y, z] = ARCADE_HOLES[mole];
  const low: CloudKey = { at: 0, on: "set", to: [x, y - 0.26, z], turn: [0, -18, 0], size: NONE };
  return [
    low,
    ...ups.flatMap(([at, down, high = 0.02]): CloudKey[] => [
      { ...low, at },
      { ...low, at: at + 0.16, to: [x, y + high + 0.03, z], size: [0.93, 1.1, 0.93], by: "up" },
      { ...low, at: at + 0.26, to: [x, y + high, z], size: [1, 1, 1] },
      { ...low, at: down, to: [x, y + high, z], size: [1, 1, 1] },
      { ...low, at: down + 0.1, by: "down" },
    ]),
  ];
};

const ARCADE_STARS: readonly Part[] = [0, 120, 240].flatMap((round): Part[] => {
  const [x, z] = [Math.sin(degrees(round)) * 0.3, Math.cos(degrees(round)) * 0.3];
  return ([[0, 0, 0], [0, 0, 60], [0, 0, 120], [90, 0, 0]] as const).map((turn): Part => ({ shape: "capsule", radius: 0.024, length: 0.09, at: [x, 0, z], turn, color: ARCADE_COLORS.sign }));
});

/** The cloud's own edge: puffs along the front of the floor, and up both sides, clear of the machines. */
const ARCADE_RIM: readonly Part[] = (
  [
    [-0.35, -0.2, 1.4, 0.2], [-0.02, -0.2, 1.4, 0.23], [0.34, -0.2, 1.4, 0.2], [0.66, -0.2, 1.4, 0.24], [0.96, -0.16, 1.4, 0.24], [1.3, -0.06, 1.35, 0.3],
    [-1.6, 0.35, -0.1, 0.33], [-1.58, 0.8, -0.2, 0.36], [1.62, 0.4, -0.1, 0.33], [1.6, 0.84, -0.2, 0.36],
  ] as const
).map(([x, y, z, radius]): Part => ({ shape: "sphere", radius, at: [x, y, z], color: "#FFFFFF" }));

/** The claw in its machine: `x` along it from its middle, `up` from its toys (0) to its roof (1), and how far open. */
const arcadeClaw = (at: number, x: number, up: number, open = 1, by?: CloudKey["by"]): CloudKey => ({ at, on: "set", to: [ARCADE_CLAW[0] + x, 0.9 + 0.27 * up, 0.08], size: [0.62 + 0.5 * open, 1, 0.62 + 0.5 * open], ...(by && { by }) });
/** The joystick, leaned over to our right by this many degrees. */
const arcadeStick = (at: number, over: number): CloudKey => ({ at, on: "set", to: ARCADE_STICK, turn: [0, 0, -over] });
const ARCADE_BUNNY_AT: Vec3 = [ARCADE_CLAW[0] + 0.04, ARCADE_GLASS.from + 0.02, 0.12];
/** On its head at the corner of the moles' machine, its handle up. */
const ARCADE_HAMMER_AT: CloudKey = { at: 0, on: "set", to: [0.47, 1.01, 0.2], turn: [0, 0, -180] };
const arcadeHim = (at: number, turned: number, to: Vec3 = ARCADE_HIM.to): CloudKey => ({ at, on: "set", to, turn: [0, turned, 0] });
/** Where he dances: a little nearer to us, clear of both machines. */
const ARCADE_DANCES: Vec3 = [0.04, 0, 0.2];
/** What's there in every act, as it is when nothing happens to it. */
const ARCADE_STILL: Readonly<Record<string, CloudKey[]>> = {
  bunny: [{ at: 0, on: "set", to: ARCADE_BUNNY_AT, turn: [0, 14, 0] }],
  hammer: [ARCADE_HAMMER_AT],
  moleOne: arcadeMole("moleOne"),
  moleTwo: arcadeMole("moleTwo"),
  moleThree: arcadeMole("moleThree"),
  rim: [{ at: 0, on: "set", to: [0, 0, 0] }],
};

/** Every light on both machines: the warm ones are one thing to draw, and the cool ones another. Each that glowed by itself would be one more. */
const ARCADE_LIGHTS: readonly Part[] = (
  [
    [
      "#8F5230",
      // The claw machine's sign, two of the bulbs along its roof, and its button.
      [
        { shape: "capsule", radius: 0.1, length: 0.5, at: [0, 1.43, 0.05], turn: [0, 0, 90], color: ARCADE_COLORS.sign },
        ...[-0.3, 0.1].map((x): Part => ({ shape: "sphere", radius: 0.038, at: [x, 1.32, 0.37], color: ARCADE_COLORS.sign })),
        { shape: "cylinder", radius: 0.05, height: 0.05, at: [0.5, 0.7, -0.12], color: ARCADE_COLORS.red },
      ],
      // The rings on the moles' board, and two lights on its front.
      [
        { shape: "torus", radius: 0.2, tube: 0.024, at: [-0.02, 0.94, -0.25], color: ARCADE_COLORS.rose },
        { shape: "torus", radius: 0.12, tube: 0.022, at: [-0.02, 0.94, -0.25], color: ARCADE_COLORS.sign },
        { shape: "sphere", radius: 0.055, stretch: [1, 1, 0.4], at: [-0.26, 0.3, 0.315], color: ARCADE_COLORS.rose },
        { shape: "sphere", radius: 0.055, stretch: [1, 1, 0.4], at: [0, 0.3, 0.315], color: ARCADE_COLORS.sign },
      ],
    ],
    [
      "#2C7F84",
      [-0.1, 0.3].map((x): Part => ({ shape: "sphere", radius: 0.038, at: [x, 1.32, 0.37], color: ARCADE_COLORS.mint })),
      [
        { shape: "sphere", radius: 0.045, stretch: [1, 1, 0.5], at: [-0.02, 0.94, -0.25], color: ARCADE_COLORS.mint },
        { shape: "sphere", radius: 0.055, stretch: [1, 1, 0.4], at: [0.26, 0.3, 0.315], color: ARCADE_COLORS.blue },
      ],
    ],
  ] satisfies [glow: string, claw: Part[], moles: Part[]][]
).map(([glow, claw, moles]): Part => ({ shape: "joined", at: [0, 0, 0], color: "#FFFFFF", glow, parts: [...arcadeAt(ARCADE_CLAW, claw), ...arcadeAt(ARCADE_MOLES, moles)] }));

const ARCADE: CloudScene = {
  stage: { size: 0.66, up: 0.745 },
  turned: ARCADE_HIM.claw,
  set: {
    name: "arcade",
    pivot: [0, 0, 0],
    parts: [
      { shape: "box", size: [2.7, 0.1, 1.8], round: 0.04, at: [0, -0.05, 0.5], color: ARCADE_COLORS.floor },
      ...([[-0.15, 0.75], [0.3, 0.4], [0.2, 1.05], [-0.5, 1], [0.65, 0.8], [-0.9, 0.7], [1.05, 1.02], [-0.02, 0.2]] as const).map(([x, z], index): Part => ({ shape: "cylinder", radius: 0.05, height: 0.02, at: [x, 0, z], color: index % 2 ? ARCADE_COLORS.dot : ARCADE_COLORS.dotTwo })),
      // The claw machine: what it stands on, with the flap a toy would come out of, its back, its posts and its roof.
      ...arcadeAt(ARCADE_CLAW, [
        { shape: "box", size: [0.86, 0.5, 0.7], round: 0.06, at: [0, 0.25, 0], color: ARCADE_COLORS.pink },
        { shape: "box", size: [0.36, 0.25, 0.03], round: 0.014, corner: 0.05, at: [0.16, 0.25, 0.345], color: ARCADE_COLORS.post },
        { shape: "box", size: [0.28, 0.17, 0.03], round: 0.014, corner: 0.04, at: [0.16, 0.25, 0.356], color: ARCADE_COLORS.hole },
        { shape: "box", size: [0.82, 0.8, 0.04], round: 0.018, at: [0, 0.88, -0.32], color: ARCADE_COLORS.inside },
        ...([[-1, -1], [1, -1], [-1, 1], [1, 1]] as const).map(([x, z]): Part => ({ shape: "capsule", radius: 0.026, length: 0.76, at: [x * 0.395, 0.88, z * 0.315], color: ARCADE_COLORS.post })),
        { shape: "box", size: [0.9, 0.13, 0.74], round: 0.05, at: [0, 1.32, 0], color: ARCADE_COLORS.pink },
        // Its shelf.
        { shape: "box", size: [0.24, 0.07, 0.5], round: 0.03, at: [0.49, 0.65, 0.04], color: ARCADE_COLORS.post },
        { shape: "box", size: [0.12, 0.3, 0.36], round: 0.04, at: [0.44, 0.5, 0.04], color: ARCADE_COLORS.pinkDark },
        // Its other toys.
        ...arcadeToy([-0.27, 0.5, 0.17], ARCADE_COLORS.bear, arcadeRoundEars(ARCADE_COLORS.bear)),
        ...arcadeToy([0.28, 0.48, 0.19], ARCADE_COLORS.duck, [{ shape: "sphere", radius: 0.035, stretch: [1.3, 0.6, 1], at: [0, 0.21, 0.11], color: ARCADE_COLORS.beak }]),
        ...arcadeToy([-0.12, 0.56, -0.14], ARCADE_COLORS.frog, arcadeRoundEars(ARCADE_COLORS.frog)),
        ...arcadeToy([0.2, 0.54, -0.14], ARCADE_COLORS.rose, arcadeRoundEars(ARCADE_COLORS.rose)),
      ]),
      // The moles' machine: a low chest with three holes in its top, and a board behind.
      ...arcadeAt(ARCADE_MOLES, [
        { shape: "box", size: [0.86, 0.54, 0.62], round: 0.07, at: [0, 0.27, 0], color: ARCADE_COLORS.teal },
        { shape: "box", size: [0.92, 0.07, 0.68], round: 0.03, at: [0, 0.565, 0], color: ARCADE_COLORS.top },
        { shape: "box", size: [0.76, 0.62, 0.07], round: 0.03, corner: 0.03, at: [-0.02, 0.86, -0.3], color: ARCADE_COLORS.tealDark },
      ]),
      ...Object.values(ARCADE_HOLES).flatMap(([x, y, z]): Part[] => [
        { shape: "cylinder", radius: 0.105, height: 0.012, at: [x, y, z], color: ARCADE_COLORS.hole },
        { shape: "torus", radius: 0.108, tube: 0.018, at: [x, y + 0.004, z], turn: [90, 0, 0], color: ARCADE_COLORS.pink },
      ]),
      ...ARCADE_LIGHTS,
    ],
  },
  wears: [],
  things: {
    claw: ARCADE_GRABBER,
    stick: ARCADE_JOYSTICK,
    bunny: ARCADE_BUNNY,
    hammer: ARCADE_HAMMER,
    moleOne: ARCADE_MOLE,
    moleTwo: ARCADE_MOLE,
    moleThree: ARCADE_MOLE,
    moleHammer: ARCADE_HAMMER,
    stars: ARCADE_STARS,
    cover: COVER,
    rim: ARCADE_RIM,
  },
  ofCloud: ["cover", "rim"],
  // At the claw machine: he leans whichever way the claw goes, all of him. Down it goes, and up again with nothing.
  plain: {
    clip: "playClaw",
    seconds: 5.2,
    faces: [
      { at: 0, face: "excited" },
      { at: 4.2, face: "bored" },
      { at: 4.9, face: "excited" },
    ],
    him: [arcadeHim(0, ARCADE_HIM.claw)],
    things: {
      ...ARCADE_STILL,
      claw: [arcadeClaw(0, 0, 1), arcadeClaw(0.15, 0, 1), arcadeClaw(0.9, -0.22, 1), arcadeClaw(1.2, -0.22, 1), arcadeClaw(2.1, 0.22, 1), arcadeClaw(2.4, 0.22, 1), arcadeClaw(2.9, 0.1, 1), arcadeClaw(3.05, 0.1, 1), arcadeClaw(3.5, 0.1, 0.15), arcadeClaw(3.7, 0.1, 0.15, 0), arcadeClaw(4.3, 0.1, 1, 0), arcadeClaw(4.6, 0.1, 1), arcadeClaw(5.2, 0, 1)],
      stick: [arcadeStick(0, 0), arcadeStick(0.25, -26), arcadeStick(0.9, -26), arcadeStick(1.2, 0), arcadeStick(1.4, 26), arcadeStick(2.35, 26), arcadeStick(2.9, 0)],
      // Somebody's waiting for him over there.
      moleTwo: arcadeMole("moleTwo", [[2.5, 4]]),
    },
  },
  gags: {
    // The claw has the rabbit! He's dancing already, with his back to it.
    dancesTooSoon: {
      clip: "dancesTooSoon",
      seconds: 8,
      faces: [
        { at: 0, face: "excited" },
        { at: 2.4, face: "smug" },
        { at: 4.9, face: "excited" },
        { at: 6.25, face: "bored" },
      ],
      him: [arcadeHim(0, ARCADE_HIM.claw), arcadeHim(1.95, ARCADE_HIM.claw), arcadeHim(2.35, 8, ARCADE_DANCES), arcadeHim(5.45, 8, ARCADE_DANCES), arcadeHim(5.85, ARCADE_HIM.claw)],
      things: {
        ...ARCADE_STILL,
        claw: [arcadeClaw(0, 0, 1), arcadeClaw(0.15, 0.04, 1), arcadeClaw(0.55, 0.04, 0.1), arcadeClaw(0.8, 0.04, 0.1, 0), arcadeClaw(1.6, 0.04, 1, 0), arcadeClaw(2.6, 0.04, 1, 0), arcadeClaw(4.1, 0.2, 1, 0), arcadeClaw(4.2, 0.2, 1, 1.15), arcadeClaw(7, 0.2, 1), arcadeClaw(7.7, 0, 1)],
        stick: [arcadeStick(0, 0), arcadeStick(8, 0)],
        bunny: [
          { at: 0, on: "set", to: ARCADE_BUNNY_AT, turn: [0, 14, 0] },
          { at: 0.8, on: "set", to: ARCADE_BUNNY_AT, turn: [0, 14, 0] },
          { at: 1.6, on: "set", to: [ARCADE_BUNNY_AT[0], ARCADE_BUNNY_AT[1] + 0.243, 0.1], turn: [0, 14, 0] },
          { at: 2, on: "set", to: [ARCADE_BUNNY_AT[0], ARCADE_BUNNY_AT[1] + 0.243, 0.1], turn: [0, 14, 5] },
          { at: 2.6, on: "set", to: [ARCADE_BUNNY_AT[0], ARCADE_BUNNY_AT[1] + 0.243, 0.1], turn: [0, 14, -6] },
          { at: 4.1, on: "set", to: [ARCADE_BUNNY_AT[0] + 0.16, ARCADE_BUNNY_AT[1] + 0.243, 0.1], turn: [0, 14, 0] },
          { at: 4.4, on: "set", to: [ARCADE_BUNNY_AT[0] + 0.1, ARCADE_BUNNY_AT[1], 0.14], turn: [0, 14, 30], size: [1.12, 0.85, 1.12], by: "down" },
          { at: 4.6, on: "set", to: [ARCADE_BUNNY_AT[0] + 0.06, ARCADE_BUNNY_AT[1] + 0.06, 0.14], turn: [0, 14, 10] },
          { at: 4.8, on: "set", to: ARCADE_BUNNY_AT, turn: [0, 14, 0], by: "down" },
        ],
      },
    },
    // Left! Right! Further! He leans so far that the joystick comes off. Nobody saw that.
    stickComesOff: {
      clip: "stickComesOff",
      seconds: 8,
      faces: [
        { at: 0, face: "excited" },
        { at: 2.25, face: "guilty" },
        { at: 5.7, face: "smug" },
        { at: 6.2, face: "guilty" },
        { at: 7.2, face: "excited" },
      ],
      // He turns to us a little with what he has there.
      him: [arcadeHim(0, ARCADE_HIM.claw), arcadeHim(2.3, ARCADE_HIM.claw), arcadeHim(2.8, -18), arcadeHim(4.85, -18), arcadeHim(5.2, ARCADE_HIM.claw)],
      things: {
        ...ARCADE_STILL,
        claw: [arcadeClaw(0, 0, 1), arcadeClaw(0.7, -0.22, 1), arcadeClaw(0.9, -0.22, 1), arcadeClaw(2, 0.24, 1), arcadeClaw(7.1, 0.24, 1), arcadeClaw(7.8, 0, 1)],
        stick: [
          arcadeStick(0, 0), arcadeStick(0.2, -26), arcadeStick(0.8, -26), arcadeStick(1.1, 26), arcadeStick(2.1, 38),
          { at: 2.12, on: "left", to: [0.02, -0.13, 0.03], turn: [0, 0, -38] },
          { at: 2.6, on: "left", to: [0.02, -0.13, 0.03], turn: [0, 0, 10] },
          { at: 3.3, on: "left", to: [0.02, -0.13, 0.03], turn: [0, 0, 0] },
          { at: 5.2, on: "left", to: [0.02, -0.13, 0.03], turn: [0, 0, 0] },
          arcadeStick(5.45, 0), arcadeStick(6.05, 0), arcadeStick(6.35, 74), arcadeStick(6.43, 66), arcadeStick(6.5, 74), arcadeStick(6.85, 74), arcadeStick(7.1, 0),
        ],
      },
    },
    // One mole, two moles... where have they gone? One of them has a hammer of its own.
    moleHitsBack: {
      clip: "moleHitsBack",
      seconds: 8,
      faces: [
        { at: 0, face: "excited" },
        { at: 3, face: "bored" },
        { at: 4.36, face: "asleep" },
        { at: 5.5, face: "oneEye" },
        { at: 6.5, face: "bored" },
        { at: 7.4, face: "excited" },
      ],
      him: [arcadeHim(0, ARCADE_HIM.claw), arcadeHim(0.2, ARCADE_HIM.claw), arcadeHim(0.7, ARCADE_HIM.moles), arcadeHim(6.9, ARCADE_HIM.moles), arcadeHim(7.45, ARCADE_HIM.claw)],
      things: {
        ...ARCADE_STILL,
        claw: [arcadeClaw(0, 0, 1)],
        stick: [arcadeStick(0, 0)],
        hammer: [
          ARCADE_HAMMER_AT,
          { ...ARCADE_HAMMER_AT, at: 0.85 },
          { at: 0.98, on: "right", to: [0, 0, 0], turn: [0, 0, -95] },
          { at: 1.15, on: "right", to: [0, 0, 0], turn: [0, 0, -40] },
          { at: 1.4, on: "right", to: [0, 0, 0], turn: [0, 0, 35] },
          { at: 1.55, on: "right", to: [0, 0, 0], turn: [10, 0, -84], by: "down" },
          { at: 1.7, on: "right", to: [0, 0, 0], turn: [10, 0, -80] },
          { at: 2, on: "right", to: [0, 0, 0], turn: [0, 0, 30] },
          { at: 2.2, on: "right", to: [0, 0, 0], turn: [0, 0, 35] },
          { at: 2.35, on: "right", to: [0, 0, 0], turn: [0, 0, -84], by: "down" },
          { at: 2.5, on: "right", to: [0, 0, 0], turn: [0, 0, -80] },
          { at: 3, on: "right", to: [0, 0, 0], turn: [0, 0, 30] },
          { at: 4.35, on: "right", to: [0, 0, 0], turn: [0, 0, 30] },
          { at: 4.85, on: "right", to: [0, 0, 0], turn: [0, 0, 165] },
          { at: 6.2, on: "right", to: [0, 0, 0], turn: [0, 0, 165] },
          { ...ARCADE_HAMMER_AT, at: 6.6, turn: [0, 0, 180] },
        ],
        moleOne: [...arcadeMole("moleOne", [[1.15, 1.54]])],
        moleTwo: [...arcadeMole("moleTwo", [[1.95, 2.34], [3.35, 4.75, 0.12]])],
        moleThree: [...arcadeMole("moleThree", [[4.5, 5.6]])],
        moleHammer: [
          { at: 3.35, on: "set", to: [0.84, 0.45, 0.04], turn: [0, 0, 0], size: NONE },
          { at: 3.6, on: "set", to: [0.84, 0.78, 0.04], turn: [0, 0, -20], size: [0.9, 0.9, 0.9] },
          { at: 4.05, on: "set", to: [0.84, 0.8, 0.04], turn: [0, 0, -38], size: [0.9, 0.9, 0.9] },
          { at: 4.22, on: "set", to: [0.84, 0.8, 0.04], turn: [0, 0, -42], size: [0.9, 0.9, 0.9] },
          { at: 4.36, on: "set", to: [0.76, 0.9, 0.04], turn: [0, 0, 58], size: [0.9, 0.9, 0.9], by: "down" },
          { at: 4.6, on: "set", to: [0.78, 0.86, 0.04], turn: [0, 0, 40], size: [0.9, 0.9, 0.9] },
          { at: 4.75, on: "set", to: [0.8, 0.78, 0.04], turn: [0, 0, 0], size: [0.9, 0.9, 0.9] },
          { at: 4.87, on: "set", to: [0.86, 0.42, -0.02], turn: [0, 0, 0], size: NONE },
        ],
        stars: [
          { at: 4.36, on: "head", to: [0, 0.5, 0], size: NONE },
          { at: 4.5, on: "head", to: [0, 0.56, 0], turn: [0, 40, 0] },
          ...[1, 2, 3, 4, 5].map((step): CloudKey => ({ at: 4.5 + step * 0.35, on: "head", to: [0, 0.56, 0], turn: [0, 40 + step * 110, 0], by: "evenly" })),
          { at: 6.5, on: "head", to: [0, 0.56, 0], turn: [0, 680, 0], size: NONE },
        ],
      },
    },
    // The rabbit at the joystick, and him in with the toys. It very nearly wins him.
    swapsPlaces: {
      clip: "swapsPlaces",
      seconds: 8,
      faces: [
        { at: 0, face: "excited" },
        { at: 0.5, face: "bored" },
        { at: 1.1, face: "guilty" },
        { at: 1.7, face: "excited" },
        { at: 3.6, face: "guilty" },
        { at: 4.5, face: "excited" },
        { at: 5.5, face: "bored" },
        { at: 7.4, face: "excited" },
      ],
      him: [arcadeHim(0, ARCADE_HIM.claw), arcadeHim(1.79, ARCADE_HIM.claw), { ...arcadeHim(1.8, 6, [ARCADE_CLAW[0], -0.46, 0]), by: "jump" }, arcadeHim(4.3, 6, [ARCADE_CLAW[0], -0.46, 0]), arcadeHim(5, 6, [ARCADE_CLAW[0], -0.35, 0]), arcadeHim(5.3, 6, [ARCADE_CLAW[0], -0.35, 0]), { ...arcadeHim(5.45, 6, [ARCADE_CLAW[0], -0.47, 0]), by: "down" }, arcadeHim(5.6, 6, [ARCADE_CLAW[0], -0.44, 0]), arcadeHim(5.75, 6, [ARCADE_CLAW[0], -0.46, 0]), arcadeHim(6.79, 6, [ARCADE_CLAW[0], -0.46, 0]), { ...arcadeHim(6.8, ARCADE_HIM.claw), by: "jump" }],
      things: {
        ...ARCADE_STILL,
        cover: [...cover(1.4), ...cover(6.4)].map((key): CloudKey => ({ ...key, to: [-0.32, 0.8, 1.7] })),
        claw: [arcadeClaw(0, 0, 1), arcadeClaw(1.79, 0, 1), arcadeClaw(1.8, 0.2, 1.1, 1.6, "jump"), arcadeClaw(2.6, 0.2, 1.1, 1.6), arcadeClaw(3.1, -0.16, 1.1, 1.6), arcadeClaw(3.5, 0, 1.1, 1.6), arcadeClaw(3.7, 0, 1.1, 1.6), arcadeClaw(4.1, 0, 0.75, 1.6), arcadeClaw(4.3, 0, 0.75, 1), arcadeClaw(5, 0, 1.15, 1), arcadeClaw(5.3, 0, 1.15, 1.6), arcadeClaw(6.79, 0, 1.1, 1.6), arcadeClaw(6.8, 0, 1, 1, "jump")],
        stick: [arcadeStick(0, 0), arcadeStick(2.4, 0), arcadeStick(2.65, -26), arcadeStick(3, -26), arcadeStick(3.2, 24), arcadeStick(3.5, 0)],
        bunny: [
          { at: 0, on: "set", to: ARCADE_BUNNY_AT, turn: [0, 14, 0] },
          { at: 1.79, on: "set", to: ARCADE_BUNNY_AT, turn: [0, 14, 0] },
          ...([[1.8, 0], [2.4, 0], [2.65, 14], [3, 14], [3.2, -14], [3.5, 0], [4.3, 0], [4.5, -5], [4.7, 5], [4.9, -5], [5.1, 5], [5.3, 0], [5.5, 0]] as const).map(([at, over], index): CloudKey => ({ at, on: "set", to: [-0.2, 0.63, 0.1], turn: [0, -38, over], size: [1.75, 1.75, 1.75], ...(index === 0 && { by: "jump" as const }) })),
          { at: 5.8, on: "set", to: [-0.2, 0.63, 0.1], turn: [0, 20, 0], size: [1.75, 1.75, 1.75] },
          { at: 6.79, on: "set", to: [-0.2, 0.63, 0.1], turn: [0, 20, 0], size: [1.75, 1.75, 1.75] },
          { at: 6.8, on: "set", to: ARCADE_BUNNY_AT, turn: [0, 14, 0], by: "jump" },
        ],
      },
    },
  },
};

// --- The beach: the cloud while he's out at it ------------------------------------
// The home stands on a beach of its own, so this one is plainly another, small place: a
// round island with his towel and his parasol. It has the same sand and sea colours, only
// written a little lighter and bluer, as the light in the cloud is warm.
const BEACH_TRIP_COLORS = {
  sand: "#F3DDC2", foam: BEACH_DAY.foam, sea: "#9FDCEB", seaBack: "#B4E4EE", seaFar: "#C9EBF0",
  red: "#E0603A", cream: "#FFF3DF", pole: "#FFF8EC", knob: "#F2C14E", towel: "#B9A7DB", towelStripe: "#FFF3DF", frame: "#F6CF63", lens: "#37313F", shine: "#FFFFFF",
};
/** Where he lies, and which way his feet go: to the right, turned a little to us. */
const BEACH_TRIP_HIM = { to: vec3(-0.08, 0, 0.1), turned: 62 };
/** A place measured from him as he lies there: where that is on the island. */
const beachTripFromHim = ([x, y, z]: Vec3): Vec3 => {
  const [placeX, , placeZ] = fromHim(BEACH_TRIP_HIM.to, [x, z], BEACH_TRIP_HIM.turned);
  return [placeX, y, placeZ];
};
const BEACH_TRIP_LIES: CloudKey = { at: 0, on: "set", to: BEACH_TRIP_HIM.to, turn: [0, BEACH_TRIP_HIM.turned, 0] };

/** Where his parasol stands, how tall its pole is, and how its top tips, in degrees. */
const BEACH_TRIP_PARASOL = { at: vec3(-0.74, 0, -0.22), tall: 1.42, tips: vec3(10, 0, -9), wide: 0.62, petals: 8 };
const BEACH_TRIP_TOP: readonly Part[] = [
  ...Array.from({ length: BEACH_TRIP_PARASOL.petals }, (_, index): Part => {
    const angle = (index * 360) / BEACH_TRIP_PARASOL.petals;
    const out = BEACH_TRIP_PARASOL.wide / 2;
    return { shape: "cushion", size: [BEACH_TRIP_PARASOL.wide, 0.13, index % 2 ? 0.5 : 0.34], corner: 0.8, puff: 0.8, at: [out * Math.cos(degrees(angle)), index % 2 ? -0.112 : -0.09, -out * Math.sin(degrees(angle))], turn: [0, angle, -22], color: index % 2 ? BEACH_TRIP_COLORS.cream : BEACH_TRIP_COLORS.red };
  }),
  { shape: "sphere", radius: 0.2, stretch: [1, 0.28, 1], at: [0, 0.012, 0], color: BEACH_TRIP_COLORS.red },
  { shape: "sphere", radius: 0.055, at: [0, 0.075, 0], color: BEACH_TRIP_COLORS.knob },
];
/** The top on its pole, tipped `further` to our left than it is as he lies there. */
const beachTripTop = (at: number, further = 0): CloudKey => {
  const { at: foot, tall, tips } = BEACH_TRIP_PARASOL;
  return { at, on: "set", to: [foot[0], tall, foot[2]], turn: [tips[0], tips[1], tips[2] + further] };
};
/** A row of waves, as wide as the island: its round tops, `apart` from one to the next, with a line of foam along them. `tall` is how far it reaches down. */
const beachTripWaves = (count: number, apart: number, tall: number, color: string): readonly Part[] => [
  { shape: "box", size: [count * apart, tall, 0.03], round: 0.012, at: [0, -tall / 2, 0], color },
  ...Array.from({ length: count }, (_, index): Part[] => {
    const x = (index - (count - 1) / 2) * apart;
    return [
      { shape: "sphere", radius: apart * 0.52, stretch: [1, 0.36, 0.08], at: [x, 0, 0], color },
      { shape: "sphere", radius: apart * 0.52, stretch: [1, 0.36, 0.06], at: [x, 0.02, -0.006], color: BEACH_TRIP_COLORS.foam },
    ];
  }).flat(),
];
/** The waves go from side to side behind the island, each row its own way, once there and back in `seconds`. */
const beachTripSwell = (seconds: number, times: number, at: Vec3, far: number): readonly CloudKey[] =>
  Array.from({ length: times * 4 + 1 }, (_, quarter): CloudKey => {
    const swing = Math.round(Math.sin((quarter * Math.PI) / 2));
    const high = quarter % 2;
    return { at: (quarter * seconds) / (times * 4), on: "set", to: [at[0] + swing * far, at[1] + high * 0.025, at[2]] };
  });
/** What's the same all through an act, however long: the waves, and the top of his parasol. Each act takes a whole number of swells. */
const beachTripSea = (seconds: number): Readonly<Record<string, readonly CloudKey[]>> => {
  const times = Math.round(seconds / 4);
  return { beachTripNearWaves: beachTripSwell(seconds, times, [0, 0.1, -0.76], 0.06), beachTripFarWaves: beachTripSwell(seconds, times, [0.1, 0.24, -0.79], -0.05), beachTripParasolTop: [beachTripTop(0)] };
};
/** His sunglasses, measured from his neck: on his nose, and pushed up into his fur. */
const BEACH_TRIP_GLASSES: readonly Part[] = [
  ...[1, -1].flatMap((side): Part[] => [
    { shape: "sphere", radius: 0.083, stretch: [1, 0.86, 0.28], at: [side * 0.09, 0, 0], color: BEACH_TRIP_COLORS.frame },
    { shape: "sphere", radius: 0.066, stretch: [1, 0.84, 0.34], at: [side * 0.09, -0.002, 0.008], color: BEACH_TRIP_COLORS.lens },
    { shape: "sphere", radius: 0.016, stretch: [1.2, 0.8, 0.5], at: [side * 0.09 - 0.022, 0.022, 0.026], color: BEACH_TRIP_COLORS.shine },
    { shape: "pipe", radius: 0.014, path: [[side * 0.16, 0.01, -0.005], [side * 0.235, 0.015, -0.1], [side * 0.25, 0.015, -0.24]], at: [0, 0, 0], color: BEACH_TRIP_COLORS.frame },
  ]),
  { shape: "capsule", radius: 0.014, length: 0.04, at: [0, 0.012, 0.004], turn: [0, 0, 90], color: BEACH_TRIP_COLORS.frame },
];
const BEACH_TRIP_GLASSES_ON = { on: "head", to: vec3(0, 0.242, 0.272) } as const;
const BEACH_TRIP_GLASSES_UP = { on: "head", to: vec3(0, 0.4, 0.21), turn: vec3(-42, 0, 0) } as const;
/** They're up in his fur between `from` and `until`, so his eyes show. */
const beachTripGlasses = (from: number, until: number): readonly CloudKey[] => [
  { at: 0, ...BEACH_TRIP_GLASSES_ON },
  { at: from, ...BEACH_TRIP_GLASSES_ON },
  { at: from + 0.18, ...BEACH_TRIP_GLASSES_UP, by: "up" },
  { at: until, ...BEACH_TRIP_GLASSES_UP },
  { at: until + 0.16, ...BEACH_TRIP_GLASSES_ON, by: "down" },
];
const BEACH_TRIP_GULL_COLORS = { white: "#FFFFFF", wing: "#9FB0C6", beak: "#F0A03C", eye: "#2A1E18" };
/** A gull, measured from between its feet, looking to the left: its body, its wings as it flies, and its head, which goes about by itself. */
const BEACH_TRIP_GULL: readonly Part[] = [
  { shape: "sphere", radius: 0.125, stretch: [1.35, 0.95, 0.95], at: [0.02, 0.19, 0], color: BEACH_TRIP_GULL_COLORS.white },
  { shape: "sphere", radius: 0.075, stretch: [1, 1.3, 0.9], at: [-0.1, 0.26, 0], color: BEACH_TRIP_GULL_COLORS.white },
  ...[1, -1].flatMap((side): Part[] => [
    { shape: "cushion", size: [0.28, 0.05, 0.15], corner: 1, puff: 0.9, at: [0.07, 0.21, side * 0.1], turn: [side * 78, 0, -8], color: BEACH_TRIP_GULL_COLORS.wing },
    { shape: "capsule", radius: 0.012, length: 0.07, at: [0.01, 0.05, side * 0.045], color: BEACH_TRIP_GULL_COLORS.beak },
    { shape: "box", size: [0.085, 0.02, 0.06], round: 0.009, at: [-0.015, 0.01, side * 0.045], color: BEACH_TRIP_GULL_COLORS.beak },
  ]),
];
const BEACH_TRIP_GULL_WINGS: readonly Part[] = [1, -1].map((side): Part => ({ shape: "cushion", size: [0.2, 0.04, 0.4], corner: 1, puff: 0.8, at: [0, 0.14, side * 0.16], turn: [side * -42, 0, 0], color: BEACH_TRIP_GULL_COLORS.wing }));
const BEACH_TRIP_GULL_HEAD: readonly Part[] = [
  { shape: "sphere", radius: 0.085, at: [0, 0.05, 0], color: BEACH_TRIP_GULL_COLORS.white },
  { shape: "capsule", radius: 0.024, length: 0.075, at: [-0.115, 0.035, 0], turn: [0, 0, 90], color: BEACH_TRIP_GULL_COLORS.beak },
  ...[1, -1].map((side): Part => ({ shape: "sphere", radius: 0.019, at: [-0.042, 0.072, side * 0.066], color: BEACH_TRIP_GULL_COLORS.eye })),
];
/** One moment of the gull's: where its feet are, how far its head tips (up is less than 0), which way it looks (0: to the left, 180: to the right), and how far its wings are up (left out: folded). */
interface BeachTripGullMoment {
  readonly at: number;
  readonly to: Vec3;
  readonly tips?: number;
  readonly turned?: number;
  readonly wings?: number;
  /** It isn't there any more. */
  readonly gone?: true;
}
/** How big it is, next to its parts above. */
const BEACH_TRIP_GULL_SIZE = 0.84;
/** The gull's way, for each of its three pieces. */
function beachTripGull(way: readonly BeachTripGullMoment[]): Readonly<Record<string, readonly CloudKey[]>> {
  const piece = (off: Vec3, more: (moment: BeachTripGullMoment) => { readonly tip?: number; readonly up?: number; readonly size?: Vec3 }): readonly CloudKey[] =>
    way.map((moment) => {
      const { at, to, turned = 0 } = moment;
      const { tip = 0, up = 0, size = [1, 1, 1] as Vec3 } = more(moment);
      const big = moment.gone ? 0 : BEACH_TRIP_GULL_SIZE;
      const round = Math.cos(degrees(turned));
      return { at, on: "set", to: [to[0] + off[0] * big * round, to[1] + (off[1] + up) * big, to[2] - off[0] * big * Math.sin(degrees(turned))], turn: [0, turned, tip * round], size: [size[0] * big, size[1] * big, size[2] * big] };
    });
  return {
    beachTripGull: piece([0, 0, 0], () => ({})),
    // Its neck gets longer as it looks up.
    beachTripGullHead: piece([-0.14, 0.33, 0], ({ tips = 0 }) => ({ tip: tips, up: Math.max(0, -tips) * 0.0016 })),
    beachTripGullWings: piece([0.03, 0.22, 0], ({ wings }) => ({ size: wings === undefined ? NONE : [1, wings, 1] })),
  };
}
/** On his foot, as he holds it out, and lower as the gull's weight comes down on it. */
const BEACH_TRIP_PERCH = beachTripFromHim([0, 0.41, 0.4]);
const beachTripPerched = (at: number, tips: number, lower = 0, ahead = 0): BeachTripGullMoment => ({ at, to: [BEACH_TRIP_PERCH[0] - ahead, BEACH_TRIP_PERCH[1] - lower, BEACH_TRIP_PERCH[2]], tips });
/** The gull's way out, from his foot: up over the low end of the cloud on our right, and down behind it. It comes the same way. These are what the curve bends towards. */
const BEACH_TRIP_WAY_OUT: readonly Vec3[] = [BEACH_TRIP_PERCH, [0.75, 1.3, 0.5], [1.65, 1.5, -1], [1.12, 0.15, -1.1]];
const BEACH_TRIP_GONE = BEACH_TRIP_WAY_OUT[3]!;
/** Where it is on that way: 0 on his foot, 1 behind the cloud. */
const beachTripOnWay = (share: number): Vec3 => {
  const weights = [(1 - share) ** 3, 3 * share * (1 - share) ** 2, 3 * share ** 2 * (1 - share), share ** 3];
  const along = (axis: 0 | 1 | 2) => BEACH_TRIP_WAY_OUT.reduce((sum, place, index) => sum + place[axis] * weights[index]!, 0);
  return [along(0), along(1), along(2)];
};
/** It flies all that way, flapping: in to him, or out. */
const beachTripFlight = (from: number, until: number, way: "in" | "out", tips = 0): readonly BeachTripGullMoment[] => {
  const flaps = Math.round((until - from) / 0.1);
  return Array.from({ length: flaps + 1 }, (_, flap): BeachTripGullMoment => {
    const share = flap / flaps;
    return { at: from + (until - from) * share, to: beachTripOnWay(way === "out" ? share : (1 - share) ** 1.5), turned: way === "out" ? 180 : 0, tips, wings: flap % 2 ? 0.15 : 1.1 };
  });
};
const BEACH_TRIP_ICE: readonly Part[] = [
  { shape: "sphere", radius: 0.052, stretch: [1, 2.1, 1], at: [0, 0.03, 0], color: "#E0A860" },
  { shape: "cylinder", radius: 0.062, height: 0.04, at: [0, 0.1, 0], color: "#CF9450" },
  { shape: "sphere", radius: 0.09, at: [0, 0.175, 0], color: "#F4A6B0" },
  { shape: "sphere", radius: 0.075, at: [0, 0.285, 0], color: "#FFF3DF" },
  { shape: "sphere", radius: 0.028, at: [0, 0.37, 0], color: "#D9564A" },
];
const BEACH_TRIP_ICE_HELD = { on: "left", to: vec3(0, 0.02, 0.02) } as const;

/** The sand over him, with a flag on it. */
const BEACH_TRIP_BURIED: Vec3 = [0.02, 0, 0.42];
const BEACH_TRIP_DUNE: readonly Part[] = [
  { shape: "sphere", radius: 0.46, stretch: [1, 0.86, 0.78], at: [0, 0, 0], color: BEACH_TRIP_COLORS.sand },
  { shape: "sphere", radius: 0.36, stretch: [1, 0.84, 1.15], at: [-0.22, 0, 0], color: BEACH_TRIP_COLORS.sand },
  { shape: "capsule", radius: 0.012, length: 0.3, at: [0.06, 0.5, 0], color: BEACH_TRIP_COLORS.pole },
  { shape: "slice", radius: 0.2, height: 0.022, angle: 50, round: 0.01, at: [0.24, 0.58, 0], turn: [90, 0, 180], color: BEACH_TRIP_COLORS.red },
];
/** The sand as it flies: a ball of it all round, made bigger. */
const BEACH_TRIP_CLODS: readonly Part[] = Array.from({ length: 34 }, (_, index): Part => {
  const angle = degrees(index * 137.5);
  const up = (index + 0.5) / 34;
  const out = Math.sqrt(1 - up * up);
  return { shape: "sphere", radius: 0.026 + ((index * 7) % 5) * 0.011, at: [0.5 * out * Math.cos(angle), 0.5 * up, 0.4 * out * Math.sin(angle)], color: index % 3 ? BEACH_TRIP_COLORS.sand : "#E2C49F" };
});
const BEACH_TRIP_SAND_ON_HEAD: readonly Part[] = [
  { shape: "sphere", radius: 0.17, stretch: [1.15, 0.6, 1], at: [0, 0.5, 0], color: BEACH_TRIP_COLORS.sand },
  { shape: "sphere", radius: 0.1, stretch: [1, 0.8, 1], at: [0.03, 0.58, 0], color: BEACH_TRIP_COLORS.sand },
];
const BEACH_TRIP_FEATHER: readonly Part[] = [
  { shape: "sphere", radius: 0.14, stretch: [1, 0.25, 0.12], at: [0, 0, 0], color: "#8FA3C4" },
  { shape: "capsule", radius: 0.01, length: 0.31, at: [0.02, 0, 0.012], turn: [0, 0, 90], color: BEACH_TRIP_GULL_COLORS.white },
];
const BEACH_TRIP_ON_NOSE = { on: "head", to: vec3(0, 0.185, 0.335), turn: vec3(0, 0, -14) } as const;
/** The feather rocks from side to side on its way down to his nose: each place it swings out to, measured from there. */
const beachTripRocks = (from: number, until: number, swings: readonly (readonly [side: number, up: number])[]): readonly CloudKey[] => [
  ...swings.map(([side, up], index): CloudKey => ({ at: from + ((until - from) * index) / swings.length, on: "head", to: [BEACH_TRIP_ON_NOSE.to[0] + side, BEACH_TRIP_ON_NOSE.to[1] + up, BEACH_TRIP_ON_NOSE.to[2]], turn: [0, 0, Math.sign(side) * 24] })),
  { at: until, ...BEACH_TRIP_ON_NOSE },
];

/** A wave, no higher than his foot, coming from the right. */
const BEACH_TRIP_WAVE: readonly Part[] = [
  { shape: "sphere", radius: 0.3, stretch: [1, 0.55, 0.75], at: [0.16, 0, 0], color: BEACH_TRIP_COLORS.sea },
  { shape: "sphere", radius: 0.15, stretch: [1, 1.1, 1.3], at: [0, 0.08, 0], color: BEACH_TRIP_COLORS.sea },
  // Its curling edge, all along it, and the foam it pushes ahead.
  ...[-0.13, -0.045, 0.045, 0.13].flatMap((z): Part[] => [
    { shape: "pipe", radius: 0.045, path: [[0.08, 0.24, z], [-0.04, 0.265, z], [-0.13, 0.22, z], [-0.165, 0.14, z]], at: [0, 0, 0], color: BEACH_TRIP_COLORS.foam },
    { shape: "sphere", radius: 0.07, stretch: [1.3, 0.6, 1], at: [-0.15 - Math.abs(z) * 0.3, 0.01, z], color: BEACH_TRIP_COLORS.foam },
  ]),
];
const beachTripWave = (at: number, x: number, size: Vec3 = [1, 1, 1]): CloudKey => ({ at, on: "set", to: [x, 0, 0.3], size });
/** Where he is as he holds on to the pole, facing it: so far from it, `up` off the sand. */
const BEACH_TRIP_HOLDS = { from: 0.28, turned: -75 };
const beachTripOnPole = (at: number, up: number, by?: CloudKey["by"], turn = 0): CloudKey => {
  const [x, , z] = fromHim(BEACH_TRIP_PARASOL.at, [0, -BEACH_TRIP_HOLDS.from], BEACH_TRIP_HOLDS.turned);
  return { at, on: "set", to: [x, up, z], turn: [0, BEACH_TRIP_HOLDS.turned + turn, 0], ...(by ? { by } : {}) };
};

/** His duck, measured from where he blows into it: the rest of it is in front of him. */
const BEACH_TRIP_DUCK: readonly Part[] = [
  { shape: "capsule", radius: 0.022, length: 0.05, at: [0, 0, 0.03], turn: [90, 0, 0], color: BEACH_TRIP_COLORS.red },
  { shape: "sphere", radius: 0.23, stretch: [0.9, 0.72, 1.1], at: [0, 0.02, 0.28], color: "#F9D24F" },
  { shape: "sphere", radius: 0.145, at: [0, 0.25, 0.42], color: "#F9D24F" },
  { shape: "sphere", radius: 0.06, stretch: [1.1, 0.55, 1.2], at: [0, 0.23, 0.57], color: "#EE8B3A" },
  ...[1, -1].flatMap((side): Part[] => [
    { shape: "sphere", radius: 0.024, at: [side * 0.085, 0.29, 0.525], color: BEACH_TRIP_GULL_COLORS.eye },
    { shape: "sphere", radius: 0.12, stretch: [0.35, 0.6, 1], at: [side * 0.2, 0.05, 0.24], color: "#F2BC33" },
  ]),
];
const beachTripDuck = (at: number, full: number, flat = full): CloudKey => ({ at, on: "head", to: [0, 0.11, 0.25], size: [full, flat, full] });
const beachTripFloats = (at: number, [x, y, z]: Vec3, turned: number, rolls = 0, by?: CloudKey["by"]): CloudKey => ({ at, on: "set", to: [x, y, z], turn: [0, turned, rolls], ...(by ? { by } : {}) });
const BEACH_TRIP_CHEEKS = { on: "head", to: vec3(0, 0.125, 0.15) } as const;
/** His cheeks, full as he blows between each two of these. */
const beachTripBlows = (blows: readonly (readonly [from: number, until: number])[]): readonly CloudKey[] =>
  blows.flatMap(([from, until]): CloudKey[] => [
    { at: from, ...BEACH_TRIP_CHEEKS, size: NONE },
    { at: from + 0.1, ...BEACH_TRIP_CHEEKS },
    { at: until - 0.08, ...BEACH_TRIP_CHEEKS, size: [0.9, 0.9, 0.9] },
    { at: until, ...BEACH_TRIP_CHEEKS, size: NONE },
  ]);

const BEACH_TRIP_THINGS: Readonly<Record<string, readonly Part[]>> = {
  beachTripGull: BEACH_TRIP_GULL,
  beachTripGullHead: BEACH_TRIP_GULL_HEAD,
  beachTripGullWings: BEACH_TRIP_GULL_WINGS,
  beachTripIce: BEACH_TRIP_ICE,
  beachTripCover: COVER,
  beachTripDune: BEACH_TRIP_DUNE,
  beachTripClods: BEACH_TRIP_CLODS,
  beachTripSandOnHead: BEACH_TRIP_SAND_ON_HEAD,
  beachTripFeather: BEACH_TRIP_FEATHER,
  beachTripWave: BEACH_TRIP_WAVE,
  beachTripDuck: BEACH_TRIP_DUCK,
  beachTripPuff: ([[0, 0, 0, 0.12], [-0.13, 0.05, 0, 0.09], [0.1, -0.08, 0.02, 0.085], [0.07, 0.11, 0, 0.07]] as const).map(([x, y, z, radius]): Part => ({ shape: "sphere", radius, at: [x, y, z], color: "#FFFFFF" })),
  beachTripCheeks: [1, -1].map((side): Part => ({ shape: "sphere", radius: 0.085, at: [side * 0.125, 0, 0.02], color: MANDO_COLORS.face })),
};

const BEACH_TRIP_GAGS: Readonly<Record<string, CloudAct>> = {
  // A gull on his foot has its eye on his ice cream. Up, down: so has its head. He looks at us, and it's gone.
  gullAndIceCream: {
    clip: "shareIceCream",
    seconds: 8,
    faces: [
      { at: 0, face: "excited" },
      { at: 0.3, face: "bored" },
      { at: 1.1, face: "asleep" },
      { at: 2.05, face: "excited" },
      { at: 2.7, face: "bored" },
      { at: 4.9, face: "smug" },
      { at: 6.2, face: "asleep" },
      { at: 6.9, face: "excited" },
      { at: 7.3, face: "guilty" },
      { at: 7.8, face: "excited" },
    ],
    him: [BEACH_TRIP_LIES],
    things: {
      ...beachTripSea(8),
      beachTripGlasses: beachTripGlasses(0.25, 7.7),
      beachTripIce: [
        { at: 0.55, ...BEACH_TRIP_ICE_HELD, size: NONE },
        { at: 0.7, ...BEACH_TRIP_ICE_HELD },
        { at: 5.72, ...BEACH_TRIP_ICE_HELD },
        ...beachTripFlight(5.86, 6.8, "out").map(({ at, to }): CloudKey => ({ at, on: "set", to: [to[0] + 0.24, to[1] + 0.24, to[2]], turn: [0, 0, -50], by: "evenly" })),
        { at: 6.81, on: "set", to: BEACH_TRIP_GONE, size: NONE, by: "jump" },
      ],
      ...beachTripGull([
        ...beachTripFlight(1.05, 1.95, "in", 10),
        beachTripPerched(2.06, 0, 0.07),
        beachTripPerched(2.22, 0),
        beachTripPerched(2.95, 0),
        beachTripPerched(3.25, -50),
        beachTripPerched(3.7, -50),
        beachTripPerched(4, 6),
        beachTripPerched(4.35, 6),
        beachTripPerched(4.55, -50),
        beachTripPerched(4.75, -50),
        beachTripPerched(4.93, 6),
        beachTripPerched(5.2, -10),
        beachTripPerched(5.55, -10),
        { ...beachTripPerched(5.62, -10, 0.03, -0.03) },
        { ...beachTripPerched(5.72, -5, -0.08, 0.14), wings: 1.1 },
        ...beachTripFlight(5.86, 6.8, "out", -10),
        { at: 6.81, to: BEACH_TRIP_GONE, turned: 180, gone: true },
      ]),
    },
  },
  // Buried in the sand, with an itch on his nose.
  buriedWithAnItch: {
    clip: "buriedSneeze",
    seconds: 8.4,
    faces: [
      { at: 0, face: "excited" },
      { at: 0.7, face: "bored" },
      { at: 2.5, face: "excited" },
      { at: 3.3, face: "guilty" },
      { at: 4.15, face: "asleep" },
      { at: 4.35, face: "bored" },
      { at: 5.2, face: "guilty" },
      { at: 5.75, face: "excited" },
      { at: 6.5, face: "asleep" },
      { at: 6.95, face: "bored" },
      { at: 7.85, face: "excited" },
    ],
    him: [
      BEACH_TRIP_LIES,
      { ...BEACH_TRIP_LIES, at: 0.69 },
      { ...BEACH_TRIP_LIES, at: 0.7, to: BEACH_TRIP_BURIED, by: "jump" },
      { ...BEACH_TRIP_LIES, at: 6.5, to: BEACH_TRIP_BURIED },
      { ...BEACH_TRIP_LIES, at: 6.72, to: [-0.02, 0.22, 0.26], by: "up" },
      { ...BEACH_TRIP_LIES, at: 6.95, by: "down" },
    ],
    things: {
      ...beachTripSea(8.4),
      beachTripGlasses: [
        { at: 0, ...BEACH_TRIP_GLASSES_ON },
        { at: 0.69, ...BEACH_TRIP_GLASSES_ON },
        { at: 0.7, ...BEACH_TRIP_GLASSES_UP, by: "jump" },
        { at: 7.75, ...BEACH_TRIP_GLASSES_UP },
        { at: 7.9, ...BEACH_TRIP_GLASSES_ON, by: "down" },
      ],
      beachTripCover: cover(0.3),
      beachTripDune: [
        { at: 0.7, on: "set", to: BEACH_TRIP_BURIED },
        { at: 5.7, on: "set", to: BEACH_TRIP_BURIED },
        { at: 5.9, on: "set", to: BEACH_TRIP_BURIED, size: [1.03, 1.06, 1.03] },
        { at: 6, on: "set", to: BEACH_TRIP_BURIED, size: [1.02, 1.03, 1.02] },
        { at: 6.2, on: "set", to: BEACH_TRIP_BURIED, size: [1.05, 1.13, 1.05] },
        { at: 6.3, on: "set", to: BEACH_TRIP_BURIED, size: [1.04, 1.09, 1.04] },
        { at: 6.5, on: "set", to: BEACH_TRIP_BURIED, size: [1.1, 1.25, 1.1] },
        { at: 6.6, on: "set", to: BEACH_TRIP_BURIED, size: [1.2, 0.2, 1.2] },
        { at: 6.75, on: "set", to: BEACH_TRIP_BURIED, size: NONE },
      ],
      beachTripClods: [
        { at: 6.5, on: "set", to: BEACH_TRIP_BURIED, size: [0.5, 0.5, 0.5] },
        { at: 6.8, on: "set", to: [BEACH_TRIP_BURIED[0], 0.25, BEACH_TRIP_BURIED[2]], size: [1.5, 1.7, 1.2], by: "up" },
        { at: 7.3, on: "set", to: [BEACH_TRIP_BURIED[0], -1.5, BEACH_TRIP_BURIED[2]], size: [2, 1.6, 1.4], by: "down" },
        { at: 7.31, on: "set", to: BEACH_TRIP_BURIED, size: NONE, by: "jump" },
      ],
      beachTripSandOnHead: [
        { at: 6.8, on: "head", to: [0, 0.3, 0], size: [0.8, 0.8, 0.8] },
        { at: 6.95, on: "head", to: [0, -0.03, 0], by: "down" },
        { at: 7.45, on: "head", to: [0, -0.03, 0] },
        { at: 7.7, on: "head", to: [0.2, -0.2, 0.1], turn: [0, 0, -50], size: [0.7, 0.7, 0.7], by: "down" },
        { at: 7.8, on: "head", to: [0.25, -0.4, 0.1], size: NONE },
      ],
      beachTripFeather: [
        ...beachTripRocks(1.2, 3.3, [[0.3, 1], [-0.2, 0.82], [0.22, 0.62], [-0.16, 0.4], [0.1, 0.2]]),
        { at: 4.28, ...BEACH_TRIP_ON_NOSE },
        ...beachTripRocks(4.6, 5.2, [[0.06, 0.4], [-0.1, 0.22]]),
        { at: 6.5, ...BEACH_TRIP_ON_NOSE },
        { at: 6.9, on: "set", to: [0.7, 1.5, 0.5], turn: [0, 60, 300], by: "up" },
        { at: 7.1, on: "set", to: [1, 1.7, 0.5], turn: [0, 60, 400], size: NONE },
      ],
    },
  },
  // A very small wave. Up the parasol.
  waveOnHisToes: {
    clip: "upTheParasol",
    seconds: 7.6,
    faces: [
      { at: 0, face: "excited" },
      { at: 3.45, face: "guilty" },
      { at: 5.75, face: "smug" },
      { at: 7.1, face: "excited" },
    ],
    him: [
      BEACH_TRIP_LIES,
      { ...BEACH_TRIP_LIES, at: 1.8 },
      { at: 2, on: "set", to: [-0.28, 0.06, 0], turn: [0, 0, 0], by: "up" },
      beachTripOnPole(2.2, 0.02),
      ...[0, 1, 2, 3, 4, 5, 6, 7].map((shake) => beachTripOnPole(2.35 + shake * 0.12, 0.02, undefined, shake % 2 ? 3 : -3)),
      beachTripOnPole(3.4, 0.02),
      beachTripOnPole(4.5, 0.02),
      beachTripOnPole(5.4, -0.11, "evenly"),
      beachTripOnPole(5.85, -0.11),
      { at: 6.15, on: "set", to: [-0.28, 0.06, 0], turn: [0, 0, 0], by: "up" },
      { ...BEACH_TRIP_LIES, at: 6.42, by: "down" },
    ],
    things: {
      ...beachTripSea(7.6),
      beachTripGlasses: beachTripGlasses(1.55, 7),
      beachTripParasolTop: [
        beachTripTop(0),
        beachTripTop(1.98),
        beachTripTop(2.2, 42),
        ...[0, 1, 2, 3, 4, 5, 6, 7].map((shake) => beachTripTop(2.35 + shake * 0.12, shake % 2 ? 41 : 37)),
        beachTripTop(3.4, 39),
        beachTripTop(5.85, 37),
        beachTripTop(6.15, -8),
        beachTripTop(6.4, 5),
        beachTripTop(6.65, 0),
      ],
      beachTripWave: [
        beachTripWave(0.15, 1.2),
        { ...beachTripWave(1.5, 0.48), by: "evenly" },
        beachTripWave(1.75, 0.38, [1.1, 0.8, 1.1]),
        beachTripWave(2.3, 0.4, [1, 0.8, 1]),
        beachTripWave(3.6, 1, [0.9, 0.6, 1]),
        beachTripWave(4, 1.2, NONE),
      ],
    },
  },
  // He blows up his duck. Then the duck blows him up.
  duckBlowsBack: {
    clip: "blowUpDuck",
    seconds: 8.4,
    faces: [
      { at: 0, face: "excited" },
      { at: 0.3, face: "bored" },
      { at: 1.3, face: "asleep" },
      { at: 3.1, face: "bored" },
      { at: 3.6, face: "excited" },
      { at: 4.6, face: "guilty" },
      { at: 5.6, face: "excited" },
      { at: 6.95, face: "bored" },
      { at: 7.65, face: "excited" },
    ],
    him: [
      BEACH_TRIP_LIES,
      { ...BEACH_TRIP_LIES, at: 4.3 },
      beachTripFloats(4.9, [-0.05, 0.22, 0.12], 50, -6),
      beachTripFloats(5.6, [0, 0.3, 0.14], 44, 6),
      beachTripFloats(5.8, [0.38, 0.5, 0.2], 60, -50, "evenly"),
      beachTripFloats(6, [0.1, 0.72, 0.1], 30, -170, "evenly"),
      beachTripFloats(6.2, [-0.45, 0.5, 0.1], 50, -280, "evenly"),
      beachTripFloats(6.45, [0.1, 0.42, 0.1], 62, -360, "evenly"),
      { ...beachTripFloats(6.72, BEACH_TRIP_HIM.to, BEACH_TRIP_HIM.turned, -360, "down") },
    ],
    things: {
      ...beachTripSea(8.4),
      beachTripGlasses: beachTripGlasses(0.25, 7.55),
      beachTripPuff: [
        { at: 5.62, on: "set", to: [-0.1, 0.4, 0.3], size: [0.3, 0.3, 0.3] },
        { at: 5.8, on: "set", to: [-0.14, 0.42, 0.3], by: "up" },
        { at: 5.98, on: "set", to: [-0.16, 0.44, 0.3], size: NONE },
        { at: 6, on: "set", to: [0.35, 0.8, 0.3], size: [0.3, 0.3, 0.3], by: "jump" },
        { at: 6.2, on: "set", to: [0.42, 0.82, 0.3], by: "up" },
        { at: 6.4, on: "set", to: [0.46, 0.84, 0.3], size: NONE },
      ],
      beachTripCheeks: beachTripBlows([[1.35, 1.8], [2, 2.45], [2.65, 3.15], [3.55, 4.4], [5.5, 5.75]]),
      beachTripDuck: [
        { at: 0.55, on: "left", to: [0, 0, 0.05], turn: [0, 60, 0], size: NONE },
        { at: 0.7, on: "left", to: [0, 0, 0.05], turn: [0, 60, 0], size: [0.4, 0.16, 0.4] },
        beachTripDuck(1.1, 0.4, 0.16),
        beachTripDuck(1.4, 0.4, 0.18),
        beachTripDuck(1.75, 0.62, 0.5),
        beachTripDuck(2.05, 0.6, 0.46),
        beachTripDuck(2.4, 0.84, 0.76),
        beachTripDuck(2.7, 0.82, 0.72),
        beachTripDuck(3.1, 1.08, 1.08),
        beachTripDuck(3.5, 1.06, 1.04),
        beachTripDuck(3.6, 1.1, 1.14),
        beachTripDuck(4.1, 0.42, 0.14),
        beachTripDuck(4.3, 0.4, 0.12),
        { at: 4.6, on: "set", to: beachTripFromHim([-0.1, 0.06, 0.5]), turn: [0, 80, 0], size: [0.45, 0.14, 0.45], by: "down" },
        { at: 7.7, on: "set", to: beachTripFromHim([-0.1, 0.06, 0.5]), turn: [0, 80, 0], size: [0.45, 0.14, 0.45] },
        { at: 8, on: "set", to: beachTripFromHim([-0.1, 0.03, 0.5]), turn: [0, 80, 0], size: NONE },
      ],
    },
  },
};

const BEACH_TRIP: CloudScene = {
  stage: { size: 0.72, up: 0.76 },
  turned: BEACH_TRIP_HIM.turned,
  set: {
    name: "beachTrip",
    pivot: [0, 0, 0],
    parts: [
      // The sea behind, up to the skyline, and round the island with its foam.
      { shape: "box", size: [2.2, 0.9, 0.03], round: 0.012, at: [0, -0.07, -0.825], color: BEACH_TRIP_COLORS.seaFar },
      { shape: "sphere", radius: 1.2, stretch: [1, 0.06, 0.8], at: [0, -0.16, 0], color: BEACH_TRIP_COLORS.sea },
      { shape: "sphere", radius: 1.12, stretch: [1, 0.1, 0.72], at: [0, -0.15, 0.02], color: BEACH_TRIP_COLORS.foam },
      { shape: "sphere", radius: 1.06, stretch: [1, 0.17, 0.7], at: [0, -0.175, 0.02], color: BEACH_TRIP_COLORS.sand },
      // A little heap at the foot of the parasol.
      { shape: "sphere", radius: 0.17, stretch: [1, 0.45, 0.9], at: BEACH_TRIP_PARASOL.at, color: BEACH_TRIP_COLORS.sand },
    ],
    children: [
      {
        name: "beachTripParasol",
        pivot: BEACH_TRIP_PARASOL.at,
        parts: [{ shape: "cylinder", radius: 0.026, height: BEACH_TRIP_PARASOL.tall + 0.1, at: [0, BEACH_TRIP_PARASOL.tall / 2, 0], color: BEACH_TRIP_COLORS.pole }],
      },
      {
        // His towel, over a heap of sand to lean on.
        name: "beachTripTowel",
        pivot: BEACH_TRIP_HIM.to,
        turn: [0, BEACH_TRIP_HIM.turned, 0],
        parts: [
          { shape: "sphere", radius: 0.42, stretch: [1, 0.95, 0.75], at: [0, 0, -0.52], color: BEACH_TRIP_COLORS.sand },
          { shape: "box", size: [0.6, 0.03, 0.66], round: 0.014, at: [0, 0.015, 0.2], color: BEACH_TRIP_COLORS.towel },
          { shape: "box", size: [0.6, 0.03, 0.6], round: 0.014, at: [0, 0.2, -0.32], turn: [42, 0, 0], color: BEACH_TRIP_COLORS.towel },
          ...[0.44, 0.33].map((z): Part => ({ shape: "box", size: [0.605, 0.034, 0.05], round: 0.014, at: [0, 0.016, z], color: BEACH_TRIP_COLORS.towelStripe })),
        ],
      },
    ],
  },
  wears: [],
  things: {
    beachTripNearWaves: beachTripWaves(8, 0.31, 0.4, BEACH_TRIP_COLORS.sea),
    beachTripFarWaves: beachTripWaves(6, 0.36, 0.4, BEACH_TRIP_COLORS.seaBack),
    beachTripGlasses: BEACH_TRIP_GLASSES,
    beachTripParasolTop: BEACH_TRIP_TOP,
    ...BEACH_TRIP_THINGS,
  },
  ofCloud: ["beachTripCover", "beachTripPuff"],
  // He lies in the sun, his foot going to a tune only he can hear.
  plain: {
    clip: "sunbathe",
    seconds: 4,
    faces: [{ at: 0, face: "excited" }],
    him: [BEACH_TRIP_LIES],
    things: { ...beachTripSea(4), beachTripGlasses: [{ at: 0, ...BEACH_TRIP_GLASSES_ON }] },
  },
  gags: BEACH_TRIP_GAGS,
};

/** What's in the cloud while he's out, by what he's out for. Nothing here: no cloud. */
const CLOUD_SCENES: Readonly<Partial<Record<MandoActionName, CloudScene>>> = { workShift: PIZZA_SHOP, groceryRun: SUPERMARKET, shoppingSpree: SPREE_SHOP, arcadeTrip: ARCADE, beachTrip: BEACH_TRIP };

/**
 * The cloud he's in while he's out (scene/cloud.ts): a little stage of its
 * own in the sky behind the home, which the back wall stands in front of. It
 * keeps its place in the window however the camera turns. It has its own two
 * lights, which the home's things know nothing of. Its sizes are in metres on
 * its own stage: he's as big there as at home, `width` is how wide the middle
 * of the cloud is there, without the low ends at its sides, and the window
 * decides how big that gets to be.
 */
const CLOUD = {
  scenes: CLOUD_SCENES,
  width: 2.26,
  /** Where its middle is on its stage. */
  middle: vec3(0, 1.12, 0),
  /** Each ball it's made of: where its middle is, measured from the cloud's, and how big. The first ones go round behind him, then come those in front, which hide the foot of the counter, and the low ends that reach along behind the home: lower on the right, where the rent is over them. */
  puffs: [
    [-0.86, -0.06, -0.5, 0.24], [-0.76, 0.26, -0.55, 0.3], [-0.42, 0.44, -0.6, 0.27], [-0.02, 0.44, -0.62, 0.38], [0.4, 0.44, -0.6, 0.28], [0.75, 0.28, -0.55, 0.31], [0.88, -0.04, -0.5, 0.23],
    [-0.84, -0.42, 0.3, 0.27], [-0.5, -0.72, 0.62, 0.27], [-0.16, -0.76, 0.7, 0.2], [0.2, -0.75, 0.66, 0.28], [0.55, -0.74, 0.64, 0.21], [0.84, -0.44, 0.3, 0.28],
    [-1.56, 0, -0.62, 0.23], [-1.2, 0.02, -0.6, 0.31], [1.13, -0.43, -0.55, 0.29], [1.47, -0.58, -0.6, 0.23],
  ] as readonly (readonly [x: number, y: number, z: number, radius: number])[],
  /** The wall behind him: how wide and tall half of it is, and how far back. It hides behind the puffs round it. */
  wall: { half: [0.9, 0.62] as const, back: -0.62, up: -0.04 },
  /** How far it drifts up and down, in metres, and once in how many seconds. */
  drift: { height: 0.012, seconds: 6 },

  /** Its own camera: how far off, how far it looks down, in degrees, and how tall a piece of the stage it sees. All of it that he may throw something through. */
  camera: { distance: 7, down: 7, sees: 5.4 },
  /**
   * Where it goes in the window: as big as there's sky for over the back
   * wall. What's `foot` under its middle is level with the wall's edge there,
   * and everything lower is behind the wall. What's on the home is a share of
   * the home's height in the window, what's on the cloud a share of its
   * width, and the rest is in CSS pixels.
   */
  place: {
    /** How far right of the window's middle it is, if there's room for it there. */
    right: 0.5,
    /** The top of the back wall: how high over the middle of the home's picture it is at `right`, and how much higher for each bit further left. */
    wall: { up: 0.2658, rises: 0.2526 },
    /** How far these are from the cloud's middle: what's level with the wall's edge, its top, and its ends. */
    foot: 0.225,
    top: 0.363,
    ends: 0.79,
    /** It's never more of the window's width than this, and the sky over it is never less than this many pixels. */
    most: 0.6,
    spare: 5,
    /**
     * The corners with his needs (left), and with his followers, coins and
     * rent (right, with room for big numbers): how wide each is, and how far
     * down it goes. They're smaller in a window less wide than `narrow`, or
     * less tall than `low` (a phone on its side), as in ui/ui.css.
     */
    corners: {
      wide: { needs: { width: 298, foot: 100 }, counts: { width: 248, foot: 134 } },
      small: { needs: { width: 164, foot: 80 }, counts: { width: 202, foot: 136 } },
      narrow: 704,
      low: 416,
    },
    /**
     * What may not be under them: how far out it reaches to the left or
     * right, and how high its top is. On the left that's the oven and the
     * shelves (the puffs may be), on the right all of it: its low end, the
     * puffs over that, and the round ones at the top.
     */
    clear: { left: 0.32, right: [{ side: 0.76, top: -0.15 }, { side: 0.64, top: -0.06 }, { side: 0.6, top: 0.21 }, { side: 0.48, top: 0.265 }, { side: 0.3, top: 0.33 }] },
  },
  /** How far off everything in it counts as being, from 0 (right at the camera) to 1 (as far as the camera sees): farther than anything at home. */
  behind: 0.999,

  /** Seconds after he's out of the door that it comes, and the seconds it takes. */
  comesAfter: 0.7,
  comes: 1.2,
  /** It goes once the world has him home, and takes so long. Then he comes in. */
  goes: 0.6,
  /** It doesn't come at all if he's back within this many real seconds. */
  shortest: 5.6,
  /** It rises from behind the home and sinks back there: from how far under its place, in metres, growing as it comes. It goes a little too high first (`over`: more is further), and settles. */
  rises: { from: 1.15, over: 1.1 },

  /** Its light: the same by day and at night, so he's as well lit as ever. */
  light: { sky: "#FFF6EA", ground: "#F0C9A0", soft: 1.75, main: "#FFEBD2", strength: 1.5, from: vec3(-3, 4, 6) },
  /** What changes after dark (the lamps at home say when): the puffs, the wall behind him, and the glow round the whole cloud, with how strong it is. */
  day: { puffs: "#FFFFFF", puffsGlow: "#7C8090", wall: "#FFE3C2", glow: 0 },
  night: { puffs: "#B9AEDB", puffsGlow: "#3A2E55", wall: "#FFC98A", glow: 0.75 },
  glow: { color: "#FFB870", size: [3.1, 2.2] as const, back: -0.95 },
};

/** One of Kimi's gags: how long it lasts once she's in her place for it, what she does there, and whether it needs him to be in the cloud. */
export interface KimiGag {
  readonly seconds: number;
  readonly stage: Omit<KimiStage, "from">;
  readonly needsCloud?: boolean;
  /** Things that are only there during it, as in her gags at what she does (`KimiActionGag.things`). */
  readonly things?: KimiActionGag["things"];
  /** A piece of furniture she pushes round, as in his gags (`MandoGag.turns`). */
  readonly turns?: MandoGag["turns"];
}

/** Where the middle of the TV's dark screen is for her as she hovers before it (`beforeTv`), and how far it's turned from her. */
const ON_TV = { at: vec3(0, 0.26, 0.8), turn: vec3(0, -126, 0) };
/** The heart she draws on it: from its foot up the left side to the middle, and from there down the right, as points across and up. */
const HEART_LINE = [[0, -0.14], [-0.09, -0.05], [-0.14, 0.035], [-0.1, 0.105], [-0.035, 0.095], [0, 0.045], [0.035, 0.095], [0.1, 0.105], [0.14, 0.035], [0.09, -0.05], [0, -0.14]] as const;
/** One stroke of a drawing of hers, from a point to the next, as across and up. */
function stroke([x, y]: readonly [number, number], [nextX, nextY]: readonly [number, number], color: string, glow: string): Part {
  const [across, up] = [nextX - x, nextY - y];
  return { shape: "capsule", radius: 0.02, length: Math.hypot(across, up), at: [(x + nextX) / 2, (y + nextY) / 2, 0.02], turn: [0, 0, -Math.atan2(across, up) * (180 / Math.PI)], color, glow };
}

/** Kimi home alone, with nothing to do (her moves are in `KIMI_GESTURES`). */
const KIMI_GAGS: Readonly<Record<string, KimiGag>> = {
  // She looks up at the cloud, sees him at work, and does one slow, proud loop.
  proudLoop: { seconds: 7.2, stage: { at: "underCloud", gesture: "proudLoop" }, needsCloud: true },
  // His seat on the couch. It's far too big for her.
  hisSpot: { seconds: 9, stage: { at: "hisSeat", gesture: "hisSpot" } },
  // She plays him.
  playsHim: { seconds: 9.8, stage: { at: "hisWalk", gesture: "playsHim", holds: "hisShirt", onlyThere: true, letsGoAfter: 6.9 } },
  // She listens at the front door for him. Nothing. A moment later, again.
  listensAtDoor: { seconds: 8.9, stage: { at: "nearFrontDoor", gesture: "listensAtDoor" } },
  // His pillow, a little round; and back.
  straightensPillow: { seconds: 8.2, stage: { at: "byPillow", gesture: "straightensPillow" }, turns: { piece: "bed.pillow", keys: [[1.95, 0], [2.6, -16], [5.25, -16], [5.75, 0]] } },
  // After her own tail, round the lamp.
  chasesTail: { seconds: 8.2, stage: { at: "besideLamp", gesture: "chasesTail" } },
  // A heart on the TV's dark screen, and no heart.
  heartOnTv: {
    seconds: 9.1,
    stage: { at: "beforeTv", gesture: "heartOnTv" },
    things: {
      breath: {
        parts: [{ shape: "sphere", radius: 0.3, stretch: [1, 0.78, 0.03], at: [0, 0, 0], color: "#BFD0E4", glow: "#4C5A6E" }],
        keys: [
          { at: 1.35, on: "place", to: ON_TV.at, turn: ON_TV.turn, size: [0.1, 0.1, 1] },
          { at: 2.1, on: "place", to: ON_TV.at, turn: ON_TV.turn, by: "up" },
          { at: 6.6, on: "place", to: ON_TV.at, turn: ON_TV.turn },
          { at: 7.4, on: "place", to: ON_TV.at, turn: ON_TV.turn, size: [0.5, 0, 1] },
        ],
      },
      ...Object.fromEntries(
        HEART_LINE.slice(1).map((next, index) => [
          `stroke${index}`,
          {
            parts: [stroke(HEART_LINE[index]!, next, "#FF7FA8", "#A8345C")],
            keys: [
              { at: 2.5 + index * 0.11, on: "place" as const, to: ON_TV.at, turn: ON_TV.turn },
              { at: 6.6 + (index % 5) * 0.13, on: "place" as const, to: ON_TV.at, turn: ON_TV.turn, size: NONE, by: "jump" as const },
            ],
          },
        ]),
      ),
    },
  },
};

/**
 * One of Mando's gags at home: a moment inside what he's already doing, in
 * the place where he does it. Then he carries on.
 */
export interface MandoGag {
  /** What he has to be doing for it. */
  readonly during: MandoActionName;
  /** Only at these places of his. Left out: wherever he does it. His stop on the way there (`via`: the fridge) counts as one, if it's named: he stays there until the gag is over. */
  readonly spots?: readonly SpotName[];
  /** Only while the action has him play this clip, if it looks different at different times (the call for his takeout: not yet the food). Left out: all through it. */
  readonly within?: ClipName;
  /** Real seconds it lasts: 2 to 5, or a little more if the joke needs it. */
  readonly seconds: number;
  /** What he plays, once through. It starts and ends in the first pose of the action's own clip. */
  readonly clip: ClipName;
  /** What he plays instead if he's seated. */
  readonly seatedClip?: ClipName;
  /** His face during it, if it isn't the one he had. */
  readonly face?: MandoFaceName;
  /** The same for one that changes: which face he has from when on. Before the first he has the one he had. */
  readonly faces?: readonly { readonly at: number; readonly face: MandoFaceName }[];
  /** What he holds during it. An empty list: nothing. Left out: what the action has him hold, but for what has the same name as one of the gag's `things` (the fork that flies isn't in his claws too). */
  readonly holds?: readonly PropHold[];
  /** Things that are only there during it: their shapes, and where each is when, as in the cloud (`CloudKey`). "set" is the floor straight under him, turned the way he faces. */
  readonly things?: Readonly<Record<string, { readonly parts: readonly Part[]; readonly keys: readonly CloudKey[] }>>;
  /** Switchable pieces of the furniture that are out of sight meanwhile, by "furniture.piece" ("stove.pan"). */
  readonly hides?: readonly string[];
  /** What Kimi does meanwhile, if what she's at is beside him: she ducks under his arm. */
  readonly kimi?: KimiGestureName;
  /**
   * A piece of furniture (its name, or "furniture.piece" for a switchable
   * piece of it) turned about its own upright axis, on top of how it stands:
   * how many degrees (+ is to its left) at which moments, gently from one to
   * the next. Let the last one be 0, or it springs back as the gag ends.
   */
  readonly turns?: { readonly piece: string; readonly keys: readonly (readonly [at: number, degrees: number])[] };
  /** One of the action's reactions that's off from one second of it to another: the ring light that goes out. */
  readonly off?: { readonly reaction: ReactionName; readonly from: number; readonly to: number };
}

/** His phone as a thing of a gag's own, so it can leave his claws: its screen lit as while he scrolls. */
const SCROLLING_PHONE: readonly Part[] = PROPS.phone.parts.map((part) => ("glow" in part ? { ...part, glow: PHONE_GLOW.scroll } : part));
/** Where that phone is while he just scrolls: where his claws hold it otherwise. */
const SCROLLS = { on: "right", to: TO_HIS_FACE.at, turn: TO_HIS_FACE.turn } as const;

/** The phone he checks his followers on, as a thing of a gag's own: the same chart on it as while he just looks. */
const CHART_PHONE: readonly Part[] = [...PROPS.phoneChart.parts.map((part) => ("glow" in part ? { ...part, glow: PHONE_GLOW.stats } : part)), ...PROPS.phoneChart.children[0].parts];
/** Where that phone is in his claws as the gag begins: just as `CHART_IN_HAND` has it (a gag's things turn about the axes in another order, so the numbers differ). */
const CHART_HELD: CloudKey = { at: 0, on: "right", to: [0.07, 0.06, 0.05], turn: [-42, -40, -49] };
/** A gag with his phone on his knees, at each place where he sits with it: how high his knees are goes by the seat, and a thing is measured from the floor. On the couch it has the plain name, elsewhere the place after it. */
function onEachSeat(name: string, gag: (knees: Omit<CloudKey, "at">) => MandoGag, not?: "kitchenStool"): Record<string, MandoGag> {
  const seats = { couch: "", bedEdge: "OnBed", kitchenStool: "OnStool", toilet: "OnToilet" } as const;
  return Object.fromEntries(
    (Object.keys(seats) as (keyof typeof seats)[]).filter((spot) => spot !== not).map((spot) => [name + seats[spot], { ...gag({ on: "set", to: [-0.03, SPOTS[spot].seat + 0.24, 0.31], turn: [-78, 0, -20] }), spots: [spot] }]),
  );
}

/** How far behind the spot where he lies in bed the bed's middle is: what's in bed with him is measured from there, and a gag's things from the spot. */
const BED_BEHIND = 0.85;
/** The end of his blanket at the foot of the bed, from the bed's middle: it stays where it is as the rest slides down to it. */
const BLANKET_FOOT = 1.03;
/** His own blanket in a gag, `far` pulled up over him (1: all the way). `up`: metres above where it lies; `tall`: how far it stands up in folds; `tip`: degrees its near end is raised. */
const blanketTo = (at: number, far: number, { up = 0, tall = 1, tip = 0, by }: { readonly up?: number; readonly tall?: number; readonly tip?: number; readonly by?: CloudKey["by"] } = {}): CloudKey => ({
  at,
  on: "set",
  to: [0, BLANKET_OVER_HIM.pivot[1] + up, BLANKET_FOOT * (1 - far) - BED_BEHIND],
  turn: [tip, 0, 0],
  size: [1, tall, far],
  ...(by && { by }),
});
/** His pillow in its place, measured the same way. */
const PILLOW_LIES: Vec3 = [PILLOW.pivot[0], PILLOW.pivot[1], PILLOW.pivot[2] - BED_BEHIND];

/** The same with its near end up in the air by this many degrees, and its other end where it lies on the bed. */
const flapped = (at: number, far: number, tip: number, tall: number, by?: CloudKey["by"]): CloudKey => blanketTo(at, far, { up: BLANKET_FOOT * far * Math.sin(degrees(tip)), tall, tip, ...(by && { by }) });

/** His gags on the couch and in bed: gaming, TV, his phone, naps and sleep. */
const MANDO_COUCH_GAGS: Readonly<Record<string, MandoGag>> = {
  // --- Gaming ---
  // He leans with the car on the screen, further and further, until he falls over. He plays on, lying on his side.
  raceFall: { during: "gamingMarathon", seconds: 5.6, clip: "raceFall", face: "excited" },
  // He lifts the controller as he jumps in the game, as if that helps. It's in his right claws for this, not in front of his belly, so it can go up with them: `at` puts it just where it was.
  jumpUp: { during: "gamingMarathon", seconds: 4.6, clip: "jumpUp", face: "excited", holds: [right("controller", { at: [0.12, -0.01, 0.02], turn: [-12, 0, 0] })] },
  // --- Watching TV ---
  // A scary bit: he hides behind his claws, and looks through them.
  tvHides: { during: "watchTv", seconds: 5.4, clip: "tvHides", faces: [{ at: 0.45, face: "guilty" }, { at: 4.7, face: "bored" }] },
  // He reaches for a snack that isn't there, and eats it anyway.
  airSnack: { during: "watchTv", seconds: 5.6, clip: "airSnack" },
  // --- Scrolling ---
  // He lies back with the phone over his face, and it drops on it. He stays like that for a while. Only where there's a back to lean on.
  phoneOnFace: {
    during: "scrollPhone",
    spots: ["couch"],
    seconds: 5.8,
    clip: "phoneOnFace",
    faces: [{ at: 2, face: "guilty" }, { at: 4.65, face: "bored" }],
    holds: [],
    things: {
      phone: {
        parts: SCROLLING_PHONE,
        keys: [
          { at: 0, ...SCROLLS },
          { at: 0.25, ...SCROLLS },
          { at: 0.85, on: "right", to: [0.11, 0.05, 0.03], turn: [-42, -8, 0] },
          { at: 1.86, on: "right", to: [0.11, 0.05, 0.03], turn: [-42, -8, 0] },
          // Down on his nose, and there it stays.
          { at: 2.04, on: "head", to: [0, 0.2, 0.325], turn: [0, 0, 8], by: "down" },
          { at: 3.73, on: "head", to: [0, 0.2, 0.325], turn: [0, 0, 8] },
          // Off his face into his lap, where he picks it up.
          { at: 3.95, on: "head", to: [-0.03, 0.05, 0.36], turn: [30, 0, 4], by: "down" },
          { at: 4.17, on: "set", to: [-0.08, 0.92, 0.34], turn: [-70, -10, 0], by: "down" },
          { at: 4.4, on: "right", to: SCROLLS.to, turn: [-30, -20, 0] },
          { at: 4.85, ...SCROLLS },
        ],
      },
    },
  },
  // He turns the phone sideways, then his head, then the phone back, but not his head.
  phoneSideways: {
    during: "scrollPhone",
    seconds: 5.6,
    clip: "phoneSideways",
    holds: [],
    things: {
      phone: {
        parts: SCROLLING_PHONE,
        keys: [
          { at: 0, ...SCROLLS },
          { at: 0.75, on: "right", to: SCROLLS.to, turn: [10, -20, 0] },
          { at: 1.05, on: "right", to: [0.04, 0.05, 0.03], turn: [10, -20, -90] },
          { at: 2.75, on: "right", to: [0.04, 0.05, 0.03], turn: [10, -20, -90] },
          { at: 3.05, on: "right", to: SCROLLS.to, turn: [10, -20, 0] },
          { at: 4.5, on: "right", to: SCROLLS.to, turn: [10, -20, 0] },
          { at: 5, ...SCROLLS },
        ],
      },
    },
  },
  // --- Naps ---
  // His foot slides off the couch, then the leg, then the rest of him, very slowly. He doesn't wake up: he sleeps on where he lands, and hauls himself back still asleep.
  napFall: { during: "nap", spots: ["couchLie"], seconds: 9, clip: "napFall" },
  // He opens one eye, sees us, and shuts it. Then a breath too big to be true.
  napPeek: { during: "nap", seconds: 5, clip: "napPeek", faces: [{ at: 1.45, face: "oneEye" }, { at: 2.4, face: "asleep" }] },
  // --- Sleeping: 10 seconds, two of his breaths, so he and the blanket are in step after it ---
  // His blanket slides off. A foot comes out, finds it, and throws it back over him.
  blanketFoot: {
    during: "sleep",
    seconds: 10,
    clip: "blanketFoot",
    hides: ["bed.blanket"],
    things: {
      blanket: {
        parts: BLANKET_OVER_HIM.parts,
        keys: [
          blanketTo(0, 1),
          blanketTo(1, 1),
          blanketTo(1.5, 0.92),
          // Down in a heap over his feet.
          blanketTo(2.6, 0.3, { tall: 1.1 }),
          blanketTo(6.15, 0.3, { tall: 1.1 }),
          // Up flies its near end on his foot, and down over him. The other end stays on the bed.
          flapped(6.32, 0.55, 17, 1.25, "up"),
          flapped(6.5, 0.92, 13, 1.15),
          blanketTo(6.75, 1, { by: "down" }),
          blanketTo(6.9, 1, { tall: 1.1, by: "up" }),
          blanketTo(7.1, 1),
          // With his breath.
          blanketTo(8.5, 1, { tall: 1.12 }),
          blanketTo(10, 1),
        ],
      },
    },
  },
  // He hugs the pillow in his sleep, and pats it.
  pillowHug: {
    during: "sleep",
    seconds: 10,
    clip: "pillowHug",
    hides: ["bed.pillow"],
    things: {
      pillow: {
        parts: PILLOW.parts,
        keys: [
          { at: 0, on: "set", to: PILLOW_LIES },
          { at: 1.3, on: "set", to: PILLOW_LIES },
          // Out from under his head, to the side, and up onto his chest.
          { at: 1.85, on: "set", to: [0.62, 0.86, -1.2], turn: [0, 50, 14] },
          { at: 2.35, on: "set", to: [0.3, 1.34, -0.95], turn: [4, 66, 8], by: "up" },
          { at: 2.75, on: "set", to: [-0.13, 1.16, -0.85], turn: [0, 108, 0], by: "down" },
          { at: 5, on: "set", to: [-0.13, 1.14, -0.85], turn: [0, 108, 0] },
          { at: 7.3, on: "set", to: [-0.13, 1.19, -0.85], turn: [0, 108, 0] },
          // And back the same way.
          { at: 7.75, on: "set", to: [0.3, 1.36, -0.95], turn: [4, 66, 8], by: "up" },
          { at: 8.15, on: "set", to: [0.62, 0.86, -1.2], turn: [0, 50, 14], by: "down" },
          { at: 8.65, on: "set", to: PILLOW_LIES },
        ],
      },
    },
  },
  // --- Posting ---
  // His claw hovers over the button and shakes. He looks away, his eyes shut, and presses. Then one eye opens.
  postPress: {
    during: "postContent",
    seconds: 6.3,
    clip: "postPress",
    faces: [{ at: 0.7, face: "guilty" }, { at: 2.25, face: "asleep" }, { at: 3.45, face: "oneEye" }, { at: 4.2, face: "bored" }],
    holds: [{ ...POST_IN_HAND, sends: { ...SENDS, clip: "postPress", away: [2.62, 3.3], fills: [3.3, 4.9], fillsTo: 0.6, back: [5.9, 6.2] } }],
  },
  // --- Checking his followers ---
  // He puts the phone on his knees and looks at it through his claws, one eye at a time.
  ...onEachSeat("statsPeek", (knees) => ({
    during: "checkFollowerStats",
    seconds: 6.6,
    clip: "statsPeek",
    faces: [{ at: 0.9, face: "guilty" }, { at: 5.4, face: "bored" }],
    holds: [],
    things: { phone: { parts: CHART_PHONE, keys: [CHART_HELD, { ...CHART_HELD, at: 0.2 }, { at: 0.5, ...knees }, { at: 5.72, ...knees }, { ...CHART_HELD, at: 6.2 }] } },
  })),
  // He counts on his claws and runs out of them: there are three on each hand. He thinks of his feet, and gives up.
  ...onEachSeat("statsCount", (knees) => ({
    during: "checkFollowerStats",
    seconds: 7,
    clip: "statsCount",
    face: "bored",
    holds: [],
    things: { phone: { parts: CHART_PHONE, keys: [CHART_HELD, { ...CHART_HELD, at: 0.2 }, { at: 0.5, ...knees }, { at: 6.22, ...knees }, { ...CHART_HELD, at: 6.7 }] } },
    // Not at the table: up there his feet would go through it.
  }), "kitchenStool"),
};
// --- His gags in the kitchen, and while he talks or searches ---
// The clips are in blender/gag_clips_kitchen.py. Every `at` below is a moment
// of the gag's own clip, so change the two together.

/** What's on the stove: the pan his cooking is in, its parts turned the way he sees them and measured from its handle, where he holds it; and the food on its own. */
const PAN_PARTS = FURNITURE.find(({ name }) => name === "stove")!.pieces!.find(({ name }) => name === "pan")!.parts;
/** From his claws on the handle to the middle of the pan. */
const PAN_FROM_HANDLE: Vec3 = [0.27, -0.06, 0.08];
const turnedRound = (parts: readonly Part[], [x, y, z]: Vec3): Part[] => parts.map((part): Part => ({ ...part, at: [x - part.at[0], y + part.at[1], z - part.at[2]] }));
const isFood = (part: Part): boolean => part.shape === "sphere";
const PAN_IN_HAND = turnedRound(PAN_PARTS.filter((part) => !isFood(part)), PAN_FROM_HANDLE);
const FOOD_IN_PAN = turnedRound(PAN_PARTS.filter(isFood), [0, -0.06, 0]);
/** The middle of the food and the handle while the pan is on the stove, from the floor between his feet. */
const FOOD_ON_STOVE: Vec3 = [-0.2, 0.815, 0.42];
const HANDLE_ON_STOVE: Vec3 = [-0.47, 0.815, 0.34];
/** The spatula as he stirs with it. */
const STIRRING = { on: "right", to: vec3(0, 0, 0), turn: vec3(-12, 0, 0) } as const;

/** Salt: a few grains, far too big for life, coming out in one shake; and a whole column of them, for when the lid is off. */
const SALT = "#FFFFFF";
const SALT_GLOW = "#6E6A64";
const saltGrain = (x: number, y: number, z: number): Part => ({ shape: "sphere", radius: 0.02, at: [x, y, z], color: SALT, glow: SALT_GLOW });
/** How far apart the grains in the column are, and how long each takes to fall to where the next one was. */
const POUR = { apart: 0.05, seconds: 0.1, from: 4.95, to: 6.15 };
/** Where the salt leaves the shaker, over the middle of the pan. */
const SHAKER_MOUTH: Vec3 = [-0.19, 1, 0.42];

/** The plate and the sponge as he washes up, where the sponge lies in the foam, and the plate held up in his right claws like a mirror. */
const PLATE_WASHED = { on: "left", to: vec3(-0.16, 0.01, 0.04), turn: vec3(20, 0, 0) } as const;
const SPONGE_IN_HAND = { on: "right", to: vec3(0, 0, 0), turn: vec3(20, 0, 0) } as const;
const SPONGE_IN_FOAM: Vec3 = [0.04, 0.75, 0.5];
const PLATE_AS_MIRROR = { on: "right", to: vec3(0.03, 0.13, 0.03), turn: vec3(78, 0, 14) } as const;
/** A star of light on the plate's edge. */
const GLINT_ON_PLATE: Vec3 = [0.11, 0.23, 0.07];
const GLINT: readonly Part[] = [
  ...[0, 90].map((turn): Part => ({ shape: "capsule", radius: 0.014, length: 0.2, at: [0, 0, 0], turn: [0, 0, turn], color: "#FFFFFF", glow: "#FFFFFF" })),
  { shape: "sphere", radius: 0.035, at: [0, 0, 0], color: "#FFFFFF", glow: "#FFFFFF" },
];
/** One big soap bubble with the light on it, and where it's popped. */
const BUBBLE_BLUE = "#BFE3F2";
const BUBBLE_GLOW = "#3A4E58";
const BUBBLE: readonly Part[] = [
  { shape: "sphere", radius: 0.1, at: [0, 0, 0], color: BUBBLE_BLUE, glow: BUBBLE_GLOW },
  { shape: "sphere", radius: 0.03, stretch: [1.2, 0.9, 1], at: [0.045, 0.065, 0.05], color: "#FFFFFF", glow: "#FFFFFF" },
  { shape: "sphere", radius: 0.028, stretch: [1.3, 0.8, 1], at: [-0.02, -0.055, 0.065], color: "#F7C6D9", glow: "#5A3C48" },
];
const BUBBLE_POPS_AT: Vec3 = [-0.22, 1.4, 0.48];

/** The fork's turn as he eats with it (TO_MOUTH's), turned in the order the things in a gag are. */
const FORK_AT_PLATE: Vec3 = [-51, 59, -49];
/** With a bite on it, or the flight would be for nothing. */
const FORK_WITH_A_BITE: readonly Part[] = [...PROPS.fork.parts, { shape: "sphere", radius: 0.035, stretch: [1.1, 0.9, 1], at: [0, 0.165, 0], color: "#E9A93A" }];
/** Where the fork has been on its flight: the gag's second, and the place, from the floor under him. */
const FORK_TRAIL: readonly (readonly [number, Vec3])[] = [
  [1.5, [-0.51, 1.39, 0.21]],
  [1.8, [-0.56, 1.32, 0.14]],
  [2.05, [-0.5, 1.18, 0.24]],
  [2.3, [-0.4, 1.22, 0.36]],
  [2.55, [-0.38, 1.41, 0.34]],
  [2.8, [-0.48, 1.46, 0.22]],
  [3.05, [-0.54, 1.3, 0.18]],
  [3.35, [-0.5, 1.27, 0.3]],
  [3.65, [-0.47, 1.34, 0.37]],
  [3.95, [-0.43, 1.28, 0.41]],
];

/** The chopsticks in his right claws: with their tips over in the cup, and lying across the top of it in his left ones. */
const STICKS_IN_CUP: Vec3 = [0, 0, -115];
const STICKS_PULLING: Vec3 = [0, 0, -80];
const ACROSS_THE_CUP = { on: "left", to: vec3(-0.03, 0.175, 0.06), turn: vec3(0, 0, -90) } as const;
/** From his claws to the tips of the chopsticks while he pulls. */
const STICK_TIPS: Vec3 = [0.167, 0.03, 0];
/** One noodle a metre long, hanging down from its top end in waves. */
const NOODLE: readonly Part[] = Array.from({ length: 14 }, (_, index): Part => ({
  shape: "capsule",
  radius: 0.017,
  length: 0.075,
  at: [0, -(index + 0.5) / 14, 0],
  turn: [0, 0, index % 2 ? 24 : -24],
  color: NOODLES.noodle,
  glow: "#5A4410",
}));
const noodleOf = (long: number): Vec3 => [1, long, 1];

/** His phone at his right ear, turned the way the things in a gag are: in his claws, and pinched there by his head alone. */
const PHONE_AT_EAR = { on: "right", to: vec3(0.014, 0.052, -0.017), turn: vec3(-13, -81, 23) } as const;
const PHONE_ON_SHOULDER = { on: "head", to: vec3(-0.235, 0.19, 0.08), turn: vec3(-23, -71, 12) } as const;
const PHONE_BEFORE_HIM = { on: "right", to: vec3(0.02, 0.06, 0.02), turn: vec3(25, -20, 0) } as const;
const PHONE_IN_POCKET = { on: "right", to: vec3(0.03, -0.02, 0), turn: vec3(0, -90, 0) } as const;

/** A note he whistles: out of his mouth and up, at a second of the gag. */
const whistle = (color: string): Part[] => [
  { shape: "sphere", radius: 0.042, stretch: [1.25, 0.9, 0.8], at: [0, 0, 0], color },
  { shape: "capsule", radius: 0.012, length: 0.14, at: [0.04, 0.075, 0], color },
  { shape: "capsule", radius: 0.015, length: 0.055, at: [0.062, 0.135, 0], turn: [0, 0, 55], color },
];
/** The notes he whistles in one gag, each at its moment and off to its own side of his head, in the colours of those he sings in the shower. */
const tune = (notes: readonly (readonly [at: number, side: number])[]): NonNullable<MandoGag["things"]> => Object.fromEntries(notes.map(([at, side], index) => [`note${index}`, { parts: whistle(["#F2C14E", "#4FA7A0", "#F29CB7"][index % 3]!), keys: whistled(at, side) }]));
const whistled = (at: number, side: number): CloudKey[] => [
  { at, on: "head", to: [0, 0.11, 0.28], size: [0.2, 0.2, 0.2], by: "jump" },
  { at: at + 0.3, on: "head", to: [side * 0.3, 0.2, 0.36], turn: [0, 0, -12], size: [1, 1, 1], by: "up" },
  { at: at + 0.8, on: "head", to: [side * 0.37, 0.42, 0.34], turn: [0, 0, 12] },
  { at: at + 1.2, on: "head", to: [side * 0.42, 0.6, 0.32], turn: [0, 0, -12], size: [0, 0, 0] },
];

/** A crisp that's been lying there for a while: curled, with burnt spots; and the fluff on it. */
const CRISP: readonly Part[] = [
  ...[-1, 1].map((side): Part => ({ shape: "cylinder", radius: 0.078, height: 0.016, at: [side * 0.03, 0, Math.abs(side) * 0.004], turn: [90, 0, side * 24], color: "#F4B93E", glow: "#4A3208" })),
  { shape: "sphere", radius: 0.017, stretch: [1.2, 1, 0.6], at: [-0.04, 0.03, 0.016], color: "#A8642A" },
  { shape: "sphere", radius: 0.013, stretch: [1, 1, 0.6], at: [0.02, -0.035, 0.012], color: "#A8642A" },
];
const CRISP_IN_CLAWS: Vec3 = [0.03, 0.085, 0.02];
const FLUFF_ON_CRISP: Vec3 = [0.03, 0.165, 0.03];
const FLUFF: readonly Part[] = ([[0, 0, 0], [0.028, 0.012, 0], [-0.024, 0.016, 0.01], [0.004, 0.032, -0.008]] as const).map((at): Part => ({ shape: "sphere", radius: 0.026, at, color: "#A9A3B5" }));

const MANDO_KITCHEN_GAGS: Readonly<Record<string, MandoGag>> = {
  // --- Cooking ---
  // He flips what's in the pan, waits for it with the pan held out, sees it go over his head, and catches it behind his back.
  flipsThePan: {
    during: "cookMeal",
    seconds: 7.4,
    clip: "flipPan",
    faces: [
      { at: 0, face: "bored" },
      { at: 1.9, face: "smug" },
      { at: 2.65, face: "excited" },
      { at: 4.1, face: "smug" },
      { at: 6.6, face: "bored" },
    ],
    holds: [],
    hides: ["stove.pan"],
    things: {
      // Over to his left claws, and up in the air like a conductor's stick.
      spatula: {
        parts: PROPS.spatula.parts,
        keys: [
          { at: 0, ...STIRRING },
          { at: 0.42, ...STIRRING },
          { at: 0.5, on: "left", to: [0, 0, 0], turn: [-12, 0, 0] },
          { at: 0.95, on: "left", to: [0, 0.02, 0], turn: [0, 0, -165] },
          { at: 3, on: "left", to: [0, 0.02, 0], turn: [0, 0, -165] },
          { at: 4.6, on: "left", to: [0, 0.02, 0], turn: [0, 0, -190] },
          { at: 5.5, on: "left", to: [0, 0.02, 0], turn: [0, 0, -190] },
          { at: 6.5, on: "left", to: [0, 0, 0], turn: [-12, 0, 0] },
          { at: 6.6, on: "left", to: [0, 0, 0], turn: [-12, 0, 0] },
          { at: 6.7, ...STIRRING },
        ],
      },
      pan: {
        parts: PAN_IN_HAND,
        keys: [
          { at: 0, on: "set", to: HANDLE_ON_STOVE },
          { at: 0.85, on: "set", to: HANDLE_ON_STOVE },
          { at: 0.95, on: "right", to: [0, -0.015, 0] },
          { at: 1.6, on: "right", to: [0, 0, 0] },
          { at: 1.78, on: "right", to: [0, 0, 0], turn: [0, 0, -10] },
          { at: 1.96, on: "right", to: [0, 0, 0], turn: [0, 0, 28], by: "evenly" },
          { at: 2.2, on: "right", to: [0, 0, 0] },
          { at: 2.85, on: "right", to: [0, 0, 0] },
          { at: 3.1, on: "right", to: [0, 0, 0], turn: [0, 30, 0] },
          { at: 4.1, on: "right", to: [0, 0, 0], turn: [0, 30, 0] },
          { at: 4.6, on: "right", to: [0, 0, 0] },
          { at: 6.05, on: "right", to: [0, -0.015, 0] },
          { at: 6.15, on: "set", to: HANDLE_ON_STOVE },
        ],
      },
      food: {
        parts: FOOD_IN_PAN,
        keys: [
          { at: 0, on: "set", to: FOOD_ON_STOVE },
          { at: 0.85, on: "set", to: FOOD_ON_STOVE },
          { at: 0.95, on: "right", to: [0.27, -0.015, 0.08] },
          // Two small tosses to get the feel of it.
          { at: 1.08, on: "right", to: [0.27, 0, 0.08] },
          { at: 1.2, on: "right", to: [0.27, 0.07, 0.08], by: "up" },
          { at: 1.32, on: "right", to: [0.27, 0, 0.08], by: "down" },
          { at: 1.44, on: "right", to: [0.27, 0.07, 0.08], by: "up" },
          { at: 1.56, on: "right", to: [0.27, 0, 0.08], by: "down" },
          { at: 1.78, on: "right", to: [0.27, -0.045, 0.08] },
          { at: 1.96, on: "right", to: [0.24, 0.13, 0.08], by: "evenly" },
          // Up, and over his head.
          { at: 2.5, on: "set", to: [-0.04, 2.2, 0.2], turn: [-300, 0, 0], by: "up" },
          { at: 3.12, on: "right", to: [0.27, 0.02, -0.07], turn: [-720, 0, 0], by: "down" },
          { at: 3.2, on: "right", to: [0.27, -0.01, -0.07], turn: [-720, 0, 0], size: [1.2, 0.55, 1.2], by: "evenly" },
          { at: 3.4, on: "right", to: [0.27, 0, -0.07], turn: [-720, 0, 0] },
          { at: 4.1, on: "right", to: [0.27, 0, -0.07], turn: [-720, 0, 0] },
          { at: 4.6, on: "right", to: [0.27, 0, 0.08], turn: [-720, 0, 0] },
          // One small toss more, because he can.
          { at: 4.85, on: "right", to: [0.27, 0, 0.08], turn: [-720, 0, 0] },
          { at: 5.05, on: "right", to: [0.27, 0.16, 0.08], turn: [-900, 0, 0], by: "up" },
          { at: 5.25, on: "right", to: [0.27, 0, 0.08], turn: [-1080, 0, 0], by: "down" },
          { at: 6.05, on: "right", to: [0.27, -0.015, 0.08], turn: [-1080, 0, 0] },
          { at: 6.15, on: "set", to: FOOD_ON_STOVE, turn: [-1080, 0, 0] },
        ],
      },
    },
  },
  // He tastes it, and adds a dainty pinch of salt. He tastes it again, looks at us, and adds all the salt.
  allTheSalt: {
    during: "cookMeal",
    seconds: 8.8,
    clip: "allTheSalt",
    faces: [
      { at: 0, face: "bored" },
      { at: 7.3, face: "smug" },
      { at: 8.3, face: "bored" },
    ],
    holds: [],
    things: {
      spatula: {
        parts: PROPS.spatula.parts,
        keys: [
          { at: 0, ...STIRRING },
          { at: 0.3, ...STIRRING },
          // Its blade to his mouth.
          { at: 0.75, on: "right", to: [0, 0, 0], turn: [118, 0, 46] },
          { at: 1.35, on: "right", to: [0, 0, 0], turn: [118, 0, 46] },
          { at: 1.8, on: "right", to: [0, 0, 0], turn: [170, 0, 20] },
          { at: 2.9, on: "right", to: [0, 0, 0], turn: [170, 0, 20] },
          { at: 3.25, on: "right", to: [0, 0, 0], turn: [118, 0, 46] },
          { at: 3.8, on: "right", to: [0, 0, 0], turn: [118, 0, 46] },
          { at: 4.2, on: "right", to: [0, 0, 0], turn: [170, 0, 20] },
          { at: 7.5, on: "right", to: [0, 0, 0], turn: [170, 0, 20] },
          { at: 8.1, ...STIRRING },
        ],
      },
      shaker: {
        parts: [
          { shape: "cylinder", radius: 0.058, height: 0.14, at: [0, 0.02, 0], color: "#F4F8FA" },
          { shape: "cylinder", radius: 0.061, height: 0.045, at: [0, 0.015, 0], color: "#5AA9C9" },
          { shape: "sphere", radius: 0.06, stretch: [1, 0.8, 1], at: [0, 0.095, 0], color: "#8F9AA3" },
        ],
        // He gets it from under the counter, and puts it back there.
        keys: [
          { at: 1.95, on: "left", to: [0, 0, 0], by: "jump" },
          { at: 2.3, on: "left", to: [0, 0, 0], turn: [0, 0, 20] },
          { at: 2.5, on: "left", to: [0, 0, 0], turn: [0, 0, 118] },
          { at: 2.98, on: "left", to: [0, 0, 0], turn: [0, 0, 118] },
          { at: 3.2, on: "left", to: [0, 0, 0] },
          { at: 4.5, on: "left", to: [0, 0, 0] },
          { at: 4.78, on: "left", to: [0, 0, 0], turn: [0, 0, 142] },
          { at: 6.15, on: "left", to: [0, 0, 0], turn: [0, 0, 142] },
          // Nothing left? He looks in.
          { at: 6.4, on: "left", to: [0, 0, 0], turn: [-55, 0, 0] },
          { at: 6.7, on: "left", to: [0, 0, 0], turn: [-55, 0, 0] },
          { at: 7, on: "left", to: [0, 0, 0] },
          { at: 7.1, on: "left", to: [0, 0, 0], size: [0, 0, 0], by: "jump" },
        ],
      },
      pinch: {
        parts: [saltGrain(0, 0, 0), saltGrain(0.04, 0.03, 0.01), saltGrain(-0.03, 0.05, -0.01), saltGrain(0.01, 0.09, 0.02)],
        keys: [2.6, 2.87].flatMap((at): CloudKey[] => [
          { at, on: "set", to: SHAKER_MOUTH, size: [0, 0, 0], by: "jump" },
          { at: at + 0.01, on: "set", to: SHAKER_MOUTH, by: "jump" },
          { at: at + 0.24, on: "set", to: FOOD_ON_STOVE, by: "down" },
          { at: at + 0.25, on: "set", to: FOOD_ON_STOVE, size: [0, 0, 0], by: "jump" },
        ]),
      },
      pour: {
        parts: Array.from({ length: 5 }, (_, row) => [saltGrain(0.012, -row * POUR.apart, 0.008), saltGrain(-0.014, -(row + 0.5) * POUR.apart, -0.008)]).flat(),
        // Down by one grain and back, over and over: they seem to fall for as long as it lasts.
        keys: [
          ...Array.from({ length: Math.round((POUR.to - POUR.from) / POUR.seconds) }, (_, turn): CloudKey[] => {
            const [at, [x, y, z]] = [POUR.from + turn * POUR.seconds, SHAKER_MOUTH];
            return [
              { at, on: "set", to: [x, y, z], by: "jump" },
              { at: at + POUR.seconds - 0.001, on: "set", to: [x, y - POUR.apart, z], by: "evenly" },
            ];
          }).flat(),
          { at: POUR.to, on: "set", to: SHAKER_MOUTH, size: [0, 0, 0], by: "jump" },
        ],
      },
      heap: {
        parts: [
          { shape: "sphere", radius: 0.1, stretch: [1, 1.1, 1], at: [0, 0, 0], color: SALT, glow: SALT_GLOW },
          { shape: "sphere", radius: 0.055, at: [0.01, 0.09, 0], color: SALT, glow: SALT_GLOW },
        ],
        keys: [
          { at: 5.05, on: "set", to: FOOD_ON_STOVE, size: [0.3, 0.1, 0.3], by: "jump" },
          { at: 6.2, on: "set", to: FOOD_ON_STOVE, by: "evenly" },
          // He stirs it in.
          { at: 7.9, on: "set", to: FOOD_ON_STOVE },
          { at: 8.45, on: "set", to: FOOD_ON_STOVE, size: [1.05, 0.2, 1.05] },
          { at: 8.7, on: "set", to: FOOD_ON_STOVE, size: [0.8, 0, 0.8] },
        ],
      },
    },
  },

  // --- The dishes ---
  // He sees himself in the plate he's washing: a look from each side, his hair combed back with his claws, a point at that handsome sloth, and a kiss. Then he washes it some more. (It doesn't go on the pile: how many are done is for the world to say.)
  plateMirror: {
    during: "doDishes",
    seconds: 8,
    clip: "plateMirror",
    faces: [
      { at: 0, face: "bored" },
      { at: 0.95, face: "excited" },
      { at: 1.7, face: "bored" },
      { at: 3.6, face: "smug" },
      { at: 7.2, face: "bored" },
    ],
    holds: [],
    things: {
      plate: {
        parts: PROPS.plate.parts,
        keys: [
          { at: 0, ...PLATE_WASHED },
          { at: 0.45, ...PLATE_WASHED },
          // Up in his right claws, its face to his.
          { at: 0.95, ...PLATE_AS_MIRROR },
          { at: 5, ...PLATE_AS_MIRROR },
          { at: 5.35, on: "right", to: [0.07, 0.1, -0.03], turn: [68, 0, 8] },
          { at: 5.75, on: "right", to: [0.07, 0.1, -0.03], turn: [68, 0, 8] },
          { at: 6.2, ...PLATE_AS_MIRROR },
          { at: 6.85, ...PLATE_WASHED },
        ],
      },
      sponge: {
        parts: PROPS.sponge.parts,
        // Dropped into the foam, and picked up again.
        keys: [
          { at: 0, ...SPONGE_IN_HAND },
          { at: 0.3, ...SPONGE_IN_HAND },
          { at: 0.5, on: "set", to: SPONGE_IN_FOAM, turn: [10, 30, 0], by: "down" },
          { at: 7.4, on: "set", to: SPONGE_IN_FOAM, turn: [10, 30, 0] },
          { at: 7.55, ...SPONGE_IN_HAND },
        ],
      },
      // It shines.
      glint: {
        parts: GLINT,
        keys: [0.95, 3.75].flatMap((at): CloudKey[] => [
          { at, on: "right", to: GLINT_ON_PLATE, size: [0, 0, 0], by: "jump" },
          { at: at + 0.18, on: "right", to: GLINT_ON_PLATE, turn: [0, 30, 40] },
          { at: at + 0.5, on: "right", to: GLINT_ON_PLATE, turn: [0, 30, 110], size: [0, 0, 0] },
        ]),
      },
    },
  },
  // One bubble comes up. He watches it, up and up, reaches out for it with one claw, and it's gone.
  lastBubble: {
    during: "doDishes",
    seconds: 8.4,
    clip: "lastBubble",
    faces: [
      { at: 0, face: "bored" },
      { at: 1.5, face: "excited" },
      { at: 4.95, face: "guilty" },
      { at: 7.7, face: "bored" },
    ],
    holds: [{ prop: "plate", hand: "left", at: PLATE_WASHED.to, turn: PLATE_WASHED.turn }],
    things: {
      sponge: {
        parts: PROPS.sponge.parts,
        keys: [
          { at: 0, ...SPONGE_IN_HAND },
          { at: 0.75, ...SPONGE_IN_HAND },
          { at: 0.95, on: "set", to: SPONGE_IN_FOAM, turn: [10, 30, 0], by: "down" },
          { at: 7.8, on: "set", to: SPONGE_IN_FOAM, turn: [10, 30, 0] },
          { at: 7.95, ...SPONGE_IN_HAND },
        ],
      },
      bubble: {
        parts: BUBBLE,
        keys: [
          { at: 0.5, on: "set", to: [-0.14, 0.78, 0.5], size: [0.15, 0.15, 0.15], by: "jump" },
          { at: 1.1, on: "set", to: [-0.14, 0.86, 0.5], size: [1.08, 0.92, 1.08] },
          // It wobbles on its way up.
          { at: 1.6, on: "set", to: [-0.2, 1, 0.5], size: [0.94, 1.08, 0.94], by: "evenly" },
          { at: 2.1, on: "set", to: [-0.15, 1.12, 0.52], size: [1.06, 0.94, 1.06], by: "evenly" },
          { at: 2.6, on: "set", to: [-0.24, 1.25, 0.5], size: [0.95, 1.06, 0.95], by: "evenly" },
          { at: 3.1, on: "set", to: [-0.2, 1.36, 0.51], size: [1.05, 0.95, 1.05], by: "evenly" },
          { at: 3.7, on: "set", to: BUBBLE_POPS_AT, size: [0.97, 1.03, 0.97] },
          { at: 4.3, on: "set", to: BUBBLE_POPS_AT },
          { at: 4.36, on: "set", to: BUBBLE_POPS_AT, size: [1.25, 0.9, 1.25], by: "evenly" },
          { at: 4.37, on: "set", to: BUBBLE_POPS_AT, size: [0, 0, 0], by: "jump" },
        ],
      },
      // What's left of it: a ring of drops.
      drops: {
        parts: [0, 1, 2, 3, 4, 5, 6, 7].map((index): Part => {
          const angle = degrees(index * 45 + 10);
          return { shape: "sphere", radius: 0.022, at: [0.1 * Math.cos(angle), 0.1 * Math.sin(angle), 0.02 * (index % 3)], color: BUBBLE_BLUE, glow: BUBBLE_GLOW };
        }),
        keys: [
          { at: 4.36, on: "set", to: BUBBLE_POPS_AT, turn: [0, 36, 0], size: [0.8, 0.8, 0.8], by: "jump" },
          { at: 4.52, on: "set", to: BUBBLE_POPS_AT, turn: [0, 36, 0], size: [2, 2, 2], by: "up" },
          { at: 4.85, on: "set", to: [BUBBLE_POPS_AT[0], BUBBLE_POPS_AT[1] - 0.25, BUBBLE_POPS_AT[2]], turn: [0, 36, 0], size: [0, 0, 0], by: "down" },
        ],
      },
    },
  },

  // --- Eating from the fridge ---
  // The fork is an aeroplane: it takes off from the plate, loops the loop, and comes in to land.
  forkPlane: {
    during: "eatFromFridge",
    seconds: 7.6,
    clip: "forkPlane",
    faces: [
      { at: 0, face: "bored" },
      { at: 0.9, face: "smug" },
      { at: 3.4, face: "excited" },
      { at: 4.75, face: "smug" },
      { at: 6.8, face: "bored" },
    ],
    things: {
      // White puffs behind it, each staying where it was left.
      ...Object.fromEntries(
        FORK_TRAIL.map(([at, to], index) => [
          `puff${index}`,
          {
            parts: [{ shape: "sphere", radius: 0.042, at: [0, 0, 0], color: "#FFFFFF", glow: "#6E6A64" }] satisfies Part[],
            keys: [
              { at: at + 0.06, on: "set", to, size: [0.3, 0.3, 0.3], by: "jump" },
              { at: at + 0.25, on: "set", to },
              { at: at + 1.1, on: "set", to: [to[0], to[1] + 0.05, to[2]], size: [0, 0, 0] },
            ] satisfies CloudKey[],
          },
        ]),
      ),
      fork: {
        parts: FORK_WITH_A_BITE,
        // It points the way it flies.
        keys: [
          { at: 0, on: "right", to: [0, 0, 0], turn: FORK_AT_PLATE },
          { at: 0.35, on: "right", to: [0, 0, 0], turn: FORK_AT_PLATE },
          { at: 0.75, on: "right", to: [0, 0, 0], turn: [30, 0, 60] },
          { at: 1.45, on: "right", to: [0, 0, 0], turn: [-10, 0, 35] },
          { at: 1.8, on: "right", to: [0, 0, 0], turn: [-90, 0, 0] },
          { at: 2.05, on: "right", to: [0, 0, 0], turn: [-230, 0, 0], by: "evenly" },
          { at: 2.3, on: "right", to: [0, 0, 0], turn: [-300, 0, 0], by: "evenly" },
          { at: 2.55, on: "right", to: [0, 0, 0], turn: [-370, 0, 0], by: "evenly" },
          { at: 2.8, on: "right", to: [0, 0, 0], turn: [-450, 0, 0], by: "evenly" },
          { at: 3.05, on: "right", to: [0, 0, 0], turn: [-590, 0, 0], by: "evenly" },
          { at: 3.4, on: "right", to: [0, 0, 0], turn: [-640, 0, -20] },
          { at: 3.7, on: "right", to: [0, 0, 0], turn: [-725, 0, -60] },
          { at: 4.2, on: "right", to: [0, 0, 0], turn: [-775, 0, -50] },
          { at: 4.65, on: "right", to: [0, 0, 0], turn: [-789, 0, -34] },
          { at: 4.95, on: "right", to: [0, 0, 0], turn: [-789, 0, -34] },
          { at: 5.4, on: "right", to: [0, 0, 0], turn: [-720, 0, 20] },
          { at: 6.6, on: "right", to: [0, 0, 0], turn: [-720, 0, 20] },
          { at: 7.2, on: "right", to: [0, 0, 0], turn: [FORK_AT_PLATE[0] - 720, FORK_AT_PLATE[1], FORK_AT_PLATE[2]] },
        ],
      },
    },
  },
  // He's got the door open and that's as far as it goes: he stands in the light and looks, and scratches his back with a claw and his leg with a foot. A look round at us, a shrug, and back to looking. (Nothing is taken: what's in there is for the world to say.)
  standsInTheLight: {
    during: "eatFromFridge",
    spots: ["fridge"],
    seconds: 8.4,
    clip: "inTheLight",
    faces: [
      { at: 0, face: "bored" },
      { at: 5.2, face: "guilty" },
      { at: 6.6, face: "bored" },
    ],
    holds: [],
  },

  // --- Ordering takeout (only while he's on the phone) ---
  // Phone pinched at his ear, a claw goes down the menu, up, down, up… He gives us a helpless look. Eyes shut, head turned away, the claw goes round and round over it, and down: that one!
  cantChoose: {
    during: "orderTakeout",
    within: "phoneCall",
    seconds: 9.2,
    clip: "cantChoose",
    faces: [
      { at: 0, face: "bored" },
      { at: 4.4, face: "guilty" },
      { at: 5.5, face: "asleep" },
      { at: 7.2, face: "excited" },
      { at: 7.7, face: "smug" },
      { at: 8.8, face: "bored" },
    ],
    things: { phone: { parts: PROPS.phone.parts, keys: [{ at: 0, ...PHONE_ON_SHOULDER }] } },
  },
  // He hangs up, and looks at the door at once. Nothing. He looks at his claw as if it had a watch on it, at the door again, holds the watch to his ear to hear if it's going… and rings them again.
  whereIsIt: {
    during: "orderTakeout",
    within: "phoneCall",
    seconds: 9,
    clip: "whereIsIt",
    faces: [
      { at: 0, face: "bored" },
      { at: 0.6, face: "smug" },
      { at: 1.5, face: "excited" },
      { at: 2.75, face: "bored" },
      { at: 3.85, face: "excited" },
      { at: 4.9, face: "bored" },
      { at: 6.8, face: "guilty" },
      { at: 8.1, face: "bored" },
    ],
    things: {
      phone: {
        parts: PROPS.phone.parts,
        keys: [
          { at: 0, ...PHONE_AT_EAR },
          { at: 0.3, ...PHONE_AT_EAR },
          { at: 0.75, ...PHONE_BEFORE_HIM },
          { at: 1.1, ...PHONE_BEFORE_HIM },
          // Into his pocket, and out again.
          { at: 1.4, ...PHONE_IN_POCKET },
          { at: 1.5, ...PHONE_IN_POCKET, size: [0, 0, 0] },
          { at: 7.65, ...PHONE_IN_POCKET, size: [0, 0, 0] },
          { at: 7.75, ...PHONE_IN_POCKET },
          { at: 8.1, ...PHONE_BEFORE_HIM },
          { at: 8.6, ...PHONE_AT_EAR },
        ],
      },
    },
  },

  // --- Instant noodles (at the table) ---
  // They have to wait, it says. He waits: chin on his arm on the table, and never takes his eyes off the cup. They fall shut. He jumps: still the same cup.
  waitsForNoodles: {
    during: "eatInstantNoodles",
    within: "eat",
    seconds: 9,
    clip: "chinOnTable",
    faces: [
      { at: 0, face: "bored" },
      { at: 5.5, face: "asleep" },
      { at: 6.4, face: "excited" },
      { at: 7.5, face: "bored" },
    ],
    things: {
      chopsticks: {
        parts: PROPS.chopsticks.parts,
        keys: [
          { at: 0, on: "right", to: [0, 0, 0], turn: FORK_AT_PLATE },
          { at: 0.3, on: "right", to: [0, 0, 0], turn: FORK_AT_PLATE },
          { at: 0.85, ...ACROSS_THE_CUP },
          { at: 7.8, ...ACROSS_THE_CUP },
          { at: 8.3, on: "right", to: [0, 0, 0], turn: FORK_AT_PLATE },
        ],
      },
    },
  },
  // He pulls up a noodle. It goes on. He gets up for it. It still goes on. He gets up on the stool, and there's the end of it! Slurp.
  endlessNoodle: {
    during: "eatInstantNoodles",
    within: "eat",
    seconds: 9.2,
    clip: "endlessNoodle",
    faces: [
      { at: 0, face: "bored" },
      { at: 1.5, face: "excited" },
      { at: 4.35, face: "bored" },
      { at: 5.05, face: "excited" },
      { at: 5.8, face: "bored" },
      { at: 6.85, face: "smug" },
      { at: 8.7, face: "bored" },
    ],
    things: {
      chopsticks: {
        parts: PROPS.chopsticks.parts,
        keys: [
          { at: 0, on: "right", to: [0, 0, 0], turn: FORK_AT_PLATE },
          { at: 0.35, on: "right", to: [0, 0, 0], turn: STICKS_IN_CUP },
          { at: 0.55, on: "right", to: [0, 0, 0], turn: STICKS_IN_CUP },
          { at: 0.8, on: "right", to: [0, 0, 0], turn: STICKS_PULLING },
          { at: 6.9, on: "right", to: [0, 0, 0], turn: STICKS_PULLING },
          { at: 7.1, on: "right", to: [0, 0, 0], turn: [0, 0, -10] },
          { at: 8.4, on: "right", to: [0, 0, 0], turn: [0, 0, -10] },
          { at: 8.9, on: "right", to: [0, 0, 0], turn: FORK_AT_PLATE },
        ],
      },
      noodle: {
        parts: NOODLE,
        // As long as it is from the chopsticks down to the soup, until its end comes out, with a spring in it.
        keys: [
          ...([[0.7, 0.16], [0.95, 0.25], [1.1, 0.24], [1.4, 0.47], [1.75, 0.43], [2.25, 0.49], [2.55, 0.6], [2.95, 0.55], [3.15, 0.59], [3.45, 0.62], [3.7, 0.66], [3.9, 0.68], [5.08, 0.68]] as const).map(
            ([at, long]): CloudKey => ({ at, on: "right", to: STICK_TIPS, size: noodleOf(long) }),
          ),
          { at: 5.18, on: "right", to: STICK_TIPS, turn: [0, 0, 14], size: noodleOf(0.46), by: "up" },
          { at: 5.34, on: "right", to: STICK_TIPS, turn: [0, 0, -12], size: noodleOf(0.64) },
          { at: 5.52, on: "right", to: STICK_TIPS, turn: [0, 0, 9], size: noodleOf(0.52) },
          { at: 5.7, on: "right", to: STICK_TIPS, turn: [0, 0, -6], size: noodleOf(0.58) },
          { at: 5.95, on: "right", to: STICK_TIPS, size: noodleOf(0.56) },
          // In it goes, its end swinging.
          { at: 6.15, on: "right", to: STICK_TIPS, turn: [0, 0, 16], size: noodleOf(0.44), by: "evenly" },
          { at: 6.35, on: "right", to: STICK_TIPS, turn: [0, 0, -18], size: noodleOf(0.32), by: "evenly" },
          { at: 6.55, on: "right", to: STICK_TIPS, turn: [0, 0, 22], size: noodleOf(0.2), by: "evenly" },
          { at: 6.75, on: "right", to: STICK_TIPS, turn: [0, 0, -26], size: noodleOf(0.08), by: "evenly" },
          { at: 6.82, on: "right", to: STICK_TIPS, size: [0, 0, 0], by: "evenly" },
        ],
      },
    },
  },

  // --- Talking to Kimi (never while a line is on screen) ---
  // He talks with both arms, and one goes right through where she is, and back. She ducks, twice. He never notices.
  talksWithHisArms: { during: "talkToKimi", seconds: 6.8, clip: "bigStory", seatedClip: "bigStorySeated", faces: [{ at: 0, face: "bored" }, { at: 1, face: "excited" }, { at: 4.5, face: "smug" }, { at: 6.2, face: "bored" }], kimi: "ducks" },
  // He looks everywhere but at her: at the ceiling (with a tune), right past her, at the floor. By accident, at her. Away! At his claws, then.
  looksAnywhereElse: {
    during: "talkToKimi",
    seconds: 8,
    clip: "notAtHer",
    seatedClip: "notAtHerSeated",
    faces: [
      { at: 0, face: "bored" },
      { at: 3.85, face: "excited" },
      { at: 4.2, face: "guilty" },
      { at: 5.3, face: "bored" },
    ],
    things: tune([[0.5, 1], [1, -1], [1.6, 1]]),
    kimi: "waitsForIt",
  },

  // --- Searching ---
  // What's this? A crisp. From when? He turns it round, blows the fluff off, and looks at us. Well. In it goes.
  findsACrisp: {
    during: "searchForItem",
    seconds: 8.8,
    clip: "foundACrisp",
    faces: [
      { at: 0, face: "bored" },
      { at: 1.4, face: "excited" },
      { at: 2.6, face: "bored" },
      { at: 5.1, face: "guilty" },
      { at: 6.35, face: "smug" },
      { at: 7.9, face: "bored" },
    ],
    things: {
      crisp: {
        parts: CRISP,
        keys: [
          { at: 1.5, on: "right", to: CRISP_IN_CLAWS, turn: [0, -40, 0], by: "jump" },
          { at: 2.4, on: "right", to: CRISP_IN_CLAWS, turn: [0, -40, 0] },
          { at: 2.8, on: "right", to: CRISP_IN_CLAWS, turn: [0, -220, 0] },
          { at: 3.2, on: "right", to: CRISP_IN_CLAWS, turn: [0, -400, 0] },
          { at: 6.15, on: "right", to: CRISP_IN_CLAWS, turn: [0, -400, 0] },
          // Two bites.
          { at: 6.25, on: "right", to: CRISP_IN_CLAWS, turn: [0, -400, 0], size: [0.6, 0.8, 1], by: "jump" },
          { at: 6.4, on: "right", to: CRISP_IN_CLAWS, turn: [0, -400, 0], size: [0.6, 0.8, 1] },
          { at: 6.45, on: "right", to: CRISP_IN_CLAWS, size: [0, 0, 0], by: "jump" },
        ],
      },
      fluff: {
        parts: FLUFF,
        keys: [
          { at: 1.5, on: "right", to: FLUFF_ON_CRISP, by: "jump" },
          { at: 4.22, on: "right", to: FLUFF_ON_CRISP },
          { at: 4.6, on: "set", to: [-0.42, 1.42, 0.95], turn: [120, 0, 90], by: "up" },
          { at: 5.6, on: "set", to: [-0.5, 0.75, 1.05], turn: [200, 0, 160] },
          { at: 6.4, on: "set", to: [-0.4, 0.05, 1.1], turn: [260, 0, 200], size: [0.2, 0.2, 0.2] },
          { at: 6.5, on: "set", to: [-0.4, 0.05, 1.1], size: [0, 0, 0] },
        ],
      },
    },
  },
  // Under his own foot, perhaps? Not that one. The other one! That leaves none to stand on. A shrug.
  looksUnderHisFoot: {
    during: "searchForItem",
    // Not in the kitchen: the back of the TV is in front of his feet there.
    spots: ["searchBedroom", "searchLiving"],
    seconds: 8.4,
    clip: "underHisFoot",
    faces: [
      { at: 0, face: "bored" },
      { at: 1.3, face: "smug" },
      { at: 2, face: "bored" },
      { at: 3.6, face: "smug" },
      { at: 4.85, face: "excited" },
      { at: 6.5, face: "guilty" },
      { at: 7.7, face: "bored" },
    ],
  },
};
/** The mop in his right claws, going wherever they go and however they turn. The numbers put it exactly where it is as he mops, at the first moment of the clip. */
const MOP_IN_HAND: PropHold = right("mop", { at: [0.0469, -0.1921, -0.0692], turn: [-172.7, -24.9, 147.7], leans: true });
/** The middle of the line the rug folds along as he lifts its corner, from where he stands to clean the living area. */
const RUG_FOLD: Vec3 = [-0.365, 0.028, 0.555];
/** Where the rug's middle is, from where he stands to clean the living area. */
const RUG_PLACE: Vec3 = [-1.2216, 0, -0.4446];
/** The rug without the corner he lifts, measured as the rug is: each layer is the part left of the corner, the part behind it, and a piece as wide as the fold that fills in between them. */
const RUG_WITHOUT_CORNER: readonly Part[] = [
  ...(
    [
      [1.5, 1, 0.026, 0.013, 0.3, RUG.edge],
      [1.4, 0.9, 0.03, 0.01, 0.22, RUG.middle],
    ] as const
  ).flatMap(([x, z, high, round, corner, color]): readonly Part[] => {
    // The corner he lifts is cut off along x + z = 1.793.
    const cut = x + z - 1.793;
    const fold = cut * Math.SQRT2;
    const deep = fold / 2;
    const back = deep / 2 / Math.SQRT2;
    return [
      { shape: "box", size: [2 * x - cut, high, 2 * z], round, corner, at: [-cut / 2, high / 2, 0], color },
      { shape: "box", size: [2 * x, high, 2 * z - cut], round, corner, at: [0, high / 2, -cut / 2], color },
      // The edges run straight on to the fold.
      { shape: "box", size: [0.5, high, 0.5], round, at: [x - cut - 0.25, high / 2, z - 0.25], color },
      { shape: "box", size: [0.5, high, 0.5], round, at: [x - 0.25, high / 2, z - cut - 0.25], color },
      { shape: "box", size: [fold, high, deep], round: 0.002, at: [x - cut / 2 - back, high / 2, z - cut / 2 - back], turn: [0, 45, 0], color },
    ];
  }),
  { shape: "box", size: [0.12, 0.008, 1.8], round: 0.004, at: [-1.12, 0.027, 0], color: RUG.edge },
  { shape: "box", size: [0.12, 0.008, 1.52], round: 0.004, at: [1.12, 0.027, -0.14], color: RUG.edge },
];
/** A little heap of dust, round its middle on the floor. */
const DUST_HEAP: readonly Part[] = [
  { shape: "sphere", radius: 0.085, stretch: [1.15, 0.75, 1], at: [0, 0.045, 0], color: "#A79C99" },
  { shape: "sphere", radius: 0.06, stretch: [1.1, 0.85, 1], at: [0.085, 0.035, 0.03], color: "#B8ADA9" },
  { shape: "sphere", radius: 0.055, stretch: [1, 0.85, 1.1], at: [-0.08, 0.032, 0.035], color: "#B8ADA9" },
  { shape: "sphere", radius: 0.05, at: [0.02, 0.1, -0.005], color: "#C6BDB9" },
  { shape: "sphere", radius: 0.028, at: [0.13, 0.02, 0.09], color: "#A79C99" },
  { shape: "sphere", radius: 0.022, at: [-0.06, 0.018, 0.12], color: "#A79C99" },
];
/** How many letters he writes with his head, when the first one comes, and how long until the next. */
const ASLEEP_AT_THE_KEYS = { letters: 9, first: 2.35, every: 0.24, out: 6.2, outEvery: 0.06 };
/** One letter of them: a key's worth of cream with a Z on it, turned to the audience. */
const LETTER_Z: readonly Part[] = [
  { shape: "box", size: [0.085, 0.095, 0.024], round: 0.012, at: [0, 0, 0], color: "#FFF6E3" },
  { shape: "box", size: [0.052, 0.013, 0.012], round: 0.004, at: [0, 0.024, 0.011], color: "#2E3A55" },
  { shape: "box", size: [0.058, 0.013, 0.012], round: 0.004, at: [0, 0, 0.011], turn: [0, 0, 45], color: "#2E3A55" },
  { shape: "box", size: [0.052, 0.013, 0.012], round: 0.004, at: [0, -0.024, 0.011], color: "#2E3A55" },
];
/** The letters in a row over his laptop: each pops up out of it as it's written, and goes again, the last one first, as he takes it out. */
const lettersInARow = (): NonNullable<MandoGag["things"]> => {
  const { letters, first, every, out, outEvery } = ASLEEP_AT_THE_KEYS;
  return Object.fromEntries(
    Array.from({ length: letters }, (_, i) => {
      const along = (i - (letters - 1) / 2) * 0.125;
      const to: Vec3 = [0.2 + along * 0.588, 1.78, 0.69 + along * 0.809];
      const turn: Vec3 = [0, -54, 0];
      const at = first + i * every;
      const gone = out + (letters - 1 - i) * outEvery;
      return [
        `letter${i + 1}`,
        {
          parts: LETTER_Z,
          keys: [
            { at, on: "set", to: [to[0], 1.45, to[2]], turn, size: [0, 0, 0] },
            { at: at + 0.12, on: "set", to, turn, size: [1.6, 1.6, 1.6], by: "up" },
            { at: at + 0.2, on: "set", to, turn, size: [1.3, 1.3, 1.3] },
            { at: gone, on: "set", to, turn, size: [1.3, 1.3, 1.3] },
            { at: gone + 0.06, on: "set", to, turn, size: [0, 0, 0] },
          ],
        },
      ];
    }),
  );
};
/** A hand shower that's a microphone: its handle goes up from his claws. */
const HAND_SHOWER: readonly Part[] = [
  { shape: "capsule", radius: 0.019, length: 0.14, at: [0, 0.03, 0], color: BRASS },
  { shape: "cylinder", radius: 0.052, height: 0.035, at: [0, 0.125, 0], color: BRASS },
  { shape: "cylinder", radius: 0.042, height: 0.012, at: [0, 0.146, 0], color: "#FFF6E8" },
  { shape: "capsule", radius: 0.011, length: 0.07, at: [0, -0.08, 0.012], turn: [20, 0, 0], color: METAL },
];
/** A note of his song, turned to the audience. */
const songNote = (color: string): readonly Part[] => [
  { shape: "sphere", radius: 0.036, stretch: [1.2, 0.9, 0.6], at: [0, 0, 0], color },
  { shape: "capsule", radius: 0.009, length: 0.12, at: [0.034, 0.07, 0], color },
  { shape: "capsule", radius: 0.012, length: 0.04, at: [0.052, 0.12, 0], turn: [0, 0, 50], color },
];
/** A note that comes out by his mouth at `at` and floats up, off to one side, for `lasts` seconds. */
const floatsUp = (at: number, side: number, lasts: number): readonly CloudKey[] => [
  { at, on: "set", to: [-0.1 + side * 0.2, 1.3, 0.34], turn: [0, -24, 0], size: [0, 0, 0] },
  { at: at + 0.25, on: "set", to: [-0.1 + side * 0.32, 1.46, 0.36], turn: [0, -24, 12], size: [1.2, 1.2, 1.2], by: "up" },
  { at: at + lasts * 0.6, on: "set", to: [-0.1 + side * 0.36, 1.62, 0.36], turn: [0, -24, -12], size: [1.1, 1.1, 1.1], by: "evenly" },
  { at: at + lasts, on: "set", to: [-0.1 + side * 0.4, 1.74, 0.36], turn: [0, -24, 8], size: [0, 0, 0], by: "evenly" },
];
/** Foam in a tower, from its foot up: his hair, and upside down his beard. */
const FOAM: readonly Part[] = [
  { shape: "sphere", radius: 0.125, stretch: [1.25, 0.75, 1.1], at: [0, 0.04, 0], color: "#FFFFFF" },
  { shape: "sphere", radius: 0.08, at: [0.12, 0.02, 0.05], color: "#EAF6FB" },
  { shape: "sphere", radius: 0.08, at: [-0.12, 0.02, 0.05], color: "#EAF6FB" },
  { shape: "sphere", radius: 0.1, at: [0.02, 0.15, 0], color: "#FFFFFF" },
  { shape: "sphere", radius: 0.055, at: [-0.07, 0.14, 0.05], color: "#EAF6FB" },
  { shape: "sphere", radius: 0.075, at: [-0.01, 0.25, 0], color: "#FFFFFF" },
  { shape: "sphere", radius: 0.045, at: [0.05, 0.25, 0.04], color: "#EAF6FB" },
  { shape: "sphere", radius: 0.05, at: [0.015, 0.335, 0], color: "#FFFFFF" },
  { shape: "sphere", radius: 0.028, at: [0.045, 0.385, 0], color: "#EAF6FB" },
];
/** Where the box stands when he puts it down to pack, and how he has it in his arms at the first moment of the clip. */
const BOX_DOWN: Vec3 = [0, 0.16, 0.52];
const BOX_UP = { on: "set", to: [0.009, 0.825, 0.419], turn: [-6, 0, -3] } as const;
/** His box, round its own middle: shut, and open. */
const SHUT_BOX: readonly Part[] = [
  { shape: "box", size: [0.45, 0.32, 0.36], round: 0.03, at: [0, 0, 0], color: CARDBOARD.box },
  { shape: "box", size: [0.06, 0.322, 0.362], round: 0.005, at: [0, 0, 0], color: CARDBOARD.tape },
];
const OPEN_BOX: readonly Part[] = [
  { shape: "box", size: [0.43, 0.02, 0.34], round: 0.005, at: [0, -0.14, 0], color: CARDBOARD.tape },
  ...[-1, 1].flatMap((side): readonly Part[] => [
    { shape: "box", size: [0.45, 0.31, 0.022], round: 0.01, at: [0, -0.005, side * 0.169], color: CARDBOARD.box },
    { shape: "box", size: [0.022, 0.31, 0.36], round: 0.01, at: [side * 0.214, -0.005, 0], color: CARDBOARD.box },
    { shape: "box", size: [0.43, 0.016, 0.16], round: 0.007, at: [0, 0.107, side * 0.232], turn: [side * 48, 0, 0], color: CARDBOARD.box },
    { shape: "box", size: [0.16, 0.016, 0.34], round: 0.007, at: [side * 0.277, 0.107, 0], turn: [0, 0, side * -48], color: CARDBOARD.box },
  ]),
];
/** What stays behind on the box's bottom, in a neat pile: shirts, books, a mug, and a picture of the two of them. */
const HIS_THINGS: readonly Part[] = [
  { shape: "box", size: [0.43, 0.016, 0.34], round: 0.006, at: [0, 0.008, 0], color: CARDBOARD.box },
  { shape: "box", size: [0.2, 0.05, 0.17], round: 0.022, at: [-0.09, 0.041, 0.02], color: MANDO_COLORS.shirt },
  { shape: "box", size: [0.19, 0.045, 0.16], round: 0.02, at: [-0.088, 0.088, 0.02], turn: [0, 4, 0], color: "#4FA7A0" },
  { shape: "box", size: [0.18, 0.04, 0.16], round: 0.018, at: [-0.092, 0.13, 0.022], turn: [0, -5, 0], color: "#F6E3B4" },
  { shape: "cylinder", radius: 0.038, height: 0.075, at: [0.06, 0.054, 0.11], color: PORCELAIN },
  { shape: "torus", radius: 0.022, tube: 0.007, at: [0.1, 0.056, 0.11], color: PORCELAIN },
  { shape: "box", size: [0.15, 0.19, 0.018], round: 0.008, at: [0.1, 0.112, -0.04], turn: [-12, -12, 0], color: WOOD.mid },
  { shape: "box", size: [0.12, 0.16, 0.012], round: 0.005, at: [0.098, 0.113, -0.034], turn: [-12, -12, 0], color: "#FFF6E8" },
  { shape: "sphere", radius: 0.034, stretch: [1, 1, 0.3], at: [0.077, 0.105, -0.024], color: MANDO_COLORS.fur },
  { shape: "sphere", radius: 0.022, stretch: [1, 1, 0.3], at: [0.122, 0.13, -0.034], color: "#4C74D9" },
];
/** The pillow he'd rather not pack: like the one on his bed. */
const HIS_PILLOW: readonly Part[] = [
  { shape: "cushion", size: [0.48, 0.12, 0.3], corner: 0.35, puff: 0.75, at: [0, 0, 0], color: PORCELAIN },
  { shape: "piping", size: [0.47, 0, 0.29], corner: 0.35, tube: 0.008, at: [0, 0, 0], color: BLANKET_FOLD },
];

/** The light that says his camera is on, as big as it has to be to be seen: over the camera, from where he sits at his desk. */
const RECORDING: readonly Part[] = [{ shape: "sphere", radius: 0.085, at: [0, 0, 0], color: "#FF3B30", glow: "#FF2A1E" }];
const RECORDING_AT: Vec3 = [-0.06, 1.2, 0.72];

/** The heart that comes off a kiss. */
const KISS_HEART: readonly Part[] = [
  { shape: "sphere", radius: 0.036, stretch: [1, 1, 0.6], at: [-0.024, 0.02, 0], color: "#F0708F" },
  { shape: "sphere", radius: 0.036, stretch: [1, 1, 0.6], at: [0.024, 0.02, 0], color: "#F0708F" },
  { shape: "box", size: [0.066, 0.066, 0.04], round: 0.016, at: [0, -0.006, 0], turn: [0, 0, 45], color: "#F0708F" },
];

/** His gags at his desk, filming, cleaning, in the shower, and packing. */
const MANDO_BUSY_GAGS: Readonly<Record<string, MandoGag>> = {
  // He waltzes with the mop, dips it like a partner, and remembers that he isn't alone.
  mopDance: {
    during: "deepClean",
    seconds: 6.8,
    clip: "mopDance",
    holds: [MOP_IN_HAND],
    faces: [
      { at: 0.5, face: "smug" },
      { at: 4.45, face: "guilty" },
      { at: 5.8, face: "bored" },
    ],
  },
  // He sweeps the dust up to the rug, lifts the corner, sees us, puts it down again, and sweeps the dust up the honest way.
  rugSweep: {
    during: "deepClean",
    spots: ["cleanLiving"],
    seconds: 7.4,
    clip: "rugSweep",
    hides: ["rug.whole"],
    holds: [MOP_IN_HAND],
    faces: [
      { at: 0.4, face: "bored" },
      { at: 1.8, face: "smug" },
      { at: 4.02, face: "guilty" },
      { at: 6.3, face: "smug" },
    ],
    things: {
      dust: {
        parts: DUST_HEAP,
        keys: [
          { at: 0.3, on: "set", to: [0.28, 0, 0.8], size: [0, 0, 0] },
          { at: 0.52, on: "set", to: [0.17, 0, 0.86], size: [0.6, 0.6, 0.6], by: "up" },
          { at: 0.8, on: "set", to: [0.17, 0, 0.86], size: [0.6, 0.6, 0.6] },
          { at: 0.97, on: "set", to: [0.11, 0, 0.93], turn: [0, 40, 0], size: [0.85, 0.85, 0.85], by: "up" },
          { at: 1.25, on: "set", to: [0.11, 0, 0.93], turn: [0, 40, 0], size: [0.85, 0.85, 0.85] },
          { at: 1.45, on: "set", to: [0.02, 0, 1.07], turn: [0, 80, 0], size: [1.1, 1.1, 1.1], by: "up" },
          { at: 6.4, on: "set", to: [0.02, 0, 1.07], turn: [0, 80, 0], size: [1.1, 1.1, 1.1] },
          { at: 6.75, on: "set", to: [0.38, 0, 0.84], turn: [0, 20, 0], size: [0.8, 0.8, 0.8] },
          { at: 7, on: "set", to: [0.3, 0, 0.76], size: [0, 0, 0] },
        ],
      },
      // The rug as it always is, and while its corner is up, the rug without it: there it's the floor that shows.
      rug: {
        parts: WHOLE_RUG,
        keys: [
          { at: 0, on: "set", to: RUG_PLACE, turn: [0, -20, 0] },
          { at: 3.12, on: "set", to: RUG_PLACE, turn: [0, -20, 0], size: [0, 0, 0], by: "jump" },
          { at: 5.7, on: "set", to: RUG_PLACE, turn: [0, -20, 0], by: "jump" },
        ],
      },
      rugLeft: {
        parts: RUG_WITHOUT_CORNER,
        keys: [
          { at: 3.12, on: "set", to: RUG_PLACE, turn: [0, -20, 0] },
          { at: 5.7, on: "set", to: RUG_PLACE, turn: [0, -20, 0], size: [0, 0, 0], by: "jump" },
        ],
      },
      // The corner itself: a square that turns about the line between two of its own corners, so that its other half goes down under the floor, out of sight.
      rugCorner: {
        parts: [
          { shape: "box", size: [0.7, 0.012, 0.7], round: 0.004, corner: 0.3, at: [0, -0.012, 0], turn: [0, 45, 0], color: RUG.under },
          { shape: "box", size: [0.707, 0.012, 0.707], round: 0.005, corner: 0.3, at: [0, -0.003, 0], turn: [0, 45, 0], color: RUG.edge },
          { shape: "box", size: [0.607, 0.012, 0.607], round: 0.005, corner: 0.22, at: [0, 0.001, -0.071], turn: [0, 45, 0], color: RUG.middle },
        ],
        keys: [
          { at: 3.12, on: "set", to: RUG_FOLD, turn: [-2.7, 25, 1.3] },
          { at: 3.28, on: "set", to: RUG_FOLD, turn: [-25.7, 22.4, 11.4] },
          { at: 3.5, on: "set", to: RUG_FOLD, turn: [-76.8, 5.5, 24.4] },
          { at: 3.64, on: "set", to: RUG_FOLD, turn: [-70.3, 8.2, 23.7] },
          { at: 4.9, on: "set", to: RUG_FOLD, turn: [-70.3, 8.2, 23.7] },
          { at: 5.1, on: "set", to: RUG_FOLD, turn: [-55.4, 13.9, 21] },
          { at: 5.3, on: "set", to: RUG_FOLD, turn: [-33.4, 20.7, 14.4] },
          { at: 5.5, on: "set", to: RUG_FOLD, turn: [-12.7, 24.3, 5.9] },
          { at: 5.68, on: "set", to: RUG_FOLD, turn: [-2.7, 25, 1.3] },
          { at: 5.7, on: "set", to: RUG_FOLD, turn: [-2.7, 25, 1.3], size: [0, 0, 0], by: "jump" },
        ],
      },
    },
  },
  // The mop is a guitar now. One enormous chord, and he lets it ring.
  mopGuitar: {
    during: "deepClean",
    seconds: 5.6,
    clip: "mopGuitar",
    holds: [MOP_IN_HAND],
    faces: [
      { at: 0.5, face: "excited" },
      { at: 1.95, face: "smug" },
    ],
  },
  // Asleep with his cheek on the keys, he writes a long row of one letter. Then he takes it all out again.
  headOnKeys: {
    during: "lateNightGrind",
    seconds: 7.2,
    clip: "headOnKeys",
    faces: [
      { at: 0.3, face: "asleep" },
      { at: 0.86, face: "guilty" },
      { at: 1.35, face: "asleep" },
      { at: 4.6, face: "guilty" },
    ],
    things: lettersInARow(),
  },
  // Claws cracked, neck rolled, arms up like a concert pianist's: and he types with one claw.
  concertPianist: {
    during: "lateNightGrind",
    seconds: 7.6,
    clip: "concertPianist",
    faces: [
      { at: 0.4, face: "smug" },
      { at: 4.35, face: "bored" },
      { at: 6.2, face: "smug" },
    ],
  },
  // The hand shower is his microphone, and he has saved his breath for the last note.
  singInShower: {
    during: "shower",
    spots: ["shower"],
    seconds: 7.2,
    clip: "singInShower",
    faces: [
      { at: 0.6, face: "smug" },
      { at: 2.9, face: "excited" },
      { at: 4.6, face: "bored" },
      { at: 5.2, face: "smug" },
    ],
    things: {
      handShower: {
        parts: HAND_SHOWER,
        keys: [
          { at: 0.38, on: "right", to: [0, 0, 0], turn: [-120, 0, 0], size: [0, 0, 0] },
          { at: 0.5, on: "right", to: [0, 0, 0], turn: [-100, 0, 0] },
          { at: 0.8, on: "right", to: [0, 0, 0], turn: [-18, 0, -25] },
          { at: 2.15, on: "right", to: [0, 0, 0], turn: [-18, 0, -25] },
          { at: 2.6, on: "right", to: [0, 0, 0], turn: [-10, 0, -25] },
          { at: 2.8, on: "right", to: [0, 0, 0], turn: [-10, 0, -25] },
          { at: 3.1, on: "right", to: [0, 0, 0], turn: [-45, 0, -40] },
          { at: 4.4, on: "right", to: [0, 0, 0], turn: [-45, 0, -40] },
          { at: 4.75, on: "right", to: [0, 0, 0], turn: [20, 0, -15] },
          { at: 5.25, on: "right", to: [0, 0, 0], turn: [-10, 0, 10] },
          { at: 5.7, on: "right", to: [0, 0, 0], turn: [-100, 0, 0] },
          { at: 5.85, on: "right", to: [0, 0, 0], turn: [-120, 0, 0], size: [0, 0, 0] },
        ],
      },
      note1: { parts: songNote("#F29CB7"), keys: floatsUp(1.1, -1, 1.5) },
      note2: { parts: songNote("#4FA7A0"), keys: floatsUp(1.85, 1, 1.5) },
      note3: { parts: songNote(BRASS), keys: floatsUp(3.1, -1.5, 1.7) },
      note4: { parts: songNote("#F29CB7"), keys: floatsUp(3.5, 0.2, 1.6) },
      note5: { parts: songNote("#4FA7A0"), keys: floatsUp(3.9, -0.8, 1.5) },
    },
  },
  // Foam makes a very tall hairdo. And then a very wise beard.
  foamStyles: {
    during: "shower",
    spots: ["shower"],
    seconds: 8,
    clip: "foamStyles",
    faces: [
      { at: 1.3, face: "smug" },
      { at: 4.3, face: "bored" },
      { at: 6.1, face: "guilty" },
      { at: 7.2, face: "smug" },
    ],
    things: {
      foam: {
        parts: FOAM,
        keys: [
          { at: 0.1, on: "head", to: [0, 0.4, 0], size: [0, 0, 0] },
          { at: 0.4, on: "head", to: [0, 0.43, 0], size: [0.9, 0.35, 0.9] },
          { at: 0.8, on: "head", to: [0, 0.45, 0], size: [1.1, 0.7, 1.1] },
          { at: 1.15, on: "head", to: [0, 0.46, 0], size: [1, 1.3, 1] },
          { at: 1.3, on: "head", to: [0, 0.46, 0], size: [1.1, 1.1, 1.1] },
          { at: 3.5, on: "head", to: [0, 0.46, 0], size: [1.1, 1.1, 1.1] },
          { at: 3.82, on: "head", to: [0, 0.33, 0.36], turn: [80, 0, 0], size: [1, 0.8, 1] },
          { at: 4.08, on: "head", to: [0, 0.04, 0.2], turn: [172, 0, 0], size: [0.95, 0.85, 0.85] },
          { at: 5.6, on: "head", to: [0, 0.04, 0.2], turn: [172, 0, 0], size: [0.95, 0.85, 0.85] },
          { at: 6.05, on: "head", to: [0, -0.2, 0.24], turn: [172, 0, 0], size: [0.7, 0.6, 0.6], by: "down" },
          { at: 6.3, on: "head", to: [0, -0.42, 0.26], turn: [172, 0, 0], size: [0, 0, 0], by: "evenly" },
        ],
      },
    },
  },
  // Up goes the box, as light as a feather. Its bottom stayed where it was, and his things with it.
  bottomStays: {
    during: "movingOut",
    spots: ["packBedroom"],
    seconds: 9,
    clip: "bottomStays",
    holds: [],
    faces: [
      { at: 1.7, face: "smug" },
      { at: 3.15, face: "guilty" },
      { at: 5.05, face: "bored" },
    ],
    things: {
      box: {
        parts: SHUT_BOX,
        keys: [
          { at: 0, ...BOX_UP },
          { at: 0.2, on: "set", to: [0, 0.74, 0.46] },
          { at: 0.45, on: "set", to: [0, 0.5, 0.52], by: "evenly" },
          { at: 0.8, on: "set", to: BOX_DOWN },
          { at: 1.05, on: "set", to: BOX_DOWN },
          { at: 1.4, on: "set", to: [0, 0.98, 0.46] },
          { at: 1.55, on: "set", to: [0, 1.02, 0.46] },
          { at: 1.8, on: "set", to: [0, 0.96, 0.46] },
          { at: 2, on: "set", to: [0, 0.94, 0.46] },
          { at: 2.9, on: "set", to: [0, 0.94, 0.46] },
          { at: 3.2, on: "set", to: [0, 0.92, 0.46] },
          { at: 3.5, on: "set", to: [0, 0.95, 0.46] },
          { at: 4.1, on: "set", to: [0, 0.95, 0.46] },
          { at: 4.8, on: "set", to: [0, 0.94, 0.46] },
          { at: 5.1, on: "set", to: [0, 0.98, 0.46] },
          { at: 5.35, on: "set", to: [0, 0.88, 0.46] },
          { at: 5.6, on: "set", to: [0, 0.86, 0.47] },
          { at: 6.3, on: "set", to: BOX_DOWN },
          { at: 7.4, on: "set", to: BOX_DOWN },
          { at: 7.8, on: "set", to: [0, 0.5, 0.5] },
          { at: 8.2, on: "set", to: [0, 0.86, 0.46] },
          { at: 8.5, on: "set", to: [0, 0.82, 0.46] },
          { at: 9, ...BOX_UP },
        ],
      },
      leftBehind: {
        parts: HIS_THINGS,
        keys: [
          { at: 1, on: "set", to: [0, 0, 0.52] },
          { at: 7.2, on: "set", to: [0, 0, 0.52], size: [0, 0, 0], by: "jump" },
        ],
      },
    },
  },
  // He packs his pillow. He takes it out again and holds it. Then he packs it, and closes the box.
  hugPillow: {
    during: "movingOut",
    spots: ["packBedroom"],
    seconds: 9.6,
    clip: "hugPillow",
    holds: [],
    faces: [
      { at: 2.05, face: "asleep" },
      { at: 4.45, face: "bored" },
      { at: 5.2, face: "asleep" },
      { at: 6.1, face: "bored" },
    ],
    things: {
      box: {
        parts: SHUT_BOX,
        keys: [
          { at: 0, ...BOX_UP },
          { at: 0.2, on: "set", to: [0, 0.74, 0.46] },
          { at: 0.45, on: "set", to: [0, 0.5, 0.52], by: "evenly" },
          { at: 0.8, on: "set", to: BOX_DOWN },
          { at: 1.02, on: "set", to: BOX_DOWN, size: [0, 0, 0], by: "jump" },
          { at: 7.6, on: "set", to: BOX_DOWN, by: "jump" },
          { at: 7.95, on: "set", to: BOX_DOWN },
          { at: 8.3, on: "set", to: [0, 0.5, 0.5] },
          { at: 8.75, on: "set", to: [0, 0.86, 0.46] },
          { at: 9.1, on: "set", to: [0, 0.82, 0.46] },
          { at: 9.6, ...BOX_UP },
        ],
      },
      openBox: {
        parts: OPEN_BOX,
        keys: [
          { at: 1.02, on: "set", to: BOX_DOWN },
          { at: 7.6, on: "set", to: BOX_DOWN, size: [0, 0, 0], by: "jump" },
        ],
      },
      pillow: {
        parts: HIS_PILLOW,
        keys: [
          { at: 1.02, on: "set", to: [0, 0.2, 0.52] },
          { at: 1.45, on: "set", to: [0, 0.2, 0.52] },
          { at: 1.6, on: "set", to: [0, 0.34, 0.5], turn: [10, 0, 0] },
          { at: 1.95, on: "set", to: [0, 0.82, 0.44], turn: [60, 0, 0] },
          { at: 2.3, on: "set", to: [-0.118, 0.859, 0.261], turn: [83.9, 4.9, 10.6] },
          { at: 2.6, on: "set", to: [-0.05, 0.855, 0.27], turn: [84.9, -1.1, 9.9] },
          { at: 2.9, on: "set", to: [0.017, 0.848, 0.3], turn: [86, -7, 9.3] },
          { at: 3.2, on: "set", to: [-0.05, 0.85, 0.275], turn: [85.9, -1.1, 9.9] },
          { at: 3.5, on: "set", to: [-0.118, 0.849, 0.27], turn: [85.9, 4.9, 10.6] },
          { at: 3.8, on: "set", to: [-0.051, 0.852, 0.273], turn: [85.5, -1.1, 10] },
          { at: 4.1, on: "set", to: [0.017, 0.848, 0.3], turn: [86, -7, 9.3] },
          { at: 4.4, on: "set", to: [-0.002, 0.83, 0.301], turn: [91.2, -1.2, 3.2] },
          { at: 4.55, on: "set", to: [0, 0.78, 0.44], turn: [70, 0, 0] },
          { at: 5, on: "set", to: [0, 0.77, 0.44], turn: [70, 0, 0] },
          { at: 5.3, on: "set", to: [-0.081, 0.837, 0.291], turn: [90.1, 3.9, 8.1] },
          { at: 5.6, on: "set", to: [-0.084, 0.838, 0.29], turn: [90, 4.1, 8.5] },
          { at: 5.95, on: "set", to: [-0.083, 0.832, 0.292], turn: [90.6, 4.1, 8.3] },
          { at: 6.2, on: "set", to: [0, 0.66, 0.5], turn: [60, 0, 0] },
          { at: 6.6, on: "set", to: [0, 0.22, 0.52] },
          { at: 7.6, on: "set", to: [0, 0.2, 0.52], size: [0, 0, 0], by: "jump" },
        ],
      },
    },
  },
  // His best side, held, and held. He hadn't pressed the button.
  holdPose: {
    during: "filmContent",
    spots: ["deskStool"],
    seconds: 8.2,
    clip: "holdPose",
    off: { reaction: "cameraLight", from: 0, to: 5.42 },
    faces: [
      { at: 0.7, face: "smug" },
      { at: 3.3, face: "bored" },
      { at: 4.35, face: "guilty" },
      { at: 5.9, face: "bored" },
      { at: 6.8, face: "smug" },
    ],
    // The camera's own red light is far too small to see from here: this one blinks for it.
    things: {
      redLight: {
        parts: RECORDING,
        keys: [
          { at: 5.42, on: "set", to: RECORDING_AT, size: NONE },
          { at: 5.52, on: "set", to: RECORDING_AT, size: [1.35, 1.35, 1.35], by: "up" },
          { at: 5.65, on: "set", to: RECORDING_AT },
          ...[5.95, 6.45, 6.95, 7.45].flatMap((off): CloudKey[] => [
            { at: off, on: "set", to: RECORDING_AT, size: NONE, by: "jump" },
            { at: off + 0.2, on: "set", to: RECORDING_AT, by: "jump" },
          ]),
          { at: 7.9, on: "set", to: RECORDING_AT },
          { at: 8.1, on: "set", to: RECORDING_AT, size: NONE },
        ],
      },
    },
  },
  // A hello so big that it knocks the ring light round: now it lights us, and he has to turn it back.
  knockRing: {
    during: "filmContent",
    spots: ["deskStool"],
    seconds: 7.8,
    clip: "knockRing",
    turns: {
      piece: "ringLight.ring",
      keys: [
        [0.86, 0],
        [1.25, 155],
        [1.6, 110],
        [1.9, 126],
        [4.2, 126],
        [4.65, 70],
        [4.85, 62],
        [5.45, 0],
      ],
    },
    faces: [
      { at: 0.8, face: "excited" },
      { at: 2.7, face: "guilty" },
      { at: 6.4, face: "smug" },
    ],
  },
  // He practises being surprised: once, again but more, and again but far too much.
  practiseSurprise: {
    during: "filmContent",
    spots: ["livingFilm"],
    seconds: 7.8,
    clip: "practiseSurprise",
    faces: [
      { at: 0.5, face: "excited" },
      { at: 1.2, face: "bored" },
      { at: 2.05, face: "excited" },
      { at: 3.05, face: "bored" },
      { at: 3.95, face: "excited" },
      { at: 4.5, face: "guilty" },
      { at: 5.7, face: "smug" },
    ],
  },
  // He blows the camera a kiss. Then he hears himself. Cut that.
  kissCut: {
    during: "filmContent",
    spots: ["livingFilm"],
    seconds: 6.8,
    clip: "kissCut",
    faces: [
      { at: 0.5, face: "smug" },
      { at: 2.35, face: "guilty" },
    ],
    things: {
      heart: {
        parts: KISS_HEART,
        keys: [
          { at: 0.9, on: "left", to: [0, 0.05, 0.06], size: [0, 0, 0] },
          { at: 1.2, on: "left", to: [0, 0.12, 0.08], size: [1.3, 1.3, 1.3], by: "up" },
          // Up past his head, to hang over it, and down in front of him: we see where it lands.
          { at: 1.5, on: "set", to: [0.3, 1.55, 0.5], turn: [0, 0, 14], size: [1.5, 1.5, 1.5], by: "evenly" },
          { at: 1.85, on: "set", to: [0, 2.12, 0.45], turn: [0, 0, -10], size: [1.6, 1.6, 1.6], by: "up" },
          { at: 2.3, on: "set", to: [0.02, 2.14, 0.45], turn: [0, 0, 4], size: [1.6, 1.6, 1.6] },
          { at: 2.9, on: "set", to: [0.2, 0.05, 0.7], turn: [0, 0, 70], size: [1.6, 1.6, 1.6], by: "down" },
          { at: 3.7, on: "set", to: [0.2, 0.05, 0.7], turn: [0, 0, 70], size: [1.6, 1.6, 1.6] },
          { at: 4, on: "set", to: [0.2, 0.04, 0.7], turn: [0, 0, 70], size: [0, 0, 0] },
        ],
      },
    },
  },
};

/**
 * Where a thing in one of her gags is at one moment, as `CloudKey` says, but
 * measured from her: from between her feet, with her left as x, up as y and
 * her front as z.
 * - "her": it goes with her as she moves, and stays level as she tips;
 * - "place": from where she is without the gag's moves, so it stays put in the
 *   room while she flies round it;
 * - "leftWing", "rightWing": from the tip of that wing, which she uses as a hand.
 */
export interface KimiThingMoment extends Omit<CloudKey, "on"> {
  readonly on: "her" | "place" | "leftWing" | "rightWing";
}

// --- His second helping of gags on the couch and in bed ---
// The clips are in blender/gag_clips_more_couch.py. Every `at` below is a
// moment of the gag's own clip, so change the two together.

/** The controller in his right claws, just where it is while he plays, so it can leave them. */
const CONTROLLER_PLAYS = { on: "right", to: vec3(0.12, -0.01, 0.02), turn: vec3(-12, 0, 0) } as const;

/** Two claws meeting: short strokes of light all round. */
const CLAP: readonly Part[] = [0, 45, 90, 135, 180, 225, 270, 315].map((turn): Part => {
  const [x, y] = [Math.sin(degrees(turn)), Math.cos(degrees(turn))];
  return { shape: "capsule", radius: 0.012, length: 0.06, at: [-x * 0.15, y * 0.15, 0], turn: [0, 0, turn], color: "#FFF3B0", glow: "#FFE27A" };
});

/** His phone with its screen lit as while he scrolls, so it can leave the place he holds it in, and where that is. */
const PHONE_SCROLLING: readonly Part[] = PROPS.phone.parts.map((part) => ("glow" in part ? { ...part, glow: PHONE_GLOW.scroll } : part));
const PHONE_SCROLLS = { on: "right", to: vec3(0.02, 0.06, 0.02), turn: vec3(25, -20, 0) } as const;

/** A heart off his screen: two round ends meeting in a point. */
const HEART: readonly Part[] = [1, -1].map((side): Part => ({ shape: "capsule", radius: 0.062, length: 0.085, at: [side * 0.033, 0, 0], turn: [0, 0, side * -42], color: "#E8506A", glow: "#8A1F36" }));

/** A second helping for the couch and the bed, so the same gags don't come round too soon. */
const MANDO_COUCH_MORE_GAGS: Readonly<Record<string, MandoGag>> = {
  // --- Gaming ---
  // He wins, holds up a paw for a high five, gets none, and gives it to himself.
  ownHighFive: {
    during: "gamingMarathon",
    seconds: 5.7,
    clip: "ownHighFive",
    faces: [
      { at: 0.4, face: "excited" },
      { at: 2.6, face: "bored" },
      { at: 3.97, face: "smug" },
      { at: 5.3, face: "bored" },
    ],
    things: {
      controller: {
        parts: PROPS.controller.parts,
        keys: [
          { at: 0, ...CONTROLLER_PLAYS },
          { at: 0.4, ...CONTROLLER_PLAYS },
          // Into his lap as his arms go up.
          { at: 0.62, on: "set", to: [0, 0.85, 0.27], by: "down" },
          { at: 0.82, on: "set", to: [0, 0.81, 0.27], by: "down" },
          { at: 5.2, on: "set", to: [0, 0.81, 0.27] },
          { at: 5.32, ...CONTROLLER_PLAYS },
        ],
      },
      clap: {
        parts: CLAP,
        keys: [
          { at: 3.97, on: "set", to: [-0.3, 1.47, 0.22], turn: [0, -50, 0], size: [0.3, 0.3, 0.3] },
          { at: 4.09, on: "set", to: [-0.3, 1.47, 0.22], turn: [0, -50, 0], size: [1.2, 1.2, 1.2] },
          { at: 4.35, on: "set", to: [-0.3, 1.47, 0.22], turn: [0, -50, 0], size: [0, 0, 0], by: "down" },
        ],
      },
    },
  },
  // He loses, puts the controller down with great dignity, and picks it straight up again.
  quitsTheGame: {
    during: "gamingMarathon",
    seconds: 7,
    clip: "quitsTheGame",
    faces: [
      { at: 0.35, face: "guilty" },
      { at: 1.5, face: "bored" },
      { at: 2.9, face: "asleep" },
      { at: 4.45, face: "guilty" },
      { at: 5.25, face: "asleep" },
      { at: 5.85, face: "excited" },
      { at: 6.6, face: "bored" },
    ],
    things: {
      controller: {
        parts: PROPS.controller.parts,
        keys: [
          { at: 0, ...CONTROLLER_PLAYS },
          { at: 1.5, ...CONTROLLER_PLAYS },
          { at: 2.2, on: "right", to: [0.12, -0.02, 0.01] },
          { at: 2.32, on: "set", to: [-0.38, 0.607, -0.04] },
          { at: 5.97, on: "set", to: [-0.38, 0.607, -0.04] },
          { at: 6.05, ...CONTROLLER_PLAYS },
        ],
      },
    },
  },
  // --- Watching TV ---
  // He argues with the TV, points at it, shows us, and sits back, sure he's right.
  arguesWithTv: {
    during: "watchTv",
    seconds: 6,
    clip: "arguesWithTv",
    faces: [
      { at: 0.3, face: "excited" },
      { at: 1.1, face: "bored" },
      { at: 2.5, face: "excited" },
      { at: 3.7, face: "smug" },
      { at: 5.5, face: "bored" },
    ],
  },
  // He nods off till he hangs over his knees, jerks up, and was watching all along.
  nodsOffAtTv: {
    during: "watchTv",
    seconds: 6.4,
    clip: "nodsOffAtTv",
    faces: [
      { at: 0.6, face: "asleep" },
      { at: 0.95, face: "bored" },
      { at: 1.7, face: "asleep" },
      { at: 3.7, face: "excited" },
      { at: 4.15, face: "guilty" },
      { at: 4.65, face: "smug" },
      { at: 6, face: "bored" },
    ],
  },
  // --- Scrolling on his phone ---
  // With every swipe he sinks a bit lower, until he's on the rug with his knees up. Only where there's a couch to slide off.
  sinksScrolling: {
    during: "scrollPhone",
    spots: ["couch"],
    seconds: 6.8,
    clip: "sinksScrolling",
    faces: [
      { at: 3.02, face: "excited" },
      { at: 3.5, face: "bored" },
      { at: 4.6, face: "guilty" },
      { at: 5.9, face: "bored" },
    ],
  },
  // A heart by accident. He claps the phone to his belly: nobody saw that. He peeks, and there's another.
  heartByAccident: {
    during: "scrollPhone",
    seconds: 6.5,
    clip: "heartByAccident",
    faces: [
      { at: 0.95, face: "excited" },
      { at: 2.1, face: "guilty" },
      { at: 2.4, face: "bored" },
      { at: 3.7, face: "guilty" },
      { at: 4.45, face: "excited" },
      { at: 4.85, face: "guilty" },
      { at: 5.95, face: "bored" },
    ],
    things: {
      phone: {
        parts: PHONE_SCROLLING,
        keys: [
          { at: 0, ...PHONE_SCROLLS },
          { at: 2, ...PHONE_SCROLLS },
          { at: 2.18, on: "right", to: [0.05, 0.02, -0.045], turn: [-6, 0, 20] },
          { at: 3.7, on: "right", to: [0.05, 0.02, -0.045], turn: [-6, 0, 20] },
          { at: 4.1, on: "right", to: [0.05, 0.03, -0.01], turn: [38, 0, 20] },
          { at: 4.42, on: "right", to: [0.05, 0.03, -0.01], turn: [38, 0, 20] },
          { at: 4.56, on: "right", to: [0.05, 0.02, -0.045], turn: [-6, 0, 20] },
          { at: 5.9, on: "right", to: [0.05, 0.02, -0.045], turn: [-6, 0, 20] },
          { at: 6.4, ...PHONE_SCROLLS },
        ],
      },
      heart: {
        parts: HEART,
        keys: [
          { at: 0.84, on: "right", to: [0.02, 0.15, 0.04], turn: [0, -50, 0], size: [0.1, 0.1, 0.1] },
          { at: 1.05, on: "right", to: [0.04, 0.34, 0.08], turn: [0, -50, 0], size: [1.25, 1.25, 1.25] },
          { at: 1.2, on: "right", to: [0.04, 0.36, 0.08], turn: [0, -50, 0], size: [1, 1, 1] },
          { at: 1.95, on: "right", to: [0.04, 0.46, 0.08], turn: [0, -50, 12], size: [1, 1, 1] },
          { at: 2.12, on: "right", to: [0.04, 0.5, 0.06], turn: [0, -50, 12], size: [0, 0, 0] },
        ],
      },
      secondHeart: {
        parts: HEART,
        keys: [
          { at: 4.12, on: "right", to: [0.05, 0.12, 0.04], turn: [0, -50, 0], size: [0.1, 0.1, 0.1] },
          { at: 4.35, on: "right", to: [0.06, 0.36, 0.14], turn: [0, -50, -8], size: [1.1, 1.1, 1.1] },
          { at: 4.5, on: "right", to: [0.06, 0.42, 0.14], turn: [0, -50, -8], size: [1, 1, 1] },
          { at: 4.75, on: "right", to: [0.06, 0.6, 0.1], turn: [0, -50, 8], size: [0, 0, 0] },
        ],
      },
    },
  },
  // --- Naps ---
  // He scratches his belly in his sleep, and his foot kicks like a dog's for as long as he does.
  scratchAndKick: { during: "nap", seconds: 5.6, clip: "scratchAndKick" },
  // He sits up, wide awake, remembers he has nothing to do, and lies down again.
  wideAwake: {
    during: "nap",
    seconds: 5.6,
    clip: "wideAwake",
    faces: [
      { at: 0.4, face: "excited" },
      { at: 2.35, face: "bored" },
      { at: 4, face: "asleep" },
    ],
  },
};
// --- His second helping of gags in the kitchen, and while he talks or searches ---
// The clips are in blender/gag_clips_more_kitchen.py. Every `at` below is a
// moment of the gag's own clip, so change the two together. ("set" is the
// floor under him, "right" and "left" his claws, "head" his neck.)

/** The fire that flares up in his pan: round tongues, orange outside and yellow inside, from the middle of the pan up. */
const FLARE: readonly Part[] = (
  [
    [0, 0.07, 0, 0.115, "#FF8A3D"],
    [0.02, 0.17, 0, 0.085, "#FF8A3D"],
    [-0.01, 0.26, 0, 0.055, "#FF8A3D"],
    [0.005, 0.33, 0, 0.028, "#FF8A3D"],
    [-0.09, 0.15, 0.01, 0.045, "#FF8A3D"],
    [-0.1, 0.21, 0.01, 0.024, "#FF8A3D"],
    [0.095, 0.13, 0.01, 0.042, "#FF8A3D"],
    [0.11, 0.19, 0.01, 0.022, "#FF8A3D"],
    [0.01, 0.06, 0.055, 0.08, "#FFD45C"],
    [0.015, 0.14, 0.045, 0.055, "#FFD45C"],
    [0.005, 0.2, 0.035, 0.03, "#FFD45C"],
  ] as const
).map(([x, y, z, radius, color]): Part => ({ shape: "sphere", radius, stretch: [1, 1.25, 1], at: [x, y, z], color, glow: color }));
/** It burns from one second of the gag to another: up with a whoosh, then flickering, then out. */
const FLARES = { from: 0.5, to: 5.9, flicker: 0.13 };
const IN_THE_PAN: Vec3 = [-0.2, 0.83, 0.42];
const FLARE_KEYS: readonly CloudKey[] = [
  { at: FLARES.from, on: "set", to: IN_THE_PAN, size: [0.2, 0, 0.2] },
  { at: FLARES.from + 0.14, on: "set", to: IN_THE_PAN, size: [1.35, 1.9, 1.35], by: "evenly" },
  { at: FLARES.from + 0.5, on: "set", to: IN_THE_PAN, size: [1.15, 1.3, 1.15] },
  ...Array.from({ length: Math.round((FLARES.to - FLARES.from - 0.5) / FLARES.flicker) }, (_, index): CloudKey => {
    const high = index % 2 ? 0.14 : -0.1;
    return { at: FLARES.from + 0.5 + (index + 1) * FLARES.flicker, on: "set", to: IN_THE_PAN, turn: [0, (index * 47) % 60, index % 4 < 2 ? 5 : -5], size: [1 - high / 2, 0.85 + high, 1 - high / 2] };
  }),
  { at: FLARES.to + 0.3, on: "set", to: IN_THE_PAN, size: [0.5, 0.35, 0.5] },
  { at: FLARES.to + 0.5, on: "set", to: IN_THE_PAN, size: [0, 0, 0] },
];
/** The spatula left standing in the pan. */
const SPATULA_IN_PAN = { on: "set", to: vec3(-0.27, 0.93, 0.4), turn: vec3(-12, 0, 24) } as const;

/** His fur on end: balls of it all over his head but for his face, measured from the middle of his head. */
const FLUFFED: readonly Part[] = Array.from({ length: 46 }, (_, index) => {
  // Evenly round a ball: each a bit further down, and a good way round from the last.
  const up = 1 - ((index + 0.5) / 46) * 2;
  const round = index * 2.4;
  const out = Math.sqrt(1 - up * up);
  return [out * Math.cos(round), up, out * Math.sin(round)] as const;
})
  .filter(([, up, front]) => front < 0.42 || up > 0.72)
  .map(([x, y, z], index): Part => ({ shape: "sphere", radius: index % 3 ? 0.085 : 0.1, at: [x * 0.27, y * 0.27, z * 0.27], color: index % 4 ? MANDO_COLORS.fur : MANDO_COLORS.tuft }));
const ROUND_HIS_HEAD: Vec3 = [0, 0.24, -0.01];
const fluffed = (at: number, size: Vec3, by?: CloudKey["by"]): CloudKey => ({ at, on: "head", to: ROUND_HIS_HEAD, size, ...(by ? { by } : {}) });
/** One cloud of steam. */
const STEAM_PUFF: readonly Part[] = ([[0, 0, 0, 0.12], [0.11, 0.05, 0.02, 0.09], [-0.11, 0.04, 0.03, 0.095], [0.03, 0.12, 0, 0.09], [-0.05, 0.1, 0.06, 0.08]] as const).map(
  ([x, y, z, radius]): Part => ({ shape: "sphere", radius, at: [x, y, z], color: "#FFFFFF", glow: "#8A8480" }),
);

/** On the phone: at his ear, and held out with its screen to his other claws; the menu in his left claws, and on his knees (from the floor: every seat he rings from but the toilet's is about as high). */
const CALL_AT_EAR = { on: "right", to: vec3(0.014, 0.052, -0.017), turn: vec3(-13, -81, 23) } as const;
const CALL_HELD_OUT = { on: "right", to: vec3(0.02, 0.06, 0.02), turn: vec3(0, -70, 12) } as const;
const MENU_HELD = { on: "left", to: vec3(-0.07, 0.08, 0.03), turn: vec3(-74, -25, -56) } as const;
const MENU_ON_KNEES = { on: "set", to: vec3(0.07, 0.83, 0.3), turn: vec3(-80, 0, 0) } as const;

/** The lid of his takeaway, from its hinge on the far side, and the light that's in there: rays in a fan, long and short in turn, from the middle of the box up. */
const BOX_LID: readonly Part[] = [{ shape: "box", size: [0.17, 0.016, 0.17], round: 0.007, at: [0, 0, -0.085], color: "#FFFFFF" }];
const LID_HINGE: Vec3 = [0, 0.13, 0.16];
const LIGHT = "#FFD45C";
const GOLDEN_LIGHT: readonly Part[] = [
  { shape: "sphere", radius: 0.085, stretch: [1, 0.45, 1], at: [0, 0.02, 0], color: "#FFF1B8", glow: "#FFF1B8" },
  ...Array.from({ length: 9 }, (_, index): Part => {
    const lean = (index - 4) * 19;
    const long = index % 2 ? 0.15 : 0.26;
    const out = 0.12 + long / 2;
    return { shape: "capsule", radius: 0.014, length: long, at: [Math.sin(degrees(lean)) * out, Math.cos(degrees(lean)) * out, 0], turn: [0, 0, -lean], color: LIGHT, glow: LIGHT };
  }),
];
const lightAt = (at: number, size: number, turn: number, by?: CloudKey["by"]): CloudKey => ({ at, on: "left", to: [0, 0.13, 0.075], turn: [0, -45, turn], size: [size, size, size], ...(by ? { by } : {}) });
const TEAR: readonly Part[] = [
  { shape: "sphere", radius: 0.026, at: [0, 0, 0], color: "#7CC4F0", glow: "#2E5A78" },
  { shape: "sphere", radius: 0.014, at: [0, 0.027, 0], color: "#7CC4F0", glow: "#2E5A78" },
];

/** The cup over his snout, from his neck: its open end against his face. */
const cupOnSnout = (at: number, forward = 0, long = 1, by?: CloudKey["by"]): CloudKey => ({ at, on: "head", to: [0, 0.105, 0.395 + forward], turn: [-90, 0, 0], size: [1, long, 1], ...(by ? { by } : {}) });
const CHOPSTICKS_ASIDE = { on: "right", to: vec3(0, 0, 0), turn: vec3(0, -30, 62) } as const;
/** Pop: short lines out from the middle, as a comic draws it. */
const POP: readonly Part[] = [0, 60, 120, 180, 240, 300].map((turn): Part => ({ shape: "capsule", radius: 0.012, length: 0.07, at: [-Math.sin(degrees(turn)) * 0.15, Math.cos(degrees(turn)) * 0.15, 0], turn: [0, 0, turn], color: "#FFFFFF", glow: "#FFFFFF" }));

/** A good lot of noodles: hanging from his chopsticks, and lying over his head like a fringe, from the middle of his head. */
const NOODLES_HANGING: readonly Part[] = [-0.03, -0.01, 0.012, 0.034].map(
  (x, index): Part => ({ shape: "pipe", radius: 0.013, path: Array.from({ length: 6 }, (_, bend): Vec3 => [x + (bend % 2 ? 0.014 : -0.014), -bend * (0.032 + (index % 2) * 0.008), (index - 1.5) * 0.012]), at: [0, 0, 0], color: NOODLES.noodle, glow: "#5A4410" }),
);
const NOODLE_FRINGE: readonly Part[] = [-74, -50, -28, -8, 12, 32, 54, 78].map((side, index): Part => {
  const longest = index % 2 ? 74 : 62;
  return {
    shape: "pipe",
    radius: 0.019,
    // From behind the top of his head down over it, in waves.
    path: Array.from({ length: 8 }, (_, bend): Vec3 => {
      const down = degrees(-14 + ((longest + 14) * bend) / 7);
      const round = degrees(side + (bend % 2 ? 7 : -7));
      return [0.268 * Math.sin(down) * Math.sin(round), 0.268 * Math.cos(down), 0.268 * Math.sin(down) * Math.cos(round)];
    }),
    at: [0, 0, 0],
    color: NOODLES.noodle,
    glow: "#5A4410",
  };
});
const CHOPSTICKS_IN_CUP: Vec3 = [0, 0, -115];
const CHOPSTICKS_UP: Vec3 = [0, 0, -80];
const CHOPSTICK_TIPS: Vec3 = [0.167, 0.03, 0];
/** The wind he makes: three lines from his mouth. */
const WIND: readonly Part[] = [0.05, 0, -0.05].map((y, index): Part => ({ shape: "capsule", radius: 0.011, length: index === 1 ? 0.16 : 0.1, at: [0, y, index === 1 ? 0.02 : 0], turn: [90, 0, 0], color: "#FFFFFF", glow: "#B8C4CC" }));

const MANDO_KITCHEN_MORE_GAGS: Readonly<Record<string, MandoGag>> = {
  // --- Eating from the fridge (at the table) ---
  // The fork stands on the end of his nose. Arms out! It stays up, it stays up… it doesn't. He just catches it, and shows us: ta-da.
  forkOnHisNose: {
    during: "eatFromFridge",
    spots: ["kitchenStool"],
    seconds: 7.6,
    clip: "forkOnNose",
    faces: [
      { at: 0, face: "bored" },
      { at: 0.7, face: "smug" },
      { at: 4, face: "excited" },
      { at: 5.1, face: "smug" },
      { at: 6.9, face: "bored" },
    ],
    things: {
      fork: {
        // With a bite on it, and bigger while it's up there, so it shows from here.
        parts: [...PROPS.fork.parts, { shape: "sphere", radius: 0.035, stretch: [1.1, 0.9, 1], at: [0, 0.165, 0], color: "#E9A93A" }],
        keys: [
          { at: 0, on: "right", to: [0, 0, 0], turn: FORK_AT_PLATE },
          { at: 0.25, on: "right", to: [0, 0, 0], turn: FORK_AT_PLATE },
          { at: 0.85, on: "right", to: [0, 0, 0], turn: [0, -20, 0] },
          { at: 0.95, on: "head", to: [0.023, 0.233, 0.372], turn: [51, -4, -14], by: "evenly" },
          { at: 1.4, on: "head", to: [0.033, 0.255, 0.404], turn: [53, -4, -14], size: [1.5, 1.5, 1.5] },
          { at: 1.75, on: "head", to: [0.025, 0.257, 0.404], turn: [52, -3, -11], size: [1.5, 1.5, 1.5] },
          { at: 2.05, on: "head", to: [0.062, 0.267, 0.377], turn: [40, 3, -27], size: [1.5, 1.5, 1.5] },
          { at: 2.45, on: "head", to: [-0.005, 0.251, 0.411], turn: [56, -9, 2], size: [1.5, 1.5, 1.5] },
          { at: 2.85, on: "head", to: [0.067, 0.266, 0.374], turn: [39, 4, -30], size: [1.5, 1.5, 1.5] },
          { at: 3.25, on: "head", to: [0.001, 0.253, 0.41], turn: [55, -8, 0], size: [1.5, 1.5, 1.5] },
          { at: 3.6, on: "head", to: [0.041, 0.259, 0.398], turn: [49, -4, -18], size: [1.5, 1.5, 1.5] },
          { at: 3.85, on: "head", to: [0.025, 0.258, 0.404], turn: [52, -1, -11], size: [1.5, 1.5, 1.5] },
          { at: 4, on: "head", to: [0.005, 0.254, 0.41], turn: [54, 0, -2], size: [1.5, 1.5, 1.5] },
          { at: 4.1, on: "head", to: [-0.035, 0.251, 0.406], turn: [55, 2, 15], size: [1.5, 1.5, 1.5] },
          { at: 4.25, on: "set", to: [-0.36, 1.28, 0.28], turn: [0, -20, 80], size: [1.4, 1.4, 1.4], by: "down" },
          { at: 4.42, on: "right", to: [0, 0, 0], turn: [0, -20, 110], size: [1.3, 1.3, 1.3], by: "evenly" },
          { at: 4.7, on: "right", to: [0, 0, 0], turn: [0, -20, 70] },
          { at: 5.2, on: "right", to: [0, 0, 0], turn: [0, -40, 0] },
          { at: 6.4, on: "right", to: [0, 0, 0], turn: [0, -40, 0] },
          { at: 7.2, on: "right", to: [0, 0, 0], turn: FORK_AT_PLATE },
        ],
      },
      glint: {
        parts: GLINT,
        keys: [
          { at: 5.3, on: "right", to: [0.02, 0.2, 0.03], turn: [0, -40, 0], size: [0, 0, 0], by: "jump" },
          { at: 5.5, on: "right", to: [0.02, 0.2, 0.03], turn: [0, -40, 50], size: [1, 1, 1] },
          { at: 5.85, on: "right", to: [0.02, 0.2, 0.03], turn: [0, -40, 110], size: [0.8, 0.8, 0.8] },
          { at: 6.1, on: "right", to: [0.02, 0.2, 0.03], turn: [0, -40, 140], size: [0, 0, 0] },
        ],
      },
    },
  },
  // Is this still all right? He sniffs the plate, and it's at the end of his arm at once. He sniffs again, and shivers. He looks at us, shrugs, and eats it.
  sniffsHisFood: {
    during: "eatFromFridge",
    spots: ["kitchenStool"],
    seconds: 7.8,
    clip: "sniffPlate",
    faces: [
      { at: 0, face: "bored" },
      { at: 1.7, face: "guilty" },
      { at: 3.3, face: "bored" },
      { at: 4.05, face: "guilty" },
      { at: 4.9, face: "bored" },
      { at: 6.5, face: "smug" },
      { at: 7.5, face: "bored" },
    ],
  },

  // --- Cooking ---
  // The pan flares up! He's in the air, arms over his head. He looks at the fire, at us, and… it's rather nice and warm.
  warmsHisClaws: {
    during: "cookMeal",
    seconds: 8.4,
    clip: "warmClaws",
    faces: [
      { at: 0, face: "bored" },
      { at: 0.58, face: "excited" },
      { at: 1.75, face: "smug" },
      { at: 3.2, face: "asleep" },
      { at: 6.25, face: "bored" },
    ],
    holds: [],
    things: {
      spatula: {
        parts: PROPS.spatula.parts,
        keys: [
          { at: 0, ...STIRRING },
          { at: 0.5, ...STIRRING },
          { at: 0.7, ...SPATULA_IN_PAN },
          { at: 7.6, ...SPATULA_IN_PAN },
          { at: 7.75, ...STIRRING },
        ],
      },
      flare: { parts: FLARE, keys: FLARE_KEYS },
    },
  },
  // He leans in to smell it. Whoomph: steam. All his fur is on end. He pats it down, it's up again. A good shake does it.
  steamsHisFur: {
    during: "cookMeal",
    seconds: 8.4,
    clip: "steamFluff",
    faces: [
      { at: 0, face: "bored" },
      { at: 0.9, face: "asleep" },
      { at: 2, face: "excited" },
      { at: 3, face: "bored" },
      { at: 5.4, face: "asleep" },
      { at: 6.3, face: "smug" },
      { at: 7.6, face: "bored" },
    ],
    things: {
      fluff: {
        parts: FLUFFED,
        keys: [
          fluffed(2.1, [0.7, 0.7, 0.7], "jump"),
          fluffed(2.3, [1.25, 1.25, 1.2], "up"),
          fluffed(2.5, [1.05, 1.05, 1.05]),
          // Flat under his claws, and up again.
          ...[4, 4.6].flatMap((at) => [fluffed(at, [1.05, 1.05, 1.05]), fluffed(at + 0.15, [1.12, 0.8, 1.08], "evenly"), fluffed(at + 0.2, [1.12, 0.8, 1.08]), fluffed(at + 0.35, [1.04, 1.2, 1.06], "up"), fluffed(at + 0.5, [1.05, 1.05, 1.05])]),
          fluffed(5.5, [1.05, 1.05, 1.05]),
          fluffed(6.15, [0.7, 0.7, 0.7]),
        ],
      },
      // Three clouds, one after the other, up past his face.
      ...Object.fromEntries(
        ([[1.9, -0.12, 1], [1.98, -0.26, 0.8], [2.08, -0.02, 0.85]] as const).map(([at, x, size], index) => [
          `steam${index}`,
          {
            parts: STEAM_PUFF,
            keys: [
              { at, on: "set", to: IN_THE_PAN, size: [0.3, 0.3, 0.3] },
              { at: at + 0.2, on: "set", to: [x, 1.2, 0.4], turn: [0, 40, 0], size: [size * 1.3, size * 1.3, size * 1.3], by: "up" },
              { at: at + 0.55, on: "set", to: [x * 1.1, 1.5, 0.34], turn: [0, 90, 0], size: [size * 1.4, size * 1.4, size * 1.4], by: "evenly" },
              { at: at + 1.3, on: "set", to: [x * 1.3, 2, 0.2], turn: [0, 160, 0], size: [0, 0, 0], by: "evenly" },
            ] satisfies CloudKey[],
          },
        ]),
      ),
    },
  },

  // --- Ordering takeout ---
  // How many? This many: he holds up his claws. To the phone. They still don't get it? He holds the phone out, so they can see, and shows it his claws, closer and closer. There.
  showsHowMany: {
    during: "orderTakeout",
    within: "phoneCall",
    // Where his knees are that high, for the menu.
    spots: ["couch", "kitchenStool", "bedEdge"],
    seconds: 8.6,
    clip: "thisMany",
    faces: [
      { at: 0, face: "bored" },
      { at: 1.05, face: "smug" },
      { at: 2.25, face: "guilty" },
      { at: 3.2, face: "bored" },
      { at: 4.05, face: "excited" },
      { at: 5.9, face: "smug" },
      { at: 7.4, face: "bored" },
    ],
    holds: [],
    things: {
      phone: {
        parts: PROPS.phone.parts,
        keys: [
          { at: 0, ...CALL_AT_EAR },
          { at: 2.85, ...CALL_AT_EAR },
          { at: 3.3, ...CALL_HELD_OUT },
          { at: 5.5, ...CALL_HELD_OUT },
          { at: 5.9, ...CALL_AT_EAR },
        ],
      },
      menu: {
        parts: PROPS.menu.parts,
        keys: [
          { at: 0, ...MENU_HELD },
          { at: 0.3, ...MENU_HELD },
          { at: 0.7, ...MENU_ON_KNEES },
          { at: 7.5, ...MENU_ON_KNEES },
          { at: 8.1, ...MENU_HELD },
        ],
      },
    },
  },
  // He lifts the lid. A golden light! He leans back from it. A tear runs down his cheek. He wipes it off, and takes the first bite.
  goldenTakeout: {
    during: "orderTakeout",
    within: "eat",
    seconds: 8.6,
    clip: "goldenBox",
    faces: [
      { at: 0, face: "bored" },
      { at: 1.15, face: "excited" },
      { at: 4.2, face: "guilty" },
      { at: 5.6, face: "excited" },
      { at: 6.85, face: "asleep" },
      { at: 7.9, face: "smug" },
      { at: 8.4, face: "bored" },
    ],
    things: {
      lid: {
        parts: BOX_LID,
        keys: [
          { at: 0, on: "left", to: LID_HINGE },
          { at: 0.85, on: "left", to: LID_HINGE },
          { at: 1.25, on: "left", to: LID_HINGE, turn: [115, 0, 0] },
          { at: 7.6, on: "left", to: LID_HINGE, turn: [115, 0, 0] },
          { at: 8.1, on: "left", to: LID_HINGE },
        ],
      },
      light: {
        parts: GOLDEN_LIGHT,
        keys: [
          lightAt(0.9, 0.2, 0),
          lightAt(1.3, 1.25, 8, "up"),
          ...Array.from({ length: 10 }, (_, index) => lightAt(1.7 + index * 0.45, index % 2 ? 1.2 : 0.95, index % 2 ? 8 : -8)),
          lightAt(6.3, 0.9, 0),
          lightAt(7.6, 0.6, 0),
          lightAt(8, 0, 0),
        ],
      },
      tear: {
        parts: TEAR,
        keys: [
          { at: 2.9, on: "head", to: [-0.1, 0.2, 0.245], size: [0, 0, 0] },
          { at: 3.15, on: "head", to: [-0.1, 0.19, 0.25], size: [1.2, 1.2, 1.2] },
          { at: 3.4, on: "head", to: [-0.1, 0.19, 0.25], size: [1.3, 1.3, 1.3] },
          { at: 4.1, on: "head", to: [-0.12, 0.1, 0.225], size: [1.3, 1.3, 1.3], by: "down" },
          { at: 4.35, on: "head", to: [-0.12, 0.1, 0.225], size: [0, 0, 0] },
        ],
      },
      fork: {
        parts: PROPS.fork.parts,
        keys: [
          { at: 0, on: "right", to: [0, 0, 0], turn: FORK_AT_PLATE },
          { at: 0.3, on: "right", to: [0, 0, 0], turn: FORK_AT_PLATE },
          { at: 0.7, on: "right", to: [0, 0, 0], turn: [0, 0, 70] },
          { at: 5.5, on: "right", to: [0, 0, 0], turn: [0, 0, 60] },
          { at: 6.1, on: "right", to: [0, 0, 0], turn: FORK_AT_PLATE },
        ],
      },
    },
  },

  // --- Instant noodles (at the table) ---
  // To the last drop: he pats the bottom of the cup. His claws come down. The cup doesn't. He looks at us over it. He pulls, he pulls… pop!
  cupOnHisSnout: {
    during: "eatInstantNoodles",
    within: "eat",
    seconds: 8.4,
    clip: "cupStuck",
    faces: [
      { at: 0, face: "bored" },
      { at: 1, face: "asleep" },
      { at: 2.7, face: "bored" },
      { at: 3.15, face: "guilty" },
      { at: 4, face: "asleep" },
      { at: 5.8, face: "excited" },
      { at: 6.6, face: "smug" },
      { at: 7.6, face: "bored" },
    ],
    things: {
      noodleCup: {
        parts: PROPS.noodleCup.parts,
        keys: [
          { at: 0, on: "left", to: [0, 0, 0] },
          { at: 0.4, on: "left", to: [0, 0, 0] },
          cupOnSnout(0.85),
          cupOnSnout(3.95),
          // It gives a little with each pull, and goes back.
          ...[4.15, 4.6, 5.1].flatMap((at) => [cupOnSnout(at, 0.02, 1.14), cupOnSnout(at + 0.2)]),
          cupOnSnout(5.5),
          cupOnSnout(5.78, 0.03, 1.25),
          { at: 5.9, on: "left", to: [-0.12, 0, 0.02], turn: [-70, 0, 0], by: "evenly" },
          { at: 6.2, on: "left", to: [-0.1, 0, 0.02], turn: [-30, 0, 0] },
          { at: 6.7, on: "left", to: [0, 0, 0] },
        ],
      },
      chopsticks: {
        parts: PROPS.chopsticks.parts,
        keys: [
          { at: 0, on: "right", to: [0, 0, 0], turn: FORK_AT_PLATE },
          { at: 0.3, on: "right", to: [0, 0, 0], turn: FORK_AT_PLATE },
          { at: 0.75, ...CHOPSTICKS_ASIDE },
          { at: 7.1, ...CHOPSTICKS_ASIDE },
          { at: 7.8, on: "right", to: [0, 0, 0], turn: FORK_AT_PLATE },
        ],
      },
      pop: {
        parts: POP,
        keys: [
          { at: 5.8, on: "head", to: [0, 0.165, 0.32], size: [0.5, 0.5, 0.5], by: "jump" },
          { at: 6.0, on: "head", to: [0, 0.165, 0.34], size: [1.5, 1.5, 1.5], by: "up" },
          { at: 6.15, on: "head", to: [0, 0.165, 0.34], size: [0, 0, 0] },
        ],
      },
    },
  },
  // Too hot: a deep breath, and he blows. They're gone. Not on the chopsticks, not in the cup… He looks at us with a fringe of noodles, and eats it.
  blowsTooHard: {
    during: "eatInstantNoodles",
    within: "eat",
    seconds: 9,
    clip: "blowHard",
    faces: [
      { at: 0, face: "bored" },
      { at: 1.4, face: "asleep" },
      { at: 2.3, face: "excited" },
      { at: 3.2, face: "bored" },
      { at: 5.05, face: "guilty" },
      { at: 5.6, face: "bored" },
      { at: 6.7, face: "smug" },
      { at: 8.4, face: "bored" },
    ],
    things: {
      chopsticks: {
        parts: PROPS.chopsticks.parts,
        keys: [
          { at: 0, on: "right", to: [0, 0, 0], turn: FORK_AT_PLATE },
          { at: 0.35, on: "right", to: [0, 0, 0], turn: CHOPSTICKS_IN_CUP },
          { at: 0.55, on: "right", to: [0, 0, 0], turn: CHOPSTICKS_IN_CUP },
          { at: 0.85, on: "right", to: [0, 0, 0], turn: CHOPSTICKS_UP },
          { at: 3.4, on: "right", to: [0, 0, 0], turn: CHOPSTICKS_UP },
          { at: 4, on: "right", to: [0, 0, 0], turn: [0, 0, 10] },
          { at: 5.9, on: "right", to: [0, 0, 0], turn: [0, 0, 10] },
          { at: 6.25, on: "right", to: [0, 0, 0], turn: CHOPSTICKS_UP },
          { at: 7.4, on: "right", to: [0, 0, 0], turn: CHOPSTICKS_UP },
          { at: 8.4, on: "right", to: [0, 0, 0], turn: FORK_AT_PLATE },
        ],
      },
      hanging: {
        parts: NOODLES_HANGING,
        keys: [
          { at: 0.6, on: "right", to: CHOPSTICK_TIPS, size: [1.3, 0.5, 1.3] },
          { at: 0.95, on: "right", to: CHOPSTICK_TIPS, size: [1.3, 1.2, 1.3] },
          { at: 1.85, on: "right", to: CHOPSTICK_TIPS, size: [1.3, 1.2, 1.3] },
          { at: 2.02, on: "right", to: CHOPSTICK_TIPS, turn: [-70, 0, 0], size: [1.3, 1.2, 1.3], by: "evenly" },
          // Off they go, up in the air and over.
          { at: 2.1, on: "set", to: [0.02, 1.5, 0.75], turn: [-160, 0, 0], size: [1.4, 1, 1.4], by: "evenly" },
          { at: 2.35, on: "set", to: [0, 1.98, 0.5], turn: [-330, 60, 0], size: [1.6, 0.8, 1.6], by: "up" },
          { at: 2.62, on: "head", to: [0, 0.5, 0.04], turn: [-560, 120, 0], size: [1.8, 0.7, 1.8], by: "down" },
          { at: 2.64, on: "head", to: [0, 0.5, 0.04], size: [0, 0, 0], by: "jump" },
        ],
      },
      fringe: {
        parts: NOODLE_FRINGE,
        keys: [
          { at: 2.62, on: "head", to: [0, 0.24, 0.005], size: [1.05, 1.15, 1.05], by: "jump" },
          { at: 2.76, on: "head", to: [0, 0.23, 0.005], size: [1.06, 0.96, 1.08], by: "down" },
          { at: 2.95, on: "head", to: [0, 0.24, 0.005] },
          { at: 6.42, on: "head", to: [0, 0.24, 0.005] },
          { at: 6.7, on: "head", to: [0, 0.16, 0.2], size: [0.5, 0.5, 0.5] },
          { at: 6.95, on: "head", to: [0, 0.11, 0.24], size: [0, 0, 0] },
        ],
      },
      wind: {
        parts: WIND,
        keys: [
          { at: 1.98, on: "head", to: [0, 0.11, 0.3], size: [0.5, 0.5, 0.3], by: "jump" },
          { at: 2.2, on: "head", to: [0, 0.13, 0.5], size: [1.2, 1.2, 1.5], by: "up" },
          { at: 2.4, on: "head", to: [0, 0.15, 0.62], size: [0, 0, 0] },
        ],
      },
    },
  },
};

// --- His second helping for the bed, posting and his followers ---
// The clips are in blender/gag_clips_more_bed.py. Every `at` below is a moment
// of the gag's own clip, so change the two together.

/** His phone as a thing of a gag's own: with the video still to be sent on it, or with the chart as while he just looks. */
const POST_TO_KISS: readonly Part[] = [...PROPS.phonePost.parts, ...PROPS.phonePost.children[1].parts.map((part) => ({ ...part, at: vec3(part.at[0], part.at[1], part.at[2] + PROPS.phonePost.children[1].pivot[2]) }))];
const CHART_TO_READ: readonly Part[] = [...PROPS.phoneChart.parts.map((part) => ("glow" in part ? { ...part, glow: PHONE_GLOW.stats } : part)), ...PROPS.phoneChart.children[0].parts];
/** A heart for luck, its front to the audience. */
const LUCKY_HEART: readonly Part[] = [1, -1].map((side): Part => ({ shape: "capsule", radius: 0.052, length: 0.08, at: [side * 0.034, 0.01, 0], turn: [0, 0, side * -42], color: "#F2719F", glow: "#7A2E4C" }));
/** All the air he held, in three clouds. */
const HIS_BREATH: readonly Part[] = ([[0, 0, 0, 0.1], [0.1, -0.02, 0.02, 0.075], [-0.09, -0.01, 0.03, 0.08], [0.02, 0.08, 0, 0.075]] as const).map(([x, y, z, radius]): Part => ({ shape: "sphere", radius, at: [x, y, z], color: "#FFFFFF", glow: "#8A8F9C" }));
/** He breathes on the screen. */
const ON_THE_SCREEN: readonly Part[] = ([[0, 0, 0, 0.06], [0.06, 0.01, 0, 0.045], [-0.06, 0, 0.01, 0.05], [0.01, 0.045, 0, 0.045]] as const).map(([x, y, z, radius]): Part => ({ shape: "sphere", radius, at: [x, y, z], color: "#FFFFFF", glow: "#8A8F9C" }));
/** A "Z" like the ones he snores, but as tall as his head. */
const GIANT_Z: readonly Part[] = [
  ...[1, -1].map((end): Part => ({ shape: "capsule", radius: 0.042, length: 0.24, at: [0, end * 0.17, 0], turn: [0, 0, 90], color: "#3E8E9B", glow: "#1F474E" })),
  { shape: "capsule", radius: 0.042, length: 0.36, at: [0, 0, 0], turn: [0, 0, -35], color: "#3E8E9B", glow: "#1F474E" },
];
/** His dream: a soft white cloud, the two puffs that lead up to it, and the little red car he's driving in it. */
const DREAM: readonly Part[] = ([[0, 0, 0.3], [0.26, -0.03, 0.22], [-0.26, -0.02, 0.23], [0.13, 0.15, 0.22], [-0.13, 0.14, 0.23], [0.12, -0.15, 0.2], [-0.13, -0.15, 0.2]] as const).map(([x, y, radius]): Part => ({ shape: "sphere", radius, stretch: [1, 1, 0.4], at: [x, y, 0], color: "#FFFFFF", glow: "#9AA3B8" }));
const DREAM_DOTS: readonly Part[] = [
  { shape: "sphere", radius: 0.07, at: [-0.04, 0.08, 0], color: "#FFFFFF", glow: "#9AA3B8" },
  { shape: "sphere", radius: 0.045, at: [0.06, -0.06, 0], color: "#FFFFFF", glow: "#9AA3B8" },
];
const DREAM_CAR: readonly Part[] = [
  { shape: "box", size: [0.36, 0.1, 0.1], round: 0.045, at: [0, 0.02, 0], color: "#E8503A", glow: "#6A2018" },
  { shape: "box", size: [0.2, 0.11, 0.09], round: 0.04, at: [-0.02, 0.1, 0], color: "#E8503A", glow: "#6A2018" },
  { shape: "box", size: [0.14, 0.06, 0.02], round: 0.009, at: [-0.02, 0.105, 0.042], color: "#BFE3F2", glow: "#4A6A78" },
  ...[-1, 1].map((side): Part => ({ shape: "cylinder", radius: 0.05, height: 0.04, at: [side * 0.105, -0.03, 0.045], turn: [90, 0, 0], color: "#3A3A48" })),
];
/** His blanket rolled up round him like a pancake: his head sticks out at one end, his feet at the other. */
const BLANKET_ROLL: readonly Part[] = [
  { shape: "cylinder", radius: 0.38, height: 0.62, at: [0, 0, 0.02], turn: [90, 0, 0], color: BLANKET },
  { shape: "cylinder", radius: 0.395, height: 0.12, at: [0, 0, -0.27], turn: [90, 0, 0], color: BLANKET_FOLD },
  // Round and round, as the end of a roll looks.
  ...[0.31, 0.21, 0.11].map((radius): Part => ({ shape: "torus", radius, tube: 0.018, at: [0, 0, 0.325], color: BLANKET_FOLD })),
  // The loose edge, along its length.
  { shape: "capsule", radius: 0.03, length: 0.56, at: [0.21, 0.315, 0.02], turn: [90, 0, 0], color: BLANKET_FOLD },
];

/** A second helping for the bed, posting and his followers. */
const MANDO_BED_MORE_GAGS: Readonly<Record<string, MandoGag>> = {
  // --- Sleeping: 10 seconds each, two of his breaths, so he and the blanket are in step after it ---
  // One "Z" comes out much bigger than the rest, hangs over him, and drops on his nose. It wakes him up for a second.
  giantZ: {
    during: "sleep",
    spots: ["bed"],
    seconds: 10,
    clip: "giantZ",
    faces: [{ at: 4.52, face: "excited" }, { at: 5.05, face: "guilty" }, { at: 6.95, face: "asleep" }],
    things: {
      bigZ: {
        parts: GIANT_Z,
        keys: [
          { at: 1.95, on: "set", to: [0.08, 1.12, -1.08], turn: [-26, 29, 16], size: [0.1, 0.1, 0.1] },
          { at: 2.7, on: "set", to: [0.2, 1.62, -1], turn: [-21, 31, 24], size: [0.6, 0.6, 0.6] },
          { at: 3.5, on: "set", to: [0.1, 2.05, -1], turn: [-30, 29, 9], size: [1.5, 1.5, 1.5] },
          { at: 3.85, on: "set", to: [0.14, 2.12, -1], turn: [-20, 32, 25], size: [1.6, 1.6, 1.6] },
          { at: 4.2, on: "set", to: [0.1, 2.12, -1], turn: [-32, 28, 5], size: [1.6, 1.6, 1.6] },
          { at: 4.5, on: "set", to: [0.08, 1.52, -1], turn: [-26, 29, 16], size: [1.6, 1.6, 1.6], by: "down" },
          { at: 4.58, on: "set", to: [0.08, 1.4, -1], turn: [-26, 29, 16], size: [1.9, 0.9, 1.6], by: "evenly" },
          { at: 4.95, on: "set", to: [0.6, 1.75, -0.6], turn: [-71, 44, -48], size: [1.3, 1.3, 1.3], by: "up" },
          { at: 5.45, on: "set", to: [1, 0.55, -0.2], turn: [169, 144, -37], size: [0.7, 0.7, 0.7], by: "down" },
          { at: 5.6, on: "set", to: [1.05, 0.5, -0.2], turn: [159, 149, -24], size: [0, 0, 0] },
        ],
      },
    },
  },
  // His arms steer something in a dream: we see what. Bends, the horn, a very long corner, and a bump.
  dreamDrives: {
    during: "sleep",
    spots: ["bed"],
    seconds: 10,
    clip: "dreamDrives",
    things: {
      dots: {
        parts: DREAM_DOTS,
        keys: [
          { at: 0.2, on: "set", to: [-0.36, 1.45, -1.2], turn: [-26, 29, 16], size: [0, 0, 0] },
          { at: 0.5, on: "set", to: [-0.36, 1.45, -1.2], turn: [-26, 29, 16] },
          { at: 7.1, on: "set", to: [-0.36, 1.45, -1.2], turn: [-26, 29, 16] },
          { at: 7.4, on: "set", to: [-0.36, 1.45, -1.2], turn: [-26, 29, 16], size: [0, 0, 0] },
        ],
      },
      dream: {
        parts: DREAM,
        keys: [
          { at: 0.5, on: "set", to: [-0.62, 1.98, -1.15], turn: [-26, 29, 16], size: [0, 0, 0] },
          { at: 0.95, on: "set", to: [-0.62, 1.98, -1.15], turn: [-26, 29, 16], size: [1.08, 1.08, 1.08] },
          { at: 1.1, on: "set", to: [-0.62, 1.98, -1.15], turn: [-26, 29, 16] },
          { at: 7, on: "set", to: [-0.62, 1.98, -1.15], turn: [-26, 29, 16] },
          { at: 7.35, on: "set", to: [-0.62, 1.98, -1.15], turn: [-26, 29, 16], size: [0, 0, 0] },
        ],
      },
      car: {
        parts: DREAM_CAR,
        keys: [
          { at: 0.55, on: "set", to: [-0.617, 2.026, -0.963], turn: [-26, 29, 16], size: [0, 0, 0] },
          { at: 0.95, on: "set", to: [-0.533, 2.026, -1.017], turn: [-26, 29, 16] },
          { at: 1.45, on: "set", to: [-0.46, 2.026, -1.065], turn: [-35, 28, 0] },
          { at: 1.75, on: "set", to: [-0.46, 2.026, -1.065], turn: [-35, 28, 0] },
          { at: 2.2, on: "set", to: [-0.616, 2.026, -0.963], turn: [-14, 34, 33] },
          { at: 2.5, on: "set", to: [-0.616, 2.026, -0.963], turn: [-14, 34, 33] },
          { at: 2.95, on: "set", to: [-0.451, 2.026, -1.071], turn: [-36, 28, -2] },
          { at: 3.2, on: "set", to: [-0.451, 2.026, -1.071], turn: [-36, 28, -2] },
          { at: 3.5, on: "set", to: [-0.533, 2.026, -1.017], turn: [-26, 29, 16] },
          { at: 3.8, on: "set", to: [-0.533, 2.026, -1.017], turn: [-26, 29, 16] },
          { at: 3.95, on: "set", to: [-0.547, 2.069, -1.038], turn: [-26, 29, 16] },
          { at: 4.1, on: "set", to: [-0.533, 2.026, -1.017], turn: [-26, 29, 16] },
          { at: 4.25, on: "set", to: [-0.547, 2.069, -1.038], turn: [-26, 29, 16] },
          { at: 4.4, on: "set", to: [-0.533, 2.026, -1.017], turn: [-26, 29, 16] },
          { at: 4.9, on: "set", to: [-0.533, 2.026, -1.017], turn: [-26, 29, 16] },
          { at: 5.4, on: "set", to: [-0.404, 2.026, -1.102], turn: [-41, 29, -12] },
          { at: 6.2, on: "set", to: [-0.39, 2.026, -1.111], turn: [-43, 29, -15] },
          { at: 6.5, on: "set", to: [-0.533, 2.026, -1.017], turn: [-26, 29, 16] },
          { at: 6.7, on: "set", to: [-0.533, 2.026, -1.017], turn: [-26, 29, 16] },
          { at: 6.85, on: "set", to: [-0.566, 2.13, -1.068], turn: [-26, 29, 16] },
          { at: 7, on: "set", to: [-0.533, 2.026, -1.017], turn: [-26, 29, 16] },
          { at: 7.3, on: "set", to: [-0.469, 2.006, -1.101], turn: [-26, 29, 16], size: [0, 0, 0] },
        ],
      },
    },
  },
  // He turns over and takes the whole blanket with him like a pancake roll. Later he rolls back.
  blanketRoll: {
    during: "sleep",
    spots: ["bed"],
    seconds: 10,
    clip: "blanketRoll",
    hides: ["bed.blanket"],
    things: {
      sheet: {
        parts: BLANKET_OVER_HIM.parts,
        keys: [
          { at: 0, on: "set", to: [0, 0.55, -0.85], size: [1, 1, 1] },
          { at: 1, on: "set", to: [0, 0.55, -0.85], size: [1, 1, 1] },
          { at: 1.3, on: "set", to: [0.045, 0.55, -0.85], size: [0.85, 0.2, 1] },
          { at: 2.3, on: "set", to: [0.27, 0.55, -0.85], size: [0.1, 0.1, 1], by: "evenly" },
          { at: 2.35, on: "set", to: [0.3, 0.55, -0.85], size: [0, 0, 1] },
          { at: 7.15, on: "set", to: [0.3, 0.55, -0.85], size: [0, 0, 1] },
          { at: 7.2, on: "set", to: [0.27, 0.55, -0.85], size: [0.1, 0.1, 1] },
          { at: 7.6, on: "set", to: [0.075, 0.55, -0.85], size: [0.75, 0.2, 1], by: "evenly" },
          { at: 7.95, on: "set", to: [0, 0.55, -0.85], size: [1, 1, 1] },
          { at: 10, on: "set", to: [0, 0.55, -0.85] },
        ],
      },
      roll: {
        parts: BLANKET_ROLL,
        keys: [
          // It grows under the blanket, and is as big as it gets before that goes flat.
          { at: 0.7, on: "set", to: [0, 0.8, -0.48], size: [0, 0, 0] },
          { at: 1, on: "set", to: [0, 0.87, -0.48], size: [1, 1, 1] },
          { at: 1.25, on: "set", to: [0, 0.87, -0.48], turn: [0, 0, -10], size: [1, 1, 1] },
          { at: 1.5, on: "set", to: [0.05, 0.87, -0.48], turn: [0, 0, -60], size: [1, 1, 1] },
          { at: 1.75, on: "set", to: [0.125, 0.87, -0.48], turn: [0, 0, -150], size: [1, 1, 1] },
          { at: 2, on: "set", to: [0.2, 0.87, -0.48], turn: [0, 0, -240], size: [1, 1, 1] },
          { at: 2.25, on: "set", to: [0.267, 0.87, -0.48], turn: [0, 0, -320], size: [1, 1, 1] },
          { at: 2.45, on: "set", to: [0.3, 0.87, -0.48], turn: [0, 0, -366], size: [1.04, 1.04, 1] },
          { at: 2.6, on: "set", to: [0.3, 0.87, -0.48], turn: [0, 0, -360], size: [1, 1, 1] },
          { at: 3, on: "set", to: [0.3, 0.87, -0.48], turn: [0, 0, -360], size: [1, 1, 1] },
          { at: 3.2, on: "set", to: [0.292, 0.87, -0.48], turn: [0, 0, -350], size: [1, 1, 1] },
          { at: 3.4, on: "set", to: [0.3, 0.87, -0.48], turn: [0, 0, -370], size: [1, 1, 1] },
          { at: 3.6, on: "set", to: [0.292, 0.87, -0.48], turn: [0, 0, -350], size: [1, 1, 1] },
          { at: 3.8, on: "set", to: [0.3, 0.87, -0.48], turn: [0, 0, -370], size: [1, 1, 1] },
          { at: 4, on: "set", to: [0.3, 0.87, -0.48], turn: [0, 0, -360], size: [1, 1, 1] },
          { at: 4.9, on: "set", to: [0.3, 0.87, -0.48], turn: [0, 0, -360], size: [1.04, 1.04, 1] },
          { at: 5.8, on: "set", to: [0.3, 0.87, -0.48], turn: [0, 0, -360], size: [1, 1, 1] },
          { at: 6.6, on: "set", to: [0.3, 0.87, -0.48], turn: [0, 0, -360], size: [1, 1, 1] },
          { at: 6.8, on: "set", to: [0.3, 0.87, -0.48], turn: [0, 0, -372], size: [1, 1, 1] },
          { at: 7.1, on: "set", to: [0.242, 0.87, -0.48], turn: [0, 0, -290], size: [1, 1, 1] },
          { at: 7.35, on: "set", to: [0.167, 0.87, -0.48], turn: [0, 0, -200], size: [1, 1, 1] },
          { at: 7.6, on: "set", to: [0.083, 0.87, -0.48], turn: [0, 0, -100], size: [1, 1, 1] },
          { at: 7.75, on: "set", to: [0.025, 0.87, -0.48], turn: [0, 0, -30], size: [1, 1, 1] },
          { at: 7.95, on: "set", to: [0, 0.87, -0.48], size: [1, 1, 1] },
          { at: 8.25, on: "set", to: [0, 0.8, -0.48], size: [0, 0, 0] },
        ],
      },
    },
  },
  // --- Posting ---
  // Nobody looking? He gives his phone a long kiss for luck.
  kissPhone: {
    during: "postContent",
    seconds: 6.6,
    clip: "kissPhone",
    faces: [{ at: 1, face: "guilty" }, { at: 2.1, face: "asleep" }, { at: 3.4, face: "excited" }, { at: 3.9, face: "smug" }, { at: 5.6, face: "bored" }],
    holds: [],
    things: {
      phone: {
        parts: POST_TO_KISS,
        keys: [
          { at: 0, on: "right", to: [0.111, 0.072, -0.064], turn: [-42, -40, -49] },
          { at: 0.7, on: "right", to: [0.081, 0.123, 0], turn: [0, -170, -34] },
          { at: 5, on: "right", to: [0.081, 0.123, 0], turn: [0, -170, -34] },
          { at: 6.2, on: "right", to: [0.111, 0.072, -0.064], turn: [-42, -40, -49] },
        ],
      },
      heart1: {
        parts: LUCKY_HEART,
        keys: [
          { at: 3.42, on: "right", to: [0.1, 0.2, 0], turn: [-22, -37, -18], size: [0.1, 0.1, 0.1] },
          { at: 3.72, on: "right", to: [-0.04, 0.38, 0.04], turn: [-22, -37, -18], size: [1, 1, 1], by: "up" },
          { at: 4.52, on: "right", to: [-0.14, 0.78, 0.04], turn: [-22, -37, -18], size: [0.9, 0.9, 0.9], by: "evenly" },
          { at: 4.72, on: "right", to: [-0.14, 0.86, 0.04], turn: [-22, -37, -18], size: [0, 0, 0] },
        ],
      },
      heart2: {
        parts: LUCKY_HEART,
        keys: [
          { at: 3.6, on: "right", to: [0.1, 0.2, 0], turn: [-22, -37, -18], size: [0.1, 0.1, 0.1] },
          { at: 3.9, on: "right", to: [0.18, 0.38, 0.04], turn: [-22, -37, -18], size: [0.7, 0.7, 0.7], by: "up" },
          { at: 4.7, on: "right", to: [0.212, 0.78, 0.04], turn: [-22, -37, -18], size: [0.63, 0.63, 0.63], by: "evenly" },
          { at: 4.9, on: "right", to: [0.212, 0.86, 0.04], turn: [-22, -37, -18], size: [0, 0, 0] },
        ],
      },
      heart3: {
        parts: LUCKY_HEART,
        keys: [
          { at: 3.85, on: "right", to: [0.1, 0.2, 0], turn: [-22, -37, -18], size: [0.1, 0.1, 0.1] },
          { at: 4.15, on: "right", to: [0.04, 0.38, 0.04], turn: [-22, -37, -18], size: [0.85, 0.85, 0.85], by: "up" },
          { at: 4.95, on: "right", to: [-0.012, 0.78, 0.04], turn: [-22, -37, -18], size: [0.765, 0.765, 0.765], by: "evenly" },
          { at: 5.15, on: "right", to: [-0.012, 0.86, 0.04], turn: [-22, -37, -18], size: [0, 0, 0] },
        ],
      },
    },
  },
  // He takes one enormous breath, and forgets to let it out. The bar isn't even full when he has to.
  holdsBreath: {
    during: "postContent",
    seconds: 8.2,
    clip: "holdsBreath",
    faces: [{ at: 2.2, face: "guilty" }, { at: 4.3, face: "asleep" }, { at: 5.7, face: "excited" }, { at: 6.3, face: "bored" }],
    holds: [{ ...POST_IN_HAND, sends: { ...SENDS, clip: "holdsBreath", away: [1.6, 2.1], fills: [2.3, 5.6], fillsTo: 0.6, back: [7.5, 7.9] } }],
    things: {
      puff1: {
        parts: HIS_BREATH,
        keys: [
          { at: 5.78, on: "set", to: [-0.06, 1.2, 0.46], size: [0.2, 0.2, 0.2], by: "jump" },
          { at: 6.15, on: "set", to: [-0.15, 1.186, 0.873], size: [1.15, 1.15, 1.15], by: "up" },
          { at: 7.1, on: "set", to: [-0.23, 1.52, 0.982], size: [0, 0, 0] },
        ],
      },
      puff2: {
        parts: HIS_BREATH,
        keys: [
          { at: 5.84, on: "set", to: [-0.06, 1.2, 0.46], size: [0.2, 0.2, 0.2], by: "jump" },
          { at: 6.21, on: "set", to: [0.09, 1.316, 0.835], size: [0.92, 0.92, 0.92], by: "up" },
          { at: 7.16, on: "set", to: [0.13, 1.62, 0.935], size: [0, 0, 0] },
        ],
      },
      puff3: {
        parts: HIS_BREATH,
        keys: [
          { at: 5.9, on: "set", to: [-0.06, 1.2, 0.46], size: [0.2, 0.2, 0.2], by: "jump" },
          { at: 6.27, on: "set", to: [-0.07, 1.42, 0.925], size: [1.035, 1.035, 1.035], by: "up" },
          { at: 7.22, on: "set", to: [-0.11, 1.7, 1.049], size: [0, 0, 0] },
        ],
      },
    },
  },
  // He sits on his phone so he can't look, and looks. Only on the couch: the phone has to lie on the seat.
  sitsOnPhone: {
    during: "postContent",
    spots: ["couch"],
    seconds: 8.6,
    clip: "sitsOnPhone",
    faces: [{ at: 0.4, face: "guilty" }, { at: 1.6, face: "smug" }, { at: 3.8, face: "guilty" }, { at: 4.3, face: "smug" }, { at: 4.95, face: "guilty" }, { at: 6.2, face: "smug" }, { at: 7, face: "bored" }],
    holds: [],
    things: {
      phone: {
        parts: POST_TO_KISS,
        keys: [
          { at: 0, on: "right", to: [0.111, 0.072, -0.064], turn: [-42, -40, -49] },
          { at: 0.7, on: "right", to: [0.144, 0.019, 0.024], turn: [52, -135, -78] },
          { at: 1.05, on: "right", to: [0.144, 0.019, 0.024], turn: [52, -135, -78] },
          { at: 1.3, on: "set", to: [-0.26, 0.605, 0.09], turn: [52, -135, -78] },
          // He tucks it in under his thigh: one corner is all we see.
          { at: 1.65, on: "set", to: [-0.1, 0.59, 0.06], turn: [52, -135, -78] },
          { at: 6.85, on: "set", to: [-0.1, 0.59, 0.06], turn: [52, -135, -78] },
          { at: 7.15, on: "set", to: [-0.26, 0.605, 0.09], turn: [52, -135, -78] },
          { at: 7.35, on: "right", to: [0.144, 0.019, 0.024], turn: [52, -135, -78] },
          { at: 8.1, on: "right", to: [0.111, 0.072, -0.064], turn: [-42, -40, -49] },
        ],
      },
    },
  },
  // --- Checking his followers ---
  // He holds it at arm's length and squints, like an old man with a menu. Up to his nose. Away again.
  armsLength: {
    during: "checkFollowerStats",
    seconds: 7,
    clip: "armsLength",
    face: "bored",
    holds: [],
    things: {
      phone: {
        parts: CHART_TO_READ,
        keys: [
          { at: 0, on: "right", to: [0.085, 0.029, 0.042], turn: [-42, -40, -49] },
          { at: 0.5, on: "right", to: [-0.032, 0.052, 0.078], turn: [33, -152, -29] },
          { at: 2.5, on: "right", to: [-0.032, 0.052, 0.078], turn: [33, -152, -29] },
          { at: 2.85, on: "right", to: [-0.062, 0.077, 0.014], turn: [4, -174, -14] },
          { at: 3.5, on: "right", to: [-0.062, 0.077, 0.014], turn: [4, -174, -14] },
          { at: 3.85, on: "right", to: [-0.032, 0.052, 0.078], turn: [33, -152, -29] },
          { at: 4.2, on: "right", to: [-0.032, 0.052, 0.078], turn: [33, -152, -29] },
          { at: 4.5, on: "right", to: [-0.062, 0.077, 0.014], turn: [4, -174, -14] },
          { at: 4.8, on: "right", to: [-0.062, 0.077, 0.014], turn: [4, -174, -14] },
          { at: 5.2, on: "right", to: [-0.032, 0.052, 0.078], turn: [33, -152, -29] },
          { at: 6, on: "right", to: [-0.032, 0.052, 0.078], turn: [33, -152, -29] },
          { at: 6.7, on: "right", to: [0.085, 0.029, 0.042], turn: [-42, -40, -49] },
        ],
      },
    },
  },
  // He breathes on the screen and wipes it, in case a number was hidden under the dirt.
  wipesScreen: {
    during: "checkFollowerStats",
    seconds: 7.4,
    clip: "wipesScreen",
    face: "bored",
    holds: [],
    things: {
      phone: {
        parts: CHART_TO_READ,
        keys: [
          { at: 0, on: "right", to: [0.085, 0.029, 0.042], turn: [-42, -40, -49] },
          { at: 7.4, on: "right", to: [0.085, 0.029, 0.042], turn: [-42, -40, -49] },
        ],
      },
      huff1: {
        parts: ON_THE_SCREEN,
        keys: [
          { at: 1, on: "right", to: [0.02, 0.22, -0.06], size: [0.2, 0.2, 0.2], by: "jump" },
          { at: 1.25, on: "right", to: [0.064, 0.073, 0.054], size: [1, 0.8, 1], by: "up" },
          { at: 1.55, on: "right", to: [0.064, 0.073, 0.054], size: [1.1, 0.8, 1.1] },
          { at: 1.85, on: "right", to: [0.043, 0.116, 0.067], size: [0, 0, 0] },
        ],
      },
      huff2: {
        parts: ON_THE_SCREEN,
        keys: [
          { at: 3.95, on: "right", to: [0.02, 0.22, -0.06], size: [0.2, 0.2, 0.2], by: "jump" },
          { at: 4.2, on: "right", to: [0.064, 0.073, 0.054], size: [1, 0.8, 1], by: "up" },
          { at: 4.5, on: "right", to: [0.064, 0.073, 0.054], size: [1.1, 0.8, 1.1] },
          { at: 4.8, on: "right", to: [0.043, 0.116, 0.067], size: [0, 0, 0] },
        ],
      },
      glint: {
        parts: GLINT,
        keys: [
          { at: 5.6, on: "right", to: [0.171, 0.098, 0.108], turn: [-22, -37, -18], size: [0, 0, 0] },
          { at: 5.8, on: "right", to: [0.171, 0.098, 0.108], turn: [-13, -40, -28], size: [1.3, 1.3, 1.3] },
          { at: 6, on: "right", to: [0.171, 0.098, 0.108], turn: [-3, -46, -37], size: [0.7, 0.7, 0.7] },
          { at: 6.2, on: "right", to: [0.171, 0.098, 0.108], turn: [9, -53, -45], size: [1.2, 1.2, 1.2] },
          { at: 6.5, on: "right", to: [0.171, 0.098, 0.108], turn: [25, -65, -51], size: [0, 0, 0] },
        ],
      },
    },
  },
};

// --- His second helping of gags with the dishes, talking and searching ---
// The clips are in blender/gag_clips_more_talk.py. Every `at` below is a moment
// of the gag's own clip, so change the two together.

/** The plate flat on the claws of his right hand, and as a hat. */
const PLATE_SERVED = { on: "right", to: vec3(0, 0.06, 0.02), turn: vec3(0, 0, 0) } as const;
const PLATE_AS_HAT = { on: "head", to: vec3(0, 0.56, 0.01), turn: vec3(0, 0, 8) } as const;
/** The sponge, dropped into the foam at one second and picked up again at another. */
const spongeLeft = (from: number, to: number): CloudKey[] => [
  { at: 0, ...SPONGE_IN_HAND },
  { at: from, ...SPONGE_IN_HAND },
  { at: from + 0.2, on: "set", to: SPONGE_IN_FOAM, turn: [10, 30, 0], by: "down" },
  { at: to - 0.15, on: "set", to: SPONGE_IN_FOAM, turn: [10, 30, 0] },
  { at: to, ...SPONGE_IN_HAND },
];

/** Foam from the sink. The moustache is measured from its middle, under his nose; each end is a curl of its own, which stands up once he has twirled it. */
const FOAM_WHITE = "#FFFFFF";
const FOAM_GLOW = "#77757F";
const foam = (radius: number, at: Vec3, stretch: Vec3 = [1, 1, 1]): Part => ({ shape: "sphere", radius, stretch, at, color: FOAM_WHITE, glow: FOAM_GLOW });
const MOUSTACHE: readonly Part[] = [-1, 1].flatMap((side) => [foam(0.052, [side * 0.045, 0, 0.01], [1.2, 0.85, 0.8]), foam(0.044, [side * 0.1, -0.008, -0.012], [1.2, 0.8, 0.8]), foam(0.034, [side * 0.15, 0.004, -0.04])]);
const curl = (side: number): readonly Part[] => [foam(0.032, [side * 0.015, 0.015, 0]), foam(0.027, [side * 0.036, 0.048, 0]), foam(0.022, [side * 0.034, 0.084, 0]), foam(0.018, [side * 0.012, 0.106, 0])];
const MOUSTACHE_AT: Vec3 = [0, 0.135, 0.285];
const curlAt = (side: number): Vec3 => [side * 0.17, 0.142, 0.24];
/** When he sneezes it off. */
const SNEEZE = 6.5;

/** A squirt of water: big drops, one after the other along the same way. */
const WATER_DROP: readonly Part[] = [{ shape: "sphere", radius: 0.034, stretch: [0.9, 1.15, 0.9], at: [0, 0, 0], color: "#8FD3F0", glow: "#2E6076" }];
const squirt = (drops: number, apart: number, way: (from: number) => CloudKey[]): [string, { parts: readonly Part[]; keys: CloudKey[] }][] =>
  Array.from({ length: drops }, (_, index) => [`drop${way(0)[0]!.at}-${index}`, { parts: WATER_DROP, keys: way(index * apart) }]);
/** What it splashes off his head: drops out to all sides. */
const splash = (at: number, from: Vec3): [string, { parts: readonly Part[]; keys: CloudKey[] }][] =>
  ([[-0.3, 0.1], [-0.16, 0.22], [0.02, 0.28], [0.2, 0.2], [0.32, 0.08]] as const).map(([x, y], index) => [
    `splash${at}-${index}`,
    {
      parts: WATER_DROP,
      keys: [
        { at, on: "head", to: from, size: [0.8, 0.8, 0.8], by: "jump" },
        { at: at + 0.22, on: "head", to: [from[0] + x * 0.7, from[1] + y, from[2] + 0.08], by: "up" },
        { at: at + 0.6, on: "head", to: [from[0] + x * 1.3, from[1] - 0.45, from[2] + 0.12], size: [0.4, 0.4, 0.4], by: "down" },
        { at: at + 0.62, on: "head", to: [from[0] + x * 1.3, from[1] - 0.45, from[2] + 0.12], size: [0, 0, 0], by: "jump" },
      ],
    },
  ]);
/** The sponge while he squeezes it. */
const SQUEEZED: Vec3 = [0.75, 0.6, 1.25];

/** Everywhere but at these: he talks wherever he happens to be, and some gags need more room for his arms. */
const anywhereBut = (...these: readonly SpotName[]): SpotName[] => (Object.keys(SPOTS) as SpotName[]).filter((name) => !these.includes(name));

/** A second helping for the dishes, talking and searching. */
const MANDO_TALK_MORE_GAGS: Readonly<Record<string, MandoGag>> = {
  // --- The dishes ---
  // Soap. The plate's out of one hand, and the other, and up in the air, and he hugs it. Phew. And then he shows us, on one claw.
  plateWontStay: {
    during: "doDishes",
    seconds: 8.6,
    clip: "slipperyPlate",
    faces: [
      { at: 0, face: "bored" },
      { at: 0.6, face: "excited" },
      { at: 3.5, face: "smug" },
      { at: 5, face: "excited" },
      { at: 5.8, face: "guilty" },
      { at: 7.9, face: "bored" },
    ],
    holds: [],
    things: {
      sponge: { parts: PROPS.sponge.parts, keys: spongeLeft(0.5, 8.1) },
      plate: {
        parts: PROPS.plate.parts,
        keys: [
          { at: 0, ...PLATE_WASHED },
          { at: 0.55, ...PLATE_WASHED },
          { at: 0.8, on: "set", to: [-0.06, 1.3, 0.5], turn: [60, 0, 90], by: "up" },
          { at: 1.07, on: "right", to: [0.04, 0.08, 0.02], turn: [30, 0, 190], by: "down" },
          { at: 1.22, on: "right", to: [0.04, 0.08, 0.02], turn: [30, 0, 190] },
          { at: 1.5, on: "set", to: [0.02, 1.48, 0.5], turn: [60, 0, 90], by: "up" },
          { at: 1.82, on: "left", to: [-0.04, 0.08, 0.02], turn: [30, 0, -30], by: "down" },
          { at: 1.96, on: "left", to: [-0.04, 0.08, 0.02], turn: [30, 0, -30] },
          { at: 2.35, on: "set", to: [0.02, 1.78, 0.48], turn: [70, 0, 170], by: "up" },
          { at: 2.75, on: "right", to: [0.14, 0.05, 0.02], turn: [80, 0, 360], by: "down" },
          { at: 3.5, on: "right", to: [0.14, 0.05, 0.02], turn: [80, 0, 360] },
          { at: 4.1, ...PLATE_SERVED, turn: [0, 0, 360] },
          { at: 4.4, ...PLATE_SERVED, turn: [0, 0, 352] },
          { at: 4.65, ...PLATE_SERVED, turn: [0, 0, 370] },
          { at: 4.9, ...PLATE_SERVED, turn: [0, 0, 346] },
          { at: 5.02, ...PLATE_SERVED, turn: [0, 0, 360] },
          { at: 5.4, on: "set", to: [-0.24, 1.98, 0.14], turn: [0, 0, 190], by: "up" },
          { at: 5.78, ...PLATE_AS_HAT, by: "down" },
          { at: 7.4, ...PLATE_AS_HAT },
          { at: 8, ...PLATE_WASHED },
        ],
      },
    },
  },
  // A moustache of foam, twirled at both ends. Very distinguished. It tickles, though.
  foamMoustache: {
    during: "doDishes",
    seconds: 8.6,
    clip: "foamMoustache",
    faces: [
      { at: 0, face: "bored" },
      { at: 2, face: "smug" },
      { at: 5.7, face: "excited" },
      { at: 6.35, face: "asleep" },
      { at: 6.85, face: "excited" },
      { at: 7.4, face: "guilty" },
      { at: 8.1, face: "bored" },
    ],
    holds: [],
    things: {
      sponge: { parts: PROPS.sponge.parts, keys: spongeLeft(0.35, 8.1) },
      plate: {
        parts: PROPS.plate.parts,
        keys: [
          { at: 0, ...PLATE_WASHED },
          { at: 0.35, ...PLATE_WASHED },
          { at: 0.6, on: "set", to: [0.2, 0.74, 0.48], turn: [50, 0, 10], by: "down" },
          { at: 7.8, on: "set", to: [0.2, 0.74, 0.48], turn: [50, 0, 10] },
          { at: 8.05, ...PLATE_WASHED },
        ],
      },
      clawful: {
        parts: [foam(0.06, [0, 0.03, 0.02]), foam(0.045, [0.05, 0.04, 0.01]), foam(0.04, [-0.045, 0.035, 0.02])],
        keys: [
          { at: 0.7, on: "right", to: [0, 0.02, 0.02], size: [0.3, 0.3, 0.3], by: "jump" },
          { at: 0.95, on: "right", to: [0, 0.02, 0.02] },
          { at: 1.3, on: "right", to: [0, 0.02, 0] },
          { at: 1.75, on: "right", to: [0, 0.02, 0], size: [0, 0, 0] },
        ],
      },
      moustache: {
        parts: MOUSTACHE,
        keys: [
          { at: 1.3, on: "head", to: MOUSTACHE_AT, size: [0.2, 0.5, 0.5], by: "jump" },
          { at: 1.75, on: "head", to: MOUSTACHE_AT },
          { at: SNEEZE, on: "head", to: MOUSTACHE_AT },
          { at: SNEEZE + 0.02, on: "head", to: MOUSTACHE_AT, size: [0, 0, 0], by: "jump" },
        ],
      },
      ...Object.fromEntries(
        ([[-1, 2.6], [1, 3.65]] as const).map(([side, at]): [string, { parts: readonly Part[]; keys: CloudKey[] }] => [
          `curl${side}`,
          {
            parts: curl(side),
            keys: [
              { at, on: "head", to: curlAt(side), turn: [0, 0, side * -70], size: [0.3, 0.3, 0.3], by: "jump" },
              { at: at + 0.6, on: "head", to: curlAt(side), turn: [0, 0, 0], size: [1.15, 1.15, 1.15] },
              { at: at + 0.8, on: "head", to: curlAt(side) },
              { at: SNEEZE, on: "head", to: curlAt(side) },
              { at: SNEEZE + 0.02, on: "head", to: curlAt(side), size: [0, 0, 0], by: "jump" },
            ],
          },
        ]),
      ),
      ...Object.fromEntries(
        ([[-0.34, 0.2, 0.75], [-0.14, 0.34, 0.95], [0.1, 0.26, 1], [0.32, 0.3, 0.8], [0.02, 0.1, 0.85]] as const).map(([x, up, z], index): [string, { parts: readonly Part[]; keys: CloudKey[] }] => [
          `fluff${index}`,
          {
            parts: [foam(0.05, [0, 0, 0]), foam(0.036, [0.04, 0.02, 0])],
            keys: [
              { at: SNEEZE, on: "set", to: [x * 0.2, 1.05, 0.5], by: "jump" },
              { at: SNEEZE + 0.3, on: "set", to: [x, 1.05 + up, z], turn: [0, 0, 90], by: "up" },
              { at: SNEEZE + 1.1, on: "set", to: [x * 1.2, 0.85, z + 0.06], turn: [0, 0, 200], size: [0.5, 0.5, 0.5] },
              { at: SNEEZE + 1.3, on: "set", to: [x * 1.2, 0.8, z + 0.06], size: [0, 0, 0] },
            ],
          },
        ]),
      ),
    },
  },
  // Is it empty? He looks into the sponge. It isn't. At arm's length, then, with his eyes shut.
  spongeFightsBack: {
    during: "doDishes",
    seconds: 8,
    clip: "spongeSquirt",
    faces: [
      { at: 0, face: "bored" },
      { at: 1.62, face: "asleep" },
      { at: 2.8, face: "guilty" },
      { at: 3.4, face: "smug" },
      { at: 4.1, face: "asleep" },
      { at: 5.7, face: "bored" },
    ],
    holds: [{ prop: "plate", hand: "left", at: PLATE_WASHED.to, turn: PLATE_WASHED.turn }],
    things: {
      sponge: {
        parts: PROPS.sponge.parts,
        keys: [
          { at: 0, ...SPONGE_IN_HAND },
          { at: 0.6, ...SPONGE_IN_HAND, turn: [70, 0, 0] },
          { at: 0.8, ...SPONGE_IN_HAND, turn: [70, 0, 0], size: SQUEEZED },
          { at: 0.95, ...SPONGE_IN_HAND, turn: [70, 0, 0] },
          { at: 1.4, ...SPONGE_IN_HAND, turn: [70, 0, 0] },
          { at: 1.5, ...SPONGE_IN_HAND, turn: [70, 0, 0], size: SQUEEZED },
          { at: 1.8, ...SPONGE_IN_HAND, turn: [70, 0, 0] },
          { at: 4.4, ...SPONGE_IN_HAND },
          { at: 4.52, ...SPONGE_IN_HAND, size: SQUEEZED },
          { at: 4.85, ...SPONGE_IN_HAND, size: SQUEEZED },
          { at: 5.1, ...SPONGE_IN_HAND },
        ],
      },
      ...Object.fromEntries([
        ...squirt(5, 0.045, (later) => [
          { at: 1.5 + later, on: "right", to: [0.03, 0.03, -0.03], by: "jump" },
          { at: 1.64 + later, on: "head", to: [0.09, 0.24, 0.26], by: "evenly" },
          { at: 1.65 + later, on: "head", to: [0.09, 0.24, 0.26], size: [0, 0, 0], by: "jump" },
        ]),
        ...splash(1.66, [0.09, 0.24, 0.28]),
        ...squirt(8, 0.045, (later) => [
          { at: 4.52 + later, on: "right", to: [0, 0.05, 0], by: "jump" },
          { at: 4.84 + later, on: "set", to: [-0.36, 1.92, 0.12], by: "up" },
          { at: 5.18 + later, on: "head", to: [0, 0.5, 0.04], by: "down" },
          { at: 5.19 + later, on: "head", to: [0, 0.5, 0.04], size: [0, 0, 0], by: "jump" },
        ]),
        ...splash(5.22, [0, 0.5, 0.06]),
        ...splash(5.42, [0, 0.5, 0.06]),
      ]),
    },
  },

  // --- Talking to Kimi (never while a line is on screen) ---
  // He shrugs, and his arms stay up there. If one comes down, the other goes up. He has to hop.
  shrugGetsStuck: {
    during: "talkToKimi",
    seconds: 8.4,
    // Standing, and not where Kimi hovers right at his left claws.
    spots: anywhereBut("packBedroom", "boxPile", "shower", "cleanBathroom", "cleanBedroom", "searchBedroom", "searchKitchen", "searchLiving"),
    clip: "stuckShrug",
    faces: [
      { at: 0, face: "bored" },
      { at: 0.5, face: "smug" },
      { at: 1.8, face: "excited" },
      { at: 5.6, face: "guilty" },
      { at: 7.3, face: "smug" },
      { at: 8, face: "bored" },
    ],
    kimi: "waitsForIt",
  },
  // Me? There's nobody behind him, on either side. Me?! Never.
  whoMe: {
    during: "talkToKimi",
    seconds: 7.2,
    spots: anywhereBut("shower"),
    clip: "whoMe",
    seatedClip: "whoMeSeated",
    faces: [
      { at: 0, face: "bored" },
      { at: 0.35, face: "excited" },
      { at: 1.6, face: "bored" },
      { at: 3.3, face: "excited" },
      { at: 4.3, face: "guilty" },
      { at: 5.4, face: "smug" },
      { at: 6.8, face: "bored" },
    ],
    kimi: "waitsForIt",
  },
  // One claw up: hold that thought. He has an itch, and it isn't where his claws are. There! Now, what was it?
  holdThatThought: {
    during: "talkToKimi",
    seconds: 8,
    // Not with a counter or the fridge at his elbow.
    spots: anywhereBut("stove", "sink", "searchKitchen"),
    clip: "itchyBack",
    faces: [
      { at: 0, face: "bored" },
      { at: 1.1, face: "guilty" },
      { at: 4.2, face: "asleep" },
      { at: 6.3, face: "smug" },
      { at: 7.6, face: "bored" },
    ],
    kimi: "waitsForIt",
  },

  // --- Searching ---
  // His chest, his hips, his behind, his head. Not in his pockets. Wait. He hasn't got any pockets.
  patsHisPockets: {
    during: "searchForItem",
    // Not in the kitchen: the back of the TV is in front of his hips there.
    spots: ["searchBedroom", "searchLiving"],
    seconds: 7.8,
    clip: "noPockets",
    faces: [
      { at: 0, face: "bored" },
      { at: 2.9, face: "excited" },
      { at: 4.8, face: "guilty" },
      { at: 7, face: "bored" },
    ],
  },
  // It isn't there. He turns away with a tune, and whips round: ha! It still isn't. So he sneaks up on it.
  sneaksUpOnIt: {
    during: "searchForItem",
    seconds: 9.2,
    clip: "sneaksUpOnIt",
    faces: [
      { at: 0, face: "bored" },
      { at: 2.65, face: "excited" },
      { at: 3.6, face: "bored" },
      { at: 5, face: "smug" },
      { at: 6.35, face: "excited" },
      { at: 7.4, face: "guilty" },
      { at: 8.7, face: "bored" },
    ],
    things: tune([[1.35, 1], [1.8, -1], [4.1, 1]]),
  },
};

// --- His second helping of gags at the desk, filming, cleaning, in the shower and packing ---
// The clips are in blender/gag_clips_more_busy.py. Every `at` below is a
// moment of the gag's own clip, so change the two together.

/** The mop in his right claws, going wherever they go and however they turn. The numbers put it exactly where it is as he mops, at the first moment of the clip. */
const MOP_GOES_WITH_HAND: PropHold = right("mop", { at: [0.0469, -0.1921, -0.0692], turn: [-172.7, -24.9, 147.7], leans: true });
/** A little star of light. */
const sparkle = (size: number, color = "#FFFFFF"): readonly Part[] => [
  ...[0, 90].map((turn): Part => ({ shape: "capsule", radius: size * 0.07, length: size, at: [0, 0, 0], turn: [0, 0, turn], color, glow: color })),
  { shape: "sphere", radius: size * 0.18, at: [0, 0, 0], color, glow: color },
];
/** A star as in a comic: five fat points. */
const STAR: readonly Part[] = Array.from({ length: 5 }, (_, i): Part => ({ shape: "capsule", radius: 0.019, length: 0.045, at: [Math.sin((i * 2 * Math.PI) / 5) * 0.03, Math.cos((i * 2 * Math.PI) / 5) * 0.03, 0], turn: [0, 0, i * -72], color: "#F2C14E", glow: "#8A6414" }));
/** A sparkle that's there for a moment at `at`, at a place, turned to the audience by `turn`. */
const twinkles = (at: number, on: CloudKey["on"], to: Vec3, turn: number, size = 1): readonly CloudKey[] => [
  { at, on, to, turn: [0, turn, -30], size: [0, 0, 0] },
  { at: at + 0.14, on, to, turn: [0, turn, 10], size: [size * 1.3, size * 1.3, size * 1.3], by: "up" },
  { at: at + 0.3, on, to, turn: [0, turn, 25], size: [size, size, size] },
  { at: at + 0.6, on, to, turn: [0, turn, 60], size: [0, 0, 0] },
];
/** Stars that go round and round his head until the room stops. `step`: how many seconds between two of their moments. */
const DIZZY = { stars: 4, from: 3.35, to: 5.15, round: 1.1, step: 0.1, radius: 0.34, up: 0.5 };
const starsRoundHisHead = (): NonNullable<MandoGag["things"]> => {
  const { stars, from, to, round, step, radius, up } = DIZZY;
  return Object.fromEntries(
    Array.from({ length: stars }, (_, star) => [
      `star${star + 1}`,
      {
        parts: STAR,
        keys: Array.from({ length: Math.round((to - from) / step) + 1 }, (_each, i): CloudKey => {
          const angle = 2 * Math.PI * (star / stars + (i * step) / round);
          const size = i === 0 || i * step >= to - from - step / 2 ? 0 : 1;
          return { at: from + i * step, on: "head", to: [Math.sin(angle) * radius, up, Math.cos(angle) * radius], turn: [0, -50, 0], size: [size, size, size], by: "evenly" };
        }),
      },
    ]),
  );
};

/** His mug, round its own middle: red, white inside, its handle to his right, where he holds it. */
const HIS_MUG: readonly Part[] = [
  { shape: "cylinder", radius: 0.068, height: 0.13, at: [0, 0, 0], color: "#D9584A" },
  { shape: "cylinder", radius: 0.056, height: 0.006, at: [0, 0.064, 0], color: "#FFF6E8" },
  { shape: "torus", radius: 0.04, tube: 0.013, at: [-0.075, 0, 0], color: "#D9584A" },
];
/** From his claws to the middle of the mug: standing on the desk, and over his mouth. */
const MUG_BY_HANDLE: Vec3 = [0.09, 0, 0];
const MUG_OVER_MOUTH: Vec3 = [0.12, 0.03, -0.05];
/** Where it stands on the desk. */
const MUG_ON_DESK: Vec3 = [-0.33, 0.835, 0.42];

/** One hair, from its root up, with a curl at the end. */
const STRAY_HAIR: readonly Part[] = [
  { shape: "capsule", radius: 0.024, length: 0.12, at: [0, 0.07, 0], color: MANDO_COLORS.tuft },
  { shape: "capsule", radius: 0.021, length: 0.08, at: [0.014, 0.17, 0], turn: [0, 0, -18], color: MANDO_COLORS.tuft },
  { shape: "capsule", radius: 0.018, length: 0.05, at: [0.052, 0.232, 0], turn: [0, 0, -62], color: MANDO_COLORS.tuft },
  { shape: "sphere", radius: 0.02, at: [0.085, 0.232, 0], color: MANDO_COLORS.tuft },
];
/** Where it grows, from his neck: on the left of his head, where his free claws can get at it. `up` and `flat`: how it stands, and how it lies. */
const HAIR = { root: [0.19, 0.41, 0.03] as Vec3, up: -35, flat: -132 };
const hairAt = (at: number, lean: number, long = 1, by?: CloudKey["by"]): CloudKey => ({ at, on: "head", to: HAIR.root, turn: [0, 0, lean], size: [1, long, 1], ...(by ? { by } : {}) });
/** Another hair, that jumps up when the first one does. */
const anotherHair = (at: number, root: Vec3, lean: number): { parts: readonly Part[]; keys: readonly CloudKey[] } => ({
  parts: STRAY_HAIR,
  keys: [
    { at, on: "head", to: root, turn: [0, 0, lean], size: [0, 0, 0] },
    { at: at + 0.1, on: "head", to: root, turn: [0, 0, lean + 14], size: [1, 1.4, 1], by: "up" },
    { at: at + 0.22, on: "head", to: root, turn: [0, 0, lean - 10], size: [1, 0.85, 1] },
    { at: at + 0.34, on: "head", to: root, turn: [0, 0, lean], size: [1, 1.05, 1] },
    { at: 7.4, on: "head", to: root, turn: [0, 0, lean] },
    { at: 7.65, on: "head", to: root, turn: [0, 0, lean], size: [0, 0, 0] },
  ],
});

/** A drop of water that flies from one place to another in an arc, `lasts` seconds long. Measured from the floor under him. */
const dropFlies = (at: number, from: Vec3, to: Vec3, lasts: number): { parts: readonly Part[]; keys: readonly CloudKey[] } => ({
  parts: WATER_DROP,
  keys: [
    { at, on: "set", to: from, size: [0.5, 0.5, 0.5] },
    { at: at + lasts * 0.45, on: "set", to: [(from[0] + to[0]) / 2, Math.max(from[1], to[1]) + 0.12, (from[2] + to[2]) / 2], size: [1.1, 1.1, 1.1], by: "up" },
    { at: at + lasts, on: "set", to, size: [0.4, 0.4, 0.4], by: "down" },
    { at: at + lasts + 0.02, on: "set", to, size: [0, 0, 0] },
  ],
});
/** The drops he shakes off: one after the other, to all sides he can be seen from. */
const SHAKEN_OFF = { drops: 18, from: 0.8, to: 2.35, lasts: 0.5, start: 0.34, far: 0.95 };
const dropsOffHim = (): NonNullable<MandoGag["things"]> => {
  const { drops, from, to, lasts, start, far } = SHAKEN_OFF;
  return Object.fromEntries(
    Array.from({ length: drops }, (_, i) => {
      const angle = degrees(-24 + (i % 2 ? 1 : -1) * (20 + ((i * 37) % 75)));
      const high = 1.5 - ((i * 5) % 7) * 0.12;
      const out = (by: number, y: number): Vec3 => [Math.sin(angle) * by, y, Math.cos(angle) * by];
      return [`drop${i + 1}`, dropFlies(from + ((to - from) * i) / (drops - 1), out(start, high), out(far, high - 0.35), lasts)];
    }),
  );
};
/** His fur, blown up to twice its size: a ring of fluff round his face, and one round his middle. Each is hidden inside him when it's small. */
const fluff = (balls: number, radius: number, ball: number, upright: boolean): readonly Part[] =>
  Array.from({ length: balls }, (_, i): Part => {
    const angle = (2 * Math.PI * i) / balls;
    const [a, b] = [Math.sin(angle) * radius, Math.cos(angle) * radius];
    return { shape: "sphere", radius: ball * (i % 2 ? 0.86 : 1), at: upright ? [a, b, i % 2 ? -0.03 : 0.02] : [a, i % 2 ? 0.05 : -0.04, b], color: i % 3 ? MANDO_COLORS.fur : MANDO_COLORS.tuft };
  });
const FLUFFY_HEAD: readonly Part[] = [...fluff(18, 0.27, 0.115, true), { shape: "sphere", radius: 0.3, at: [0, 0, -0.1], color: MANDO_COLORS.fur }];
const FLUFFY_BELLY: readonly Part[] = [...fluff(16, 0.27, 0.12, false), ...fluff(14, 0.24, 0.115, false).map((part): Part => ({ ...part, at: [part.at[0], part.at[1] - 0.17, part.at[2]] }))];
/** When the fluff pops out, and when the water has it flat again. */
const fluffsUp = (on: "head" | "set", to: Vec3): readonly CloudKey[] => [
  { at: 2.48, on, to, size: [0.5, 0.5, 0.5] },
  { at: 2.6, on, to, size: [1.22, 1.22, 1.22], by: "up" },
  { at: 2.74, on, to, size: [0.95, 0.95, 0.95] },
  { at: 2.88, on, to, size: [1.05, 1.05, 1.05] },
  { at: 5.2, on, to, size: [1.02, 1.02, 1.02] },
  { at: 5.8, on, to, size: [0.5, 0.5, 0.5] },
  { at: 5.82, on, to, size: [0, 0, 0] },
];

/** The soap. */
const SOAP: readonly Part[] = [
  { shape: "box", size: [0.15, 0.075, 0.1], round: 0.034, at: [0, 0, 0], color: "#F29CB7" },
  { shape: "sphere", radius: 0.026, at: [0.05, 0.035, 0.03], color: "#FFFFFF" },
  { shape: "sphere", radius: 0.02, at: [-0.04, 0.04, 0.02], color: "#FFFFFF" },
];

/** Wet floor: a flat puddle with a bit of light on it. */
const PUDDLE: readonly Part[] = [
  { shape: "cylinder", radius: 0.3, height: 0.016, at: [0, 0, 0], color: "#A9DDF2", glow: "#23424F" },
  { shape: "cylinder", radius: 0.17, height: 0.016, at: [0.24, -0.001, 0.12], color: "#A9DDF2", glow: "#23424F" },
  { shape: "cylinder", radius: 0.15, height: 0.016, at: [-0.23, -0.001, -0.1], color: "#A9DDF2", glow: "#23424F" },
  { shape: "cylinder", radius: 0.06, height: 0.004, at: [0.08, 0.009, 0.14], color: "#FFFFFF" },
];
/** The spot he has rubbed until it shines, lying flat, and his own face in it, its chin towards him. */
const SHINY: readonly Part[] = [
  { shape: "cylinder", radius: 0.21, height: 0.012, at: [0, 0, 0], color: "#DDF6FF", glow: "#5A7E8C" },
];
const FACE_IN_FLOOR: readonly Part[] = [
  { shape: "cylinder", radius: 0.135, height: 0.004, at: [0, 0, 0], color: MANDO_COLORS.fur },
  { shape: "cylinder", radius: 0.098, height: 0.004, at: [0, 0.003, -0.012], color: MANDO_COLORS.face },
  ...[-1, 1].flatMap((side): readonly Part[] => [
    { shape: "sphere", radius: 0.032, stretch: [1.25, 0.12, 0.8], at: [side * 0.045, 0.006, 0.008], color: MANDO_COLORS.eyePatches },
    { shape: "sphere", radius: 0.014, stretch: [1, 0.2, 0.7], at: [side * 0.042, 0.011, 0.008], color: "#FFFFFF" },
  ]),
  { shape: "sphere", radius: 0.02, stretch: [1.2, 0.3, 0.8], at: [0, 0.007, -0.03], color: MANDO_COLORS.nose },
];
/** What his foot leaves on it: a sole and three toes. */
const FOOTPRINT: readonly Part[] = [
  { shape: "sphere", radius: 0.07, stretch: [0.85, 0.1, 1.25], at: [0, 0, 0], color: "#6B4A33" },
  ...[-1, 0, 1].map((toe): Part => ({ shape: "sphere", radius: 0.027, stretch: [0.9, 0.2, 1.2], at: [toe * 0.052, 0, 0.115 - Math.abs(toe) * 0.016], color: "#6B4A33" })),
];
const SPOT_HE_RUBS: Vec3 = [-0.07, 0.012, 0.42];

/** His box, shut, round its own middle, and how he has it in his arms at the first moment of the clip. */
const BOX_HE_SITS_ON: readonly Part[] = [
  { shape: "box", size: [0.45, 0.32, 0.36], round: 0.03, at: [0, 0, 0], color: CARDBOARD.box },
  { shape: "box", size: [0.06, 0.322, 0.362], round: 0.005, at: [0, 0, 0], color: CARDBOARD.tape },
];
const BOX_AS_CARRIED = { on: "set", to: [0.009, 0.825, 0.419], turn: [-6, 0, -3] } as const;
/** The box on the floor beside him, as tall as a share of itself: what it loses in height it gains in width. */
const boxPressed = (at: number, tall: number, by?: CloudKey["by"]): CloudKey => {
  const wide = 1 + (1 - tall) * 0.28;
  return { at, on: "set", to: [0.459, 0.16 * tall, 0.244], turn: [0, 62, 0], size: [wide, tall, wide], ...(by ? { by } : {}) };
};
/** The same box with nothing in it and no bottom, so that it goes over his head. */
const BOX_WITHOUT_BOTTOM: readonly Part[] = [
  { shape: "box", size: [0.45, 0.022, 0.36], round: 0.01, at: [0, 0.149, 0], color: CARDBOARD.box },
  ...[-1, 1].flatMap((side): readonly Part[] => [
    { shape: "box", size: [0.45, 0.32, 0.022], round: 0.01, at: [0, 0, side * 0.169], color: CARDBOARD.box },
    { shape: "box", size: [0.022, 0.32, 0.36], round: 0.01, at: [side * 0.214, 0, 0], color: CARDBOARD.box },
    { shape: "box", size: [0.06, 0.322, 0.004], round: 0.001, at: [0, 0, side * 0.18], color: CARDBOARD.tape },
  ]),
  { shape: "box", size: [0.06, 0.004, 0.362], round: 0.001, at: [0, 0.16, 0], color: CARDBOARD.tape },
];
/** Over his head, it's a good deal bigger than in his arms: his head is bigger than the box. */
const OVER_HIS_HEAD = { on: "set", to: [0, 1.29, 0.045], size: [1.5, 1.6, 1.7] } as const;

/** The question mark and the exclamation mark over his head as he reads: dark lines from point to point, as across and up, with a dot under them, on a card that stands out from the wall and its pictures. */
const MARK = { ink: "#2E3A55", dot: -0.135 };
const QUESTION_LINE = [[-0.075, 0.075], [-0.05, 0.125], [0, 0.145], [0.055, 0.12], [0.07, 0.07], [0.045, 0.025], [0.005, -0.01], [0, -0.06]] as const;
const markOn = (card: string, cardGlow: string, line: readonly (readonly [number, number])[]): readonly Part[] => [
  { shape: "box", size: [0.3, 0.4, 0.03], round: 0.014, at: [0, 0, 0], color: card, glow: cardGlow },
  ...line.slice(1).map((next, index) => stroke(line[index]!, next, MARK.ink, MARK.ink)),
  { shape: "sphere", radius: 0.028, at: [0, MARK.dot, 0.02], color: MARK.ink },
];
/** Such a card pops up over his head at `from` and goes at `to`, turned to the audience. */
const markPops = (from: number, to: number): readonly CloudKey[] => {
  const place = { on: "head", to: [0, 0.84, 0.05], turn: [0, -54, 0] } as const;
  return [
    { at: from, ...place, size: [0, 0, 0] },
    { at: from + 0.14, ...place, size: [1.3, 1.3, 1.3], by: "up" },
    { at: from + 0.26, ...place },
    { at: to - 0.1, ...place },
    { at: to, ...place, size: [0, 0, 0] },
  ];
};

/** His gags while he looks something up. They're in the part where he sits back and reads, so he plays what he does in front of the TV. */
const MANDO_RESEARCH_GAGS: Readonly<Record<string, MandoGag>> = {
  // Huh? He tips his head and scratches his belly over it. Then he gets it. Huh!
  huh: {
    during: "research",
    within: "watch",
    seconds: 8,
    clip: "watch",
    faces: [
      { at: 2.6, face: "bored" },
      { at: 5.5, face: "excited" },
      { at: 7.4, face: "smug" },
    ],
    things: {
      question: { parts: markOn("#FFF6E3", "#6E6A64", QUESTION_LINE), keys: markPops(2.6, 5.3) },
      exclamation: { parts: markOn("#F2C14E", "#8A6414", [[0, 0.145], [0, -0.06]]), keys: markPops(5.5, 7.6) },
    },
  },
  // Still reading, he reaches for a snack that isn't there, and eats it anyway.
  readsAndSnacks: { during: "research", within: "watch", seconds: 5.6, clip: "airSnack" },
};

/** A second helping for the desk, filming, cleaning, the shower and moving out. */
const MANDO_BUSY_MORE_GAGS: Readonly<Record<string, MandoGag>> = {
  // A whole line is finished: round he goes on the stool, arms up. The stool stops, the room doesn't.
  spinStool: {
    during: "lateNightGrind",
    seconds: 6.8,
    clip: "spinStool",
    faces: [
      { at: 0.75, face: "excited" },
      { at: 3.3, face: "guilty" },
      { at: 5.3, face: "bored" },
    ],
    things: starsRoundHisHead(),
  },
  // His mug is empty. He looks into it, shakes it over his mouth, and gets one drop. On his nose.
  emptyMug: {
    during: "lateNightGrind",
    seconds: 7.4,
    clip: "emptyMug",
    faces: [
      { at: 1.1, face: "smug" },
      { at: 2.35, face: "guilty" },
      { at: 3.3, face: "excited" },
      { at: 4.75, face: "guilty" },
      { at: 5.3, face: "bored" },
    ],
    things: {
      mug: {
        parts: HIS_MUG,
        keys: [
          // It comes up on the desk and goes again: he has no mug there otherwise.
          { at: 0, on: "set", to: MUG_ON_DESK, size: [0, 0, 0] },
          { at: 0.3, on: "set", to: MUG_ON_DESK },
          { at: 0.75, on: "set", to: MUG_ON_DESK },
          { at: 0.85, on: "right", to: MUG_BY_HANDLE },
          { at: 1.15, on: "right", to: MUG_BY_HANDLE, turn: [-15, 0, 0] },
          { at: 1.45, on: "right", to: MUG_BY_HANDLE, turn: [-60, 0, 0] },
          { at: 2.1, on: "right", to: MUG_BY_HANDLE, turn: [-115, 0, 0] },
          { at: 2.45, on: "right", to: MUG_BY_HANDLE, turn: [-35, 0, 0] },
          { at: 3, on: "right", to: MUG_BY_HANDLE, turn: [-35, 0, 0] },
          { at: 3.4, on: "right", to: MUG_OVER_MOUTH, turn: [-178, 0, 0] },
          { at: 4.75, on: "right", to: MUG_OVER_MOUTH, turn: [-178, 0, 0] },
          { at: 5.1, on: "right", to: MUG_BY_HANDLE },
          { at: 6.25, on: "right", to: MUG_BY_HANDLE },
          { at: 6.4, on: "set", to: MUG_ON_DESK },
          { at: 7.1, on: "set", to: MUG_ON_DESK },
          { at: 7.4, on: "set", to: MUG_ON_DESK, size: [0, 0, 0] },
        ],
      },
      drop: {
        parts: WATER_DROP,
        keys: [
          { at: 4.2, on: "right", to: [0.12, -0.05, -0.05], size: [0, 0, 0] },
          { at: 4.45, on: "right", to: [0.12, -0.07, -0.05], size: [1.1, 1.1, 1.1] },
          { at: 4.62, on: "head", to: [0, 0.23, 0.34], size: [1.2, 1.5, 1.2], by: "down" },
          { at: 4.7, on: "head", to: [0, 0.23, 0.34], size: [1.9, 1, 1] },
          { at: 5.9, on: "head", to: [0, 0.22, 0.34], size: [1.5, 1.2, 1] },
          { at: 6.2, on: "head", to: [0, 0.15, 0.34], size: [0, 0, 0] },
        ],
      },
    },
  },
  // He checks his teeth in the lens, very close, and gives himself a sparkling smile. It has been filming all the while.
  teethInLens: {
    during: "filmContent",
    spots: ["deskStool"],
    seconds: 7,
    clip: "teethInLens",
    faces: [
      { at: 0.4, face: "bored" },
      { at: 3.65, face: "smug" },
      { at: 4.55, face: "guilty" },
      { at: 5.3, face: "excited" },
    ],
    things: {
      glint: { parts: sparkle(0.2), keys: twinkles(3.82, "head", [-0.1, 0.16, 0.34], -50) },
      // The red light on the camera. It was on all along.
      red: {
        parts: [{ shape: "sphere", radius: 0.045, at: [0, 0, 0], color: "#FF3B30", glow: "#FF3B30" }],
        keys: [4.3, 4.7, 5.1].flatMap((at): CloudKey[] => [
          { at, on: "set", to: [-0.06, 1.13, 0.72], size: [0, 0, 0] },
          { at: at + 0.1, on: "set", to: [-0.06, 1.13, 0.72], by: "up" },
          { at: at + 0.22, on: "set", to: [-0.06, 1.13, 0.72] },
          { at: at + 0.34, on: "set", to: [-0.06, 1.13, 0.72], size: [0, 0, 0] },
        ]),
      },
    },
  },
  // One hair won't lie flat. He smooths it down, twice. Then there are three.
  hairWontLie: {
    during: "filmContent",
    spots: ["livingFilm"],
    seconds: 7.8,
    clip: "hairWontLie",
    faces: [
      { at: 0.4, face: "guilty" },
      { at: 1.2, face: "bored" },
      { at: 2.6, face: "smug" },
      { at: 3.2, face: "guilty" },
      { at: 3.7, face: "bored" },
      { at: 5.4, face: "smug" },
      { at: 5.95, face: "guilty" },
      { at: 6.6, face: "smug" },
    ],
    things: {
      hair: {
        parts: STRAY_HAIR,
        keys: [
          { ...hairAt(0.1, HAIR.up), size: [0, 0, 0] },
          hairAt(0.22, HAIR.up - 14, 1.4, "up"),
          hairAt(0.34, HAIR.up + 10, 0.85),
          hairAt(0.46, HAIR.up),
          hairAt(1.62, HAIR.up),
          hairAt(1.95, HAIR.flat, 0.85),
          hairAt(3.08, HAIR.flat, 0.85),
          hairAt(3.18, HAIR.up + 20, 1.45, "up"),
          hairAt(3.3, HAIR.up - 18, 0.85),
          hairAt(3.42, HAIR.up + 6, 1.1),
          hairAt(3.54, HAIR.up),
          hairAt(4.1, HAIR.up),
          hairAt(4.25, HAIR.flat, 0.85),
          hairAt(4.4, HAIR.flat + 50),
          hairAt(4.55, HAIR.flat, 0.85),
          hairAt(4.7, HAIR.flat + 40),
          hairAt(4.85, HAIR.flat, 0.85),
          hairAt(5.85, HAIR.flat, 0.85),
          hairAt(5.95, HAIR.up + 20, 1.45, "up"),
          hairAt(6.07, HAIR.up - 18, 0.85),
          hairAt(6.2, HAIR.up, 1.1),
          hairAt(7.4, HAIR.up),
          { ...hairAt(7.65, HAIR.up), size: [0, 0, 0] },
        ],
      },
      hair2: anotherHair(6.05, [0.03, 0.47, 0.05], 8),
      hair3: anotherHair(6.2, [-0.16, 0.43, 0.04], 38),
    },
  },
  // He slips on the wet floor, runs on the spot, saves it, and it was a dance all along.
  slipSave: {
    during: "deepClean",
    // Not in the living area or the bathroom: there his arms swing into Kimi.
    spots: ["cleanBedroom", "cleanKitchen"],
    seconds: 6.4,
    clip: "slipSave",
    holds: [MOP_GOES_WITH_HAND],
    faces: [
      { at: 0.62, face: "guilty" },
      { at: 2.9, face: "smug" },
      { at: 4.4, face: "guilty" },
      { at: 5.3, face: "bored" },
    ],
    things: {
      puddle: {
        parts: PUDDLE,
        keys: [
          { at: 0.05, on: "set", to: [0, 0.022, 0.16], size: [0, 0, 0] },
          { at: 0.35, on: "set", to: [0, 0.022, 0.16] },
          { at: 5.2, on: "set", to: [0, 0.022, 0.16] },
          { at: 6.1, on: "set", to: [0, 0.022, 0.16], size: [0, 0, 0] },
        ],
      },
      ...Object.fromEntries([0.8, 0.95, 1.1, 1.25, 1.4, 1.55, 1.7].map((at, i) => [`splash${i + 1}`, dropFlies(at, [i % 2 ? 0.12 : -0.12, 0.06, 0.2], [(i % 2 ? 1 : -1) * (0.45 + (i % 3) * 0.08), 0.05, 0.3 + (i % 3) * 0.12], 0.4)])),
      ta: { parts: sparkle(0.16, "#F2C14E"), keys: twinkles(3.1, "left", [0.06, 0.16, 0], 0) },
      da: { parts: sparkle(0.12, "#F2C14E"), keys: twinkles(3.4, "left", [-0.12, 0.2, 0.04], 0) },
    },
  },
  // He rubs one spot until he can see himself in it, admires himself, and steps on it.
  shinySpot: {
    during: "deepClean",
    spots: ["cleanKitchen", "cleanBathroom"],
    seconds: 8.2,
    clip: "shinySpot",
    holds: [MOP_GOES_WITH_HAND],
    faces: [
      { at: 1.7, face: "excited" },
      { at: 2.6, face: "smug" },
      { at: 5.1, face: "guilty" },
      { at: 7.2, face: "bored" },
    ],
    things: {
      spot: {
        parts: SHINY,
        keys: [
          { at: 0.4, on: "set", to: SPOT_HE_RUBS, size: [0, 0, 0] },
          { at: 1.5, on: "set", to: SPOT_HE_RUBS },
          { at: 7.5, on: "set", to: SPOT_HE_RUBS },
          { at: 8, on: "set", to: SPOT_HE_RUBS, size: [0, 0, 0] },
        ],
      },
      face: {
        parts: FACE_IN_FLOOR,
        keys: [
          { at: 1.9, on: "set", to: [SPOT_HE_RUBS[0], 0.021, SPOT_HE_RUBS[2]], size: [0, 0, 0] },
          { at: 2.3, on: "set", to: [SPOT_HE_RUBS[0], 0.021, SPOT_HE_RUBS[2]] },
          { at: 2.6, on: "set", to: [SPOT_HE_RUBS[0] + 0.01, 0.021, SPOT_HE_RUBS[2]], turn: [0, 12, 0] },
          { at: 3, on: "set", to: [SPOT_HE_RUBS[0] - 0.01, 0.021, SPOT_HE_RUBS[2]], turn: [0, -12, 0] },
          { at: 3.4, on: "set", to: [SPOT_HE_RUBS[0] + 0.01, 0.021, SPOT_HE_RUBS[2]], turn: [0, 12, 0] },
          { at: 4.1, on: "set", to: [SPOT_HE_RUBS[0], 0.021, SPOT_HE_RUBS[2]] },
          { at: 4.4, on: "set", to: [SPOT_HE_RUBS[0], 0.021, SPOT_HE_RUBS[2]], size: [0, 0, 0] },
        ],
      },
      shine1: { parts: sparkle(0.18), keys: twinkles(1.55, "set", [0.05, 0.16, 0.5], 10) },
      shine2: { parts: sparkle(0.13), keys: twinkles(1.8, "set", [-0.18, 0.13, 0.48], 10) },
      footprint: {
        parts: FOOTPRINT,
        keys: [
          { at: 4.92, on: "set", to: [-0.06, 0.022, 0.36] },
          { at: 7.5, on: "set", to: [-0.06, 0.022, 0.36] },
          { at: 8, on: "set", to: [-0.06, 0.022, 0.36], size: [0, 0, 0] },
        ],
      },
    },
  },
  // The soap is winning. It ends up on his head, and he's the only one who doesn't know.
  soapWins: {
    during: "shower",
    spots: ["shower"],
    seconds: 7.8,
    clip: "soapWins",
    faces: [
      { at: 0.6, face: "guilty" },
      { at: 2.1, face: "excited" },
      { at: 3.3, face: "guilty" },
      { at: 5.1, face: "bored" },
      { at: 6.1, face: "smug" },
      { at: 6.5, face: "guilty" },
      { at: 7.3, face: "bored" },
    ],
    things: {
      soap: {
        parts: SOAP,
        keys: [
          { at: 0.2, on: "set", to: [0, 1.05, 0.46], size: [0, 0, 0] },
          { at: 0.4, on: "set", to: [0, 1.06, 0.46] },
          { at: 0.6, on: "set", to: [0, 1.11, 0.46], size: [0.85, 1.15, 1] },
          { at: 0.85, on: "set", to: [0.2, 1.62, 0.42], turn: [0, 0, -160], by: "up" },
          { at: 1.12, on: "left", to: [-0.02, 0.06, 0.02], turn: [0, 0, -360], by: "down" },
          { at: 1.28, on: "left", to: [-0.02, 0.06, 0.02], turn: [0, 0, -360], size: [0.85, 1.15, 1] },
          { at: 1.54, on: "set", to: [0, 1.66, 0.42], turn: [0, 0, -180], by: "up" },
          { at: 1.78, on: "right", to: [0.02, 0.06, 0.02], by: "down" },
          { at: 1.94, on: "right", to: [0.02, 0.06, 0.02], size: [0.85, 1.15, 1] },
          { at: 2.45, on: "set", to: [-0.04, 1.95, 0.3], turn: [0, 0, 300], by: "up" },
          { at: 2.6, on: "set", to: [-0.03, 1.95, 0.26], turn: [0, 0, 330] },
          { at: 2.98, on: "head", to: [0, 0.52, 0.02], turn: [0, 0, 360], by: "down" },
          { at: 3.06, on: "head", to: [0, 0.51, 0.02], turn: [0, 0, 360], size: [1.25, 0.65, 1.2] },
          { at: 3.18, on: "head", to: [0, 0.52, 0.02], turn: [0, 0, 360] },
          { at: 5.5, on: "head", to: [0, 0.52, 0.02], turn: [0, 0, 360] },
          { at: 5.75, on: "head", to: [0, 0.46, 0.19], turn: [40, 0, 360] },
          { at: 5.95, on: "head", to: [0, 0.29, 0.31], turn: [80, 0, 360], by: "down" },
          { at: 6.16, on: "set", to: [0, 1.0, 0.46], turn: [0, 0, 360], by: "down" },
          { at: 6.45, on: "set", to: [0, 1.06, 0.46], turn: [0, 0, 360], size: [0.85, 1.15, 1] },
          { at: 6.85, on: "set", to: [-0.5, 2.3, 0.6], turn: [0, 0, 620], by: "up" },
          { at: 6.95, on: "set", to: [-0.6, 2.35, 0.62], turn: [0, 0, 660], size: [0, 0, 0] },
        ],
      },
    },
  },
  // He shakes himself dry like a dog, and ends up twice as fluffy. The water is still on.
  dogShake: {
    during: "shower",
    spots: ["shower"],
    seconds: 6.6,
    clip: "dogShake",
    faces: [
      { at: 0.4, face: "bored" },
      { at: 2.5, face: "guilty" },
      { at: 3.2, face: "excited" },
      { at: 3.9, face: "smug" },
      { at: 5.4, face: "bored" },
    ],
    things: {
      ...dropsOffHim(),
      fluffyHead: { parts: FLUFFY_HEAD, keys: fluffsUp("head", [0, 0.24, -0.05]) },
      fluffyBelly: { parts: FLUFFY_BELLY, keys: fluffsUp("set", [0, 0.86, 0]) },
    },
  },
  // He sits down on his box for a moment. It gives way very slowly.
  boxGivesWay: {
    during: "movingOut",
    spots: ["packBedroom"],
    seconds: 9.4,
    clip: "boxGivesWay",
    holds: [],
    faces: [
      { at: 2.9, face: "smug" },
      { at: 3.85, face: "guilty" },
      { at: 5.8, face: "bored" },
    ],
    things: {
      box: {
        parts: BOX_HE_SITS_ON,
        keys: [
          { at: 0, ...BOX_AS_CARRIED },
          { at: 0.3, on: "set", to: [0.111, 0.74, 0.446], turn: [0, 14, 0] },
          { at: 0.5, on: "set", to: [0.308, 0.6, 0.394], turn: [0, 38, 0] },
          boxPressed(0.95, 1),
          boxPressed(2.9, 1),
          boxPressed(3, 0.94),
          boxPressed(3.75, 0.94),
          boxPressed(3.85, 0.8),
          boxPressed(4.4, 0.8),
          boxPressed(4.7, 0.66),
          boxPressed(5, 0.5),
          boxPressed(5.5, 0.26),
          boxPressed(6.45, 0.24),
          boxPressed(6.75, 0.4),
          boxPressed(6.95, 1.15, "up"),
          boxPressed(7.08, 0.92),
          boxPressed(7.2, 1),
          boxPressed(8.3, 1),
          { at: 8.8, on: "set", to: [0.294, 0.66, 0.405], turn: [0, 36, 0] },
          { at: 9.1, on: "set", to: [0.08, 0.82, 0.453], turn: [0, 10, 0] },
          { at: 9.4, ...BOX_AS_CARRIED },
        ],
      },
    },
  },
  // He puts the box over his head. If nobody can see him, he doesn't have to move out.
  hidesInBox: {
    during: "movingOut",
    spots: ["packBedroom"],
    seconds: 8.6,
    clip: "hidesInBox",
    holds: [],
    faces: [
      { at: 0.2, face: "bored" },
      { at: 3.4, face: "guilty" },
      { at: 6.9, face: "bored" },
    ],
    things: {
      box: {
        parts: BOX_WITHOUT_BOTTOM,
        keys: [
          { at: 0, ...BOX_AS_CARRIED },
          { at: 0.3, on: "set", to: [0, 0.88, 0.44] },
          { at: 0.6, on: "set", to: [0, 1.28, 0.36], size: [1.2, 1.2, 1.3] },
          { at: 0.85, on: "set", to: [0, 1.52, 0.18], size: [1.5, 1.6, 1.7] },
          { at: 1, on: "set", to: [0, 1.5, 0.12], size: [1.5, 1.6, 1.7] },
          { at: 1.35, ...OVER_HIS_HEAD },
          { at: 3.45, ...OVER_HIS_HEAD },
          { at: 3.7, ...OVER_HIS_HEAD, to: [0, 1.4, 0.07], turn: [-12, 0, 0] },
          { at: 4.5, ...OVER_HIS_HEAD, to: [0, 1.4, 0.07], turn: [-12, 0, 0] },
          { at: 4.68, ...OVER_HIS_HEAD },
          { at: 4.9, ...OVER_HIS_HEAD },
          { at: 5.1, ...OVER_HIS_HEAD, turn: [0, 18, 0] },
          { at: 5.35, ...OVER_HIS_HEAD, turn: [0, -18, 0] },
          { at: 5.6, ...OVER_HIS_HEAD, turn: [0, 18, 0] },
          { at: 5.85, ...OVER_HIS_HEAD, turn: [0, -18, 0] },
          { at: 6.1, ...OVER_HIS_HEAD },
          { at: 6.5, ...OVER_HIS_HEAD },
          { at: 6.85, on: "set", to: [0, 1.5, 0.12], size: [1.5, 1.6, 1.7] },
          { at: 7.1, on: "set", to: [0, 1.46, 0.24], size: [1.4, 1.45, 1.5] },
          { at: 7.5, on: "set", to: [0, 1.0, 0.42], size: [1.1, 1.1, 1.1] },
          { at: 7.9, on: "set", to: [0, 0.84, 0.43] },
          { at: 8.2, on: "set", to: [0, 0.82, 0.42] },
          { at: 8.6, ...BOX_AS_CARRIED },
        ],
      },
    },
  },
};

/** One of Kimi's gags inside what she's already doing. */
export interface KimiActionGag {
  /** What she has to be doing for it. */
  readonly during: KimiActionName;
  /** Only while he's doing one of these ("copies what he's doing" has a version for each kind). Left out: whatever he does. */
  readonly whileHe?: readonly MandoActionName[];
  readonly seconds: number;
  /** What she does: the action's own place, with another gesture and, if need be, something else in her paws. */
  readonly gesture: KimiGestureName;
  /** What she has with her during it (null: nothing). Left out: what the action has her hold. */
  readonly holds?: KimiHoldName | null;
  /** How far she's turned from facing him during it, in degrees, if it isn't as the action has her. */
  readonly turned?: number;
  /** The gesture's `reach` takes her straight down, until her feet touch whatever is under her (the floor, the couch, the island). */
  readonly reaches?: "below";
  /** Things that are only there during it: their shapes, and where each is when, as in the cloud (`KimiThingMoment`). */
  readonly things?: Readonly<Record<string, { readonly parts: readonly Part[]; readonly keys: readonly KimiThingMoment[] }>>;
  /** What his head does meanwhile: a look away, a nod. */
  readonly hisHead?: readonly GazeMove[];
  /** Which part of the action she has to be at for it (0 = the first, as its `stages` say). Left out: any. */
  readonly part?: number;
  /** A place of its own close by, where she goes for it, and back after. Left out: she stays where she is, and doesn't hop about. */
  readonly at?: KimiSpotName;
  /** What changes as the gag goes on, in order. Once it's over, all is as the action has it. */
  readonly steps?: readonly KimiGagStep[];
}

/**
 * One step of a gag of hers, from `after` seconds into it until the next one.
 * What's left out is as the gag has it, or else the action: a step doesn't
 * carry over from the one before.
 * - `holds`: what she has with her (null: nothing);
 * - `shows`: what of her work lies there, instead of what the action has lying there;
 * - `effects`: the particles she lets out, instead of the action's;
 * - `ringLight`: whether she has the ring light on;
 * - `takes`: the thing of his she has in her paws for now, so it doesn't lie in its place too.
 */
export interface KimiGagStep {
  readonly after: number;
  readonly holds?: KimiHoldName | null;
  readonly shows?: readonly KimiThingName[];
  readonly effects?: readonly EffectName[];
  readonly ringLight?: boolean;
  readonly takes?: "controller" | "phone";
}
/** Smoke, as she breathes it: lilac-grey, with enough light of its own to show against the walls. */
const SMOKE = { color: "#B7AECF", glow: "#4A4264" };
/** A loose ball of smoke about as big as her head, for each wing. */
const SMOKE_POM: readonly Part[] = [
  [0, 0, 0, 0.075], [0.055, 0.03, 0.02, 0.05], [-0.05, 0.035, 0.01, 0.052], [0.01, 0.065, -0.02, 0.048], [0.035, -0.045, 0.02, 0.05], [-0.04, -0.04, 0.02, 0.05], [0, 0, 0.06, 0.05],
].map(([x, y, z, radius]): Part => ({ shape: "sphere", radius: radius!, at: [x!, y!, z!], color: "#E9A9D0", glow: "#5E2F4C" }));

/** Where the list ends as she usually holds it, measured from her place (her pose, and where in her paws it hangs). */
const LIST_END: Vec3 = [FAILURES_POSE.side, FAILURES_POSE.up + 0.1 - 0.63, FAILURES_POSE.forward + 0.13];
/** How far below her place the floor is when he's standing, and how far the list rolls out over it, in metres. */
const FLOOR_UNDER_HER = -1.035;
const LIST_ROLLS = 1.25;
/** Over the curl at the end of her list as it usually hangs, and right in front of it: the rest of it begins there, so the curl doesn't show halfway down. */
const LIST_GOES_ON: Vec3 = [LIST_END[0] + 0.048 * Math.sin(degrees(35)), LIST_END[1] + 0.07, LIST_END[2] + 0.048 * Math.cos(degrees(35))];

/** Three little stars going round her head: she has had enough light for today. */
const DIZZY_STARS: readonly Part[] = [0, 120, 240].map((turn): Part => ({ shape: "sphere", radius: 0.034, at: [0.19 * Math.cos(degrees(turn)), 0, 0.19 * Math.sin(degrees(turn))], color: "#FFC928", glow: "#C98F10" }));
/** Where her one firework goes off. */
const SPARK_GOES_OFF: Vec3 = [0.5, 0.8, 0.1];
/** A little firework: eight rays round a bright middle, red and yellow in turn. */
const SPARK: readonly Part[] = [
  { shape: "sphere", radius: 0.04, at: [0, 0, 0], color: "#FFF6D0", glow: "#FFE27A" },
  ...[0, 45, 90, 135, 180, 225, 270, 315].map((turn, index): Part => ({ shape: "capsule", radius: 0.017, length: 0.06, at: [-0.11 * Math.sin(degrees(turn)), 0.11 * Math.cos(degrees(turn)), 0], turn: [0, 0, turn], ...(index % 2 ? { color: "#FF4D4D", glow: "#A82020" } : { color: "#FFC928", glow: "#C98A1E" }) })),
];

/** Her gags while she works on him: waiting, talking, praising, guilt and his failures. */
const KIMI_PERSUADING_GAGS: Readonly<Record<string, KimiActionGag>> = {
  // --- Waiting ---
  sinksBored: { during: "wait", seconds: 7.8, gesture: "sinksBored", turned: 90, reaches: "below" },
  copiesGaming: {
    during: "wait", whileHe: ["gamingMarathon"], seconds: 6.4, gesture: "copiesGaming", turned: 115,
    things: { tinyController: { parts: PROPS.controller.parts, keys: [
      { at: 0, on: "her", to: [0, 0.12, 0.15], turn: [40, 0, 0], size: [0, 0, 0] },
      { at: 0.25, on: "her", to: [0, 0.12, 0.15], turn: [40, 0, 0], size: [0.75, 0.75, 0.75] },
      { at: 4.6, on: "her", to: [0, 0.12, 0.15], turn: [40, 0, 0], size: [0.75, 0.75, 0.75] },
      { at: 4.75, on: "her", to: [0, 0.12, 0.15], turn: [40, 0, 0], size: [0, 0, 0] },
    ] } },
  },
  copiesPhone: {
    during: "wait", whileHe: ["scrollPhone", "checkFollowerStats"], seconds: 6.6, gesture: "copiesPhone", turned: 152,
    things: { tinyPhone: { parts: [
      // Like his: its screen, a little bigger than the rest, glows round the edge to us.
      { shape: "box", size: [0.12, 0.2, 0.022], round: 0.01, at: [0, 0, 0], color: GADGET },
      { shape: "box", size: [0.14, 0.22, 0.012], round: 0.006, at: [0, 0, -0.012], color: "#7FC6F2", glow: "#4E8FB8" },
    ], keys: [
      { at: 0.1, on: "her", to: [0, 0.17, 0.09], turn: [-35, 0, 0], size: [0, 0, 0] },
      { at: 0.4, on: "her", to: [0, 0.17, 0.09], turn: [-35, 0, 0], size: [0.8, 0.8, 0.8] },
      { at: 4.8, on: "her", to: [0, 0.17, 0.09], turn: [-35, 0, 0], size: [0.8, 0.8, 0.8] },
      { at: 4.95, on: "her", to: [0, 0.17, 0.12], turn: [-35, 0, 0], size: [0, 0, 0] },
    ] } },
  },
  copiesNap: { during: "wait", whileHe: ["sleep", "nap"], seconds: 6.6, gesture: "copiesNap", turned: 0 },
  smokeRing: {
    during: "wait", seconds: 7.4, gesture: "smokeRing", turned: 122,
    things: { ring: { parts: [{ shape: "torus", radius: 0.27, tube: 0.05, at: [0, 0, 0], ...SMOKE }], keys: [
      { at: 0.95, on: "place", to: [0.08, 0.28, 0.2], size: [0.1, 0.1, 0.4] },
      { at: 2, on: "place", to: [0.08, 0.22, 0.45], size: [1, 1, 1], by: "up" },
      { at: 2.75, on: "place", to: [0.08, 0.22, 0.47], size: [1.05, 1.05, 1] },
      { at: 3.5, on: "place", to: [0.08, 0.3, 0.5], size: [1.5, 1.5, 0.1] },
      { at: 3.6, on: "place", to: [0.08, 0.3, 0.5], size: [0, 0, 0] },
    ] } },
  },
  // --- Talking ---
  flameCough: {
    during: "talkToMando", seconds: 6.9, gesture: "flameCough", turned: 165, steps: [{ after: 0, effects: [] }],
    things: { flame: { parts: [
      { shape: "sphere", radius: 0.06, stretch: [1, 1, 1.3], at: [0, 0, 0.04], color: "#FFD45C", glow: "#C98A1E" },
      { shape: "sphere", radius: 0.085, stretch: [1, 1, 1.3], at: [0, 0.01, 0.15], color: "#FF8A3D", glow: "#B4501A" },
      { shape: "sphere", radius: 0.06, stretch: [0.9, 0.9, 1.4], at: [0, 0.03, 0.27], color: "#FF8A3D", glow: "#B4501A" },
      { shape: "sphere", radius: 0.032, stretch: [0.9, 0.9, 1.5], at: [0, 0.045, 0.36], color: "#FF6A3D", glow: "#B4501A" },
    ], keys: [
      { at: 1.95, on: "her", to: [0, 0.29, 0.15], size: [0.2, 0.2, 0.1] },
      { at: 2.05, on: "her", to: [0, 0.29, 0.15], size: [1.2, 1.2, 1.1] },
      { at: 2.35, on: "her", to: [0, 0.29, 0.17], size: [1.05, 1.05, 1.3] },
      { at: 2.6, on: "her", to: [0, 0.31, 0.24], size: [0, 0, 0] },
    ] }, lastPuff: { parts: [[0, 0, 0, 0.05], [0.04, 0.025, 0, 0.036], [-0.036, 0.03, 0.01, 0.034]].map(([x, y, z, radius]): Part => ({ shape: "sphere", radius: radius!, at: [x!, y!, z!], ...SMOKE })), keys: [
      { at: 4.9, on: "her", to: [0.04, 0.29, 0.15], size: [0.1, 0.1, 0.1] },
      { at: 5.4, on: "her", to: [0.12, 0.42, 0.18], size: [1.2, 1.2, 1.2], by: "up" },
      { at: 6.4, on: "her", to: [0.17, 0.62, 0.18], size: [1.5, 1.5, 1.5] },
      { at: 6.7, on: "her", to: [0.18, 0.66, 0.18], size: [0, 0, 0] },
    ] } },
  },
  otherSide: {
    during: "talkToMando", whileHe: ["watchTv", "scrollPhone", "gamingMarathon", "cookMeal", "doDishes", "checkFollowerStats", "eatFromFridge", "eatInstantNoodles"], seconds: 8.6, gesture: "otherSide", turned: 126, steps: [{ after: 0, effects: [] }],
    hisHead: [
      { part: "turn", by: -45, shape: "hold", lasts: 3.3, snap: 0.4, after: 0.6 },
      { part: "turn", by: -45, shape: "hold", lasts: 2, snap: 0.4, after: 6.3 },
    ],
  },
  tipsOver: { during: "talkToMando", seconds: 7.4, gesture: "tipsOver", turned: 126, steps: [{ after: 0, effects: [] }] },
  // --- Praising ---
  pomPoms: {
    during: "encourageOrPraise", seconds: 6.8, gesture: "pomPoms", turned: 126, steps: [{ after: 0, effects: [] }],
    things: Object.fromEntries((["leftWing", "rightWing"] as const).map((on) => [on, { parts: SMOKE_POM, keys: [
      { at: 0.3, on, to: [0, 0, 0], size: [0, 0, 0] },
      { at: 0.7, on, to: [0, 0, 0], size: [1, 1, 1] },
      { at: 6.2, on, to: [0, 0, 0], size: [1, 1, 1] },
      { at: 6.4, on, to: [0, 0, 0], size: [1.4, 1.4, 1.4] },
      { at: 6.5, on, to: [0, 0, 0], size: [0, 0, 0] },
    ] }])),
  },
  dizzyLoop: {
    during: "encourageOrPraise", seconds: 7.5, gesture: "dizzyLoop", turned: 126, steps: [{ after: 0, effects: [] }],
    // Stars go round her head until she has found her feet.
    things: { dizzyStars: { parts: DIZZY_STARS, keys: [
      { at: 1.85, on: "her", to: [0, 0.48, 0], size: [0, 0, 0] },
      { at: 2, on: "her", to: [0, 0.48, 0], turn: [8, 60, 0], size: [1.25, 1.25, 1.25], by: "evenly" },
      ...[1, 2, 3, 4, 5, 6].map((third): KimiThingMoment => ({ at: 2 + third * 0.33, on: "her", to: [0, 0.48, 0], turn: [third % 2 ? -8 : 8, 60 + third * 150, 0], size: [1.25, 1.25, 1.25], by: "evenly" })),
      { at: 4.2, on: "her", to: [0, 0.62, 0], turn: [8, 1060, 0], size: [0, 0, 0], by: "evenly" },
    ] } },
  },
  oneSpark: {
    during: "encourageOrPraise", seconds: 7, gesture: "oneSpark", turned: 126,
    steps: [{ after: 0, effects: [] }, { after: 1.45, effects: ["gagSparks"] }, { after: 2, effects: [] }],
    things: {
      // Up from her and out to the side away from him, where there's nothing behind it but the floor, with a tail of sparks; and it goes off, once. She goes on showing where it was.
      rocket: { parts: [{ shape: "sphere", radius: 0.04, at: [0, 0, 0], color: "#FFD23F", glow: "#E0A010" }], keys: [
        { at: 2.1, on: "place", to: [0.16, 0.55, 0.1], size: [0.6, 0.6, 0.6] },
        { at: 2.7, on: "place", to: SPARK_GOES_OFF, by: "up" },
        { at: 2.71, on: "place", to: SPARK_GOES_OFF, size: [0, 0, 0], by: "jump" },
      ] },
      ...Object.fromEntries([0.15, 0.35, 0.55, 0.75].map((share, index) => {
        // Left behind on the rocket's way, each a little after it has gone by.
        const at = 2.1 + share * 0.6;
        const up = 1 - (1 - share) ** 2;
        const to = vec3(0.16 + (SPARK_GOES_OFF[0] - 0.16) * share, 0.55 + (SPARK_GOES_OFF[1] - 0.55) * up, 0.1);
        return [`tail${index}`, { parts: [{ shape: "sphere", radius: 0.026, at: [0, 0, 0], color: "#FF6A2B", glow: "#B4501A" }], keys: [
          { at, on: "place" as const, to },
          { at: at + 0.6, on: "place" as const, to: vec3(to[0], to[1] - 0.08, to[2]), size: vec3(0, 0, 0) },
        ] }];
      })),
      spark: { parts: SPARK, keys: [
        { at: 2.7, on: "place", to: SPARK_GOES_OFF, size: [0.2, 0.2, 0.2] },
        { at: 2.82, on: "place", to: SPARK_GOES_OFF, size: [1.4, 1.4, 1.4], by: "up" },
        { at: 3, on: "place", to: SPARK_GOES_OFF },
        { at: 3.7, on: "place", to: [SPARK_GOES_OFF[0], SPARK_GOES_OFF[1] - 0.05, SPARK_GOES_OFF[2]], size: [0.9, 0.9, 0.9], turn: [0, 0, 25] },
        { at: 3.95, on: "place", to: [SPARK_GOES_OFF[0], SPARK_GOES_OFF[1] - 0.1, SPARK_GOES_OFF[2]], size: [0, 0, 0], turn: [0, 0, 40] },
      ] },
    },
  },
  // --- Making him feel guilty ---
  faints: { during: "guiltTrip", seconds: 7.2, gesture: "faints", turned: 36, steps: [{ after: 0, effects: [] }] },
  ownRain: {
    during: "guiltTrip", seconds: 8, gesture: "ownRain", turned: 126,
    // It only rains on her under the cloud: not while she's out from under it.
    steps: [{ after: 0, effects: [] }, { after: 1.4, effects: ["gloomRain"] }, { after: 2.8, effects: [] }, { after: 4.6, effects: ["gloomRain"] }, { after: 6.9, effects: [] }],
    things: { rainCloud: { parts: [[-0.13, 0, 0, 0.09], [0, 0.04, 0, 0.12], [0.13, 0.005, 0, 0.095], [0.05, -0.02, 0.06, 0.08], [-0.06, -0.02, 0.06, 0.08]].map(([x, y, z, radius]): Part => ({ shape: "sphere", radius: radius!, at: [x!, y!, z!], color: "#8E88A6", glow: "#2A2638" })), keys: [
      { at: 0.5, on: "place", to: [0, 0.4, 0.05], size: [0.1, 0.1, 0.1] },
      { at: 1.1, on: "place", to: [0, 0.62, 0], size: [1, 1, 1], by: "up" },
      { at: 4, on: "place", to: [0, 0.52, 0], size: [1, 1, 1] },
      { at: 4.8, on: "place", to: [0.4, 0.52, 0], size: [1, 1, 1] },
      { at: 7, on: "place", to: [0.38, 0.52, 0], size: [1, 1, 1] },
      { at: 7.6, on: "place", to: [0.2, 0.7, 0], size: [0, 0, 0] },
    ] } },
  },
  sulksAway: { during: "guiltTrip", seconds: 7.8, gesture: "sulksAway", turned: 216, steps: [{ after: 0, effects: [] }] },
  // --- His failures ---
  // Only where he stands and the floor before her is clear: its moments say how far down the floor is (see `roomFor`).
  listRollsOff: {
    during: "bringUpPastFailures", seconds: 6.9, gesture: "listRollsOff",
    things: {
      // What comes after the end of the list as it usually hangs, down to the floor.
      longerList: { parts: [
        { shape: "box", size: [0.27, 1, 0.014], round: 0.006, at: [0, -0.5, 0], color: PAPER.white, glow: PAPER.whiteGlow },
        // It's drawn a metre long and squeezed to about half that, so its crosses are twice as tall.
        ...[-0.12, -0.37, -0.62, -0.87].flatMap((y): Part[] => [40, -40].map((turn): Part => ({ shape: "box", size: [0.034, 0.17, 0.012], round: 0.005, at: [-0.06, y, 0.009], turn: [0, 0, turn], color: "#E23B3B", glow: "#5A1010" }))),
      ], keys: [
        { at: 0.6, on: "place", to: LIST_GOES_ON, turn: [0, 35, 0], size: [1, 0.02, 1] },
        { at: 1, on: "place", to: LIST_GOES_ON, turn: [0, 35, 0], size: [1, LIST_GOES_ON[1] - FLOOR_UNDER_HER, 1], by: "down" },
        { at: 6.1, on: "place", to: LIST_GOES_ON, turn: [0, 35, 0], size: [1, LIST_GOES_ON[1] - FLOOR_UNDER_HER, 1] },
        { at: 6.6, on: "place", to: LIST_GOES_ON, turn: [0, 35, 0], size: [1, 0.001, 1] },
      ] },
      // And on across the floor, with more crosses on it.
      listOnFloor: { parts: [
        { shape: "box", size: [0.27, 0.014, 1], round: 0.006, at: [0, 0.007, 0.5], color: PAPER.white, glow: PAPER.whiteGlow },
        ...[0.15, 0.32, 0.49, 0.66, 0.83].flatMap((z): Part[] => [45, -45].map((turn): Part => ({ shape: "box", size: [0.1, 0.012, 0.03], round: 0.005, at: [-0.05, 0.012, z], turn: [0, turn, 0], color: "#E23B3B", glow: "#5A1010" }))),
      ], keys: [
        { at: 1, on: "place", to: [LIST_GOES_ON[0], FLOOR_UNDER_HER, LIST_GOES_ON[2]], turn: [0, 35, 0], size: [1, 1, 0.01] },
        { at: 2.6, on: "place", to: [LIST_GOES_ON[0], FLOOR_UNDER_HER, LIST_GOES_ON[2]], turn: [0, 35, 0], size: [1, 1, LIST_ROLLS], by: "up" },
        { at: 5.2, on: "place", to: [LIST_GOES_ON[0], FLOOR_UNDER_HER, LIST_GOES_ON[2]], turn: [0, 35, 0], size: [1, 1, LIST_ROLLS] },
        { at: 6.1, on: "place", to: [LIST_GOES_ON[0], FLOOR_UNDER_HER, LIST_GOES_ON[2]], turn: [0, 35, 0], size: [1, 1, 0.001] },
      ] },
      listRoll: { parts: [{ shape: "capsule", radius: 0.05, length: 0.19, at: [0, 0, 0], turn: [0, 0, 90], color: PAPER.white, glow: PAPER.whiteGlow }], keys: [
        { at: 0.6, on: "place", to: LIST_GOES_ON, turn: [0, 35, 0], size: [1, 1, 1] },
        { at: 1, on: "place", to: [LIST_GOES_ON[0], FLOOR_UNDER_HER + 0.05, LIST_GOES_ON[2]], turn: [0, 35, 0], by: "down" },
        { at: 2.6, on: "place", to: [LIST_GOES_ON[0] + LIST_ROLLS * Math.sin(degrees(35)), FLOOR_UNDER_HER + 0.05, LIST_GOES_ON[2] + LIST_ROLLS * Math.cos(degrees(35))], turn: [0, 35, 0], by: "up" },
        { at: 5.2, on: "place", to: [LIST_GOES_ON[0] + LIST_ROLLS * Math.sin(degrees(35)), FLOOR_UNDER_HER + 0.05, LIST_GOES_ON[2] + LIST_ROLLS * Math.cos(degrees(35))], turn: [0, 35, 0] },
        { at: 6.1, on: "place", to: [LIST_GOES_ON[0], FLOOR_UNDER_HER + 0.05, LIST_GOES_ON[2]], turn: [0, 35, 0] },
        { at: 6.6, on: "place", to: LIST_GOES_ON, turn: [0, 35, 0] },
        { at: 6.65, on: "place", to: LIST_GOES_ON, turn: [0, 35, 0], size: [0, 0, 0] },
      ] },
    },
  },
  nextPage: {
    during: "bringUpPastFailures", seconds: 6.6, gesture: "nextPage",
    // Each page lies on the list until it flies: up, away from him, tumbling.
    things: Object.fromEntries([1.4, 3.3, 3.95, 4.35, 4.75].map((at, page) => [`page${page}`, { parts: FAILURE_LIST, keys: [
      { at: at - 0.15, on: "her", to: [0, 0.1, 0.145], turn: [0, 35, 0] },
      { at: at + 0.35, on: "her", to: [0.4, 0.5, 0.2], turn: [-60, 35, 110], size: [0.9, 0.9, 0.9], by: "up" },
      { at: at + 0.9, on: "her", to: [0.75, 0.1, 0.15], turn: [-200, 35, 260], size: [0.05, 0.05, 0.05], by: "down" },
      { at: at + 0.95, on: "her", to: [0.75, 0.1, 0.15], size: [0, 0, 0] },
    ] }])),
  },
  oneMoreThing: {
    during: "bringUpPastFailures", seconds: 7.2, gesture: "oneMoreThing",
    // She rolls the list up before she goes anywhere, and takes it out again once she's back.
    steps: [{ after: 0 }, { after: 0.7, holds: null }, { after: 4.3, holds: "failureList" }],
  },
};
// --- The little things in those gags ---
/** The note she has written, held up for a look, and the red cross she puts through it. */
const NOTE_SHEET: readonly Part[] = [
  { shape: "box", size: [0.34, 0.26, 0.014], round: 0.006, at: [0, 0, 0], color: PAPER.white, glow: PAPER.whiteGlow },
  ...([[0.07, 0.24, 0], [0.01, 0.16, -0.04], [-0.05, 0.24, 0]] as const).map(([y, long, x]): Part => ({ shape: "box", size: [long, 0.028, 0.01], round: 0.004, at: [x, y, 0.007], color: PAPER.blue })),
  { shape: "sphere", radius: 0.024, stretch: [1, 1, 0.3], at: [0.1, 0.01, 0.007], color: PAPER.blue },
];
const NOTE_CROSS: readonly Part[] = [40, -40].map((turn): Part => ({ shape: "capsule", radius: 0.02, length: 0.3, at: [0, 0, 0.018], turn: [0, 0, 90 + turn], color: "#E23B3B", glow: "#5A1010" }));
/** Where the note is all through `writesItAgain`: up over her head to be read, down on the table to be written on, and the same again. */
const NOTE_UP: Vec3 = [0, 0.62, 0.06];
const NOTE_DOWN: Vec3 = [0, -0.115, 0.152];
const FLAT: Vec3 = [-90, 0, 0];
const noteAt = (at: number, up: boolean, by?: KimiThingMoment["by"], size = 1): KimiThingMoment => ({ at, on: up ? "her" : "place", to: up ? NOTE_UP : NOTE_DOWN, turn: up ? [-14, 0, 0] : FLAT, size: [size, size, size], by });

/** His pizza shirt by itself, flat, as it flies from the pile to her and back. */
const LOOSE_SHIRT: readonly Part[] = [...WORK_TOP, workSleeve(1), workSleeve(-1)].map((part): Part => ({ ...part, at: [part.at[0], part.at[1] - 0.11, part.at[2]] }));
/** Where that lies on the pile, from `besideClothes`, and how it's turned there. */
const SHIRT_ON_PILE: Omit<KimiThingMoment, "at"> = { on: "place", to: [-0.57, 0.01, 0.27], turn: [0, -96, 0] };

/** The shoulders his sleeves turn about as she folds them in, on the pile by the door, seen from `behindClothes`. */
const SHOULDER: Vec3 = [0.13, 0.11, -0.1];
const PILE_FROM_BEHIND: Vec3 = [-0.02, -0.3, 0.4];
/** A sleeve lying out, or folded in over the shirt. */
const sleeveAt = (side: number, at: number, out: boolean, by?: KimiThingMoment["by"]): KimiThingMoment => ({
  at,
  on: "place",
  to: [PILE_FROM_BEHIND[0] + side * SHOULDER[0], PILE_FROM_BEHIND[1] + SHOULDER[1] + (out ? 0 : 0.055), PILE_FROM_BEHIND[2] + SHOULDER[2]],
  turn: out ? [0, 0, 0] : [0, side * 205, side * 16],
  by,
});

/** The meal's blue lid, from `onTheLid`: shut, or with her, or down crooked on the box by so many degrees. */
const LID: readonly Part[] = [{ shape: "box", size: [0.32, 0.045, 0.22], round: 0.018, at: [0, 0, 0], color: KIMI_COLORS.body }];
const LID_SHUT: Vec3 = [0, -0.045, 0];
const lidDown = (at: number, crooked: number, by?: KimiThingMoment["by"]): KimiThingMoment => ({ at, on: "place", to: [0, LID_SHUT[1] + crooked * 0.0028, 0], turn: [0, -21, crooked], by });
const lidWithHer = (at: number, tilt: number): KimiThingMoment => ({ at, on: "her", to: [0, 0.1, 0.23], turn: [-14, 0, tilt] });

/** Toast: what her sneeze leaves on the meal, for a moment. */
const TOASTED: readonly Part[] = [
  { shape: "sphere", radius: 0.078, stretch: [1, 0.6, 1], at: [-0.07, 0.102, 0], color: "#4A2F22" },
  { shape: "sphere", radius: 0.068, stretch: [1, 0.7, 1], at: [0.05, 0.102, 0.03], color: "#3A2C24" },
  { shape: "sphere", radius: 0.053, at: [0.08, 0.102, -0.04], color: "#5A3523" },
];
/** A shaker of salt, in her right paw, upside down. */
const SHAKER: readonly Part[] = [
  { shape: "cylinder", radius: 0.045, height: 0.11, at: [0, 0, 0], color: "#FFF6E8" },
  { shape: "sphere", radius: 0.047, stretch: [1, 0.7, 1], at: [0, -0.06, 0], color: METAL },
];

/** Her idea: a flame over her head with rays round it, as a light bulb has in a comic. */
const IDEA_FLAME: readonly Part[] = [
  { shape: "sphere", radius: 0.085, at: [0, 0, 0], color: "#FF8A3D", glow: "#FF8A3D" },
  { shape: "sphere", radius: 0.05, stretch: [1, 1.9, 1], at: [0.01, 0.08, 0], color: "#FF8A3D", glow: "#FF8A3D" },
  { shape: "sphere", radius: 0.055, stretch: [1, 1.2, 1], at: [0, 0, 0.045], color: "#FFD45C", glow: "#FFD45C" },
  ...[-115, -62, 62, 115].map((turn): Part => ({ shape: "capsule", radius: 0.016, length: 0.07, at: [-0.185 * Math.sin(degrees(turn)), 0.02 + 0.185 * Math.cos(degrees(turn)), 0], turn: [0, 0, turn], color: "#FFD45C", glow: "#FFD45C" })),
];
/** What the camera sees, in a little frame over it: and in it, her own face. */
const CAMERA_PICTURE: readonly Part[] = [
  { shape: "box", size: [0.5, 0.4, 0.02], round: 0.02, at: [0, 0, 0], color: GADGET },
  { shape: "box", size: [0.45, 0.35, 0.012], round: 0.01, at: [0, 0, 0.008], color: "#FFE9C9", glow: "#6B5F4C" },
  { shape: "sphere", radius: 0.017, at: [0.19, 0.14, 0.016], color: "#FF3B30", glow: "#FF3B30" },
];
const HER_FACE: readonly Part[] = [
  { shape: "sphere", radius: 0.1, stretch: [1.1, 1, 0.2], at: [0, 0, 0], color: KIMI_COLORS.body },
  { shape: "sphere", radius: 0.055, stretch: [1.3, 0.8, 0.3], at: [0, -0.035, 0.016], color: KIMI_COLORS.snout },
  ...[1, -1].flatMap((side): Part[] => [
    { shape: "sphere", radius: 0.02, stretch: [1, 1.2, 0.5], at: [side * 0.045, 0.028, 0.02], color: KIMI_COLORS.eyes },
    { shape: "capsule", radius: 0.014, length: 0.05, at: [side * 0.04, 0.11, 0], turn: [0, 0, side * -14], color: KIMI_COLORS.horns },
  ]),
];
/** Over the camera, from `beforeCamera`, turned to the audience: how far, how big her face is in it, and how tilted. */
const pictureAt = (at: number, size = 1): KimiThingMoment => ({ at, on: "place", to: [0, 0.62, 0.62], turn: [-18, -54, 0], size: [size, size, size] });
const faceAt = (at: number, size: number, tilt = 0): KimiThingMoment => ({ at, on: "place", to: [-0.04, 0.635, 0.65], turn: [-18, -54, tilt], size: [size, size, size] });


/** His phone, its screen lit up, with rays round it; and the light that comes out from under her once she's lying on it. */
const PHONE_LIT: readonly Part[] = [
  { shape: "box", size: [0.15, 0.25, 0.024], round: 0.01, at: [0, 0, 0], color: GADGET },
  { shape: "box", size: [0.13, 0.22, 0.012], round: 0.004, at: [0, 0, 0.01], color: "#DFF3FF", glow: "#DFF3FF" },
  ...[-140, -90, -40, 40, 90, 140].map((turn): Part => ({ shape: "capsule", radius: 0.012, length: 0.06, at: [-0.2 * Math.sin(degrees(turn)), 0.2 * Math.cos(degrees(turn)), 0], turn: [0, 0, turn], color: "#DFF3FF", glow: "#DFF3FF" })),
];
const PHONE_LEAK: readonly Part[] = [0, 60, 120, 180, 240, 300].map((turn): Part => ({ shape: "capsule", radius: 0.018, length: 0.1, at: [0.25 * Math.cos(degrees(turn)), 0, -0.25 * Math.sin(degrees(turn))], turn: [0, turn, 90], color: "#DFF3FF", glow: "#DFF3FF" }));
/** His phone wrapped in a yellow blanket like a baby, only its top showing, in a little nightcap. */
const PHONE_IN_BLANKET: readonly Part[] = [
  { shape: "box", size: [0.13, 0.24, 0.03], round: 0.012, at: [0, 0.02, 0], color: GADGET },
  { shape: "box", size: [0.11, 0.2, 0.012], round: 0.004, at: [0, 0.03, 0.014], color: "#7FA6D9" },
  { shape: "box", size: [0.19, 0.18, 0.08], round: 0.035, at: [0, -0.06, 0], color: "#FFE3A3" },
  { shape: "box", size: [0.2, 0.035, 0.09], round: 0.016, at: [0, 0.03, 0], color: "#FFFFFF" },
  { shape: "sphere", radius: 0.075, stretch: [1, 0.7, 0.8], at: [0, 0.15, 0], color: "#E0603A" },
  { shape: "sphere", radius: 0.045, stretch: [1.5, 0.8, 0.8], at: [0.07, 0.18, 0], color: "#E0603A" },
  { shape: "sphere", radius: 0.03, at: [0.14, 0.17, 0], color: "#FFF6E8" },
];

/** Her gags while she does something useful, or sneaky: notes, plans, chores, hiding. */
const KIMI_HELPING_GAGS: Readonly<Record<string, KimiActionGag>> = {
  // --- Tidying ---
  // She skates over the floor on the cloth.
  skatesOnCloth: { during: "tidyApartment", seconds: 4.1, gesture: "skatesOnCloth", at: "skatingFloor", holds: "cloth" },
  // She finds something of his under the couch.
  findsASock: {
    during: "tidyApartment",
    seconds: 4.3,
    gesture: "findsASock",
    at: "couchFoot",
    steps: [
      { after: 0, effects: [] },
      { after: 1.1, holds: "sock", effects: ["gagSmell"] },
      { after: 3.3, holds: "sock", effects: ["gagFlame"] },
      { after: 3.45, holds: null, effects: ["gagFlame"] },
      { after: 3.6, holds: null, effects: ["gagPuff"] },
      { after: 3.9, holds: null, effects: [] },
    ],
  },
  // --- Leaving a note ---
  // The pencil is taller than she is. She rides it.
  ridesPencil: {
    during: "leaveNote",
    seconds: 3.9,
    gesture: "ridesPencil",
    steps: [
      { after: 0.4, holds: "tallPencil" },
      { after: 3.7 },
    ],
  },
  // She writes it, crosses it out, and writes exactly the same again.
  writesItAgain: {
    during: "leaveNote",
    seconds: 4.2,
    gesture: "writesItAgain",
    steps: [
      { after: 0.65, shows: [] },
      { after: 1.5 },
      { after: 2.02, shows: [] },
      { after: 2.6 },
      { after: 3.25, shows: [] },
      { after: 4.1 },
    ],
    things: {
      sheet: {
        parts: NOTE_SHEET,
        keys: [
          noteAt(0.65, false), noteAt(0.82, true), noteAt(1.4, true), noteAt(1.52, false),
          noteAt(2.02, false), noteAt(2.15, true), noteAt(2.5, true), noteAt(2.62, false), noteAt(2.63, false, "jump", 0),
          noteAt(3.24, false, "jump", 0), noteAt(3.25, false, "jump"), noteAt(3.42, true), noteAt(4, true), noteAt(4.14, false), noteAt(4.15, false, "jump", 0),
        ],
      },
      cross: { parts: NOTE_CROSS, keys: [noteAt(1.6, false, undefined, 0), noteAt(1.95, false, "up"), noteAt(2.02, false), noteAt(2.15, true), noteAt(2.5, true), noteAt(2.62, false), noteAt(2.63, false, "jump", 0)] },
    },
  },
  // --- Laying out his work clothes ---
  // His shirt comes down over her, and walks about by itself.
  shirtWalks: {
    during: "layOutWorkStuff",
    seconds: 4.3,
    gesture: "shirtWalks",
    part: 1,
    at: "besideClothes",
    holds: null,
    steps: [
      { after: 0.3, shows: ["clothesNoShirt"] },
      { after: 0.88, holds: "overHerHead", shows: ["clothesNoShirt"] },
      { after: 3.38, shows: ["clothesNoShirt"] },
      { after: 4.05 },
    ],
    things: {
      shirt: {
        parts: LOOSE_SHIRT,
        keys: [
          { at: 0.3, ...SHIRT_ON_PILE },
          { at: 0.7, on: "place", to: [0, 0.82, 0], turn: [0, 0, 0], by: "up" },
          { at: 0.9, on: "place", to: [0, 0.48, 0], by: "down" },
          { at: 0.95, on: "place", to: [0, 0.48, 0], size: [0, 0, 0] },
          { at: 3.46, on: "place", to: [0, 0.3, 0], size: [0, 0, 0] },
          { at: 3.54, on: "place", to: [0, 0.3, 0] },
          { at: 4.05, ...SHIRT_ON_PILE },
          { at: 4.06, ...SHIRT_ON_PILE, size: [0, 0, 0], by: "jump" },
        ],
      },
    },
  },
  // She folds it perfectly. A sleeve falls out. She folds it perfectly.
  foldsItAgain: {
    during: "layOutWorkStuff",
    seconds: 4.3,
    gesture: "foldsItAgain",
    part: 1,
    at: "behindClothes",
    holds: null,
    steps: [{ after: 0, shows: [] }],
    things: {
      pile: { parts: [WORK_TROUSERS, ...WORK_TOP, ...WORK_CAP], keys: [{ at: 0, on: "place", to: PILE_FROM_BEHIND }] },
      leftSleeve: {
        parts: [workSleeve(1, SHOULDER)],
        keys: [sleeveAt(1, 0, true), sleeveAt(1, 0.2, true), sleeveAt(1, 0.4, false), sleeveAt(1, 1.5, false), sleeveAt(1, 1.72, true, "down"), sleeveAt(1, 2.2, true), sleeveAt(1, 2.4, false), sleeveAt(1, 3.5, false), sleeveAt(1, 3.72, true, "down")],
      },
      rightSleeve: {
        parts: [workSleeve(-1, [-SHOULDER[0], SHOULDER[1], SHOULDER[2]])],
        keys: [sleeveAt(-1, 0, true), sleeveAt(-1, 0.6, true), sleeveAt(-1, 0.8, false), sleeveAt(-1, 3.6, false), sleeveAt(-1, 3.82, true, "down")],
      },
    },
  },
  // --- Prepping a meal ---
  // She seasons it from high up, like a famous chef, and sneezes a flame. Now it's toasted (for a moment: it's the same meal after).
  sneezesOnIt: {
    during: "prepMeal",
    seconds: 4.3,
    gesture: "sneezesOnIt",
    part: 1,
    at: "overMeal",
    holds: null,
    steps: [
      { after: 0.25, effects: ["gagSalt"] },
      { after: 1.25 },
      { after: 2.14, effects: ["gagSneeze"] },
      { after: 2.4, effects: ["gagToast"] },
      { after: 3.8, effects: [] },
    ],
    things: {
      shaker: { parts: SHAKER, keys: [{ at: 0, on: "her", to: [-0.2, 0.27, 0.24], turn: [0, 0, -20], size: [0, 0, 0] }, { at: 0.2, on: "her", to: [-0.2, 0.27, 0.24], turn: [0, 0, -20] }, { at: 1.35, on: "her", to: [-0.2, 0.27, 0.24], turn: [0, 0, -20] }, { at: 1.5, on: "her", to: [-0.2, 0.27, 0.24], size: [0, 0, 0] }] },
      toast: { parts: TOASTED, keys: [{ at: 2.3, on: "place", to: [-0.175, -0.45, 0.3], turn: [0, -15, 0] }, { at: 3.7, on: "place", to: [-0.175, -0.45, 0.3], turn: [0, -15, 0] }, { at: 4.2, on: "place", to: [-0.175, -0.41, 0.3], turn: [0, -15, 0], size: [0, 0, 0] }] },
    },
  },
  // The lid is heavier than she is. She lands on it to close it.
  heavyLid: {
    during: "prepMeal",
    seconds: 4.1,
    gesture: "heavyLid",
    part: 2,
    at: "onTheLid",
    holds: null,
    steps: [{ after: 0.2, shows: ["mealLidOff"] }, { after: 3.1 }],
    things: {
      lid: {
        parts: LID,
        keys: [lidDown(0.2, 0), lidWithHer(0.4, 6), lidWithHer(0.75, -18), lidWithHer(1.05, 18), lidWithHer(1.35, -18), lidWithHer(1.5, 0), lidDown(1.68, 18, "down"), lidDown(2.42, 18), lidDown(2.46, 9), lidDown(3.02, 9), lidDown(3.06, 0), lidDown(3.1, 0), { ...lidDown(3.11, 0, "jump"), size: [0, 0, 0] }],
      },
    },
  },
  // --- Making a plan ---
  // The sheet rolls itself up with her inside.
  rolledInThePlan: {
    during: "makePlan",
    seconds: 4,
    gesture: "rolledInThePlan",
    at: "besidePlan",
    holds: null,
    steps: [
      { after: 0.6, holds: "planRoll", shows: [] },
      { after: 3.05 },
    ],
  },
  // She steps back to admire it, further, further, and off the end of the desk.
  stepsBackTooFar: {
    during: "makePlan",
    seconds: 4.1,
    gesture: "stepsBackTooFar",
    at: "beforePlan",
    holds: null,
    steps: [{ after: 2.36, effects: ["gagPoof"] }, { after: 2.7, effects: [] }],
  },
  // --- Preparing a content idea ---
  // An idea! A flame pops up over her head like a light bulb.
  ideaFlame: {
    during: "prepareContentIdea",
    seconds: 3.9,
    gesture: "ideaFlame",
    part: 0,
    things: {
      flame: {
        parts: IDEA_FLAME,
        keys: [
          { at: 1.2, on: "her", to: [0, 0.55, 0], size: [0, 0, 0] },
          { at: 1.34, on: "her", to: [0, 0.64, 0], size: [1.5, 1.5, 1.5] },
          { at: 1.46, on: "her", to: [0, 0.62, 0], size: [1.1, 1.1, 1.1] },
          ...[1.7, 1.95, 2.2, 2.45].map((at, beat): KimiThingMoment => ({ at, on: "her", to: [0, 0.62, 0], size: beat % 2 === 0 ? [1.25, 1.35, 1.25] : [1.1, 1.1, 1.1] })),
          { at: 2.75, on: "her", to: [0.03, 0.55, 0.22], size: [0.8, 0.8, 0.8] },
          { at: 3.4, on: "her", to: [0.03, 0.55, 0.22], size: [0.6, 0.6, 0.6] },
          { at: 3.6, on: "her", to: [0.03, 0.6, 0.2], size: [0, 0, 0] },
        ],
      },
    },
  },
  // She acts the video out, as him and as everyone going wild.
  actsItOut: {
    during: "prepareContentIdea",
    seconds: 4.3,
    gesture: "actsItOut",
    part: 0,
    holds: null,
    steps: [
      { after: 0.1, holds: "hisShirt" },
      { after: 1.2, effects: ["gagCheer"] },
      { after: 2, holds: "hisShirt" },
      { after: 2.9, effects: ["gagCheer"] },
      { after: 3.8 },
    ],
  },
  // --- Setting up the camera ---
  // She checks the picture from the front, and finds herself in it. She fixes a horn.
  findsHerself: {
    during: "setUpCamera",
    seconds: 4,
    gesture: "findsHerself",
    at: "beforeCamera",
    steps: [{ after: 2, effects: ["gagGleam"] }, { after: 3.4 }],
    things: {
      picture: { parts: CAMERA_PICTURE, keys: [pictureAt(0.3, 0), pictureAt(0.45), pictureAt(3.6), pictureAt(3.8, 0)] },
      face: {
        parts: HER_FACE,
        keys: [faceAt(0.4, 0), faceAt(0.55, 1.35), faceAt(0.68, 1.35), faceAt(0.8, 0.55), faceAt(1.4, 0.55), faceAt(1.5, 0.7), faceAt(1.7, 1, -22), faceAt(1.95, 1, -22), faceAt(2.1, 1.05, -34), faceAt(2.42, 1.05, -34), faceAt(2.58, 1.05, 34), faceAt(2.85, 1.05, 34), faceAt(3, 1, 8), faceAt(3.55, 1, 8), faceAt(3.7, 0)],
      },
    },
  },
  // The ring light comes on in her face, and she flies off in the wrong direction.
  dazzled: {
    during: "setUpCamera",
    seconds: 4,
    gesture: "dazzled",
    part: 1,
    at: "beforeCamera",
    steps: [{ after: 0, ringLight: false }, { after: 0.95, ringLight: true }],
    things: {
      stars: {
        parts: DIZZY_STARS,
        keys: [
          { at: 2.12, on: "her", to: [0, 0.46, 0], size: [0, 0, 0] },
          { at: 2.25, on: "her", to: [0, 0.46, 0], turn: [8, 90, 0], by: "evenly" },
          { at: 3.1, on: "her", to: [0, 0.46, 0], turn: [8, 700, 0], by: "evenly" },
          { at: 3.35, on: "her", to: [0, 0.6, 0], turn: [8, 860, 0], size: [0, 0, 0], by: "evenly" },
        ],
      },
    },
  },
  // --- Hiding the controller (only while she has yet to take it) ---
  // Flat against the counter like a spy: left, right, and on she rolls.
  flatLikeASpy: { during: "hideController", seconds: 3.9, gesture: "flatLikeASpy", part: 0, at: "counterFront" },
  // --- Hiding his phone (the same: it's back in its place after) ---
  // It lights up in her paws. She throws herself on top of it.
  phoneLightsUp: {
    during: "hidePhone",
    seconds: 3.9,
    gesture: "phoneLightsUp",
    part: 0,
    steps: [
      { after: 0.2, holds: "phone", takes: "phone" },
      { after: 0.75, holds: null, takes: "phone" },
      { after: 3.3 },
    ],
    things: {
      lit: {
        parts: PHONE_LIT,
        keys: [
          { at: 0.75, on: "her", to: [0, 0.02, 0.15], size: [0.7, 0.7, 0.7] },
          { at: 0.85, on: "her", to: [0, 0.04, 0.17], size: [1.3, 1.3, 1.3] },
          { at: 1.2, on: "her", to: [0, 0.04, 0.17] },
          { at: 1.36, on: "place", to: [0, -0.1, 0], turn: [-90, 0, 0], size: [0.8, 0.8, 0.8], by: "down" },
          { at: 3.3, on: "place", to: [0, -0.1, 0], turn: [-90, 0, 0], size: [0.8, 0.8, 0.8] },
          { at: 3.31, on: "place", to: [0, -0.1, 0], turn: [-90, 0, 0], size: [0, 0, 0], by: "jump" },
        ],
      },
      leak: {
        parts: PHONE_LEAK,
        keys: [
          { at: 1.34, on: "place", to: [0, -0.06, 0], size: [0.4, 0.4, 0.4] },
          ...[1.5, 1.7, 1.9, 2.1, 2.3, 2.5, 2.7].map((at, beat): KimiThingMoment => ({ at, on: "place", to: [0, -0.06, 0], size: beat % 2 === 0 ? [1.2, 1.2, 1.2] : [0.9, 0.9, 0.9] })),
          { at: 2.95, on: "place", to: [0, -0.06, 0], size: [0, 0, 0] },
        ],
      },
    },
  },
  // She tucks it up for its long sleep, with a pat.
  tucksPhoneIn: {
    during: "hidePhone",
    seconds: 3.9,
    gesture: "tucksPhoneIn",
    part: 0,
    steps: [{ after: 0.15, takes: "phone" }, { after: 3.75 }],
    things: {
      bundle: {
        parts: PHONE_IN_BLANKET,
        keys: [
          { at: 0.15, on: "her", to: [0, -0.02, 0.12], turn: [-10, 0, 0], size: [0.4, 0.4, 0.4] },
          { at: 0.45, on: "her", to: [0, 0.12, 0.18], turn: [-20, 0, -55], size: [1.2, 1.2, 1.2] },
          { at: 3.3, on: "her", to: [0, 0.12, 0.18], turn: [-20, 0, -55], size: [1.2, 1.2, 1.2] },
          { at: 3.75, on: "her", to: [0, -0.02, 0.12], turn: [-10, 0, 0], size: [0.4, 0.4, 0.4] },
          { at: 3.76, on: "her", to: [0, -0.02, 0.12], size: [0, 0, 0], by: "jump" },
        ],
      },
    },
  },
};

/** Her footprint on the note, in this colour. */
const footprint = (color: string): readonly Part[] => [{ shape: "sphere", radius: 0.055, stretch: [1, 0.1, 1.2], at: [0, 0, 0], color }, ...[-0.045, 0, 0.045].map((x): Part => ({ shape: "sphere", radius: 0.02, stretch: [1, 0.3, 1], at: [x, 0, 0.08], color }))];
/** Her blue, and then closer and closer to the white of the paper. */
const PRINT_FADES = [PAPER.blue, "#7284E4", "#97A4EA", "#B9C2F0", "#D8DDF6", "#EEF0FA"] as const;
/** Where it is, and when it starts to go. */
const PRINT_AT = vec3(0, -0.105, 0.14);
const PRINT_DRIES = 3.05;
/** A ring of little lines flying out from where something hits. */
const THUMP: readonly Part[] = [0, 45, 90, 135, 180, 225, 270, 315].map((turn) => ({ shape: "capsule", radius: 0.012, length: 0.06, at: [0.16 * Math.sin(degrees(turn)), 0, 0.16 * Math.cos(degrees(turn))], turn: [90, turn, 0], color: "#FFFFFF", glow: "#8A8478" }));
/** Her wings meeting: short white strokes all round, and nothing in the middle. */
const CLAP_LINES: readonly Part[] = [0, 45, 90, 135, 180, 225, 270, 315].map((turn) => ({ shape: "capsule", radius: 0.015, length: 0.07, at: [-0.2 * Math.sin(degrees(turn)), 0.2 * Math.cos(degrees(turn)), 0], turn: [0, 0, turn], color: "#FFFFFF", glow: "#B8B2A4" }));
/** A piece from a board game, standing: a foot, a body and a round head. */
const gamePiece = (color: string, size: number): Part[] => [
  { shape: "cylinder", radius: 0.04 * size, height: 0.02 * size, at: [0, 0.01 * size, 0], color },
  { shape: "capsule", radius: 0.024 * size, length: 0.05 * size, at: [0, 0.055 * size, 0], color },
  { shape: "sphere", radius: 0.036 * size, at: [0, 0.12 * size, 0], color },
];
/** Paper for ideas: paler than the one she keeps, so it doesn't look like something to eat. */
const THROWN_PAPER = { color: "#FFF9E0", glow: "#8F8A72" };
/** A sheet of it with a scribble on, before she crumples it. */
const IDEA_SHEET: readonly Part[] = [
  { shape: "box", size: [0.2, 0.25, 0.012], round: 0.005, at: [0, 0, 0], ...THROWN_PAPER },
  ...[0.07, 0.02, -0.03].map((y, line): Part => ({ shape: "capsule", radius: 0.009, length: line === 2 ? 0.05 : 0.11, at: [line === 2 ? -0.03 : 0, y, 0.008], turn: [0, 0, 90], color: PAPER.blue })),
];
/** And after: all corners. */
const PAPER_BALL: readonly Part[] = ([[0, 0, 0, 20, 35, 10], [0.02, 0.015, 0.01, 50, 10, 40], [-0.02, 0.01, 0.015, 15, 70, 60], [0.005, -0.02, 0.01, 65, 40, 25]] as const).map(([x, y, z, ...turn]) => ({ shape: "box", size: [0.12, 0.1, 0.11], round: 0.008, at: [x, y, z], turn, ...THROWN_PAPER }));
/** Her plan, as she draws it in the air: along, right round in a loop, and on to the star, as points across and up. No line that only climbs: that would look like a graph. */
const PLAN_LINE = [[0, 0.3], [0.14, 0.24], [0.3, 0.27], [0.43, 0.4], [0.45, 0.56], [0.34, 0.66], [0.21, 0.6], [0.21, 0.44], [0.34, 0.3], [0.5, 0.25], [0.66, 0.31]] as const;
/** Where it leads. */
const PLAN_STAR = vec3(0.98, 0.42, 0.14);

/** Five squares, each with a corner pointing out. */
const PLAN_STAR_SHAPE: readonly Part[] = [0, 72, 144, 216, 288].map((turn) => ({ shape: "box", size: [0.066, 0.066, 0.036], round: 0.008, at: [-0.045 * Math.sin(degrees(turn)), 0.045 * Math.cos(degrees(turn)), 0], turn: [0, 0, turn + 45], color: "#FFD23F", glow: "#E0A010" }));

/** A second helping of hers, for all she does. */
const KIMI_MORE_GAGS: Readonly<Record<string, KimiActionGag>> = {
  // --- Useful, or sneaky ---
  // She stamps the note with her foot.
  stampsNote: {
    during: "leaveNote", seconds: 4, gesture: "stampsNote", holds: null,
    things: {
      // A blue footprint on the paper, and what flies up round it. It dries: paler and paler, until the paper is as it was.
      ...Object.fromEntries(PRINT_FADES.map((color, index) => [`print${index}`, { parts: footprint(color), keys: [
        { at: index ? PRINT_DRIES + index * 0.14 : 1.2, on: "place" as const, to: PRINT_AT },
        { at: PRINT_DRIES + (index + 1) * 0.14, on: "place" as const, to: PRINT_AT, size: NONE, by: "jump" as const },
      ] }])),
      thump: { parts: THUMP, keys: [
        { at: 1.2, on: "place", to: [0, -0.08, 0.14], size: [0.4, 0.6, 0.4] },
        { at: 1.55, on: "place", to: [0, -0.06, 0.14], size: [1.5, 1, 1.5], by: "up" },
        { at: 1.7, on: "place", to: [0, -0.05, 0.14], size: NONE },
      ] },
    },
  },
  // Her pieces on the plan. The coral one won't stay up.
  pushesPiece: {
    during: "makePlan", seconds: 4.1, gesture: "pushesPiece", holds: null,
    things: {
      him: { parts: gamePiece("#F28C5B", 1.9), keys: [
        { at: 0.05, on: "place", to: [-0.13, -0.105, 0.12], size: NONE },
        { at: 0.3, on: "place", to: [-0.13, -0.105, 0.12] },
        { at: 0.7, on: "place", to: [-0.13, -0.105, 0.12] },
        { at: 1.2, on: "place", to: [-0.03, -0.105, 0.08] },
        { at: 1.45, on: "place", to: [-0.03, -0.105, 0.08] },
        { at: 1.65, on: "place", to: [-0.03, -0.06, 0.08], turn: [0, 0, -90], by: "down" },
        { at: 2.5, on: "place", to: [-0.03, -0.06, 0.08], turn: [0, 0, -90] },
        { at: 2.7, on: "place", to: [-0.03, -0.105, 0.08] },
        { at: 3.1, on: "place", to: [-0.03, -0.105, 0.08] },
        { at: 3.3, on: "place", to: [-0.03, -0.06, 0.08], turn: [0, 0, -90], by: "down" },
        { at: 3.85, on: "place", to: [-0.03, -0.06, 0.08], turn: [0, 0, -90] },
        { at: 4.05, on: "place", to: [-0.03, -0.06, 0.08], turn: [0, 0, -90], size: NONE },
      ] },
      ...Object.fromEntries(([[0.13, 0.12], [-0.12, 0.24]] as const).map(([x, z], index) => [`other${index}`, { parts: gamePiece(PAPER.blue, 1.2), keys: [
        { at: 0.15 + index * 0.1, on: "place" as const, to: vec3(x, -0.105, z), size: NONE },
        { at: 0.4 + index * 0.1, on: "place" as const, to: vec3(x, -0.105, z) },
        { at: 3.85, on: "place" as const, to: vec3(x, -0.105, z) },
        { at: 4.05, on: "place" as const, to: vec3(x, -0.105, z), size: NONE },
      ] }])),
    },
  },
  // Over her shoulder, over her shoulder, and on her head.
  binsIdeas: {
    during: "prepareContentIdea", part: 0, seconds: 4.1, gesture: "binsIdeas", holds: null,
    things: {
      // Each starts as a flat sheet in her paws: up to look at, and crushed.
      sheet: { parts: IDEA_SHEET, keys: [0.5, 1.4, 2.35].flatMap((at): KimiThingMoment[] => [
        { at: at - 0.45, on: "her", to: [0, 0.1, 0.24], size: [0.5, 0.5, 0.5], by: "jump" },
        { at: at - 0.35, on: "her", to: [0, 0.16, 0.26], size: [1.1, 1.1, 1.1] },
        { at: at - 0.16, on: "her", to: [0, 0.16, 0.26], size: [1.1, 1.1, 1.1] },
        { at: at - 0.06, on: "her", to: [0.04, 0.16, 0.22], turn: [20, 30, 40], size: [0.5, 0.35, 1] },
        { at, on: "her", to: [0.08, 0.16, 0.2], turn: [40, 60, 70], size: NONE },
      ]) },
      ...Object.fromEntries([0.5, 1.4].map((at, index) => [`ball${index}`, { parts: PAPER_BALL, keys: [
        { at: at - 0.1, on: "place" as const, to: vec3(0, 0.1, 0.2), size: NONE },
        { at, on: "place" as const, to: vec3(0.08, 0.16, 0.2) },
        { at: at + 0.35, on: "place" as const, to: vec3(0.2, 0.75, -0.2), turn: vec3(-200, 0, 0), by: "up" as const },
        { at: at + 0.75, on: "place" as const, to: vec3(0.3 - index * 0.25, -0.8, -0.55), turn: vec3(-420, 0, 0), by: "down" as const },
        { at: 3.8, on: "place" as const, to: vec3(0.3 - index * 0.25, -0.8, -0.55), turn: vec3(-420, 0, 0) },
        { at: 4, on: "place" as const, to: vec3(0.3 - index * 0.25, -0.8, -0.55), size: NONE },
      ] }])),
      lastBall: { parts: PAPER_BALL, keys: [
        { at: 2.25, on: "her", to: [0, 0.1, 0.2], size: NONE },
        { at: 2.35, on: "her", to: [0, 0.2, 0.18] },
        { at: 2.7, on: "her", to: [0, 1.05, 0.04], turn: [-200, 0, 0], by: "up" },
        { at: 3.05, on: "her", to: [0, 0.52, 0], turn: [-360, 0, 0], by: "down" },
        { at: 3.75, on: "her", to: [0, 0.52, 0], turn: [-360, 0, 0] },
        { at: 4, on: "her", to: [0.25, 0.1, -0.1], turn: [-360, 0, -200], size: NONE, by: "down" },
      ] },
    },
  },
  // The cable has her.
  tangles: {
    during: "setUpCamera", part: 0, at: "cameraBack", seconds: 4.3, gesture: "tangles",
    things: Object.fromEntries(([[0.45, 0.06, 0.155], [0.75, 0.15, 0.17], [1.05, 0.24, 0.155]] as const).map(([at, up, across], index) => [`loop${index}`, {
      parts: [{ shape: "torus", radius: across, tube: 0.02, at: [0, 0, 0], turn: [90 + (index - 1) * 14, 0, 0], color: "#FFB52E", glow: "#7A4E08" }],
      keys: [
        { at, on: "her" as const, to: vec3(0, up, 0), size: vec3(1.6, 1, 1.6) },
        { at: at + 0.25, on: "her" as const, to: vec3(0, up, 0) },
        { at: 2.7 + index * 0.1, on: "her" as const, to: vec3(0, up, 0) },
        { at: 3.15 + index * 0.1, on: "her" as const, to: vec3(0, up - 0.12, 0), size: vec3(1.9, 1, 1.9), by: "up" as const },
        { at: 3.25 + index * 0.1, on: "her" as const, to: vec3(0, up - 0.2, 0), size: NONE },
      ],
    }])),
  },
  // A sniff, and then the iron.
  sniffsShirt: {
    during: "layOutWorkStuff", part: 1, seconds: 4, gesture: "sniffsShirt",
    steps: [{ after: 2.4, effects: ["gagIron"] }, { after: 3.6 }],
  },
  // A flower for the meal. Or for her.
  laysFlower: {
    during: "prepMeal", part: 1, at: "besideMeal", seconds: 4.1, gesture: "laysFlower",
    things: { flower: {
      parts: [
        ...[0, 72, 144, 216, 288].map((turn): Part => ({ shape: "sphere", radius: 0.04, stretch: [1, 0.45, 1], at: [0.05 * Math.sin(degrees(turn)), 0, 0.05 * Math.cos(degrees(turn))], color: "#FF7FA8" })),
        { shape: "sphere", radius: 0.032, stretch: [1, 0.7, 1], at: [0, 0.015, 0], color: "#F2C14E" },
      ],
      keys: [
        { at: 0.05, on: "her", to: [0, 0.12, 0.2], size: NONE },
        { at: 0.25, on: "her", to: [0, 0.12, 0.22] },
        { at: 0.55, on: "place", to: [-0.07, 0.05, 0.32] },
        { at: 1.5, on: "place", to: [-0.07, 0.05, 0.32] },
        { at: 1.75, on: "place", to: [0.06, 0.05, 0.42] },
        { at: 2.8, on: "place", to: [0.06, 0.05, 0.42] },
        { at: 3.1, on: "her", to: [0, 0.42, 0.05], turn: [14, 0, -12], size: [1.1, 1.1, 1.1], by: "up" },
        { at: 3.85, on: "her", to: [0, 0.42, 0.05], turn: [14, 0, -12], size: [1.1, 1.1, 1.1] },
        { at: 4.05, on: "her", to: [0, 0.42, 0.05], turn: [14, 0, -12], size: NONE },
      ],
    } },
  },
  // She goes round, and the cloth doesn't.
  scrubsHerself: { during: "tidyApartment", seconds: 4, gesture: "scrubsHerself" },
  // It only lies there, on the table. It's what she hears that has her so stiff.
  clicksButton: {
    during: "hideController", part: 0, seconds: 4, gesture: "clicksButton",
    things: { click: { parts: [-40, 0, 40].map((turn): Part => ({ shape: "capsule", radius: 0.014, length: 0.07, at: [-0.16 * Math.sin(degrees(turn)), 0.16 * Math.cos(degrees(turn)), 0], turn: [0, 0, turn], color: "#FFD23F", glow: "#E0A010" })), keys: [
      { at: 0.82, on: "place", to: [0, -0.02, 0], size: [0.6, 0.6, 0.6] },
      { at: 0.95, on: "place", to: [0, 0, 0], size: [1.4, 1.4, 1.4], by: "up" },
      { at: 1.25, on: "place", to: [0, 0.02, 0], size: [1.4, 1.4, 1.4] },
      { at: 1.35, on: "place", to: [0, 0.02, 0], size: NONE },
    ] } },
  },
  // His phone for a surfboard, and back where it lay.
  surfsPhone: {
    during: "hidePhone", part: 0, seconds: 4, gesture: "surfsPhone",
    steps: [{ after: 0 }, { after: 0.35, takes: "phone" }, { after: 3.6 }],
    things: { phoneBoard: { parts: [
      { shape: "box", size: [0.42, 0.03, 0.2], round: 0.013, at: [0, 0, 0], color: GADGET },
      { shape: "box", size: [0.37, 0.012, 0.16], round: 0.005, at: [0, 0.013, 0], color: "#7FC6F2", glow: "#3E7698" },
    ], keys: [
      { at: 0.35, on: "her", to: [0, -0.02, 0], size: [0.6, 1, 0.6] },
      { at: 0.6, on: "her", to: [0, -0.02, 0] },
      // It banks with her, one way and the other, twice.
      ...[0, 1, 2, 3].flatMap((turn): KimiThingMoment[] => [
        { at: 0.7 + turn * 0.425, on: "her", to: [0, -0.02, 0], by: "evenly" },
        { at: 0.91 + turn * 0.425, on: "her", to: [0, -0.02, 0], turn: [0, 0, turn % 2 ? -28 : 28] },
      ]),
      { at: 2.4, on: "her", to: [0, -0.02, 0] },
      { at: 3.2, on: "her", to: [0, -0.02, 0] },
      { at: 3.6, on: "her", to: [0, -0.02, 0], size: [0.6, 1, 0.6] },
      { at: 3.61, on: "her", to: [0, -0.02, 0], size: NONE, by: "jump" },
    ] } },
  },
  // --- Working on him ---
  // Perhaps he makes more sense this way up.
  hangsUpsideDown: { during: "wait", seconds: 4, gesture: "hangsUpsideDown", turned: 90 },
  // The whole plan, in the air.
  drawsPlan: {
    during: "talkToMando", seconds: 4, gesture: "drawsPlan", turned: 126, steps: [{ after: 0, effects: [] }],
    things: {
      ...Object.fromEntries(PLAN_LINE.slice(1).map((next, index) => [`line${index}`, {
        parts: [stroke(PLAN_LINE[index]!, next, PAPER.blue, "#2E4FC0")],
        keys: [
          { at: 0.3 + index * 0.1, on: "place" as const, to: vec3(0.2, 0, 0.14) },
          { at: 3 + index * 0.03, on: "place" as const, to: vec3(0.2, 0, 0.14) },
          { at: 3.45 + index * 0.03, on: "place" as const, to: vec3(0.2, -0.32, 0.14), turn: vec3(0, 0, index % 2 ? 30 : -30), by: "down" as const },
          { at: 3.6 + index * 0.03, on: "place" as const, to: vec3(0.2, -0.36, 0.14), size: NONE },
        ],
      }])),
      star: { parts: PLAN_STAR_SHAPE, keys: [
        { at: 1.3, on: "place", to: PLAN_STAR, size: NONE },
        { at: 1.5, on: "place", to: PLAN_STAR, size: [1.4, 1.4, 1.4] },
        { at: 1.7, on: "place", to: PLAN_STAR },
        { at: 3.2, on: "place", to: PLAN_STAR },
        { at: 3.65, on: "place", to: [PLAN_STAR[0], -0.3, PLAN_STAR[2]], turn: [0, 0, -120], by: "down" },
        { at: 3.8, on: "place", to: [PLAN_STAR[0], -0.3, PLAN_STAR[2]], size: NONE },
      ] },
    },
  },
  // Clapping carries her off.
  clapsAway: {
    during: "encourageOrPraise", seconds: 4.1, gesture: "clapsAway", turned: 126,
    things: { clap: { parts: CLAP_LINES, keys: CLAPS.flatMap((at): KimiThingMoment[] => [
      { at, on: "her", to: [0, 0.31, 0.22], size: [0.6, 0.6, 0.6], by: "jump" },
      { at: at + 0.14, on: "her", to: [0, 0.31, 0.22], size: [1.25, 1.25, 1.25], by: "up" },
      { at: at + 0.2, on: "her", to: [0, 0.31, 0.22], size: NONE },
    ]) } },
  },
  // A balloon with a hole in it.
  deflates: {
    during: "guiltTrip", seconds: 4.3, gesture: "deflates", turned: 126, reaches: "below", steps: [{ after: 0, effects: [] }, { after: 1.02, effects: ["gagAir"] }, { after: 2.2, effects: [] }],
  },
  // This one. And this one.
  tapsCross: {
    during: "bringUpPastFailures", seconds: 4, gesture: "tapsCross",
    things: Object.fromEntries(([[0.6, -0.04, 1.7], [1.5, -0.28, 2.6]] as const).map(([at, up, size], index) => [`cross${index}`, {
      parts: [45, -45].map((turn): Part => ({ shape: "capsule", radius: 0.016, length: 0.1, at: [0, 0, 0], turn: [0, 35, turn], color: "#E23B3B", glow: "#8A1818" })),
      keys: [
        { at, on: "her" as const, to: vec3(-0.037, up, 0.2) },
        { at: at + 0.15, on: "her" as const, to: vec3(-0.037, up, 0.22), size: vec3(size, size, size), by: "up" as const },
        { at: index ? 3.4 : at + 0.5, on: "her" as const, to: vec3(-0.037, up, 0.22), size: vec3(size, size, size) },
        { at: (index ? 3.4 : at + 0.5) + 0.25, on: "her" as const, to: vec3(-0.037, up, 0.2), size: NONE },
      ],
    }])),
  },
};

/**
 * One thing Kimi does with her free time while he's home: what, and how long
 * she stays at it once she's there, from and to, in real seconds.
 * - `when`: only while he's "awake" or "asleep" (left out: either);
 * - `needsRoom`: how many seconds her gesture takes, if it's a big one that
 *   she only does where there's room for all of it;
 * - `clear`: how far from her place he has to be, in metres (left out: `rounds.clearOfMando`).
 */
export interface KimiPastime {
  readonly stays: readonly [number, number];
  readonly stage: Omit<KimiStage, "from">;
  readonly when?: "awake" | "asleep";
  readonly needsRoom?: number;
  readonly clear?: number;
}

/** Her free time with Mando home (characters/kimi-free-time.ts). Her secret fun (his game, dancing, his pillow) isn't here: that's for while he's out. */
const KIMI_PASTIMES: Readonly<Record<string, KimiPastime>> = {
  // Round the home at her ease, with a look at things here and there.
  potters: { stays: [20, 32], stage: { at: "wander", gesture: "fidget", pace: 0.7, lingers: [2, 5] } },
  // From one room to the next, and a loop, or a roll, at each place.
  loops: { stays: [14, 20], stage: { at: "wander", gesture: "loopsRound", lingers: [3.1, 3.6] }, when: "awake", needsRoom: 2.1 },
  rolls: { stays: [12, 18], stage: { at: "wander", gesture: "rollsOver", lingers: [2, 2.4] }, when: "awake", needsRoom: 2 },
  // All round the home, as fast as she can, for no reason at all.
  zooms: { stays: [9, 13], stage: { at: "wander", gesture: "none", flying: "dash", pace: 2, lingers: [0, 0.1] }, when: "awake" },
  // Sitting about, where she can see him or us.
  couchArm: { stays: [18, 30], stage: { at: "onCouchArm", gesture: "sitsAbout" } },
  island: { stays: [18, 30], stage: { at: "onIsland", gesture: "sitsAbout" } },
  window: { stays: [18, 28], stage: { at: "atWindow", gesture: "looksOut" } },
  // A nap on the couch; or, while he sleeps, on the corner of his bed.
  couchNap: { stays: [30, 45], stage: { at: "onCushion", gesture: "curlsUp", effects: ["kimiZs"] } },
  bedNap: { stays: [60, 100], stage: { at: "onBedCorner", gesture: "curlsUp", effects: ["kimiZs"] }, when: "asleep", clear: 0.35 },
  // After her own tail, as she does home alone.
  tail: { stays: [8.2, 8.2], stage: { at: "besideLamp", gesture: "chasesTail" }, when: "awake" },
};

/** Taking turns with the gags (characters/gag-turns.ts), in real seconds: how soon the first one comes, how long between two of the same one's, the pause after any of them, and how long Kimi may take to get to hers. */
const GAGS = {
  kimi: KIMI_GAGS,
  /** The gags inside what they're doing at home, his and hers. */
  mandoHome: { ...MANDO_COUCH_GAGS, ...MANDO_KITCHEN_GAGS, ...MANDO_BUSY_GAGS, ...MANDO_COUCH_MORE_GAGS, ...MANDO_KITCHEN_MORE_GAGS, ...MANDO_BED_MORE_GAGS, ...MANDO_TALK_MORE_GAGS, ...MANDO_BUSY_MORE_GAGS, ...MANDO_RESEARCH_GAGS },
  kimiHome: { ...KIMI_PERSUADING_GAGS, ...KIMI_HELPING_GAGS, ...KIMI_MORE_GAGS },
  first: { mando: [3, 5], kimi: [7, 12] } as const,
  gap: { mando: [9, 18], kimi: [20, 40] } as const,
  between: 2,
  getsThere: 7,
  /** One only starts with at least this much time to spare after it. */
  spare: 0.5,
  /** With him at home the two of them share one gap, counted from the end of a gag: whoever has waited longest is next. `first` is how long one of them has to be at something before a gag in it. */
  atHome: {
    first: [6, 12] as const,
    gap: [20, 40] as const,
    /** An action over sooner than this, in real seconds, has none: that's fast-forward. */
    shortest: 30,
    /** The shown time leaping by more than this many real seconds' worth breaks one off. */
    leap: 5,
  },
  /** One of his starts in the first moments of his plain toss, with the dough in his claws; at home, of the action's own clip. */
  startsWithin: 0.15,
};

const CHARACTERS = {
  /** The longest step of time one frame may take, in seconds, so a paused tab doesn't make them jump. */
  maxFrameSeconds: 0.1,
  /**
   * How far through an action the shown look may get, as a share of it:
   * just short of the end, so a look stays at its last part until the world
   * says the action is over, and never ends by itself.
   */
  actionProgressCap: 0.999,
  /** How brightly the ring light shines once Kimi has set the camera up, before he films (1 = full, as while filming). */
  setUpRingLight: 0.45,
  mando: {
    model: MANDO_MODEL,
    /** How each of his actions looks: where, what he plays, what he holds. */
    looks: MANDO_LOOKS as Readonly<Record<MandoActionName, MandoLook>>,
    /** How he holds his phone when he isn't using it: with nothing to do, and on his way somewhere. */
    phoneInHand: PHONE_IN_HAND,
    /** His phone lying flat, for when it rests by him while he lies down. */
    phoneLying: {
      name: "phoneLying",
      pivot: [0, 0, 0],
      parts: [{ shape: "box", size: [0.11, 0.022, 0.21], round: 0.01, at: [0, 0.011, 0], color: GADGET }],
    } as PartGroup,
    /** His clothes in a heap on the floor while he showers: his shorts, his shirt thrown over them with a flower up, and his slides beside it. */
    clothesOff: {
      name: "clothesOff",
      pivot: [0, 0, 0],
      parts: [
        { shape: "box", size: [0.4, 0.1, 0.26], round: 0.045, at: [-0.06, 0.05, -0.04], turn: [0, -15, 0], color: MANDO_COLORS.shorts },
        { shape: "box", size: [0.2, 0.09, 0.28], round: 0.042, at: [-0.16, 0.045, 0.12], turn: [0, -12, 0], color: MANDO_COLORS.shorts },
        { shape: "box", size: [0.2, 0.09, 0.28], round: 0.042, at: [0.07, 0.045, 0.14], turn: [0, 24, 0], color: MANDO_COLORS.shorts },
        { shape: "box", size: [0.36, 0.11, 0.32], round: 0.05, at: [-0.03, 0.13, -0.05], turn: [6, 30, -5], color: MANDO_COLORS.shirt },
        { shape: "box", size: [0.2, 0.08, 0.16], round: 0.036, at: [0.18, 0.09, 0.0], turn: [0, 10, -24], color: MANDO_COLORS.shirt },
        { shape: "box", size: [0.2, 0.08, 0.16], round: 0.036, at: [-0.2, 0.1, 0.06], turn: [0, 70, -20], color: MANDO_COLORS.shirt },
        { shape: "sphere", radius: 0.055, stretch: [1, 0.3, 1], at: [0.02, 0.19, -0.02], color: MANDO_COLORS.flower },
        { shape: "sphere", radius: 0.02, at: [0.02, 0.2, -0.02], color: MANDO_COLORS.flowerCentre },
        { shape: "sphere", radius: 0.04, stretch: [1.4, 0.3, 0.6], at: [-0.07, 0.185, -0.07], turn: [0, 35, 0], color: MANDO_COLORS.leaf },
        ...[0.34, 0.5].map((x, index): Part => ({ shape: "box", size: [0.13, 0.05, 0.24], round: 0.022, at: [x, 0.025, 0.06 + index * 0.05], turn: [0, 10 - index * 25, 0], color: MANDO_COLORS.slides })),
      ],
    } as PartGroup,
    /** Steam is round him for this many seconds before his clothes are off. */
    undressesAfter: 0.3,
    /** His height in metres, standing. A GLB model is scaled to it. */
    height: 1.55,
    /** Height of the seat of his shorts above his feet, standing: what rests on a seat when he sits. */
    sitBottom: 0.38,
    /** How far the middle of his head is above his neck, where the head turns, in metres. */
    headMiddle: 0.24,
    /** Half his depth front to back: how far his middle sits above a bed when he lies on his back. */
    lieLift: 0.22,
    /** Looking at Kimi while one of them speaks (mando-gaze.ts): how far his head goes, on top of his clip, in degrees. */
    gaze: {
      /** The furthest round from the way his body faces. */
      turnMax: 50,
      /** Which way the audience is as the camera starts out (0 = +z, 90 = +x), and the furthest from there his face may turn, or they'd see the back of his head. */
      audience: 36,
      within: 45,
      /** The furthest up or down from where his clip has it. */
      tiltMax: 20,
      /** How quickly he turns: higher = snappier. Roughly "per second". */
      rate: 5,
      /** Coming home to Kimi by the door (no further than `near` metres from her spot there), he looks at her for this long, walking on. */
      greets: { seconds: 2, near: 0.5 },
      /** His small answer to a line of hers, by the action she said it with: nods for praise, one for talk, a look away from a guilt trip, and his head sinking at his failures. */
      answers: {
        encourageOrPraise: [{ part: "nod", by: 12, shape: "loop", lasts: 1.2, times: 2, after: 1 }],
        talkToMando: [{ part: "nod", by: 12, shape: "loop", lasts: 0.8, after: 1 }],
        guiltTrip: [{ part: "turn", by: -30, shape: "hold", lasts: 2, after: 1 }, { part: "nod", by: 3, shape: "hold", lasts: 2, after: 1 }],
        bringUpPastFailures: [{ part: "nod", by: 7, shape: "hold", lasts: 3, after: 1 }],
      } as Readonly<Partial<Record<KimiActionName, readonly GazeMove[]>>>,
    },
    /** Seconds a thing takes to grow to its full size as it comes into his hands, or to shrink away as it leaves them. */
    propSeconds: 0.18,
    /** His animation clips (step 6). */
    clips: {
      /** Seconds to blend from one clip into the next. */
      blendSeconds: 0.45,
      /** The same for a clip he steps in, which needs to start quicker: his feet mustn't glide while it comes in. */
      stepBlendSeconds: 0.18,
      /** The clips that go as fast as he walks, so his feet stand still on the floor. */
      paced: ["walk", "walkCarry"] as readonly ClipName[],
      /** The clips he steps in: those, and stepping on the spot while he turns. */
      stepping: ["walk", "walkCarry", "turnStep"] as readonly ClipName[],
      /** The slowest a walk is played, as a share of its own speed, so his legs never hang in the air. */
      slowestPace: 0.3,
      /** The pose each clip is made for. */
      poses: {
        idle: "stand",
        walk: "stand",
        sit: "sit",
        sitPhone: "sit",
        sitGaming: "sit",
        lieDown: "lie",
        eat: "sit",
        talk: "stand",
        stir: "stand",
        scrub: "stand",
        wash: "stand",
        mop: "stand",
        carry: "stand",
        walkCarry: "stand",
        sitTalk: "sit",
        vlog: "stand",
        type: "sit",
        search: "stand",
        phoneUp: "sit",
        phoneClose: "sit",
        phoneCall: "sit",
        cheer: "sit",
        slump: "sit",
        found: "stand",
        watch: "sit",
        turnStep: "stand",
        // His second helping of gags in the kitchen, and while he talks or searches.
        forkOnNose: "sit",
        sniffPlate: "sit",
        warmClaws: "stand",
        steamFluff: "stand",
        thisMany: "sit",
        goldenBox: "sit",
        cupStuck: "sit",
        blowHard: "sit",
        // His second helping of gags with the dishes, talking and searching.
        slipperyPlate: "stand",
        foamMoustache: "stand",
        spongeSquirt: "stand",
        stuckShrug: "stand",
        whoMe: "stand",
        whoMeSeated: "sit",
        itchyBack: "stand",
        noPockets: "stand",
        sneaksUpOnIt: "stand",
        tossDough: "stand",
        spinDough: "stand",
        throwDough: "stand",
        stealSlice: "stand",
        // At the pizza shop, a second helping (blender/gag_clips_pizza.py).
        wearDough: "stand",
        tossAsleep: "stand",
        stackBoxes: "stand",
        pizzaFace: "stand",
        // His second helping of gags at the desk, filming, cleaning, in the shower and packing.
        spinStool: "sit",
        emptyMug: "sit",
        teethInLens: "sit",
        hairWontLie: "stand",
        slipSave: "stand",
        shinySpot: "stand",
        soapWins: "stand",
        dogShake: "stand",
        boxGivesWay: "stand",
        hidesInBox: "stand",
        // His gags in the kitchen, and while he talks or searches.
        flipPan: "stand",
        allTheSalt: "stand",
        plateMirror: "stand",
        lastBubble: "stand",
        forkPlane: "sit",
        inTheLight: "stand",
        cantChoose: "sit",
        whereIsIt: "sit",
        chinOnTable: "sit",
        endlessNoodle: "sit",
        bigStory: "stand",
        bigStorySeated: "sit",
        notAtHer: "stand",
        notAtHerSeated: "sit",
        foundACrisp: "stand",
        underHisFoot: "stand",
        // His gags on the couch and in bed (blender/gag_clips_couch.py).
        raceFall: "sit",
        jumpUp: "sit",
        tvHides: "sit",
        airSnack: "sit",
        phoneOnFace: "sit",
        phoneSideways: "sit",
        napFall: "lie",
        napPeek: "lie",
        blanketFoot: "lie",
        pillowHug: "lie",
        postPress: "sit",
        statsPeek: "sit",
        statsCount: "sit",
        pushTrolley: "stand",
        pushPile: "stand",
        rideTrolley: "stand",
        pushInCircles: "stand",
        // The same, a second helping (blender/gag_clips_more_shopping.py).
        hideLettuce: "stand",
        melonPillow: "stand",
        tinPyramid: "stand",
        browseRail: "stand",
        hatTower: "stand",
        lateReflection: "stand",
        lostInCoat: "stand",
        coolShades: "stand",
        // In the cloud while he's at the arcade (blender/gag_clips_out_arcade.py).
        playClaw: "stand",
        dancesTooSoon: "stand",
        stickComesOff: "stand",
        moleHitsBack: "stand",
        swapsPlaces: "stand",
        // At the beach (blender/gag_clips_out_beach.py).
        sunbathe: "stand",
        shareIceCream: "stand",
        buriedSneeze: "stand",
        upTheParasol: "stand",
        blowUpDuck: "stand",
        // Gags at his desk, filming, cleaning, in the shower, and packing.
        mopDance: "stand",
        rugSweep: "stand",
        mopGuitar: "stand",
        holdPose: "sit",
        knockRing: "sit",
        practiseSurprise: "stand",
        kissCut: "stand",
        headOnKeys: "sit",
        concertPianist: "sit",
        singInShower: "stand",
        foamStyles: "stand",
        bottomStays: "stand",
        hugPillow: "stand",
        // His second helping of gags on the couch and in bed (blender/gag_clips_more_couch.py).
        ownHighFive: "sit",
        quitsTheGame: "sit",
        arguesWithTv: "sit",
        nodsOffAtTv: "sit",
        sinksScrolling: "sit",
        heartByAccident: "sit",
        scratchAndKick: "lie",
        wideAwake: "lie",
        // His second helping for the bed, posting and his followers.
        giantZ: "lie",
        dreamDrives: "lie",
        blanketRoll: "lie",
        kissPhone: "sit",
        holdsBreath: "sit",
        sitsOnPhone: "sit",
        armsLength: "sit",
        wipesScreen: "sit",
      } as Readonly<Record<ClipName, Pose>>,
      /** Each pose's basic clip: when idle, and when an action's clip doesn't fit. */
      basic: { stand: "idle", sit: "sit", lie: "lieDown" } as Readonly<Record<Pose, ClipName>>,
      /** The placeholder's stand-in clips. */
      standIns: STAND_IN_CLIPS,
    },
    /**
     * The real model (step 9), if the file exists: it replaces the placeholder.
     * three.js drops ":", ".", "/" and brackets from node names when it loads
     * a file, and turns spaces into "_": "mixamorig:Head" is found as
     * "mixamorigHead", "Left Claw" as "Left_Claw".
     */
    glb: {
      /** Where the file is served from (packages/viewer/public/...). */
      path: "/models/mando.glb",
      /** How long to wait for the file before giving up and using the placeholder, in seconds. It's about 8 MB, which takes a slow connection a while. */
      waitSeconds: 30,
      /** The clip name inside the file for each of the viewer's clips. */
      clipNames: {
        idle: "idle",
        walk: "walk",
        sit: "sit",
        sitPhone: "sitPhone",
        sitGaming: "sitGaming",
        lieDown: "lieDown",
        eat: "eat",
        talk: "talk",
        stir: "stir",
        scrub: "scrub",
        wash: "wash",
        mop: "mop",
        carry: "carry",
        walkCarry: "walkCarry",
        sitTalk: "sitTalk",
        vlog: "vlog",
        type: "type",
        search: "search",
        phoneUp: "phoneUp",
        phoneClose: "phoneClose",
        phoneCall: "phoneCall",
        cheer: "cheer",
        slump: "slump",
        found: "found",
        watch: "watch",
        turnStep: "turnStep",
        // His second helping of gags in the kitchen, and while he talks or searches.
        forkOnNose: "forkOnNose",
        sniffPlate: "sniffPlate",
        warmClaws: "warmClaws",
        steamFluff: "steamFluff",
        thisMany: "thisMany",
        goldenBox: "goldenBox",
        cupStuck: "cupStuck",
        blowHard: "blowHard",
        // His second helping of gags with the dishes, talking and searching.
        slipperyPlate: "slipperyPlate",
        foamMoustache: "foamMoustache",
        spongeSquirt: "spongeSquirt",
        stuckShrug: "stuckShrug",
        whoMe: "whoMe",
        whoMeSeated: "whoMeSeated",
        itchyBack: "itchyBack",
        noPockets: "noPockets",
        sneaksUpOnIt: "sneaksUpOnIt",
        tossDough: "tossDough",
        spinDough: "spinDough",
        throwDough: "throwDough",
        stealSlice: "stealSlice",
        // At the pizza shop, a second helping (blender/gag_clips_pizza.py).
        wearDough: "wearDough",
        tossAsleep: "tossAsleep",
        stackBoxes: "stackBoxes",
        pizzaFace: "pizzaFace",
        // His second helping of gags at the desk, filming, cleaning, in the shower and packing.
        spinStool: "spinStool",
        emptyMug: "emptyMug",
        teethInLens: "teethInLens",
        hairWontLie: "hairWontLie",
        slipSave: "slipSave",
        shinySpot: "shinySpot",
        soapWins: "soapWins",
        dogShake: "dogShake",
        boxGivesWay: "boxGivesWay",
        hidesInBox: "hidesInBox",
        // His gags in the kitchen, and while he talks or searches.
        flipPan: "flipPan",
        allTheSalt: "allTheSalt",
        plateMirror: "plateMirror",
        lastBubble: "lastBubble",
        forkPlane: "forkPlane",
        inTheLight: "inTheLight",
        cantChoose: "cantChoose",
        whereIsIt: "whereIsIt",
        chinOnTable: "chinOnTable",
        endlessNoodle: "endlessNoodle",
        bigStory: "bigStory",
        bigStorySeated: "bigStorySeated",
        notAtHer: "notAtHer",
        notAtHerSeated: "notAtHerSeated",
        foundACrisp: "foundACrisp",
        underHisFoot: "underHisFoot",
        // His gags on the couch and in bed (blender/gag_clips_couch.py).
        raceFall: "raceFall",
        jumpUp: "jumpUp",
        tvHides: "tvHides",
        airSnack: "airSnack",
        phoneOnFace: "phoneOnFace",
        phoneSideways: "phoneSideways",
        napFall: "napFall",
        napPeek: "napPeek",
        blanketFoot: "blanketFoot",
        pillowHug: "pillowHug",
        postPress: "postPress",
        statsPeek: "statsPeek",
        statsCount: "statsCount",
        pushTrolley: "pushTrolley",
        pushPile: "pushPile",
        rideTrolley: "rideTrolley",
        pushInCircles: "pushInCircles",
        // The same, a second helping (blender/gag_clips_more_shopping.py).
        hideLettuce: "hideLettuce",
        melonPillow: "melonPillow",
        tinPyramid: "tinPyramid",
        browseRail: "browseRail",
        hatTower: "hatTower",
        lateReflection: "lateReflection",
        lostInCoat: "lostInCoat",
        coolShades: "coolShades",
        // In the cloud while he's at the arcade (blender/gag_clips_out_arcade.py).
        playClaw: "playClaw",
        dancesTooSoon: "dancesTooSoon",
        stickComesOff: "stickComesOff",
        moleHitsBack: "moleHitsBack",
        swapsPlaces: "swapsPlaces",
        // At the beach (blender/gag_clips_out_beach.py).
        sunbathe: "sunbathe",
        shareIceCream: "shareIceCream",
        buriedSneeze: "buriedSneeze",
        upTheParasol: "upTheParasol",
        blowUpDuck: "blowUpDuck",
        // Gags at his desk, filming, cleaning, in the shower, and packing.
        mopDance: "mopDance",
        rugSweep: "rugSweep",
        mopGuitar: "mopGuitar",
        holdPose: "holdPose",
        knockRing: "knockRing",
        practiseSurprise: "practiseSurprise",
        kissCut: "kissCut",
        headOnKeys: "headOnKeys",
        concertPianist: "concertPianist",
        singInShower: "singInShower",
        foamStyles: "foamStyles",
        bottomStays: "bottomStays",
        hugPillow: "hugPillow",
        // His second helping of gags on the couch and in bed (blender/gag_clips_more_couch.py).
        ownHighFive: "ownHighFive",
        quitsTheGame: "quitsTheGame",
        arguesWithTv: "arguesWithTv",
        nodsOffAtTv: "nodsOffAtTv",
        sinksScrolling: "sinksScrolling",
        heartByAccident: "heartByAccident",
        scratchAndKick: "scratchAndKick",
        wideAwake: "wideAwake",
        // His second helping for the bed, posting and his followers.
        giantZ: "giantZ",
        dreamDrives: "dreamDrives",
        blanketRoll: "blanketRoll",
        kissPhone: "kissPhone",
        holdsBreath: "holdsBreath",
        sitsOnPhone: "sitsOnPhone",
        armsLength: "armsLength",
        wipesScreen: "wipesScreen",
      } as Readonly<Record<ClipName, string>>,
      /** The file's node for each piece the viewer needs: Kimi hovers beside his head and looks at it. */
      pieces: {
        head: "mixamorigHead",
        // Where what he holds hangs: in each hand's claws, and in front of him.
        gripRight: "gripRight",
        gripLeft: "gripLeft",
        gripFront: "gripFront",
      } as Readonly<Record<"head" | "gripRight" | "gripLeft" | "gripFront", string>>,
      /**
       * The file's node for each of his faces: a thin shell over the front of
       * his head wearing that face's painted picture. Only the current one
       * shows. Optional: a file without them keeps one face.
       */
      faces: {
        bored: "faceBored",
        smug: "faceSmug",
        guilty: "faceGuilty",
        excited: "faceExcited",
        asleep: "faceAsleep",
        oneEye: "faceOneEye",
      } as Readonly<Record<MandoFaceName, string>>,
    },
  },
  kimi: {
    model: KIMI_MODEL,
    /** How each of her actions looks, and what she does with none: beside Mando, or wandering while he's away. */
    idle: all({ at: "mando", gesture: "fidget" }),
    /** With him home and nothing to do, she's only beside him some of the time (characters/kimi-free-time.ts): how long at first, how long in between, and how many things of her own she does in a row. In real seconds. */
    freeTime: { first: [5, 9] as const, beside: [14, 24] as const, inARow: 2, pastimes: KIMI_PASTIMES },
    looks: KIMI_LOOKS as Readonly<Record<KimiActionName, KimiLook>>,
    foundOut: KIMI_FOUND_OUT,
    /**
     * Seeing Mando off at the front door, and being there when he's back
     * (from her spot `atFrontDoor`), when she has nothing of her own to do.
     * She stays `staysAfter` seconds after he's gone, and waits for the last
     * `waitsFor` real seconds before he's back: it can take her 7 to get there.
     */
    door: {
      staysAfter: 3,
      waitsFor: 9,
      /** Her hello, as he comes in, by her mood: what she does, and how far she's turned from facing him, in degrees. Then she goes beside him. */
      hello: {
        seconds: 2,
        byMood: {
          calm: { gesture: "hello", turned: 0 },
          frustrated: { gesture: "sigh", turned: -70 },
          "fed up": { gesture: "snub", turned: 180 },
        } as Readonly<Record<KimiMoodName, { readonly gesture: KimiGestureName; readonly turned: number }>>,
      },
    },
    /**
     * Her real model, made in Blender (packages/viewer/blender/build_kimi.py).
     * If the file isn't there or won't load, the placeholder above is used.
     */
    glb: {
      /** Where the file is served from (packages/viewer/public/...). */
      path: "/models/kimi.glb",
      /** How long to wait for the file before giving up and using the placeholder, in seconds. */
      waitSeconds: 30,
      /**
       * The pieces her motion turns, each a joint at the point it turns
       * about, named as in the placeholder. The motion sets the body's and
       * head's turn and size outright, so those two must rest unturned and
       * at full size in the file.
       */
      // Her motion (kimi-motion.ts) reads these exact names, so all five must be here.
      pieces: ["body", "head", "wingLeft", "wingRight", "tail"] as readonly string[],
    },
    /** Her moods as particles from her snout (art-style.md): smoke when frustrated, a tiny flame when fed up, nothing when calm. */
    moodEffects: { calm: null, frustrated: "kimiSmoke", "fed up": "kimiFlame" } as Readonly<Record<KimiMoodName, EffectName | null>>,
    /**
     * Where she hovers beside Mando, measured from the middle of his head, in
     * metres. Always the same way across the room, whichever way he faces:
     * to the right as the audience's camera starts out seeing it, so she's
     * never in front of his face or behind him. It doesn't follow the camera
     * when someone drags it, or she'd slide about.
     */
    beside: {
      /** How far away (nearer than 0.5 and he'd knock her with his hands), and which way on the floor plan. */
      distance: 0.6,
      direction: vec3(0.81, 0, -0.59),
      /** Where she comes round to while they talk: further forward, so he can look at her and the audience still sees his face. */
      talking: { distance: 0.75, direction: vec3(1, 0, 0) },
      /** Her feet above the middle of his head (negative: below), by his pose. Lying down, his head is low and the bed is under her. */
      up: { stand: -0.2, sit: -0.2, lie: 0.15 } as Readonly<Record<Pose, number>>,
    },
    /** Height above the floor she flies at when not beside him (above the 1 m inside walls). */
    flyHeight: 1.25,
    /** Degrees per second she turns. */
    turnSpeed: 360,
    /** She counts as there when this close, in metres. */
    arriveDistance: 0.05,
    /** Her gesture starts when she's this close to her place, and stops when she's left this far behind (he walks off), in metres. */
    gestureWithin: 0.15,
    gestureLostAt: 0.8,
    /** A gag with a place of its own begins once she's this near it, in metres, and turned to within so many degrees of how it has her: the things in it are placed by where she is. */
    atGagPlace: { within: 0.02, turnedWithin: 2 },
    /** What she only takes out once she's there (`onlyThere`): after this many seconds in her place, turned to within this many degrees of the right way (so not while he only stops to turn or sit down). She puts it away as soon as he walks, or once her place is this many metres off: more than his head sways as he searches (nearly 0.45). */
    takesOut: { after: 1, turnedWithin: 15, putsAwayAt: 0.6 },
    /** Crossing the home: with more than `distance` metres to go she rises to her flying height, and comes down at the end. */
    crossing: { distance: 0.7 },
    /**
     * Going round and over what's in the way (kimi-steer.ts), in metres: the
     * furniture, the walls, the doors as they stand, and Mando.
     */
    steering: {
      /** The room she needs: to each side of her, above her feet (her ears), and below them (what she carries). */
      size: { side: 0.18, up: 0.44, down: 0.08 },
      /** How far past a corner or an edge she aims, so she doesn't scrape it. */
      margin: 0.06,
      /** How many things in a row she looks past: a chair, the wall behind it, the door behind that. */
      tries: 4,
      /** The room she keeps from the furniture and walls he walks past with her beside him, as a share of `size`. */
      clearance: 0.7,
      /** How far Mando reaches from the line between the middle of his head and his feet. */
      himself: 0.26,
      /**
       * Beside him, she's never right under one of these as the audience first
       * sees it, or she'd wear it like a hat: she keeps further from him, until
       * the middle of her head (`head` above her feet) is this far `aside` of
       * it. Only if it's no more than `over` above her head. Within `eases` of
       * where that begins she keeps off only a little, so she never jumps.
       */
      hats: { things: ["nightstand.lamp"] as readonly string[], head: 0.32, aside: 0.26, over: 0.45, eases: 0.15 },
      /** How much more room a door takes up while it swings. */
      swingRoom: 0.1,
      /** How much shorter (in metres) another way round something has to be before she gives up the side of it she's on. */
      sticksTo: 0.3,
      /** How quickly she swings round to a new way, in times her `catchUp`: 4 or more, or she'd overshoot. */
      turns: 4,
      /** If she has been on her way this many seconds and is still within this many metres of one place, she's stuck: she rises and goes over everything instead. */
      stuck: { after: 2, within: 0.3 },
      /** Metres per second she gets out of the way of a swinging door. */
      dodgeSpeed: 3,
    },
    /** Before a gag of hers beside him: she looks whether she has at least this share of her `size` round her all through it, at moments `every` so many seconds apart. What she finds `holds` for this many seconds. */
    gagRoom: {
      share: 0.6,
      every: 0.1,
      holds: 0.5,
      /** A thing of hers that a gag puts further below her place than this is meant to lie on the floor there: it has to be within `touches` of it, with nothing in between. In metres. */
      below: 0.7,
      touches: 0.06,
    },
    /**
     * Tidying: two places in each room, on clear floor the audience can see,
     * one after another and round again. Her feet are `up` above the floor;
     * she stays at each for `stays` seconds, scrubbing for the first `scrubs`.
     * A place within `clearOfMando` of him is left out.
     */
    rounds: {
      places: [[-2.8, -0.8], [-4.6, -0.8], [-4.2, 3], [-2.8, 2.3], [1.8, 3.2], [3, 0.5], [4.8, -2], [2.6, -2.6]] as readonly FloorPoint[],
      up: 0.15,
      stays: 2.4,
      scrubs: 1.5,
      clearOfMando: 0.8,
    },
    /** Hopping round something as she works: seconds at each point and to the next, and how quickly she keeps up (as `catchUp`). */
    hop: { stays: 0.35, moves: 0.3, catchUp: 16 },
    /** The ring light flickering on as she gets it going: the moments it goes on, off, on and so on, in seconds. After the last it stays on. */
    flicker: [0.2, 0.4, 0.8, 1, 1.5] as readonly number[],
    /** Top flying speed, metres per second. She slows as she arrives. */
    speed: 1.6,
    /** How quickly she closes the gap: the share of the remaining distance per second, before the top speed caps it. */
    catchUp: 3,
    /** While wandering: how long she lingers at each spot, from and to, in seconds. */
    wanderPause: [2, 6] as const,
    /** While wandering: how far she keeps from a room's edges, in metres. */
    wanderMargin: 0.6,
    /** While wandering: how many random points she tries before settling for one inside tall furniture. */
    wanderTries: 20,
    /**
     * Her procedural animation (step 5): no rig, no clips, just motion worked
     * out from time and her speed each frame (art-style.md).
     */
    gestures: KIMI_GESTURES,
    /** What she holds, and what her work leaves lying about. */
    holds: KIMI_HOLDS as Readonly<Record<KimiHoldName, PartGroup>>,
    things: KIMI_THINGS as Readonly<Record<KimiThingName, KimiThing>>,
    /** Where the tip of her left wing is, measured from where the wing joins her (the right one is its mirror image): what she has "in her wings" in a gag is there. */
    wingTip: vec3(0.16, 0.03, 0),
    motion: {
      /** Hovering up and down: how far above and below her point (metres), and full bobs per second. */
      bob: { height: 0.035, perSecond: 0.6 },
      /** Wing beats: how far each wing swings up and down (degrees), and beats per second hovering and at top speed. */
      wings: { angle: 35, hoverBeatsPerSecond: 2.5, flyingBeatsPerSecond: 6 },
      /** Tail sway: how far it swings side to side (degrees), and sways per second. */
      tail: { angle: 20, perSecond: 0.8 },
      /** Squash and stretch with the bob: how much taller (and thinner) she gets rising, and shorter (and wider) sinking. 0.08 = 8%. */
      squash: 0.08,
      /** How much longer she stretches along her flight at top speed. 0.12 = 12%. */
      flightStretch: 0.12,
      /** How far she tips forward into her flight at top speed, in degrees. */
      lean: 18,
      /** How quickly flying, listening and leaning blend in and out: higher = snappier. Roughly "per second". */
      blendRate: 4,
      /** Broken off in a turn, she ends it the short way round if at least this share of her was in it. With less, that would show as a jump. */
      turnsOnFrom: 0.97,
      /** When a line is said aloud: she turns to look at Mando's head. */
      listen: {
        /** How long she pays attention after a line, in seconds. */
        seconds: 5,
        /** The furthest her head turns left or right, and up or down, in degrees (beyond that she'd twist past her shoulders). */
        headTurnMax: 70,
        headNodMax: 35,
        /** Her curious head tilt when Mando is the one talking, in degrees. */
        curiousTilt: 18,
        /** How far she leans in towards him when she's the one talking, in degrees. */
        leanIn: 12,
      },
    },
  },
  /** Mando's walk. He's a sloth: an easy stroll. */
  walking: {
    /** Metres per second. */
    speed: 1,
    /** The fastest he goes when he's short of time: an easy walk would take more than `hurriesAfter` of the time he has at a place (in fast-forward, say). Then he goes only as fast as it takes. */
    hurrySpeed: 1.4,
    hurriesAfter: 1 / 3,
    /** How fast his walking clips go over the floor, in metres per second: each is played at his speed over this, or his feet would slide. From blender/build_mando.py: stride / (share of the loop a foot is down × seconds a loop). */
    clipSpeed: 0.42 / (0.56 * 0.8),
    /** How fast he speeds up and slows down, in metres per second, each second. */
    acceleration: 2.4,
    /** Degrees per second he turns. */
    turnSpeed: 300,
    /** Further than this from the way he's going, in degrees, he turns on the spot before he sets off. */
    turnFirst: 50,
    /** How far before a corner he starts to round it, in metres (less where there's no room). */
    cornerCut: 0.35,
    /** Corners nearer each other than this, in metres, are taken as one, so he doesn't twitch. */
    cornerMerge: 0.12,
    /** How close he keeps the middle of his body to furniture and walls, in metres. */
    bodyRadius: 0.2,
    /** And how close he likes to: his arms swing this wide. Nearer than that, a step counts as up to `crowded` times longer as he looks for the shortest way, so he goes through the middle of a doorway, and round a counter at arm's length. */
    roomyRadius: 0.42,
    crowded: 5,
    /** Size of the squares the floor is cut into to find a way around furniture, in metres. */
    gridCell: 0.1,
    /** How far beyond the apartment the walking grid reaches, in metres (enough to step outside). */
    gridMargin: 0.6,
    /** Furniture he can walk over or through: the rug and the bath mat are flat; the front door swings open; his moving boxes come and go, off his routes; what's on a wall is out of his way; the mess is off every way he walks, so it never changes one. */
    walkThrough: ["rug", "frontDoor", "movingBoxes", "couchLamp", "neonSign", "window", "bedroomPictures", "shelf", "bathMat", "towelRail", ...MESS.map(({ name }) => name)],
    /** Where he goes when he leaves (outside the front door), and comes back from. */
    outside: [6.4, 2.6] as FloorPoint,
  },
  /** How he gets onto what he sits or lies on, and off it again: a hop, as his seats are higher than his hips. */
  hop: {
    /** How far from where he'll sit he stands before he hops, in metres. */
    distance: 0.5,
    /** Getting off, the share of the hop he stays sitting for, so his legs are clear of the seat before he puts them down. */
    standsAfter: 0.3,
    /** How long a hop takes, in seconds. */
    seconds: 0.7,
    /** Getting on, the share of that he crouches for first, and how far down, in metres. */
    crouchShare: 0.22,
    crouch: 0.05,
    /** How far he rises over a straight line from the floor to the seat, in metres. */
    arc: 0.09,
    /** He faces the way he'll sit as he hops, unless that's further than this from having his back to the seat, in degrees: then he hops on back first, and turns round on it. */
    mostTurned: 45,
    /** To lie down he first sits this far nearer the edge than he'll lie, in metres. */
    sitOut: 0.2,
    /** How long lying back from there takes, or sitting up, in seconds. */
    lieSeconds: 0.6,
    /** How far he rises over a straight line as he lies back or sits up, in metres, so his legs swing over the bed and not through it. */
    lieArc: { back: 0.2, up: 0.1 },
  },
  /** The fridge opens as someone who needs it gets to it. */
  fridge: {
    /** How near to where Mando stands at it (the `fridge` spot), in metres. */
    openDistance: 0.55,
    /** When he's this close to it, in metres, Kimi goes ahead to her place beside him there, to be out of its door's way before it opens. */
    kimiGoesAhead: 2.8,
    /** How far its open door reaches from its hinge, and where that is: it stays shut for Kimi while Mando is in its way, in metres. */
    doorReach: 1.1,
    doorHinge: [4.28, -3.2] as FloorPoint,
    /** How long Mando stands at it on his way to eat or cook, in seconds. */
    lingerSeconds: 1.2,
  },
  /** The front door swings open as Mando comes near. */
  frontDoor: {
    /** How far it opens, in degrees (inwards, towards the room). */
    openAngle: -95,
    /** It opens when he's this close to its hinge, in metres: early enough that it's out of his way before he gets there. */
    openDistance: 1.7,
    /** Degrees per second it swings. */
    swingSpeed: 220,
  },
  spots: SPOTS as Readonly<Record<SpotName, Spot>>,
  /** Each room's spot for idling (and anything else) and for phone actions. */
  roomSpots: {
    bedroom: { idle: "bedroomIdle", phone: "bedEdge" },
    bathroom: { idle: "bathroomIdle", phone: "toilet" },
    kitchen: { idle: "kitchenIdle", phone: "kitchenStool" },
    livingArea: { idle: "livingIdle", phone: "couch" },
  } as Readonly<Record<Room, { readonly idle: SpotName; readonly phone: SpotName }>>,
  kimiSpots: KIMI_SPOTS as Readonly<Record<KimiSpotName, KimiSpot>>,
};

/** Where and how he does each pose on his menu, and where the camera stands for it. */
export interface FilmPose {
  readonly room: Room;
  readonly spot: SpotName;
  /** The action of his that puts him there, and how it looks on film: what's changed from the apartment's own look. */
  readonly action: MandoActionName;
  readonly look: LookChange;
  /** Which way the camera is from his face: degrees round from the way he faces, and up from level. */
  readonly from: { readonly turn: number; readonly lift: number };
  /** Lying, "down his body" is towards his feet and not towards the floor. */
  readonly lying?: boolean;
}

const FILM_POSES = {
  // No ring light or camera: in the picture they'd be in front of him.
  deskTalk: { room: "bedroom", spot: "deskStool", action: "filmContent", look: { clip: "sitTalk", room: [] }, from: { turn: 0, lift: 4 } },
  // His phone is what films him, so it isn't in his claws.
  vlog: { room: "livingArea", spot: "livingFilm", action: "filmContent", look: { clip: "vlog", phone: undefined }, from: { turn: 0, lift: 4 } },
  // On his back, filmed from over his feet.
  bedLie: { room: "bedroom", spot: "bed", action: "nap", look: { clip: "lieDown", effects: [] }, from: { turn: 15, lift: 50 }, lying: true },
  couchLie: { room: "livingArea", spot: "couchLie", action: "nap", look: { clip: "lieDown", effects: [] }, from: { turn: 15, lift: 50 }, lying: true },
  couchTalk: { room: "livingArea", spot: "couch", action: "watchTv", look: { clip: "sitTalk", room: [] }, from: { turn: -20, lift: 6 } },
  gaming: { room: "livingArea", spot: "couch", action: "gamingMarathon", look: {}, from: { turn: -25, lift: 8 } },
  cooking: { room: "kitchen", spot: "stove", action: "cookMeal", look: {}, from: { turn: 10, lift: 10 } },
  scrolling: { room: "livingArea", spot: "couch", action: "scrollPhone", look: {}, from: { turn: -25, lift: 12 } },
  cheer: { room: "livingArea", spot: "couch", action: "checkFollowerStats", look: { clip: "cheer", phone: undefined }, from: { turn: -15, lift: 4 } },
  slump: { room: "livingArea", spot: "couch", action: "postContent", look: { clip: "slump", phone: undefined }, from: { turn: -15, lift: 4 } },
} as const satisfies Record<ShotPose, FilmPose>;

const FILM = {
  poses: FILM_POSES as Readonly<Record<ShotPose, FilmPose>>,
  /** Furniture that's out of the picture: what he films with, and the sign that tells viewers what he's doing. */
  hides: ["camera", "ringLight", "neonSign"],
  /** The camera's field of view in degrees, top to bottom: about a phone's. */
  fieldOfView: 55,
  /** Where each angle puts the camera: metres from his face, degrees higher than the pose has it, and how far down his body from his face it looks. */
  angles: {
    closeUp: { distance: 1.1, lift: 0, down: 0.06 },
    medium: { distance: 1.65, lift: 2, down: 0.22 },
    wide: { distance: 2.3, lift: 8, down: 0.4 },
    low: { distance: 1.35, lift: -20, down: 0.08 },
    high: { distance: 1.5, lift: 18, down: 0.15 },
  } satisfies Record<ShotAngle, { distance: number; lift: number; down: number }>,
  /** Never steeper than this, in degrees: straight above him the picture has no up. */
  steepest: 75,
  /** How near each move ends up, as a share of the angle's distance. */
  moves: { zoomTo: 0.8, punchTo: 0.75, punchAt: 0.5, shake: { metres: 0.012, hertz: 5, upDown: 0.73 } },
  /** Seconds he's given to settle into his pose before the first frame. */
  settles: 2,
  /** A soft light from the camera, as a ring light gives: the sun is mostly behind him, which leaves his face dark. */
  fill: { color: "#FFF4E6", intensity: 1.1 },
  /**
   * The inside of his mouth when he talks: an oval lying along the one painted
   * on each face, so it covers it. In metres from where his head turns; it
   * opens from `heightShut` to `heightOpen` (half its height).
   */
  mouth: {
    color: MANDO_COLORS.mouth,
    depth: 0.014,
    heightShut: 0.011,
    heightOpen: 0.034,
    faces: {
      bored: { at: vec3(0.008, 0.116, 0.222), turn: 10, width: 0.03 },
      smug: { at: vec3(0.018, 0.12, 0.222), turn: 28, width: 0.037 },
      guilty: { at: vec3(0, 0.113, 0.222), turn: 0, width: 0.025 },
      excited: { at: vec3(0, 0.107, 0.222), turn: 0, width: 0.048 },
    } satisfies Record<MandoMoodName, { at: Vec3; turn: number; width: number }>,
  },
  /** How good the pictures are before they're joined, from 0 to 1. */
  jpegQuality: 0.92,
  /** The words: their font, and where they go as shares of the picture. Instagram's own buttons cover the bottom fifth and the right edge. */
  text: {
    font: '"Baloo 2", "Noto Color Emoji", sans-serif',
    /** The widest a line may be, and the most lines: longer words are written smaller. */
    width: 0.8,
    mostLines: 2,
    /** How much smaller the letters get at each try, until long words fit. */
    smaller: 0.94,
    weight: 700,
    lineHeight: 1.15,
    /** An outline as thick as this share of the letters keeps words readable on anything. */
    outline: 0.2,
    outlineColor: "#3A2C24",
    title: { y: 0.12, size: 0.085, color: "#FFE3D3" },
    // On his chest. In a close-up that's his mouth, so there they go on his forehead, under the title.
    onScreen: { y: 0.61, closeUpY: 0.25, size: 0.1, color: "#FFD45C" },
    caption: { y: 0.74, size: 0.068, color: "#FFFFFF" },
  },
} as const;

// ---------------------------------------------------------------------------
// The things that go with his hobbies (docs/design/hobbies.md, "Part 3"). The
// server has them made; these are the places they stand in, how they come and
// go, and what a file has to be like to be shown at all.

/** One of the places in the flat for such a thing. Nobody walks or flies there, whether there's something in it or not. */
export interface ItemPlace {
  readonly room: Room;
  /** The middle of the place on the floor plan, and which way what's in it faces (degrees: 0 = +z, 90 = +x). What isn't as deep as the place stands at its back, against the wall. */
  readonly at: FloorPoint;
  readonly facing: number;
  /** The biggest a thing (with its stand) may be there: width, height, depth, seen from its front. A bigger one is made smaller. */
  readonly most: Vec3;
}

/** One of the made-up day's things, as shapes in place of a model file: it stands on the floor at y 0, and its front is +z. */
export interface SampleItem {
  readonly hobby: string;
  readonly level: number;
  readonly words: string;
  readonly price: number;
  readonly place: number;
  /** When he asked for it and when it was there, Sydney time. Only from then on does the made-up world know of it. */
  readonly askedAt: string;
  readonly hereAt: string;
  readonly parts: readonly Part[];
}

/** A chess board, `size` metres wide, with a few pieces on it in two colours. */
function chessBoard(size: number, frame: string, squares: string, [light, dark]: readonly [string, string]): Part[] {
  const square = size / 5;
  const middleOf = (index: number): number => (index - 1.5) * square;
  const piece = (column: number, row: number, tall: number, color: string): Part[] => [
    { shape: "cylinder", radius: square * 0.3, height: tall, at: [middleOf(column), 0.05 + tall / 2, middleOf(row)], color },
    { shape: "sphere", radius: square * 0.27, at: [middleOf(column), 0.05 + tall + square * 0.12, middleOf(row)], color },
  ];
  return [
    { shape: "box", size: [size, 0.05, size], round: 0.02, at: [0, 0.025, 0], color: frame },
    ...[0, 1, 2, 3].flatMap((row) =>
      [0, 1, 2, 3]
        .filter((column) => (row + column) % 2 === 0)
        .map((column): Part => ({ shape: "box", size: [square, 0.012, square], round: 0.005, at: [middleOf(column), 0.051, middleOf(row)], color: squares })),
    ),
    ...piece(0, 0, 0.11, dark),
    ...piece(2, 0, 0.07, dark),
    ...piece(1, 1, 0.07, dark),
    ...piece(3, 2, 0.07, light),
    ...piece(0, 3, 0.07, light),
    ...piece(2, 3, 0.11, light),
  ];
}

const SAMPLE_ITEMS = {
  // The low one: there from the day before, until the better one takes its place.
  travelChess: {
    hobby: "chess",
    level: 2,
    words: "a little travel chess set, two pieces already missing",
    price: 10,
    place: 1,
    askedAt: "2026-12-07T19:30:00+11:00",
    hereAt: "2026-12-08T06:40:00+11:00",
    parts: chessBoard(0.36, "#E0BE98", "#FFF6E8", ["#FFF6E8", "#8A7766"]),
  },
  // The tall one: it turns up soon after the page opens.
  surfboard: {
    hobby: "surfing",
    level: 2,
    words: "a cheap foam board, blue, for someone who mostly lies on it",
    price: 10,
    place: 0,
    askedAt: "2026-12-08T21:10:00+11:00",
    hereAt: "2026-12-09T07:44:00+11:00",
    parts: [
      // Leaning back: built lying down, its nose away from us, and then tipped up.
      joined(
        [
          { shape: "box", size: [0.52, 0.07, 1.76], round: 0.03, corner: 0.25, at: [0, 0, 0], color: "#78B5DB" },
          { shape: "box", size: [0.07, 0.074, 1.6], round: 0.02, at: [0, 0.002, 0], color: "#FFF6E8" },
          { shape: "box", size: [0.5, 0.074, 0.07], round: 0.02, at: [0, 0.002, -0.45], color: "#F28C5B" },
        ],
        [0, 0.875, 0],
        [80, 0, 0],
      ),
    ],
  },
  // The wide one.
  keyboard: {
    hobby: "playing the keyboard",
    level: 3,
    words: "a proper keyboard on legs, so I can stand up and be moody",
    price: 15,
    place: 2,
    askedAt: "2026-12-08T13:00:00+11:00",
    hereAt: "2026-12-09T13:10:00+11:00",
    parts: [
      ...[-0.42, 0.42].flatMap((x): Part[] => [
        { shape: "pipe", radius: 0.022, path: [[x, 0.022, -0.16], [x, 0.7, 0.12]], at: [0, 0, 0], color: GADGET },
        { shape: "pipe", radius: 0.022, path: [[x, 0.022, 0.16], [x, 0.7, -0.12]], at: [0, 0, 0], color: GADGET },
      ]),
      { shape: "box", size: [1.3, 0.11, 0.36], round: 0.045, at: [0, 0.755, 0], color: "#E0603A" },
      { shape: "box", size: [1.14, 0.03, 0.17], round: 0.01, at: [0, 0.81, 0.075], color: "#FFF6E8" },
      ...[-6, -5, -3, -2, -1, 1, 2, 4, 5, 6].map((key): Part => ({ shape: "box", size: [0.045, 0.03, 0.1], round: 0.01, at: [key * 0.084, 0.83, 0.045], color: GADGET })),
      ...[-0.4, -0.28, 0.28, 0.4].map((x): Part => ({ shape: "cylinder", radius: 0.028, height: 0.03, at: [x, 0.82, -0.1], color: BRASS })),
    ],
  },
  // A better one, which takes the first one's place.
  woodenChess: {
    hobby: "chess",
    level: 3,
    words: "a real wooden board with chunky pieces that go clonk",
    price: 15,
    place: 1,
    askedAt: "2026-12-09T08:20:00+11:00",
    hereAt: "2026-12-09T18:55:00+11:00",
    parts: chessBoard(0.5, "#8A5F3F", "#E0BE98", ["#F2C14E", "#4FA37A"]),
  },
} satisfies Record<string, SampleItem>;

/** What bursts out as one turns up, from the middle of it (see `EffectSpec`). `from` names no piece of furniture: it's whichever thing has just come. */
const ITEM_POP: Omit<EffectSpec, "shape" | "colors" | "every" | "burst" | "size" | "opacity"> = {
  from: { of: "furniture", name: "item", at: [0, 0, 0] },
  spread: [0.28, 0.25, 0.22],
  life: 1,
  velocity: [0, 0.5, 0],
  drift: 0.45,
  glow: 0.5,
};

const ITEMS = {
  places: [
    { room: "livingArea", at: [-0.52, -1.15], facing: 0, most: [0.74, 1.3, 0.6] },
    { room: "bedroom", at: [-5.19, -0.5], facing: 90, most: [0.8, 0.95, 0.42] },
    { room: "kitchen", at: [0.3, -3.64], facing: 0, most: [1.5, 0.85, 0.5] },
  ] as readonly ItemPlace[],
  /** A small thing is made no more than this many times bigger. */
  mostBigger: 1.25,
  /**
   * A thing lower than `under` metres gets a small stand, this high, or it
   * couldn't be seen from afar. Its top reaches `beyond` past the thing on
   * every side, but is never narrower than `least`, and grows in steps of
   * `step`, so that things of nearly the same size have the same stand.
   */
  stand: { under: 0.35, height: 0.4, beyond: 0.04, least: 0.4, step: 0.1, top: { thick: 0.07, round: 0.03, color: WOOD.light }, legs: { radius: 0.035, inside: 0.07, color: WOOD.mid } },
  /**
   * What its file may be like. They come from elsewhere, so this is strict:
   * the server lets through at most 6,000 triangles and 1 MB.
   */
  file: { mostBytes: 1_500_000, mostTriangles: 8000, waitSeconds: 20 } as { readonly mostBytes: number; readonly mostTriangles: number; readonly waitSeconds: number },
  /** One that couldn't be loaded is tried again after this many seconds. */
  retrySeconds: 300,
  /** One that isn't shown any more is kept this many seconds, for someone going back and forth in the last day, and then thrown away. */
  keepSeconds: 60,
  /** One turns up while someone's watching: what stood there shrinks away, and the new one grows up from the floor, a little too far at first (`over`: 0 = not at all). */
  comes: { goesSeconds: 0.25, seconds: 0.55, over: 1.7 },
  pops: {
    itemPuff: { ...ITEM_POP, shape: "puff", colors: ["#FFFFFF", "#FFF3E2"], every: 0.015, burst: 14, size: [0.12, 0.26], opacity: [0.85, 0] },
    itemStars: { ...ITEM_POP, shape: "star", colors: ["#FFC928", "#FFD95C", "#F28C5B"], every: 0.04, burst: 9, size: [0.06, 0.03], opacity: [1, 0.7] },
  } satisfies Record<string, EffectSpec>,
  /** The card that says what one is (ui/item-card.ts). Its paper and text are the history panel's. In CSS pixels: the widest it gets, how far over the thing it is, and how near to the window's edges it may come. */
  card: { width: 230, gap: 8, margin: 10 },
  /** How far round a thing still counts as pointing at it, in metres. */
  reach: 0.04,
  samples: SAMPLE_ITEMS as Readonly<Record<keyof typeof SAMPLE_ITEMS, SampleItem>>,
} as const;

export const VISUALS = {
  /** The beach behind the home (its colours come with the light of each time of day, in `daylight`). */
  beach: BEACH,

  renderer: {
    /** Overall brightness after tone mapping. 1 = as lit. */
    exposure: 1.0,
    /** Cap on screen pixel density: sharper above 1, but costs speed. */
    maxPixelRatio: 2,
  },

  /**
   * The surface every toy-like object shares: soft vinyl or felt
   * (art-style.md). Roughness 1 spreads light evenly instead of making shiny
   * highlights; metalness 0 means not metal.
   */
  matte: {
    roughness: 1,
    metalness: 0,
  },

  /** How rounded and smooth the toy shapes are. */
  rounding: {
    /** Default corner rounding for boxes, in metres. */
    box: 0.06,
    /** Smoothness of a box's rounded corners: more = smoother. */
    boxSegments: 4,
    /** How much of a cylinder's rim is rounded off, as a share of its radius (0 to 1). */
    cylinderRim: 0.25,
    /** Points around a curved shape: more = smoother, slower. */
    curveSegments: 32,
    /** Points along each rounded rim or corner curve. */
    rimSegments: 6,
    /** Parts thinner than this (from the middle to the side, in metres: a table's leg, a knob) are drawn with fewer points, as below. */
    thin: { under: 0.06, boxSegments: 2, curveSegments: 16, rimSegments: 4 },
    /** Parts that reach less than this from their middle in every direction, in metres (a knob, a pea), cast no shadow. */
    shadowFrom: 0.08,
    /** Steps along a bent pipe between each two of its points. */
    pipeSegments: 6,
    /** Points along each side of a cloth: more = smoother bumps. */
    clothSteps: 28,
    /** How tightly a cloth follows two bumps side by side: more = a sharper valley between them. */
    clothBlend: 5,
  },

  /** Brightness of glowing parts (TV screen, ring light): 1 = their colour at full strength. */
  glowIntensity: 0.9,

  /** How the light changes through the day (below, `lights` is by day). */
  daylight: DAYLIGHT,
  /**
   * When the time jumps (the made-up day goes from one thing to the next),
   * the light goes over to it: each second it closes about this many times
   * the gap that's left, so 1.5 takes about 2 seconds. It goes there at once
   * if the time goes back, or jumps more than `mostHours`.
   */
  daylightCatchUp: { rate: 1.5, mostHours: 12 },

  lights: {
    /**
     * Soft fill from everywhere: sky colour from above, ground colour from
     * below. It keeps shadows from going black, which is what makes the
     * light feel soft.
     */
    hemisphere: {
      sky: DAY.sky,
      ground: DAY.ground,
      intensity: DAY.soft,
    },
    /** One warm "sun" that casts the shadows, from the front left. */
    key: {
      color: DAY.main,
      intensity: DAY.strength,
      position: DAY.from,
      /** Shadow blur in shadow-map pixels: higher = softer edges. */
      shadowBlur: 3,
      /** Shadow-map resolution (square). Higher = crisper, slower: 2048 would take about 2 ms more for every frame. */
      shadowMapSize: 1024,
      /**
       * What the shadow map takes in, as seen from the light: half the width
       * of its square, and how near to the light it begins and ends, in
       * metres. Only the home has to be in it, for a shadow on the sand is
       * right behind what casts it (a test checks). The closer it fits, the
       * finer its pixels: here 16 mm.
       */
      shadowHalfSize: 8,
      shadowFrom: 4,
      shadowTo: 36,
      /**
       * A point counts as in the shade by what's just off its surface: this
       * many metres, as far as the blur reaches. Any less, and a surface
       * would shade itself here and there, in dots and stripes. And a hair
       * nearer to the light, as a share of the way from `shadowFrom` to
       * `shadowTo`.
       */
      shadowOff: 0.05,
      shadowBias: -0.0003,
    },
  },

  camera: {
    /** Vertical field of view in degrees (three.js measures it in degrees). */
    fov: 29.4,
    /** In a wide window the whole picture is this much lower, as a share of the window's height: it leaves some sky over the back walls, for the cloud he's in while he's out. */
    lower: 0.035,
    near: 0.1,
    far: 200,
    /** Where the camera starts: up and to the side, looking down at the apartment. */
    position: vec3(9.45, 9.69, 13.11),
    /** The point the camera looks at and orbits around. */
    target: vec3(0.2, -0.04, 0.31),
    /**
     * The narrowest window, as width divided by height, the view above was
     * framed for. In a narrower one the camera sees more, to keep the whole
     * home in view.
     */
    narrowestShape: 1.615,
  },

  /**
   * The most furniture lights that can be on together: what Mando does lights
   * one, what Kimi does another, the camera she set up glows on its own, and
   * after dark there are two lamps and the neon sign. Getting ready for more would only make
   * the page slower to open.
   */
  mostLightsOn: 6,

  /** The studio page, which shows one action at a time (src/studio/studio.ts). */
  studio: {
    /** How long every action lasts there, in game minutes. Only shares of it matter. */
    actionMinutes: 60,
    /** Real seconds to play an action from start to end. */
    actionSeconds: 40,
    /** How close the camera may get, to check hands and props (the audience stays farther off). */
    minDistance: 0.6,
    /** The length of a frame when a still is moved on, in seconds. */
    stepSeconds: 1 / 30,
    /** How many seconds a still goes on looking for the gag it's asked for. */
    gagWait: 60,
  },

  /** His own videos: the film page, which draws one shot of one (src/film/film.ts, docs/design/instagram.md). */
  film: FILM,
  /** On a touch screen each small button can be touched this far across and down, in CSS pixels, though it looks no bigger and takes no more room (ui/ui.css). */
  touch: 44,

  orbit: {
    /** Closest and farthest zoom, from the target. */
    minDistance: 4,
    maxDistance: 35,
    /** Steepest the camera can tilt down from straight above. Under 90° keeps it above the floor. */
    maxPolarAngle: degrees(80),
    /** How far it turns to the left and to the right, counted from straight in front of the back wall (it starts at 36°): never round behind the back or the left wall, which would hide him. */
    turns: { from: degrees(-10), to: degrees(100) },
    /** The point it turns round stays this near to the middle of the home, in metres, wherever someone zooms or slides to: the home never goes out of the picture. */
    reach: 6,
    /** In a window lower than this many CSS pixels, a drag or a swipe turns it just as far as it would in one this tall. Without it, a short swipe on a phone held sideways went half way round. */
    steadyUnder: 810,
    /** Glide after letting go: lower = longer glide. */
    dampingFactor: 0.08,
  },

  /** The ground the home stands on: only its shadows show on it, the sand is in the picture behind (scene/beach.ts). Its width and depth: as far as the longest shadow falls (a test checks). */
  floor: { size: 26 },

  /** The closer view, for someone who asks for it: one fixed place for the camera per room, near enough to see his face at every spot there. */
  closerView: {
    rooms: {
      // All from much the same side as the camera starts, only lower, so going from room to room it slides along and hardly turns. The living area's is from a little further left, for the front door not to hide the TV.
      bedroom: { position: vec3(0.2, 3.45, 2.7), target: vec3(-2.8, 0.95, -1.75) },
      bathroom: { position: vec3(-0.78, 3.27, 6.44), target: vec3(-3.5, 1.15, 2.55) },
      // Near enough to the TV to look down over it: he carries his food past behind it.
      kitchen: { position: vec3(6.8, 4.2, 1.6), target: vec3(3.2, 1, -2.35) },
      livingArea: { position: vec3(5.34, 3.68, 7.16), target: vec3(2.35, 0.75, 1.3) },
    },
    /** He's in a room from this far inside its edges on, in metres. Nearer them he's still in the one he came from: standing in a doorway, he'd have the camera going back and forth. */
    inside: 0.3,
    /** A room he walks through for fewer metres than this is left out: the camera goes on to the next one at once. */
    crossing: 2.5,
    /** Seconds the camera takes to glide there, to the next room, or back. */
    glideSeconds: 1.4,
    /** The page opens with it on in a window taller than it's wide and narrower than this many CSS pixels: a phone held upright. He's about 35 pixels tall in the whole home there. */
    opensUnder: 600,
  },

  apartment: {
    rooms: ROOMS,
    walls: WALLS,
    furniture: FURNITURE,
    /** Room floors: thickness, rounding, and the seam left between neighbouring rooms. */
    floorThickness: 0.12,
    floorRound: 0.04,
    floorSeam: 0.04,
    /** The thin slab under all of them, which shows in the seams: without it, seen from above, the sea would. */
    floorBase: { color: "#EFE6DC", thickness: 0.02, round: 0.005 },
    wall: {
      color: "#FBF1E6",
      thickness: 0.16,
      round: 0.06,
    },
  },

  /** Particles: what each effect lets out, the shapes they can have, and how finely those are drawn. */
  effects: EFFECTS,
  /** What bursts from his phone, once each, when the log says how his video did or what his numbers are. */
  eventPops: EVENT_POPS,
  /** What he does about it, and how long he stays for it. */
  popReactions: POP_REACTIONS,
  /** What he does when he finds what he was searching for: holds it up (how each is held), and for how many seconds before he goes on. Longer when he has caught Kimi: from `looksAtHer` seconds on he looks at her. */
  found: {
    clip: "found" as ClipName,
    holds: { phone: FOUND_PHONE, controller: FOUND_CONTROLLER } as Readonly<Record<ItemName, PropHold>>,
    seconds: { unseen: 2, caught: 3 },
    looksAtHer: 0.7,
  },
  /** News that comes while he's still on his way there with his phone waits for him, this many seconds at most, and what he does next waits too. Then it's dropped. */
  newsKeeps: 6,
  /** However short of time he is, he takes at least this many seconds over his news before he goes on. */
  newsGets: 1.6,
  particleShapes: PARTICLE_SHAPES,
  particleDetail: { curveSegments: 14, rimSegments: 4 },
  /** The picture on a soft puff, in pixels each way. */
  softPuffPixels: 32,

  /** The moving pictures on the TV. */
  pictures: {
    /** The grid each is painted on: few squares, blurred up to size. */
    columns: 64,
    rows: 36,
    /** How many times a second a picture is repainted: enough to look smooth, and less work than at every frame. */
    perSecond: 18,
    /** How soft a shape's edge is, as a share of its size. */
    softness: 0.25,
    /** How far past the sides a drifting shape goes before it comes back, as a share of the picture. */
    wrapMargin: 0.2,
    specs: PICTURES,
  },

  /** What the furniture does in answer to them: which of its pieces each reaction switches on. */
  reactions: REACTIONS,
  reactionMotion: {
    /** Seconds a light or screen takes to come up to full, or go dark. */
    fadeSeconds: 0.4,
    /** Degrees per second a hinged piece (the fridge's door) swings. */
    swingSpeed: 160,
    /** His blanket, as he breathes: the seconds each breath takes (as long as his lying clip, so the two go together). How much it rises is in the bumps under it (`UNDER_BLANKET`). */
    breath: { seconds: 5 },
  },

  /** The neon sign's letters (scene/neon-sign.ts). What it says is in ui/sign-words.ts, and the light it throws with the furniture. Sizes in metres. */
  neonSign: {
    size: NEON_SIGN.size,
    up: NEON_SIGN.up,
    /** How far its letters stand out from the middle of its panel. */
    lettersOut: 0.028,
    /** How many pixels wide it's painted: enough for the closer view. */
    pixels: 1024,
    /** How sharp the letters stay when seen from the side: 1 (blurred) to 16. */
    sharpness: 8,
    /** A bold, rounded font if the computer has one. */
    font: { weight: 600, family: 'ui-rounded, "Trebuchet MS", "DejaVu Sans", sans-serif' },
    /** Each line: how tall, how far up from the middle, its colour, and the pale middle of its tubes. Words too long for the panel are made smaller. */
    lines: {
      top: { size: 0.38, up: 0.17, ...NEON.pink },
      bottom: { size: 0.24, up: -0.21, ...NEON.cyan },
    } satisfies Record<string, NeonLine>,
    /** How thick the tubes are, and how far each layer of their glow reaches, as shares of the letters' height. */
    tube: 0.07,
    blurs: [0.35, 0.17, 0.08],
    /** The room left at each side, as a share of the width. */
    margin: 0.05,
    /** How brightly it shines (1: full): by day, after dark, and while he's asleep. */
    light: { day: 0.9, night: 0.8, asleep: 0.35 },
    /** Seconds it takes to come on from dark, or go out. */
    fadeSeconds: 0.6,
    /** When its words change it dips twice: how much of its light it gives, until how many seconds in. If they change often, at most once in this many seconds. */
    flicker: {
      steps: [
        { until: 0.1, light: 0.35 },
        { until: 0.22, light: 0.85 },
        { until: 0.32, light: 0.5 },
        { until: 0.5, light: 0.9 },
      ],
      atMostEvery: 4,
    },
    /** When game time runs fast, its clock moves on only once in this many real seconds. */
    clockSeconds: 2,
    /** The glow on the wall round it: how far it reaches, its colour and strength (1: solid), how far it stands out from the panel's middle (just off the wall), how far under the wall's top it stops, and the small grid it's painted on. */
    glow: { spread: 0.45, color: "#FF8FB8", strength: 0.4, out: -0.015, underTop: 0.03, columns: 48, rows: 24 },
  },
  /** The things that go with his hobbies: their places, and how they come and go. */
  items: ITEMS,
  /** The cloud he's in while he's out, and the gags: his there, and Kimi's home alone. */
  cloud: CLOUD,
  gags: GAGS,

  characters: CHARACTERS,
  /** The things Mando holds while he does something (spatula, controller, box…). */
  props: PROPS as Readonly<Record<PropName, PartGroup>>,
  /** Where the phone and controller lie when nobody holds them. */
  propSpots: PROP_SPOTS as Readonly<Record<keyof typeof PROP_SPOTS, { readonly at: Vec3; readonly turn: Vec3 }>>,

  /**
   * Speech and thought bubbles over the characters' heads (step 7). Sizes in
   * CSS pixels, except `headroom` and `headHalf` (metres in the 3D world).
   */
  bubbles: {
    /** Mando's: warm coral tones (art-style.md). */
    mando: {
      speechFill: "#FFF1E8",
      speechEdge: "#F28C5B",
      thoughtFill: "#FFE3D3",
      thoughtEdge: "#E9A27F",
      text: "#4B3A2F",
    },
    /** Kimi's: blue and purple. */
    kimi: {
      speechFill: "#EEF1FE",
      speechEdge: "#5C7FE8",
      thoughtFill: "#EFE9FC",
      thoughtEdge: "#8B6BDA",
      text: "#2B3470",
    },
    /** How far above the top of each head the bubbles start, in metres. */
    headroom: 0.12,
    fontSize: 14,
    /** The widest a bubble grows before its text wraps. */
    maxWidth: 240,
    padding: 10,
    /** Corner rounding of a speech bubble. Thought bubbles are fully rounded clouds. */
    round: 16,
    edgeWidth: 2,
    /** Space between a character's two bubbles (both show at once only when looking back). */
    gap: 6,
    /** How close to the window's edges they may come (CSS pixels); they slide inwards to stay inside. */
    margin: 8,
    /** They keep `gap` from his needs and the rent too, in the top corners: past those, if that is no more than this many CSS pixels sideways, or else down under them. */
    aside: 70,
    /** They slide there: each second they close about this many times the gap that's left. */
    slideRate: 10,
    /** How far each head reaches to each side, in metres: bubbles pushed down from the window's top go past it. */
    headHalf: { mando: 0.32, kimi: 0.26 },
    /** Size of the little "…" puff a bubble shrinks to once read. */
    puffSize: 26,
    /** A line that went unheard: how strong its edge and its letters are (1 = as ever). Its fill stays solid, so it can be read over anything. */
    unheard: { edge: 0.4, text: 0.7 },
    /**
     * How long each bubble stays open, in seconds: long enough to read its
     * text, about 16 letters a second. start + perCharacter × its length, and
     * never under min or over max.
     */
    readSeconds: { start: 1, perCharacter: 0.06, min: 2.5, max: 9 },
    /** Someone who isn't yet where they say their line (or has only just come home, and isn't there to be seen thinking) is waited for at most this many seconds. */
    waitForPlace: 5,
    /** What they do waits until their thought has been read, if that takes no more than this share of its own time. In a fast-forward it's often more: then they begin as they think. */
    thinkShare: 0.5,
    /** With newer turns waiting, what's up and the lines before them get this many seconds each, not all the time they take to read. */
    hurried: 2.5,
    /** The puff: how many seconds it stays, the last `fade` of them fading away. */
    puffSeconds: { up: 3, fade: 0.6 },
  },

  /** The history panel: a character's past thoughts, speech and actions (step 7). */
  history: {
    /** The most entries kept; the oldest go first. */
    limit: 500,
    /** Panel width in CSS pixels (narrower screens get the whole width). */
    width: 380,
    /** Text size in CSS pixels; the panel's other sizes are in proportion to it. */
    fontSize: 14,
    /** Rounding of the panel's inner corners and its entries, in CSS pixels. */
    round: 16,
    /** Seconds it takes to slide in or out. */
    slideSeconds: 0.25,
    /** The panel's own colours: paper-like, with muted grey for world events. */
    background: "#FBF7F1",
    text: "#3A2C24",
    muted: "#8C8079",
    /** How close to the bottom (CSS pixels) still counts as "at the bottom", so new entries keep scrolling into view. */
    followSlack: 40,
    /** Times are shown in the apartment's time zone. */
    timeZone: "Australia/Sydney",
    /** Events left out: the turn above them already says the same (he started scrolling his phone), or it's only for the log (how lucky the week will be). */
    hiddenEvents: ["actionStarted", "actionFinished", "kimiActionStarted", "kimiActionFinished", "luckWeekRolled"] as readonly string[],
  },

  /**
   * The public map of his interests (ui/map-panel.ts): a sheet over the home,
   * and the whole window on a phone. Its paper, text and text size are the
   * history panel's. Sizes in CSS pixels.
   */
  map: {
    /** The sheet, if the window has room for it, and the gap it leaves to the window's edges. */
    width: 1080,
    height: 780,
    edge: 24,
    /** How dark the home behind it gets (0: not at all, 1: black). */
    dark: 0.4,
    /** Opened again within this many minutes, it shows the answer it already has: the world only moves every 5. */
    keepMinutes: 5,
    /** With no answer after this many seconds, it says it couldn't be fetched. */
    waitSeconds: 15,
    /**
     * How he stands with a topic. Coral, teal and lavender were checked to stay
     * apart for the colour-blind; what he's done with and what he never liked
     * are meant to be greyish. The word is always beside the colour too.
     */
    colors: { hobby: "#E8743B", interest: "#2B9C8C", faded: "#9A82E6", dropped: "#6B5A4C", meh: "#BDB3A6" },
    /**
     * The tree: a row for each topic, what grew out of it under it and
     * `indent` further in. Trees stand side by side in columns at least
     * `column.least` wide. In a deep tree the steps get smaller, down to
     * `indentLeast`, so a name always keeps `nameRoom`.
     */
    tree: { row: 46, indent: 32, indentLeast: 10, nameRoom: 130, column: { least: 250, most: 360, gap: 24 }, gap: 12, line: 2.5, bend: 10 },
    /** A topic's dot by how often he looked it up: its radius the first time, and from `fullAt` times on. In between, its area grows evenly. */
    dot: { least: 6, most: 19, fullAt: 25 },
    /** The little round badge with a hobby's level. */
    badge: 18,
    /**
     * The chart of his scores. `left` and `bottom` are the room for the numbers
     * and the dates. What happened is marked in rows over it: a mark too close
     * to the one before goes a row higher, with at most `rows` of them. It
     * covers at least `leastDays`, so one score isn't a chart of a moment.
     */
    chart: { height: 130, left: 24, right: 12, bottom: 20, fontSize: 11, line: 2, dot: 4, ring: 2, touch: 12, grid: [0, 5, 10], leastDays: 1, mark: { radius: 9, gap: 3, line: 2, rows: 3 } },
  },

  /**
   * The who's-who card (ui/who-card.ts), bottom left, or below the home
   * on a phone. The small button that brings it back is in the same corner.
   * Its paper and text are the history panel's. Sizes in CSS pixels. A test
   * checks it's over nobody.
   */
  whoCard: {
    width: 300,
    /** Its width on a window taller than it's wide, if there's room for it. */
    widthBelow: 480,
    /** Gap between it and the window's edge. */
    edge: 14,
    /** Where it has to go over the Closer button (on a phone): the gap under it. The line behind the scenes (`?stats`) starts this high too. */
    overCloser: 56,
    /** The tallest it may get, beside the home and below it; past that it scrolls. */
    tallest: { beside: 276, below: 222 },
    /** The size of their faces. */
    face: 46,
  },

  /**
   * The banner when the rent is taken (ui/moments.ts): along the bottom,
   * where heads and bubbles hardly ever come. It looks like the neon sign: its dark
   * panel, the first words in the colour of one of its lines and the rest in
   * the pale middle of its tubes. Sizes in CSS pixels, times in seconds.
   */
  moments: {
    /** How long it stays, with its coming in and its fading away. */
    seconds: 8,
    comes: 0.4,
    goes: 0.7,
    /** When he has moved out, the whole window goes dark in its place, as the boxes go: how long in all, the last `goes` of it getting light again. */
    dark: { seconds: 3.2, goes: 1 },
    /** Its first words: on a wide screen, and on a narrow or low one. Then what it cost. */
    titleSize: { wide: 34, narrow: 26 },
    textSize: 16,
    panel: "#2E2138",
    text: NEON.cyan.core,
    evicted: NEON.pink.color,
    paid: NEON.cyan.color,
  },

  /**
   * The display along the top of the window: how Mando is (top left), his
   * coins and followers, and the rent they're for (top right). With `?stats` in the address, also a
   * slim line at the bottom left with what's behind the scenes, for the
   * author. Their paper and text colours are the history panel's. Sizes in
   * CSS pixels.
   */
  stats: {
    /** Gap between the display and the window's edges. */
    inset: 16,
    /** Text size; the gaps are in proportion to it. */
    fontSize: 14,
    /** How solid the display is while the apartment is offline, as what it says may be old (1: as ever). */
    offline: 0.45,
    /** The pictures' size, on a wide screen and on a narrow one (a phone). */
    picture: { wide: 42, narrow: 30 },
    /** A need's bar: how long (on a wide screen and a narrow one), and how thick. */
    bar: { wide: 78, narrow: 26, height: 12 },
    /** How long a change ("+15") floats before it's gone, and how long a bad need's picture takes to rock once, in seconds. */
    changeSeconds: 1.8,
    rockSeconds: 1.6,
    /** How far back the graphs go: one game day (24 game hours), in milliseconds. */
    windowMs: 24 * 60 * 60 * 1000,
    /**
     * The most samples kept for the graphs, oldest dropped first. The world
     * sends about one update per 5 game minutes (288 a day), so this only
     * matters if updates come much faster.
     */
    sampleLimit: 2000,
    /**
     * Each need's graph, on the card that opens under it. Its scale is always
     * 0 to 100 and its width always one game day, ending now, so the graphs
     * can be compared. `left` and `bottom` are the room for the numbers and
     * the words along its edges, and `fontSize` their size. Now is a dot, with
     * a ring of the card's paper round it. The line and the dot are the bar's
     * colour, `ink` of it and the rest the text's, or the yellow would be too
     * pale on the paper; `fill` is how strong the colour under the line is
     * (1: solid). `labelGap` is between the numbers and the graph, `labelLift`
     * from the bottom edge to the words. Until it covers `underHours` there's
     * hardly a line to see, so a hint says why, as high up as the value `at`.
     */
    trend: { width: 220, height: 92, left: 26, bottom: 17, fontSize: 10, lineWidth: 2, dotRadius: 4, ring: 2, ink: 0.7, fill: 0.22, grid: [0, 50, 100], labelGap: 6, labelLift: 2, hint: { at: 25, underHours: 3 } },
    /**
     * The colours of a bar and its graph by how good the need is now. Good is the art style's leaf
     * green; warning and bad are deeper steps of its hibiscus yellow and
     * Mando's coral, because the palette's own pair were too alike to tell
     * apart at a glance and the yellow too pale on the panel's paper.
     */
    colors: { good: "#4FA37A", warning: "#E9A93A", bad: "#E0603A" },
    needs: {
      hunger: { label: "Hunger", highIsBad: false, warning: 40, bad: 15, words: { warning: "hungry", bad: "starving" } },
      cleanliness: { label: "Cleanliness", highIsBad: false, warning: 40, bad: null, words: { warning: "wants a shower", bad: "" } },
      energy: { label: "Energy", highIsBad: false, warning: 30, bad: 15, words: { warning: "tired", bad: "exhausted" } },
      boredom: {
        label: "Fun",
        highIsBad: true,
        warning: 50,
        bad: 75,
        words: { warning: "restless", bad: "resists work" },
        worst: { above: 90, word: "unbearable" },
      },
    } as Readonly<Record<keyof Needs, NeedBandSpec>>,
    /**
     * The rent he's saving for. `coins` is the world's rent (`rentPerWeek` in
     * the sim's dials.ts; a test keeps them the same), since the world doesn't
     * send it. Short with no more than `lastHours` left is bad: one day's
     * shifts can't make up a whole week. Its bar is this long, in CSS pixels.
     */
    rent: { coins: 100, lastHours: 24, bar: { wide: 168, narrow: 128 } },
    /** Fortune runs 0 to 1; shown with this many decimals. */
    fortuneDecimals: 2,
  },

  /** Telling a click on a character from a drag that turns the camera. */
  pick: {
    /** The pointer may move at most this far (CSS pixels) between press and release. */
    clickPixels: 5,
    /** And be released within this many seconds. */
    clickSeconds: 0.4,
  },

  /** The world server. */
  live: {
    /** Where it is while developing, with `?live` in the address. The built page finds it at its own address (src/data/which-world.ts). */
    url: "ws://127.0.0.1:8787/",
    /** Seconds between tries when the connection drops. */
    retrySeconds: 3,
    /** Seconds between tries when too many people are watching. */
    fullRetrySeconds: 30,
    /** Seconds of trying before the page says the apartment is offline. A short break in the connection is over by then. */
    offlineSeconds: 10,
  },
  /**
   * The game time shown between updates (src/data/display-clock.ts), so
   * things within an action can move on while the next update is on its way.
   */
  displayClock: {
    /** Watching live: how far past the last update the shown time may run, in game minutes (about two of the world's 5-minute ticks). */
    maxAheadMinutes: 10,
    /** Watching live in real time: the page opens somewhere between two of the world's steps, and this is how far on from the last one it may begin, in game minutes (one step). */
    stepMinutes: 5,
    /** Watching live in fast-forward: how many recent updates its pace is measured over. */
    paceSamples: 4,
  },

  /** Looking back over the last game day (src/data/look-back.ts). */
  lookBack: {
    /** How far back it goes, in game hours: as far as the world server keeps (`viewer.backlogHours` in the sim's dials.ts; a test keeps them the same). */
    hours: 24,
    /** After a jump to another moment, everything is moved on by this many seconds at once, in this many steps, before it's shown: lights, doors and steam are then as if it had been going on for a while. */
    settles: { seconds: 3, steps: 30 },
    /** Live, and the page has been out of sight for this many seconds (another tab): it starts afresh at now, instead of playing what happened meanwhile. */
    awaySeconds: 30,
    /**
     * The slider (ui/look-back-bar.ts), along the bottom. Its paper and text
     * are the history panel's, and its marks the colours of the bubbles and
     * the needs. Sizes in CSS pixels. `corners` is the room it leaves for the
     * buttons left and right of it, on a window wider than it's tall
     * (`leftNarrow`: where two of them are only their picture); on one
     * taller than wide it has a row of its own, and they go over that. It
     * gets no longer than `most`. `row` is how tall the part over it is, with
     * the moment that's shown: one line, or two with little width.
     */
    bar: { height: 44, most: 680, corners: { left: 350, leftNarrow: 236, right: 134 }, button: 34, thumb: 20, line: 6, mark: { width: 4, height: 16 }, row: { wide: 40, tall: 54 } },
  },

  /** Playback of the mock day (src/data/mock-script.ts), shown when the page isn't watching the world server. */
  mock: {
    /** Midnight at the start of the first mock day, Sydney time (+11:00 in summer). */
    firstMidnight: "2026-12-09T00:00:00+11:00",
    /** The first rent deadline after it: 12am Monday, Sydney time. */
    firstRentDue: "2026-12-14T00:00:00+11:00",
    /** How many game minutes apart the graphs' points are for the day before the page opens. */
    needsEveryMinutes: 10,
    /** Real seconds between beats of the script: long enough for Mando to walk to his spot and settle, and to see what he does there. A beat can ask for longer. */
    secondsPerBeat: 20,
    /**
     * Where the day opens, for somebody who sees the page for the first time:
     * he's just up and can't find his phone, and Kimi, who hid it, tells him
     * about his day. They say each other's names, and then he searches the
     * whole home. What came before is in the history. `at` is the time of one
     * of the script's beats; `firstBeatAfter` is in real seconds.
     */
    opens: { at: "07:33" as `${number}:${number}`, firstBeatAfter: 1 },
  },
};

/**
 * The shape of the visuals config. Values are plain strings and numbers, so a
 * test or a variant can pass a different config with other values.
 */
export type Visuals = typeof VISUALS;
