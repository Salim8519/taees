// How the car's materials and wheels look. No physics here: sizes that matter to driving are in vehicle.js.
export const CAR_LOOK = {
  paint: { roughness: 0.46, metalness: 0.3, clearcoat: 1, clearcoatRoughness: 0.07 },
  envIntensity: 1.15,
  // Sand dust on the body: fresh car, most it collects, and metres of sand driving to get most of it.
  dust: { fresh: 0.07, most: 0.8, metres: 3000, color: [0.52, 0.31, 0.165] },
  lamps: { tail: 0.12, brake: 3.2, head: 0.5, on: 2.6, fade: 14 },
};

// Wheels, for the stock size (radius 0.4 m, width 0.28 m); size parts scale them.
// blocks: how many tread blocks around; depth: their height (m); gap: share of the pitch left open;
// band: thin coloured line on the sidewall; ribs: thick reinforcing ribs around it.
// rows: across the tread, as [centre, half width] shares of the half width, stagger = share of a pitch.
export const TREADS = {
  at: { blocks: 40, depth: 0.010, gap: 0.24, rows: [[-0.72, 0.24, 0], [-0.24, 0.19, 0.5], [0.24, 0.19, 0], [0.72, 0.24, 0.5]], lugs: true },
  mud: { blocks: 22, depth: 0.016, gap: 0.42, rows: [[-0.62, 0.34, 0], [0, 0.2, 0.25], [0.62, 0.34, 0.5]], lugs: true },
  sand: { blocks: 56, depth: 0.006, gap: 0.1, rows: [[-0.7, 0.2, 0], [-0.23, 0.2, 0], [0.23, 0.2, 0], [0.7, 0.2, 0]], lugs: false },
  road: { blocks: 64, depth: 0.005, gap: 0.05, rows: [[-0.72, 0.25, 0], [-0.23, 0.2, 0.5], [0.23, 0.2, 0], [0.72, 0.25, 0.5]], lugs: false },
  drift: { blocks: 36, depth: 0.004, gap: 0.03, rows: [[-0.6, 0.38, 0], [0.12, 0.26, 0.5], [0.75, 0.22, 0]], lugs: false, band: [0.42, 0.03, 0.02] },
  reinforced: { blocks: 32, depth: 0.012, gap: 0.3, rows: [[-0.66, 0.3, 0], [0, 0.26, 0.5], [0.66, 0.3, 0.25]], lugs: true, ribs: true },
  heat: { blocks: 48, depth: 0.008, gap: 0.3, rows: [[-0.72, 0.24, 0], [-0.24, 0.19, 0], [0.24, 0.19, 0], [0.72, 0.24, 0]], lugs: false, band: [0.62, 0.55, 0.4] },
};
// One look per tyre type (tire.compound), so every choice in the garage can be told apart on the car.
export const treadOf = (compound) => TREADS[compound] || TREADS.at;

// Garage parts you can see on the car (src/view/tuneParts.js). Springs and dampers by shock choice.
export const SHOCK_LOOK = {
  stock: { spring: '#2b2a29', damper: '#1b1a19' }, soft: { spring: '#8d9296', damper: '#50555a' },
  firm: { spring: '#b3241c', damper: '#24211f' }, bypass: { spring: '#d9a520', damper: '#c9ced2' },
};
// Where the garage camera goes when a part of a group is picked: azimuth (rad, 0 = front, + = the car's
// right), camera height and distance (m), height it looks at.
const FRONT = [0.62, 0.75, 5.2, 0.0], REAR = [2.5, 0.75, 5.2, 0.0], SIDE = [1.15, 0.35, 5.4, -0.1], TOP = [0.75, 2.3, 5.0, 0.3], LOWREAR = [2.55, 0.0, 4.4, -0.35];
export const GARAGE_VIEWS = {
  start: [0.8, 1.0, 6.0, 0], turbo: TOP, ecu: FRONT, cam: FRONT, intake: LOWREAR, intercooler: FRONT, cooling: TOP, fans: FRONT, transCooler: FRONT,
  nitro: [2.75, 0.9, 4.6, 0.3], tires: SIDE, size: SIDE, lift: SIDE, shocks: LOWREAR, lockers: LOWREAR, skid: [0.45, -0.1, 4.8, -0.3],
  air: LOWREAR, weight: [1.5, 0.9, 4.8, 0.3], paint: [0.8, 1.0, 6.0, 0], bumper: FRONT, winch: FRONT, snorkel: [-0.75, 1.1, 5.2, -0.6], lights: TOP, rack: [2.3, 2.0, 5.8, 0.4],
};
