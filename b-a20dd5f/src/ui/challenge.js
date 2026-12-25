// Challenge: drive to each goal flag in order (practice dune, then the big dune); in the wadi the goals are
// deliveries: stop to load, then stop at the other end to unload (cargo() is what is on the car). Timer per goal,
// best times kept in the save, overall and per garage build (keyOf gives the current build's key)
// so a tuning change can be compared before and after on the same dune.
import { crestNear, sampleGrid } from '../world/dunes.js';
import { bus } from '../core/events.js';
import { getLang, t } from './i18n.js';

export function createChallenge(map, grid, save, keyOf = () => 'default') {
  const goals = map.goals.map((g) => {
    if (map.id === 'wadi') return { ...g, y: sampleGrid(grid, grid.heights, g.x, g.z) };
    const c = g.id === 'trainer' ? { x: g.x, z: g.z, h: grid ? crestNear(grid, g.x, g.z, 4).h : 0 } : crestNear(grid, g.x, g.z, 30);
    return { ...g, x: c.x, z: c.z, y: c.h };
  });
  let index = 0, time = 0;
  const STILL = 0.9; // m/s: standing still, for loading
  return {
    goals,
    get index() { return index; },
    restart() { time = 0; index = 0; },
    // The load on the car now, or null.
    cargo() { const g = goals[index]; return g?.kind === 'drop' ? { kind: g.cargo, kg: g.kg } : null; },
    current() { return goals[index] || null; },
    update(pose, yaw, dt, speed = 0) {
      const g = goals[index];
      if (!g) return null;
      time += dt;
      const dx = g.x - pose.x, dz = g.z - pose.z;
      const dist = Math.hypot(dx, dz);
      const there = dist < 6.5 && pose.y > g.y - 1.5;
      if (there && (!g.kind || Math.abs(speed) < STILL)) {
        const best = save.best[g.id];
        if (!best || time < best) save.best[g.id] = +time.toFixed(2);
        save.buildBest ??= {};
        const mine = (save.buildBest[keyOf()] ??= {});
        if (!mine[g.id] || time < mine[g.id]) mine[g.id] = +time.toFixed(2);
        index++;
        bus.emit('goal', { goal: g, time, best: save.best[g.id], buildBest: mine[g.id] });
        time = 0;
        return this.update(pose, yaw, 0, speed);
      }
      const want = Math.atan2(-dx, -dz);
      return { label: there ? t('stopHere') : g.label[getLang()], distance: dist, bearing: -(want - yaw), timer: `${time.toFixed(1)}s` };
    },
  };
}
