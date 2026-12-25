// Driving controls the player can place: base size (px at a 390 px tall game, scaled with the screen)
// and the preset layouts. A layout maps a control id to { x, y } = its centre as a share of the safe
// game area (0..1 left to right, top to bottom), s = size factor and o = idle opacity. Presets list only
// what differs from classic. Normalised positions keep a layout usable on any phone and orientation.
export const CONTROLS = {
  steer: { w: 0, h: 0, zone: true },      // floating steering slider: a region, not a button
  left: { w: 80, h: 80 }, right: { w: 80, h: 80 },
  brake: { w: 120, h: 120 }, gas: { w: 84, h: 190 }, clutch: { w: 104, h: 120 },
  hand: { w: 146, h: 54 }, lever: { w: 80, h: 104 }, gate: { w: 150, h: 118 }, seq: { w: 64, h: 124 },
  nitro: { w: 42, h: 42 }, drive: { w: 96, h: 46 }, switches: { w: 146, h: 40 },
  start: { w: 84, h: 52 },
};

const CLASSIC = {
  steer: { x: 0.18, y: 0.79, w: 0.3, h: 0.4 }, // only where the thumb rests: the rest of the screen turns the camera
  left: { x: 0.066, y: 0.856 }, right: { x: 0.188, y: 0.856 },
  brake: { x: 0.332, y: 0.81 }, clutch: { x: 0.497, y: 0.81 },
  gas: { x: 0.931, y: 0.72 }, hand: { x: 0.765, y: 0.892 },
  lever: { x: 0.066, y: 0.574 }, gate: { x: 0.11, y: 0.56 }, seq: { x: 0.066, y: 0.56 },
  nitro: { x: 0.936, y: 0.372 }, switches: { x: 0.774, y: 0.728 }, drive: { x: 0.774, y: 0.575 },
  start: { x: 0.6, y: 0.6 },
};

const mirror = (l) => Object.fromEntries(Object.entries(l).map(([k, v]) => [k, { ...v, x: 1 - v.x }]));

export const PRESETS = {
  classic: {},
  // Drifting: the handbrake sits right under the gas thumb, nitrous out of the way.
  drift: { hand: { x: 0.74, y: 0.56, s: 1.1 }, switches: { x: 0.65, y: 0.9 }, drive: { x: 0.65, y: 0.72 }, nitro: { x: 0.94, y: 0.27 } },
  // Dune climbing: bigger pedals, the drivetrain panel near the right thumb.
  dunes: { hand: { x: 0.75, y: 0.892 }, gas: { x: 0.925, y: 0.7, s: 1.08 }, brake: { x: 0.35, y: 0.8, s: 1.05 }, drive: { x: 0.76, y: 0.62, s: 1.1 }, switches: { x: 0.76, y: 0.45 }, clutch: { x: 0.525, y: 0.81 }, nitro: { x: 0.94, y: 0.3 } },
  // Manual: clutch at the left of the brake, the gear lever by the right thumb, like a real car.
  manual: { brake: { x: 0.405, y: 0.81 }, clutch: { x: 0.235, y: 0.81 }, lever: { x: 0.69, y: 0.6 }, left: { x: 0.06, y: 0.64 }, right: { x: 0.06, y: 0.885 },
    gate: { x: 0.765, y: 0.635 }, seq: { x: 0.765, y: 0.62 }, hand: { x: 0.69, y: 0.892 }, switches: { x: 0.2, y: 0.47 },
    drive: { x: 0.4, y: 0.57 }, steer: { x: 0.17, y: 0.79, w: 0.3, h: 0.4 } },
  lefty: { ...mirror(CLASSIC), nitro: { x: 0.36, y: 0.57 }, right: { x: 0.81, y: 0.856 } },
};
export const PRESET_ORDER = ['classic', 'drift', 'dunes', 'manual', 'lefty', 'custom'];
// The preset each gearbox starts with (layouts are saved separately for automatic and manual).
export const BOX_PRESET = { auto: 'classic', manual: 'manual' };

// Full layout for a preset name (custom = the player's saved map over classic).
export function presetLayout(name, custom) {
  const base = structuredClone(CLASSIC);
  const over = name === 'custom' ? custom || {} : PRESETS[name] || {};
  for (const [id, v] of Object.entries(over)) base[id] = { ...base[id], ...v };
  return base;
}

export const LAYOUT_LIMITS = { minScale: 0.6, maxScale: 1.6, minOpacity: 0.2, maxOpacity: 1, snapPx: 8, edgePx: 4 };
