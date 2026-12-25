// Garage parts on the code-modelled cars, where each one really sits: exhaust tips at the tail, coolers behind the grille,
// blower scoop on the bonnet, wing on the boot lid, bars and cover on the bed. One small recipe per car; body space metres
// (see SHELLS in src/data/carModel.js). Bumpers, winch, lights and roof racks are shared (extras.js).
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.187.0/build/three.module.js';
import { partKit } from './partKit.js';

// b: spec.build, k: the kit, Y: turns a height over the ground into body space.
const RECIPES = {
  reem(b, k, Y) {
    const { M, box, tip, core, plate } = k;
    if (b.intake === 'catback') for (const s of [-1, 1]) tip(s * 0.56, Y(0.262), 2.425, 0.043);
    if (b.intake === 'sport') for (const x of [-0.61, -0.51, 0.51, 0.61]) tip(x, Y(0.262), 2.42, 0.043);
    if (b.turbo !== 'none') core(0.60, 0.13, 0, Y(0.36), -2.312);
    if (b.turbo === 'big') k.louvres(0.40, Y(0.856), -1.60, 5, 0.17, 0.16);
    if (b.skid === 'plates') { plate(1.15, 0.95, 0, Y(0.158), -1.72, 0.05); for (const x of [-0.35, 0.35]) box(0.05, 0.012, 0.8, M.alloy, x, Y(0.148), -1.72, 0.05); }
    if (b.spoiler === 'lip') box(1.18, 0.016, 0.11, M.black, 0, Y(1.122), 2.42, 0.1);
    if (b.spoiler === 'wing') {
      for (const s of [-1, 1]) { box(0.018, 0.21, 0.10, M.black, s * 0.44, Y(1.185), 2.30, -0.12); box(0.012, 0.13, 0.25, M.black, s * 0.70, Y(1.30), 2.33); }
      k.blade(1.40, 0.22, 0, Y(1.295), 2.33);
    }
    return { flame: [-0.56, Y(0.262), 2.45] };
  },
  haddar(b, k, Y) {
    const { M, box, rod, tip, core, plate, tube, hide } = k;
    if (b.turbo === 'sc') k.scoop(0.62, 0.78, 0, Y(1.292), -1.98);
    if (b.turbo === 'big') { k.louvres(0.30, Y(1.312), -1.72, 6, 0.22, 0.05); core(0.80, 0.13, 0, ...(b.bumper === 'steel' ? [Y(0.66), -2.74] : [Y(0.555), -2.905])); } // the steel bumper closes the lower mouth
    if (b.intake === 'catback') for (const s of [-1, 1]) tip(s * 0.62, Y(0.512), 3.13, 0.05);
    if (b.intake === 'sport') for (const s of [-1, 1]) { // side exits just ahead of the rear wheels
      tube([[s * 0.62, Y(0.50), 0.95], [s * 0.74, Y(0.48), 1.12], [s * 0.93, Y(0.47), 1.22]], 0.042, M.chrome);
      rod(0.036, 0.01, M.hole, s * 0.945, Y(0.469), 1.228, 0, Math.PI / 2);
    }
    if (b.air === 'onboard') { rod(0.075, 0.56, M.black, 0.42, Y(0.545), 2.72, 0, Math.PI / 2); for (const s of [-1, 1]) box(0.03, 0.12, 0.165, M.plate, 0.42 + s * 0.17, Y(0.56), 2.72); }
    if (b.skid === 'plates') { plate(1.15, 0.62, 0, Y(0.405), -2.52, 0.12); plate(0.62, 1.5, 0, Y(0.43), -0.6, 0); for (const x of [-0.36, 0, 0.36]) box(0.05, 0.014, 0.55, M.alloy, x, Y(0.392), -2.52, 0.12); }
    // Lying across the bed behind the cab, strapped down.
    const bottles = { std: 1, big: 2 }[b.nitro] || 0;
    for (let i = 0; i < bottles; i++) {
      const z = 1.21 + i * 0.21, y = Y(1.055);
      rod(0.09, 0.56, M.blue, 0, y, z, 0, Math.PI / 2); k.add(new THREE.SphereGeometry(0.09, 16, 10), M.blue, 0.28, y, z); k.add(new THREE.SphereGeometry(0.09, 16, 10), M.blue, -0.28, y, z);
      rod(0.022, 0.12, M.alloy, 0.42, y, z, 0, Math.PI / 2); for (const s of [-1, 1]) box(0.03, 0.2, 0.2, M.black, s * 0.17, y - 0.005, z);
    }
    if (b.bed === 'cover') hide(() => { // soft folding cover, three panels
      for (let i = 0; i < 3; i++) box(1.70, 0.03, 0.645, M.cloth, 0, Y(1.402), 1.40 + i * 0.66);
      for (let i = 0; i < 2; i++) box(1.70, 0.012, 0.02, M.black, 0, Y(1.412), 1.73 + i * 0.66);
    });
    if (b.bed === 'bar') {
      for (const z of [1.16, 1.30]) tube([[-0.86, Y(1.40), z], [-0.83, Y(1.60), z], [-0.66, Y(1.90), z], [0.66, Y(1.90), z], [0.83, Y(1.60), z], [0.86, Y(1.40), z]], 0.034, M.black);
      for (const s of [-1, 1]) { tube([[s * 0.80, Y(1.68), 1.30], [s * 0.84, Y(1.56), 1.85], [s * 0.86, Y(1.41), 2.28]], 0.03, M.black); box(0.12, 0.02, 1.30, M.black, s * 0.87, Y(1.402), 1.72); }
      for (const y of [1.55, 1.68]) box(1.5, 0.03, 0.02, M.black, 0, Y(y), 1.23);
    }
    if (b.bed === 'rack') {
      for (const s of [-1, 1]) {
        for (const z of [1.15, 2.05, 2.95]) box(0.045, 0.30, 0.06, M.black, s * 0.86, Y(1.54), z);
        box(0.045, 0.05, 1.95, M.black, s * 0.86, Y(1.70), 2.05); box(0.03, 0.03, 1.85, M.black, s * 0.86, Y(1.52), 2.05);
      }
      for (const z of [1.10, 1.42, 1.74, 2.06, 2.38, 2.70, 3.0]) box(1.74, 0.025, 0.07, M.black, 0, Y(1.71), z);
      box(0.72, 0.24, 0.42, M.plate, -0.36, Y(1.85), 1.45); box(0.74, 0.03, 0.44, M.black, -0.36, Y(1.97), 1.45); // tool box
      for (const x of [0.30, 0.52]) { box(0.17, 0.34, 0.36, M.can, x, Y(1.90), 1.42); box(0.05, 0.05, 0.16, M.can, x, Y(2.09), 1.42); } // water cans
    }
    return { flame: b.intake === 'sport' ? [0.98, Y(0.47), 1.24] : [-0.62, Y(0.505), 3.2] };
  },
};

export function buildShellParts(spec, S, env) {
  const k = partKit(env), recipe = RECIPES[spec.car];
  const { flame } = recipe(spec.build || {}, k, (y) => y - S.origin);
  return k.finish(flame);
}
