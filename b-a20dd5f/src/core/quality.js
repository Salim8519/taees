// Frame-time watcher: measures the first 3 s and lowers the pixel ratio in small steps while
// frames stay slow, so weaker phones keep a playable frame rate.
import { QUALITY } from '../config/constants.js';

export function createQuality(apply) {
  let dpr = Math.min(window.devicePixelRatio || 1, QUALITY.maxPixelRatio);
  let slowFor = 0, avg = 16, frames = 0;
  apply(dpr);
  return {
    get dpr() { return dpr; },
    get avgMs() { return avg; },
    frame(ms) {
      frames++;
      avg += (ms - avg) * 0.05;
      if (frames < 30) return;
      slowFor = avg > QUALITY.slowFrameMs ? slowFor + ms / 1000 : 0;
      if (slowFor > QUALITY.slowSeconds && dpr > QUALITY.minPixelRatio) {
        dpr = Math.max(QUALITY.minPixelRatio, +(dpr - QUALITY.step).toFixed(2));
        slowFor = 0;
        apply(dpr);
      }
    },
  };
}
