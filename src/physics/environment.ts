import { EnvironmentPerturbation } from '../types/wpt';

export const ZERO_ENVIRONMENT: EnvironmentPerturbation = {
  deltaAmbientC: 0,
  deltaZMm: 0,
  deltaDxMm: 0,
  deltaThetaDeg: 0,
  emiCouplingFrac: 0,
  strayCapFrac: 0,
  convectionFrac: 0,
};

function gaussianRandom(): number {
  let u1 = Math.random();
  while (u1 <= 1e-12) {
    u1 = Math.random();
  }
  const u2 = Math.random();
  return Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
}

function clamp(v: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, v));
}

function stepOU(
  prev: number,
  dtSec: number,
  tauSec: number,
  sigma: number,
  limit: number
): number {
  const safeDt = Math.max(1e-4, Math.min(dtSec, 0.25));
  const decay = Math.exp(-safeDt / tauSec);
  const diffScale = sigma * Math.sqrt(Math.max(0, 1 - decay * decay));
  return clamp(prev * decay + diffScale * gaussianRandom(), -limit, limit);
}

/**
 * Advances continuous-time Ornstein-Uhlenbeck laboratory environment disturbances
 * (tiny bench micro-vibrations, HVAC thermal/convection drift, ambient EMI & humidity).
 * Assumes ideal, zero-error measurement devices.
 */
export function stepEnvironment(
  prev: EnvironmentPerturbation,
  dtSec: number,
  elapsedSec: number
): EnvironmentPerturbation {
  const ouEmi = stepOU(prev.emiCouplingFrac, dtSec, 0.08, 0.00045, 0.0015);
  const mainsPickup = 0.00025 * Math.sin(2 * Math.PI * 60 * elapsedSec);

  return {
    deltaAmbientC: stepOU(prev.deltaAmbientC, dtSec, 4.5, 0.14, 0.40),
    deltaZMm: stepOU(prev.deltaZMm, dtSec, 0.18, 0.015, 0.045),
    deltaDxMm: stepOU(prev.deltaDxMm, dtSec, 0.18, 0.015, 0.045),
    deltaThetaDeg: stepOU(prev.deltaThetaDeg, dtSec, 0.22, 0.022, 0.065),
    emiCouplingFrac: clamp(ouEmi + mainsPickup * 0.25, -0.00175, 0.00175),
    strayCapFrac: stepOU(prev.strayCapFrac, dtSec, 2.0, 0.00018, 0.00055),
    convectionFrac: stepOU(prev.convectionFrac, dtSec, 3.0, 0.012, 0.035),
  };
}
