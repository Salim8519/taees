// What you see through the car's tinted windows. The model has no cabin, so the glass shader follows
// the view ray into a simple one: a dark box with seats and a driver's outline (no features), and
// windows on the far side that let the sky and sand through. Car space: metres, forward is -z.
export const CABIN_GLSL = /* glsl */ `
uniform vec4 uCabin; // rear seat, light front seats, nitrous bottles
uniform vec3 uRoomLo, uRoomHi; // corners of the cabin
uniform vec4 uSeats; // front seats z, rear seats z, how much lower everything sits than in the first car, pillar z
float blob(vec3 ro, vec3 rd, vec3 c, vec3 r) { // 1 where the ray passes through an ellipsoid ahead
  vec3 o = (ro - c) / r, d = rd / r;
  float a = dot(d, d), b = dot(o, d), k = dot(o, o) - 1.0;
  float disc = b * b - a * k;
  return step(0.0, -b) * smoothstep(0.0, 0.05 * a, disc);
}
vec3 cabin(vec3 p, vec3 rd) {
  vec3 lo = uRoomLo, hi = uRoomHi;
  vec3 inv = 1.0 / (rd + sign(rd) * 1e-4 + 1e-6);
  vec3 far = max((lo - p) * inv, (hi - p) * inv);
  float t = max(min(far.x, min(far.y, far.z)), 0.0);
  vec3 e = p + rd * t;
  float band = smoothstep(hi.y - 0.50, hi.y - 0.46, e.y) * (1.0 - smoothstep(hi.y - 0.08, hi.y - 0.04, e.y));
  float side = band * step(far.x, min(far.y, far.z)) * step(lo.z + 0.2, e.z)
    * smoothstep(0.03, 0.06, abs(e.z - uSeats.w)) * smoothstep(0.03, 0.06, abs(e.z - uSeats.w - 0.85));
  float ends = band * step(far.z, min(far.x, far.y)) * (1.0 - smoothstep(0.62, 0.68, abs(e.x)));
  float open = max(side, ends);
  float solid = 0.0, bottle = 0.0;
  p.y -= uSeats.z; // seats and driver are written for the first car
  float f = uSeats.x - 0.42;
  for (int i = 0; i < 2; i++) {
    float x = i == 0 ? -0.36 : 0.36;
    solid = max(solid, blob(p, rd, vec3(x, 0.12, 0.42 + f), vec3(0.24, 0.36, 0.11) * vec3(1.0 - 0.25 * uCabin.y, 1.0, 1.0 - 0.3 * uCabin.y)));
    solid = max(solid, blob(p, rd, vec3(x, 0.52, 0.46 + f), vec3(0.13, 0.09, 0.06)));
    solid = max(solid, uCabin.x * blob(p, rd, vec3(x, 0.10, uSeats.y), vec3(0.30, 0.34, 0.11)));
    if (uCabin.z > float(i) + 0.5) bottle = max(bottle, blob(p, rd, vec3(x * 0.55, 0.30, hi.z - 0.29), vec3(0.10, 0.24, 0.10)));
  }
  solid = max(solid, blob(p, rd, vec3(-0.36, 0.48, 0.24 + f), vec3(0.10, 0.13, 0.11)));
  solid = max(solid, blob(p, rd, vec3(-0.36, 0.16, 0.26 + f), vec3(0.23, 0.24, 0.14)));
  vec3 inside = vec3(0.010, 0.009, 0.008) * (0.5 + smoothstep(-0.3, 0.5, e.y));
  vec3 through = vec3(0.0);
  #ifdef ENVMAP_TYPE_CUBE_UV
    vec3 world = normalize(inverseTransformDirection(normalize(-vViewPosition), viewMatrix));
    through = textureCubeUV(envMap, world, 0.08).rgb * vec3(0.30, 0.34, 0.33);
  #endif
  return mix(mix(inside, through, open * (1.0 - solid)), vec3(0.010, 0.030, 0.085), bottle * (1.0 - solid) * step(hi.z - 0.75, p.z));
}`;
