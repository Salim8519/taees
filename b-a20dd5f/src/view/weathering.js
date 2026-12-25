// Changes the car's look while it drives: sand dust gathers with distance and the tail lamps brighten
// under braking. The dust is kept while a garage rebuild swaps the car, like a real one.
import { CAR_LOOK } from '../data/carLook.js';

let sandy = 0; // metres of loose ground driven since the page opened

export function dustAt(metres) {
  const D = CAR_LOOK.dust;
  return D.fresh + (D.most - D.fresh) * (1 - Math.exp(-metres / D.metres));
}

export function createWeathering(materials) {
  const looks = materials.map((m) => () => m.userData.look);
  let brake = 0;
  return (dt, state, ground) => {
    if (ground !== 'asphalt') sandy += Math.abs(state.speed) * dt;
    brake += ((state.brake > 0.05 ? 1 : 0) - brake) * Math.min(1, dt * CAR_LOOK.lamps.fade);
    for (const get of looks) {
      const u = get();
      if (!u) continue;
      u.uDust.value = dustAt(sandy);
      if (u.uLamps) u.uLamps.value.y = brake * CAR_LOOK.lamps.brake;
    }
  };
}
