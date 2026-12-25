// Live garage preview: fits every picked part on the real car at once and points the garage camera at it.
// Rebuilds run one at a time and only the newest pick is built, so quick taps never pile up.
import { createGarageCamera } from '../view/garageCamera.js';
import { buildKey } from '../sim/build.js';

const SETTLE_STEPS = 50; // physics steps that let the rebuilt car sit down on its springs

// g: { canvas, app, grid, mount(spec), settle(steps), key() of the car that is mounted }
export function createGarageView(g) {
  let open = false, wanted = null, busy = null;
  const cam = createGarageCamera(g.canvas, g.grid, () => open);
  const keyOf = (spec) => buildKey(spec.build);
  async function work() {
    while (wanted) {
      const spec = wanted;
      wanted = null;
      if (keyOf(spec) === g.key()) continue;
      // One part that fails to build must not block every pick after it.
      try { await g.mount(spec); g.settle(SETTLE_STEPS); } catch (e) { console.error('garage preview', e); }
      // Leave a frame between rebuilds so the picture keeps moving.
      await new Promise((r) => setTimeout(r, 30));
    }
    busy = null;
  }
  return {
    camera: cam.camera,
    get open() { return open; },
    show(on) { open = on; g.app.classList.toggle('in-garage', on); if (on) cam.focus('start'); },
    pick(spec, group) { this.setCar(spec); cam.focus(group); return this.fit(spec); },
    setCar(spec) { cam.setCar(spec.body.halfZ); },
    fit(spec) { wanted = spec; busy ||= work(); return busy; },
    resize: cam.resize,
    update: cam.update,
  };
}
