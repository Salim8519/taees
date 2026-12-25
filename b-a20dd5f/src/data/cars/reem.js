// "Reem": a front-wheel-drive family saloon in the class of the common V6 mid-size cars: about 1.6 t, 4.9 m long,
// 3.5 litre V6 (301 hp at 6600 rpm, 362 N m at 4700) and an 8-speed automatic. Numbers are typical for that
// class; the name and the shape are invented. Low, soft and driven by the front: hard on dunes, as in real life.
// Axes, units and part rules: src/data/vehicle.js and src/data/parts.js.
import { REEM_PARTS } from './reemParts.js';

export const REEM = {
  id: 'reem', short: 'reem',
  name: { ar: 'ريم', en: 'Reem' },
  about: { ar: 'سيدان · V6 3.5 · دفع أمامي', en: 'Saloon · 3.5 V6 · front-wheel drive' },
  mass: 1620,
  inertia: { x: 2750, y: 2980, z: 620 },
  wheelbase: 2.825, track: 1.6, comHeight: 0.56, frontWeight: 0.61,
  body: { halfX: 0.9, halfY: 0.4, halfZ: 2.42, offsetY: 0.16, offsetZ: 0.39 },
  wheel: { radius: 0.335, width: 0.235, inertia: 1.05, rim: 0.243 },
  suspension: { rest: 0.2, travel: 0.19, spring: 34000, damper: 2950, bumpStop: 300000, antiRoll: 15000, frontRate: 1.22, type: ['strut', 'arm'] },
  engine: {
    torque: [[700, 225], [1500, 285], [2500, 325], [3500, 346], [4700, 362], [5600, 345], [6600, 325], [6900, 285]],
    idle: 700, redline: 6800, launch: 2300, inertia: 0.17, frictionBase: 12, frictionPerRpm: 0.01, tone: 1.12,
  },
  gearbox: {
    ratios: [5.52, 3.18, 2.05, 1.49, 1.235, 1.0, 0.8, 0.673], reverse: 4.22, final: 3.0, efficiency: 0.88,
    upshiftAt: 0.93, downshiftAt: 0.42, downshiftCoast: 0.24, shiftTime: 0.24,
  },
  drivetrain: { layout: 'fwd', centre: 'open', front: 'open', rear: 'open' },
  brakes: { torque: 2300, frontShare: 0.68, handbrake: 3200 },
  steering: { maxAngle: 0.64, rate: 3.4, rateFalloff: 14, recentre: 1.4, linear: 0.5, slowLinear: 0.9, sidePull: 5.5,
    slipFrom: 3, slipFull: 9, slipShare: 1.05, minReach: 0.1, caster: 0.6, slopeHold: 0.055 },
  nitrous: { torque: 0, bottleSeconds: 0, refillPerSecond: 0 },
  // A front-drive saloon has no transfer case, no axles to regear, and nothing here would hold a winch.
  lacks: ['cam', 'intercooler', 'gears', 'converter', 'transfer', 'air', 'bumper', 'winch', 'snorkel', 'lights'],
  turbo: { gain: 0, lag: 0.35, spoolStart: 2000, spoolFull: 3200 },
  tire: { pressureKpa: 240, minPsi: 14, maxPsi: 38, carcassKpa: 26, maxPatch: 0.075, peakSlip: 0.22, peakAngle: 0.15, shape: 1.35, sandTread: -0.06, compound: 'road' },
  clearance: -0.065, dragArea: 0.64,
  cargo: { up: 1.1, back: 0.66 }, // on the roof
  parts: REEM_PARTS,
};
