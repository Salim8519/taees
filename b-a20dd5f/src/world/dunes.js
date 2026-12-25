// Procedural dune field: height grid and sand softness grid from the map spec. Pure maths, no engine.
// Transverse dunes: gentle slopes on the side the wind comes from, steep slip faces behind, crests that sway.
import { MAP } from '../data/map.js';

const DEG = Math.PI / 180;
export const smoothstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
function hash(i, j) {
  const s = Math.sin(i * 127.1 + j * 311.7) * 43758.5453;
  return s - Math.floor(s);
}
export function noise2(x, y) {
  const i = Math.floor(x), j = Math.floor(y);
  const fx = x - i, fy = y - j;
  const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
  const a = hash(i, j), b = hash(i + 1, j), c = hash(i, j + 1), d = hash(i + 1, j + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
function smin(a, b, k) {
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.min(a, b) - (h * h * k) / 4;
}

// Distance along the wind and across it.
const alongWind = (x, z, { wind }) => [x * wind.x + z * wind.z, x * wind.z - z * wind.x];

// Natural dune height at (x, z).
export function duneHeight(x, z, map = MAP) {
  const d = map.dune, [down, across] = alongWind(x, z, map);
  const u = down + d.sway * Math.sin(across / d.swayLength) + 0.25 * d.sway * Math.sin(across / (d.swayLength * 0.43) + 1.3);
  const k = Math.floor(u / d.period);
  const t = u - k * d.period;
  const H = d.minHeight + (d.maxHeight - d.minHeight) * noise2(across / 110, k * 7.31);
  const tw = Math.tan(d.windwardDeg * DEG), ts = Math.tan(d.slipDeg * DEG);
  const lw = H / tw, ls = H / ts;
  const rise = t * tw, fall = (lw + ls - t) * ts;
  let h = Math.max(0, smin(rise, fall, d.crest));
  h = smin(h, H, d.cap);
  h += d.bumps * (noise2(x / 23, z / 23) - 0.5) * 2 + 0.3 * (noise2(x / 9, z / 9) - 0.5);
  return h;
}

// The practice dune straight ahead of the start: 15 degrees up, a flat top, a gentle back side.
export function trainerHeight(z, map = MAP) {
  const tr = map.trainer;
  const tan = Math.tan(tr.deg * DEG);
  const zTop = tr.z0 - tr.height / tan;
  if (z >= tr.z0) return 0;
  if (z >= zTop) return (tr.z0 - z) * tan;
  if (z >= zTop - tr.top) return tr.height;
  return Math.max(0, tr.height - (zTop - tr.top - z) * Math.tan(12 * DEG));
}

// Keep the straight practice line level across its width. Beyond it the two banks
// taper into the dune field independently, with low drifts at their feet.
function practiceBasin(x, z, map, natural) {
  const { start, apron } = map;
  const dx = x - start.x, d = Math.abs(dx);
  const end = smoothstep(-10, 12, z) * smoothstep(start.z + 50, start.z + 25, z);
  if (!end || d >= apron.shoulder + apron.sway) return natural;
  const bank = noise2(dx < 0 ? 4 : 11, z / 29) * 2 - 1;
  const width = apron.shoulder + apron.sway * bank;
  const edge = smoothstep(apron.flatHalfWidth, width, d);
  const curve = edge * (dx * 0.48 + 9 * bank);
  const ramp = trainerHeight(z + curve, map);
  const drift = apron.driftHeight * noise2(x / 11, (z + curve) / 7);
  const blend = end * (1 - edge);
  return natural * (1 - blend) + (ramp + drift * 4 * edge) * blend;
}

// The great sand hills under the dunes: nothing near the start, full size further out.
export function swellAt(x, z, map = MAP) {
  const s = map.swell, out = smoothstep(s.from, s.full, Math.hypot(x - map.still.x, z - map.still.z));
  if (!out) return 0;
  // Long lines of big dunes lie across the wind: a long gentle side, then a short steep one.
  const [down, across] = alongWind(x, z, map);
  const u = (down + s.sway * noise2(across / 260, 3.7) + 0.2 * s.sway * noise2(across / 90, down / 300)) / s.spacing, k = Math.floor(u), t = u - k;
  const tall = s.ridge * (0.35 + 0.65 * noise2(across / 240 + k * 5.7, k * 2.3));
  const side = t < 0.7 ? t / 0.7 : (1 - t) / 0.3;
  const line = smoothstep(0, 1, side) * 0.55 + 0.45 * side;
  // The small dunes on top shrink a little there, or their slopes would add up to a wall.
  return out * (-s.small * duneHeight(x, z, map) + s.height * noise2(x / s.length + 9.3, z / s.length + 4.1) + tall * line);
}

export function heightAt(x, z, map = MAP) {
  let h = practiceBasin(x, z, map, duneHeight(x, z, map)) + swellAt(x, z, map);
  const w = map.wall;
  const edge = Math.max(Math.abs(x), Math.abs(z));
  if (edge > w.from) h += Math.tan(w.deg * DEG) * (Math.hypot(edge - w.from, w.ease) - w.ease);
  return h;
}

// Grid of (cells+1)^2 samples, row-major by z then x: index = iz * n + ix. Also softness 0..1.
export function buildGrid(map = MAP) {
  const n = map.cells + 1;
  const cell = map.size / map.cells;
  const half = map.size / 2;
  const heights = new Float32Array(n * n);
  for (let iz = 0; iz < n; iz++) for (let ix = 0; ix < n; ix++) heights[iz * n + ix] = heightAt(ix * cell - half, iz * cell - half, map);
  const soft = new Float32Array(n * n);
  for (let iz = 0; iz < n; iz++) {
    for (let ix = 0; ix < n; ix++) {
      const i = iz * n + ix;
      const zp = heights[Math.min(n - 1, iz + 1) * n + ix], zm = heights[Math.max(0, iz - 1) * n + ix];
      const xp = heights[iz * n + Math.min(n - 1, ix + 1)], xm = heights[iz * n + Math.max(0, ix - 1)];
      const fall = -((xp - xm) * map.wind.x + (zp - zm) * map.wind.z) / (2 * cell); // steepness down the wind
      const x = ix * cell - half, z = iz * cell - half;
      const slip = smoothstep(0.2, 0.5, fall);
      const patch = 0.35 * smoothstep(0.55, 0.8, noise2(x / 40, z / 40));
      const region = smoothstep(26, 14, Math.abs(x)) * smoothstep(20, 40, z) * smoothstep(175, 150, z);
      soft[i] = Math.min(1, Math.max(slip, patch)) * (1 - region);
    }
  }
  return { n, cell, half, heights, soft };
}

// Bilinear sample of a grid field at world (x, z).
export function sampleGrid(grid, field, x, z) {
  const { n, cell, half } = grid;
  const gx = Math.min(n - 1.001, Math.max(0, (x + half) / cell));
  const gz = Math.min(n - 1.001, Math.max(0, (z + half) / cell));
  const ix = Math.floor(gx), iz = Math.floor(gz);
  const fx = gx - ix, fz = gz - iz;
  const a = field[iz * n + ix], b = field[iz * n + ix + 1];
  const c = field[(iz + 1) * n + ix], d = field[(iz + 1) * n + ix + 1];
  return (a * (1 - fx) + b * fx) * (1 - fz) + (c * (1 - fx) + d * fx) * fz;
}

// Highest grid point within radius of (x, z): used to put a goal flag on a crest.
export function crestNear(grid, x, z, radius) {
  let best = { x, z, h: -1e9 };
  for (let dz = -radius; dz <= radius; dz += grid.cell) {
    for (let dx = -radius; dx <= radius; dx += grid.cell) {
      if (dx * dx + dz * dz > radius * radius) continue;
      const h = sampleGrid(grid, grid.heights, x + dx, z + dz);
      if (h > best.h) best = { x: x + dx, z: z + dz, h };
    }
  }
  return best;
}
