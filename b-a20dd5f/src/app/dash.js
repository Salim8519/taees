// Remembers the dash the driver left (2H/4H/4L range, lockers, turbo map, light bar) across garage rebuilds
// and visits, and says what a newly fitted transfer case can do and where to switch it (L028).
import { setSwitch, switchValue, SWITCHES } from '../input/intent.js';
import { rangesOf, homeRange } from '../sim/transfer.js';
import { t } from '../ui/i18n.js';

const KEYS = Object.keys(SWITCHES).filter((k) => k !== 'winch'); // a rope is never left pulling

// save: the game save; persist(): writes it; openPanel(text): shows the drivetrain panel with a line of help.
export function createDash({ save, persist, openPanel }) {
  let car = null; // whose switches these are
  let known = null; // ranges the car had when the player last drove it
  return {
    // A freshly built car stands parked: it is already in the range the driver left it in.
    fit(spec, state) {
      const ranges = rangesOf(spec);
      if (spec.car !== car) { // another car: its own switches come back as they were left
        car = spec.car; known = null;
        const kept = save.dash?.[car] || {};
        for (const k of KEYS) setSwitch(k, typeof kept[k] === typeof SWITCHES[k] ? kept[k] : SWITCHES[k]);
      }
      if (!ranges.includes(switchValue('range'))) setSwitch('range', homeRange(spec));
      state.range = switchValue('range');
      state.lowRange = state.range === '4L';
      known ||= ranges;
    },
    // The player leaves the garage with this car: tell them about ranges it did not have before.
    leaveGarage(spec) {
      const ranges = rangesOf(spec), fresh = ranges.filter((r) => !known.includes(r));
      known = ranges;
      if (fresh.length) openPanel(t(fresh.includes('2H') ? 'got2H' : 'got4L'));
    },
    // Called every frame: saves a switch the moment it moves.
    watch() {
      if (!car || KEYS.every((k) => save.dash?.[car]?.[k] === switchValue(k))) return;
      (save.dash ||= {})[car] = Object.fromEntries(KEYS.map((k) => [k, switchValue(k)]));
      persist();
    },
  };
}
