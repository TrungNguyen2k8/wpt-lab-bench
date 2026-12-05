import {
  CircuitResult,
  EnvironmentPerturbation,
  ThermalSnapshot,
  WaveformSample,
  WptParams,
} from '../types/wpt';
import {
  ALPHA_AL,
  ALPHA_CU,
  ALPHA_MOSFET_RDS,
  AMBIENT_TEMP_C,
  C_NOMINAL_F,
  CAP_PP_TEMPCO,
  DEFAULT_PARAMS,
  DIODE_VF_TEMPCO_V_PER_K,
  DIODE_VF_V,
  FOD_PLATE_THICKNESS_M,
  MU_0,
  R_DS_ON_OHM,
  RHO_AL_25,
  RHO_CU,
  RHO_CU_25,
  RS_100KHZ_OHM,
  STRAND_DIAM_MM,
  V_OUT_FAILURE_THRESHOLD_V,
} from './constants';
import { computeCoupling } from './neumann';

const WAVEFORM_SAMPLES = 96;
const FHA_ITERATIONS = 15;
const CURRENT_LIMIT_BISECT_ITERS = 30;

// Dowell/Ferreira Litz strand calibration so Rs(100 kHz, 25 °C) = 0.2500 ohm exactly
const ALPHA_CU_25 = ALPHA_CU / (1 + ALPHA_CU * (25 - 20)); // ~0.003854 / K relative to 25 °C
const STRAND_DIAM_M = STRAND_DIAM_MM * 1e-3;

function litzSkinProximityFactor(freqHz: number, rhoCu: number): number {
  const delta = Math.sqrt(rhoCu / (Math.PI * MU_0 * Math.max(freqHz, 1)));
  const u = STRAND_DIAM_M / delta;
  const u3 = u * u * u;
  return 1 + (8.4 * u3 * u) / (1 + 1.65 * u3);
}

const R_DC_25_CAL = RS_100KHZ_OHM / litzSkinProximityFactor(100_000, RHO_CU_25);

/**
 * Computes Litz-wire AC resistance Rs(f, T_coil) using copper resistivity temperature
 * scaling (rho(T) = rho_25 * [1 + alpha * (T - 25)]) and Dowell/Ferreira strand
 * skin + proximity effect factor F_R(d_strand / delta(f, T)).
 */
export function computeCoilRsOhm(
  freqKHz: number,
  coilTempC = AMBIENT_TEMP_C
): number {
  const dT = Math.max(-20, Math.min(130, coilTempC - AMBIENT_TEMP_C));
  const rhoCu = RHO_CU_25 * (1 + ALPHA_CU_25 * dT);
  const fHz = Math.max(freqKHz, 1) * 1000;
  // DC resistance scales directly with rho(T)/rho_25; AC factor F_R uses skin depth at (f, T)
  const rDcT = R_DC_25_CAL * (rhoCu / RHO_CU_25);
  return rDcT * litzSkinProximityFactor(fHz, rhoCu);
}

function slabSurfaceImpedance(
  freqHz: number,
  rho25: number,
  alpha: number,
  tempC: number
): number {
  const dT = Math.max(-20, Math.min(150, tempC - AMBIENT_TEMP_C));
  const rho = rho25 * (1 + alpha * dT);
  const delta = Math.sqrt(rho / (Math.PI * MU_0 * Math.max(freqHz, 1)));
  const xi = (2 * FOD_PLATE_THICKNESS_M) / delta;
  const slabFactor =
    xi > 20
      ? 1.0
      : (Math.sinh(xi) + Math.sin(xi)) /
        Math.max(1e-9, Math.cosh(xi) - Math.cos(xi));
  return (rho / delta) * slabFactor;
}

const R_SURF_AL_REF = slabSurfaceImpedance(100_000, RHO_AL_25, ALPHA_AL, 25);
const R_SURF_CU_REF = slabSurfaceImpedance(100_000, RHO_CU * 1.0238, ALPHA_CU_25, 25);

interface FhaSolution {
  vdcEffective: number;
  iDcSupplyA: number;
  vTxRms: number;
  iTxRms: number;
  iRxRms: number;
  rReflectedOhm: number;
  phaseRad: number;
  phaseDeg: number;
  powerFactor: number;
  vOut: number;
  iOut: number;
  pInDC: number;
  pAC: number;
  pOut: number;
  pCoilLoss: number;
  pMosfetLoss: number;
  pDiodeLoss: number;
  pFodLoss: number;
}

function getFodResistances(
  fodType: WptParams['fodType'],
  freqKHz: number,
  zMm: number,
  fodTempC = AMBIENT_TEMP_C
): { rFod1: number; rFod2: number } {
  if (fodType === 'none' || fodType === 'acrylic') {
    return { rFod1: 0, rFod2: 0 };
  }
  const fHz = Math.max(freqKHz, 1) * 1000;
  const gFod = Math.exp(-zMm / 28);
  if (fodType === 'aluminum') {
    const rSurfRatio =
      slabSurfaceImpedance(fHz, RHO_AL_25, ALPHA_AL, fodTempC) / R_SURF_AL_REF;
    return {
      rFod1: 1.35 * rSurfRatio * gFod,
      rFod2: 0.65 * rSurfRatio * gFod,
    };
  }
  // 'copper'
  const rSurfRatio =
    slabSurfaceImpedance(fHz, RHO_CU_25, ALPHA_CU_25, fodTempC) / R_SURF_CU_REF;
  return {
    rFod1: 1.05 * rSurfRatio * gFod,
    rFod2: 0.50 * rSurfRatio * gFod,
  };
}

function solveFhaAtVdc(
  vdcEff: number,
  params: WptParams,
  w: number,
  mH: number,
  rs: number,
  rFod1: number,
  rFod2: number,
  x1: number,
  x2: number,
  rDsOnOhm: number,
  diodeVfV: number
): FhaSolution {
  const v1 = (Math.SQRT2 / Math.PI) * vdcEff;
  const racLoad = (8 / (Math.PI * Math.PI)) * params.loadOhm;
  const vd1 = ((2 * Math.SQRT2) / Math.PI) * (2 * diodeVfV);
  const wm = w * mH;
  const wmSq = wm * wm;

  let i1 = 0;
  let i2 = 0;
  let rRef = 0;
  let xRef = 0;
  let openCircuitVout = 0;

  if (params.openCircuit) {
    const z1re = rs + rFod1 + rDsOnOhm;
    const z1im = x1;
    i1 = v1 / Math.hypot(z1re, z1im);
    openCircuitVout = Math.max(
      0,
      (Math.PI / (2 * Math.SQRT2)) * (wm * i1) - 2 * diodeVfV
    );
  } else {
    let req = racLoad;
    const rTot2 = rs + rFod2 + racLoad;

    for (let iter = 0; iter < FHA_ITERATIONS; iter++) {
      const z2re = rs + rFod2 + req;
      const z2im = x2;
      const z2sq = z2re * z2re + z2im * z2im;

      rRef = (wmSq * z2re) / z2sq;
      xRef = (-wmSq * z2im) / z2sq;

      const z1re = rs + rFod1 + rDsOnOhm + rRef;
      const z1im = x1 + xRef;
      i1 = v1 / Math.hypot(z1re, z1im);
      const voc2 = wm * i1;

      if (voc2 <= vd1) {
        i2 = 0;
        rRef = 0;
        xRef = 0;
        i1 = v1 / Math.hypot(rs + rFod1 + rDsOnOhm, x1);
        break;
      }

      // Solve ((Rs + rFod2 + RacLoad)*I2 + Vd1)^2 + (X2*I2)^2 = Voc2^2 for I2 > 0
      const a = rTot2 * rTot2 + x2 * x2;
      const b = 2 * rTot2 * vd1;
      const c = vd1 * vd1 - voc2 * voc2;
      const disc = Math.max(0, b * b - 4 * a * c);
      i2 = (-b + Math.sqrt(disc)) / (2 * a);

      req = racLoad + vd1 / Math.max(i2, 1e-9);
    }
  }

  const iOut = params.openCircuit ? 0 : ((2 * Math.SQRT2) / Math.PI) * i2;
  const vOut = params.openCircuit ? openCircuitVout : iOut * params.loadOhm;

  const pCoilLoss = i1 * i1 * rs + i2 * i2 * rs;
  const pFodLoss = i1 * i1 * rFod1 + i2 * i2 * rFod2;
  const pDiodeLoss = params.openCircuit ? 0 : i2 * vd1;
  const pOut = params.openCircuit ? 0 : iOut * vOut;
  const pAC = pCoilLoss + pFodLoss + pDiodeLoss + pOut;

  const freqRatio = params.freqKHz / 100;
  const vdcRatio = vdcEff / 12;
  const pMosfetLoss =
    i1 * i1 * rDsOnOhm +
    0.08 * freqRatio * vdcRatio * vdcRatio +
    0.015 * i1 * freqRatio;

  const pInDC = pAC + pMosfetLoss;
  const iDcSupplyA = vdcEff > 0 ? pInDC / vdcEff : 0;

  const zCoilRe = rs + rFod1 + rRef;
  const zCoilIm = x1 + xRef;
  const vTxRms = i1 * Math.hypot(zCoilRe, zCoilIm);
  const phaseRad = Math.atan2(zCoilIm, zCoilRe);
  const phaseDeg = (phaseRad * 180) / Math.PI;
  const powerFactor = Math.cos(phaseRad);

  return {
    vdcEffective: vdcEff,
    iDcSupplyA,
    vTxRms,
    iTxRms: i1,
    iRxRms: i2,
    rReflectedOhm: rRef,
    phaseRad,
    phaseDeg,
    powerFactor,
    vOut,
    iOut,
    pInDC,
    pAC,
    pOut,
    pCoilLoss,
    pMosfetLoss,
    pDiodeLoss,
    pFodLoss,
  };
}

function buildWaveforms(
  freqKHz: number,
  vTxRms: number,
  iTxRms: number,
  phaseRad: number
): WaveformSample[] {
  const samples: WaveformSample[] = new Array(WAVEFORM_SAMPLES);
  const safeFreqKHz = Math.max(freqKHz, 1);
  const totalUs = 2000 / safeFreqKHz; // 2 periods in microseconds
  const vPeak = vTxRms * Math.SQRT2;
  const iPeak = iTxRms * Math.SQRT2;
  const omegaUs = 2 * Math.PI * (safeFreqKHz * 1e-3); // rad / us

  for (let idx = 0; idx < WAVEFORM_SAMPLES; idx++) {
    const tUs = (idx / (WAVEFORM_SAMPLES - 1)) * totalUs;
    const angle = omegaUs * tUs;
    samples[idx] = {
      tUs,
      vTx: vPeak * Math.sin(angle),
      iTx: iPeak * Math.sin(angle - phaseRad),
    };
  }
  return samples;
}

let cachedReferencePowerW: number | null = null;

/**
 * Returns the nominal reference output power (in W) at DEFAULT_PARAMS, cached lazily.
 */
export function getReferencePowerW(): number {
  if (cachedReferencePowerW === null) {
    cachedReferencePowerW = solveCircuit(DEFAULT_PARAMS, 0).pOut;
  }
  return cachedReferencePowerW;
}

/**
 * Solves the S-S WPT equivalent circuit using First-Harmonic Approximation (FHA),
 * including Dowell/Ferreira temperature-dependent Litz AC resistance, 1D Dodd-Deeds
 * metallic FOD eddy-current losses, temperature-dependent diode Vf(T), MOSFET R_DS(on)(T),
 * polypropylene C(T), and optional laboratory environmental perturbations.
 */
export function solveCircuit(
  params: WptParams,
  pRefW?: number,
  temps?: ThermalSnapshot,
  env?: EnvironmentPerturbation
): CircuitResult {
  const tAmbient = temps?.ambientTempC ?? AMBIENT_TEMP_C + (env?.deltaAmbientC ?? 0);
  const tCoil = temps?.coilTempC ?? tAmbient;
  const tFerrite = temps?.ferriteTempC ?? tAmbient;
  const tMosfet = temps?.mosfetTempC ?? tAmbient;
  const tFod = temps?.fodTempC ?? tAmbient;

  const coupling = computeCoupling(
    params.zMm,
    params.dxMm,
    params.thetaDeg,
    params.ferriteEnabled,
    params.fodType,
    tFerrite,
    env
  );

  const rs = computeCoilRsOhm(params.freqKHz, tCoil);
  const zEffMm = Math.max(0.5, params.zMm + (env?.deltaZMm ?? 0));
  const { rFod1, rFod2 } = getFodResistances(
    params.fodType,
    params.freqKHz,
    zEffMm,
    tFod
  );

  const rDsOnOhm =
    R_DS_ON_OHM * (1 + ALPHA_MOSFET_RDS * Math.max(-20, tMosfet - AMBIENT_TEMP_C));
  const diodeTempC = 0.5 * (tAmbient + tCoil);
  const diodeVfV = Math.max(
    0.16,
    DIODE_VF_V + DIODE_VF_TEMPCO_V_PER_K * (diodeTempC - AMBIENT_TEMP_C)
  );
  const cEff =
    C_NOMINAL_F *
    (1 + CAP_PP_TEMPCO * (tCoil - AMBIENT_TEMP_C)) *
    (1 + (env?.strayCapFrac ?? 0));

  const l1Eff = coupling.l1EffectiveUH * 1e-6;
  const l2Eff = coupling.l2EffectiveUH * 1e-6;
  const lMeanEff = Math.sqrt(l1Eff * l2Eff);
  const f0KHz = 1 / (2 * Math.PI * Math.sqrt(lMeanEff * cEff)) / 1000;

  if (!params.powered || params.vdcSupply <= 0) {
    const refP = pRefW !== undefined ? pRefW : getReferencePowerW();
    return {
      coupling,
      f0KHz,
      rsOhm: rs,
      rReflectedOhm: 0,
      rFodOhm: rFod1,
      vdcEffective: 0,
      iDcSupplyA: 0,
      currentLimited: false,
      vTxRms: 0,
      iTxRms: 0,
      iRxRms: 0,
      phaseDeg: 0,
      powerFactor: 1,
      vOut: 0,
      iOut: 0,
      pInDC: 0,
      pAC: 0,
      pOut: 0,
      pCoilLoss: 0,
      pMosfetLoss: 0,
      pDiodeLoss: 0,
      pFodLoss: 0,
      efficiencyPct: 0,
      lossPct: 100,
      relativeDropPct: refP > 0 ? 100 : 0,
      belowThreshold: true,
      waveforms: buildWaveforms(params.freqKHz, 0, 0, 0),
    };
  }

  const w = 2 * Math.PI * params.freqKHz * 1000;
  const mH = coupling.mEffectiveUH * 1e-6;

  const x1 = params.resonantEnabled ? w * l1Eff - 1 / (w * cEff) : w * l1Eff;
  const x2 = params.resonantEnabled ? w * l2Eff - 1 / (w * cEff) : w * l2Eff;

  let sol = solveFhaAtVdc(
    params.vdcSupply,
    params,
    w,
    mH,
    rs,
    rFod1,
    rFod2,
    x1,
    x2,
    rDsOnOhm,
    diodeVfV
  );
  let currentLimited = false;

  if (sol.iDcSupplyA > params.iLimitA || sol.iTxRms > params.iLimitA) {
    currentLimited = true;
    let lo = 0;
    let hi = params.vdcSupply;

    for (let iter = 0; iter < CURRENT_LIMIT_BISECT_ITERS; iter++) {
      const mid = 0.5 * (lo + hi);
      const probe = solveFhaAtVdc(
        mid,
        params,
        w,
        mH,
        rs,
        rFod1,
        rFod2,
        x1,
        x2,
        rDsOnOhm,
        diodeVfV
      );
      if (probe.iDcSupplyA <= params.iLimitA && probe.iTxRms <= params.iLimitA) {
        lo = mid;
      } else {
        hi = mid;
      }
    }

    sol = solveFhaAtVdc(
      lo,
      params,
      w,
      mH,
      rs,
      rFod1,
      rFod2,
      x1,
      x2,
      rDsOnOhm,
      diodeVfV
    );
  }

  const efficiencyPct = sol.pInDC > 0 ? (sol.pOut / sol.pInDC) * 100 : 0;
  const lossPct = 100 - efficiencyPct;
  const refP = pRefW !== undefined ? pRefW : getReferencePowerW();
  const relativeDropPct = refP > 0 ? ((refP - sol.pOut) / refP) * 100 : 0;
  const belowThreshold = sol.vOut < V_OUT_FAILURE_THRESHOLD_V;

  return {
    coupling,
    f0KHz,
    rsOhm: rs,
    rReflectedOhm: sol.rReflectedOhm,
    rFodOhm: rFod1,
    vdcEffective: sol.vdcEffective,
    iDcSupplyA: sol.iDcSupplyA,
    currentLimited,
    vTxRms: sol.vTxRms,
    iTxRms: sol.iTxRms,
    iRxRms: sol.iRxRms,
    phaseDeg: sol.phaseDeg,
    powerFactor: sol.powerFactor,
    vOut: sol.vOut,
    iOut: sol.iOut,
    pInDC: sol.pInDC,
    pAC: sol.pAC,
    pOut: sol.pOut,
    pCoilLoss: sol.pCoilLoss,
    pMosfetLoss: sol.pMosfetLoss,
    pDiodeLoss: sol.pDiodeLoss,
    pFodLoss: sol.pFodLoss,
    efficiencyPct,
    lossPct,
    relativeDropPct,
    belowThreshold,
    waveforms: buildWaveforms(
      params.freqKHz,
      sol.vTxRms,
      sol.iTxRms,
      sol.phaseRad
    ),
  };
}
