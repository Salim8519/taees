// Where Bidiyah's plants stand: abal bushes, dry grass, dead twigs and a few ghaf trees in the low
// ground between dunes, never on the driving line or by a flag. Same places on every visit.
import { noise2, sampleGrid, swellAt } from './dunes.js';

function stream(seed) {
  return () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
}

export function growPlants(grid, map) {
  const P = map.plants, out = [], rand = stream(977), reach = map.wall.from - 6;
  if (!P) return out;
  const h = (x, z) => sampleGrid(grid, grid.heights, x, z);
  for (const kind of P.kinds) {
    let made = 0;
    for (let i = 0; i < kind.count && made < (kind.max ?? Infinity); i++) {
      const x = (rand() * 2 - 1) * reach, z = (rand() * 2 - 1) * reach, pick = rand(), yaw = rand() * Math.PI;
      const y = h(x, z), nx = (h(x - 2, z) - h(x + 2, z)) / 4, nz = (h(x, z - 2) - h(x, z + 2)) / 4;
      if (y - (map.swell ? swellAt(x, z, map) : 0) > (kind.maxHeight ?? P.maxHeight) || Math.hypot(nx, nz) > (kind.maxSlope ?? P.maxSlope)) continue;
      // Straight practice line, and the way across to the second flag.
      if (Math.abs(x - map.start.x) < P.clearLine && z < map.start.z + 30 && z > map.goals[0].z - 30) continue;
      if (map.goals.some((g) => Math.hypot(x - g.x, z - g.z) < P.clearGoal)) continue;
      if (kind.solid && nearLine(map.goals[0], map.goals[1], x, z) < P.clearLine) continue;
      if (!kind.solid && noise2(x / 19 + 40, z / 19) < 0.5 + 0.3 * pick) continue; // loose groups with bare sand between
      if (kind.apart && out.some((q) => Math.hypot(q.x - x, q.z - z) < kind.apart)) continue;
      const size = kind.size[0] + (kind.size[1] - kind.size[0]) * pick;
      out.push({ kind: kind.id, cell: kind.cell, x, y, z, nx, nz, yaw, size, height: size * kind.shape, solid: !!kind.solid });
      made++;
    }
  }
  return out;
}

function nearLine(a, b, x, z) {
  const dx = b.x - a.x, dz = b.z - a.z, t = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz)));
  return Math.hypot(x - a.x - t * dx, z - a.z - t * dz);
}
