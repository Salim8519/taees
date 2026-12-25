// Sand: Bekker pressure-sinkage per wheel, wheelspin digging, rolling resistance and grip by pressure.
import { clamp, lerp } from './vec.js';

export const PSI_TO_KPA = 6.894757;

// Ground pressure in Pa for a wheel load fz (N).
export function groundPressure(tire, psi, fz) {
  let p = (psi * PSI_TO_KPA + tire.carcassKpa) * 1000;
  if (fz / p > tire.maxPatch) p = fz / tire.maxPatch;
  return p;
}

export function staticSinkage(sandType, pressurePa) {
  return Math.pow(pressurePa / sandType.k, 1 / sandType.n);
}

// Resistance force (N) for a wheel of width b at static sinkage z (Bekker).
export function resistance(sandType, width, z) {
  const n = sandType.n;
  return (width * sandType.k * Math.pow(Math.max(z, 0), n + 1)) / (n + 1);
}

// Dug-in wheels pay a linear extra on top of the static resistance (see decision D003):
// Bekker on the full dug depth made a stuck car impossible to rock or air down out of the hole.
export const digFactor = (sand, zDig) => 1 + sand.digResistance * zDig;

export function sandGrip(sand, psi, tread = 0) {
  const t = clamp((psi - 15) / 20, 0, 1);
  return lerp(sand.gripAt15psi, sand.gripAt35psi, t) + tread;
}

// Blend soft and firm sand by softness s in [0,1] (1 = soft).
export function sandAt(sand, softness) {
  const s = clamp(softness, 0, 1);
  return { k: lerp(sand.firm.k, sand.soft.k, s), n: lerp(sand.firm.n, sand.soft.n, s) };
}

// Dig depth update: grows with excess wheelspin, decays as the wheel rolls onto fresh sand.
export function updateDig(sand, zDig, slip, surfaceSpeed, groundSpeed, dt) {
  const excess = Math.min(Math.abs(slip), sand.digSlipCap) - sand.digSlipStart;
  const grow = sand.digRate * Math.max(0, excess) * Math.abs(surfaceSpeed);
  const decay = (zDig * Math.abs(groundSpeed)) / sand.digDecayDistance;
  return clamp(zDig + (grow - decay) * dt, 0, sand.maxDig);
}
