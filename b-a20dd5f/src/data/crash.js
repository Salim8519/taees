// Crash damage numbers (D017): how hard a knock must be, how far the body folds and what breaks off. Speeds are km/h lost
// in one physics step, lengths are metres. Damage is look only: it never changes the engine, the grip or the steering.
export const CRASH = {
  touch: 0.3,                          // a weaker touch is not even looked at (ordinary driving without contact reads under 0.2)
  hard: { from: 4, dent: 0.0042, most: 0.2, hurt: 0.028 },    // rock, trunk, wall: first mark, dent per km/h, deepest without folding, scratches per km/h
  stones: { from: 5, dent: 0.0085, most: 0.24, hurt: 0.03 },  // landing or rolling on tarmac, gravel and rock (km/h of the whole landing)
  sand: { from: 8, dent: 0.0048, most: 0.18, hurt: 0.014 },   // sand gives way itself: it bends the body but hardly scratches
  rest: 0.7,                           // km/h per step the ground takes from a car that only lies there
  landing: [0.07, 0.25],               // s: a landing is over after this long without a new push, and at the latest
  thin: { roof: 1.8, side: 1.4 },      // roof and doors bend this much more than nose and tail
  belly: 0.02,                         // the frame under the car is stiff
  // Every side folds (blocks.js): each block gives way at its own pace while the car is still moving. length: nose and tail;
  // most, side, roof: deepest fold of the ends, the flanks and the roof; decel: m/s2 for 1, 2 or 3 blocks hit; steel: bumper;
  // step: most two neighbours may differ; thick: blocks of flank and roof; above: flank blocks start this far over the belly; slant: the roof is narrower; square: how straight a hit must be.
  fold: { length: 0.62, most: 0.5, side: 0.36, roof: 0.3, decel: [80, 95, 110], steel: 1.35, step: 0.22, thick: 0.5, thickRoof: 0.34, above: 0.04, slant: 0.2, square: 0.62 },
  again: 0.3,                          // s: knocks closer than this at one spot are one crash
  near: 0.45,                          // m: how close a new knock must be to join the last one
  scrape: { speed: 2.5, every: 0.22, hurt: 0.5 }, // dragging along rock: m/s, metres between marks, how deep the paint goes
  max: 48,                             // marks kept on one car
  loud: 6,                             // km/h: makes a sound and throws bits
};

// How the visible skin follows a knock (src/view/dentField.js).
export const DENT = {
  most: { end: 0.5, side: 0.36, roof: 0.3 }, // deepest one dent is drawn: the same as the solid body folds
  total: { end: 0.62, side: 0.42, roof: 0.34 }, // and all dents at one place together
  least: { w: 0.1, h: 0.08, share: 0.5 }, skin: 0.4, // a corner is no needle: half sizes at least this, plus a share of the depth; the drawn skin may lie this far inside the solid box
  reach: 0.26, reachMore: 0.75,        // straight sheet around the thing that hit: base, plus per metre of depth
  zone: { end: 0.85, side: 0.5, roof: 0.45 }, zoneMore: 0.95, // how deep behind the skin things move
  facet: 0.034, facetShare: 0.2,       // flat faces between the folds: most they stand out (m), share of the depth
  fold: 0.3, foldLength: 0.24,         // accordion behind a hit nose: share of the depth, metres from fold to fold
  buckle: 0.62, sag: 0.3, skew: 0.3, sill: 0.12, // shares of the depth: bonnet up, bumper down, nose sideways, sill and window line
  base: 0.17, baseExtra: 11000,        // a spare finer copy of the body is made at the start, used from the first dent on
  edge: 0.058, passes: 4, extra: 15000, // panels are cut into pieces this small where they bend; most triangles added to a car
  lean: { per: 0.9, most: 0.15 },      // a wheel near the hit leans (rad per metre its place moved), look only
  mirror: 0.16, mirrorHurt: 0.3,       // a mirror breaks off when its door moved this far, or was scraped this hard
  bumper: 0.2,                         // the pickup's chrome bumper falls at this depth
};
