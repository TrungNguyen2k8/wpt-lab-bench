import { CouplingResult, EnvironmentPerturbation, FodType } from '../types/wpt';
import {
  AMBIENT_TEMP_C,
  FERRITE_MU_TEMPCO,
  L_NOMINAL_H,
  N_TURNS,
  R_IN_M,
  R_OUT_M,
} from './constants';

const SEGS_PER_TURN = 12;
const TOTAL_SEGS = N_TURNS * SEGS_PER_TURN; // 180 segments per coil
const H_OFFSET_M = 0.004; // 2 mm half-thickness per coil assembly
const ALPHA_CAL = 1.85; // Thin-filament-to-nominal-coil calibration factor
const L_NOMINAL_UH = L_NOMINAL_H * 1e6; // 24.0 uH

interface SpiralSegments {
  mx: Float64Array;
  my: Float64Array;
  dlx: Float64Array;
  dly: Float64Array;
}

interface NeumannGradient {
  base: number;
  dMdZ: number;
  dMdDx: number;
  dMdTheta: number;
}

/** Pre-discretizes a 15-turn planar Archimedean spiral into 180 straight segments. */
function buildSpiralSegments(): SpiralSegments {
  const mx = new Float64Array(TOTAL_SEGS);
  const my = new Float64Array(TOTAL_SEGS);
  const dlx = new Float64Array(TOTAL_SEGS);
  const dly = new Float64Array(TOTAL_SEGS);

  for (let i = 0; i < TOTAL_SEGS; i++) {
    const t0 = i / TOTAL_SEGS;
    const t1 = (i + 1) / TOTAL_SEGS;

    const r0 = R_IN_M + (R_OUT_M - R_IN_M) * t0;
    const phi0 = 2 * Math.PI * N_TURNS * t0;
    const x0 = r0 * Math.cos(phi0);
    const y0 = r0 * Math.sin(phi0);

    const r1 = R_IN_M + (R_OUT_M - R_IN_M) * t1;
    const phi1 = 2 * Math.PI * N_TURNS * t1;
    const x1 = r1 * Math.cos(phi1);
    const y1 = r1 * Math.sin(phi1);

    mx[i] = 0.5 * (x0 + x1);
    my[i] = 0.5 * (y0 + y1);
    dlx[i] = x1 - x0;
    dly[i] = y1 - y0;
  }

  return { mx, my, dlx, dly };
}

const SPIRAL = buildSpiralSegments();
const neumannMemo = new Map<string, number>();
const gradMemo = new Map<string, NeumannGradient>();

/**
 * Computes air-core mutual inductance (in uH) between two 15-turn planar spirals
 * using the discretized Neumann double-line integral with clearance-preserving tilt height.
 */
export function computeNeumannAirUH(
  zMm: number,
  dxMm: number,
  thetaDeg: number
): number {
  const key = `${zMm.toFixed(3)}|${dxMm.toFixed(3)}|${thetaDeg.toFixed(3)}`;
  const cached = neumannMemo.get(key);
  if (cached !== undefined) {
    return cached;
  }

  const zGapM = zMm / 1000;
  const dxM = dxMm / 1000;
  const thetaRad = (thetaDeg * Math.PI) / 180;
  const ct = Math.cos(thetaRad);
  const st = Math.sin(thetaRad);

  // Clearance-preserving tilt height ensures tilted coils never intersect
  const zCenter = zGapM + H_OFFSET_M + R_OUT_M * Math.sin(Math.abs(thetaRad));

  const { mx, my, dlx, dly } = SPIRAL;
  let sum = 0;

  for (let j = 0; j < TOTAL_SEGS; j++) {
    const rx0 = mx[j];
    const ry0 = my[j];
    const dlx0 = dlx[j];
    const dly0 = dly[j];

    // Rotate Rx around Y-axis by thetaRad and translate by (dxM, 0, zCenter)
    const x2 = rx0 * ct + dxM;
    const y2 = ry0;
    const z2 = -rx0 * st + zCenter;
    const dl2x = dlx0 * ct;
    const dl2y = dly0;

    for (let i = 0; i < TOTAL_SEGS; i++) {
      const dx = mx[i] - x2;
      const dy = my[i] - y2;
      const dz = -z2; // Tx lies in z = 0 plane, dl1z = 0
      const dot = dlx[i] * dl2x + dly[i] * dl2y;
      const dist = Math.sqrt(dx * dx + dy * dy + dz * dz + 1e-10);
      sum += dot / dist;
    }
  }

  // (mu0 / (4 * pi)) = 1e-7 H/m; convert H -> uH with 1e6
  const mAirUH = Math.max(1e-6, 1e-7 * sum * ALPHA_CAL * 1e6);
  neumannMemo.set(key, mAirUH);
  return mAirUH;
}

/**
 * Fast cached Taylor-linearized Neumann evaluation for sub-millimeter 120 FPS
 * environmental bench micro-vibrations without growing the memoization cache.
 */
export function computeNeumannAirPerturbedUH(
  zMm: number,
  dxMm: number,
  thetaDeg: number,
  dZ: number,
  dDx: number,
  dTheta: number
): number {
  if (Math.abs(dZ) < 1e-9 && Math.abs(dDx) < 1e-9 && Math.abs(dTheta) < 1e-9) {
    return computeNeumannAirUH(zMm, dxMm, thetaDeg);
  }

  const key = `${zMm.toFixed(3)}|${dxMm.toFixed(3)}|${thetaDeg.toFixed(3)}`;
  let grad = gradMemo.get(key);
  if (!grad) {
    const epsZ = 0.05;
    const epsDx = 0.05;
    const epsTh = 0.1;
    const base = computeNeumannAirUH(zMm, dxMm, thetaDeg);
    const dMdZ = (computeNeumannAirUH(zMm + epsZ, dxMm, thetaDeg) - base) / epsZ;
    const dMdDx = (computeNeumannAirUH(zMm, dxMm + epsDx, thetaDeg) - base) / epsDx;
    const dMdTheta =
      (computeNeumannAirUH(zMm, dxMm, thetaDeg + epsTh) - base) / epsTh;
    grad = { base, dMdZ, dMdDx, dMdTheta };
    gradMemo.set(key, grad);
  }

  return Math.max(
    1e-6,
    grad.base + grad.dMdZ * dZ + grad.dMdDx * dDx + grad.dMdTheta * dTheta
  );
}

/**
 * Computes full magnetic coupling parameters including analytical MnZn ferrite + Cu
 * backing enhancement (~1.38-1.52x, temperature-dependent permeability), metallic FOD
 * eddy-current shielding / detuning, and optional laboratory environmental perturbations.
 */
export function computeCoupling(
  zMm: number,
  dxMm: number,
  thetaDeg: number,
  ferriteEnabled: boolean,
  fodType: FodType,
  ferriteTempC = AMBIENT_TEMP_C,
  env?: EnvironmentPerturbation
): CouplingResult {
  const mAirUH = env
    ? computeNeumannAirPerturbedUH(
        zMm,
        dxMm,
        thetaDeg,
        env.deltaZMm,
        env.deltaDxMm,
        env.deltaThetaDeg
      )
    : computeNeumannAirUH(zMm, dxMm, thetaDeg);

  // MnZn ferrite permeability temperature coefficient relative to 25 °C
  const clampedDt = Math.max(-20, Math.min(75, ferriteTempC - AMBIENT_TEMP_C));
  const muTemp = 1 + FERRITE_MU_TEMPCO * clampedDt;

  // Analytical MnZn ferrite + Cu backing flux-concentration enhancement factor
  const ferriteFactor = ferriteEnabled
    ? (1.38 + 0.14 * Math.exp(-zMm / 25)) * muTemp
    : 1.0;

  // Metallic FOD eddy-current flux shielding & self-inductance detuning;
  // 'none' and 'acrylic' (dielectric) exert zero magnetic perturbation.
  const zEffMm = Math.max(0.5, zMm + (env?.deltaZMm ?? 0));
  const gFod = Math.exp(-zEffMm / 28);
  let shieldFactor = 1.0;
  let dLUH = 0;
  if (fodType === 'aluminum') {
    shieldFactor = 1 - 0.58 * gFod;
    dLUH = -2.2 * gFod;
  } else if (fodType === 'copper') {
    shieldFactor = 1 - 0.65 * gFod;
    dLUH = -2.6 * gFod;
  }

  const l1EffectiveUH = L_NOMINAL_UH + dLUH;
  const l2EffectiveUH = L_NOMINAL_UH + dLUH;
  const emiFactor = 1 + (env?.emiCouplingFrac ?? 0);
  const mEffectiveUH = Math.max(
    1e-6,
    mAirUH * ferriteFactor * shieldFactor * emiFactor
  );

  const kAir = Math.min(0.999, Math.max(1e-6, mAirUH / L_NOMINAL_UH));
  const kEffective = Math.min(
    0.999,
    Math.max(1e-6, mEffectiveUH / Math.sqrt(l1EffectiveUH * l2EffectiveUH))
  );
  const lAidUH = l1EffectiveUH + l2EffectiveUH + 2 * mEffectiveUH;
  const lOppUH = Math.max(1e-6, l1EffectiveUH + l2EffectiveUH - 2 * mEffectiveUH);

  return {
    mAirUH,
    mEffectiveUH,
    ferriteFactor,
    kAir,
    kEffective,
    l1EffectiveUH,
    l2EffectiveUH,
    lAidUH,
    lOppUH,
  };
}
