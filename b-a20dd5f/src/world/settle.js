// Loose sand cannot stand steeper than its angle of repose: slides it down on a height grid until it rests,
// outside a protected circle in the middle (the hand-made practice area).
export function settle(grid, { slope, rounds, from }) {
  const { n, cell, half, heights: h } = grid, most = slope * cell, move = new Float32Array(h.length);
  const free = new Uint8Array(h.length);
  for (let z = 1; z < n - 1; z++) for (let x = 1; x < n - 1; x++) free[z * n + x] = Math.hypot(x * cell - half, z * cell - half) > from ? 1 : 0;
  for (let r = 0; r < rounds; r++) {
    move.fill(0);
    let slid = 0;
    for (let i = n; i < h.length - n; i++) {
      if (!free[i]) continue;
      for (const j of [i + 1, i + n]) {
        if (!free[j]) continue;
        const d = h[i] - h[j], over = Math.abs(d) - most;
        if (over <= 0) continue;
        const m = Math.sign(d) * over * 0.24;
        move[i] -= m; move[j] += m; slid++;
      }
    }
    if (!slid) return;
    for (let i = 0; i < h.length; i++) h[i] += move[i];
  }
}
