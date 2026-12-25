// Cuts the triangles of a mesh smaller where a dent will bend them: a door is two big triangles, and two triangles cannot
// show a dent. An edge is cut by its own length and place only, so neighbours always agree and no gap opens.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.187.0/build/three.module.js';

// near(x, y, z): is this place going to bend. most: how many triangles may be added. Returns how many were.
export function refine(geo, near, edge, passes, most) {
  const names = Object.keys(geo.attributes), src = names.map((k) => geo.attributes[k]), n0 = src[0].count;
  let idx = geo.index ? Array.from(geo.index.array) : Array.from({ length: n0 }, (_, i) => i);
  const first = idx.length / 3, pos = Array.from(geo.attributes.position.array), more = src.map(() => []); // values of the new points
  const get = (s, v, c) => (v < n0 ? src[s].array[v * src[s].itemSize + c] : more[s][(v - n0) * src[s].itemSize + c]);
  let count = n0, added = 0;
  for (let pass = 0; pass < passes && added < most; pass++) {
    const cut = new Map(), out = [];
    const middle = (a, b) => {
      const A = a * 3, B = b * 3, dx = pos[A] - pos[B], dy = pos[A + 1] - pos[B + 1], dz = pos[A + 2] - pos[B + 2];
      if (dx * dx + dy * dy + dz * dz <= edge * edge) return -1; // most edges stop here, so ask this first
      const x = (pos[A] + pos[B]) / 2, y = (pos[A + 1] + pos[B + 1]) / 2, z = (pos[A + 2] + pos[B + 2]) / 2;
      if (!near(x, y, z)) return -1;
      const key = a < b ? a * 4194304 + b : b * 4194304 + a;
      let m = cut.get(key);
      if (m !== undefined) return m;
      m = count++;
      pos.push(x, y, z);
      for (let s = 0; s < src.length; s++) for (let c = 0; c < src[s].itemSize; c++) more[s].push((get(s, a, c) + get(s, b, c)) / 2);
      cut.set(key, m);
      return m;
    };
    for (let i = 0; i < idx.length; i += 3) {
      const a = idx[i], b = idx[i + 1], c = idx[i + 2], ab = middle(a, b), bc = middle(b, c), ca = middle(c, a), cuts = (ab >= 0) + (bc >= 0) + (ca >= 0);
      if (!cuts) out.push(a, b, c);
      else if (cuts === 3) out.push(a, ab, ca, ab, b, bc, ca, bc, c, ab, bc, ca);
      else if (cuts === 1) { if (ab >= 0) out.push(a, ab, c, ab, b, c); else if (bc >= 0) out.push(a, b, bc, a, bc, c); else out.push(a, b, ca, ca, b, c); }
      else if (ab < 0) out.push(c, ca, bc, a, b, bc, a, bc, ca);
      else if (bc < 0) out.push(a, ab, ca, ab, b, c, ab, c, ca);
      else out.push(b, bc, ab, a, ab, bc, a, bc, c);
    }
    added += (out.length - idx.length) / 3;
    if (out.length === idx.length) break;
    idx = out;
  }
  if (idx.length / 3 === first) return 0;
  names.forEach((name, s) => {
    const A = src[s], arr = new A.array.constructor(count * A.itemSize);
    arr.set(A.array); arr.set(more[s], n0 * A.itemSize);
    geo.setAttribute(name, new THREE.BufferAttribute(arr, A.itemSize, A.normalized));
  });
  geo.setIndex(new THREE.BufferAttribute(count < 65536 ? new Uint16Array(idx) : new Uint32Array(idx), 1));
  return idx.length / 3 - first;
}

// Takes the triangles whose three points lie `within` (places on the unbent car) out of a mesh. Returns them, or null.
export function cutOut(geo, within) {
  const P = geo.attributes.position, M = geo.attributes.moved, idx = geo.index ? geo.index.array : Uint32Array.from({ length: P.count }, (_, i) => i);
  const is = new Uint8Array(P.count), keep = [], out = [];
  for (let i = 0; i < P.count; i++) is[i] = within(P.getX(i) - (M?.getX(i) || 0), P.getY(i) - (M?.getY(i) || 0), P.getZ(i) - (M?.getZ(i) || 0)) ? 1 : 0;
  for (let i = 0; i < idx.length; i += 3) (is[idx[i]] && is[idx[i + 1]] && is[idx[i + 2]] ? out : keep).push(idx[i], idx[i + 1], idx[i + 2]);
  if (!out.length) return null;
  geo.setIndex(new THREE.BufferAttribute(P.count < 65536 ? new Uint16Array(keep) : new Uint32Array(keep), 1));
  const piece = new THREE.BufferGeometry(), at = new Map(), order = [];
  const index = out.map((v) => { if (!at.has(v)) { at.set(v, order.length); order.push(v); } return at.get(v); });
  for (const [name, a] of Object.entries(geo.attributes)) {
    const arr = new a.array.constructor(order.length * a.itemSize);
    order.forEach((v, i) => arr.set(a.array.subarray(v * a.itemSize, (v + 1) * a.itemSize), i * a.itemSize));
    piece.setAttribute(name, new THREE.BufferAttribute(arr, a.itemSize, a.normalized));
  }
  piece.setIndex(index);
  return piece;
}
