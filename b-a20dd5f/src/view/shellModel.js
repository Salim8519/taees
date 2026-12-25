// Loads a car modelled in code (tools/cars writes assets/models/*.json): quantised points with their own colours and
// surface flags. Puts it so its wheel centres meet the physics wheels, and gives it real wheels (wheels.js).
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.187.0/build/three.module.js';
import { shellMaterial } from './shellPaint.js';
import { buildWheel, wheelMaterial } from './wheels.js';
import { PAINTS } from '../data/parts.js';
import { carOf } from '../data/cars/index.js';
import { cabinOf } from './tuneParts.js';

const files = new Map(); // a garage rebuild reuses the loaded shape
const bytes = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

async function shape(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`car ${res.status}`);
  return shellGeometry(await res.json());
}

export function shellGeometry(d) {
  const g = new THREE.BufferGeometry(), p = new Int16Array(bytes(d.p).buffer), n = new Int16Array(bytes(d.n).buffer), idx = bytes(d.i).buffer;
  g.setAttribute('position', new THREE.BufferAttribute(Float32Array.from(p, (v) => v / 8000), 3));
  g.setAttribute('normal', new THREE.BufferAttribute(n, 3, true));
  g.setAttribute('color', new THREE.BufferAttribute(Float32Array.from(bytes(d.c), (v) => (v / 255) ** 2.2), 3));
  g.setAttribute('mr', new THREE.BufferAttribute(bytes(d.mr), 2, true));
  g.setAttribute('kind', new THREE.BufferAttribute(bytes(d.k), 4, true));
  g.setIndex(new THREE.BufferAttribute(d.points < 65536 ? new Uint16Array(idx) : new Uint32Array(idx), 1));
  return { geo: g, wheelbase: d.wheelbase };
}

// Takes the front bumper off the shell: the triangles of the chrome part, whose edges the model cuts there.
function dropFront(geo, B) {
  const p = geo.attributes.position, idx = geo.index.array, keep = [];
  for (let i = 0; i < idx.length; i += 3) {
    const t = [idx[i], idx[i + 1], idx[i + 2]];
    if (!t.every((v) => p.getZ(v) < B.behind && p.getY(v) < B.under)) keep.push(...t);
  }
  geo.setIndex(keep);
}

// Garage paint as a linear colour. The paint list is written against the first car's green (value 0.25).
export function paintColour(id) {
  const P = PAINTS[id] || PAINTS.white, h = P.hue * 6, v = Math.min(0.92, P.val * 0.25), f = (k) => { const w = (k + h) % 6; return v - v * P.sat * Math.max(0, Math.min(w, 4 - w, 1)); };
  return [f(5), f(3), f(1)].map((c) => c ** 2.2);
}

// C: this car's entry in src/data/carModel.js.
export async function loadShell(C, spec, layout, env) {
  if (!files.has(C.shell)) files.set(C.shell, shape(C.shell).catch((e) => { files.delete(C.shell); throw e; }));
  const { geo, wheelbase } = await files.get(C.shell);
  const own = geo.clone(), stock = carOf(spec.car).comHeight + (spec.comShift?.[1] || 0);
  // Body space is centred like the first car's, about half a metre over the axles, so parts and shaders share one frame.
  own.translate(0, -C.origin, 0);
  if (C.bumper && spec.look?.bumper) dropFront(own, C.bumper);
  const body = new THREE.Mesh(own, shellMaterial(env, paintColour(spec.look?.paint || C.paint), cabinOf(C.bedBottles ? { ...spec.build, nitro: 'none' } : spec.build), C.room, C.sills));
  // The shell keeps its place around the centre of mass; lifts and bigger tyres push the wheels away from it.
  body.position.set(0, C.origin - stock, layout[0].z + wheelbase / 2);
  body.castShadow = true;
  const rubber = wheelMaterial(env);
  return { body, wheels: layout.map((L) => ({ mesh: buildWheel(spec, L, rubber, C.spokes), x: Math.sign(L.x) * C.wheelX })), wheelMaterial: rubber };
}
