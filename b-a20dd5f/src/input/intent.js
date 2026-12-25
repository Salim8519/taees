// The intent object: the only way to drive a vehicle. Touch, keyboard, the test bot and (later)
// the network all write here. When the bot owns it, player input is ignored.
// Dash switches (garage parts used while driving) are toggles: they stay where the driver left them.
// range is the transfer case lever ('2H' / '4H' / '4L'); the sim engages it when it can.
// Driver settings (gearbox mode and assists) are set from the settings screen.
// gearSel is the manual gear lever (-1 R, 0 N, 1..6); touch and keyboard share it.
export const SWITCHES = { lockRear: true, lockFront: false, lockCentre: false, boostLow: false, range: '4H', lights: false, winch: false };
export const DRIVER = { box: 'auto', autoClutch: true, revMatch: true, antiStall: true };
export const intent = { throttle: 0, brake: 0, steer: 0, nitro: false, handbrake: 0, reverse: false, neutral: false,
  clutch: 0, start: false, gearSel: 1, ...SWITCHES, ...DRIVER };

let owner = 'player';
export const setOwner = (who) => { owner = who; };
export const ownedBy = (who) => owner === who;

// Players combine sources: touch and keyboard each keep their own part, merged every frame.
const parts = { touch: {}, keys: {}, sw: { ...SWITCHES }, driver: { ...DRIVER }, lever: { gearSel: 1 } };
// Flip a dash switch (touch or keyboard). Returns the new value.
export function toggleSwitch(name) {
  parts.sw[name] = !parts.sw[name];
  return parts.sw[name];
}
export function setSwitch(name, value) { parts.sw[name] = value; }
export const switchValue = (name) => parts.sw[name];
export function setDriver(values) { Object.assign(parts.driver, values); }
// The manual lever: one position, moved by touch or keyboard. Returns the position.
export function setGear(n) { parts.lever.gearSel = n; return n; }
export const gearLever = () => parts.lever.gearSel;
export function writePart(source, values) {
  Object.assign(parts[source], values);
}
export function mergePlayerIntent() {
  if (owner !== 'player') return;
  const t = parts.touch, k = parts.keys;
  intent.throttle = Math.max(t.throttle || 0, k.throttle || 0);
  intent.brake = Math.max(t.brake || 0, k.brake || 0);
  intent.clutch = Math.max(t.clutch || 0, k.clutch || 0);
  intent.steer = Math.abs(k.steer || 0) > 0 ? k.steer : t.steer || 0;
  intent.nitro = !!(t.nitro || k.nitro);
  intent.handbrake = Math.max(Number(t.handbrake) || 0, Number(k.handbrake) || 0); // 0..1 (analog lever)
  intent.start = !!(t.start || k.start);
  // Automatic selector: R or N from either the touch lever or the keyboard.
  intent.reverse = !!(t.reverse || k.reverse);
  intent.neutral = !intent.reverse && !!(t.neutral || k.neutral);
  Object.assign(intent, parts.sw, parts.driver, parts.lever);
}
