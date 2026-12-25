// The car's hull against the ground: where it can touch, and how much each kind of ground gives (D018).
// Places are shares of the half width and half length of the body, and metres from its belly (y >= 0) or roof (y < 0).
export const HULL = {
  points: [
    // belly between the axles
    [-0.72, 0, -0.42], [0, 0, -0.42], [0.72, 0, -0.42], [-0.72, 0, 0], [0, 0, 0], [0.72, 0, 0], [-0.72, 0, 0.42], [0, 0, 0.42], [0.72, 0, 0.42],
    // nose and tail: under the bumper, and the lip above it
    [-0.8, 0.12, -0.98], [0, 0.10, -1], [0.8, 0.12, -0.98], [-0.8, 0.5, -0.98], [0, 0.52, -1], [0.8, 0.5, -0.98],
    [-0.8, 0.12, 0.98], [0, 0.10, 1], [0.8, 0.12, 0.98], [-0.85, 0.6, 0.98], [0.85, 0.6, 0.98],
    // sides at the height of the doors, and the shoulders under the windows
    [-1, 0.3, -0.6], [-1, 0.3, 0], [-1, 0.3, 0.6], [1, 0.3, -0.6], [1, 0.3, 0], [1, 0.3, 0.6],
    // roof
    [-0.74, -0.02, -0.2], [0.74, -0.02, -0.2], [-0.76, -0.02, 0.2], [0.76, -0.02, 0.2], [-0.74, -0.06, 0.62], [0.74, -0.06, 0.62],
  ],
  passes: 6,            // rounds of sharing the load between the touching points
  lift: 6, liftMost: 0.7, slop: 0.01, // pushed out of the ground at this rate (1/s), at most this fast (m/s), and not for less than this depth (m)
  // hold: N per metre deep, drag: N per m/s of closing speed, for one point; slide: friction.
  ground: {
    sand: { hold: 150000, drag: 9000, slide: 0.45 },
    gravel: { hold: 700000, drag: 45000, slide: 0.42 },
    asphalt: { hold: 3000000, drag: 200000, slide: 0.45 },
  },
};
