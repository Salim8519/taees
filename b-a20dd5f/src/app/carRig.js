// Car rig: makes the physics body and the visible car for a built spec (garage parts applied),
// and tears them down again when the garage changes the car. Also binds the build maths to each
// car for the garage screen (the UI layer imports only data).
import { CARS, carOf } from '../data/cars/index.js';
import { SHELLS, CAR_MODEL } from '../data/carModel.js';
import { PART_GROUPS, PAINTS } from '../data/parts.js';
import { buildSpec, buildStats, buildKey, groupsFor, defaultChoices, optionOf, cleanChoices } from '../sim/build.js';
import { createPhysics } from '../physics/world.js';
import { createCar } from '../view/car.js';
import { loadCarModel } from '../view/carModel.js';
import { applyPaint } from '../view/paint.js';
import { buildTuneParts, cabinOf } from '../view/tuneParts.js';
import { buildExtras, setLightBar } from '../view/extras.js';
import { carryLoad } from '../view/cargo.js';
import { loadShell } from '../view/shellModel.js';
import { buildShellParts } from '../view/shellParts.js';
import { createDents } from '../view/dents.js';
import { createBreakOff } from '../view/breakOff.js';
import { wheelLean } from '../view/dentField.js';

// The garage maths bound to one car.
const apis = {};
export function apiFor(id) {
  const car = carOf(id), groups = groupsFor(car, PART_GROUPS);
  return apis[car.id] ||= {
    car, groups,
    spec: (picks) => buildSpec(car, PART_GROUPS, picks),
    has: (gid) => gid in groups,
    stats: buildStats,
    key: buildKey,
    defaults: () => defaultChoices(groups),
    clean: (picks) => cleanChoices(groups, picks),
    optionOf: (gid, picks) => optionOf(groups, gid, picks),
  };
}
export const garageCars = { list: Object.values(CARS), api: apiFor };

export async function makeCar({ spec, grid, sand, map, view }) {
  const phys = createPhysics({ grid, spec, sand, map });
  // The first car is a generated model, the others are modelled in code (SHELLS). The shape-built car stays as the
  // fallback if one cannot load.
  const S = SHELLS[spec.car];
  let model = null;
  try { model = S ? await loadShell(S, spec, phys.layout, view.env) : await loadCarModel(spec, phys.layout, view.env); } catch (e) { console.warn('car model fallback', e); }
  const car = createCar(spec, phys.layout, model);
  if (model) {
    if (!S) applyPaint(model.body.material, PAINTS[spec.look.paint] || null, model.partsMap, cabinOf(spec.build));
    const tuned = S ? buildShellParts(spec, S, view.env) : buildTuneParts(spec, view.env);
    tuned.group.position.copy(model.body.position);
    const extras = buildExtras(model.body, spec.look, view.env, S?.frame);
    car.root.add(extras, tuned.group);
    car.tuned = tuned;
    // Crash damage bends the body and everything bolted to it; mirrors and the like can come off.
    const skins = [model.body];
    for (const g of [extras, tuned.group]) g.traverse((o) => { if (o.isMesh && !o.material.transparent) skins.push(o); });
    const dents = createDents(car.root, skins, model.body), pieces = createBreakOff(car.root, model.body, (S || CAR_MODEL).breaks, spec.look);
    car.bend = (list, vel) => {
      if (!dents(list) && list.length) return;
      pieces.check(list, vel);
      phys.layout.forEach((L, i) => { car.lean[i] = wheelLean(list, L.x, L.anchor.y - spec.suspension.rest, L.z); });
    };
    car.pieces = pieces;
    car.setCargo = carryLoad(car, model.body, S?.load, tuned.hideForLoad);
  }
  car.setLights = setLightBar;
  car.seats = S?.seats;
  return { phys, car };
}

// Frees the old car's GPU geometry and its Rapier world (textures are shared and kept).
export function disposeCar({ phys, car }, scene) {
  scene.remove(car.root);
  car.pieces?.clear();
  const mats = new Set();
  car.root.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material) mats.add(o.material); });
  mats.forEach((m) => m.dispose());
  phys.world.free();
}
