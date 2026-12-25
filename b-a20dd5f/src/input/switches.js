// Dash switches: garage parts the driver uses while driving, like the nitrous button. Each shows only
// when its part is fitted: turbo high/low map the winch and the light bar (the range and the lockers live in the
// drivetrain panel, drivePanel.js). A tap flips it; the light on the switch shows its state.
// Placed by the control layout; fades until touched, like the other controls.
import { intent, toggleSwitch } from './intent.js';
import { t } from '../ui/i18n.js';

const LIST = [
  { name: 'boostLow', label: 'swBoost', fitted: (s) => s.turbo.gain > 0 },
  { name: 'winch', label: 'swWinch', fitted: (s) => s.winch?.pull > 0 },
  { name: 'lights', label: 'swLights', fitted: (s) => !!s.look?.lightBar },
];

export function createSwitches(root) {
  const box = document.createElement('div');
  box.className = 'switches';
  root.appendChild(box);
  const items = LIST.map((d) => {
    const b = document.createElement('div');
    b.className = 'ctl sw hidden';
    b.innerHTML = '<i></i><span></span>';
    b.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      toggleSwitch(d.name);
      b.classList.add('on');
      clearTimeout(b.fade);
      b.fade = setTimeout(() => b.classList.remove('on'), 900);
    });
    box.appendChild(b);
    return { d, b, label: b.querySelector('span') };
  });

  return {
    el: box,
    // After a garage rebuild: show the switches whose parts are fitted.
    setBuild(spec) {
      let n = 0;
      for (const it of items) { const on = it.d.fitted(spec); it.b.classList.toggle('hidden', !on); n += on; }
      box.dataset.count = n;
      box.dataset.absent = n ? '' : '1';
      box.classList.toggle('hidden', !n);
    },
    relabel() {
      for (const it of items) it.label.textContent = t(it.d.label);
    },
    update() {
      for (const it of items) {
        const v = intent[it.d.name];
        // The turbo switch lights on the high map; the others light when on.
        const lit = it.d.name === 'boostLow' ? !v : !!v;
        it.b.classList.toggle('lit', lit);
        if (it.d.name === 'boostLow') it.label.textContent = t(v ? 'swBoostLow' : 'swBoost');
      }
    },
  };
}
