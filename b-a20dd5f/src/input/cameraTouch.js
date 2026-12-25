// Free camera input. Listens only on the 3D canvas (#view): the driving controls are other elements on
// top of it, so pressing a pedal, the wheel or a button can never move the camera. One finger (or a mouse
// drag) orbits the car, two fingers pinch to zoom, the mouse wheel zooms. Works with the game turned 90
// degrees on an upright phone (toLocal). Every pointer is tracked by id, so steering with the other thumb
// at the same time is safe.
import { toLocal } from './touch.js';

export function createCameraTouch(canvas, rig) {
  const pts = new Map(); // pointerId -> last game-local point
  let pinch = 0;
  const viewH = () => canvas.clientHeight || window.innerHeight;
  const spread = () => {
    const [a, b] = [...pts.values()];
    return Math.hypot(a.x - b.x, a.y - b.y);
  };

  canvas.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    pts.set(e.pointerId, toLocal(e.clientX, e.clientY));
    try { canvas.setPointerCapture(e.pointerId); } catch { /* pointer already gone */ }
    if (pts.size === 1) rig.orbitBegin();
    if (pts.size === 2) pinch = spread();
    e.preventDefault();
  });
  canvas.addEventListener('pointermove', (e) => {
    const old = pts.get(e.pointerId);
    if (!old) return;
    const p = toLocal(e.clientX, e.clientY);
    pts.set(e.pointerId, p);
    if (pts.size === 1) rig.orbitDrag(p.x - old.x, p.y - old.y, viewH());
    else if (pts.size === 2) {
      const d = spread();
      if (pinch > 10 && d > 10) rig.orbitZoom(d / pinch);
      pinch = d;
    }
  });
  const end = (e) => {
    if (!pts.delete(e.pointerId)) return;
    if (pts.size === 1) pinch = 0; // the other finger keeps orbiting from where it is
    if (pts.size === 0) rig.orbitEnd();
  };
  canvas.addEventListener('pointerup', end);
  canvas.addEventListener('pointercancel', end);
  canvas.addEventListener('lostpointercapture', end);
  canvas.addEventListener('wheel', (e) => {
    e.preventDefault();
    rig.orbitZoom(Math.exp(-e.deltaY * 0.0015));
  }, { passive: false });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  return { get active() { return pts.size > 0; } };
}
