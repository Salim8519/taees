// The first car's garage build made visible: scoop, louvres, exhaust, intercooler, air tank, skid plates and the
// nitrous flame. Each piece answers one part in src/data/parts.js (spec.build). Places are in the body model's own metres:
// forward -z, bonnet top about y 0.25, bumper face z -2.38, floor about -0.5. Parts that live inside the engine or
// gearbox, or behind the grille (tune, cams, fluid, ratios, gearbox cooler) have nothing to show. The other cars' parts are in shellParts.js.
import { partKit } from './partKit.js';

export function buildTuneParts(spec, env) {
  const b = spec.build || {}, k = partKit(env), { M, box, rod } = k;
  if (b.turbo === 'big') k.scoop(0.50, 0.62, 0, 0.222, -1.80, 0.10); // feeds the turbo's cooler
  if (b.cooling === 'big' || b.cooling === 'race') { // louvres let the hot air out of the bonnet
    const rows = b.cooling === 'race' ? 7 : 4;
    k.louvres(0.44, 0.254 + ((rows - 1) * 0.0375 - 0.22) * 0.11, -1.72 + (rows - 1) * 0.0375, rows, 0.2, 0.11);
  }
  if (b.intercooler === 'front') k.core(0.66, 0.11, 0, -0.30, -2.36); // in the middle of the bumper
  if (b.intake === 'sport') for (const x of [-0.62, -0.53]) k.tip(x, -0.478, 2.33, 0.036); // twin tips just past the bumper
  if (b.air === 'onboard') { // compressor tank strapped up under the tail
    rod(0.07, 0.5, M.black, 0.42, -0.47, 1.98, 0, Math.PI / 2);
    for (const s of [-1, 1]) box(0.03, 0.12, 0.155, M.plate, 0.42 + s * 0.15, -0.46, 1.98);
    rod(0.012, 0.03, M.alloy, 0.685, -0.47, 1.98, 0, Math.PI / 2);
  }
  if (b.skid === 'plates') { // bash plate under the nose, rails along the sills
    k.plate(1.12, 0.66, 0, -0.505, -2.02, 0.22);
    for (const x of [-0.36, 0, 0.36]) box(0.05, 0.02, 0.6, M.alloy, x, -0.515, -2.02, 0.22);
    for (const s of [-1, 1]) { rod(0.04, 1.62, M.black, s * 0.88, -0.44, 0.02, Math.PI / 2); for (const z of [-0.6, 0.05, 0.7]) rod(0.025, 0.2, M.black, s * 0.8, -0.44, z, 0, Math.PI / 2); }
  }
  return k.finish([-0.575, -0.478, 2.4]);
}

// What is behind the glass: rear seat fitted, light front seats, nitrous bottles in the boot.
export function cabinOf(build = {}) {
  const bottles = build.nitro ? { none: 0, big: 2 }[build.nitro] ?? 1 : 0;
  return [!build.weight || build.weight === 'none' ? 1 : 0, build.weight === 'race' ? 1 : 0, bottles, 0];
}
