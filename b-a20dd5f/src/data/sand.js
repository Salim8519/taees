// Sand types for the Bekker sinkage rule and tire grip. Plan section "Sand model", starting values.
export const SAND = {
  soft: { k: 4.0e6, n: 1.1 },
  firm: { k: 9.0e6, n: 1.1 },
  gripAt15psi: 0.55,
  gripAt35psi: 0.5,
  digRate: 0.02,          // z_dig growth per (excess slip x surface speed)
  digSlipStart: 0.3,      // slip ratio where digging starts
  digSlipCap: 1.5,        // slip beyond this digs no faster (low-speed slip ratios explode)
  digResistance: 6,       // resistance multiplier per metre of dig: x1.9 at 15 cm, x2.8 at 30 cm
  maxDig: 0.3,
  digDecayDistance: 1.5,  // metres of rolling to clear z_dig
  maxSinkage: 0.45,
  rutShare: 0.5,          // rear wheels in the front ruts take this share of resistance
  bellySinkage: 0.3,
  bellyDragShare: 0.6,
  stuckSpeed: 0.3, stuckSeconds: 2,
  plough: 330,            // sand thrown aside at speed: N per m of width, m of depth and (m/s)2 (about a sixth of its weight)
  ploughMost: 18,         // m/s: above this the tyre begins to ride up and the loss only grows with speed
  rollingCoeff: 0.015,    // small tire rolling loss on top of sand resistance
};
