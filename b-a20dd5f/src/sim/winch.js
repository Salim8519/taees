// The winch: a rope from the front bumper to a tree, a rock, a wall or a stake in the ground ahead. The drum
// winds the rope in slowly; the pull is whatever the taut rope needs, up to what the winch can do.
import { v3, sub, scale, dot, len, norm, clamp } from './vec.js';
import { WINCH as W } from '../data/ground.js';

// Best hold: near, and ahead rather than to the side. Without one, a stake is driven in ahead.
export function pickAnchor(anchors, hook, fwd, heightAt) {
  let best = null, score = Infinity;
  for (const a of anchors || []) {
    const d = v3(a.x - hook.x, 0, a.z - hook.z), l = Math.hypot(d.x, d.z);
    if (l < W.near + 2 || l > W.reach) continue;
    const ahead = (d.x * fwd.x + d.z * fwd.z) / (l * Math.hypot(fwd.x, fwd.z));
    if (ahead < 0.72) continue;
    const s = l * (2.2 - ahead);
    if (s < score) { score = s; best = { x: a.x, y: a.y, z: a.z, stake: false }; }
  }
  if (best) return best;
  const l = Math.hypot(fwd.x, fwd.z), x = hook.x + (fwd.x / l) * W.stake, z = hook.z + (fwd.z / l) * W.stake;
  return { x, y: heightAt(x, z) + 0.15, z, stake: true };
}

// g: { anchors, heightAt }, hook: { pos, vel, fwd }. Returns the force at the hook, or null.
export function stepWinch(spec, state, wanted, hook, g, dt, events) {
  const w = (state.winch ??= { on: false, anchor: null, rest: 0, load: 0, held: false });
  if (!wanted) w.held = false;
  const fit = spec.winch?.pull > 0;
  if (wanted && !w.held && fit && !w.on) {
    w.held = true; w.on = true;
    w.anchor = pickAnchor(g.anchors, hook.pos, hook.fwd, g.heightAt);
    w.rest = len(sub(w.anchor, hook.pos)) + 0.1;
    events.push(w.anchor.stake ? 'winch-stake' : 'winch-on');
  }
  if (!w.on || !wanted) { w.on = false; w.load = 0; state.winching = false; state.winchLoad = 0; return null; }
  const line = sub(w.anchor, hook.pos), dist = len(line), dir = norm(line);
  if (dist < W.near || dist > W.reach + 12) { w.on = false; state.winching = false; state.winchLoad = 0; events.push('winch-off'); return null; }
  w.rest = Math.max(W.near - 0.5, Math.min(w.rest - W.speed * (spec.winch.speed ?? 1) * (1 - 0.7 * w.load) * dt, dist + 0.3));
  const pull = clamp((dist - w.rest) * W.stiffness - dot(hook.vel, dir) * W.damping * (dist > w.rest ? 1 : 0), 0, spec.winch.pull);
  if (pull >= spec.winch.pull) w.rest = Math.max(w.rest, dist - spec.winch.pull / W.stiffness); // the drum slips
  w.load = pull / spec.winch.pull;
  state.winching = true; state.winchLoad = w.load;
  return scale(dir, pull);
}
