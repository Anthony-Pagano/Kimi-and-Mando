// The picture of the beach behind the home: the sky, the sea and the sand,
// worked out dot by dot on the graphics card. What's in the sky and on the
// sea is drawn over it (beach-things.glsl). Where everything is, is decided
// in beach.ts. All places are in CSS pixels from the window's top left, down
// is more.

varying vec2 at;
uniform float home;
// The colours (BeachLook in the config).
uniform vec3 top, middle, low, moon, seaFar, sea, foam, sandFar, sand;
uniform float stars;
// How far down the skyline and the middle of the water's edge are.
uniform float skyline, shore;
// The edge's two waves: how far each goes, how tightly it bends, where it starts. And how far the foam has come.
uniform vec3 bends[2];
uniform float wave;
// The stars: where in their squares, how big, and where in their twinkle (from 0 to 1).
uniform float apart, twinkle;
uniform vec4 starList[STARS];

/** 1 inside a shape, 0 outside, with an edge this soft. */
float inside(float away, float soft) { return 1.0 - smoothstep(-soft, soft, away); }

void main() {
  vec3 c;
  float edge = shore + bends[0].x * sin(at.x * bends[0].y + bends[0].z) + bends[1].x * sin(at.x * bends[1].y + bends[1].z);
  if (at.y < skyline + 1.0) {
    float up = clamp(1.0 - at.y / skyline, 0.0, 1.0);
    c = mix(mix(low, middle, smoothstep(0.0, 0.5, up)), top, smoothstep(0.35, 1.0, up));
    if (stars > 0.0) {
      ivec2 square = ivec2(at / apart);
      vec4 star = starList[(square.x * 5 + square.y * 11) % STARS];
      float bright = stars * smoothstep(0.08, 0.4, up) * (0.6 + 0.25 * sin(6.2832 * (twinkle + star.w)));
      if (star.z > 0.0) c = mix(c, moon, bright * inside(length(at - (vec2(square) + star.xy) * apart) - star.z, 0.8));
    }
    c = mix(c, seaFar, smoothstep(skyline - 0.8, skyline + 0.8, at.y));
  } else {
    c = mix(seaFar, sea, smoothstep(0.0, 0.8, (at.y - skyline) / (shore - skyline)));
    // The sand, darker where it's wet, and the line of foam.
    float up = at.y - edge - wave;
    vec3 ground = mix(sandFar, sand, smoothstep(edge, edge + home * 0.45, at.y));
    c = mix(c, ground * mix(0.94, 1.0, smoothstep(0.0, home * 0.05, up)), inside(-up, 1.0));
    c = mix(c, foam, 0.85 * inside(abs(up) - home * 0.0055, 1.2));
  }
  // A grain too fine to see: without it, such slow fades show steps.
  c += (fract(52.9829189 * fract(dot(floor(gl_FragCoord.xy), vec2(0.06711056, 0.00583715)))) - 0.5) / 255.0;
  gl_FragColor = vec4(c, 1.0);
}
