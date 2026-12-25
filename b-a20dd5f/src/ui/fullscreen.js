// Fullscreen: the real Fullscreen API on the whole page (with the webkit prefix), and landscape lock
// where the browser allows it. The button shows the true state from fullscreenchange, never a guess, so
// leaving with the system gesture or Esc updates it. iPhone Safari has no page fullscreen: the button
// explains Add to Home Screen instead (the home screen app opens without browser bars, safe areas kept).
// After any change the game resizes and the controls are placed again.
const doc = document;
const element = () => doc.fullscreenElement || doc.webkitFullscreenElement || null;
const isIOS = () => /iP(hone|od|ad)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const standalone = () => window.matchMedia?.('(display-mode: standalone)').matches || navigator.standalone === true;

export function fullscreenSupported() {
  const el = doc.documentElement;
  return !!(el.requestFullscreen || el.webkitRequestFullscreen) && (doc.fullscreenEnabled ?? doc.webkitFullscreenEnabled ?? true);
}
export const isFullscreen = () => !!element() || standalone();

export async function enterFullscreen() {
  const el = doc.documentElement;
  try {
    if (el.requestFullscreen) await el.requestFullscreen({ navigationUI: 'hide' });
    else if (el.webkitRequestFullscreen) el.webkitRequestFullscreen();
  } catch { return false; }
  try { await screen.orientation?.lock?.('landscape'); } catch { /* not allowed here: fine */ }
  return !!element();
}

export async function exitFullscreen() {
  try {
    if (doc.exitFullscreen) await doc.exitFullscreen();
    else if (doc.webkitExitFullscreen) doc.webkitExitFullscreen();
  } catch { /* already out */ }
}

// onChange(isOn) after the browser says the state changed; hint(text) for the iPhone explanation.
export function createFullscreenButton(button, { t, hint, onChange }) {
  const show = () => {
    const on = isFullscreen();
    button.classList.toggle('lit', on);
    button.textContent = on ? '⤡' : '⛶';
    button.title = t(on ? 'exitFull' : 'fullscreen');
    button.classList.toggle('hidden', standalone());
  };
  const changed = () => { show(); onChange(isFullscreen()); };
  doc.addEventListener('fullscreenchange', changed);
  doc.addEventListener('webkitfullscreenchange', changed);
  // Orientation changes move the safe areas: let the game re-place everything after the turn settles.
  screen.orientation?.addEventListener?.('change', () => setTimeout(() => onChange(isFullscreen()), 250));
  window.addEventListener('orientationchange', () => setTimeout(() => onChange(isFullscreen()), 250));
  // click, not pointerdown: a touch only counts as a user gesture (needed for fullscreen) when it ends.
  button.addEventListener('pointerdown', (e) => e.stopPropagation());
  button.addEventListener('click', async (e) => {
    e.preventDefault(); e.stopPropagation();
    if (element()) { await exitFullscreen(); return; }
    if (!fullscreenSupported()) { hint(t(isIOS() ? 'iosFull' : 'fullNo'), 6); return; }
    await enterFullscreen();
    show();
  });
  show();
  return { refresh: show };
}
