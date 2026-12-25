// Transfer case (2H / 4H / 4L) and differential lockers (rear, front, centre) as the installed hardware
// allows, with real engagement rules: a range or locker change waits (ENGAGING) until the car is slow
// enough, the box is in neutral or the clutch is down for low range, and the shafts turn together so the
// dogs can mesh. 2H drives only the rear axle (front wheels roll free). 4L multiplies torque through the
// transfer gearing. The lockers tie wheel speeds together; on hard ground that winds up the driveline.
import { TRANSFER as T } from '../data/driveline.js';

// What the fitted transfer case offers. spec.transfer: { low (ratio or 0), twoH, centre: 'fixed'|'diff' }.
export function rangesOf(spec) {
  if (spec.drivetrain?.layout === 'fwd') return ['FWD']; // front-wheel drive: nothing to pick
  const out = [];
  if (spec.transfer?.twoH) out.push('2H');
  out.push('4H');
  if (spec.transfer?.low) out.push('4L');
  return out;
}

// The range a car stands in when nothing else was picked.
export const homeRange = (spec) => { const r = rangesOf(spec); return r.includes('4H') ? '4H' : r[0]; };

export const LOCKERS = ['rear', 'front', 'centre'];
export function lockerFitted(spec, which) {
  if (which === 'centre') return spec.transfer?.centre === 'diff';
  return spec.drivetrain[which] === 'locked';
}

export function freshDriveline() {
  return { range: '4H', rangeTarget: null, rangeTimer: 0, rangeWait: null, lowRange: false,
    lockers: { rear: 'off', front: 'off', centre: 'off' }, lockerTimer: { rear: 0, front: 0, centre: 0 },
    bind: 0, frontLocked: false };
}

const INTENT_KEY = { rear: 'lockRear', front: 'lockFront', centre: 'lockCentre' };

// The range the driver asks for (intent.range, or the older 4L switch intent.low).
function wantedRange(spec, state, intent) {
  let r = intent.range;
  if (r === undefined && intent.low !== undefined) r = intent.low ? '4L' : state.range === '2H' && !intent.low ? '2H' : '4H';
  if (r === undefined) r = state.range;
  return rangesOf(spec).includes(r) ? r : state.range;
}

const axleSpeed = (w, a, b) => (w[a].omega + w[b].omega) / 2;

// One step. ctx = { kmh (abs), free (box in neutral or clutch down), dt }. Pushes events for the HUD.
export function stepTransfer(spec, state, intent, ctx, events) {
  const want = wantedRange(spec, state, intent);
  const w = state.wheels;
  if (!rangesOf(spec).includes(state.range)) state.range = homeRange(spec);
  if (want === state.range) { state.rangeTarget = null; state.rangeTimer = 0; state.rangeWait = null; }
  else {
    if (state.rangeTarget !== want) { state.rangeTarget = want; state.rangeTimer = 0; state.rangeWait = null; }
    const low = want === '4L' || state.range === '4L';
    let wait = null;
    if (low && ctx.kmh > T.lowKmh) wait = 'stop';
    else if (low && !ctx.free) wait = 'neutral';
    else if (!low && ctx.kmh > T.twoHKmh) wait = 'slow';
    else if (!low && Math.abs(axleSpeed(w, 0, 1) - axleSpeed(w, 2, 3)) > T.matchRad) wait = 'straight';
    if (wait && state.rangeTimer === 0) {
      if (wait !== state.rangeWait) events.push(`range-wait-${wait}`);
      state.rangeWait = wait;
    } else {
      state.rangeWait = null;
      state.rangeTimer += ctx.dt;
      if (state.rangeTimer >= T.engageSeconds[low ? 'low' : 'high']) {
        state.range = want; state.rangeTarget = null; state.rangeTimer = 0;
        events.push(`range-${want}`);
        if (low) events.push(want === '4L' ? 'low-on' : 'low-off');
      }
    }
  }
  state.lowRange = state.range === '4L';

  for (const k of LOCKERS) {
    const v = intent[INTENT_KEY[k]];
    const fitted = lockerFitted(spec, k);
    const needs4 = k !== 'rear' && state.range === '2H';
    const on = fitted && !needs4 && v !== false && (v !== undefined || k !== 'centre');
    if (!on) { state.lockers[k] = 'off'; state.lockerTimer[k] = 0; continue; }
    if (state.lockers[k] === 'on') continue;
    // A switch nobody wrote (headless tests) means the fitted locker is simply in.
    if (v === undefined) { state.lockers[k] = 'on'; continue; }
    const diff = k === 'rear' ? w[2].omega - w[3].omega : k === 'front' ? w[0].omega - w[1].omega
      : axleSpeed(w, 0, 1) - axleSpeed(w, 2, 3);
    const ok = ctx.kmh <= T.lockerKmh && Math.abs(diff) <= T.lockerMatch;
    if (state.lockers[k] === 'off') { state.lockers[k] = 'engaging'; if (!ok) events.push('locker-wait'); }
    if (ok) state.lockerTimer[k] += ctx.dt;
    if (state.lockerTimer[k] >= T.lockerSeconds) { state.lockers[k] = 'on'; events.push(`locker-${k}`); }
  }
  state.frontLocked = state.lockers.front === 'on';
}

// Gear multiplication of the transfer case now; 0 while a low-range change has it in neutral.
export function transferRatio(spec, state) {
  const lowShift = state.rangeTimer > 0 && (state.rangeTarget === '4L' || state.range === '4L');
  if (lowShift) return 0;
  return state.range === '4L' && spec.transfer?.low ? spec.transfer.low : 1;
}

// Wheels the engine drives: the rear pair in 2H, the front pair on a front-drive car, all four otherwise.
export const drivenWheels = (state) => (state.range === '2H' ? [2, 3] : state.range === 'FWD' ? [0, 1] : [0, 1, 2, 3]);

// Which couplings are closed right now (read by applyDifferentials).
export function activeCouplings(spec, state) {
  const two = state.range === '2H' || state.range === 'FWD';
  const fixed = spec.transfer?.centre !== 'diff' && spec.drivetrain.centre === 'locked';
  return {
    centre: two ? 'free' : fixed || state.lockers.centre === 'on' ? 'locked' : 'open',
    front: state.lockers.front === 'on' ? 'locked' : spec.drivetrain.front === 'lsd' ? 'lsd' : 'open',
    rear: state.lockers.rear === 'on' ? 'locked' : spec.drivetrain.rear === 'lsd' ? 'lsd' : 'open',
  };
}

// Driveline wind-up: a closed coupling makes both sides turn alike, but in a turn they cover different
// distances (the front axle runs a wider circle than the rear, the outer wheel more than the inner). The
// tyres must scrub that difference off; on grippy ground they cannot, so the shafts wind up. The share of
// mismatch, scaled by how grippy the ground is, fills a stress meter that relaxes when the coupling opens
// or the tyres can slip. couple: from activeCouplings; grip: 1 tarmac .. low for loose sand.
export function stepBind(state, couple, grip, r, dt, events) {
  const w = state.wheels;
  const v = w.map((x) => (x.grounded ? x.omega * (x.radius || r) - x.slipSpeed : NaN)); // ground speed under each tyre
  const share = (a, b) => (Number.isNaN(a) || Number.isNaN(b) ? 0 : Math.abs(a - b) / Math.max(1.5, (Math.abs(a) + Math.abs(b)) / 2));
  let m = 0;
  if (couple.centre === 'locked') m += share((v[0] + v[1]) / 2, (v[2] + v[3]) / 2);
  if (couple.front === 'locked') m += share(v[0], v[1]) * 0.5;
  if (couple.rear === 'locked') m += share(v[2], v[3]) * 0.5;
  const before = state.bind;
  state.bind = Math.max(0, Math.min(grip < 1 ? T.bindLoose : 1, state.bind + ((m / T.bindShare) * grip - T.bindRelax) * dt));
  if (before < 0.7 && state.bind >= 0.7) events.push('bind');
}
