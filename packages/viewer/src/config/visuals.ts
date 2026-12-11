// Every tunable visual value for the viewer: colours, sizes, positions,
// speeds. Nothing visual is hard-coded anywhere else (packages/viewer/CLAUDE.md).
// Colours follow docs/design/art-style.md: soft, warm, toy-like.
//
// Units: lengths in metres (three.js units), angles in radians, colours as
// hex strings. Positions are [x, y, z] with y pointing up.

/** A position or direction: [x, y, z], with y pointing up. */
export type Vec3 = readonly [x: number, y: number, z: number];

/** Writes a position as a Vec3, so its type stays three numbers. */
const vec3 = (x: number, y: number, z: number): Vec3 => [x, y, z];

/** Degrees to radians, so angles here can be written the readable way. */
const degrees = (deg: number): number => (deg * Math.PI) / 180;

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

  /** Playback of the mock day (src/data/mock-script.ts), until the real server exists. */
  mock: {
    /** Midnight at the start of the first mock day, Sydney time (+11:00 in summer). */
    firstMidnight: "2026-12-09T00:00:00+11:00",
    /** Real seconds between beats of the script. */
    secondsPerBeat: 4,
  },

  /**
   * A rounded block for judging the light and shadows on an empty stage.
   * Removed in step 3, when the apartment arrives.
   */
  testBlock: {
    color: "#F28C5B",
    size: 1.5,
    /** Corner rounding: larger = softer, toy-like corners. */
    cornerRadius: 0.35,
    /** Smoothness of the rounded corners. */
    cornerSegments: 6,
    position: vec3(0, 0.75, 0),
  },
};

/**
 * The shape of the visuals config. Values are plain strings and numbers, so a
 * test or a variant can pass a different config with other values.
 */
export type Visuals = typeof VISUALS;
