// Heat, wear and failure calibration for the engine, the gearbox and each tyre.
// Units: degrees C, kW, kJ, seconds, metres. Stage thresholds are the owner's request (see decision D008).
// Equilibrium checks (default build, 38 C air, ~200 kW average at full throttle): sustained full-throttle
// climbing settles near 116 C, full power at highway speed near 93 C; stage 2 without a radiator boils.

export const ENGINE_HEAT = {
  startC: 88, capacityKj: 75,          // block, head and coolant
  coolantShare: 0.35,                  // share of brake power the coolant carries away (rest leaves in the exhaust)
  frictionShare: 0.5, idleKw: 3,       // engine friction and idle combustion heat into the coolant
  nitroExtra: 0.5, boostExtra: 0.25,   // extra heat per kW of nitrous power and per unit of boost ratio
  thermostat: [84, 96],                // closed below, fully open above
  radiatorKw: 2.2, airHalf: 6,         // kW per C at full airflow; airflow (m/s) that gives half of it
  fanAirflow: 5,                       // m/s the stock fan pulls through the radiator when slow
  blockKw: 0.06,                       // block and sump to the air, always
  warm: 100, warn: 110, severe: 120, critical: 130,
  powerAtSevere: 0.82, powerAtCritical: 0.6,
  damageSevere: 0.006,                 // per s at 130 C, rising from 0 at 120 C
  damageCritical: 0.05, damageSlope: 0.012, // per s above 130 C, plus this per C above it
  damagePower: 0.25,                   // torque lost at full damage (scored bores, tired head gasket)
};

export const TRANS_HEAT = {
  startC: 70, capacityKj: 42,          // fluid, converter and case
  slipShare: 0.9,                      // converter slip power into the fluid
  lossShare: 0.12,                     // share of the gearbox friction loss into the fluid
  shiftKj: 6,                          // clutch heat of one full-throttle shift
  coolerKw: 0.7,                       // cooler in the engine radiator, kW per C above the coolant
  caseKw: 0.04, caseAir: 0.003,        // case to the air, plus per m/s
  hot: 110, slip: 120, severe: 130, fail: 140,
  slipAtSevere: 0.12, slipMax: 0.3,    // share of torque lost to clutch slip
  clutchHeat: 0.5,                     // share of the power lost to slip that heats the fluid
  shiftSlow: 1.8,                      // shift time multiplier reached at the severe mark
  damageSevere: 0.005, damageFail: 0.06, damageSlope: 0.01,
  damageSlip: 0.2, damageShift: 2,     // extra slip and shift time at full damage
  engageGap: 0.7, engageFrom: 0.3,     // a damaged box drops to neutral this long after a shift
};

export const TIRE_HEAT = {
  capacityKj: 6,                       // tread surface layer that heats up quickly (smokes in a burnout)
  slideShare: { asphalt: 0.25, gravel: 0.12, sand: 0.06 }, // share of sliding power kept by the rubber
  flex: 0.0035, refPsi: 30,            // rolling flex heat: share of load x speed, more when soft
  coolKw: 0.03, coolAir: 0.004,        // kW per C to the air, plus per m/s
  ground: { asphalt: 9, gravel: 6, sand: 14 }, // ground surface above the air temperature
  water: { kw: 0.5, temp: 26 },
  wear: 5.5e-5,                        // tread lost per kJ of sliding
  abrasion: { asphalt: 1, gravel: 1.7, sand: 0.25 },
  cordsAt: 0.9,                        // worn through to the cords
  overheat: 0.03,                      // damage per s at 25 C over the compound limit
  cords: 0.02, gravelCut: 0.0004, overPsi: 58, overPsiRate: 0.5,
  pinch: 4.2, pinchRate: 0.5,          // load over static x (psi/20)^0.6 that pinches the carcass
  deflateSeconds: 0.25, flatDrop: 0.075, rimRadius: 0.23, shredMetres: 350,
  flatGrip: 0.45, rimGrip: 0.3, flatRoll: 9, rimRoll: 5, flatPeak: 1.6,
};

// Rubber compounds (garage tyre types). window: best grip range (C); cold / over: grip at 40 C below
// and 50 C above it; max: carcass starts to break down; toughness divides damage; life divides wear;
// asphalt: grip on hard ground.
export const COMPOUNDS = {
  at: { window: [45, 90], max: 118, cold: 0.88, over: 0.74, toughness: 1, life: 1, asphalt: 1 },
  sand: { window: [35, 75], max: 105, cold: 0.9, over: 0.72, toughness: 0.85, life: 0.8, asphalt: 0.9 },
  mud: { window: [40, 85], max: 112, cold: 0.88, over: 0.74, toughness: 1.3, life: 1.15, asphalt: 0.9 },
  road: { window: [60, 100], max: 128, cold: 0.84, over: 0.72, toughness: 0.8, life: 0.9, asphalt: 1.12 },
  drift: { window: [80, 125], max: 150, cold: 0.8, over: 0.78, toughness: 1, life: 2.4, asphalt: 0.93 },
  reinforced: { window: [45, 90], max: 122, cold: 0.88, over: 0.75, toughness: 2.4, life: 1.35, asphalt: 0.97 },
  heat: { window: [55, 130], max: 160, cold: 0.86, over: 0.8, toughness: 1.3, life: 1.2, asphalt: 0.96 },
};
