// Shader pieces shared by the two paint materials (paint.js, shellPaint.js): bent steel shows flat faces and sharp folds,
// paint cracks along them and is scraped off where the car was touched, glass cracks and falls out, lamps are smashed.
// Driven by the point values dents.js writes; an untouched car has none, WebGL then reads zero, and nothing here runs.
export const HURT_VERTEX = 'attribute float hurt;\nattribute vec3 moved;\nvarying float vHurt;\nvarying float vBent;';
export const HURT_POINT = 'vHurt = hurt; vBent = smoothstep(0.012, 0.075, length(moved)) * smoothstep(0.0, 0.12, hurt);';

// Needs dustHash and dustNoise (DUST_GLSL). bare: steel or primer shows; web: cracks in the glass; gone: the pane fell out.
export const HURT_GLSL = /* glsl */ `
varying float vHurt;
varying float vBent;
// Irregular cells: x = distance to the nearest edge between two of them, yz = which one this is.
vec3 shards(vec2 p) {
  vec2 i = floor(p), f = fract(p), id = vec2(0.0); float a = 8.0, b = 8.0;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec2 g = vec2(float(x), float(y)), c = i + g, q = g + vec2(dustHash(vec3(c, 1.7)), dustHash(vec3(c, 9.2))) - f;
    float d = dot(q, q);
    if (d < a) { b = a; a = d; id = c; } else if (d < b) b = d;
  }
  return vec3(sqrt(b) - sqrt(a), id);
}
float crackWeb(vec2 p) { return 1.0 - smoothstep(0.0, 0.07, shards(p).x); }
vec2 onPanel(vec3 p, vec3 n) { vec3 a = abs(n); return a.x > a.y && a.x > a.z ? p.zy : a.y > a.z ? p.xz : p.xy; }
void wearOff(vec3 p, vec3 n, float glass, float lamp, float painted, inout vec3 colour, out float bare, out float web, out float gone) {
  bare = web = gone = 0.0;
  if (vHurt < 0.02) return;
  vec2 at = onPanel(p, n);
  float solid = (1.0 - glass) * (1.0 - lamp), grain = dustNoise(p * vec3(26.0, 38.0, 24.0));
  // Scraped where the thing touched: long scratches along the panel, then bare steel in the middle of them.
  float lines = dustNoise(vec3(at.x * 5.0, at.y * 95.0, 3.0)) * 0.6 + dustNoise(vec3(at.x * 2.0, at.y * 31.0, 8.0)) * 0.4;
  float touched = smoothstep(0.42, 1.0, vHurt) * smoothstep(0.35, 0.62, dustNoise(p * vec3(3.1, 6.0, 3.4)) * 0.8 + 0.2 * grain);
  float scratch = touched * smoothstep(0.50, 0.60, lines), deep = touched * smoothstep(0.58, 0.68, lines);
  // Bent hard: the paint cracks and flakes along the folds.
  float crack = 0.0;
  if (vBent > 0.25 && solid > 0.5) {
    vec3 s = shards(at * 8.5 + 0.35 * grain);
    crack = (1.0 - smoothstep(0.0, 0.03 + 0.07 * grain, s.x)) * smoothstep(0.5, 1.0, vBent) * smoothstep(0.62, 0.72, dustNoise(p * 7.0 + 3.0) * 0.7 + grain * 0.4);
  }
  bare = max(scratch * 0.85, crack) * solid * max(painted, 0.25);
  colour = mix(colour, mix(vec3(0.205, 0.20, 0.19), vec3(0.09, 0.085, 0.08), max(deep, 0.3 * crack)), bare);
  colour *= 1.0 - (0.16 * vHurt + 0.20 * vBent * (0.4 + 0.6 * grain)) * (1.0 - glass);
  float hit = smoothstep(0.2, 0.34, vHurt) * max(glass, lamp);
  if (hit > 0.0) {
    float near = smoothstep(0.3, 0.8, vHurt);
    web = hit * max(crackWeb(at * mix(6.0, 11.0, near)), 0.75 * crackWeb(at * 29.0 + 4.0) * near);
    // Side windows burst into crumbs; the windscreen is laminated: it goes white and stays longer.
    float screen = smoothstep(0.25, 0.5, abs(n.z)) * glass;
    gone = hit * smoothstep(0.0, 0.05, vHurt + 0.4 * (dustNoise(p * 9.0) - 0.5) - mix(0.5, 0.92, screen));
    web *= 1.0 - gone;
    colour = mix(colour, vec3(0.46, 0.52, 0.53), max(web * 0.75, 0.22 * near * hit * screen * (1.0 - gone)));
    colour = mix(colour, vec3(0.012), gone);
  }
}`;
// Flat faces between folds, from the bent shape itself, and small creases of the sheet that no triangle can show.
export const HURT_NORMAL = /* glsl */ `if (vHurt > 0.02) {
  float tin = 1.0 - glass;
  vec3 face = normalize(cross(dFdx(vViewPosition), dFdy(vViewPosition)));
  if (dot(face, normal) < 0.0) face = -face;
  normal = normalize(mix(normal, face, 0.8 * vBent * tin));
  if (vBent > 0.05) {
    vec3 s = shards(onPanel(vCar, vCarN) * 8.5 + 0.35 * dustNoise(vCar * vec3(26.0, 38.0, 24.0)));
    normal += (vec3(dustHash(vec3(s.yz, 1.0)), dustHash(vec3(s.yz, 2.0)), dustHash(vec3(s.yz, 3.0))) - 0.5) * 0.62 * vBent * tin;
  }
  normal = normalize(normal + (vec3(dustNoise(vCar * 15.0), dustNoise(vCar.yzx * 15.0 + 7.0), dustNoise(vCar.zxy * 15.0 + 13.0)) - 0.5) * 0.28 * vHurt * tin);
}`;
export const HURT_CALL = 'float bare, web, gone;\n  wearOff(vCar, vCarN, glass, LAMP, painted, diffuseColor.rgb, bare, web, gone);\n  lens *= 1.0 - max(gone, 0.6 * web * LAMP);';
