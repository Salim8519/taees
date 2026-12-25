// Local save: settings and best times in localStorage, always inside try/catch, with a layout version.
// Old saves keep working: every field missing from them takes its default (new settings, layouts).
import { SAVE_KEY, SAVE_LAYOUT } from '../config/constants.js';

const DEFAULTS = {
  layout: SAVE_LAYOUT, lang: 'ar', steerMode: 'slider', camera: 0, psi: 35, best: {}, buildBest: {},
  car: '', builds: {}, // the car in use, and the parts fitted to each car by its id
  // Driving and gearbox: box 'auto' | 'manual' (عادي, clutch done for you) | 'clutch' (عادي مع كلتش).
  box: 'auto', shifter: 'gate', assists: { autoClutch: false, revMatch: true, antiStall: true },
  dash: {}, // each car's switches as the driver left them: range, lockers, turbo map, lights (src/app/dash.js)
  handbrake: 'hold', handPos: 'BR',
  // Control layouts, one per gearbox kind: a preset name, or 'custom' with the player's own map.
  layouts: { auto: { preset: 'classic', custom: null }, manual: { preset: 'manual', custom: null } },
  cam: {}, volume: 1, uiScale: 1, opacity: 0.4, highContrast: false,
};
const ONLY_CAR = 'rimal-classic'; // saves from before there were more cars belong to this one
const OBJECTS = ['best', 'builds', 'buildBest', 'assists', 'cam', 'dash'];

export function loadSave() {
  try {
    const raw = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null');
    if (!raw || typeof raw !== 'object') return migrate({});
    return migrate(raw);
  } catch {
    return migrate({});
  }
}

export function migrate(s) {
  const out = { ...structuredClone(DEFAULTS), ...s };
  for (const k of OBJECTS) out[k] = { ...DEFAULTS[k], ...(s[k] || {}) };
  if (s.build) { out.builds = { [ONLY_CAR]: s.build, ...out.builds }; delete out.build; }
  if (Object.values(out.dash).some((v) => typeof v !== 'object')) out.dash = { [ONLY_CAR]: out.dash };
  out.layouts = {
    auto: { ...DEFAULTS.layouts.auto, ...(s.layouts?.auto || {}) },
    manual: { ...DEFAULTS.layouts.manual, ...(s.layouts?.manual || {}) },
  };
  if (!['auto', 'manual', 'clutch'].includes(out.box)) out.box = 'auto';
  out.layout = SAVE_LAYOUT;
  return out;
}

// Returns false when the browser refuses to store (private mode, full): main.js tells the player once.
export function writeSave(save) {
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); return true; } catch { return false; }
}
