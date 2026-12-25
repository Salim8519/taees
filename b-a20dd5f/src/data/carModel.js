// The generated car (Meshy T2.5 from the owner's reference photos with brand marks removed, see
// docs/ASSETS.md) and its wheels, in the model's own units, measured with tools/glb-parts.mjs.
// The model is long along x, up is +y, its front is -x.
export const CAR_MODEL = {
  url: 'assets/models/green.json',   // shape; made from green.glb by tools/glb-to-web.py
  maps: { color: 'assets/models/green-color.jpg', mr: 'assets/models/green-mr.jpg', normal: 'assets/models/green-normal.jpg',
    parts: 'assets/models/green-parts.webp' }, // glass, lamps, occlusion: tools/bake-car-maps.py,
  yaw: -Math.PI / 2,          // turns the model's front (-x) to the game's front (-z)
  wheelCentres: [             // model coordinates of the four wheel parts
    [-0.314, -0.106, 0.157], [-0.314, -0.106, -0.156], [0.254, -0.106, 0.156], [0.254, -0.106, -0.156],
  ],
  wheelRadius: 0.084,          // triangles within this distance of a wheel centre...
  wheelHalfWidth: 0.031,       // ...and this far along the axle belong to that wheel
  breaks: { mirror: { x: [0.885, 1.2], y: [0.18, 0.45], z: [-0.80, -0.45] } }, // pieces a crash breaks off, body space metres (src/view/breakOff.js)
};

// Cars modelled in code (tools/cars), by car id. Lengths in metres in body space: x right, z forward is minus, y from
// `origin` metres over the ground (so every car's body space sits about half a metre over its axles).
// room: the cabin behind the glass (see cabinGlass.js); sills: where dust settles; wheelX: wheel centres; frame: where
// bolt-on parts go (extras.js); load: where a delivery is tied down.
export const SHELLS = {
  reem: {
    shell: 'assets/models/reem.json', origin: 0.75, paint: 'white', wheelX: 0.79, spokes: 10,
    room: { lo: [-0.70, -0.35, -0.95], hi: [0.70, 0.66, 1.75], seats: [0, 0.95, -0.13, 0.27] }, sills: [-0.45, 0.1, 1.7, 2.4],
    frame: { w: 1.5, front: -2.37, top: 0.70, low: -0.42, roof: [-0.30, 0.95] }, load: { y: 0.68, z: 0.35 },
    breaks: { mirror: { x: [0.90, 1.2], y: [0.14, 0.36], z: [-0.95, -0.65] } },
    seats: { bumper: { y: 0.42, z: -1.5 }, hood: { y: 0.98, z: -0.45 } }, // seat views (CAMERA in src/config/constants.js)
  },
  haddar: {
    shell: 'assets/models/haddar.json', origin: 0.97, paint: 'red', wheelX: 0.87, spokes: 6, bedBottles: true,
    room: { lo: [-0.86, -0.1, -0.75], hi: [0.86, 1.02, 1.0], seats: [0.05, 0.85, 0.25, 0.12] }, sills: [-0.45, 0.1, 2.2, 3.1],
    bumper: { behind: -2.294, under: -0.139 }, // (body space) the chrome one comes off when the steel one goes on
    frame: { w: 2.04, front: -2.84, steel: { tall: 1.45, sweep: 0.27, deep: 0.20 }, top: 0.985, low: -0.30, roof: [-0.18, 0.95],
      snorkel: [[0.88, 0.25, -1.45], [0.985, 0.29, -1.33], [0.965, 0.36, -1.08], [0.80, 0.92, -0.36], [0.775, 1.02, -0.28]] }, load: { y: -0.02, z: 1.98 },
    breaks: { mirror: { x: [1.0, 1.3], y: [0.28, 0.62], z: [-1.0, -0.5] }, bumper: { behind: -2.294, under: -0.139 } },
    seats: { bumper: { y: 0.72, z: -1.9 }, hood: { y: 1.42, z: -0.75 } },
  },
};
