// Stock 4x4 spec: every number the sim reads for the car. Starting values from the plan, to tune.
// Units: SI (m, kg, N, N m, s, rad/s). Local axes: +x right, +y up, -z forward.
export const STOCK_4X4 = {
  id: 'rimal-classic',
  name: { ar: 'رمال كلاسيك', en: 'Rimal Classic' },
  about: { ar: 'جيب · 4x4 دائم', en: 'Off-roader · permanent 4x4' },
  mass: 2200,
  // Principal inertia (kg m2) of a 4.8 x 1.9 x 1.8 m box-ish body with low mass centre.
  inertia: { x: 4200, y: 4800, z: 1500 },
  wheelbase: 2.85,
  track: 1.6,
  comHeight: 0.75,
  frontWeight: 0.52,
  body: { halfX: 0.93, halfY: 0.5, halfZ: 2.35, offsetY: 0.32 },
  wheel: { radius: 0.4, width: 0.28, inertia: 1.6 },
  suspension: {
    rest: 0.25, travel: 0.25,
    spring: 55600, damper: 4400,
    bumpStop: 400000,
    antiRoll: 18000,
  },
  engine: {
    // [rpm, N m] torque curve, linear between points. Peak 400 N m at 3600, ~210 kW at 5200.
    torque: [[800, 240], [1500, 300], [2500, 365], [3600, 400], [4400, 398], [5200, 386], [5800, 340], [6000, 320]],
    idle: 800, redline: 6000, launch: 2200,
    inertia: 0.25,
    frictionBase: 15, frictionPerRpm: 0.012,
  },
  gearbox: {
    ratios: [4.17, 2.34, 1.52, 1.14, 0.87, 0.69],
    reverse: 3.6, final: 3.9, efficiency: 0.85,
    upshiftAt: 0.92, downshiftAt: 0.45, downshiftCoast: 0.25,
    shiftTime: 0.3,
  },
  drivetrain: { centre: 'locked', front: 'open', rear: 'open' },
  brakes: { torque: 3200, frontShare: 0.62, handbrake: 6000 },
  // Rack: rad and rad/s. Full stick asks for the angle of a turn that pulls sidePull m/s2 plus slip (slipShare of the peak),
  // caster trails the front axle's direction of travel; see src/sim/steering.js and lesson L019.
  steering: { maxAngle: 0.68, rate: 3.2, rateFalloff: 14, recentre: 1.4, linear: 0.5, slowLinear: 0.9, sidePull: 5.5,
    slipFrom: 3, slipFull: 9, slipShare: 1.1, minReach: 0.1, caster: 0.6, slopeHold: 0.055 },
  nitrous: { torque: 0, bottleSeconds: 0, refillPerSecond: 0 }, // this car has none (D010)
  lacks: ['nitro'], // part groups that cannot be fitted to this car: hidden in the garage
  turbo: { gain: 0, lag: 0.35, spoolStart: 2000, spoolFull: 3200 }, // stock: no turbo (a part in M3)
  tire: { pressureKpa: 241, minPsi: 8, maxPsi: 35, carcassKpa: 20, maxPatch: 0.09, peakSlip: 0.25, peakAngle: 0.16, shape: 1.3, sandTread: 0 },
  dragArea: 1.1,
};

// Nitrous for a later car (D010): give that car `nitrous: NITROUS_KIT` and leave 'nitro' out of `lacks`.
// The garage choices, the button, the sound, the gauge and the flame then come back by themselves.
export const NITROUS_KIT = { torque: 150, bottleSeconds: 12, refillPerSecond: 0.25 };

// The demo build: stock plus the small turbo and a rear locker, so the demo is fun before the garage.
export const DEMO_BUILD = {
  ...STOCK_4X4,
  turbo: { gain: 0.35, lag: 0.35, spoolStart: 2000, spoolFull: 3200 },
  drivetrain: { centre: 'locked', front: 'open', rear: 'locked' },
};
