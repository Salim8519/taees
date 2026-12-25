// Stage catalogue. Metres, seconds and radians unless stated otherwise.
import { MAP } from './map.js';
import { SAND } from './sand.js';
import { WADI } from './wadi.js';
export { WADI };

// ambientC: air temperature (C) for engine, gearbox and tyre heat; open desert noon is hottest.
export const DUNES = { ...MAP, id: 'dunes', ground: { ...SAND, ambientC: 40 },
  name: { ar: 'رمال بدية', en: 'Bidiyah' }, hint: { ar: 'تسلّق الطعوس ووصل للعَلَمين', en: 'Climb the dunes to both flags' } };

export const DRIFT = {
  id: 'drift', name: { ar: 'ساحة الدرفت', en: 'Drift park' },
  hint: { ar: 'لفّ واسحب الهاند لحظة، ثم وازن الدعسة', en: 'Turn, tap the handbrake and balance the throttle' },
  size: 224, cells: 56, start: { x: 0, z: 55, heading: 0 }, goals: [],
  ground: { ...SAND, surface: 'asphalt', ambientC: 30, grip: 0.96, rearGrip: 0.86, lockedGrip: 0.42,
    rollingCoeff: 0.014, digRate: 0 },
  scoring: { minSpeed: 6, minAngle: 11, maxAngle: 72, chainGap: 1.15, comboSeconds: 1.6, maxCombo: 5 },
  fence: 78, pads: [-27, 27], radius: 21,
  light: { horizon: '#e68c99', sun: [-0.56, 0.115, -0.81], fog: 295, strength: 2.4,
    zenith: [0.018, 0.032, 0.13], sky: [0.12, 0.11, 0.33], fill: '#ced7ff', bounce: '#9879a4' },
};

export const STAGES = [DUNES, DRIFT, WADI];
export const stageFor = id => STAGES.find(s => s.id === id) || DUNES;
