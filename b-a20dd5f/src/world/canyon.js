// The shape of the wadi's land beside its routes: rubble slopes, layered cliffs with shelves between them,
// the tops above, and the rolling floor with its small hills. Pure maths, numbers in src/data/wadi.js.
import { noise2, smoothstep } from './dunes.js';

const mix = (a, b, t) => a + (b - a) * t;

// Beds of rock: a steep face, then a narrow shelf, over and over. tilt: the beds dip gently across the land.
function beds(h, bed, x, z) {
  const tilt = 0.012 * x - 0.008 * z + 1.6 * noise2(x / 90, z / 90), u = (h + tilt) / bed, k = Math.floor(u), t = u - k;
  const thick = 0.35 + 0.3 * noise2(k * 3.7, 1.5); // some beds stand out more than others
  return (k + smoothstep(thick, 1, t) * 0.86 + t * 0.14) * bed - tilt;
}

// Small hills of a floor or open place: round-backed lumps with hollows between, about `size` metres high.
export function rolling(x, z, size) {
  const long = noise2(x / 27 + 4, z / 27), mid = noise2(x / 11.5, z / 11.5 + 7), short = noise2(x / 5.6 + 2, z / 5.6);
  return size * (1.1 * long * long + 0.42 * mid * mid + 0.14 * short - 0.42);
}

// Height above the floor at `away` metres from the nearest route. Returns [height, share of bare cliff].
export function wall(x, z, away, W) {
  // The floor opens into wide places and closes into narrows; buttresses and alcoves cut the cliff line.
  const wide = W.wide * smoothstep(0.38, 0.85, noise2(x / 165 + 11, z / 165)), cut = 17 * (noise2(x / 31, z / 31) - 0.5) + 7 * (noise2(x / 12, z / 12 + 5) - 0.5);
  const out = away - W.floor - wide + cut;
  if (out <= 0) return [0, 0];
  let from = 0, low = 0;
  const tall = 0.62 + 0.76 * noise2(x / 140 + 3, z / 140 + 8);
  for (let i = 0; i < W.steps.length; i++) {
    const [to, high] = W.steps[i];
    if (out < to) {
      const t = (out - from) / (to - from), cliff = (high - low) / (to - from) > 1.6;
      return [mix(low, high, cliff ? t : t * t * (1.6 - 0.6 * t)) * tall, cliff ? 1 : i ? 0.3 : 0];
    }
    from = to; low = high;
  }
  return [low * tall + 9 * (noise2(x / 60, z / 60) - 0.3) * smoothstep(from, from + 60, out), 0.15];
}

// How far inside the nearest lone rock hill a point is, metres from its foot (0 = outside all of them).
const inside = (x, z, away, buttes) => {
  let most = 0;
  for (const [bx, bz, r] of buttes) {
    const d = Math.hypot(x - bx, z - bz);
    if (d < r * 1.4) most = Math.max(most, Math.min(r - d + 13 * (noise2(x / 17, z / 17) - 0.5) + 5 * (noise2(x / 6.5, z / 6.5) - 0.5), away - 9));
  }
  return most;
};

// The land at a point: ground = height of the routes near here, away = distance to them.
export function landAt(x, z, ground, away, { walls: W, buttes }) {
  let [up, bare] = wall(x, z, away, W);
  const hill = inside(x, z, away, buttes);
  if (hill > 0) {
    // A short rubble slope, then cliff in two steps, then a broken top.
    const y = 4.5 * smoothstep(0, 8, hill) + 9 * smoothstep(7, 11, hill) + 7 * smoothstep(15, 19, hill) + 3 * smoothstep(20, 34, hill) * noise2(x / 9, z / 9);
    if (y > up) { up = y; bare = hill > 6 && hill < 20 ? 1 : 0.3; }
  }
  const floor = smoothstep(4, 16, away) * (1 - smoothstep(8, 30, up));
  let y = ground + up + floor * rolling(x, z, W.lumps);
  if (up > 5) y = mix(y, beds(y, W.bed, x, z), smoothstep(5, 9, up) * (0.12 + 0.83 * bare));
  return y + 0.35 * smoothstep(0.5, 6, up) * (noise2(x / 3.4, z / 3.4) - 0.5) * (1 + 1.4 * bare);
}

// A round hill to climb: straight steep sides, a rounded top. r: foot, h: height, flat: radius of the top.
export function knoll(k, x, z) {
  const d = Math.hypot(x - k.x, z - k.z) + 2.2 * (noise2(x / 9, z / 9) - 0.5);
  if (d >= k.r) return 0;
  const t = Math.min(1, (k.r - d) / (k.r - k.flat)), e = 0.16; // e: how much of the side is rounding
  const line = t < e ? (t * t) / (2 * e) : t > 1 - e ? 1 - e - ((1 - t) ** 2) / (2 * e) : t - e / 2;
  return (k.h * line) / (1 - e);
}
