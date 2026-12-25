// Bolt-on looks from the garage: steel front bumper, winch, snorkel, roof light bar, roof basket. Bent tube and folded
// plate in black powder coat, sized from the car body's bounds (root space: forward is -z, up is +y).
// The solid boxes that hit the sand are in src/data/parts.js. No brand shapes or text.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.187.0/build/three.module.js';
import { mergeByMaterial } from './merge.js';

const coat = new THREE.MeshStandardMaterial({ color: '#17181a', metalness: 0.35, roughness: 0.48 });
const dark = new THREE.MeshStandardMaterial({ color: '#050505', metalness: 0, roughness: 0.9 });
const zinc = new THREE.MeshStandardMaterial({ color: '#a9aeb2', metalness: 1, roughness: 0.38 });
const rope = new THREE.MeshStandardMaterial({ color: '#cbb88f', roughness: 0.9 });
const red = new THREE.MeshStandardMaterial({ color: '#a32620', roughness: 0.5 });
const lamp = new THREE.MeshStandardMaterial({ color: '#dfe4e8', metalness: 0.4, roughness: 0.15, emissive: '#fff1c4', emissiveIntensity: 0.12 });

// Light bar switch (dash switch while driving): the lamps glow bright when on. Look only.
export function setLightBar(on) { lamp.emissiveIntensity = on ? 3.5 : 0.12; }

// body: the car body mesh (already placed). look: spec.look. Returns a group added to root.
// frame: where things go on a car that is not measured from its bounds (SHELLS in src/data/carModel.js, body space).
export function buildExtras(body, look, env = null, frame = null) {
  const g = new THREE.Group();
  if (!look.bumper && !look.lightBar && !look.basket && !look.winch && !look.snorkel) return g;
  for (const m of [coat, dark, zinc, lamp, rope, red]) { m.envMap = env; m.envMapIntensity = 1.1; }
  body.updateMatrixWorld(true);
  const b = new THREE.Box3().setFromObject(body);
  const F = frame, w = F?.w ?? b.max.x - b.min.x, front = F ? body.position.z + F.front : b.min.z, top = F ? body.position.y + F.top : b.max.y;
  const lowY = F ? body.position.y + F.low : b.min.y + (b.max.y - b.min.y) * 0.22;
  const add = (geo, mat, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; g.add(m); return m; };
  const box = (sx, sy, sz, mat, x, y, z) => add(new THREE.BoxGeometry(sx, sy, sz), mat, x, y, z);
  // One bent tube through the points, corners rounded by the curve.
  const tube = (pts, r, mat = coat, closed = false) => add(new THREE.TubeGeometry(
    new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)), closed, 'catmullrom', 0.12), pts.length * 10, r, 10, closed), mat);

  const snorkelHead = (x, y, z) => { add(new THREE.CylinderGeometry(0.055, 0.045, 0.13, 14), coat, x, y, z); box(0.1, 0.12, 0.09, coat, x, y + 0.02, z - 0.055); box(0.08, 0.095, 0.01, dark, x, y + 0.02, z - 0.104); };

  const { tall = 1, sweep = 0.11, deep = 0.10 } = F?.steel || {}, plateTop = 0.09 * tall;
  if (look.bumper) {
    // Folded plate: a section (z, y) that leans back at the top and under the chin, ends swept back.
    const s = new THREE.Shape([[deep, 0.09], [-0.05, 0.09], [-0.12, 0.04], [-0.12, -0.05], [-0.02, -0.13], [deep, -0.13]].map(([z, y]) => new THREE.Vector2(-z, y * tall)));
    const width = w * 0.98, geo = new THREE.ExtrudeGeometry(s, { depth: width, steps: 12, bevelEnabled: true, bevelSize: 0.008, bevelThickness: 0.008, bevelSegments: 2 });
    geo.translate(0, 0, -width / 2); geo.rotateY(Math.PI / 2);
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const out = Math.max(0, Math.abs(p.getX(i)) - w * 0.3) / (w * 0.19);
      p.setZ(i, p.getZ(i) + sweep * out * out); p.setY(i, p.getY(i) + (p.getY(i) < 0 ? 0.05 * out : 0));
    }
    geo.computeVertexNormals();
    add(geo, coat, 0, lowY, front - 0.02);
    const face = front - 0.143;
    box(0.44, 0.085, 0.012, dark, 0, lowY - 0.005, face); // winch opening with its roller guide
    for (const x of [-0.2, 0.2]) add(new THREE.CylinderGeometry(0.014, 0.014, 0.08, 10), zinc, x, lowY - 0.005, face - 0.012);
    for (const y of [-0.045, 0.035]) add(new THREE.CylinderGeometry(0.014, 0.014, 0.38, 10).rotateZ(Math.PI / 2), zinc, 0, lowY + y, face - 0.012);
    for (const x of [-0.36, 0.36]) { // recovery shackles
      box(0.03, 0.09, 0.09, coat, x, lowY - 0.01, face - 0.02);
      add(new THREE.TorusGeometry(0.034, 0.011, 8, 18, Math.PI * 1.5).rotateZ(Math.PI * 0.75).rotateY(Math.PI / 2), zinc, x, lowY - 0.045, face - 0.07);
    }
    const hx = w * 0.3, z = front - 0.075;
    tube([[-hx, lowY + plateTop - 0.02, z], [-hx, lowY + 0.33, z - 0.01], [-hx + 0.07, lowY + 0.4, z], [hx - 0.07, lowY + 0.4, z], [hx, lowY + 0.33, z - 0.01], [hx, lowY + plateTop - 0.02, z]], 0.024);
  }
  if (look.winch) {
    // Drum between two end housings, on a plate in front of the grille, or on top of the steel bumper.
    const big = look.winch === 'w6', y = lowY + (look.bumper ? plateTop + 0.07 : 0.02), z = front - (look.bumper ? 0.03 : 0.1), half = big ? 0.27 : 0.2, r = big ? 0.075 : 0.058;
    box(half * 2 + 0.2, 0.014, 0.2, coat, 0, y - r - 0.012, z);
    if (!look.bumper) for (const x of [-half, half]) box(0.05, 0.05, 0.3, coat, x, y - r - 0.03, z + 0.14);
    const roll = (rad, len, mat, x) => add(new THREE.CylinderGeometry(rad, rad, len, 18).rotateZ(Math.PI / 2), mat, x, y, z);
    roll(r, half * 1.3, rope, 0);
    for (const s of [-1, 1]) roll(r + 0.02, 0.02, zinc, s * half * 0.68);
    roll(r + 0.006, half * 0.7, coat, -half * 1.05); roll(r + 0.012, half * 0.6, big ? red : coat, half * 1.0);
    box(half * 1.3, 0.05, 0.02, zinc, 0, y - r * 0.5, z - 0.11); // rope guide
    add(new THREE.TorusGeometry(0.034, 0.012, 8, 16, Math.PI * 1.5), red, half * 0.3, y - r * 0.5 - 0.05, z - 0.13);
  }
  if (look.snorkel && F?.snorkel) {
    const pts = F.snorkel.map(([x, y, z]) => [x, y + body.position.y, z + body.position.z]), [x, y, z] = pts.at(-1);
    tube(pts, 0.04);
    snorkelHead(x, y + 0.05, z);
  } else if (look.snorkel) {
    // Up the windscreen pillar on the right, with the intake head turned forward above the roof.
    const x = w * 0.415, pillar = w * 0.325, wing = b.min.y + (b.max.y - b.min.y) * 0.56, z = b.min.z + (b.max.z - b.min.z) * 0.24, zTop = b.min.z + (b.max.z - b.min.z) * 0.44;
    tube([[x - 0.05, wing, z], [x + 0.035, wing + 0.03, z + 0.06], [x + 0.03, wing + 0.1, z + 0.32], [pillar + 0.03, top - 0.1, zTop - 0.05], [pillar, top + 0.08, zTop]], 0.036);
    snorkelHead(pillar, top + 0.13, zTop);
  }
  // The flat roof is about the rear 45% of the car behind the windscreen (rails already sit on it).
  const roof = F?.roof.map((z) => z + body.position.z), zMid = roof ? (roof[0] + roof[1]) / 2 : (b.min.z + b.max.z) / 2 + 0.55, len = roof ? roof[1] - roof[0] : (b.max.z - b.min.z) * 0.38;
  if (look.basket) {
    const y = top + 0.02, hx = w * 0.36, z0 = zMid - len / 2, z1 = zMid + len / 2, c = 0.07;
    const ring = (h, k = 0) => [[-hx, h, z0 + c], [-hx + c, h, z0 - k], [hx - c, h, z0 - k], [hx, h, z0 + c], [hx, h, z1 - c], [hx - c, h, z1], [-hx + c, h, z1], [-hx, h, z1 - c]];
    tube(ring(y - 0.03), 0.016, coat, true); tube(ring(y + 0.11, 0.03), 0.018, coat, true);
    for (let i = 0; i <= 10; i++) box(hx * 2, 0.012, 0.035, coat, 0, y - 0.03, z0 + c + (i / 10) * (len - 2 * c));
    for (const x of [-0.5, 0, 0.5]) box(0.03, 0.014, len, coat, x * hx, y - 0.042, zMid);
    // Feet down to the roof skin, which lies a little under the highest point.
    for (const s of [-1, 1]) for (const z of [z0 + 0.16, zMid, z1 - 0.16]) { box(0.045, 0.12, 0.03, coat, s * hx * 0.9, y - 0.09, z); box(0.07, 0.012, 0.07, dark, s * hx * 0.9, y - 0.145, z); }
    for (let i = 0; i <= 4; i++) for (const s of [-1, 1]) add(new THREE.CylinderGeometry(0.011, 0.011, 0.14, 8), coat, s * hx, y + 0.04, z0 + c + (i / 4) * (len - 2 * c));
    for (const x of [-0.6, 0, 0.6]) for (const z of [z0, z1]) add(new THREE.CylinderGeometry(0.011, 0.011, 0.14, 8), coat, x * hx, y + 0.04, z);
  }
  if (look.lightBar) {
    const y = top + (look.basket ? 0.2 : 0.07), z = zMid - len * 0.5 - 0.1, width = w * 0.62, n = 12;
    const shell = add(new THREE.CylinderGeometry(0.045, 0.045, width, 14, 1).rotateZ(Math.PI / 2), coat, 0, y, z + 0.012);
    shell.scale.z = 0.8;
    box(width * 0.98, 0.07, 0.012, dark, 0, y, z - 0.032);
    for (let i = 0; i < n; i++) add(new THREE.SphereGeometry(0.026, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2).rotateX(-Math.PI / 2), lamp, (i - (n - 1) / 2) * width * 0.98 / n, y, z - 0.034).scale.z = 0.5;
    for (const s of [-1, 1]) box(0.03, y - top + 0.03, 0.04, coat, s * width * 0.52, (y + top) / 2 - 0.02, z + 0.012);
  }
  mergeByMaterial(g);
  return g;
}
