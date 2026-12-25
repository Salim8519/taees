// Which control layout is in use, built from the save: one layout per gearbox kind (automatic, manual),
// each a preset or the player's custom map, plus the handbrake's quick spot and the global opacity.
// Also the overlap test the layout editor and the layout check share.
import { presetLayout } from '../data/controls.js';

// Quick spots for the handbrake (shares of the safe area); 'custom' keeps the layout's own spot.
export const HAND_SPOTS = { BR: { x: 0.765, y: 0.892 }, BL: { x: 0.33, y: 0.57 }, TR: { x: 0.8, y: 0.42 }, TL: { x: 0.33, y: 0.3 } };

export const kindOf = (save) => (save.box === 'auto' ? 'auto' : 'manual');

export function currentLayout(save) {
  const slot = save.layouts[kindOf(save)];
  const layout = presetLayout(slot.preset, slot.custom);
  const spot = HAND_SPOTS[save.handPos];
  if (spot && slot.preset !== 'custom') layout.hand = { ...layout.hand, ...spot };
  for (const v of Object.values(layout)) if (v.o === undefined) v.o = save.opacity;
  return layout;
}

// Pairs of visible control boxes that overlap or sit closer than minGap px. boxes: [{ id, x0, y0, x1, y1 }].
export function overlaps(boxes, minGap = 0) {
  const out = [];
  for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) {
    const a = boxes[i], b = boxes[j];
    const gap = Math.max(b.x0 - a.x1, a.x0 - b.x1, b.y0 - a.y1, a.y0 - b.y1);
    if (gap < minGap) out.push([a.id, b.id, gap]);
  }
  return out;
}
