// The things in the sky and on the sea: each is a little see-through card over
// the beach (beach.glsl), just big enough, so the rest of the window costs
// nothing. Which one a card draws is set as it's made (beach.ts). All places
// are in CSS pixels from the window's top left, down is more.

varying vec2 at;
uniform vec3 cloud, cloudFoot, sun, moon, glow, island, trunk, boat, sail, seaFar;
uniform float skyline, shore, wave;
uniform vec3 bends[2];
// Where the thing is, how big it is, and how much of it is there. Then what else it needs to know.
uniform vec4 place;
uniform float extra;

/** The nearer of two shapes, with a soft join. */
float joined(float a, float b, float soft) {
  float share = clamp(0.5 + 0.5 * (b - a) / soft, 0.0, 1.0);
  return mix(b, a, share) - soft * share * (1.0 - share);
}
/** 1 inside a shape, 0 outside, with an edge this soft. */
float inside(float away, float soft) { return 1.0 - smoothstep(-soft, soft, away); }
/** How far a point is from a box with round corners, and from a thick line with round ends (less than 0: inside it). */
float box(vec2 p, vec2 halfSize, float corner) {
  vec2 q = abs(p) - halfSize + corner;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - corner;
}
float line(vec2 p, vec2 from, vec2 to, float thick) {
  vec2 a = p - from, b = to - from;
  return length(a - b * clamp(dot(a, b) / dot(b, b), 0.0, 1.0)) - thick;
}
/** Lays a colour over what's on the card already. */
vec4 over(vec4 under, vec3 color, float strength) {
  float all = strength + under.a * (1.0 - strength);
  return vec4(all > 0.0 ? mix(under.rgb, color, strength / all) : color, all);
}

void main() {
  vec4 c = vec4(0.0);
  // From its foot (or middle), y up, next to its own size.
  vec2 p = vec2(at.x - place.x, place.y - at.y) / place.z;
  float soft = 0.9 / place.z;
  // What's far off goes down behind the sea.
  float overSea = smoothstep(skyline + 0.8, skyline - 0.8, at.y);

#if defined(SUN) || defined(MOON)
  float away = length(p) - 1.0;
  #ifdef SUN
  c = over(c, glow, 0.6 * exp(-max(away, 0.0) / 1.7));
  c = over(c, sun, inside(away, soft));
  #else
  c = over(c, glow, 0.45 * exp(-max(away, 0.0) / 1.7));
  // Its face: three soft dents.
  float dents = min(min(length(p - vec2(-0.3, 0.2)) - 0.24, length(p - vec2(0.36, -0.25)) - 0.18), length(p - vec2(-0.12, -0.48)) - 0.13);
  c = over(c, mix(moon, glow, 0.35 * inside(dents, soft)), inside(away, soft));
  #endif
  c.a *= overSea;
#endif

#ifdef CLOUD
  // Like a piece of felt: two round lobes on a flat foot. `extra`: which side the smaller one is on.
  p.x *= extra;
  float away = box(p - vec2(0.0, 0.17), vec2(1.0, 0.17), 0.17);
  away = joined(away, length(p - vec2(-0.1, 0.36)) - 0.36, 0.08);
  away = joined(away, length(p - vec2(0.38, 0.26)) - 0.26, 0.08);
  c = vec4(mix(cloudFoot, cloud, smoothstep(0.0, 0.42, p.y)), inside(away, soft));
#endif

#ifdef PALM
  // A bent trunk and five drooping leaves. `extra`: which way it leans.
  p.x *= extra;
  vec2 crown = vec2(0.1, 0.92);
  c = over(c, trunk, inside(joined(line(p, vec2(0.0), vec2(0.03, 0.5), 0.045), line(p, vec2(0.03, 0.5), crown, 0.038), 0.05), soft));
  float away = 9.0;
  for (int i = 0; i < 5; i++) {
    float turn = radians(-8.0 + 49.0 * float(i));
    vec2 along = vec2(cos(turn), sin(turn) * 0.75), bend = crown + along * 0.26;
    away = min(away, joined(line(p, crown, bend, 0.06), line(p, bend, bend + along * 0.15 - vec2(0.0, 0.14), 0.05), 0.06));
  }
  c = over(c, island * 0.9, inside(away, soft));
#endif

#ifdef ISLAND
  // A low round hill, hazy at its foot. `extra`: how tall it is next to half its width.
  float away = (length(vec2(p.x, p.y / extra)) - 1.0) * extra;
  c = vec4(mix(island, seaFar, 0.45 * smoothstep(extra * 0.7, 0.0, p.y)), inside(away, soft) * overSea);
#endif

#ifdef GLEAM
  // The low sun's light on the sea: eight soft strokes, none on the sand.
  float tall = max(7.0, (shore - skyline) / 8.0), row = floor((at.y - skyline) / tall);
  float reach = place.z * (0.5 + 0.9 * fract(row * 0.618)), y = skyline + (row + 0.5) * tall;
  float edge = shore + wave + bends[0].x * sin(at.x * bends[0].y + bends[0].z) + bends[1].x * sin(at.x * bends[1].y + bends[1].z);
  c = vec4(glow, 0.75 * inside(line(at, vec2(place.x - reach, y), vec2(place.x + reach, y), tall * 0.2), 1.0) * inside(at.y - edge + 3.0, 1.0));
#endif

#ifdef BOAT
  // Two sails over a round hull.
  vec2 big = p - vec2(0.02, 0.28), small = p - vec2(-0.1, 0.3);
  c = over(c, cloud, inside(max(max(-big.x, -big.y), dot(big - vec2(0.0, 0.8), normalize(vec2(0.8, 0.45)))) - 0.05, soft));
  c = over(c, sail, inside(max(max(small.x, -small.y), dot(small - vec2(0.0, 0.55), normalize(vec2(-0.7, 0.4)))) - 0.04, soft));
  c = over(c, boat, inside(max(box(p - vec2(0.0, 0.14), vec2(0.5, 0.2), 0.18), p.y - 0.17), soft));
#endif

  gl_FragColor = vec4(c.rgb, c.a * place.w);
}
