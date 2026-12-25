// Owns the Rapier world: terrain heightfield, chassis body, wheel ray casts. Applies the sim's forces.
// The solid body itself and what knocks do to it: crumple.js.
import RAPIER from 'https://cdn.jsdelivr.net/npm/@dimforge/rapier3d-compat@0.21.0/dist/rapier.mjs';
import { stepVehicle } from '../sim/vehicle.js';
import { wheelLayout } from '../sim/layout.js';
import { createVehicleState, WEAR_KEYS, TIRE_KEYS, DRIVE_KEYS } from '../sim/state.js';
import { rotate, v3, add, cross, sub } from '../sim/vec.js';
import { sampleGrid } from '../world/dunes.js';
import { stepWinch } from '../sim/winch.js';
import { ROCK_HULLS } from '../data/rocks.js';
import { LEDGE_HULLS } from '../data/ledges.js';
import { castRock, addRocks, GROUP } from './rocks.js';
import { footprint } from './footprint.js';
import { createHull } from './hull.js';
import { spotNear, standOn } from './putDown.js';
import { createCrumple } from './crumple.js';
import { PHYSICS_HZ, RUTS } from '../config/constants.js';

let ready = null;
export function initPhysics() {
  if (!ready) ready = RAPIER.init();
  return ready;
}

const ROCK_STEP = 0.035; // m per step
export const headingQuat = (h) => ({ x: 0, y: Math.sin(h / 2), z: 0, w: Math.cos(h / 2) });

export function createPhysics({ grid, spec, sand, map }) {
  const world = new RAPIER.World({ x: 0, y: -9.81, z: 0 });
  world.timestep = 1 / PHYSICS_HZ;
  const n = grid.n;
  const rh = new Float32Array(n * n);
  for (let iz = 0; iz < n; iz++) for (let ix = 0; ix < n; ix++) rh[ix * n + iz] = grid.heights[iz * n + ix];
  const terrain = world.createCollider(
    RAPIER.ColliderDesc.heightfield(n - 1, n - 1, rh, { x: map.size, y: 1, z: map.size }).setCollisionGroups(GROUP.ground),
  );

  for (const o of grid.obstacles || []) {
    world.createCollider(RAPIER.ColliderDesc.cuboid(o.w/2, o.h/2, o.d/2)
      .setTranslation(o.x, o.y, o.z).setRotation(headingQuat(o.yaw || 0)).setFriction(0.38).setCollisionGroups(GROUP.land));
  }
  if (grid.rocks) addRocks(world, grid.rocks, ROCK_HULLS);
  if (grid.ledges) addRocks(world, grid.ledges, LEDGE_HULLS);

  const b = spec.body;
  const body = world.createRigidBody(
    RAPIER.RigidBodyDesc.dynamic().setCanSleep(false).setLinearDamping(0.02).setAngularDamping(0.25),
  );
  const bz = b.offsetZ || 0; // garage parts move the centre of mass; the body box stays put on the car

  const layout = wheelLayout(spec);
  const state = createVehicleState(spec);
  const crumple = createCrumple(world, body, spec, state, sand.surface); // the solid body and its dents
  const hull = createHull(spec, grid, sand.surface);
  const contacts = layout.map(() => ({ hit: false, dist: 0, normal: v3(0, 1, 0), point: v3(), pointVel: v3(), softness: 0 }));
  let lastOut = null;

  function placeAt(x, z, heading) {
    const at = spotNear(grid, x, z, heading, spec), h = spec.comHeight + 0.02;
    body.setTranslation({ x: at.x + at.n.x * h, y: at.y + at.n.y * h, z: at.z + at.n.z * h }, true);
    body.setRotation(standOn(at.n, heading), true);
    body.setLinvel({ x: 0, y: 0, z: 0 }, true);
    body.setAngvel({ x: 0, y: 0, z: 0 }, true);
    const fresh = createVehicleState(spec);
    fresh.cargo = state.cargo;
    for (const k of DRIVE_KEYS) fresh[k] = structuredClone(state[k]);
    if (fresh.box === 'auto' && fresh.gear > 1) fresh.gear = 1;
    // Heat, damage and tyre wear stay: a reset or a flip is not a repair.
    for (const k of WEAR_KEYS) fresh[k] = state[k];
    fresh.wheels.forEach((w, i) => { for (const k of TIRE_KEYS) w[k] = state.wheels[i][k]; w.hub = w.compression = spec.suspension.travel * 0.4; });
    Object.assign(state, fresh);
  }

  function castWheels() {
    const t = body.translation();
    const q = body.rotation();
    const vel = body.linvel();
    const w = body.angvel();
    const down = rotate(q, v3(0, -1, 0)), along = rotate(q, v3(0, 0, -1));
    for (let i = 0; i < 4; i++) {
      const L = layout[i];
      const c = contacts[i];
      const origin = add(t, rotate(q, L.anchor));
      const hit = footprint(grid, origin, down, along, L.rayLength);
      const rock = grid.rocks && castRock(world, origin, q, down, state.wheels[i].radius || spec.wheel.radius, spec.wheel.width, hit ? hit.dist : L.rayLength);
      c.hit = !!hit || !!rock;
      c.rock = !!rock;
      if (!c.hit) continue;
      // Rolling onto a stone lifts the wheel over a moment, or the shock absorber would fire the car into the air.
      c.dist = rock ? Math.max(rock.dist, (c.was ?? rock.dist) - ROCK_STEP) : hit.dist;
      c.was = c.dist;
      c.point = (rock || hit).point;
      c.normal = (rock || hit).normal;
      c.pointVel = add(vel, cross(w, sub(c.point, t)));
      c.softness = sampleGrid(grid, grid.soft, c.point.x, c.point.z);
      if (grid.mud) for (const k of ['mud', 'clay', 'track', 'bed', 'water']) c[k] = sampleGrid(grid, grid[k], c.point.x, c.point.z);
      if (grid.flow) c.flow = flowAt(c.point.x, c.point.z);
      c.rut = grid.ruts ? Math.max(0, grid.ruts.at(c.point.x, c.point.z)) : 0;
    }
    return { q, vel, angvel: w, t };
  }

  // Water speed at the nearest grid point, only where the ground is under water.
  function flowAt(x, z) {
    const i = 2 * (Math.round((z + grid.half) / grid.cell) * n + Math.round((x + grid.half) / grid.cell));
    return [grid.flow[i] || 0, grid.flow[i + 1] || 0];
  }

  // The bumper hook, for the winch.
  const hookAt = { x: 0, y: b.offsetY - 0.28, z: bz - b.halfZ - 0.1 };
  function hook() {
    const t = body.translation(), q = body.rotation(), arm = rotate(q, hookAt), v = body.linvel(), w = body.angvel();
    return { pos: add(t, arm), vel: add(v, cross(w, arm)), fwd: rotate(q, v3(0, 0, -1)) };
  }
  const land = { anchors: grid.anchors, heightAt: (x, z) => sampleGrid(grid, grid.heights, x, z) };

  // Load carried on a delivery: real weight, high up, so the car leans and climbs with it.
  // A roof basket holds it low and tight; a pickup carries it low in the bed (spec.cargo, from the stock centre of mass).
  const C = spec.cargo, c0 = spec.comShift || [0, 0, 0], held = spec.look?.basket;
  const loadAt = C ? [0, C.up - c0[1] - (held ? 0.12 : 0), C.back - c0[2]] : [0, b.offsetY + (held ? 0.2 : 0.5), bz + 0.55];
  let load = null;
  function setCargo(kg) {
    if (load) world.removeCollider(load, false);
    load = kg ? world.createCollider(RAPIER.ColliderDesc.ball(0.05).setTranslation(...loadAt).setMass(kg).setSensor(true), body) : null;
    state.cargo = kg || 0;
  }

  // The ground keeps the shape the tyres pressed into it.
  const rolled = [null, null, null, null]; // where each tyre last pressed
  function pressRuts() {
    if (!grid.ruts) return;
    for (let i = 0; i < 4; i++) {
      const w = state.wheels[i], p = contacts[i].point;
      if (!w.grounded || contacts[i].rock) { rolled[i] = null; continue; }
      const from = rolled[i] && Math.hypot(p.x - rolled[i].x, p.z - rolled[i].z) < 1.5 ? rolled[i] : p;
      if (from !== p && Math.hypot(p.x - from.x, p.z - from.z) < RUTS.cell / 2) continue; // hardly moved
      grid.ruts.press(p.x, p.z, spec.wheel.width / 2, w.sink * (grid.mud ? 1 : RUTS.show), from.x, from.z);
      rolled[i] = { x: p.x, z: p.z };
    }
  }

  function step(intent, dt = 1 / PHYSICS_HZ) {
    const pose = castWheels();
    const out = stepVehicle(spec, sand, state, intent, pose, contacts, dt);
    pressRuts();
    const at = hook(), pull = stepWinch(spec, state, !!intent.winch, at, land, dt, out.events);
    if (pull) out.forces.push({ force: pull, point: at.pos });
    const touch = hull(body, out.forces, world.timestep, crumple.folded);
    body.resetForces(true);
    body.resetTorques(true);
    for (const f of out.forces) {
      if (f.point) body.addForceAtPoint(f.force, f.point, true);
      else body.addForce(f.force, true);
    }
    const before = { v: body.linvel(), w: body.angvel() };
    world.step();
    crumple.after(before, out.forces, touch, world.timestep, out.events);
    lastOut = out;
    return out;
  }

  function pose() {
    const t = body.translation();
    const q = body.rotation();
    return { x: t.x, y: t.y, z: t.z, qx: q.x, qy: q.y, qz: q.z, qw: q.w };
  }

  return {
    world, body, terrain, crumple, state, layout, contacts, step, pose, placeAt, setCargo, hook,
    get lastOut() { return lastOut; },
    velocity: () => body.linvel(),
    upright: () => rotate(body.rotation(), v3(0, 1, 0)).y,
  };
}
