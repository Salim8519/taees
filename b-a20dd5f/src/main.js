// Boot and main loop: builds the world, physics, view and UI, then runs a fixed 60 Hz physics step
// with an accumulator (at most 3 steps a frame) and renders between the last two physics states.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.187.0/build/three.module.js';
import { stageFor } from './data/stages.js';
import { stagePicker } from './ui/stages.js';
import { createDrift } from './sim/drift.js';
import { PHYSICS_HZ, MAX_STEPS_PER_FRAME } from './config/constants.js';
import { buildStage } from './world/stages.js';
import { initPhysics } from './physics/world.js';
import { setPressure } from './sim/vehicle.js';
import { createScene } from './view/scene.js';
import { createTerrain } from './view/terrain.js';
import { sampleGrid } from './world/dunes.js';
import { createCameraRig, createShowroomCamera } from './view/camera.js';
import { createCameraTouch } from './input/cameraTouch.js';
import { createDust } from './view/dust.js';
import { createRope } from './view/rope.js';
import { cargoPile } from './view/cargo.js';
import { createEffects } from './app/effects.js';
import { createTracks } from './view/tracks.js';
import { createGoal } from './view/goals.js';
import { intent, mergePlayerIntent, setOwner, setSwitch } from './input/intent.js';
import { createControls } from './app/controls.js';
import { createHud } from './ui/hud.js';
import { createPanels } from './ui/panels.js';
import { createChallenge } from './ui/challenge.js';
import { createGarage } from './ui/garage.js';
import { createNotices } from './app/notices.js';
import { makeCar, disposeCar, garageCars } from './app/carRig.js';
import { createGarageView } from './app/garageView.js';
import { createDamage } from './app/damage.js';
import { waitForStart } from './ui/start.js';
import { setLang, getLang, t } from './ui/i18n.js';
import { createSound } from './audio/sound.js';
import { createTelemetry } from './core/telemetry.js';
import { createQuality } from './core/quality.js';
import { loadSave, writeSave } from './core/save.js';
import { bus } from './core/events.js';

const H = 1 / PHYSICS_HZ;
const save = loadSave();
setLang(save.lang);
const MAP = stageFor(new URLSearchParams(location.search).get('stage'));
const grid = buildStage(MAP);
const picker = stagePicker(MAP);
const drift = MAP.scoring && createDrift(MAP.scoring, save.driftBest || 0, best => {
  save.driftBest = best;
  writeSave(save);
});
await initPhysics();
const view = createScene(document.getElementById('view'), MAP.light);
const aniso = Math.min(4, view.renderer.capabilities.getMaxAnisotropy());
const terrain = MAP.id === 'dunes' ? createTerrain(grid, view.renderer, aniso)
  : drift ? (await import('./view/driftPark.js')).driftPark(grid, MAP, aniso)
  : await (await import('./view/wadi.js')).wadi(grid, MAP, aniso, view.renderer);
if (MAP.id === 'dunes') view.reflect(terrain.group, MAP.start, grid);
const yawOf = (p) => Math.atan2(2 * (p.qw * p.qy + p.qx * p.qz), 1 - 2 * (p.qy * p.qy + p.qx * p.qx));

// The car: built from the saved garage parts; mount() swaps in a rebuilt car at the same spot.
let spec, phys, state, car, prev, curr;
const sync = () => { prev = curr = phys.pose(); };
// Lets the springs take the weight of a car just put down.
const settle = (n) => { while (n--) phys.step({ throttle: 0, brake: 1, steer: 0 }, H); sync(); };
async function mount(next) {
  const pose = phys?.pose(), psi = state?.psi ?? save.psi;
  const made = await makeCar({ spec: next, grid, sand: MAP.ground, map: MAP, view });
  if (phys) disposeCar({ phys, car }, view.scene);
  ({ phys, car } = made);
  spec = next; state = phys.state;
  state.psi = Math.min(spec.tire.maxPsi, Math.max(spec.tire.minPsi, psi));
  if (pose) phys.placeAt(pose.x, pose.z, yawOf(pose)); else phys.placeAt(MAP.start.x, MAP.start.z, MAP.start.heading);
  view.scene.add(car.root);
  sync();
  hud?.setSpec(spec);
  controls?.setBuild(spec, state);
  car.setLights?.(intent.lights);
  if (challenge) loadUp();
}
let hud = null, sound = null, controls = null, challenge = null;
const mine = garageCars.api(save.car); // the car driven last, with the parts it had
save.car = mine.car.id;
save.builds[save.car] = mine.clean(save.builds[save.car]); // fills parts added by updates, drops removed ones
await mount(mine.spec(save.builds[save.car]));
settle(50);
const dust = createDust(MAP.id);
const tracks = createTracks(spec.wheel.width, drift, undefined, terrain.patch);
view.scene.add(terrain.group, dust.points, tracks.mesh);
dust.setFog(view.scene.fog);
const rig = createCameraRig(view.camera, grid, save.cam ||= {});
createCameraTouch(document.getElementById('view'), rig);
rig.setMode(save.camera || 0);
const showroom = createShowroomCamera(curr, spec.body.halfZ, (x, z) => sampleGrid(grid, grid.heights, x, z));
let activeCamera = showroom.camera;
challenge = createChallenge(MAP, grid, save, () => mine.key(spec.build));
const flags = challenge.goals.map((g, i) => createGoal(g.x, g.y, g.z, i === 0 ? '#2f9e8f' : '#c8553d'));
flags.forEach((f) => view.scene.add(f.group));
const rope = createRope();
view.scene.add(rope.group);
const fx = createEffects({ scene: view.scene, map: MAP, grid, dust, tracks, drift, get: () => ({ spec, state, phys }) });
// Deliveries: the load waits by its flag, then rides on the roof with its real weight.
challenge.goals.forEach((g, i) => { if (g.kind === 'pick') { const pile = cargoPile(g.cargo); pile.position.set(1.6, 0.05, 0); flags[i].group.add(pile); } });
function loadUp() {
  const c = challenge.cargo();
  phys.setCargo(c?.kg || 0);
  car.setCargo?.(c?.kind || null);
}
const showFlags = () => flags.forEach((f, i) => f.setActive(MAP.id === 'wadi' ? i === challenge.index : i >= challenge.index));
showFlags();

// UI and input.
let warned = false;
const persist = () => { if (!writeSave(save) && !warned) { warned = true; hud.show(t('noSave'), 6); } };
hud = createHud(document.getElementById('hud'), spec);
const notices = createNotices(hud);
const panels = createPanels(document.getElementById('panels'));
controls = createControls({ app: document.getElementById('app'), controlsRoot: document.getElementById('controls'), panels, hud, save, rig,
  persist, onRelabel: () => panels.relabel(), onDebug: () => panels.toggleDebug() });
controls.setBuild(spec, state);
sound = createSound();
const bay = createGarageView({ canvas: document.getElementById('view'), app: document.getElementById('app'), grid, mount,
  key: () => mine.key(spec.build), settle });
const garage = createGarage(document.getElementById('app'), save, challenge.goals, garageCars, async () => {
  await bay.fit(garage.spec());
  bay.show(false);
  tracks.setWidth(spec.wheel.width);
  controls.leaveGarage(spec);
  sandHint();
  last = performance.now();
}, persist, (next, group) => bay.pick(next, group));
const damage = createDamage({ view, hud, panels, map: MAP, grid, jolt: (k) => rig.jolt(k), get: () => ({ spec, state, phys, car }) });
const telemetry = createTelemetry();
const quality = createQuality((dpr) => resize(dpr));

function resize(dpr = quality?.dpr || 1) {
  const rotated = document.getElementById('app').classList.contains('rotated');
  const w = rotated ? window.innerHeight : window.innerWidth;
  const h = rotated ? window.innerWidth : window.innerHeight;
  view.resize(w, h, dpr);
  if (activeCamera === showroom.camera) showroom.resize(w / h);
  bay?.resize(w, h);
  dust.setScale(h * dpr);
  damage?.fx.setScale(h * dpr);
}
window.addEventListener('resize', () => resize());
window.addEventListener('game-resize', () => resize());

// UI events.
let showForces = false;
bus.on('ui:reset', () => { phys.placeAt(MAP.start.x, MAP.start.z, MAP.start.heading); tracks.reset(); grid.ruts?.clear(); challenge.restart(); showFlags(); loadUp(); setSwitch('winch', false); drift?.bank(); sync(); });
bus.on('ui:flip', () => { const p = phys.pose(); phys.placeAt(p.x, p.z, yawOf(p)); tracks.reset(); sync(); });
bus.on('ui:camera', () => { rig.setMode(rig.mode + 1); save.camera = rig.mode; persist(); });
bus.on('ui:areas', () => { drift?.bank(); picker.show(); });
bus.on('ui:garage', () => { if (Math.abs(state.speed) * 3.6 <= 2) { garage.show(); bay.setCar(spec); bay.show(true); } });
bus.on('ui:csv', () => telemetry.download());
bus.on('ui:forces', () => { showForces = !showForces; fx.showForces(showForces); });
let airingUntil = 0; // hiss of air while the pressure buttons are used
bus.on('ui:psi', (d) => {
  if (setPressure(spec, state, state.psi + d)) { save.psi = state.psi; airingUntil = performance.now() + 700; persist(); } else hud.show(t('airStop'), 2);
});
bus.on('goal', ({ goal, time, best, buildBest }) => {
  const last = !challenge.current();
  if (goal.kind === 'pick') hud.show(`${t('loaded')} · ${goal.kg} ${t('kg')}`, 4);
  else hud.show(`${t(goal.kind ? 'delivered' : 'reached')} ${time.toFixed(1)}s · ${t('best')} ${best.toFixed(1)}s · ${t('thisBuild')} ${buildBest.toFixed(1)}s${last ? `\n${t(goal.kind ? 'jobsDone' : 'done')}` : ''}`, 4);
  showFlags(); loadUp();
  persist();
});

// Interpolated pose between the last two physics states.
const qa = new THREE.Quaternion(), qb = new THREE.Quaternion();
function lerpPose(a, b, k) {
  qa.set(a.qx, a.qy, a.qz, a.qw); qb.set(b.qx, b.qy, b.qz, b.qw); qa.slerp(qb, k);
  return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, z: a.z + (b.z - a.z) * k, qx: qa.x, qy: qa.y, qz: qa.z, qw: qa.w };
}

// A front-drive car sinks at road pressure: say so before the player floors it.
const sandHint = () => { if (spec.drivetrain.layout === 'fwd' && !drift && state.psi > 20) hud.show(t('fwdSand'), 4); };
let running = false, paused = false, acc = 0, last = performance.now(), physMs = 0;
let flippedFor = 0, frameMs = 16;
const stats = { topSpeed: 0, stuck: 0, frames: 0, frameMsSum: 0 };

function onEvents(events) {
  for (const e of events) {
    sound.event(e, e === 'landed' ? state.landing : ['crash', 'thud'].includes(e) ? state.crash.kmh / 60 : state.boost * spec.turbo.gain, spec);
    if (e === 'stuck') stats.stuck++;
    notices.event(e, spec);
    controls.event(e);
    damage.event(e);
  }
}

function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  frameMs += (dt * 1000 - frameMs) * 0.05;
  let elapsed = 0;
  const blocked = garage.open || bay.open || picker.open || controls.blocking;
  controls.update(dt, state, running && !paused && !blocked);
  if (running && !paused && !blocked) {
    mergePlayerIntent();
    acc += dt;
    let steps = 0;
    const t0 = performance.now();
    while (acc >= H && steps < MAX_STEPS_PER_FRAME) {
      prev = curr;
      const out = phys.step(intent, H);
      curr = phys.pose();
      drift?.step(state, H);
      onEvents(out.events);
      telemetry.sample(state, Math.asin(Math.max(-1, Math.min(1, out.fwd.y))) * 57.3, H);
      acc -= H;
      elapsed += H;
      steps++;
    }
    if (steps === MAX_STEPS_PER_FRAME) acc = 0;
    physMs += (performance.now() - t0 - physMs) * 0.1;
    if (curr.y < -30) bus.emit('ui:reset');
  }
  const pose = lerpPose(prev, curr, Math.min(1, acc / H));
  car.update(pose, state);
  car.weather(dt, state, MAP.ground.surface);
  if (window.__taees?.cam) window.__taees.cam(view.camera, pose); else rig.update(pose, dt, { speed: state.speed, vel: phys.velocity(), seats: car.seats });
  view.follow(pose);
  terrain.follow(pose, elapsed);
  if (running && !blocked && !paused) fx.update(dt, pose);
  rope.update(state.winch?.on ? phys.hook().pos : pose, state.winch);
  flags.forEach((f) => f.update(dt));
  const kmh = Math.hypot(state.speed, state.sideSpeed || 0) * 3.6;
  const goalInfo = running ? challenge.update(curr, yawOf(curr), elapsed, state.speed) : null;
  hud.update(state, { kmh, goal: goalInfo, drift: drift?.info, compound: damage.compound() }, dt);
  damage.frame(dt, pose, kmh, running && !blocked && !paused);
  panels.setPsi(state.psi, kmh <= spec.air.maxKmh);
  car.setLights?.(intent.lights);
  sound.update(state, spec, { paused: blocked, airing: performance.now() < airingUntil, volume: save.volume, stream: fx.stream });

  flippedFor = phys.upright() < 0.35 ? flippedFor + dt : 0;
  panels.showFlip(flippedFor > 1.2);
  panels.showGarage(running && kmh <= 2 && flippedFor <= 1.2);
  if (flippedFor > 1.2 && flippedFor - dt <= 1.2) hud.show(t('flipped'), 3);

  // A pixel ratio change clears the canvas. Resize before drawing this frame.
  if (running) quality.frame(dt * 1000);
  if (bay.open) bay.update(pose, dt);
  view.renderer.render(view.scene, bay.open ? bay.camera : activeCamera);
  if (running) {
    stats.topSpeed = Math.max(stats.topSpeed, kmh);
    stats.frames++; stats.frameMsSum += dt * 1000;
  }
  if (!document.querySelector('.debug.hidden')) {
    const info = view.renderer.info.render;
    panels.setDebug(`fps ${(1000 / frameMs).toFixed(0)}  frame ${frameMs.toFixed(1)} ms  phys ${physMs.toFixed(2)} ms\n` +
      `draws ${info.calls}  tris ${info.triangles}  dpr ${quality.dpr}\n` +
      `intake ${state.intakeTemp.toFixed(1)}°C  crank ${state.crankNm.toFixed(0)} Nm\n` +
      `rpm ${state.rpm | 0} slip ${state.wheels.map((w) => w.slip.toFixed(2)).join(' ')}\n` +
      `sink ${state.wheels.map((w) => w.sink.toFixed(3)).join(' ')}  dig ${state.wheels.map((w) => w.zDig.toFixed(3)).join(' ')}`);
  }
}

document.addEventListener('visibilitychange', () => {
  paused = document.hidden;
  if (paused && drift?.info.points) drift.bank();
  if (paused) sound.suspend(); else { sound.resume(); last = performance.now(); }
});

resize();
requestAnimationFrame(frame);
waitForStart({
  onStart: () => { sound.start(); },
  onEnter: () => { if (MAP.id !== 'dunes') hud.show(MAP.hint[getLang()], 3); sandHint(); activeCamera = view.camera; running = true; last = performance.now(); },
});

// Test-bot hook, only with ?bot=1 in the address (development).
if (new URLSearchParams(location.search).has('bot')) {
  window.__taees = { intent, setOwner, view, rig, controls, save, camera: view.camera, challenge, drift, stats, MAP, dust, garage, frameMs: () => frameMs, physMs: () => physMs,
    get phys() { return phys; }, get state() { return state; }, get spec() { return spec; },
    info: () => ({ ...view.renderer.info.render }), dpr: () => quality.dpr };
}
