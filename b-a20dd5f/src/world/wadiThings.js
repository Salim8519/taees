// What stands in the wadi: rocks (some low enough to climb), stacked ledges, date palms, acacias, mud-brick
// houses and wild plants.
// Same places on every visit. Adds the solid boxes for the physics and the anchors a winch can hold.
import { noise2, sampleGrid } from './dunes.js';
import { zoneAt, gradeAt } from './trackZones.js';

function stream(seed) {
  return () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
}

export function furnish(grid, map) {
  const rand = stream(4211), at = (a, x, z) => sampleGrid(grid, a, x, z), high = (x, z) => at(grid.heights, x, z);
  const lean = (x, z) => [(high(x - 1.5, z) - high(x + 1.5, z)) / 3, (high(x, z - 1.5) - high(x, z + 1.5)) / 3];
  const used = []; // big things: nothing else stands on them
  const clear = (x, z, r) => used.every((u) => Math.hypot(u.x - x, u.z - z) > u.r + r);
  grid.anchors = []; grid.rocks = []; grid.ledges = []; grid.acacias = []; grid.palms = []; grid.buildings = []; grid.plants = [];

  for (const b of map.buildings) {
    const [w, d, h] = map.sizes[b.kind], y = high(b.x, b.z);
    grid.buildings.push({ ...b, y });
    grid.obstacles.push({ x: b.x, y: y + h / 2 - 0.4, z: b.z, w, h: h + 0.8, d, yaw: b.yaw });
    grid.anchors.push({ x: b.x, y: y + 0.6, z: b.z });
    used.push({ x: b.x, z: b.z, r: Math.max(w, d) / 2 + 1 });
  }

  const tracks = grid.lines.tracks, toTrack = (x, z) => { let d = 1e9; for (const t of tracks) for (const q of t.line) d = Math.min(d, Math.hypot(q[0] - x, q[1] - z)); return d; };
  const nearJob = (x, z, r) => map.goals.some((g) => Math.hypot(g.x - x, g.z - z) < r) || Math.hypot(map.start.x - x, map.start.z - z) < r;

  // Stacked ledges of the cliff's own rock: beside the tracks and at the foot of the walls, their long side along them.
  for (let i = 0, made = 0; i < 6000 && made < map.rocks.ledges; i++) {
    const t = tracks[Math.floor(rand() * tracks.length)], k = Math.floor(rand() * (t.line.length - 1)), p = t.line[k], q = t.line[k + 1], l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1;
    const far = 8.5 + rand() ** 1.6 * 46, side = rand() < 0.5 ? -1 : 1, x = p[0] - ((q[1] - p[1]) / l) * far * side, z = p[1] + ((q[0] - p[0]) / l) * far * side;
    const kind = Math.floor(rand() * 3), size = 0.55 + rand() * 0.6, r = 4.6 * size, s = Math.hypot(...lean(x, z));
    if (Math.max(Math.abs(x), Math.abs(z)) > grid.half - 40 || s > 0.62 || toTrack(x, z) < 4.6 + r || nearJob(x, z, 9 + r) || at(grid.bed, x, z) > 0.3 || at(grid.mud, x, z) > 0.2 || !clear(x, z, r)) continue;
    const ledge = { kind, x, y: high(x, z) - 0.15 * size, z, s: [size * (0.9 + rand() * 0.25), size * (0.85 + rand() * 0.35), size], yaw: Math.atan2(-(q[1] - p[1]), q[0] - p[0]) + (rand() - 0.5) * 0.7 };
    grid.ledges.push(ledge); used.push({ x, z, r: r * 0.85 }); grid.anchors.push({ x, y: ledge.y + 0.5, z }); made++;
  }

  // Rocks: low ones anywhere in the bed (tyres climb them), big ones leave a winding way through,
  // more on the slopes below the cliffs.
  const rock = (x, z, size, sunk) => {
    const tall = 0.7 + rand() * 0.5, s = [size * (0.85 + rand() * 0.4), size * tall, size * (0.85 + rand() * 0.4)], kind = Math.floor(rand() * 5), yaw = rand() * 6.28;
    grid.rocks.push({ kind, x, y: high(x, z) + s[1] * sunk, z, s, yaw });
    if (size > 0.7) { used.push({ x, z, r: size }); grid.anchors.push({ x, y: high(x, z) + 0.4, z }); }
  };
  const R = map.rocks, onTrack = (x, z, r) => at(grid.track, x, z) > 0.05 || at(grid.track, x + r, z) > 0.05 || at(grid.track, x - r, z) > 0.05 || at(grid.track, x, z + r) > 0.05 || at(grid.track, x, z - r) > 0.05;
  const tooSteep = (x, z) => Math.hypot(...lean(x, z)) > 0.75;
  for (const river of grid.lines.rivers) {
    const total = river.id === 'gorge' ? R.gorge : R.bed * (river.id === 'main' ? 0.7 : 0.3);
    for (let i = 0; i < total; i++) {
      const p = river.line[Math.floor(rand() * river.line.length)], side = (rand() + rand() - 1) * (river.half + 5), a = rand() * 6.28;
      const x = p[0] + Math.cos(a) * side, z = p[1] + Math.sin(a) * side;
      if (Math.max(Math.abs(x), Math.abs(z)) > grid.half - 20) continue;
      const pick = rand(), size = pick < 0.62 ? 0.28 + rand() * 0.3 : pick < 0.93 ? 0.6 + rand() * 0.7 : 1.4 + rand() * 1.3;
      // Fords stay open: only small stones where a track crosses, big ones towards the banks.
      const ford = grid.lines.tracks.some((t) => t.line.some((q) => Math.hypot(q[0] - x, q[1] - z) < 6 + size));
      if ((ford && size > 0.42) || !clear(x, z, size * R.apart) || (size > 0.58 && river.line.some((q) => Math.hypot(q[0] - x, q[1] - z) < 2.6 + size))) continue;
      rock(x, z, size, size < 0.6 ? -0.05 : 0.18);
    }
  }
  for (let i = 0, made = 0; i < R.slopes * 12 && made < R.slopes; i++) {
    const x = (rand() * 2 - 1) * (grid.half - 40), z = (rand() * 2 - 1) * (grid.half - 40), size = 0.5 + rand() ** 3 * 2.8, s = Math.hypot(...lean(x, z));
    if (s < 0.12 || s > 0.62 || onTrack(x, z, size + 2) || at(grid.clay, x, z) > 0.1 || at(grid.mud, x, z) > 0.1 || !clear(x, z, size * 1.5)) continue;
    rock(x, z, size, 0.1); made++;
  }

  // Boulders that rolled down to the edge of the tracks.
  for (const t of tracks) for (let i = 0; i < t.line.length * 5 * R.roadside; i++) {
    const k = Math.floor(rand() * (t.line.length - 1)), p = t.line[k], q = t.line[k + 1], l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1;
    const size = 0.42 + rand() ** 2.2 * 1.5, off = (t.half + 1.6 + size + rand() ** 1.7 * 11) * (rand() < 0.5 ? -1 : 1), f = rand() * l;
    const x = p[0] + ((q[0] - p[0]) * f - (q[1] - p[1]) * off) / l, z = p[1] + ((q[1] - p[1]) * f + (q[0] - p[0]) * off) / l;
    if (Math.hypot(...lean(x, z)) > 0.75 || at(grid.bed, x, z) > 0.3 || toTrack(x, z) < t.half + 1 + size || nearJob(x, z, 7 + size) || !clear(x, z, size)) continue;
    rock(x, z, size, 0.12);
  }

  // Stones to crawl over where the track runs through broken rock, half buried.
  for (const t of tracks) for (let i = 0; i < R.garden; i++) {
    const k = 2 + rand() * (t.line.length - 5), a = Math.floor(k), p = t.line[a], q = t.line[a + 1], l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1;
    const zone = zoneAt(t, k * 5, map.zone), off = (rand() * 2 - 1) * (t.half + 1.5), f = k - a;
    const x = p[0] + (q[0] - p[0]) * f - ((q[1] - p[1]) / l) * off, z = p[1] + (q[1] - p[1]) * f + ((q[0] - p[0]) / l) * off, size = 0.22 + rand() * 0.26;
    if (zone.kind !== 'rocks' || gradeAt(t.line, k) > 0.16 || zone.on < 0.5 || at(grid.bed, x, z) > 0.4 || nearJob(x, z, 14) || !clear(x, z, size) || grid.rocks.some((r) => Math.hypot(r.x - x, r.z - z) < r.s[0] + size * 0.9)) continue;
    rock(x, z, size, -0.32);
  }

  // Date palms: a grove round the village, and a few along the river.
  const village = map.flats.find((f) => f.id === 'village'), main = grid.lines.rivers[0].line;
  const palm = (x, z) => {
    if (onTrack(x, z, 2.2) || nearJob(x, z, 5) || at(grid.bed, x, z) > 0.4 || tooSteep(x, z) || !clear(x, z, 2.2)) return 0;
    const height = 0.8 + rand() * 0.75, y = high(x, z) - 0.15;
    grid.palms.push({ x, y, z, size: height, yaw: rand() * 6.28 });
    grid.obstacles.push({ x, y: y + 1.5, z, w: 0.44, h: 3, d: 0.44 });
    grid.anchors.push({ x, y: y + 0.6, z });
    used.push({ x, z, r: 1.2 });
    return 1;
  };
  for (let i = 0, made = 0; i < 4000 && made < map.palms.grove; i++) {
    const r = Math.sqrt(rand()) * village.r * 1.15, a = rand() * 6.28;
    made += palm(village.x + r * Math.cos(a), village.z + r * Math.sin(a));
  }
  for (let i = 0, made = 0; i < 2000 && made < map.palms.river; i++) {
    const p = main[Math.floor(rand() * main.length)], a = rand() * 6.28, r = 14 + rand() * 14;
    if (Math.max(Math.abs(p[0]), Math.abs(p[1])) < grid.half - 60) made += palm(p[0] + r * Math.cos(a), p[1] + r * Math.sin(a));
  }

  // Acacias in the open and on the lower slopes.
  for (let i = 0; i < map.acacias.count * 14 && grid.acacias.length < map.acacias.count; i++) {
    const x = (rand() * 2 - 1) * (grid.half - 50), z = (rand() * 2 - 1) * (grid.half - 50), [a, b] = map.acacias.size, size = a + (b - a) * rand();
    if (Math.hypot(...lean(x, z)) > 0.42 || at(grid.bed, x, z) > 0.25 || at(grid.mud, x, z) > 0.1 || noise2(x / 48 + 6, z / 48) < 0.36 || toTrack(x, z) < 5.4 || nearJob(x, z, 8) || !clear(x, z, 3.2)) continue;
    const y = high(x, z);
    grid.acacias.push({ x, y, z, size, yaw: rand() * 6.28 });
    grid.obstacles.push({ x, y: y + 0.9, z, w: 0.42, h: 2, d: 0.42 });
    grid.anchors.push({ x, y: y + 0.5, z }); used.push({ x, z, r: 2 });
  }

  // Desert shrubs and dry grass in loose groups, thick beside the river and thin on the slopes.
  grid.shrubs = [];
  for (const kind of map.shrubs.kinds) for (let i = 0; i < kind.count; i++) {
    const x = (rand() * 2 - 1) * (grid.half - 50), z = (rand() * 2 - 1) * (grid.half - 50), [nx, nz] = lean(x, z), pick = rand();
    if (Math.hypot(nx, nz) > 0.7 || noise2(x / 21 + kind.cell * 5, z / 21) < 0.42 || at(grid.bed, x, z) > 0.5 || at(grid.mud, x, z) > 0.15 || onTrack(x, z, 1.4) || !clear(x, z, 0.3)) continue;
    const size = kind.size[0] + (kind.size[1] - kind.size[0]) * pick * pick;
    grid.shrubs.push({ kind: kind.id, cell: kind.cell, x, y: high(x, z), z, nx, nz, yaw: rand() * 3.14, size, height: size * kind.shape });
  }

  // River plants as picture cards.
  for (const kind of map.plants) {
    let made = 0;
    for (let i = 0; i < kind.count * 6 && made < kind.max; i++) {
      const p = main[Math.floor(rand() * main.length)], a = rand() * 6.28, r = rand() * 24, x = p[0] + r * Math.cos(a), z = p[1] + r * Math.sin(a);
      if (Math.max(Math.abs(x), Math.abs(z)) > grid.half - 30) continue;
      const y = high(x, z), deep = at(grid.water, x, z) - y, [nx, nz] = lean(x, z), slope = Math.hypot(nx, nz), bed = at(grid.bed, x, z), pick = rand();
      const fits = kind.where === 'bed' ? deep < 0 && bed > 0.15 && slope < 0.5 && noise2(x / 15, z / 15) > 0.45
        : deep > -0.35 && deep < 0.35 && slope < 0.6 && noise2(x / 12 + 9, z / 12) > 0.5;
      if (!fits || onTrack(x, z, 2) || !clear(x, z, 0.4) || toTrack(x, z) < 5) continue;
      const size = kind.size[0] + (kind.size[1] - kind.size[0]) * pick;
      grid.plants.push({ kind: kind.id, cell: kind.cell, x, y, z, nx, nz, yaw: rand() * 3.14, size, height: size * kind.shape });
      made++;
    }
  }
}
