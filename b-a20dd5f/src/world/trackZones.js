// What a driver meets along a dirt track, stretch after stretch: deep mud with ruts, whoops, crossed ruts that
// lift one wheel at a time, stones to crawl over, plain worn track. The order is `mix` in src/data/wadi.js.
import { smoothstep, noise2 } from './dunes.js';

const STEP = 5; // metres between points of a traced line (src/world/paths.js)

// The stretch at `s` metres along a track: { kind, on } where on fades in and out at its ends.
export function zoneAt(track, s, length) {
  const i = Math.floor(s / length), t = s / length - i, m = track.mix, kind = m[i % m.length];
  const joins = (j) => j >= 0 && m[j % m.length] === kind; // the same thing twice in a row is one long stretch
  return { kind, on: (joins(i - 1) ? 1 : smoothstep(0, 0.2, t)) * (joins(i + 1) ? 1 : smoothstep(1, 0.8, t)), i };
}

// Steepness of the track line around its point k (rise per metre).
export function gradeAt(line, k) {
  const a = Math.max(0, Math.floor(k) - 1), b = Math.min(line.length - 1, a + 3);
  return Math.abs(line[b][2] - line[a][2]) / Math.max(1, Math.hypot(line[b][0] - line[a][0], line[b][1] - line[a][1]));
}

// Shape and mud of a track at distance d (side: which side) and k along its line. calm: 0..1, 0 near jobs and houses.
// Returns { up: metres added, mud: 0..1, rut: metres, dark: how deep the ruts look }.
export function trackAt(track, k, d, side, calm, length) {
  const s = k * STEP, z = zoneAt(track, s, length), on = z.on * calm, steep = gradeAt(track.line, k), out = { up: 0, mud: 0, rut: 0.045, dark: 0.045 };
  if (z.kind === 'humps') { // every other stretch: small hills in a row, or one short bump after another
    const [high, apart] = z.i % 2 ? [0.95, 14.5] : [0.38, 8];
    out.up = on * high * (Math.sin((Math.PI * s) / apart) ** 2 - 0.25) * smoothstep(0.30, 0.14, steep);
  }
  if (z.kind === 'twist') out.up = on * 0.27 * Math.sin((2 * Math.PI * s) / 8.2) * side * smoothstep(0, 1.1, d);
  if (z.kind === 'mud' && steep < 0.12) {
    out.mud = on; out.up = -0.38 * on * smoothstep(3.6, 1.2, d); // the wheels of many cars dug it out
    // Shallow for the tyre: old ruts are full of soup again, and a deep firm one would carry the car like a road.
    out.rut = 0.045 + on * 0.05 * noise2(s / 5, z.i); out.dark = 0.045 + 0.12 * on;
  }
  return out;
}

// Presses the ruts of earlier cars into every track, so the ground has depth before the first drive.
export function oldRuts(grid, map, calmAt) {
  for (const track of grid.lines.tracks) for (const wheel of [-0.8, 0.8]) {
    let from = null;
    for (let k = 1; k < track.line.length - 2; k += 0.08) {
      const i = Math.floor(k), t = k - i, a = track.line[i], b = track.line[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      const off = wheel + 0.35 * (noise2(k / 2.5, 3) - 0.5), x = a[0] + (b[0] - a[0]) * t - ((b[1] - a[1]) / l) * off, z = a[1] + (b[1] - a[1]) * t + ((b[0] - a[0]) / l) * off;
      const { rut } = trackAt(track, k, 0.8, 1, calmAt(x, z), map.zone), j = Math.round((z + grid.half) / grid.cell) * grid.n + Math.round((x + grid.half) / grid.cell);
      if (rut > 0.046 && grid.bed[j] < 0.3) grid.ruts.press(x, z, 0.17, rut, from?.[0], from?.[1]);
      from = [x, z];
    }
  }
}
