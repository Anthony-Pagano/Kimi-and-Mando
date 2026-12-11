// Every tunable visual value for the viewer: colours, sizes, positions,
// speeds. Nothing visual is hard-coded anywhere else (packages/viewer/CLAUDE.md).
// Colours follow docs/design/art-style.md: soft, warm, toy-like.
//
// Units: lengths in metres (three.js units), colours as hex strings. Angles
// are in degrees where written as `turn` or `fov`, and in radians elsewhere
// (converted with `degrees(…)`). Positions are [x, y, z] with y pointing up.

import type { Room } from "@kimi-mando/shared";

/** A position or direction: [x, y, z], with y pointing up. */
export type Vec3 = readonly [x: number, y: number, z: number];

/** Writes a position as a Vec3, so its type stays three numbers. */
const vec3 = (x: number, y: number, z: number): Vec3 => [x, y, z];

/** Degrees to radians, so angles can be written the readable way. Used across the viewer. */
export const degrees = (deg: number): number => (deg * Math.PI) / 180;

/**
 * One rounded piece of a model (a couch is a base, a back, two arms and
 * cushions). Only rounded shapes exist, so nothing can have a sharp edge
 * (art-style.md). Positions are the part's centre, in metres, relative to the
 * model's own origin on the floor. `turn` is a rotation in degrees around
 * x, y and z. `glow` makes a part give off its own light (a TV screen, the
 * ring light).
 */
export type Part =
  | {
      readonly shape: "box";
      /** Width (x), height (y), depth (z). */
      readonly size: Vec3;
      /** Corner rounding; leave out for the default (`VISUALS.rounding.box`). */
      readonly round?: number;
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
    };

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
  readonly turn?: number;
  readonly parts: readonly Part[];
}

// ---------------------------------------------------------------------------
// The apartment (docs/design/premise-and-world.md: four rooms). A dollhouse
// seen from the front right: 11 m wide (x −5.5 to 5.5), 8 m deep (z −4 at
// the back to 4 at the front). Layout and reasons in
// packages/viewer/plans/2026-12-11-viewer-step-3-apartment.md.

const ROOMS: Readonly<Record<Room, RoomSpec>> = {
  bedroom: { x: [-5.5, -1], z: [-4, 1], floorColor: "#EADCF0" },
  bathroom: { x: [-5.5, -1], z: [1, 4], floorColor: "#D9ECF1" },
  kitchen: { x: [-1, 5.5], z: [-4, -1.5], floorColor: "#DDEBDC" },
  livingArea: { x: [-1, 5.5], z: [-1.5, 4], floorColor: "#F3E4D2" },
};

/** Wall heights: the back and left walls are full; inside walls are low enough to see over; the cut-away front and right are a rim. */
const WALL_HEIGHT = { full: 2.6, half: 1, rim: 0.3 };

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
const GADGET = "#4A4A5A";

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

const FURNITURE: readonly FurnitureSpec[] = [
  // --- Living area -------------------------------------------------------
  {
    name: "rug",
    room: "livingArea",
    at: [2.3, 1.2],
    parts: [{ shape: "box", size: [3, 0.03, 2], round: 0.015, at: [0, 0.015, 0], color: "#F4CDBE" }],
  },
  {
    // Faces the TV (towards the back, −z).
    name: "couch",
    room: "livingArea",
    at: [2.3, 2.9],
    parts: [
      { shape: "box", size: [2.3, 0.4, 0.95], round: 0.12, at: [0, 0.2, 0], color: "#7FB3AE" },
      { shape: "box", size: [2.3, 0.6, 0.28], round: 0.12, at: [0, 0.6, 0.34], color: "#7FB3AE" },
      { shape: "box", size: [0.28, 0.55, 0.95], round: 0.12, at: [-1.15, 0.45, 0], color: "#74A8A3" },
      { shape: "box", size: [0.28, 0.55, 0.95], round: 0.12, at: [1.15, 0.45, 0], color: "#74A8A3" },
      { shape: "box", size: [1, 0.18, 0.7], round: 0.08, at: [-0.5, 0.48, -0.08], color: "#9CCBC4" },
      { shape: "box", size: [1, 0.18, 0.7], round: 0.08, at: [0.5, 0.48, -0.08], color: "#9CCBC4" },
    ],
  },
  {
    name: "coffeeTable",
    room: "livingArea",
    at: [2.3, 1.4],
    parts: [
      { shape: "box", size: [1.1, 0.12, 0.6], round: 0.05, at: [0, 0.4, 0], color: WOOD.light },
      ...legs(0.45, 0.2, 0.34, 0.05, WOOD.mid),
    ],
  },
  {
    name: "tvStand",
    room: "livingArea",
    at: [2.3, -1.05],
    parts: [{ shape: "box", size: [1.8, 0.45, 0.45], round: 0.08, at: [0, 0.225, 0], color: WOOD.mid }],
  },
  {
    // Faces the couch (towards the front, +z).
    name: "tv",
    room: "livingArea",
    at: [2.3, -1.1],
    restsOn: "tvStand",
    parts: [
      { shape: "box", size: [0.4, 0.06, 0.2], round: 0.03, at: [0, 0.48, 0], color: GADGET },
      { shape: "box", size: [1.5, 0.88, 0.1], round: 0.05, at: [0, 0.95, 0], color: GADGET },
      { shape: "box", size: [1.36, 0.74, 0.02], round: 0.01, at: [0, 0.95, 0.05], color: "#2E3A55", glow: "#3B4F7A" },
    ],
  },
  {
    // Stands in the gap in the right-hand rim. Its origin is the hinge (the
    // front edge), so turning it swings the door open.
    name: "frontDoor",
    room: "livingArea",
    at: [5.42, 3.1],
    parts: [
      { shape: "box", size: [0.08, 2.1, 1], round: 0.04, at: [0, 1.05, -0.5], color: "#E8A87C" },
      { shape: "sphere", radius: 0.05, at: [-0.06, 1, -0.88], color: "#F2C14E" },
    ],
  },
  // --- Kitchen ---------------------------------------------------------------
  {
    name: "counter",
    room: "kitchen",
    at: [1.9, -3.6],
    parts: [
      { shape: "box", size: [3.6, 0.86, 0.62], at: [0, 0.43, 0], color: "#F3E6D3" },
      { shape: "box", size: [3.7, 0.06, 0.68], round: 0.03, at: [0, 0.89, 0], color: "#D9C7A0" },
      { shape: "sphere", radius: 0.03, at: [-1.2, 0.65, 0.32], color: WOOD.mid },
      { shape: "sphere", radius: 0.03, at: [0, 0.65, 0.32], color: WOOD.mid },
      { shape: "sphere", radius: 0.03, at: [1.2, 0.65, 0.32], color: WOOD.mid },
    ],
  },
  {
    // Sits on the counter top.
    name: "stove",
    room: "kitchen",
    at: [1, -3.6],
    restsOn: "counter",
    parts: [
      { shape: "box", size: [0.8, 0.03, 0.55], round: 0.012, at: [0, 0.935, 0], color: "#5A5560" },
      { shape: "cylinder", radius: 0.11, height: 0.02, at: [-0.2, 0.955, -0.13], color: "#3A3640" },
      { shape: "cylinder", radius: 0.11, height: 0.02, at: [0.2, 0.955, -0.13], color: "#3A3640" },
      { shape: "cylinder", radius: 0.11, height: 0.02, at: [-0.2, 0.955, 0.13], color: "#3A3640" },
      { shape: "cylinder", radius: 0.11, height: 0.02, at: [0.2, 0.955, 0.13], color: "#3A3640" },
    ],
  },
  {
    // Sits in the counter top.
    name: "sink",
    room: "kitchen",
    at: [2.8, -3.6],
    restsOn: "counter",
    parts: [
      { shape: "box", size: [0.7, 0.04, 0.45], round: 0.02, at: [0, 0.93, 0], color: "#CFE6EA" },
      { shape: "capsule", radius: 0.03, length: 0.25, at: [0, 1.08, -0.2], color: METAL },
      { shape: "capsule", radius: 0.025, length: 0.15, at: [0, 1.2, -0.12], turn: [90, 0, 0], color: METAL },
    ],
  },
  {
    name: "fridge",
    room: "kitchen",
    at: [4.7, -3.5],
    parts: [
      { shape: "box", size: [0.85, 1.9, 0.8], round: 0.12, at: [0, 0.95, 0], color: "#BFE0E6" },
      { shape: "box", size: [0.8, 0.03, 0.03], round: 0.012, at: [0, 1.25, 0.4], color: "#A9CDD4" },
      { shape: "capsule", radius: 0.03, length: 0.35, at: [-0.3, 1.55, 0.43], color: PORCELAIN },
      { shape: "capsule", radius: 0.03, length: 0.35, at: [-0.3, 0.8, 0.43], color: PORCELAIN },
    ],
  },
  {
    name: "kitchenTable",
    room: "kitchen",
    at: [3.5, -2.2],
    parts: [
      { shape: "cylinder", radius: 0.45, height: 0.06, at: [0, 0.75, 0], color: WOOD.light },
      { shape: "cylinder", radius: 0.06, height: 0.72, at: [0, 0.36, 0], color: WOOD.mid },
      { shape: "cylinder", radius: 0.25, height: 0.04, at: [0, 0.02, 0], color: WOOD.mid },
      // A stool beside it.
      { shape: "cylinder", radius: 0.2, height: 0.08, at: [-0.75, 0.5, 0], color: "#E8A87C" },
      { shape: "cylinder", radius: 0.04, height: 0.46, at: [-0.75, 0.23, 0], color: WOOD.mid },
      { shape: "cylinder", radius: 0.16, height: 0.03, at: [-0.75, 0.015, 0], color: WOOD.mid },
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
      { shape: "box", size: [1.7, 1, 0.16], round: 0.08, at: [0, 0.5, -1.08], color: WOOD.dark },
      { shape: "box", size: [1.5, 0.22, 2], round: 0.1, at: [0, 0.41, 0.02], color: "#FFF8F0" },
      { shape: "box", size: [1.54, 0.08, 1.3], round: 0.04, at: [0, 0.55, 0.35], color: "#9DB7E0" },
      { shape: "box", size: [0.9, 0.16, 0.4], round: 0.08, at: [0, 0.58, -0.72], color: PORCELAIN },
    ],
  },
  {
    name: "nightstand",
    room: "bedroom",
    at: [-3, -3.6],
    parts: [
      { shape: "box", size: [0.45, 0.5, 0.4], round: 0.06, at: [0, 0.25, 0], color: WOOD.light },
      { shape: "cylinder", radius: 0.06, height: 0.2, at: [0, 0.6, 0], color: "#F2C14E" },
      { shape: "cylinder", radius: 0.14, height: 0.16, at: [0, 0.78, 0], color: "#FFE3D3", glow: "#FFE3D3" },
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
      { shape: "box", size: [1.2, 0.06, 0.6], round: 0.03, at: [0, 0.74, 0], color: WOOD.light },
      ...legs(0.54, 0.24, 0.71, 0.04, WOOD.mid),
    ],
  },
  {
    // On a little tripod on the desk, pointing at the stool.
    name: "camera",
    room: "bedroom",
    at: [-1.45, -2.4],
    turn: -90,
    restsOn: "desk",
    parts: [
      { shape: "cylinder", radius: 0.015, height: 0.24, at: [0, 0.89, 0.05], color: GADGET },
      { shape: "box", size: [0.2, 0.13, 0.12], round: 0.03, at: [0, 1.02, 0.05], color: GADGET },
      { shape: "cylinder", radius: 0.045, height: 0.08, at: [0, 1.02, 0.15], turn: [90, 0, 0], color: "#2E2E38" },
    ],
  },
  {
    // Around the camera, facing the stool.
    name: "ringLight",
    room: "bedroom",
    at: [-1.45, -2.4],
    turn: -90,
    restsOn: "desk",
    parts: [
      { shape: "torus", radius: 0.22, tube: 0.03, at: [0, 1.02, 0.02], color: "#FFF8EE", glow: "#FFF1DA" },
      { shape: "capsule", radius: 0.015, length: 0.03, at: [0, 0.8, 0.02], color: GADGET },
    ],
  },
  {
    // Where Mando sits to film, facing the camera (and the viewer).
    name: "stool",
    room: "bedroom",
    at: [-2.25, -2.4],
    parts: [
      { shape: "cylinder", radius: 0.22, height: 0.08, at: [0, 0.48, 0], color: "#E8A87C" },
      { shape: "cylinder", radius: 0.04, height: 0.44, at: [0, 0.22, 0], color: WOOD.mid },
      { shape: "cylinder", radius: 0.18, height: 0.03, at: [0, 0.015, 0], color: WOOD.mid },
    ],
  },
  // --- Bathroom ----------------------------------------------------------------
  {
    // In the back-left corner of the bathroom, a short curtain on a rail on its open side.
    name: "shower",
    room: "bathroom",
    at: [-4.85, 1.65],
    parts: [
      { shape: "box", size: [1.1, 0.1, 1.1], round: 0.05, at: [0, 0.05, 0], color: "#CFE6EA" },
      { shape: "cylinder", radius: 0.025, height: 1.9, at: [-0.45, 1, -0.45], color: METAL },
      { shape: "capsule", radius: 0.02, length: 0.15, at: [-0.38, 1.95, -0.45], turn: [0, 0, 90], color: METAL },
      { shape: "sphere", radius: 0.1, stretch: [1, 0.4, 1], at: [-0.28, 1.93, -0.45], color: METAL },
      { shape: "capsule", radius: 0.015, length: 1, at: [0.53, 1.88, 0], turn: [90, 0, 0], color: METAL },
      { shape: "box", size: [0.04, 1.7, 0.5], round: 0.02, at: [0.53, 1.02, -0.3], color: "#F7C6D9" },
    ],
  },
  {
    // Against the back wall of the bathroom, tap at the back.
    name: "basin",
    room: "bathroom",
    at: [-3.2, 1.4],
    parts: [
      { shape: "cylinder", radius: 0.09, height: 0.7, at: [0, 0.35, 0], color: PORCELAIN },
      { shape: "cylinder", radius: 0.28, height: 0.16, at: [0, 0.78, 0], color: PORCELAIN },
      { shape: "capsule", radius: 0.025, length: 0.1, at: [0, 0.92, -0.18], color: METAL },
    ],
  },
  {
    // Tank against the left wall (turned so its back faces −x).
    name: "toilet",
    room: "bathroom",
    at: [-5.05, 3.3],
    turn: -90,
    parts: [
      { shape: "cylinder", radius: 0.22, height: 0.38, at: [0, 0.19, -0.05], color: PORCELAIN },
      { shape: "torus", radius: 0.17, tube: 0.04, at: [0, 0.4, -0.05], turn: [90, 0, 0], color: "#F7F2EA" },
      { shape: "box", size: [0.4, 0.4, 0.18], round: 0.06, at: [0, 0.55, 0.28], color: PORCELAIN },
    ],
  },
];

export const VISUALS = {
  /** The colour behind everything: a warm cream, like a toy-box backdrop. */
  background: "#F6EDE3",

  /**
   * The floor fades into the background colour with distance, so its far
   * edge melts away instead of showing a hard line against the backdrop.
   */
  fog: {
    /** Distance from the camera where the fade starts. */
    near: 18,
    /** Distance where the floor has become the background colour. */
    far: 38,
  },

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
  },

  /** Brightness of glowing parts (TV screen, ring light): 1 = their colour at full strength. */
  glowIntensity: 0.9,

  lights: {
    /**
     * Soft fill from everywhere: sky colour from above, ground colour from
     * below. It keeps shadows from going black, which is what makes the
     * light feel soft.
     */
    hemisphere: {
      sky: "#FFF4E8",
      ground: "#D8C6B4",
      intensity: 1.3,
    },
    /** One warm "sun" that casts the shadows, from the front left. */
    key: {
      color: "#FFE9D2",
      intensity: 1.8,
      position: vec3(-6, 10, 7),
      /** Shadow blur in shadow-map pixels: higher = softer edges. */
      shadowBlur: 4,
      /** Shadow-map resolution (square). Higher = crisper, slower. */
      shadowMapSize: 2048,
      /**
       * Half the width of the square the shadow covers, as seen from the
       * light. The light shines in at a slant, so this must be bigger than
       * half the floor for shadows to reach its corners (a test checks).
       */
      shadowHalfSize: 22,
      /** Nudges shadows off the surfaces that cast them, to stop striping. */
      shadowBias: -0.0005,
    },
  },

  camera: {
    /** Vertical field of view in degrees (three.js measures it in degrees). */
    fov: 40,
    near: 0.1,
    far: 200,
    /** Where the camera starts: up and to the side, looking down at the apartment. */
    position: vec3(10, 9, 12),
    /** The point the camera looks at and orbits around. */
    target: vec3(0, 1, 0),
  },

  orbit: {
    /** Closest and farthest zoom, from the target. */
    minDistance: 4,
    maxDistance: 35,
    /** Steepest the camera can tilt down from straight above. Under 90° keeps it above the floor. */
    maxPolarAngle: degrees(80),
    /** Glide after letting go: lower = longer glide. */
    dampingFactor: 0.08,
  },

  floor: {
    color: "#EFE6DC",
    /** Width and depth of the square floor. */
    size: 30,
  },

  apartment: {
    rooms: ROOMS,
    walls: WALLS,
    furniture: FURNITURE,
    /** Room floors: thickness, rounding, and the seam left between neighbouring rooms. */
    floorThickness: 0.12,
    floorRound: 0.04,
    floorSeam: 0.04,
    wall: {
      color: "#FBF1E6",
      thickness: 0.16,
      round: 0.06,
    },
  },

  /** Playback of the mock day (src/data/mock-script.ts), until the real server exists. */
  mock: {
    /** Midnight at the start of the first mock day, Sydney time (+11:00 in summer). */
    firstMidnight: "2026-12-09T00:00:00+11:00",
    /** Real seconds between beats of the script. */
    secondsPerBeat: 4,
  },
};

/**
 * The shape of the visuals config. Values are plain strings and numbers, so a
 * test or a variant can pass a different config with other values.
 */
export type Visuals = typeof VISUALS;
