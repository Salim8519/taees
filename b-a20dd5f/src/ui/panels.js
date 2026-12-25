// Small buttons and panels: reset, camera, flip, garage, repair, settings, fullscreen, debug, and the tire
// pressure panel (works only when stopped, or slow with the onboard air part). Emits ui:* events; the game decides what they do.
import { bus } from '../core/events.js';
import { t, dir } from './i18n.js';

function btn(parent, label, css, event) {
  const b = document.createElement('div');
  b.className = 'ctl smallbtn';
  b.textContent = label;
  Object.assign(b.style, css);
  b.addEventListener('pointerdown', (e) => { e.preventDefault(); bus.emit(event); });
  parent.appendChild(b);
  return b;
}

export function createPanels(root) {
  root.innerHTML = '';
  const top = 'max(8px, env(safe-area-inset-top))';
  const reset = btn(root, t('reset'), { left: '10px', top }, 'ui:reset');
  const cam = btn(root, t('cam'), { left: '78px', top }, 'ui:camera');
  const flip = btn(root, t('flip'), { left: '146px', top, background: 'rgba(200,85,61,.7)' }, 'ui:flip');
  flip.classList.add('hidden');
  const garage = btn(root, t('garage'), { left: '146px', top, background: 'rgba(214,140,60,.55)' }, 'ui:garage'); // same spot as flip
  garage.classList.add('hidden');
  // Repair: under the areas button, only when stopped with a damaged engine, gearbox or tyres.
  const repair = btn(root, t('repair'), { right: '108px', top: 'calc(' + top + ' + 106px)', width: '76px', background: 'rgba(70,150,90,.75)' }, 'ui:repair');
  repair.classList.add('hidden');
  // Settings (language, steering and everything else live there) and fullscreen (wired by fullscreen.js).
  const gear = btn(root, '⚙', { right: '68px', top, width: '50px', fontSize: '20px' }, 'ui:settings');
  const full = btn(root, '⛶', { right: '10px', top, width: '50px', fontSize: '20px' }, 'ui:none');
  full.classList.add('fullbtn');

  const areas = btn(root, '', { right: '108px', top: 'calc(' + top + ' + 54px)', width: '76px' }, 'ui:areas');
  areas.classList.add('hidden');
  const air = document.createElement('div');
  air.className = 'panel pill';
  Object.assign(air.style, { left: '10px', top: 'calc(max(8px, env(safe-area-inset-top)) + 52px)' });
  air.innerHTML = '<div class="lbl"><span class="t"></span></div><button data-d="-5">−5</button><button data-d="-1">−</button><span class="psi"></span><button data-d="1">+</button><button data-d="5">+5</button>';
  air.classList.add('air');
  air.querySelectorAll('button').forEach((b) => b.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    bus.emit('ui:psi', Number(b.dataset.d));
  }));
  root.appendChild(air);

  const debug = document.createElement('div');
  debug.className = 'panel pill debug hidden';
  root.appendChild(debug);
  const exportBtn = document.createElement('button');
  exportBtn.textContent = 'CSV';
  exportBtn.addEventListener('pointerdown', (e) => { e.preventDefault(); bus.emit('ui:csv'); });
  const arrowsBtn = document.createElement('button');
  arrowsBtn.textContent = 'forces';
  arrowsBtn.addEventListener('pointerdown', (e) => { e.preventDefault(); bus.emit('ui:forces'); });
  const debugText = document.createElement('div');
  debug.append(debugText, exportBtn, arrowsBtn);

  return {
    fullButton: full,
    relabel() {
      areas.textContent = t('areas');
      reset.textContent = t('reset'); cam.textContent = t('cam'); flip.textContent = t('flip');
      garage.textContent = t('garage'); repair.textContent = t('repair'); gear.title = t('settings');
      air.dir = dir();
      air.querySelector('.lbl .t').textContent = t('airTitle');
    },
    // The pressure panel shows only when stopped (the only time it works), so it never hides the view.
    setPsi(psi, canChange) {
      air.querySelector('.psi').textContent = psi;
      air.classList.toggle('hidden', !canChange);
    },
    showFlip(on) { flip.classList.toggle('hidden', !on); },
    showRepair(on) { repair.classList.toggle('hidden', !on); },
    showGarage(on) { areas.classList.toggle('hidden', !on); garage.classList.toggle('hidden', !on); },
    toggleDebug() { debug.classList.toggle('hidden'); return !debug.classList.contains('hidden'); },
    setDebug(text) { debugText.textContent = text; },
  };
}
