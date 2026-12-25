// Vehicle state: create, save to and restore from a plain object (needed for resets and multiplayer).
import { GRAVITY } from '../config/constants.js';
import { CHARGE } from '../data/tuning.js';
import { ENGINE_HEAT, TRANS_HEAT } from '../data/wear.js';
import { freshTire } from './tires.js';
import { freshDriveline } from './transfer.js';
import { CLUTCH } from '../data/driveline.js';
import { isBent } from './crash.js';

export function createVehicleState(spec) {
  return {
    time: 0, staticWeight: spec.mass * GRAVITY,
    gear: 1, shiftTimer: 0, rpm: spec.engine.idle, boost: 0,
    // Gearbox: 'auto' or a manual ('manual' / 'clutch'); engine running, starter, clutch lock-up.
    box: 'auto', engineOn: true, cranking: 0, clutchLocked: false, clutchPedal: 0, gearTarget: 1, lockup: false, sinceShift: 9,
    ...freshDriveline(),
    nitro: spec.nitrous.bottleSeconds, nitroOn: false,
    steer: 0, psi: spec.tire.maxPsi,
    throttle: 0, brake: 0, lastThrottle: 0,
    stuckTime: 0, stuck: false, heldBy: null, heldSaid: false, airTime: 0,
    speed: 0, slope: 0, intakeTemp: CHARGE.ambientC, crankNm: 0, landing: 0, nitroEmpty: false,
    ...freshWear(),
    wheels: [0, 1, 2, 3].map(() => ({
      ...freshTire(spec, CHARGE.ambientC),
      omega: 0, spin: 0, zDig: 0, sink: 0, compression: 0, compPrev: 0,
      load: 0, slip: 0, grounded: false, fx: 0, fy: 0, softness: 0, lateralSpeed: 0, slipSpeed: 0,
    })),
  };
}

// Engine and gearbox heat and damage, and the body's dents (tyres are in each wheel). A repair or a garage rebuild resets these.
export function freshWear() {
  return { engineTemp: ENGINE_HEAT.startC, engineDamage: 0, engineDead: false, steam: 0, heatStage: 0,
    transTemp: TRANS_HEAT.startC, transDamage: 0, transBroken: false, transGap: 0, transStage: 0,
    clutchTemp: CLUTCH.startC, clutchWear: 0, dents: [] }; // dents: src/sim/crash.js
}

// Fields that survive a reset or a flip (the car is still broken until it is repaired).
export const WEAR_KEYS = Object.keys(freshWear());
// Driver-set driveline state that survives a reset (range, lockers, gearbox, a stalled engine).
export const DRIVE_KEYS = ['psi', 'range', 'lowRange', 'lockers', 'engineOn', 'box', 'gear', 'gearTarget'];
export const TIRE_KEYS = ['temp', 'psiNow', 'wear', 'damage', 'burst', 'flat', 'rim', 'flatDist', 'radius', 'grip', 'rollMul'];

// Workshop repair: a fresh engine, gearbox and tyres; still-hot parts are allowed to cool from 95 C.
export function repairState(spec, state, ambient = CHARGE.ambientC) {
  const t = Math.min(state.engineTemp, 95), g = Math.min(state.transTemp, 90);
  Object.assign(state, freshWear(), { engineTemp: t, transTemp: g, engineOn: true, cranking: 0 });
  for (const w of state.wheels) Object.assign(w, freshTire(spec, ambient));
}

export const needsRepair = (state) => state.engineDead || state.transBroken || state.engineDamage > 0.02 || state.transDamage > 0.02
  || state.clutchWear > 0.3 || isBent(state)
  || state.wheels.some((w) => w.burst || w.damage > 0.2 || w.wear > 0.5);

export function saveState(state) {
  return JSON.parse(JSON.stringify(state));
}

export function restoreState(target, saved) {
  const copy = JSON.parse(JSON.stringify(saved));
  Object.assign(target, copy);
  return target;
}
