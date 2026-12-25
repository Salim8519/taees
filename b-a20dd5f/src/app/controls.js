// Controls glue for main.js: touch controls placed by the saved layout, the drivetrain panel, dash
// switches, keyboard, settings screen, layout editor and fullscreen button. Applies the driver settings
// (gearbox kind, assists) to the intent, turns gearbox and drivetrain events into short Gulf hints, and
// says when the game must pause (settings or editor open).
import { createTouchControls } from '../input/touch.js';
import { createSwitches } from '../input/switches.js';
import { createKeyboard } from '../input/keyboard.js';
import { createDrivePanel } from '../input/drivePanel.js';
import { setDriver, setGear, setSwitch } from '../input/intent.js';
import { createSettings } from '../ui/settings.js';
import { createLayoutEditor } from '../ui/layoutEditor.js';
import { createFullscreenButton } from '../ui/fullscreen.js';
import { currentLayout } from '../ui/layouts.js';
import { setLang, t } from '../ui/i18n.js';
import { createDash } from './dash.js';
import { bus } from '../core/events.js';

// g: { app, controlsRoot, panels, hud, save, persist, rig, onRelabel, onDebug }
export function createControls(g) {
  const { save, hud } = g;
  const hint = (text, s = 3) => hud.show(text, s);
  const touch = createTouchControls(g.controlsRoot, save);
  const drive = createDrivePanel(g.controlsRoot, hint);
  touch.register('drive', drive.el);
  const switches = createSwitches(g.controlsRoot);
  touch.register('switches', switches.el);
  createKeyboard();
  const dash = createDash({ save, persist: g.persist, openPanel: drive.show });

  // Driver settings to the intent: 'manual' is the manual with the clutch done for the driver.
  function applyDriver() {
    const manual = save.box !== 'auto';
    setDriver({ box: save.box, autoClutch: save.box === 'manual' || (save.box === 'clutch' && save.assists.autoClutch),
      revMatch: manual && save.assists.revMatch, antiStall: save.box === 'manual' || save.assists.antiStall });
    document.getElementById('app').classList.toggle('contrast', !!save.highContrast);
  }
  const placeAll = () => touch.applyLayout(currentLayout(save));
  const relabel = () => { touch.relabel(); switches.relabel(); drive.relabel(); g.onRelabel(); };

  const editor = createLayoutEditor({ app: g.app, root: g.controlsRoot, touch, save, hint,
    onClose: (kept) => { if (kept) g.persist(); placeAll(); } });
  const settings = createSettings(g.app, save, {
    persist: g.persist,
    onClose: () => placeAll(),
    onAction: (key) => {
      if (key === 'customize') { settings.hide(); editor.show(currentLayout(save)); }
      if (key === 'fullscreen') g.panels.fullButton.click();
      if (key === 'debug') g.onDebug();
    },
    onChange: (key) => {
      if (key === 'box') { setGear(save.box === 'auto' ? 1 : 0); applyDriver(); }
      if (key.startsWith('assists') || key === 'highContrast') applyDriver();
      if (key === 'lang') { setLang(save.lang); relabel(); }
      if (key === 'camera') g.rig.setMode(save.camera);
      placeAll();
    },
  });
  createFullscreenButton(g.panels.fullButton, { t, hint, onChange: () => window.dispatchEvent(new Event('game-resize')) });
  bus.on('ui:settings', () => settings.show());
  window.addEventListener('game-resize', () => placeAll());
  window.addEventListener('resize', () => setTimeout(placeAll, 60));
  applyDriver();
  if (save.box !== 'auto') setGear(0); // a manual starts in neutral, or it would stall at once
  placeAll();
  relabel();

  return {
    touch, drive, switches, settings, editor, relabel, placeAll,
    get blocking() { return settings.open || editor.open; },
    leaveGarage: (spec) => dash.leaveGarage(spec),
    setBuild(spec, state) { dash.fit(spec, state); touch.els.nitro.dataset.absent = spec.nitrous.bottleSeconds ? '' : '1'; switches.setBuild(spec); drive.setBuild(spec); placeAll(); },
    event(e) {
      if (e === 'winch-off') setSwitch('winch', false);
    },
    update(dt, state, running) {
      if (running) touch.update(dt, state);
      drive.update(state, dt);
      switches.update();
      dash.watch();
    },
  };
}
