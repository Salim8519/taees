// Score body sideslip on the asphalt. A stationary burnout, flight or a spin cannot score.
export function createDrift(rules, best, record) {
  let points = 0, time = 0, gap = 0, angle = 0, combo = 1;
  function bank() {
    const score = Math.floor(points);
    if (score > best) { best = score; record(best); }
    points = time = gap = angle = 0;
    combo = 1;
  }
  return {
    bank,
    get info() { return { points: Math.floor(points), best, combo, angle: Math.round(angle) }; },
    step(state, dt) {
      const speed = Math.hypot(state.speed, state.sideSpeed);
      angle = Math.atan2(Math.abs(state.sideSpeed), state.speed) * 180 / Math.PI;
      if (state.gear > 0 && speed >= rules.minSpeed && angle >= rules.minAngle && angle <= rules.maxAngle
          && state.wheels.filter(w => w.load > 0).length >= 3) {
        time += dt;
        gap = 0;
        combo = Math.min(rules.maxCombo, 1 + Math.floor(time / rules.comboSeconds));
        points += dt * speed * angle / 5 * combo;
      } else if (points) {
        gap += dt;
        if (gap >= rules.chainGap) bank();
      }
    },
  };
}
