// Every tunable visual value for the viewer: colours, sizes, positions,
// speeds. Nothing visual is hard-coded anywhere else (packages/viewer/CLAUDE.md).
// Colours follow docs/design/art-style.md: soft, warm, toy-like.
//
// Units: lengths in metres (three.js units), angles in radians, colours as
// hex strings. Positions are [x, y, z] with y pointing up.

/** Degrees to radians, so angles here can be written the readable way. */
const degrees = (deg: number): number => (deg * Math.PI) / 180;

export const VISUALS = {
  /** The colour behind everything: a warm cream, like a toy-box backdrop. */
  background: "#F6EDE3",

  renderer: {
    /** Overall brightness after tone mapping. 1 = as lit. */
    exposure: 1.0,
    /** Cap on screen pixel density: sharper above 1, but costs speed. */
    maxPixelRatio: 2,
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
      intensity: 1.6,
    },
    /** One warm "sun" that casts the shadows. */
    key: {
      color: "#FFE9D2",
      intensity: 2.2,
      position: [-6, 10, 7] as const,
      /** Shadow blur in shadow-map pixels: higher = softer edges. */
      shadowBlur: 4,
      /** Shadow-map resolution (square). Higher = crisper, slower. */
      shadowMapSize: 2048,
      /** Half the width of the square the shadow covers, centred on the floor. */
      shadowHalfSize: 16,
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
    position: [10, 9, 12] as const,
    /** The point the camera looks at and orbits around. */
    target: [0, 1, 0] as const,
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
    color: "#E8D9C8",
    /** Width and depth of the square floor. */
    size: 30,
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
    position: [0, 0.75, 0] as const,
  },
} as const;

/** The shape of the visuals config, so code can take it as a parameter. */
export type Visuals = typeof VISUALS;
