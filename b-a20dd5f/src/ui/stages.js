// The showroom previews the selected route. Each link boots only its own terrain.
import { STAGES } from '../data/stages.js';
import { dir, getLang } from './i18n.js';

const paths = {
  dunes: 'M2 18 Q8 8 14 12 T30 15 M3 14 Q8 14 13 8 T29 11 M5 21 H27',
  drift: 'M3 18 L14 5 H19 L10 18 Z M15 18 L24 5 H29 L22 18 Z M3 22 H23',
  wadi: 'M1 17 L10 5 L17 15 M13 9 L19 2 L30 17 M3 20 Q9 16 15 20 T29 20',
};

export function stagePicker(stage) {
  const app = document.getElementById('app');
  const nav = document.createElement('nav');
  nav.className = 'stages';
  const hint = document.createElement('div');
  hint.className = 'stage-hint';
  const actions = document.querySelector('.start-actions');
  actions.prepend(nav, hint);
  const picker = document.createElement('div');
  picker.className = 'picker hidden';
  const box = document.createElement('div');
  const close = document.createElement('button');
  close.onclick = () => hide();
  picker.append(box);
  app.append(picker);

  function links() {
    const lang = getLang();
    nav.dir = hint.dir = dir();
    nav.setAttribute('aria-label', lang === 'ar' ? 'المناطق' : 'Locations');
    nav.replaceChildren();
    for (const s of STAGES) {
      const link = document.createElement('a');
      const url = new URL(location.href);
      url.searchParams.set('stage', s.id);
      link.href = url.href;
      link.dataset.stage = s.id;
      if (s === stage) {
        link.setAttribute('aria-current', 'page');
        link.onclick = e => { e.preventDefault(); hide(); };
      }
      link.innerHTML = `<svg viewBox="0 0 32 24" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" fill="none" aria-hidden="true"><path d="${paths[s.id]}"/></svg>`;
      link.append(document.createTextNode(s.name[lang]));
      nav.append(link);
    }
    hint.textContent = stage.hint[lang];
    close.textContent = lang === 'ar' ? 'كمّل السواقة' : 'Resume';
  }
  function hide() {
    actions.prepend(nav);
    picker.classList.add('hidden');
  }
  links();
  return {
    get open() { return !picker.classList.contains('hidden'); },
    show() {
      links();
      box.replaceChildren(nav, close);
      picker.classList.remove('hidden');
    },
  };
}
