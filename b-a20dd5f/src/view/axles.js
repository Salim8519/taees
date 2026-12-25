// The axles under the car, following the wheels so the suspension is seen working over the dunes: solid beams on coils, or
// independent arms with half shafts (spec.suspension.type, front and rear). A fitted locker has a red cover, a limited
// slip a bare alloy one. Look only: the physics springs are in src/sim.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.187.0/build/three.module.js';
import { mergeByMaterial } from './merge.js';
import { SHOCK_LOOK } from '../data/carLook.js';

const paint = (color, metalness, roughness) => new THREE.MeshStandardMaterial({ color, metalness, roughness });
const black = paint('#191715', 0.4, 0.75), steel = (color) => paint(color, 0.45, 0.45);
const COVER = { locked: paint('#a8261c', 0.3, 0.45), lsd: paint('#aeb4b8', 0.9, 0.35), open: black };
const INNER = 0.3; // half the distance between the inner arm joints (m)

function tube(r, len, x, y, z, alongX) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, 10), black);
  if (alongX) m.rotation.z = Math.PI / 2;
  m.position.set(x, y, z);
  return m;
}

// The housing with its cover plate. face: which way the cover looks (z).
function diff(g, x, size, kind, face) {
  const pot = new THREE.Mesh(new THREE.SphereGeometry(0.135 * size, 14, 10), black);
  pot.scale.set(1, 1, 0.85);
  const cover = new THREE.Mesh(new THREE.SphereGeometry(0.118 * size, 14, 8), COVER[kind] || black);
  cover.scale.set(1, 1, 0.6);
  pot.position.x = x; cover.position.set(x, 0, face * 0.07);
  g.add(cover, pot);
}

function beam(track, front, kind) {
  const g = new THREE.Group();
  g.add(tube(0.042, track - 0.16, 0, 0, 0, true));
  diff(g, front ? 0.18 : 0, 1, kind, front ? -1 : 1);
  g.add(tube(0.018, track - 0.3, 0, -0.03, front ? -0.16 : 0.12, true));
  return mergeByMaterial(g);
}

// Lower A-arm (and the half shaft of a driven wheel), one metre long from the inner joint, stretched to fit.
function arm(driven, wide) {
  const g = new THREE.Group();
  for (const s of [-1, 1]) {
    const leg = tube(0.02, Math.hypot(1, wide), 0.5, -0.05, s * wide / 2, true);
    leg.rotation.set(0, s * Math.atan(wide), Math.PI / 2);
    g.add(leg);
  }
  if (driven) g.add(tube(0.018, 1, 0.5, 0.02, 0, true));
  return mergeByMaterial(g);
}

class Coil extends THREE.Curve {
  getPoint(t, out = new THREE.Vector3()) {
    const a = t * Math.PI * 2 * 5;
    return out.set(Math.cos(a) * 0.058, t, Math.sin(a) * 0.058);
  }
}

// layout: physics wheels; order front-left, front-right, rear-left, rear-right.
export function createAxles(layout, spec) {
  const group = new THREE.Group(), half = spec.track / 2, type = spec.suspension.type || ['solid', 'solid'], fwd = spec.drivetrain.layout === 'fwd';
  const kinds = [spec.drivetrain.front, spec.drivetrain.rear], solid = type.map((t) => t === 'solid');
  const beams = [], arms = [], reach = half - INNER - 0.1;
  for (const i of [0, 1]) {
    const z = layout[i * 2].z, driven = !fwd || i === 0;
    if (solid[i]) { beams[i] = beam(spec.track, i === 0, kinds[i]); beams[i].position.z = z; group.add(beams[i]); continue; }
    for (const s of [-1, 1]) { // arms hang on the body
      const a = new THREE.Group();
      a.add(arm(driven, 0.32)); a.position.set(s * INNER, 0, z); a.scale.set(reach, 1, 1); a.rotation.y = s < 0 ? Math.PI : 0;
      group.add(a); arms[i * 2 + (s > 0 ? 1 : 0)] = a;
    }
    const cross = new THREE.Group();
    cross.add(tube(0.045, INNER * 2 + 0.1, 0, -0.04, 0.1, true));
    if (driven && !fwd) diff(cross, 0.1, 0.85, kinds[i], i ? 1 : -1);
    cross.position.set(0, layout[i * 2].anchor.y - spec.suspension.rest + 0.09, z);
    group.add(mergeByMaterial(cross));
  }
  // A unit-high coil with its damper inside, stretched between the axle and the body.
  const shocks = SHOCK_LOOK[spec.build?.shocks] || SHOCK_LOOK.stock, wireMat = steel(shocks.spring), damperMat = steel(shocks.damper);
  const coilGeo = new THREE.TubeGeometry(new Coil(), 60, 0.009, 5);
  const coils = layout.map((L, i) => {
    const c = new THREE.Group(), wire = new THREE.Mesh(coilGeo, wireMat);
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1, 10), damperMat);
    rod.position.y = 0.5;
    c.add(wire, rod);
    c.position.set(Math.sign(L.x) * (half - (solid[i >> 1] ? 0.3 : 0.25)), 0, L.z + 0.02);
    group.add(c);
    return c;
  });
  const top = layout[0].anchor.y + 0.12, inner = layout[0].anchor.y - spec.suspension.rest + 0.09;
  return {
    group,
    // ys: wheel centre heights in car space.
    update(ys) {
      for (const i of [0, 1]) {
        const l = ys[i * 2], r = ys[i * 2 + 1];
        if (beams[i]) { beams[i].position.y = (l + r) / 2; beams[i].rotation.z = Math.atan2(r - l, spec.track); }
        for (const k of [0, 1]) {
          const n = i * 2 + k, y = ys[n], other = ys[i * 2 + 1 - k], c = coils[n];
          let at;
          if (beams[i]) at = y + (other - y) * (0.3 / spec.track);
          else {
            const tilt = Math.atan2(y - inner, reach);
            arms[n].position.y = inner; arms[n].rotation.z = tilt;
            at = inner + (y - inner) * 0.85;
          }
          c.position.y = at + 0.03;
          c.scale.y = Math.max(0.05, top - c.position.y);
        }
      }
    },
  };
}
