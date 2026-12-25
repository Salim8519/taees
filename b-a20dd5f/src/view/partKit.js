// Shapes the garage parts are made of: folded plate, bent tube, exhaust tips, finned coolers, scoops, louvres, wings.
// Everything is merged by material at the end; pieces drawn inside hide() can be taken away for a load. Also makes the
// blue nitrous flame at the exhaust, shown only while the bottle is open.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.187.0/build/three.module.js';
import { mergeByMaterial } from './merge.js';

const metal = (color, metalness, roughness, extra) => new THREE.MeshStandardMaterial({ color, metalness, roughness, ...extra });

export function partKit(env) {
  const M = { black: metal('#141516', 0.3, 0.5), alloy: metal('#b9bec2', 1, 0.34), chrome: metal('#e4e6e8', 1, 0.12, { side: THREE.DoubleSide }),
    core: metal('#70767b', 0.8, 0.5), hole: metal('#030303', 0, 1), plate: metal('#8f9498', 0.9, 0.45), cloth: metal('#17181a', 0, 0.85), blue: metal('#1f4fa8', 0.5, 0.3), can: metal('#4d5a3a', 0.1, 0.6) };
  for (const m of Object.values(M)) { m.envMap = env; m.envMapIntensity = 1.1; }
  const main = new THREE.Group(), away = new THREE.Group();
  let into = main;
  const add = (geo, mat, x = 0, y = 0, z = 0, rx = 0, rz = 0) => { const o = new THREE.Mesh(geo, mat); o.position.set(x, y, z); o.rotation.set(rx, 0, rz); o.castShadow = true; into.add(o); return o; };
  const box = (w, h, d, ...rest) => add(new THREE.BoxGeometry(w, h, d), ...rest);
  const rod = (r, len, ...rest) => add(new THREE.CylinderGeometry(r, r, len, 18), ...rest);
  const tube = (pts, r, mat, soft = 0.2) => add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)), false, 'catmullrom', soft), pts.length * 9, r, 12), mat);
  // A side outline (z, y) pushed across the car with softened edges.
  const profile = (pts, width, mat, x, y, z, bevel = 0.012) => {
    const s = new THREE.Shape(pts.map(([a, c]) => new THREE.Vector2(-a, c)));
    const geo = new THREE.ExtrudeGeometry(s, { depth: width, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2 });
    geo.translate(0, 0, -width / 2); geo.rotateY(Math.PI / 2);
    return add(geo, mat, x, y, z);
  };
  const kit = {
    M, add, box, rod, tube, profile,
    hide(draw) { into = away; draw(); into = main; },
    // Rolled-edge tip at (x, y), its mouth at z, on a darker pipe that runs back under the car.
    tip(x, y, z, r) {
      const pts = [[r * 0.86, -0.17], [r * 0.95, -0.12], [r, -0.03], [r, -0.006], [r * 0.97, 0], [r * 0.90, -0.006], [r * 0.88, -0.15]].map(([a, b]) => new THREE.Vector2(a, b));
      add(new THREE.LatheGeometry(pts, 26).rotateX(Math.PI / 2), M.chrome, x, y, z);
      rod(r * 0.88, 0.006, M.hole, x, y, z - 0.10, Math.PI / 2);
      rod(r * 0.8, 0.45, M.core, x, y + 0.014, z - 0.37, Math.PI / 2 + 0.06);
    },
    // Finned heat exchanger with its end tanks.
    core(w, h, x, y, z) {
      box(w, h, 0.05, M.core, x, y, z);
      for (let i = 0; i < Math.round(h / 0.022); i++) box(w, 0.006, 0.062, M.alloy, x, y - h / 2 + 0.011 + i * 0.022, z);
      for (const s of [-1, 1]) box(0.05, h + 0.02, 0.07, M.alloy, x + s * (w / 2 + 0.02), y, z);
    },
    plate: (w, d, x, y, z, lean) => box(w, 0.012, d, M.plate, x, y, z, lean),
    // Two rows of slots that let hot air out of the bonnet, which falls `fall` metres per metre towards the nose.
    louvres(x, y, z, rows, w, fall) {
      for (const s of [-1, 1]) for (let i = 0; i < rows; i++) box(w, 0.012, 0.045, M.black, s * x, y + (i - (rows - 1) / 2) * 0.075 * fall, z + (i - (rows - 1) / 2) * 0.075, 0.28);
    },
    // Bonnet scoop: a rounded hood that grows out of the bonnet, its mouth facing forward at z.
    scoop(w, len, x, y, z, high = 0.12) {
      const geo = new THREE.PlaneGeometry(w, len, 22, 20).rotateX(-Math.PI / 2), p = geo.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const u = Math.abs(p.getX(i)) / (w / 2), t = Math.min(1, Math.max(0, (p.getZ(i) + len / 2) / len)); // t: 0 at the mouth, 1 where it meets the bonnet
        const across = Math.max(0, 1 - u ** 5) ** 0.5, along = (1 - t) ** 0.8 * (1 + 0.25 * t);
        p.setY(i, high * across * along + 0.045 * t - 0.012);
      }
      geo.computeVertexNormals();
      add(geo, M.black, x, y, z + len / 2).material.side = THREE.DoubleSide;
      box(w * 0.86, high * 0.72, 0.01, M.hole, x, y + high * 0.32, z + 0.05);
      box(w * 0.9, 0.012, 0.05, M.black, x, y - 0.004, z + 0.02);
    },
    // Wing blade: rounded in front, thin behind, a little nose down.
    blade(w, chord, x, y, z) {
      const c = chord / 2;
      profile([[-c, 0], [-c * 0.8, 0.012], [-c * 0.2, 0.014], [c, 0.045], [c, 0.035], [0, -0.012], [-c * 0.8, -0.012]], w - 0.02, M.black, x, y, z, 0.004);
    },
    finish(at) {
      mergeByMaterial(main); mergeByMaterial(away);
      const flame = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.5, 12, 1, true).translate(0, 0.25, 0).rotateX(Math.PI / 2),
        new THREE.MeshBasicMaterial({ color: new THREE.Color(0.5, 1.4, 4), transparent: true, opacity: 0.7, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
      flame.position.set(...at);
      flame.visible = false;
      const group = new THREE.Group();
      group.add(main, away, flame);
      return {
        group,
        hideForLoad(on) { away.visible = !on; },
        update(state) {
          flame.visible = !!state.nitroOn;
          if (flame.visible) flame.scale.set(1 + Math.random() * 0.3, 1 + Math.random() * 0.3, 0.6 + Math.random() * 0.8);
        },
      };
    },
  };
  return kit;
}
