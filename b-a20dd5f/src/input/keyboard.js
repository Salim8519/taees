// Keyboard for desktop testing: arrows / WASD drive (down = brake), Shift nitrous, Space handbrake,
// R reset, C camera. Automatic: X R/D, N neutral. Manual: 1-6 gears, 0 neutral, Minus reverse,
// E / F shift up / down, Q clutch (hold), I starter. G range (4H, 4L, 2H), L / K / H rear, front and centre
// lockers, B turbo low/high, J light bar, V winch.
import { writePart, toggleSwitch, setSwitch, switchValue, setGear, gearLever } from './intent.js';
import { bus } from '../core/events.js';

const RANGE_NEXT = { '4H': '4L', '4L': '2H', '2H': '4H' };

export function createKeyboard() {
  const down = new Set();
  let reverse = false, neutral = false;
  const map = () => ({
    throttle: down.has('ArrowUp') || down.has('KeyW') ? 1 : 0,
    brake: down.has('ArrowDown') || down.has('KeyS') ? 1 : 0,
    steer: (down.has('ArrowRight') || down.has('KeyD') ? 1 : 0) - (down.has('ArrowLeft') || down.has('KeyA') ? 1 : 0),
    nitro: down.has('ShiftLeft') || down.has('ShiftRight'),
    handbrake: down.has('Space') ? 1 : 0,
    clutch: down.has('KeyQ') ? 1 : 0,
    start: down.has('KeyI'),
    reverse, neutral,
  });
  window.addEventListener('keydown', (e) => {
    if (e.repeat || e.target?.tagName === 'INPUT') return;
    down.add(e.code);
    if (e.code === 'KeyR') bus.emit('ui:reset');
    if (e.code === 'KeyC') bus.emit('ui:camera');
    if (e.code === 'KeyX') { reverse = !reverse; neutral = false; }
    if (e.code === 'KeyN') { neutral = !neutral; reverse = false; }
    const digit = /^Digit([0-6])$/.exec(e.code);
    if (digit) setGear(Number(digit[1]));
    if (e.code === 'Minus') setGear(-1);
    if (e.code === 'KeyE') setGear(Math.min(6, gearLever() + 1));
    if (e.code === 'KeyF') setGear(Math.max(-1, gearLever() - 1));
    if (e.code === 'KeyG') setSwitch('range', RANGE_NEXT[switchValue('range')] || '4H');
    const sw = { KeyL: 'lockRear', KeyK: 'lockFront', KeyH: 'lockCentre', KeyB: 'boostLow', KeyJ: 'lights', KeyV: 'winch' }[e.code];
    if (sw) toggleSwitch(sw);
    writePart('keys', map());
  });
  window.addEventListener('keyup', (e) => { down.delete(e.code); writePart('keys', map()); });
  window.addEventListener('blur', () => { down.clear(); writePart('keys', map()); });
}
