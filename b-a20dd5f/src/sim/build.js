// Garage build: applies the chosen parts (src/data/parts.js) to the stock spec and sums the weight.
// Order is fixed (every set, then every add, then every mul) so the result never depends on the
// order of the groups. Each part's weight sits where the part is: it moves the centre of mass (balance,
// rollover) and adds inertia by the parallel-axis rule. Also gives the numbers the garage shows, all
// from the same physics the drive uses (power, top speed against drag and sand, balance, rollover angle).
import { dynoCurve, curveTorque, steadyTorque, RPM_TO_RAD } from './engine.js';
import { gearRatio } from './gearbox.js';
import { groundPressure, staticSinkage, resistance } from './sand.js';
import { SAND } from '../data/sand.js';
import { STOCK_4X4 } from '../data/vehicle.js';
import { GRAVITY, AIR_DENSITY } from '../config/constants.js';

const STOCK_CLEARANCE_CM = 21; // belly to ground of the stock car on 31 inch tires

// Neutral values for fields only parts use, so STOCK_4X4 itself stays the plan's spec (D002).
const EXTRAS = {
  cooling: 1, fan: 5, skid: 1, clearance: 0,
  trans: { limit: 0, toughness: 1, cooler: 0, slipHeat: 1, lossMul: 1 },
  snorkel: false, downforce: 0, winch: { pull: 0, speed: 1 },
  transfer: { low: 0, twoH: false, centre: 'fixed' }, air: { maxKmh: 2 },
  clutch: { capacity: 900, curve: 1.6, heat: 1 },
  look: { paint: null, lift: 0, bumper: false, snorkel: false, winch: '', lightBar: false, basket: false, exhaust: 1, wheelScale: [1, 1] },
};

// The part groups this car can take: its own versions first, without the ones it lacks (D010, D017).
export function groupsFor(car, groups) {
  return Object.fromEntries(Object.entries({ ...groups, ...car.parts }).filter(([id]) => !car.lacks?.includes(id)));
}

export function defaultChoices(groups) {
  const out = {};
  for (const [id, g] of Object.entries(groups)) out[id] = (g.options.find((o) => o.def) || g.options[0]).id;
  return out;
}

// A saved build made safe for this version of the game: every part group present (new groups get
// their default) and nothing kept that no longer exists, so saves survive part updates.
export function cleanChoices(groups, choices) {
  const out = defaultChoices(groups);
  for (const [gid, id] of Object.entries(choices || {})) {
    if (groups[gid]?.options.some((o) => o.id === id)) out[gid] = id;
  }
  return out;
}

export function optionOf(groups, gid, choices) {
  const g = groups[gid];
  return g.options.find((o) => o.id === choices?.[gid]) || g.options.find((o) => o.def) || g.options[0];
}

// Walks a dotted path; creates nothing (a typo in parts data must fail loudly in tests).
function at(obj, path) {
  const keys = path.split('.');
  let o = obj;
  for (let i = 0; i < keys.length - 1; i++) {
    o = o[keys[i]];
    if (!o || typeof o !== 'object') throw new Error(`parts: no ${path}`);
  }
  return [o, keys[keys.length - 1]];
}

export function buildSpec(stock, allGroups, choices = {}) {
  const groups = groupsFor(stock, allGroups);
  const { parts, ...base } = stock, s = structuredClone(base);
  for (const [k, v] of Object.entries(structuredClone(EXTRAS))) s[k] = typeof v === 'object' ? { ...v, ...(s[k] || {}) } : (s[k] ?? v);
  s.engine.torqueScale ??= 1; s.engine.heat ??= 1;
  s.tire.rollMul ??= 1; s.tire.digMul ??= 1; s.tire.compound ??= 'at';
  const picked = Object.keys(groups).map((gid) => optionOf(groups, gid, choices));
  for (const op of ['set', 'add', 'mul']) {
    for (const o of picked) {
      for (const [path, v] of Object.entries(o[op] || {})) {
        const [obj, key] = at(s, path);
        if (op !== 'set' && typeof obj[key] !== 'number') throw new Error(`parts: ${path} is not a number`);
        obj[key] = op === 'set' ? structuredClone(v) : op === 'add' ? obj[key] + v : obj[key] * v;
      }
    }
  }
  placeMass(s, stock, picked);
  s.dragArea += picked.reduce((t, o) => t + (o.drag || 0), 0);
  s.look.wheelScale = [s.wheel.width / STOCK_4X4.wheel.width, s.wheel.radius / STOCK_4X4.wheel.radius];
  s.id = 'garage';
  s.car = stock.id;
  s.build = Object.fromEntries(Object.keys(groups).map((gid, i) => [gid, picked[i].id]));
  if (stock.id !== STOCK_4X4.id) s.build.car = stock.id; // the first car's saved times keep their old keys
  return s;
}

// Part places are written for the first car, from its centre of mass. On another car they keep their place
// between the axles, or their distance past an axle, and their height over the ground.
const frontOf = (c) => -c.wheelbase * (1 - c.frontWeight);
export function placeOn(car, [x, y, z]) {
  const A = STOCK_4X4, a = frontOf(A), b = frontOf(car), k = (z - a) / A.wheelbase;
  const to = k < 0 ? b + z - a : k > 1 ? b + car.wheelbase + z - a - A.wheelbase : b + k * car.wheelbase;
  return [x * car.track / A.track, y + A.comHeight - car.comHeight, to];
}

// Point masses of the parts (kg spread over its at points), in stock centre-of-mass coordinates.
function partMasses(stock, picked) {
  const out = [];
  for (const o of picked) {
    if (!o.kg) continue;
    const pts = Array.isArray(o.at?.[0]) ? o.at : [o.at || [0, 0, 0]];
    for (const p of pts) out.push({ m: o.kg / pts.length, p: placeOn(stock, p) });
  }
  return out;
}

// New mass, centre of mass and inertia; the body box, solid part boxes and the wheel layout (through
// comHeight and frontWeight) all move with the centre of mass, so the car's shape stays where it was.
function placeMass(s, stock, picked) {
  const pts = partMasses(stock, picked);
  const M = stock.mass + pts.reduce((t, q) => t + q.m, 0);
  const c = [0, 1, 2].map((k) => pts.reduce((t, q) => t + q.m * q.p[k], 0) / M);
  const I = { ...stock.inertia };
  for (const { m, p: [x, y, z] } of pts) { I.x += m * (y * y + z * z); I.y += m * (x * x + z * z); I.z += m * (x * x + y * y); }
  I.x -= M * (c[1] ** 2 + c[2] ** 2); I.y -= M * (c[0] ** 2 + c[2] ** 2); I.z -= M * (c[0] ** 2 + c[1] ** 2);
  s.mass = M;
  s.inertia = I;
  s.comShift = c;
  s.comHeight += c[1];
  const toFront = s.wheelbase * (1 - s.frontWeight) + c[2]; // forward is -z
  s.frontWeight = 1 - toFront / s.wheelbase;
  s.body = { ...s.body, offsetY: s.body.offsetY - c[1], offsetZ: (s.body.offsetZ || 0) - c[2] };
  s.boxes = picked.filter((o) => o.box).map((o) => ({ half: o.box.half, at: placeOn(stock, o.box.at).map((v, k) => v - c[k]) }));
}

// Top speed on firm sand at 35 psi: the highest speed where some gear's wheel force (with full boost)
// still beats air drag plus tire and sand resistance, and the engine is under the redline.
export function topSpeed(spec, sand = SAND) {
  const r = spec.wheel.radius, fz = (spec.mass * GRAVITY) / 4;
  const z = staticSinkage(sand.firm, groundPressure(spec.tire, 35, fz));
  const roll = 4 * resistance(sand.firm, spec.wheel.width, z) + spec.mass * GRAVITY * sand.rollingCoeff * (spec.tire.rollMul ?? 1);
  let best = 0;
  for (let v = 1; v < 90; v += 0.25) {
    const drag = 0.5 * AIR_DENSITY * spec.dragArea * v * v + roll;
    for (let g = 1; g <= spec.gearbox.ratios.length; g++) {
      const ratio = gearRatio(spec.gearbox, g);
      const rpm = (v / r) * ratio / RPM_TO_RAD;
      if (rpm > spec.engine.redline || rpm < spec.engine.idle) continue;
      const t = steadyTorque(spec, rpm, v);
      if ((t * ratio * spec.gearbox.efficiency) / r > drag) { best = v; break; }
    }
  }
  return best * 3.6;
}

// Short key for a build (best times are kept per build so the owner can compare before and after).
export function buildKey(build) {
  // Keep older saved times discoverable when the new settings are left stock.
  const added = ['cam', 'intercooler', 'shift', 'converter', 'fans', 'transType', 'fluid', 'transCooler', 'clutch', 'snorkel', 'winch', 'bed', 'spoiler', 'sway'];
  return Object.keys(build).filter(k => !added.includes(k) || !['stock', 'none'].includes(build[k])).sort().map((k) => `${k}:${build[k]}`).join(',');
}

// Numbers for the garage: peak horsepower and torque (with turbo boost), weight, hp per tonne.
export function buildStats(spec) {
  const dyno = dynoCurve(spec);
  const kw = Math.max(...dyno.map((d) => d.kw));
  const nm = Math.max(...dyno.map((d) => d.torque));
  const hp = kw * 1.341;
  return {
    dyno,
    shiftKmh: Math.round(spec.engine.redline * spec.gearbox.upshiftAt * RPM_TO_RAD * spec.wheel.radius * 3.6 / gearRatio(spec.gearbox, 1)),
    hp: Math.round(hp), nm: Math.round(nm), kg: Math.round(spec.mass),
    hpPerTon: Math.round((hp / spec.mass) * 1000), nitro: spec.nitrous.bottleSeconds,
    low: !!spec.transfer.low, liftCm: Math.round(spec.look.lift * 100),
    idleNm: Math.round(curveTorque(spec.engine, spec.engine.idle)),
    topKmh: Math.round(topSpeed(spec)),
    frontPct: Math.round(spec.frontWeight * 100),
    rollDeg: Math.round((Math.atan(spec.track / 2 / spec.comHeight) * 180) / Math.PI), // tips on a side slope this steep
    clearanceCm: Math.round(STOCK_CLEARANCE_CM + (spec.clearance || 0) * 100),
  };
}
