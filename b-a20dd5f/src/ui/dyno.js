// Interactive garage torque chart. Compare the proposed parts to the car at garage entry.
import { getLang } from './i18n.js';

const text = (ar, en) => getLang() === 'ar' ? ar : en;
const round = Math.round;

function advice(spec) {
  const b = spec.build;
  if (!spec.turbo.gain && b.intercooler !== 'stock') return text('بدون تيربو، المبرد يزيد الوزن بس.', 'Without a turbo the intercooler only adds weight.');
  if (b.ecu === 's2' && b.cooling === 'stock') return text('مرحلة ٢ تحمّي المكينة في الطلعات الطويلة. جرّب رديتر أكبر.', 'Stage 2 runs hot on long climbs. Try a larger radiator.');
  if (b.turbo === 'big' && b.intercooler === 'stock') return text('التيربو الكبير يسخّن الهوا. قارن العزم مع المبرد الأمامي.', 'Big turbo heats the charge. Compare torque with the front mount.');
  if (b.cam === 'race' && b.shift === 'tour') return text('جير الخط يبدّل قبل ما تستفيد من كام السباق.', 'Cruise shifts early for a high-rev cam.');
  if (b.size === 'r33' && b.gears === 'long') return text('التواير الكبيرة والنسبة الطويلة تقلّل سحب الطلعة.', 'Tall tyres and long gearing reduce wheel pull.');
  if (b.converter === 'high') return text('انطلاق ٣٢٠٠ يرفع الحرارة مع الانزلاق. تدرّج بالدعسة.', 'High stall adds heat during slip. Ease into the throttle.');
  return text('حرّك المؤشر وقارن العزم قبل وبعد التزويد.', 'Drag to compare torque before and after tuning.');
}

export function showDyno(parent, spec, stats, fitted, cursor) {
  const box = document.createElement('section');
  box.className = 'dyno';
  const title = text('العزم', 'Torque');
  const current = text('التجهيزة', 'Preview'), old = text('المركّب', 'Fitted');
  const line = (points) => points.map(p => `${(p.rpm - min) / span * 320},${75 - 70 * p.torque / peak}`).join(' ');
  const min = stats.dyno[0].rpm;
  const span = Math.max(fitted.dyno.at(-1).rpm, stats.dyno.at(-1).rpm) - min;
  const peak = Math.max(fitted.nm, stats.nm);
  box.innerHTML = `
    <div class="dyno-plot" dir="ltr">
      <svg viewBox="0 0 320 80" preserveAspectRatio="none" aria-hidden="true">
        <path d="M0 25H320 M0 50H320 M0 75H320 M80 0V75 M160 0V75 M240 0V75" stroke="#ffffff20"/>
        <polyline points="${line(stats.dyno)}" fill="none" stroke="#ffba62" stroke-width="3"/>
        <polyline points="${line(fitted.dyno)}" fill="none" stroke="#9bf4ec" stroke-width="1.6" stroke-dasharray="5 4"/>
        <line y1="0" y2="80" stroke="#fff"/>
        <circle r="4" fill="#fff"/>
      </svg>
      <input type="range" aria-label="${title} RPM" min="0" max="${stats.dyno.length - 1}" step="1">
    </div>
    <div class="dyno-data">
      <b>${title} · <bdi class="rev"></bdi></b>
      <div><span class="new">${current} <bdi></bdi></span> · <span class="old">${old} <bdi></bdi></span></div>
      <div class="output"></div>
      <div>${text('أول نقلة بدعسة كاملة', 'Full-throttle 1→2')} ≈ ${stats.shiftKmh} ${text('كم/س', 'km/h')}</div>
      <small>${advice(spec)}</small>
    </div>`;
  const slider = box.querySelector('input');
  slider.value = Math.round((cursor.rpm - min) / (stats.dyno[1].rpm - min));
  slider.style.width = (stats.dyno.at(-1).rpm - min) / span * 100 + '%';
  function read() {
    const i = Number(slider.value), p = stats.dyno[i], prev = fitted.dyno[i];
    cursor.rpm = p.rpm;
    const x = (p.rpm - min) / span * 320;
    box.querySelector('line').setAttribute('transform', `translate(${x} 0)`);
    box.querySelector('circle').setAttribute('cx', x);
    box.querySelector('circle').setAttribute('cy', 75 - 70 * p.torque / peak);
    box.querySelector('.rev').textContent = `${p.rpm} RPM`;
    box.querySelector('.new bdi').textContent = `${round(p.torque)} N·m`;
    box.querySelector('.old bdi').textContent = prev ? `${round(prev.torque)} N·m` : '—';
    box.querySelector('.output').innerHTML = `${round(p.kw * 1.341)} ${text('حصان', 'hp')} · ${text('حرارة السحب', 'Intake')} <bdi dir="ltr">${round(p.intakeC)}°C</bdi>`;
  }
  slider.addEventListener('input', read);
  read();
  parent.appendChild(box);
}
