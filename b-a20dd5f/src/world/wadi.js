// Grows the big wadi around its plan (src/data/wadi.js): river beds with pools, tracks, open places,
// hills to climb and the canyon walls (canyon.js).
// The grid carries what the tyres need: height, water level and flow, and how much mud, clay, track and
// gravel bed there is at each point. The same numbers colour the ground.
import { noise2, smoothstep } from './dunes.js';
import { trace, near, spread } from './paths.js';
import { createRuts } from './ruts.js';
import { landAt, rolling, knoll } from './canyon.js';
import { trackAt, oldRuts } from './trackZones.js';
import { furnish } from './wadiThings.js';

const mix = (a, b, t) => a + (b - a) * t;

export function buildWadi(map) {
  const n = map.cells + 1, half = map.size / 2, cell = map.size / map.cells, N = n * n, F = () => new Float32Array(N);
  const grid = { n, half, cell, rings: map.rings, heights: F(), soft: F(), water: new Float32Array(N).fill(-1e3), flow: new Float32Array(N * 2),
    mud: F(), clay: F(), track: F(), bed: F(), lane: Float32Array.from({ length: N * 2 }, (_, i) => (i % 2 ? 0 : 9)), obstacles: [], ruts: createRuts() };
  const rivers = map.rivers.map((r, i) => ({ ...r, line: trace(r.points, 5, r.wander, i * 2.4) }));
  const tracks = map.tracks.map((r) => ({ ...r, line: trace(r.points, 5, 0) }));
  const marks = [...rivers, ...tracks].flatMap((r) => r.line.filter((_, i) => i % 3 === 0));
  for (const f of map.flats) for (let r = 0; r < f.r; r += 14) for (let a = 0; a < 6.28; a += 14 / Math.max(r, 3)) marks.push([f.x + r * Math.cos(a), f.z + r * Math.sin(a), f.y]);
  const wide = spread(marks, half, 14), h = grid.heights;
  for (let iz = 0, i = 0; iz < n; iz++) for (let ix = 0; ix < n; ix++, i++) {
    const x = ix * cell - half, z = iz * cell - half, [ground, away] = wide(x, z);
    h[i] = landAt(x, z, ground, away, map);
  }
  for (const f of map.flats) level(grid, f, map);
  for (const k of map.knolls) each(grid, k.x, k.z, k.r + 2, (i, x, z) => { h[i] += knoll(k, x, z); });
  for (const r of rivers) carve(grid, r, r.id === 'main' ? map.pools : []);
  for (const t of tracks) grade(grid, t, map);
  grid.lines = { rivers, tracks };
  grid.ruts.start = () => oldRuts(grid, map, (x, z) => calm(map, x, z));
  grid.ruts.start();
  const r = half - 14; // unseen walls: the car cannot leave the map
  for (const side of [-1, 1]) grid.obstacles.push({ x: side * r, y: 60, z: 0, w: 1, h: 300, d: r * 2 }, { x: 0, y: 60, z: side * r, w: r * 2, h: 300, d: 1 });
  furnish(grid, map);
  return grid;
}

function each(grid, x, z, r, fn) {
  const { n, cell, half } = grid, a = (v) => Math.max(0, Math.min(n - 1, Math.round((v + half) / cell)));
  for (let iz = a(z - r); iz <= a(z + r); iz++) for (let ix = a(x - r); ix <= a(x + r); ix++) fn(iz * n + ix, ix * cell - half, iz * cell - half);
}

// An open place with a ragged edge: rolling ground, hard clay in the hollows of the plain, mud on the mud flat.
function level(grid, f, map) {
  each(grid, f.x, f.z, f.r * 1.5, (i, x, z) => {
    const d = Math.hypot(x - f.x, z - f.z) + 0.35 * f.r * (noise2(x / 30, z / 30) - 0.5), t = smoothstep(f.r * 1.25, f.r * 0.85, d);
    const hills = rolling(x, z, f.hills), lumps = f.rough * (2 * noise2(x / 9, z / 9) - 1 + 0.6 * (noise2(x / 3.7, z / 3.7) - 0.5));
    grid.heights[i] = mix(grid.heights[i], f.y + hills + lumps, t);
    if (f.id === 'plain' || f.id === 'plateau') grid.clay[i] = t * smoothstep(0.1, -0.25, hills / f.hills) * smoothstep(0.35, 0.6, noise2(x / 34 + 1, z / 34));
    if (f.id === 'mud') grid.mud[i] = map.mud.flat * t * smoothstep(0.35, 0.02, hills / f.hills) * smoothstep(0.1, 0.4, noise2(x / 24 + 3, z / 24) + 0.25);
  });
}

// Quiet ground near the start, the jobs and the houses: 0 there, 1 in open country.
function calm(map, x, z) {
  let c = smoothstep(5, 10, Math.hypot(x - map.start.x, z - map.start.z));
  for (const g of map.goals) c = Math.min(c, smoothstep(4, 9, Math.hypot(x - g.x, z - g.z)));
  for (const b of map.buildings) c = Math.min(c, smoothstep(8, 16, Math.hypot(x - b.x, z - b.z)));
  return c;
}

// A river bed: flat gravel with bars, a winding stream in it, deeper where a pool is, and cut banks.
function carve(grid, river, pools) {
  const { n, cell, half, heights: h } = grid, { line } = river, a = near(grid, line, river.half + 22);
  for (let i = 0; i < h.length; i++) {
    const d = a.d[i];
    if (d > river.half + 22) continue;
    const x = (i % n) * cell - half, z = Math.floor(i / n) * cell - half, level = a.y[i];
    let deep = 0;
    for (const p of pools) deep = Math.max(deep, p.deep * Math.exp(-(((x - p.x) ** 2 + (z - p.z) ** 2) / p.reach ** 2) * 1.2));
    const wide = river.half * (0.8 + 0.5 * noise2(x / 38, z / 38)) + 5 * Math.min(1, deep), wet = river.stream * (0.8 + 0.5 * noise2(x / 17, z / 17)) + 9 * Math.min(1, deep);
    const bars = 0.55 * noise2(x / 13, z / 13) + 0.28 * (noise2(x / 4.5, z / 4.5) - 0.5);
    const dry = level + 0.12 + bars + 0.5 * smoothstep(wet, wide, d), pit = level - (river.depth + deep) * (0.65 + 0.35 * noise2(x / 6, z / 6));
    const floor = river.stream ? mix(pit, dry, smoothstep(wet * 0.55, wet * 1.35, d)) : dry;
    const t = smoothstep(wide + 7, wide, d);
    // Outside the bed the bank stands up a little, never lower than the bed itself.
    h[i] = mix(mix(h[i], Math.max(h[i], level + 0.9), smoothstep(river.half + 22, river.half + 8, d)), floor, t);
    grid.bed[i] = Math.max(grid.bed[i], t);
    grid.clay[i] *= 1 - t; grid.mud[i] *= 1 - t;
    if (river.stream && d < wide + 6 && level > grid.water[i]) {
      const k = Math.min(line.length - 2, Math.floor(a.k[i])), p = line[k], q = line[k + 1], l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1;
      const speed = 1.7 * smoothstep(wet * 1.4, 0, d) / (1 + 2.2 * deep); // fast over shallows, slow in pools
      grid.water[i] = level; grid.flow[2 * i] = ((q[0] - p[0]) / l) * speed; grid.flow[2 * i + 1] = ((q[1] - p[1]) / l) * speed;
    }
  }
}

// A dirt track, cut into slopes and carried over dips. The river bed wins where they cross: that is a ford.
function grade(grid, track, map) {
  const { n, cell, half, heights: h } = grid, a = near(grid, track.line, track.half + 14);
  for (let i = 0; i < h.length; i++) {
    const d = a.d[i];
    if (d > track.half + 14) continue;
    const x = (i % n) * cell - half, z = Math.floor(i / n) * cell - half, free = 1 - smoothstep(0.1, 0.8, grid.bed[i]);
    const t = smoothstep(track.half + 8, track.half + 0.8, d) * free * (1 - grid.mud[i]);
    const zone = trackAt(track, a.k[i], d, a.side[i], calm(map, x, z), map.zone), rough = 0.26 * (noise2(x / 7, z / 7) - 0.5) + 0.12 * (noise2(x / 2.9, z / 2.9) - 0.5);
    h[i] = mix(h[i], a.y[i] + rough + zone.up, t);
    const on = smoothstep(track.half + 1.6, track.half - 0.6, d + 1.4 * (noise2(x / 5, z / 5) - 0.5));
    grid.track[i] = Math.max(grid.track[i], on * (1 - grid.bed[i]));
    grid.mud[i] = Math.max(grid.mud[i], map.mud.track * zone.mud * smoothstep(track.half + 2.6, track.half - 0.4, d + 2.6 * (noise2(x / 4, z / 4) - 0.5)) * free);
    // Where the old ruts run, for the picture: metres right of the middle, and how deep they are.
    if (d < Math.abs(grid.lane[2 * i])) { grid.lane[2 * i] = d * a.side[i]; grid.lane[2 * i + 1] = zone.dark * free * (d < 6 ? 1 : 0); }
  }
}
