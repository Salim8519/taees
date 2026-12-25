// Loop, camera, quality and HUD tuning numbers. Vehicle and sand numbers live in src/data.
export const PHYSICS_HZ = 60;
export const MAX_STEPS_PER_FRAME = 3;
export const WHEEL_SUBSTEPS = 4;
export const SUSPENSION_SUBSTEPS = 10; // the light wheel between two stiff springs needs small steps
// Putting a car back on its wheels: steepest place it may stay on (up part of the slope's normal), how gentle a new place must be,
// how far to look for one (m), and the room it needs beside rocks and trunks (m).
export const SPOT = { leastUp: 0.9, goodUp: 0.95, step: 3, reach: 60, room: 2.8 };
// Ground felt along a tyre's footprint: places (m, the middle first), their weight, most an edge counts, least the car may stand upright.
export const FOOTPRINT = { at: [0, 0.24, -0.24, 0.46, -0.46], share: [0.32, 0.22, 0.22, 0.12, 0.12], edge: 0.22, leastDown: 0.2, leastClose: 0.25 };
export const GRAVITY = 9.81;
export const AIR_DENSITY = 1.2;

export const CAMERA = { distance: 7.5, height: 3.1, lookAhead: 2.5, aimHeight: 1.44, stiffness: 4, far: { distance: 15, height: 6.5 },
  // Cinematic drift view: lower, wider, follows the direction of travel (body angle stays visible).
  drift: { distance: 8.6, height: 2.3, travelShare: 0.7, stiffness: 2.6 },
  // Seat views (car-local metres, -z forward).
  bumper: { x: 0, y: 0.65, z: -1.4, tilt: -0.06 }, hood: { x: 0, y: 1.35, z: -0.55, tilt: -0.1 },
  heightSmooth: 3,                 // per s: the car's height is followed smoothly (no shake on bumps)
  orbit: {
    yawPerScreen: Math.PI,         // a drag the height of the screen turns this far
    pitchPerScreen: Math.PI * 0.6,
    minElev: -0.04, maxElev: 1.4,  // total camera elevation over the car (rad)
    zoomMin: 0.55, zoomMax: 2.2,   // distance multiplier from pinch / wheel
    inertia: 7, maxSpin: 4,        // per s: release spin dies away; fastest release spin (rad/s)
    stillSpeed: 1.2,               // m/s: below this the car counts as parked, the view stays put
    returnDelay: 0.6,              // s after release before the view starts home
    returnRate: 2.4,               // spring rate (1/s) at returnSpeed 1, standing start
    returnFast: 25,                // m/s at which the spring runs twice as fast
    seatPitch: 0.6,                // look up / down limit from the seat (rad)
  },
  jolt: { move: 0.11, roll: 0.022, hz: 11, fade: 6.5 }, // a crash shakes the view: metres, rad, swings and fade per s
  climb: { lift: 0.45, dip: 0.6, smooth: 2 }, // extra elevation per rad nose up / nose down (crests, descents)
  collide: { minDist: 3.2, ground: 0.6, samples: 10, boxPad: 0.35, release: 1.5 },
};
export const SHOWROOM = {
  fov: 39, distance: 7.5, azimuth: 0.85, height: 0.91, aimHeight: 0.25, clear: 1,
  // Matches the title layout in style.css. Keep the roof and wheels clear of the controls on square screens.
  wide: { width: 1.95, minScale: 1, offsetX: 0.20, offsetY: -0.08 },
  tall: { width: 1.13, minScale: 1.5, offsetX: 0, offsetY: -0.06 },
};
export const QUALITY = { maxPixelRatio: 1.5, minPixelRatio: 0.7, slowFrameMs: 30, slowSeconds: 2, step: 0.1 };
export const TELEMETRY = { seconds: 60, hz: 20 };
export const DUST = { roost: 320, cloud: 240 };
export const TRACKS = { max: 1600, spacing: 0.5, fadeSeconds: 60 };
export const SAVE_KEY = 'taees.save';
export const SAVE_LAYOUT = 1;
// Ground drawing (landMesh.js): blocks of cells; beyond each ring (metres from the car) half the detail.
export const LAND = { block: 16, rings: [150, 300, 520], maxTriangles: 190000 };
// Pressed ground (world/ruts.js, view/groundPatch.js): spot size, spots a side around the car, storage.
// least: shallower marks are not kept; side: how much is pushed up beside a rut;
// show: ruts are drawn a little deeper than the tyre sinks, or the eye misses them.
export const RUTS = { cell: 0.125, window: 256, tile: 32, maxTiles: 6000, least: 0.012, side: 0.35, show: 2.2, patch: 24, patchCell: 0.2 };
// Loose stones around the car in the wadi (view/pebbles.js): circle radius, spacing, how far the car moves before a refresh.
export const PEBBLES = { radius: 30, cell: 1.05, step: 3, max: 700 };
// The line at the top of the screen (ui/hud.js): seconds it stays bright after something changed; temperatures (C) that
// count as hot; sinking or water (m) that brings up the four bars; share of the redline that colours the rpm edge.
export const HUD = { toast: { max: 3 }, awake: 3, hot: 110, clutchShow: 120, clutchHot: 230, sink: 0.12, redline: 0.92 };
