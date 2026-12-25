// Tap-to-start: unlocks audio, asks for fullscreen and landscape lock. On a phone held upright that
// cannot lock (iPhone), offers "play without rotating", which turns the game container 90 degrees.
const app = () => document.getElementById('app');
const isPortrait = () => window.innerHeight > window.innerWidth;

export function setRotated(on) {
  app().classList.toggle('rotated', on);
  window.dispatchEvent(new Event('game-resize'));
}

export function waitForStart({ onStart, onEnter }) {
  const go = document.getElementById('go');
  const norotate = document.getElementById('norotate');
  const hint = document.getElementById('rotatehint');
  document.getElementById('loading').classList.add('hidden');
  go.classList.remove('hidden');
  let started = false, playing = false;

  const enterGame = () => {
    if (playing) return;
    playing = true;
    onEnter();
    app().classList.remove('showroom');
    setRotated(isPortrait());
    document.getElementById('start').classList.add('hidden');
  };

  go.addEventListener('click', async () => {
    if (!started) { started = true; onStart(); }
    try {
      const el = document.documentElement;
      if (el.requestFullscreen) await el.requestFullscreen({ navigationUI: 'hide' });
      else if (el.webkitRequestFullscreen) el.webkitRequestFullscreen();
    } catch { /* not allowed: fine */ }
    try { await screen.orientation?.lock?.('landscape'); } catch { /* iPhone and desktop: no lock */ }
    setTimeout(() => {
      if (!isPortrait()) return enterGame();
      hint.classList.remove('hidden');
      norotate.classList.remove('hidden');
      go.classList.add('hidden');
    }, 300);
  });
  norotate.addEventListener('click', enterGame);

  // Turning the phone at any time: landscape plays as is, portrait turns the game container.
  window.addEventListener('resize', () => {
    if (started && !playing && !isPortrait()) enterGame();
    else if (playing) setRotated(isPortrait());
  });
}
