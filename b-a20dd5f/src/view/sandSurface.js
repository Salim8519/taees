// Bake the wind exposure and tint once on the existing shared grid. Dune shadows on the sand come from
// sunBake.js; sunlight() answers the same question for a single place (plants standing in shade).
import { noise2, sampleGrid } from '../world/dunes.js';
import { MathUtils } from 'https://cdn.jsdelivr.net/npm/three@0.187.0/build/three.module.js';

const { smoothstep, clamp } = MathUtils;

// The horizon seen from a grain of sand. A ridge between it and the sun hides
// direct light, leaving the sky fill. Stop before the artificial boundary walls.
export function sunlight(grid, sun, x, z, h, limit) {
  let clearance = 1;
  for (let t = grid.cell; t < 90; t += grid.cell) {
    const sx = x + t * sun.x, sz = z + t * sun.z;
    if (Math.max(Math.abs(sx), Math.abs(sz)) >= limit) break;
    const rise = sampleGrid(grid, grid.heights, sx, sz) - h;
    clearance = Math.min(clearance, sun.y - rise / t);
    if (clearance < -0.04) return 0;
  }
  return smoothstep(clearance, -0.04, 0.04);
}

// Sand albedo in linear light; pale 0..1.
export function sandTint(out, i, pale, value) {
  out[3 * i] = value * (0.63 + 0.17 * pale);
  out[3 * i + 1] = value * (0.262 + 0.185 * pale);
  out[3 * i + 2] = value * (0.092 + 0.125 * pale);
}

export function sandSurface(grid, normals, map) {
  const { n, half, cell, heights, soft } = grid;
  const limit = map.wall.from;
  const uv = new Float32Array(n * n * 2);
  const color = new Float32Array(n * n * 3);
  const exposure = new Float32Array(n * n * 2);
  for (let i = 0; i < heights.length; i++) {
    const x = (i % n) * cell - half, z = Math.floor(i / n) * cell - half, h = heights[i];
    const nx = normals.getX(i), nz = normals.getZ(i);
    const lee = smoothstep(nx * map.wind.x + nz * map.wind.z, 0.06, 0.4);
    const sweep = noise2((x + z * 0.31) / 13, (z - x * 0.31) / 9);
    const drift = noise2((x - z * 0.65) / 7, (z + x * 0.65) / 5);
    // Bend the photos along the contours. Offset neighbouring crests by different
    // amounts rather than projecting the same diagonal lines across the valley.
    // Stop following elevation on the steep map boundary, where adding
    // wall height to the UVs would turn the grain direction back on itself.
    const contour = Math.max(Math.abs(x), Math.abs(z)) <= limit ? h
      : sampleGrid(grid, heights, clamp(x, -limit, limit), clamp(z, -limit, limit));
    const across = -x * map.wind.z + z * map.wind.x + 2.2 * sweep;
    const along = x * map.wind.x + z * map.wind.z + 0.36 * contour + 1.8 * sweep + 0.8 * drift;
    uv[2 * i] = (0.8 * across - 0.6 * along) / 3.1;
    uv[2 * i + 1] = (0.6 * across + 0.8 * along) / 3.1;
    // Loose grains slip down steep faces, erasing the small wind ripples.
    const ripples = smoothstep(sweep * 0.65 + drift * 0.35, 0.26, 0.72);
    exposure[2 * i] = ripples * (1 - lee) * smoothstep(normals.getY(i), 0.78, 0.98);
    exposure[2 * i + 1] = 1; // inside the map the sun comes from the finer bake (sunBake.js)
    // Iron-stained orange sand in the hollows, pale gold where the wind has sorted it near the crests.
    sandTint(color, i, 0.5 * smoothstep(h, 0, 16) + 0.28 * sweep + 0.22 * soft[i], 0.93 + 0.14 * drift);
  }
  return { uv, color, exposure };
}
