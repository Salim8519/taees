// Which events from the sim are worth a message over the road, how long each stays (s) and how long the same one then
// rests. rest is far longer than s, or a value that wavers around its limit keeps the message up for good (L041).
// done: the message leaves at once when this is true, because its reason is gone.
import { t } from '../ui/i18n.js';
import { rangesOf } from '../sim/transfer.js';

const TAP = 8, CAR = 40, ONCE = Infinity; // answers to the driver; the car's own warnings; once a session
const n = (s, rest, done) => ({ s, rest, done });
const inGear = (st) => st.gear !== 0;

export const NOTICES = {
  stuck: n(3, CAR, (st) => !st.stuck || st.gear === 0), 'gas-neutral': n(3, TAP, inGear), 'gas-handbrake': n(2.5, TAP),
  'range-wait-stop': n(2.5, TAP, (st) => !st.rangeTarget), 'range-wait-neutral': n(3, TAP, (st) => !st.rangeTarget || !inGear(st)),
  'range-wait-slow': n(2.5, TAP, (st) => !st.rangeTarget), 'range-wait-straight': n(2.5, TAP, (st) => !st.rangeTarget),
  'range-2H': n(1.5, TAP), 'range-4H': n(1.5, TAP), 'range-4L': n(2, TAP), 'locker-wait': n(2.5, CAR), 'locker-front': n(2, CAR),
  grind: n(2, TAP), 'reverse-block': n(2, TAP), stall: n(2.5, TAP, (st) => st.engineOn), 'start-clutch': n(2.5, TAP, (st) => st.engineOn),
  'engine-start': n(1.2, TAP), 'bump-start': n(2, TAP), 'clutch-hot': n(2.5, CAR), 'clutch-worn': n(3, CAR), 'over-rev': n(2.5, TAP),
  flood: n(3, TAP), 'water-high': n(2, CAR), 'winch-on': n(2, TAP), 'winch-stake': n(2.5, TAP), 'winch-off': n(1.5, TAP),
  'engine-heat-1': n(2.5, CAR), 'engine-heat-2': n(2.5, CAR), 'engine-heat-3': n(3, CAR), 'engine-hurt': n(3, CAR), 'engine-blown': n(3, TAP),
  'trans-heat-1': n(2.5, CAR), 'trans-heat-2': n(2.5, CAR), 'trans-heat-3': n(3, CAR), 'trans-hurt': n(3, CAR), 'trans-broken': n(3, TAP),
  bind: n(2.5, ONCE), // the drivetrain panel keeps showing it
};

export function createNotices(hud) {
  return {
    event(e, spec) {
      const m = NOTICES[e];
      if (!m) return;
      const text = e === 'bind' && !rangesOf(spec).includes('2H') ? 'bindTurn' : e; // no 2H to advise on a permanent 4x4
      hud.show(t(text), m.s, { rest: m.rest, done: m.done });
    },
  };
}
