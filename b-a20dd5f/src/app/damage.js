// Damage glue for main.js: turns heat and failure events from the sim into hints, sounds and effects,
// bends the drawn car after a crash, shows the repair button when the stopped car needs it, and repairs on request.
import { createDamageFx } from '../view/damageFx.js';
import { repairState, needsRepair } from '../sim/state.js';
import { compoundOf } from '../sim/tires.js';
import { ambientOf } from '../sim/heat.js';
import { t } from '../ui/i18n.js';
import { bus } from '../core/events.js';
import { sampleGrid } from '../world/dunes.js';
import { rotate } from '../sim/vec.js';

const LEAK = { from: 0.22, seconds: 8 }; // how far the nose must fold to split the radiator, how long it steams

// g: { view, hud, panels, map, grid, get(): { spec, state, phys, car } }
export function createDamage(g) {
  const fx = createDamageFx();
  g.view.scene.add(fx.group);
  fx.setFog(g.view.scene.fog);
  let hotFor = 0, lastPose = null, leak = {};
  const groundAt = (x, z) => sampleGrid(g.grid, g.grid.heights, x, z);

  bus.on('ui:repair', () => {
    const { spec, state } = g.get();
    if (Math.abs(state.speed) * 3.6 > 2) return;
    repairState(spec, state, ambientOf(g.map.ground));
    leak = {};
    g.hud.show(t('repaired'), 3);
  });

  return {
    fx,
    compound: () => compoundOf(g.get().spec),
    event(e) {
      const { phys, state } = g.get();
      if (e === 'engine-blown' && lastPose) fx.engineBlown(lastPose);
      if (e === 'crash' || e === 'thud' || e === 'scrape') {
        const c = state.crash, p = phys.pose(), at = rotate({ x: p.qx, y: p.qy, z: p.qz, w: p.qw }, c.at);
        at.x += p.x; at.y += p.y; at.z += p.z;
        if (e === 'crash') g.jolt?.(c.kmh / 50);
        if (e !== 'scrape') fx.crash(at, phys.velocity(), Math.min(1, c.kmh / 60), c.hard, c.rock);
        else if (c.rock) fx.scrape(at, phys.velocity());
        return;
      }
      const [kind, idx] = e.split(':');
      if (kind === 'burst' || kind === 'rim') {
        g.hud.show(kind === 'burst' ? `${t('burst')} ${t('wheel' + idx)}!` : t('rim'), 4);
        const c = phys.contacts[+idx];
        if (kind === 'burst' && c?.hit) fx.tireBurst(c.point, c.pointVel);
      }
    },
    frame(dt, pose, kmh, running) {
      const { spec, state, phys, car } = g.get();
      const nose = state.dents.at(-1);
      if (car.bend && nose?.id !== leak.id && nose?.n.z > 0.7 && nose.d > LEAK.from) leak = { id: nose.id, left: LEAK.seconds };
      if (running && leak.left > 0) { leak.left -= dt; fx.leak(dt, pose, phys.velocity()); }
      car.bend?.(state.dents, phys.velocity());
      car.pieces?.update(dt, groundAt);
      lastPose = pose;
      if (running) fx.update(dt, state, pose, phys.contacts, g.map.ground.surface, phys.velocity());
      g.panels.showRepair(running && kmh <= 2 && needsRepair(state));
      const c = compoundOf(spec);
      const hot = state.wheels.some((w) => !w.burst && w.temp > c.window[1] + 15);
      hotFor = hot ? hotFor + dt : 0;
      if (hotFor > 2 && hotFor - dt <= 2) g.hud.show(t('tyresHot'), 2.5, { rest: 40 });
    },
  };
}
