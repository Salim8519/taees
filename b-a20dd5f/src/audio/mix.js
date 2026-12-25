// Recorded engine, intake and ground sound levels from the last physics step.

const unit = v => Math.max(0, Math.min(1, v));

export function drivingMix(state, spec) {
  const load = unit(state.crankNm / 500);
  const rev = unit(state.rpm / spec.engine.redline);
  const overrun = unit(-state.crankNm / 50) * (1 - state.throttle);
  const exhaust = spec.look?.exhaust ?? 1;
  const boost = state.boost * spec.turbo.gain;
  const speed = Math.abs(state.speed);
  let water = 0, mud = 0, weight = 0, soft = 0, left = 0, right = 0;
  for (let i = 0; i < state.wheels.length; i++) {
    const w = state.wheels[i];
    if (!w.grounded) continue;
    weight += w.load;
    water += (w.water || 0) * w.load;
    mud += (w.mud || 0) * w.load * Math.min(1, (Math.abs(w.slipSpeed) + speed) / 5);
    soft += w.load * w.softness;
    // Sand churns under wheelspin, a locked wheel sliding and a sideways drift.
    const churn = Math.hypot(w.slipSpeed, w.lateralSpeed) * w.load * (1 + w.softness);
    if (i % 2) right += churn; else left += churn;
  }
  const loose = soft / Math.max(1, weight);
  const spray = (left + right) / state.staticWeight;
  const stony = state.surface === 'gravel', wet = unit(speed * water / state.staticWeight / 2.5), sticky = unit(mud / state.staticWeight);
  return {
    engine: (0.43 + 0.54 * load + 0.14 * overrun) * exhaust,
    cutoff: 850 + 1300 * rev + 4500 * load + 900 * overrun,
    resonance: 1 + (exhaust - 1) * 9 + 2 * load + overrun * 3,
    // Only the big turbo is heard, as a faint low whistle: a loud one sounds like nitrous (L030).
    spool: spec.turbo.gain > 0.5 ? boost * (0.05 + 0.08 * load) : 0,
    spoolHz: 900 + 700 * rev + 500 * boost,
    scrub: state.surface === 'asphalt' ? unit((spray - 1) / 6) : 0,
    splash: wet, mud: 0.75 * sticky,
    gravel: stony ? 0.6 * Math.sqrt(unit((speed + spray) / 14)) * (1 - wet) * (1 - sticky) * unit(weight / state.staticWeight) : 0,
    roost: state.surface || water > 0 ? 0 : 0.85 * Math.sqrt(spray / (4 + spray)),
    pan: 0.55 * (right - left) / Math.max(1, right + left),
    roll: (stony ? 0.25 : 0.64) * unit(speed / 18) * unit(weight / state.staticWeight) * (1 - 0.38 * loose),
    rollRate: 0.77 + 0.53 * unit(speed / 24) - loose * 0.13,
    wind: 0.78 * unit(speed * speed / 1100),
  };
}

// Blend the tail into the first few milliseconds, then loop from the end
// of that overlap. Keep both channels aligned and avoid a click at the join.
export function smoothLoop(buffer) {
  const length = Math.min(Math.floor(buffer.length / 4), Math.round(buffer.sampleRate * 0.045));
  if (length < 2) return 0;
  for (let ch = 0; ch < buffer.numberOfChannels; ch++) {
    const a = buffer.getChannelData(ch);
    for (let i = 0; i < length; i++) {
      const t = i / (length - 1), j = a.length - length + i;
      a[j] = a[j] * (1 - t) + a[i] * t;
    }
  }
  return length / buffer.sampleRate;
}
