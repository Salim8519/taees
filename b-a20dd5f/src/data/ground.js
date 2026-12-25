// How each kind of wadi ground holds a tyre and slows it. Read by src/sim/ground.js.
// grip and roll are for the all-terrain tyre; tyres holds what each tyre type multiplies the grip by.
export const GROUND = {
  grip: { rock: 0.80, gravel: 0.68, track: 0.74, clay: 0.86, mud: 0.42 },
  roll: { rock: 0.034, gravel: 0.065, track: 0.042, clay: 0.024, mud: 0.07 },
  // Stones too small to be in the map shake the car and eat speed: extra rolling loss per m/s above a crawl (D018).
  rough: { rock: 0.018, gravel: 0.017, track: 0.015, clay: 0.009, mud: 0.008 }, crawl: 6,
  // Loose stones slide sideways before a car tips over: most hold across the tyre. Rubble steeper than about 40 degrees
  // (slope: up part of its normal, from full hold to `least`) runs away under the wheels, so walls are not driven up.
  sideTop: 0.68, slope: { full: 0.77, none: 0.58, least: 0.35 },
  tyres: {
    at: { rock: 1, gravel: 1, track: 1, clay: 1, mud: 1 },
    sand: { rock: 0.9, gravel: 0.92, track: 0.95, clay: 0.95, mud: 0.74 },
    mud: { rock: 1.04, gravel: 1.06, track: 1.02, clay: 0.92, mud: 1.55 },
    road: { rock: 0.84, gravel: 0.8, track: 0.88, clay: 1.05, mud: 0.5 },
    drift: { rock: 0.74, gravel: 0.72, track: 0.8, clay: 0.92, mud: 0.42 },
    reinforced: { rock: 1.1, gravel: 1.05, track: 1, clay: 0.98, mud: 1.1 },
    heat: { rock: 0.98, gravel: 0.98, track: 1, clay: 1, mud: 0.92 },
  },
  wet: 0.8,             // grip left on stones and tracks under water
  soft: { psi: 14, hard: 32, gain: 0.16 }, // an aired-down tyre wraps round stones: this much more grip
  // Mud: sinks by pressure (k in Pa per metre), so air, wide and tall tyres matter.
  mud: { k: 1.0e6, push: 0.7, widthRef: 0.28, widthPower: 0.6, radiusRef: 0.4, tubby: 0.5, digRate: 0.03, maxSink: 0.55 },
};
// Water against the car. Heights in metres above the ground under it.
export const WATER = {
  belly: 0.24,          // the floor pan, before lift and bigger tyres
  lift: 24800, liftMost: 0.6, // N of float per metre of hull under water, and the most share of the weight it carries
  hull: 1.75, legs: 0.34, drag: 0.55, // frontal width of the body and of the wheels, and the drag factor
  intake: 0.95, snorkel: 1.85, wave: 0.03, // air intake height; the bow wave adds this per m/s
  drownSeconds: 0.7, damage: 0.12,
  plungeDepth: 0.22, plungeSpeed: 3.5,
};
export const WINCH = { reach: 28, stake: 17, near: 3.1, speed: 0.75, stiffness: 60000, damping: 9000 };
