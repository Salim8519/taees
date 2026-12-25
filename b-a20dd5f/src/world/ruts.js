// Ruts the tyres press into soft ground: how deep each small spot (12.5 cm) has been pushed down, kept for the
// whole visit. The spots around the car are also kept in one square, wrapped-round array that the view draws
// from. Pure maths: physics writes, the wheel step and the view read. Depth in metres, negative = pushed-up side.
import { RUTS } from '../config/constants.js';

const { cell, window: N, tile: T, maxTiles } = RUTS;
const mod = (a, m) => ((a % m) + m) % m;
// Half-size float, the smallest number a phone's graphics chip can blend smoothly.
const f32 = new Float32Array(1), bits = new Uint32Array(f32.buffer);
export function toHalf(v) {
  f32[0] = v;
  const b = bits[0], sign = (b >>> 16) & 0x8000, e = ((b >>> 23) & 255) - 112;
  return e <= 0 ? sign : sign | (e << 10) | ((b >>> 13) & 1023);
}

export function createRuts() {
  const tiles = new Map(); // older tiles come first, so the oldest are dropped when there are too many
  const near = new Uint16Array(N * N);
  let ox = null, oz = null, version = 0; // first column and row of the square
  const key = (i, j) => (i + 32768) * 65536 + (j + 32768);
  const tileOf = (i, j, make) => {
    const k = key(Math.floor(i / T), Math.floor(j / T));
    let t = tiles.get(k);
    if (!t && make) {
      t = new Float32Array(T * T);
      tiles.set(k, t);
      if (tiles.size > maxTiles) tiles.delete(tiles.keys().next().value);
    }
    return t;
  };
  const read = (i, j) => tileOf(i, j)?.[mod(j, T) * T + mod(i, T)] ?? 0;
  const write = (i, j, v) => {
    tileOf(i, j, true)[mod(j, T) * T + mod(i, T)] = v;
    if (ox !== null && i >= ox && i < ox + N && j >= oz && j < oz + N) near[mod(j, N) * N + mod(i, N)] = toHalf(v);
    version++;
  };
  return {
    near, cell, n: N,
    get version() { return version; },
    get tiles() { return tiles.size; },
    // Depth at a place, smoothed between spots.
    at(x, z) {
      if (!tiles.size) return 0;
      const u = x / cell - 0.5, v = z / cell - 0.5, i = Math.floor(u), j = Math.floor(v), fx = u - i, fz = v - j;
      return (read(i, j) * (1 - fx) + read(i + 1, j) * fx) * (1 - fz) + (read(i, j + 1) * (1 - fx) + read(i + 1, j + 1) * fx) * fz;
    },
    // A tyre of this half width, sunk to depth, rolled here from (fromX, fromZ): pushes its path down and a
    // little up beside it.
    press(x, z, halfWidth, depth, fromX = x, fromZ = z) {
      if (depth < RUTS.least) return;
      halfWidth = Math.max(halfWidth, cell * 1.5); // narrower than that, the spots would turn the rut into beads
      const R = halfWidth * 1.9, dx = x - fromX, dz = z - fromZ, long = dx * dx + dz * dz;
      const a = Math.floor((Math.min(x, fromX) - R) / cell), b = Math.floor((Math.max(x, fromX) + R) / cell);
      const c = Math.floor((Math.min(z, fromZ) - R) / cell), d = Math.floor((Math.max(z, fromZ) + R) / cell);
      for (let j = c; j <= d; j++) for (let i = a; i <= b; i++) {
        const u = (i + 0.5) * cell - fromX, v = (j + 0.5) * cell - fromZ, t = long ? Math.max(0, Math.min(1, (u * dx + v * dz) / long)) : 0;
        const r = Math.hypot(u - t * dx, v - t * dz) / halfWidth;
        if (r > 1.9) continue;
        const old = read(i, j);
        if (r < 1.15) {
          const want = depth * Math.min(1, (1.15 - r) / 0.8);
          if (want > old + 0.002) write(i, j, want);
        } else if (old <= 0.004) {
          const side = -RUTS.side * depth * Math.sin(((r - 1.15) / 0.75) * Math.PI);
          if (side < old - 0.002) write(i, j, side);
        }
      }
    },
    // Keep the square centred on the car: the columns and rows it moves onto are read back in.
    follow(x, z) {
      const nx = Math.round(x / cell) - N / 2, nz = Math.round(z / cell) - N / 2;
      if (ox !== null && Math.abs(nx - ox) < 8 && Math.abs(nz - oz) < 8) return;
      const far = ox === null || Math.abs(nx - ox) >= N || Math.abs(nz - oz) >= N;
      for (let j = nz; j < nz + N; j++) {
        const fresh = far || j < oz || j >= oz + N;
        for (let i = nx; i < nx + N; i++) {
          if (!fresh && i >= ox && i < ox + N) { i = ox + N - 1; continue; }
          near[mod(j, N) * N + mod(i, N)] = tiles.size ? toHalf(read(i, j)) : 0;
        }
      }
      ox = nx; oz = nz; version++;
    },
    // Forget every mark but the ones the place starts with (start: set by the map).
    start: null,
    clear() { tiles.clear(); near.fill(0); this.start?.(); ox = null; version++; },
  };
}
