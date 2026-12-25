// The big wadi: rivers, tracks and flats as points on a plan (x east, z south, height), metres. The land is
// grown around them in src/world/wadi.js: mountains rise wherever no path or flat is near.
import { SAND } from './sand.js';

export const WADI = {
  id: 'wadi', name: { ar: 'وادي الجبل', en: 'Mountain wadi' },
  hint: { ar: 'حمّل ووصّل: وحل وصخور وهضبات وعقبة', en: 'Load up and deliver: mud, rocks, hills and a pass' },
  size: 1024, cells: 640, rings: [70, 290, 2000], // drawing: beyond each ring half the detail
  start: { x: 121, z: -101, heading: 2.75 },
  ground: { ...SAND, surface: 'gravel', ambientC: 31, grip: 0.76, rollingCoeff: 0.03,
    digRate: 0, maxDepth: 0.41 },
  // Water courses, upstream to downstream. half: width of the gravel bed each side; stream: water each side;
  // depth: usual water depth; wander: how far the line swings from the points.
  rivers: [
    { id: 'main', half: 15, stream: 5, depth: 0.32, wander: 7, points: [[262, -520, 50], [236, -410, 37], [130, -305, 30], [56, -200, 24],
      [150, -96, 19.5], [96, 8, 15.5], [-26, 52, 12], [-62, 150, 9], [-188, 196, 6.4], [-262, 300, 3.6], [-330, 420, 1.2], [-380, 520, -0.5]] },
    { id: 'gorge', half: 8, stream: 1.6, depth: 0.12, wander: 4, points: [[-520, -214, 68], [-410, -196, 50], [-306, -126, 37], [-222, -66, 27],
      [-120, 6, 17], [-40, 48, 12.2]] },
    { id: 'wash', half: 11, stream: 0, depth: 0, wander: 6, points: [[520, 74, 48], [412, 44, 35], [300, 22, 27.5], [214, -34, 22.5], [158, -90, 19.8]] },
  ],
  // Deep and shallow places in the main river: extra depth, and how far they reach along it.
  pools: [{ x: 60, z: -196, deep: 1.25, reach: 26 }, { x: 98, z: 6, deep: 0.95, reach: 24 }, { x: -188, z: 196, deep: 1.2, reach: 26 },
    { x: -262, z: 300, deep: 1.15, reach: 34 }],
  // Dirt tracks. half: width each side. mix: what the driver meets, stretch after stretch (src/world/trackZones.js).
  tracks: [
    // The river road, down the canyon between the cliffs: the first thing the driver sees.
    { half: 3.6, mix: ['mud', 'humps', 'twist', 'rocks', 'mud', 'mud', 'humps', 'twist'], points: [[70, -262, 31], [92, -196, 27.5], [124, -128, 23.4], [122, -92, 21.6], [94, -46, 19.2],
      [72, 0, 17.4], [36, 34, 15.6], [-4, 78, 13.4], [-30, 120, 11.4], [-62, 150, 9]] },
    { half: 3.4, mix: ['humps', 'mud', 'mud', 'twist', 'rut', 'rocks'], points: [[292, 318, 22], [205, 276, 21.5], [118, 244, 17.5], [28, 188, 12.5], [-62, 150, 9], [-136, 112, 13.5], [-232, 128, 11.6],
      [-334, 140, 11.4], [-402, 62, 18], [-336, -14, 29], [-236, 2, 28], [-172, -30, 22], [-112, -76, 27], [-42, -112, 30]] },
    { half: 3.4, mix: ['twist', 'humps', 'mud', 'mud', 'rocks', 'rut'], points: [[-42, -112, 30], [34, -70, 23.5], [122, -42, 17.6], [196, 26, 25], [236, 96, 28], [288, 190, 24], [292, 318, 22]] },
    // The pass: switchbacks up to the watchtower.
    { half: 3.0, mix: ['rut', 'rocks', 'twist'], points: [[-42, -112, 30], [-96, -176, 38], [-24, -222, 50], [-112, -262, 62], [-22, -306, 75], [-106, -346, 88], [-52, -384, 98]] },
    // Short cut from the open plain through the deep pool to the mud flat.
    { half: 2.8, mix: ['mud', 'humps', 'rut'], points: [[205, 276, 21.5], [90, 316, 17], [-40, 286, 12], [-126, 238, 8.5], [-188, 196, 6.6], [-256, 176, 10.5], [-334, 140, 11.4]] },
    // Up to the high plateau: two steep pitches that ask for torque, low range and grip.
    { half: 3.2, mix: ['rut', 'twist'], points: [[196, 26, 25], [262, 0, 27], [316, -34, 30], [338, -78, 33], [345, -106, 48], [344, -132, 50], [338, -160, 66], [334, -186, 68], [332, -260, 70]] },
  ],
  zone: 36,             // metres of each stretch in `mix`
  // Open places. rough: small lumps; hills: rolling ground, metres high; r: radius.
  flats: [
    { id: 'plain', x: 296, z: 298, r: 128, y: 22, rough: 0.3, hills: 3.2 },
    { id: 'mud', x: -318, z: 142, r: 90, y: 11.4, rough: 0.5, hills: 1.5 },
    { id: 'village', x: -44, z: -122, r: 60, y: 30, rough: 0.3, hills: 0.5 },
    { id: 'tower', x: -46, z: -392, r: 24, y: 98, rough: 0.2, hills: 0 },
    { id: 'plateau', x: 326, z: -306, r: 118, y: 70, rough: 0.35, hills: 4.5 },
  ],
  // Hill climbs on the open plain, easy to very hard. r: foot radius, h: height, flat: radius of the top.
  knolls: [{ x: 352, z: 232, r: 34, h: 11, flat: 5 }, { x: 372, z: 318, r: 38, h: 20, flat: 4 }, { x: 318, z: 386, r: 41, h: 24.5, flat: 4 }, { x: 242, z: 370, r: 38, h: 25, flat: 3.5 },
    { x: 268, z: 236, r: 19, h: 4.5, flat: 3 }, { x: 330, z: 276, r: 14, h: 3, flat: 2 }, { x: 296, z: -262, r: 32, h: 14, flat: 5 }, { x: 372, z: -334, r: 36, h: 21, flat: 4 }],
  // Canyon walls beside every route, from the floor outwards: rubble slope, cliff, shelf, second cliff, top.
  // Each: how far out it ends (m) and how high it has risen by then (m). wide: how much the floor opens and closes.
  walls: { floor: 15, wide: 38, steps: [[19, 8], [25, 25], [45, 29], [52, 49], [96, 58]], bed: 2.9, lumps: 2.6 },
  // Lone rock hills standing in the open, each with its own cliffs. r: foot radius. They keep off the routes.
  buttes: [[62, -116, 32], [196, -150, 40], [18, -16, 38], [-78, -20, 26], [-92, 78, 30], [36, 122, 26], [-158, 58, 24], [-14, 236, 28], [150, 284, 22], [206, -78, 22], [148, 58, 30],
    [-210, 262, 30], [-300, 30, 24], [236, 190, 26], [250, -190, 26], [-10, -258, 20], [104, -372, 34], [404, 160, 30], [-120, 330, 34], [180, 372, 26]],
  // Mud: how deep a place can be is mud * the sinking rule in src/sim/ground.js.
  mud: { track: 0.95, flat: 0.88 },
  buildings: [
    { kind: 'house0', x: -46, z: -164, yaw: 0.35 }, { kind: 'house1', x: -34, z: -140, yaw: -0.2 }, { kind: 'house1', x: -88, z: -122, yaw: 1.7 },
    { kind: 'house0', x: -14, z: -150, yaw: -0.5 }, { kind: 'house1', x: -4, z: -124, yaw: -1.1 }, { kind: 'house1', x: -62, z: -82, yaw: 3.0 },
    { kind: 'wall', x: -34, z: -92, yaw: 0.5 }, { kind: 'wall', x: -92, z: -108, yaw: 1.3 }, { kind: 'wall', x: -20, z: -158, yaw: 0.1 },
    { kind: 'tower', x: -42, z: -400, yaw: 0.6 }, { kind: 'tower', x: 366, z: 366, yaw: 0.9 },
  ],
  sizes: { house0: [8.4, 6.2, 5.2], house1: [6.2, 5.2, 3.6], wall: [7, 0.6, 2.2], tower: [5.4, 5.4, 9] }, // solid boxes: width, depth, height
  rocks: { bed: 620, gorge: 330, slopes: 520, apart: 1.6, ledges: 150, garden: 300, roadside: 0.2 }, // roadside: boulders a metre of track; ledges: stacked slabs by the cliffs; garden: stones on the track
  palms: { grove: 105, river: 40 },
  sheet: 'assets/textures/wadi-plants.webp', // cells: far palm, acacia, oleander, reeds
  plants: [
    { id: 'oleander', cell: 2, count: 1500, max: 26, size: [1.6, 2.8], shape: 1, where: 'bed' },
  ],
  acacias: { count: 230, size: [0.75, 1.35] },
  // Desert shrubs, from the dunes' picture sheet: green bush, dry grass, dead bush.
  shrubs: { sheet: 'assets/textures/plants.webp', kinds: [
    { id: 'bush', cell: 0, count: 4200, size: [1.3, 3.2], shape: 0.62 }, { id: 'grass', cell: 1, count: 5200, size: [0.6, 1.4], shape: 0.5 }, { id: 'dry', cell: 3, count: 1300, size: [0.7, 1.6], shape: 0.66 } ] },
  // Delivery jobs, in order. pick: stop there and the load goes on; drop: stop there to hand it over.
  goals: [
    { id: 'water-up', kind: 'pick', cargo: 'water', kg: 240, x: 96, z: -48, label: { ar: 'حمّل براميل الماي', en: 'Load the water drums' } },
    { id: 'water', kind: 'drop', cargo: 'water', kg: 240, x: -58, z: -108, label: { ar: 'وصّل الماي للقرية', en: 'Water to the village' } },
    { id: 'dates-up', kind: 'pick', cargo: 'dates', kg: 200, x: -34, z: -120, label: { ar: 'حمّل التمر', en: 'Load the dates' } },
    { id: 'dates', kind: 'drop', cargo: 'dates', kg: 200, x: -54, z: -384, label: { ar: 'وصّل التمر لبرج العقبة', en: 'Dates up to the watchtower' } },
    { id: 'stone-up', kind: 'pick', cargo: 'stone', kg: 320, x: -34, z: -378, label: { ar: 'حمّل الحجر', en: 'Load the cut stone' } },
    { id: 'stone', kind: 'drop', cargo: 'stone', kg: 320, x: -330, z: 146, label: { ar: 'وصّل الحجر للمخيم ورا الوحل', en: 'Stone to the camp across the mud' } },
    { id: 'tools-up', kind: 'pick', cargo: 'tools', kg: 160, x: -346, z: 128, label: { ar: 'حمّل الصناديق', en: 'Load the crates' } },
    { id: 'tools', kind: 'drop', cargo: 'tools', kg: 160, x: 292, z: 330, label: { ar: 'وصّل الصناديق للسيح: الغدير أقصر', en: 'Crates to the open plain: the pool is shorter' } },
    { id: 'camp-up', kind: 'pick', cargo: 'water', kg: 280, x: 276, z: 306, label: { ar: 'حمّل ماي المخيم', en: 'Load water for the camp' } },
    { id: 'camp', kind: 'drop', cargo: 'water', kg: 280, x: 334, z: -272, label: { ar: 'اطلع الهضبة بالماي: طلعتين قويات', en: 'Water up to the plateau: two hard climbs' } },
  ],
  light: { haze: 0.00088, horizon: '#e9d3b8', sun: [-0.66, 0.50, 0.36], strength: 4.3, zenith: [0.055, 0.17, 0.36], sky: [0.27, 0.42, 0.58], fill: '#c6d6ee', bounce: '#d08a58' },
};
