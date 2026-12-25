// Non-dune terrain and static obstacles, shared by the renderer and Rapier.
import { buildGrid } from './dunes.js';
import { buildWadi } from './wadi.js';
import { growPlants } from './plants.js';
import { settle } from './settle.js';
import { createRuts } from './ruts.js';

export function buildStage(map) {
  if (map.id === 'wadi') return buildWadi(map);
  if (map.id === 'dunes') {
    // Nothing to see at the edge of the driven sand, but the car must not fall off it.
    const grid = buildGrid(map);
    settle(grid, map.repose);
    const r = map.size / 2 - 1;
    grid.obstacles = [];
    grid.ruts = createRuts();
    for (const side of [-1, 1]) grid.obstacles.push({ x: side * r, y: 40, z: 0, w: 1, h: 160, d: r * 2 }, { x: 0, y: 40, z: side * r, w: r * 2, h: 160, d: 1 });
    grid.plants = growPlants(grid, map);
    for (const p of grid.plants) if (p.solid) grid.obstacles.push({ x: p.x, y: p.y + 1.2, z: p.z, w: 0.6, h: 2.4, d: 0.6 });
    return grid;
  }
  const n = map.cells + 1, half = map.size / 2, cell = map.size / map.cells;
  const grid = { n, half, cell, heights: new Float32Array(n*n), soft: new Float32Array(n*n), obstacles: [] };
  const add = (x, y, z, w, h, d) => grid.obstacles.push({ x, y, z, w, h, d });
  const r = map.fence;
  for (const side of [-1, 1]) {
    add(side*r, 0.65, 0, 1, 1.3, r*2);
    add(0, 0.65, side*r, r*2, 1.3, 1);
  }
  return grid;
}
