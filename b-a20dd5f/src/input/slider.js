// The steering slider's arithmetic: where the thumb is, from its landing place, to a turn of -1..1.
// The same slider the owner knows, minus two faults (L035): a thumb landing near the screen's edge could not
// reach full turn on that side, and a thumb that slid too far had to come all the way back before the car
// turned the other way. So each side's travel fits the room there is, and the middle follows an overshooting thumb.
export const SLIDE = { travel: 85, least: 20, edge: 10, rest: 4 }; // px: each side, shortest, kept from the screen's edge, ignored middle

const room = (px) => Math.max(SLIDE.least, Math.min(SLIDE.travel, px - SLIDE.edge));

// slide = { origin } is changed when the thumb overshoots. width: the screen's, px. Returns { steer, x: where the knob is }.
export function slideTo(slide, x, width) {
  const left = room(slide.origin), right = room(width - slide.origin);
  if (x > slide.origin + right) slide.origin = Math.min(x - right, width - SLIDE.edge - SLIDE.least);
  else if (x < slide.origin - left) slide.origin = Math.max(x + left, SLIDE.edge + SLIDE.least);
  const d = x - slide.origin, reach = d < 0 ? left : right, off = Math.min(Math.abs(d), reach);
  return { steer: Math.sign(d) * Math.max(0, (off - SLIDE.rest) / (reach - SLIDE.rest)) || 0, x: slide.origin + Math.sign(d) * off };
}
