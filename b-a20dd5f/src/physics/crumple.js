// What a knock does to the car. Its strength is the speed the car lost in a step that wheels, winch and gravity do not
// explain (Rapier's own contact force reads zero here, L042). A hard hit folds the side it lands on (blocks.js): the car
// keeps part of its speed and the touched blocks give way, so the bent metal still meets what it hit. The ground bends the
// hull's points instead (hull.js). Every knock becomes a dent in state.dents, which the picture follows.
import { CRASH as C } from '../data/crash.js';
import { rotate, v3 } from '../sim/vec.js';
import { addDent, dentOf, spread } from '../sim/crash.js';
import { isRock } from './rocks.js';
import { createBlocks, faceOf, FACES } from './blocks.js';

const KMH = 3.6, F = C.fold;

// surface: what the ground is; tarmac is as hard as a wall, stones nearly so.
export function createCrumple(world, body, spec, state, surface) {
  const ground = surface ? 'stones' : 'sand', b = spec.body, blocks = createBlocks(world, body, spec), { solid } = blocks, bent = new Set();
  let known = state.dents, now = 0, folding = null, scraped = null, landing = null;

  function straighten() {
    blocks.straighten();
    for (const p of bent) p.in = null;
    bent.clear();
    known = state.dents; folding = scraped = landing = null;
  }

  // Points of the body that touch a rock, a trunk or a wall now, in car space.
  function touching() {
    const out = [];
    let least = Infinity;
    for (const s of solid) world.contactPairsWith(s.c, (o) => world.contactPair(s.c, o, (m, flipped) => {
      for (let i = 0; i < m.numContacts(); i++) {
        const dist = m.contactDist(i), p = flipped ? m.localContactPoint2(i) : m.localContactPoint1(i);
        if (!p) continue;
        least = Math.min(least, dist);
        out.push({ x: p.x + s.at[0], y: p.y + s.at[1], z: p.z + s.at[2], dist, s, rock: isRock(o) });
      }
    }));
    return out.filter((p) => p.dist < least + 0.04);
  }

  // Lets the touched blocks give way. Returns how far this side has folded in this crash, or 0.
  function fold(lost, k, n, points, before, dt) {
    const face = faceOf(n), f = FACES[face];
    if (!f || !points.some((p) => Math.abs(p[f.axis] - blocks.skin(face)) < f.most + 0.45)) return 0;
    const steel = face === 'front' && points.some((p) => p.s.steel), along = points.map((p) => p[f.along]), lo = Math.min(...along), hi = Math.max(...along);
    if (!blocks.blocks.length && k <= F.decel[0] * dt * 2) return 0; // too soft for any block
    const mine = blocks.of(face), over = mine.filter((s) => { const [a, z] = blocks.range(s, face); return lo < z - 0.02 && hi > a + 0.02; });
    const hold = F.decel[Math.min(3, Math.max(1, over.length)) - 1] * (steel ? F.steel : 1) * dt * 2; // speed taken by one step of folding
    const hit = mine.filter((s) => over.includes(s) || points.some((p) => p.s === s));
    if (!hit.length) return 0;
    const deep = Math.max(...hit.map((s) => s.back[face]));
    if (k > hold && deep < f.most) {
      const give = 1 - hold / k, v = body.linvel(), w = body.angvel(), w0 = before.w;
      body.setLinvel(v3(v.x - lost.x * give, v.y - lost.y * give, v.z - lost.z * give), true);
      body.setAngvel(v3(w.x + (w0.x - w.x) * give, w.y + (w0.y - w.y) * give, w.z + (w0.z - w.z) * give), true);
      const back = Math.min(f.most, deep + (k - hold) * dt), centre = (s) => { const [a, z] = blocks.range(s, face); return (a + z) / 2; };
      for (const s of hit) blocks.give(s, face, back);
      for (const s of mine) blocks.give(s, face, back - F.step * Math.min(...hit.map((o) => Math.round(Math.abs(centre(o) - centre(s)) / 0.55))));
    } else if (!folding) return 0;
    if (folding?.face !== face) folding = { face, from: deep };
    folding.t = now;
    return Math.max(...hit.map((s) => s.back[face])) - folding.from;
  }

  // Trunks, posts and walls stand on the ground: a leaning car meets them with one edge first, but as it folds they press
  // in all the way down. Stretches the touched patch (s) and its middle (at) to match. up: the world's up in car space.
  function standing(s, at, n, deep, up) {
    if (Math.abs(n.y) > 0.6) return;
    const lean = Math.max(0.03, Math.abs(up.x * n.x + up.z * n.z)), top = at.y + s.h, low = Math.max(b.offsetY - b.halfY, Math.min(at.y - s.h, top - deep / lean));
    s.h = (top - low) / 2; at.y = (top + low) / 2;
  }

  // The ground stops the hull over a few steps: one landing, one dent, made when it is over. Returns its km/h so far.
  function landed(kmh, n, points) {
    const more = Math.max(0, kmh - C.rest);
    if (landing && landing.n.x * n.x + landing.n.y * n.y + landing.n.z * n.z < 0.6) finish();
    if (!landing) { if (!more) return 0; landing = { n, kmh: 0, from: now, at: new Map() }; }
    if (more) landing.t = now;
    landing.kmh += more;
    for (const h of points) landing.at.set(h.p, { x: h.x, y: h.y, z: h.z, j: (landing.at.get(h.p)?.j || 0) + h.j });
    return landing.kmh;
  }
  function finish() {
    const { kmh, n, at } = landing, all = [...at.values()], top = Math.max(...all.map((h) => h.j)), S = spread(all.filter((h) => h.j > top * 0.35), n);
    landing = null;
    if (kmh >= C[ground].from) addDent(state, { ...S, n, d: skinOf(kmh, ground, n, S), hurt: Math.min(1, 0.2 + kmh * C[ground].hurt), hard: ground !== 'sand' }, now);
  }
  // The frame under the car is stiff; roof and doors are thin sheet.
  const skinOf = (kmh, kind, n, S) => (n.y > 0.7 && S.at.y < b.offsetY ? Math.min(C.belly, dentOf(kmh, kind)) : Math.min(C[kind].most, dentOf(kmh, kind) * (n.y < -0.5 ? C.thin.roof : Math.abs(n.x) > 0.6 ? C.thin.side : 1)));
  function pushIn(points, n, d) {
    for (const { p } of points) {
      const was = p.in || v3(), deep = Math.max(d, was.x * n.x + was.y * n.y + was.z * n.z);
      p.in = v3(n.x * deep, n.y * deep, n.z * deep); bent.add(p);
    }
  }

  return {
    solid, blocks: blocks.blocks, backOf: blocks.backOf,
    folded: (end) => (end ? blocks.backOf(end < 0 ? 'front' : 'rear') : 0),
    // before: { v, w } ahead of the step; forces: what the sim pushed with; touch: where the hull met the ground (hull.js).
    // Adds dents and events ('crash', 'thud', 'scrape').
    after(before, forces, touch, dt, events) {
      now += dt;
      if (state.dents !== known) straighten(); // repaired in the workshop
      if (folding && now - folding.t > C.again) folding = null;
      if (landing && (now - landing.t > C.landing[0] || now - landing.from > C.landing[1])) finish();
      const m = body.mass(), v = body.linvel(), pull = v3(0, -9.81 * m, 0), g = v3();
      for (const f of forces) { pull.x += f.force.x; pull.y += f.force.y; pull.z += f.force.z; }
      let lost = v3(v.x - before.v.x - pull.x * dt / m, v.y - before.v.y - pull.y * dt / m, v.z - before.v.z - pull.z * dt / m), k = Math.hypot(lost.x, lost.y, lost.z);
      let points = k * KMH > C.touch ? touching() : [], land = false;
      for (const h of touch || []) { g.x += h.push.x / m; g.y += h.push.y / m; g.z += h.push.z / m; }
      const gk = Math.hypot(g.x, g.y, g.z);
      if (gk > k || !points.length) { // the ground's own push is known exactly
        const top = Math.max(0, ...(touch || []).map((h) => h.j));
        lost = g; k = gk; land = true; points = (touch || []).filter((h) => h.j > top * 0.35);
      }
      if (!(k * KMH > C.touch) || !points.length) return;
      const q = body.rotation(), n = rotate({ x: -q.x, y: -q.y, z: -q.z, w: q.w }, v3(lost.x / k, lost.y / k, lost.z / k));
      const kind = land ? ground : 'hard', hard = kind !== 'sand', kmh = land ? landed(k * KMH, n, points) : k * KMH, S = spread(points, n), going = Math.hypot(v.x, v.y, v.z);
      // Skid plates and sills dragging on the ground are ordinary driving.
      const under = land && n.y > 0.7 && S.at.y < b.offsetY;
      if (kmh < C[kind].from) {
        if (hard && !under && going > C.scrape.speed && (!scraped || now - scraped.t > 1 || scraped.path > C.scrape.every)) {
          addDent(state, { at: S.at, n, w: Math.min(S.w, 0.3), h: Math.min(S.h, 0.12), d: 0, hurt: C.scrape.hurt, hard }, now);
          state.crash = { kmh: going * KMH, at: S.at, hard, rock: points[0].rock || land };
          events.push('scrape');
          scraped = { t: now, path: 0 };
        } else if (scraped) scraped.path += going * dt;
        return;
      }
      const folded = land ? 0 : fold(lost, k, n, points, before, dt);
      const skin = skinOf(kmh, kind, n, S), at = { ...(folded && folding.at || S.at) }, first = !state.crash || now - state.crash.t > C.again;
      if (folded) { folding.at ||= { ...at }; if (!points[0].rock) standing(S, at, n, folded, rotate({ x: -q.x, y: -q.y, z: -q.z, w: q.w }, v3(0, 1, 0))); }
      if (land) pushIn(points, n, skin);
      else addDent(state, { at: { ...at }, n, w: S.w, h: S.h, d: Math.max(folded, skin), hurt: Math.min(1, 0.2 + kmh * C[kind].hurt), hard }, now);
      if (first && kmh > C.loud) {
        state.crash = { kmh, at: { ...at }, hard, rock: !!points[0].rock, t: now };
        events.push(hard ? 'crash' : 'thud');
      } else if (state.crash) state.crash.t = now;
    },
  };
}
