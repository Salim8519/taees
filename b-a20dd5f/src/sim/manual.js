// Manual gearbox: the engine spins its own flywheel and meets the driveline through the clutch.
// Locked clutch: engine and wheels turn together (engine inertia reflected through the gearing, engine
// braking, bogging, stalling when the wheels stop). Slipping clutch: it passes at most its capacity, heats
// and wears, and the engine speed is free (launches, clutch kicks, over-revving on a bad downshift).
// The lever (intent.gearSel: -1 R, 0 N, 1..6) goes in only when the clutch is down, the auto clutch has
// opened it, or the speeds already match; reverse refuses while rolling forward. A stalled engine starts
// with the starter (clutch down or neutral) or by rolling in gear with the clutch out (bump start).
// Assists (intent.autoClutch, revMatch, antiStall) do what a driver's feet would do; they can be off.
import { MANUAL as M, CLUTCH } from '../data/driveline.js';
import { clamp, lerp } from './vec.js';
import { RPM_TO_RAD, frictionTorque } from './engine.js';
import { gearRatio } from './gearbox.js';
import { averageOmega } from './drivetrain.js';
import { engagement, clutchCapacity, clutchSpec } from './clutch.js';

// Starter motor, shared with the automatic. Returns true while cranking.
export function starter(state, intent, canStart, dt, events) {
  // A drowned automatic is started again by itself once the water is below its air intake.
  const auto = state.box === 'auto' && !state.engineOn && !state.flooded && state.frontWater !== undefined;
  if ((intent.start || auto) && !state.engineOn && !state.engineDead && state.cranking <= 0) {
    if (auto || (canStart && !state.flooded)) { state.cranking = M.crankSeconds; events.push('cranking'); } else if (!state.startRefused) events.push('start-clutch');
    state.startRefused = !canStart;
  }
  if (!intent.start) state.startRefused = false;
  if (state.cranking > 0) {
    state.cranking -= dt;
    if (state.cranking <= 0) { state.engineOn = true; events.push('engine-start'); }
  }
  return state.cranking > 0;
}

// Lever to gear, with the rules a real box enforces.
function selectGear(spec, state, intent, c, we, pedalFoot) {
  const top = spec.gearbox.ratios.length;
  const want = clamp(Math.round(intent.gearSel ?? state.gearTarget ?? state.gear), -1, top);
  if (want !== state.gearTarget) {
    state.gearTarget = want; state.gearSaid = false;
    if (intent.autoClutch && want !== 0) state.shiftTimer = M.shiftSeconds;
    if (intent.revMatch && want > 0 && want < state.gear) state.revMatchT = 0.45;
  }
  if (state.gear === want) return;
  if (state.gear !== 0) { state.gear = 0; state.clutchLocked = false; } // out of gear is always possible
  if (want === 0) return;
  const kmh = c.speedFwd * 3.6;
  if ((want === -1 && kmh > M.reverseKmh) || (want > 0 && kmh < -M.reverseKmh)) {
    if (!state.gearSaid) { state.gearSaid = true; c.events.push('reverse-block'); }
    return;
  }
  const wdNew = averageOmega(state.wheels, c.driven) * gearRatio(spec.gearbox, want) * c.xfer;
  const synced = Math.abs(we - wdNew) < M.syncRad && state.throttle < 0.3;
  const footDown = engagement(spec, pedalFoot) < 0.3;
  const free = intent.autoClutch ? state.shiftTimer <= 0 : footDown || synced;
  if (!free) {
    if (!intent.autoClutch && !state.gearSaid) { state.gearSaid = true; c.events.push('grind'); }
    return;
  }
  state.gear = want;
  c.events.push('gear-in');
}

// Clutch pedal position the auto clutch would use (0 engaged .. 1 free), mixed with the driver's foot.
// Like a good driver: it slips the clutch to hold the engine near a launch speed that rises with the
// gas, and lets it right out once the wheels have caught up; it opens before the engine can stall.
function autoPedal(spec, state, intent, we, wd, thr, c) {
  const e = spec.engine, foot = clamp(intent.clutch || 0, 0, 1);
  if (!intent.autoClutch) return foot;
  if (state.shiftTimer > 0 || state.gear === 0 || !state.engineOn) { state.autoK = 0; return Math.max(foot, state.gear === 0 ? 0 : 1); }
  const rpm = we / RPM_TO_RAD, wdRpm = Math.abs(wd) / RPM_TO_RAD;
  const target = e.idle + M.autoBite + M.autoFull * thr;
  let k;
  if (wdRpm > Math.max(e.idle + 150, target - 250) && (state.clutchLocked || wdRpm >= rpm - 60)) k = state.autoK = 1;
  else {
    state.autoK = clamp((state.autoK ?? 0) + ((rpm - target) / 600) * M.autoGain * c.dt, 0, 1);
    if (rpm < e.idle + 60) state.autoK = Math.min(state.autoK, 0.1);
    k = state.autoK;
  }
  const [free, full] = CLUTCH.bite;
  return Math.max(foot, free - (free - full) * k ** (1 / clutchSpec(spec).curve));
}

// One step of the manual driveline. c = { driven, xfer, speedFwd, dt, events }; torqueAt(rpm, thr) gives
// the running engine's crank torque. Returns what the wheels and the heat models need.
export function manualStage(spec, state, intent, c, torqueAt) {
  const e = spec.engine, dt = c.dt, Ie = e.inertia;
  let we = state.rpm * RPM_TO_RAD;
  const foot = clamp(intent.clutch || 0, 0, 1);
  state.shiftTimer = Math.max(0, state.shiftTimer - dt);
  selectGear(spec, state, intent, c, we, foot);
  const ratio = gearRatio(spec.gearbox, state.gear) * c.xfer;
  const wd = averageOmega(state.wheels, c.driven) * ratio;
  const connected = !state.transBroken && ratio !== 0;

  const free = !connected || engagement(spec, intent.autoClutch ? 1 : foot) < 0.3;
  const cranking = starter(state, intent, free || intent.autoClutch, dt, c.events);
  if (cranking) we = Math.max(we, lerp(0, e.idle * 0.6, 1 - state.cranking / M.crankSeconds) * RPM_TO_RAD);
  const running = state.engineOn && !state.engineDead;
  const rpm0 = we / RPM_TO_RAD;
  let thr = running ? state.throttle : 0;
  if (running) thr = Math.max(thr, clamp(M.idleBase + (e.idle - rpm0) * M.idleGain, 0, intent.antiStall ? M.antiStallMax : M.idleMax));
  state.revMatchT = Math.max(0, (state.revMatchT || 0) - dt);
  if (running && state.revMatchT > 0 && connected && !state.clutchLocked) thr = Math.max(thr, clamp((wd - we) * M.revMatchGain, 0, 1));

  let pedal = autoPedal(spec, state, intent, we, wd, thr, c);
  if (intent.antiStall && running && rpm0 < e.idle * 0.7 && connected) pedal = Math.max(pedal, CLUTCH.bite[0] - 0.08);
  state.clutchPedal = pedal;
  const cap = connected ? clutchCapacity(spec, state, pedal) : 0;
  const Te = running ? torqueAt(rpm0, thr) : rpm0 > 1 ? -frictionTorque(e, rpm0) : 0;
  const eff = spec.gearbox.efficiency + (M.efficiency - 0.85);

  let drive = 0, coupledInertia = 0, slipW = 0;
  if (cap <= 0) { state.clutchLocked = false; we += (Te / Ie) * dt; }
  else {
    const slip = we - wd;
    if (state.clutchLocked) {
      const through = Te - (Ie * (wd - (state.wdPrev ?? wd))) / dt;
      if (Math.abs(through) > cap) state.clutchLocked = false;
    } else if (cap > Math.abs(Te) * 1.05 && (Math.abs(slip) < CLUTCH.lockBand
      || (state.slipPrev !== undefined && Math.sign(slip) !== Math.sign(state.slipPrev) && Math.abs(slip) < 40))) state.clutchLocked = true;
    if (state.clutchLocked) {
      we = wd;
      drive = Te * ratio * eff;
      coupledInertia = Ie * ratio * ratio;
    } else {
      // Never more torque than brings both sides to one speed this step: a wheel that is spinning or in
      // the air is light next to the clutch (worst in low range) and an explicit step would fling it past
      // the engine. A gripping wheel carries its share of the car's mass.
      let Iw = 0;
      for (const i of c.driven) {
        const w = state.wheels[i], r = w.radius || spec.wheel.radius;
        Iw += spec.wheel.inertia + (w.grounded && Math.abs(w.slip) < 0.25 ? (spec.mass / 4) * r * r : 0);
      }
      const sync = Math.abs(slip) / (dt * (1 / Ie + (ratio * ratio * eff) / Iw));
      const tc = Math.min(cap, sync) * Math.tanh(slip / CLUTCH.smooth);
      we += ((Te - tc) / Ie) * dt;
      if (Math.sign(we - wd) !== Math.sign(slip)) we = wd; // met the driveline speed this step
      drive = tc * ratio * eff;
      slipW = tc * slip;
    }
  }
  state.slipPrev = we - wd; state.wdPrev = wd;
  we = Math.max(0, we);
  const rpm = we / RPM_TO_RAD;

  if (running && rpm < M.stallRpm && !cranking) { state.engineOn = false; state.clutchLocked = state.clutchLocked && connected; c.events.push('stall'); }
  if (!state.engineOn && !state.engineDead && connected && state.clutchLocked && rpm >= M.bumpRpm) { state.engineOn = true; c.events.push('bump-start'); }
  // Valves float when the wheels force the engine past the redline (a missed downshift).
  const over = rpm - (e.redline + M.overRev);
  if (over > 0 && connected && !state.engineDead) {
    state.engineDamage = Math.min(1, state.engineDamage + M.overRevDamage * (over / 1000) * dt);
    if (!state.overRevSaid) { state.overRevSaid = true; c.events.push('over-rev'); }
    if (rpm > e.redline + M.blowOver || state.engineDamage >= 1) { state.engineDead = true; state.engineOn = false; c.events.push('engine-blown'); }
  } else if (over < -800) state.overRevSaid = false;

  state.rpm = rpm;
  return { ratio, wheelRpm: Math.abs(wd) / RPM_TO_RAD, drive, coupledInertia, crank: Te, slipW, thr, connected };
}
