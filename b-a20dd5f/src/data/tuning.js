// Calibration for the hot desert, air-to-air charge cooling and suspension.
export const CHARGE = {
  ambientC: 38, compressorEfficiency: 0.72, cooling: 0.55, stillFlow: 0.55, fullFlowSpeed: 24,
  heatSeconds: 4, coolSeconds: 8, retardStart: 68, retardEnd: 102, maxRetardLoss: 0.17,
  lowMap: 0.5, purgeSeconds: 0.14, shiftFlow: 0.45,
};
export const CHASSIS = {
  shiftSlip: 0.10, shiftMargin: 0.04, bypassEndStart: 0.7, minAirTime: 0.12,
  compression: 0.86, rebound: 2.0, kneeSpeed: 1.5, highSpeed: 0.55,
  landingSpeed: 1.7, hardLanding: 8, rutFade: 0.65, looseGripLoss: 0.065, referenceLoad: 5400, loadSensitivity: 0.10,
  sinkSeconds: 0.08, gripLoad: 2, gripOver: 0.3, sideBite: 1.3, sideMost: 0.84, leastPull: 0.35, // hold across the tyre on loose ground; least share of the pull left in a turn
  // Rubber stops at the ends of the travel: how fast they firm up (m), and their damping (N s/m). They eat a landing.
  stopFirm: 0.05, stopDamping: 26000, droopStop: 160000, droopDamping: 4500,
};
// The tyre as a spring under the wheel: N/m at 0 psi and per psi, N s/m, metres to the rim, wheel and axle share (kg).
// ground: loose ground gives way under a hard hit and does not spring back (N s/m).
export const TYRE = { base: 62000, perPsi: 5400, damping: 420, rim: 0.12, unsprung: 62, leastSquare: 0.45, slack: 0.4, firm: 0.028, most: 0.17, mostLoad: 9,
  ground: { sand: 5200, gravel: 2200, asphalt: 0 } };
