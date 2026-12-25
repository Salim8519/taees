// Engine, gearbox (automatic with torque converter, or manual with a clutch: manual.js), transfer case
// gearing, nitrous, and engine, gearbox and clutch heat for one step. The drive torque goes only to the
// driven wheels (2H: the rear pair), split equally (open differentials; locked ones are closed after the
// wheel step). A blown or stalled engine gives no torque; a broken gearbox passes nothing.
import { clamp, lerp } from './vec.js';
import { stepInduction } from './induction.js';
import { RPM_TO_RAD, crankTorque, powerKw } from './engine.js';
import { gearRatio } from './gearbox.js';
import { stepEngineHeat, heatPowerFactor, ambientOf, airflow } from './heat.js';
import { stepTransmission, transPass } from './transmission.js';
import { manualStage, starter } from './manual.js';
import { stepClutchHeat } from './clutch.js';
import { drivenWheels, transferRatio } from './transfer.js';
import { averageOmega } from './drivetrain.js';
import { ENGINE_HEAT } from '../data/wear.js';
import { AUTO } from '../data/driveline.js';

// Automatic: the converter slips below the launch rpm so the engine never stalls, and slips a little
// until it locks up in the higher gears; the engine speed follows the wheels through it.
function autoStage(spec, state, intent, c, torqueAt) {
  const e = spec.engine;
  const ratio = gearRatio(spec.gearbox, state.gear) * c.xfer;
  const wheelRpm = Math.abs(averageOmega(state.wheels, c.driven) * ratio) / RPM_TO_RAD;
  const cranking = starter(state, intent, state.gear === 0 || state.brake > 0.3 || Math.abs(c.speedFwd) < 0.5, c.dt, c.events);
  const running = state.engineOn && !state.engineDead;
  const thr = running ? state.throttle : 0;
  const pass = transPass(spec, state);
  const stallRpm = e.idle + thr * (e.launch - e.idle);
  const slipping = thr > 0.02 && wheelRpm < stallRpm;
  const coupled = !state.transBroken && ratio !== 0;
  const engaged = running && (slipping || wheelRpm >= e.idle || !coupled);
  const conv = coupled && !slipping && !state.lockup ? AUTO.slip + AUTO.slipThrottle * thr : 0;
  let rpm;
  if (!running) rpm = cranking ? e.idle * 0.5 : 0;
  else if (!coupled || pass === 0) rpm = e.idle + thr * (e.redline + 100 - e.idle); // free revving
  else rpm = Math.max(wheelRpm * (1 + conv) * (1 + (1 - pass) * 0.6), slipping ? stallRpm : e.idle);
  const follow = !running ? 1.5 : !coupled || pass === 0 ? 6 : 18;
  state.rpm = lerp(state.rpm, Math.min(rpm, e.redline + 150), clamp(c.dt * follow, 0, 1));
  if (cranking) state.rpm = Math.max(state.rpm, e.idle * 0.4);
  let crank = engaged ? torqueAt(state.rpm, thr) : 0;
  if (state.shiftTimer > 0) crank *= 0.2;
  if (state.gear === 0) crank = 0;
  const drive = coupled ? crank * ratio * spec.gearbox.efficiency * pass : 0;
  const coupledInertia = coupled && engaged && !slipping && pass > 0 ? e.inertia * ratio * ratio : 0;
  const through = coupled ? Math.max(0, powerKw(crank, state.rpm)) : 0;
  const slipKw = !coupled ? 0 : slipping ? Math.max(0, powerKw(crank, state.rpm - wheelRpm)) : through * conv / (1 + conv);
  return { ratio, wheelRpm, drive, coupledInertia, crank, slipKw, through, thr };
}

export function stepPowertrain(spec, state, intent, sand, speedFwd, dt, events) {
  const e = spec.engine;
  const driven = drivenWheels(state);
  const c = { driven, xfer: transferRatio(spec, state), speedFwd, dt, events };
  const live = state.engineOn && !state.engineDead;
  stepInduction(spec, state, intent.boostLow, dt);
  if (state.lastThrottle > 0.5 && state.throttle < 0.2 && state.boost > 0.3 && live) events.push('blowoff');
  state.lastThrottle = live ? state.throttle : 0;

  // A held button cannot re-fire on each drop of refill after emptying the bottle.
  if (!intent.nitro) state.nitroEmpty = false;
  const wantNitro = !!intent.nitro && live && !state.nitroEmpty && state.throttle > 0.1 && state.nitro > 0
    && state.gear > 0 && state.shiftTimer <= 0 && state.rpm < e.redline;
  if (wantNitro && !state.nitroOn) events.push('nitro');
  state.nitroOn = wantNitro;
  if (wantNitro) {
    state.nitro = Math.max(0, state.nitro - dt);
    if (!state.nitro) state.nitroEmpty = true;
  } else if (!intent.nitro) state.nitro = Math.min(spec.nitrous.bottleSeconds, state.nitro + spec.nitrous.refillPerSecond * dt);

  // Intake heat, coolant heat and engine damage each reduce the torque.
  const torqueAt = (rpm, thr) => {
    const t = crankTorque(spec, rpm, thr, state.boost, wantNitro, state.intakeTemp);
    return t > 0 ? t * heatPowerFactor(state) : t;
  };
  const manual = state.box !== 'auto';
  const r = manual ? manualStage(spec, state, intent, c, torqueAt) : autoStage(spec, state, intent, c, torqueAt);
  state.crankNm = r.crank;

  const speed = Math.abs(speedFwd), ambient = ambientOf(sand);
  const nitroKw = wantNitro ? powerKw(spec.nitrous.torque, state.rpm) : 0;
  stepEngineHeat(spec, state, { crank: state.engineOn ? r.crank : 0, rpm: state.rpm, nitroKw, boost: state.boost, speed, ambient }, dt, events);
  if (state.engineDead) state.engineOn = false;
  const air = airflow(speed, !state.engineOn ? 0 : spec.fan ?? ENGINE_HEAT.fanAirflow);
  const through = manual ? (r.connected ? Math.max(0, powerKw(Math.abs(r.drive / (r.ratio || 1)), state.rpm)) : 0) : r.through;
  stepTransmission(spec, state, { slipKw: manual ? 0 : r.slipKw, throughKw: through, coolant: state.engineTemp, speed, ambient, air }, dt, events);
  stepClutchHeat(spec, state, manual ? r.slipW : 0, { speed, ambient }, dt, events);

  // Torque and reflected engine inertia per wheel: only the driven wheels get them.
  const drive = [0, 0, 0, 0], inertia = [0, 0, 0, 0];
  for (const i of driven) { drive[i] = r.drive / driven.length; inertia[i] = r.coupledInertia / driven.length; }
  return { ratio: r.ratio, wheelRpm: r.wheelRpm, drive, inertia, thr: r.thr };
}
