// "Haddar": a full-size crew-cab pickup in the class of the common V8 half-ton trucks: 2.5 t, 5.9 m long, 5.7 litre V8
// (395 hp at 5600 rpm, 556 N m at 3950), 8-speed automatic, part-time 2H/4H/4L and a factory electric rear locker.
// Numbers are typical for that class; the name and the shape are invented. Strong and steady, long and heavy.
// Axes, units and part rules: src/data/vehicle.js and src/data/parts.js.
import { HADDAR_PARTS } from './haddarParts.js';

export const HADDAR = {
  id: 'haddar', short: 'haddar',
  name: { ar: 'هدّار', en: 'Haddar' },
  about: { ar: 'بيك أب · V8 5.7 · 2H/4H/4L', en: 'Pickup · 5.7 V8 · 2H/4H/4L' },
  mass: 2500,
  inertia: { x: 6700, y: 7150, z: 1500 },
  wheelbase: 3.672, track: 1.74, comHeight: 0.75, frontWeight: 0.57,
  body: { halfX: 0.98, halfY: 0.48, halfZ: 3.05, offsetY: 0.36, offsetZ: 0.37 },
  wheel: { radius: 0.41, width: 0.285, inertia: 1.9, rim: 0.245 },
  suspension: { rest: 0.25, travel: 0.25, spring: 62000, damper: 5000, bumpStop: 450000, antiRoll: 21000, frontRate: 1.14, type: ['arm', 'solid'] },
  engine: {
    torque: [[650, 370], [1500, 455], [2500, 507], [3200, 540], [3950, 556], [4800, 536], [5600, 502], [5900, 440]],
    idle: 650, redline: 5800, launch: 2100, inertia: 0.32, frictionBase: 20, frictionPerRpm: 0.014, tone: 0.84,
  },
  gearbox: {
    ratios: [4.71, 3.14, 2.1, 1.67, 1.29, 1.0, 0.84, 0.67], reverse: 3.3, final: 3.92, efficiency: 0.86,
    upshiftAt: 0.92, downshiftAt: 0.43, downshiftCoast: 0.25, shiftTime: 0.27,
  },
  drivetrain: { centre: 'locked', front: 'open', rear: 'locked' },
  transfer: { low: 2.64, twoH: true, centre: 'fixed' },
  brakes: { torque: 4000, frontShare: 0.6, handbrake: 6500 },
  steering: { maxAngle: 0.65, rate: 3.0, rateFalloff: 14, recentre: 1.4, linear: 0.5, slowLinear: 0.9, sidePull: 5.2,
    slipFrom: 3, slipFull: 9, slipShare: 1.1, minReach: 0.1, caster: 0.6, slopeHold: 0.055 },
  nitrous: { torque: 0, bottleSeconds: 0, refillPerSecond: 0 },
  lacks: ['intercooler', 'rack'],
  turbo: { gain: 0, lag: 0.35, spoolStart: 2000, spoolFull: 3200 },
  tire: { pressureKpa: 241, minPsi: 9, maxPsi: 40, carcassKpa: 22, maxPatch: 0.095, peakSlip: 0.25, peakAngle: 0.16, shape: 1.3, sandTread: 0 },
  clutch: { capacity: 1300 },
  clearance: 0.01, dragArea: 1.3,
  cargo: { up: 0.4, back: 2.2 }, // the bed floor carries the load: low, over the rear axle
  parts: HADDAR_PARTS,
};
