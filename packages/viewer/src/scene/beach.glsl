// The picture of the beach behind the home, worked out dot by dot on the
// graphics card. What's in it and where is decided in beach.ts; this only
// draws it. All places are in CSS pixels from the window's top left, down
// is more.

uniform float ratio, height, home;
// The sky, the sea and the sand, and the colours of what's in them (BeachLook in the config).
uniform vec3 top, middle, low, cloud, cloudFoot, sun, moon, glow, island, trunk, boat, sail, seaFar, sea, foam, sandFar, sand;
uniform float stars;
// How far down the skyline and the middle of the water's edge are.
uniform float skyline, shore;
// The edge's two waves: how far each goes, how tightly it bends, where it starts.
uniform vec3 bends[2];
// The sun and the moon: where, how big, and how much of it is there.
uniform vec4 sunAt, moonAt;
// The light on the water: where, how far it reaches to each side, and how strong it is.
uniform vec3 gleam;
// The small clouds: where the middle of the foot is, half the width (less than 0: its taller side is on the left), and how strong it is.
uniform vec4 clouds[CLOUDS];
// The islands: where the middle is, and half the width and height; and their palms: where the foot is, how tall, and which way it leans.
uniform vec4 islands[ISLANDS], palms[ISLANDS];
// The little boat: where its foot is, and how big.
uniform vec3 boatAt;
// How far the foam has come, and the stars: where in their squares, how big, and where in their twinkle (from 0 to 1).
uniform float wave, apart, twinkle;
uniform vec4 starList[STARS];

/** The nearer of two shapes, with a soft join. */
float joined(float a, float b, float soft) {
  float share = clamp(0.5 + 0.5 * (b - a) / soft, 0.0, 1.0);
  return mix(b, a, share) - soft * share * (1.0 - share);
}
/** 1 inside a shape, 0 outside, with an edge this soft. */
float inside(float away, float soft) { return 1.0 - smoothstep(-soft, soft, away); }
/** How far a point is from a box with round corners, and from a thick line with round ends (less than 0: inside it). */
float box(vec2 p, vec2 halfSize, float round_) {
  vec2 q = abs(p) - halfSize + round_;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - round_;
}
float line(vec2 p, vec2 from, vec2 to, float thick) {
  vec2 a = p - from, b = to - from;
  return length(a - b * clamp(dot(a, b) / dot(b, b), 0.0, 1.0)) - thick;
}

/** A small cloud, like a piece of felt: two round lobes on a flat foot. */
void addCloud(inout vec3 c, vec2 at, vec4 place) {
  float halfWidth = abs(place.z);
  vec2 p = vec2((at.x - place.x) * sign(place.z), place.y - at.y) / halfWidth;
  if (abs(p.x) > 1.1 || p.y < -0.1 || p.y > 0.9) return;
  float away = box(p - vec2(0.0, 0.17), vec2(1.0, 0.17), 0.17);
  away = joined(away, length(p - vec2(-0.1, 0.36)) - 0.36, 0.08);
  away = joined(away, length(p - vec2(0.38, 0.26)) - 0.26, 0.08);
  c = mix(c, mix(cloudFoot, cloud, smoothstep(0.0, 0.42, p.y)), inside(away, 1.2 / halfWidth) * place.w);
}
/** A toy palm: a bent trunk and five drooping leaves. */
void addPalm(inout vec3 c, vec2 at, vec4 place) {
  vec2 p = vec2((at.x - place.x) * place.w, place.y - at.y) / place.z;
  if (abs(p.x) > 0.75 || p.y < -0.1 || p.y > 1.4) return;
  float soft = 0.8 / place.z;
  vec2 crown = vec2(0.1, 0.92);
  c = mix(c, trunk, inside(joined(line(p, vec2(0.0), vec2(0.03, 0.5), 0.045), line(p, vec2(0.03, 0.5), crown, 0.038), 0.05), soft));
  float away = 9.0;
  for (int i = 0; i < 5; i++) {
    float turn = radians(-8.0 + 49.0 * float(i));
    vec2 out_ = vec2(cos(turn), sin(turn) * 0.75), bend = crown + out_ * 0.26;
    away = min(away, joined(line(p, crown, bend, 0.06), line(p, bend, bend + out_ * 0.15 - vec2(0.0, 0.14), 0.05), 0.06));
  }
  c = mix(c, island * 0.9, inside(away, soft));
}
/** The little boat: two sails over a round hull. */
void addBoat(inout vec3 c, vec2 at) {
  vec2 p = vec2(at.x - boatAt.x, boatAt.y - at.y) / boatAt.z;
  if (abs(p.x) > 0.8 || p.y < -0.3 || p.y > 1.5) return;
  float soft = 0.9 / boatAt.z;
  vec2 big = p - vec2(0.02, 0.28), small = p - vec2(-0.1, 0.3);
  c = mix(c, cloud, inside(max(max(-big.x, -big.y), dot(big - vec2(0.0, 0.8), normalize(vec2(0.8, 0.45)))) - 0.05, soft));
  c = mix(c, sail, inside(max(max(small.x, -small.y), dot(small - vec2(0.0, 0.55), normalize(vec2(-0.7, 0.4)))) - 0.04, soft));
  c = mix(c, boat, inside(max(box(p - vec2(0.0, 0.14), vec2(0.5, 0.2), 0.18), p.y - 0.17), soft));
}
/** The light round the sun or the moon. */
vec3 lit(vec3 c, vec2 at, vec4 place, float strength) {
  return mix(c, glow, strength * place.w * exp(-max(length(at - place.xy) - place.z, 0.0) / (place.z * 1.7)));
}

vec3 theSky(vec2 at) {
  float up = clamp(1.0 - at.y / skyline, 0.0, 1.0);
  vec3 c = mix(mix(low, middle, smoothstep(0.0, 0.5, up)), top, smoothstep(0.35, 1.0, up));
  if (stars > 0.0) {
    ivec2 square = ivec2(at / apart);
    vec4 star = starList[(square.x * 5 + square.y * 11) % STARS];
    float bright = stars * smoothstep(0.08, 0.4, up) * (0.6 + 0.25 * sin(6.2832 * (twinkle + star.w)));
    if (star.z > 0.0) c = mix(c, moon, bright * inside(length(at - (vec2(square) + star.xy) * apart) - star.z, 0.8));
  }
  if (sunAt.w > 0.0) {
    c = lit(c, at, sunAt, 0.6);
    c = mix(c, sun, inside(length(at - sunAt.xy) - sunAt.z, 0.9));
  }
  if (moonAt.w > 0.0) {
    c = lit(c, at, moonAt, 0.45);
    // Its face: three soft dents.
    vec2 p = (at - moonAt.xy) / moonAt.z;
    float dents = min(min(length(p - vec2(-0.3, -0.2)) - 0.24, length(p - vec2(0.36, 0.25)) - 0.18), length(p - vec2(-0.12, 0.48)) - 0.13);
    c = mix(c, mix(moon, glow, 0.35 * inside(dents, 1.0 / moonAt.z)), moonAt.w * inside(length(p) - 1.0, 0.9 / moonAt.z));
  }
  for (int i = 0; i < CLOUDS; i++) addCloud(c, at, clouds[i]);
  return c;
}

void main() {
  vec2 at = vec2(gl_FragCoord.x, height * ratio - gl_FragCoord.y) / ratio;
  float edge = shore;
  for (int i = 0; i < 2; i++) edge += bends[i].x * sin(at.x * bends[i].y + bends[i].z);
  // How far up the sand from the water this is (less than 0: it's water).
  float up = at.y - edge - wave;
  vec3 c = at.y < skyline + 1.0 ? theSky(at) : sea;
  if (at.y < edge + home * 0.1) {
    float away = 1e5;
    for (int i = 0; i < ISLANDS; i++) {
      addPalm(c, at, palms[i]);
      away = min(away, (length((at - islands[i].xy) / islands[i].zw) - 1.0) * islands[i].w);
    }
    c = mix(c, mix(island, seaFar, 0.45 * smoothstep(skyline - islands[0].w * 0.7, skyline, at.y)), inside(away, 0.9));
    // The sea, with the low sun's light on it: eight soft strokes.
    vec3 water = mix(seaFar, sea, smoothstep(0.0, 0.8, (at.y - skyline) / (shore - skyline)));
    if (gleam.z > 0.0) {
      float tall = max(7.0, (shore - skyline) / 8.0), row = floor((at.y - skyline) / tall);
      float reach = gleam.y * (0.5 + 0.9 * fract(row * 0.618)), y = skyline + (row + 0.5) * tall;
      water = mix(water, glow, 0.75 * gleam.z * inside(line(at, vec2(gleam.x - reach, y), vec2(gleam.x + reach, y), tall * 0.2), 1.0));
    }
    c = mix(c, water, smoothstep(skyline - 0.8, skyline + 0.8, at.y));
    addBoat(c, at);
  }
  // The sand, darker where it's wet, and the line of foam.
  vec3 ground = mix(sandFar, sand, smoothstep(edge, edge + home * 0.45, at.y));
  c = mix(c, ground * mix(0.94, 1.0, smoothstep(0.0, home * 0.05, up)), inside(-up, 1.0));
  c = mix(c, foam, 0.85 * inside(abs(up) - home * 0.0055, 1.2));
  // A grain too fine to see: without it, such slow fades show steps.
  c += (fract(52.9829189 * fract(dot(floor(gl_FragCoord.xy), vec2(0.06711056, 0.00583715)))) - 0.5) / 255.0;
  gl_FragColor = vec4(c, 1.0);
}
