// Driveline calibration: clutch, manual gearbox, automatic shift logic, transfer case and lockers.
// Units: N m, rad/s, rpm, kJ, degrees C, seconds, km/h. See decision D009 and src/sim/manual.js.

// Dry single-plate clutch. capacity: torque it holds fully engaged (about 1.5x the strongest stock
// engine with boost and nitrous). Pedal travel 0 = foot off (engaged) .. 1 = floored (free); the bite
// is the band where it starts to hold, then it builds to full grip (curve > 1 = soft at first).
export const CLUTCH = {
  capacity: 900, bite: [0.72, 0.28], curve: 1.6,
  lockBand: 10,         // rad/s of slip below which a clutch that can carry the torque locks up
  smooth: 3,            // rad/s over which the slipping torque changes sign (no chatter)
  capacityKj: 2.4,      // disc, flywheel face and pressure plate that heat up
  coolKw: 0.02, coolAir: 0.0012, startC: 60,
  fadeFrom: 260, fadeTo: 420, fadeMin: 0.55, // hot facing loses grip
  hot: 230,             // warn the driver
  maxC: 450,            // a burning facing smokes and wears away; it gets no hotter than this
  wear: 1.6e-6,         // per kJ of slip work at normal temperature
  wearHot: 6e-6,        // extra per kJ above fadeFrom
  wornGrip: 0.7,        // grip lost when worn out
};

// Manual gearbox and the engine on its own flywheel.
export const MANUAL = {
  efficiency: 0.93,     // no torque converter
  stallRpm: 380,        // below this, under load, the engine dies
  bumpRpm: 450,         // rolling in gear with the clutch out spins a dead engine back to life
  crankSeconds: 0.7,    // starter motor time
  idleGain: 0.0016,     // idle governor: throttle per rpm below idle
  idleBase: 0.06,       // throttle that holds idle against friction
  idleMax: 0.35, antiStallMax: 0.6,
  overRev: 400,         // rpm above the redline the valves start to float (only when forced by the wheels)
  overRevDamage: 0.35,  // engine damage per s per 1000 rpm over that
  blowOver: 1900,       // forced this far over the redline: the engine is destroyed
  reverseKmh: 4,        // reverse (or first while rolling back) refuses to go in above this
  syncRad: 25,          // clutchless shift allowed when the engine is within this of the new gear speed
  shiftSeconds: 0.16,   // lever travel through the gate with the auto clutch
  revMatchGain: 0.02,   // throttle per rad/s the rev-match blip adds
  autoBite: 300,        // auto clutch: rpm over idle where it starts to hold
  autoFull: 1300,       // plus this much more per unit of throttle for a launch
  autoGain: 6,          // how fast it lets the clutch out per 600 rpm over the launch speed
};

// Automatic gearbox decisions (shift points come from spec.gearbox; these shape them).
export const AUTO = {
  lightUp: 0.45,        // share of the redline for upshifts at a feather of throttle
  holdAfterShift: 0.9,  // no new shift this soon after one, unless the limiter or a kickdown needs it
  reverseHold: 2,       // no shift back the other way this soon (stops hunting, L017)
  kickdown: 0.85, kickRate: 2.5, // throttle above this, pressed this fast (per s): drop gears
  climbDeg: 10,         // climbing this steep with the gas down: hold the gear
  descentDeg: 6,        // nose down this much off the gas: shift down for engine braking
  brakeRpm: 0.55,       // engine braking target as a share of the redline
  driftSide: 3,         // m/s of side slide that means a drift: hold the gear
  lockupGear: 3,        // converter lockup from this gear up
  lockupDelay: 1.2,     // s after a shift before it locks
  slip: 0.035, slipThrottle: 0.08, // unlocked converter slip (share of speed) at light and full throttle
};

// Transfer case and lockers. Range changes wait in ENGAGING until the conditions hold.
export const TRANSFER = {
  lowKmh: 5,            // 4H <-> 4L only this slow
  twoHKmh: 60,          // 2H <-> 4H on the move below this
  matchRad: 2.5,        // front and rear shafts must turn this close for the dogs to mesh
  engageSeconds: { low: 1.4, high: 0.8 },
  lockerKmh: 30,        // lockers engage only this slow
  lockerMatch: 3,       // left and right wheel speeds (rad/s) close enough to mesh
  lockerSeconds: 0.4,
  bindShare: 0.12,      // speed mismatch share between the tied sides that fills the stress meter in a second
  bindGrip: { asphalt: 1, gravel: 0.12, sand: 0.12 }, // how little each ground lets the tyres scrub: loose stones give way like sand
  bindLoose: 0.4,       // loose ground slips before the shafts are tight: the meter stops here
  bindRelax: 0.25,      // per s it relaxes when the wheels can slip
  steerHeavy: 0.65,     // steering rack speed with the front locker in on the ground
};

// Gas on a car that is held still: seconds before the driver is told why it does not move (see stuck.js).
export const STUCK = { neutral: 0.8, handbrake: 1.5 };

// Limited-slip differential (helical): how many times the weak wheel's torque the other one can get, and the preload (N m).
export const LSD = { ratio: 2.6, preload: 60 };
