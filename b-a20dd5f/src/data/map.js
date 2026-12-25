// Dune map spec: size, grid, dune shape and the start / goal places. Read by world/dunes.js.
export const MAP = {
  size: 1280,           // metres, square, centred on the origin
  cells: 640,           // physics cells per side (2 m each), 641 samples; a multiple of the drawing block (16)
  wind: { x: -0.89, z: -0.45 }, // sand moves this way (unit vector), away from the sun: steep slip faces lie in shade
  still: { x: 0, z: 76 },       // the great hills start `swell.from` metres from here, clear of the practice line
  dune: {
    period: 102,        // metres between crests along the wind
    windwardDeg: 15, slipDeg: 32,
    minHeight: 9, maxHeight: 18.5,
    sway: 24, swayLength: 58,
    bumps: 0.65,           // low hummocks (m)
    crest: 1.1, cap: 0.9,  // rounding of the crest line (m): lower is sharper, but the 2 m grid must still draw it
  },
  // Outside the first valley the dunes ride on great sand hills, like the real Bidiyah.
  swell: { height: 16, length: 360, from: 66, full: 220, ridge: 40, spacing: 270, sway: 120, small: 0.5 },
  repose: { slope: 0.56, rounds: 60, from: 60 }, // far sand steeper than this slides down (about 32 degrees)
  start: { x: 0, z: 120, heading: 0 },   // heading 0 = facing -z
  trainer: { z0: 95, deg: 15, height: 11, top: 14 }, // the 15 degree practice dune straight ahead
  apron: { flatHalfWidth: 4, shoulder: 27, sway: 7, driftHeight: 0.75 },
  wall: { from: 578, deg: 31, ease: 20 }, // the last dunes climb as a slip face; an unseen wall stops the car at the edge
  // Plants stand in the low ground between dunes, in loose groups. size: [min, max] width in metres;
  // count: tries, most are refused by slope, height or the driving line. Only the ghaf trunk is solid.
  plants: { maxHeight: 9, maxSlope: 0.26, clearLine: 17, clearGoal: 14, kinds: [
    { id: 'abal', cell: 0, count: 3600, size: [1.5, 3.4], shape: 0.58 }, { id: 'tuft', cell: 1, count: 7800, size: [0.6, 1.5], shape: 0.43 },
    { id: 'ghaf', cell: 2, count: 3600, size: [6, 9.5], shape: 0.48, max: 42, apart: 34, maxHeight: 13, maxSlope: 0.32, solid: true }, { id: 'dead', cell: 3, count: 1700, size: [0.8, 2], shape: 0.64 } ] },
  // Tracks other drivers left earlier: [x, z] points of each route.
  oldTracks: [[[9, 158], [13, 126], [24, 96], [30, 62], [18, 24], [-8, -4], [-44, -30], [-78, -52]],
    [[-12, 164], [-20, 132], [-34, 104], [-40, 70], [-58, 38], [-92, 20], [-128, 6]],
    [[30, 150], [96, 128], [168, 150], [236, 118], [300, 150], [372, 120]],
    [[-140, -90], [-190, -150], [-176, -232], [-230, -300], [-300, -330], [-372, -300]],
    [[-40, 190], [-96, 250], [-170, 262], [-240, 330], [-330, 338]]],
  oldStamps: 7000,
  goals: [
    { id: 'trainer', x: 0, z: 46, label: { ar: 'طعس التدريب', en: 'Practice dune' } },
    { id: 'big', x: -94, z: -98, label: { ar: 'الطعس الكبير', en: 'The big dune' } },
    { id: 'west', x: -300, z: -60, label: { ar: 'طعس الغروب', en: 'Sunset dune' } },
    { id: 'north', x: -120, z: -380, label: { ar: 'العرق الشمالي', en: 'North ridge' } },
    { id: 'high', x: 516, z: -176, label: { ar: 'أعلى طعس', en: 'The highest dune' } },
    { id: 'east', x: 400, z: 120, label: { ar: 'رمال الشرق', en: 'East sands' } },
    { id: 'far', x: 60, z: 440, label: { ar: 'آخر الرمال', en: 'The far sands' } },
  ],
};
