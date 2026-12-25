// Smooth lines through plan points, and how far every nearby grid point is from them (rivers and tracks).
import { noise2 } from './dunes.js';

// Points every `step` metres along a smooth curve through [x, z, height]; wander swings the line sideways.
export function trace(points, step, wander = 0, seed = 0) {
  const out = [], P = (i) => points[Math.max(0, Math.min(points.length - 1, i))];
  for (let i = 0; i < points.length - 1; i++) {
    const [a, b, c, d] = [P(i - 1), P(i), P(i + 1), P(i + 2)], n = Math.max(1, Math.round(Math.hypot(c[0] - b[0], c[1] - b[1]) / step));
    for (let k = 0; k < n; k++) {
      const t = k / n, q = [0, 1].map((j) => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t ** 3));
      out.push([...q, b[2] + (c[2] - b[2]) * t]);
    }
  }
  out.push([...P(points.length - 1)]);
  // Heights: rounded where the slope changes.
  for (let r = 0; r < 6; r++) for (let i = 1; i < out.length - 1; i++) out[i][2] = (out[i - 1][2] + 2 * out[i][2] + out[i + 1][2]) / 4;
  if (!wander) return out;
  return out.map(([x, z, y], i) => {
    const a = out[Math.max(0, i - 1)], b = out[Math.min(out.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const w = wander * Math.sin((i * step) / 21 + seed) * (0.5 + noise2(i * step / 60, seed)), end = Math.min(1, i / 6, (out.length - 1 - i) / 6);
    return [x - ((b[1] - a[1]) / l) * w * end, z + ((b[0] - a[0]) / l) * w * end, y];
  });
}

// For grid points within reach of the line: d = distance, y = its height there, k = place along it
// (index into the line), side = 1 right of the line, -1 left of it.
export function near(grid, line, reach) {
  const { n, cell, half } = grid, size = n * n;
  const d = new Float32Array(size).fill(1e6), y = new Float32Array(size), k = new Float32Array(size), side = new Int8Array(size);
  const at = (v) => (v + half) / cell, clip = (v) => Math.max(0, Math.min(n - 1, v));
  for (let i = 0; i < line.length - 1; i++) {
    const [ax, az, ay] = line[i], [bx, bz, by] = line[i + 1], ux = bx - ax, uz = bz - az, l2 = ux * ux + uz * uz || 1;
    const x0 = clip(Math.ceil(at(Math.min(ax, bx) - reach))), x1 = clip(Math.floor(at(Math.max(ax, bx) + reach)));
    const z0 = clip(Math.ceil(at(Math.min(az, bz) - reach))), z1 = clip(Math.floor(at(Math.max(az, bz) + reach)));
    for (let iz = z0; iz <= z1; iz++) for (let ix = x0; ix <= x1; ix++) {
      const px = ix * cell - half - ax, pz = iz * cell - half - az, t = Math.max(0, Math.min(1, (px * ux + pz * uz) / l2));
      const dist = Math.hypot(px - t * ux, pz - t * uz), j = iz * n + ix;
      if (dist < d[j]) { d[j] = dist; y[j] = ay + (by - ay) * t; k[j] = i + t; side[j] = px * uz - pz * ux < 0 ? 1 : -1; }
    }
  }
  return { d, y, k, side };
}

// Wide, smooth field from scattered [x, z, height] marks, on a coarse grid: height blended from the nearest
// marks and distance to the nearest one. Returns at(x, z) -> [height, distance].
export function spread(marks, half, step) {
  const n = Math.round((2 * half) / step) + 1, H = new Float32Array(n * n), D = new Float32Array(n * n);
  for (let iz = 0; iz < n; iz++) for (let ix = 0; ix < n; ix++) {
    const x = ix * step - half, z = iz * step - half;
    let w = 0, h = 0, best = 1e9;
    for (const m of marks) {
      const d2 = (m[0] - x) ** 2 + (m[1] - z) ** 2, q = 1 / (d2 + 90) ** 2;
      w += q; h += q * m[2];
      if (d2 < best) best = d2;
    }
    H[iz * n + ix] = h / w; D[iz * n + ix] = Math.sqrt(best);
  }
  // Rounded blend of the 16 marks around a point: straight blending leaves visible squares on slopes.
  const bell = (t) => [(1 - t) ** 3 / 6, (3 * t ** 3 - 6 * t * t + 4) / 6, (-3 * t ** 3 + 3 * t * t + 3 * t + 1) / 6, t ** 3 / 6];
  return (x, z) => {
    const u = (x + half) / step, v = (z + half) / step, i = Math.floor(u), j = Math.floor(v), a = bell(u - i), b = bell(v - j);
    let h = 0, d = 0;
    for (let q = 0; q < 4; q++) for (let p = 0; p < 4; p++) {
      const k = Math.max(0, Math.min(n - 1, j + q - 1)) * n + Math.max(0, Math.min(n - 1, i + p - 1)), w = a[p] * b[q];
      h += H[k] * w; d += D[k] * w;
    }
    return [h, d];
  };
}
