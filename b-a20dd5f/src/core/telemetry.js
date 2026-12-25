// Telemetry ring buffer: last 60 s at 20 samples a second, exported as CSV for tuning.
import { TELEMETRY } from '../config/constants.js';

const COLS = ['t', 'speed_kmh', 'rpm', 'gear', 'throttle', 'brake', 'steer', 'boost', 'engine_c', 'psi', 'pitch_deg', 'slope_deg', 'intake_c', 'crank_nm',
  ...[0, 1, 2, 3].flatMap((i) => [`w${i}_slip`, `w${i}_sink_m`, `w${i}_load_n`])];

export function createTelemetry() {
  const size = TELEMETRY.seconds * TELEMETRY.hz;
  const rows = new Array(size);
  let head = 0, count = 0, acc = 0;
  return {
    sample(state, pitchDeg, dt) {
      acc += dt;
      if (acc < 1 / TELEMETRY.hz) return;
      acc -= 1 / TELEMETRY.hz;
      const w = state.wheels;
      rows[head] = [state.time.toFixed(2), (state.speed * 3.6).toFixed(1), state.rpm | 0, state.gear, state.throttle.toFixed(2),
        state.brake.toFixed(2), state.steer.toFixed(3), state.boost.toFixed(2), state.engineTemp.toFixed(1), state.psi,
        pitchDeg.toFixed(1), state.slope.toFixed(1), state.intakeTemp.toFixed(1), state.crankNm.toFixed(1), ...w.flatMap((x) => [x.slip.toFixed(2), x.sink.toFixed(3), x.load | 0])];
      head = (head + 1) % size;
      count = Math.min(size, count + 1);
    },
    csv() {
      const out = [COLS.join(',')];
      for (let i = 0; i < count; i++) out.push(rows[(head - count + i + size) % size].join(','));
      return out.join('\n');
    },
    download() {
      const blob = new Blob([this.csv()], { type: 'text/csv' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `taees-drive-${new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-')}.csv`;
      document.body.appendChild(a);
      a.click();
      setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
    },
  };
}
