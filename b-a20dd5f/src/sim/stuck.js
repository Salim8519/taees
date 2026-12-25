// Is the car stuck? Only when the engine really drives the wheels and it still does not move. Gas in N, against a brake,
// with the clutch down or with a dead engine is the driver's (or the workshop's) business, not the sand's (L041).
import { engagement } from './clutch.js';
import { STUCK } from '../data/driveline.js';

function heldBy(spec, state, intent) {
  if (state.gear === 0) return 'neutral';
  if (!state.engineOn || state.engineDead || state.transBroken || state.rangeTimer > 0) return 'off';
  if ((Number(intent.handbrake) || 0) > 0.5) return 'handbrake';
  if (state.brake > 0.2) return 'brake';
  if (state.box !== 'auto' && engagement(spec, intent.autoClutch ? state.clutchPedal : intent.clutch || 0) < 0.3) return 'clutch';
  return null;
}

// sand: stuckSpeed (m/s), stuckSeconds. Pushes 'stuck', 'gas-neutral' or 'gas-handbrake', once each time it happens.
export function stepStuck(spec, sand, state, intent, grounded, dt, events) {
  const still = Math.abs(state.speed) < sand.stuckSpeed && grounded > 0;
  const held = heldBy(spec, state, intent);
  if (Math.abs(state.speed) > 1.5) state.stuck = false;
  if (!still || state.throttle <= 0.5 || held !== state.heldBy) state.stuckTime = 0;
  if (held !== state.heldBy) { state.heldBy = held; state.heldSaid = false; }
  if (!still || state.throttle <= 0.5) return;
  state.stuckTime += dt;
  if (!held) {
    if (state.stuckTime > sand.stuckSeconds && !state.stuck) { state.stuck = true; events.push('stuck'); }
  } else if (STUCK[held] && state.stuckTime > STUCK[held] && !state.heldSaid) { state.heldSaid = true; events.push(`gas-${held}`); }
}
