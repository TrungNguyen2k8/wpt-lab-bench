import {
  BoundaryResult,
  Exp1Point,
  Exp1Result,
  Exp2Point,
  Exp3AngularPoint,
  Exp3LateralPoint,
  Exp3Result,
  Exp4Point,
  Exp5CombinedRow,
  Exp5Result,
  Exp6Result,
  FodType,
  ThermalScenarioResult,
  WptParams,
} from '../types/wpt';
import { DEFAULT_PARAMS, V_OUT_FAILURE_THRESHOLD_V } from './constants';
import { getReferencePowerW, solveCircuit } from './circuit';
import { computeSteadyStateThermal, runThermalSimulation } from './thermal';

const EXP1_LOADS_OHM = [
  1, 2, 3, 5, 7, 10, 15, 20, 30, 40, 50, 75, 100, 150, 200, 300, 400, 500,
];

const EXP2_Z_MM = [
  2, 3, 4, 5, 6, 7, 8, 9, 10, 12, 14, 16, 18, 20, 22, 25, 28, 30, 35, 40, 45,
  50, 55, 60,
];

const EXP3_DX_MM = [
  0, 2.5, 5, 7.5, 10, 12.5, 15, 17.5, 20, 22.5, 25, 27.5, 30, 32.5, 35,
];

const EXP3_THETA_DEG = [0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55, 60];

const BOUNDARY_BISECT_ITERS = 28;

/** Experiment 1: Operating condition & load sweep (1..500 ohm) + 4-way 20-ohm comparison. */
export function runExp1OperatingCondition(): Exp1Result {
  const pRef = getReferencePowerW();

  const points: Exp1Point[] = EXP1_LOADS_OHM.map((loadOhm) => {
    const resFerrite = solveCircuit(
      { ...DEFAULT_PARAMS, loadOhm, resonantEnabled: true, ferriteEnabled: true },
      pRef
    );
    const resAir = solveCircuit(
      { ...DEFAULT_PARAMS, loadOhm, resonantEnabled: true, ferriteEnabled: false },
      pRef
    );
    const uncompFerrite = solveCircuit(
      {
        ...DEFAULT_PARAMS,
        loadOhm,
        resonantEnabled: false,
        ferriteEnabled: true,
      },
      pRef
    );

    return {
      loadOhm,
      etaResFerrite: resFerrite.efficiencyPct,
      etaResAir: resAir.efficiencyPct,
      etaUncompFerrite: uncompFerrite.efficiencyPct,
      pOutResFerrite: resFerrite.pOut,
      pOutResAir: resAir.pOut,
      pOutUncompFerrite: uncompFerrite.pOut,
      vOutResFerrite: resFerrite.vOut,
      vOutResAir: resAir.vOut,
      vOutUncompFerrite: uncompFerrite.vOut,
    };
  });

  const configs: { condition: string; resonant: boolean; ferrite: boolean }[] = [
    { condition: 'S-S Resonant + Ferrite', resonant: true, ferrite: true },
    { condition: 'S-S Resonant + Air-Core', resonant: true, ferrite: false },
    { condition: 'Uncompensated + Ferrite', resonant: false, ferrite: true },
    { condition: 'Uncompensated + Air-Core', resonant: false, ferrite: false },
  ];

  const referenceComparison = configs.map(({ condition, resonant, ferrite }) => {
    const c = solveCircuit(
      {
        ...DEFAULT_PARAMS,
        loadOhm: 20,
        resonantEnabled: resonant,
        ferriteEnabled: ferrite,
      },
      pRef
    );
    return {
      condition,
      resonant,
      ferrite,
      mUH: c.coupling.mEffectiveUH,
      k: c.coupling.kEffective,
      vOut: c.vOut,
      pInDC: c.pInDC,
      pAC: c.pAC,
      pOut: c.pOut,
      efficiencyPct: c.efficiencyPct,
      lossPct: c.lossPct,
    };
  });

  return { points, referenceComparison };
}

/** Experiment 2: Axial gap sweep (2..60 mm, 24 points), ferrite vs air-core. */
export function runExp2AxialSweep(): Exp2Point[] {
  const pRef = getReferencePowerW();

  return EXP2_Z_MM.map((zMm) => {
    const fer = solveCircuit(
      { ...DEFAULT_PARAMS, zMm, ferriteEnabled: true },
      pRef
    );
    const air = solveCircuit(
      { ...DEFAULT_PARAMS, zMm, ferriteEnabled: false },
      pRef
    );

    return {
      zMm,
      mAirUH: air.coupling.mAirUH,
      mFerriteUH: fer.coupling.mEffectiveUH,
      kAir: air.coupling.kEffective,
      kFerrite: fer.coupling.kEffective,
      vOutFerrite: fer.vOut,
      vOutAir: air.vOut,
      pOutFerrite: fer.pOut,
      pOutAir: air.pOut,
      pInDCFerrite: fer.pInDC,
      pACFerrite: fer.pAC,
      etaFerrite: fer.efficiencyPct,
      etaAir: air.efficiencyPct,
      lossPctFerrite: fer.lossPct,
      dPFerritePct: fer.relativeDropPct,
    };
  });
}

/** Experiment 3: Lateral (0..35 mm) and angular (0..60 deg) misalignment sweeps at z = 10 mm. */
export function runExp3MisalignmentSweep(): Exp3Result {
  const pRef = getReferencePowerW();

  const lateral: Exp3LateralPoint[] = EXP3_DX_MM.map((dxMm) => {
    const c = solveCircuit({ ...DEFAULT_PARAMS, dxMm }, pRef);
    return {
      dxMm,
      mUH: c.coupling.mEffectiveUH,
      k: c.coupling.kEffective,
      vOut: c.vOut,
      pInDC: c.pInDC,
      pAC: c.pAC,
      pOut: c.pOut,
      etaPct: c.efficiencyPct,
      dPPct: c.relativeDropPct,
    };
  });

  const angular: Exp3AngularPoint[] = EXP3_THETA_DEG.map((thetaDeg) => {
    const c = solveCircuit({ ...DEFAULT_PARAMS, thetaDeg }, pRef);
    return {
      thetaDeg,
      mUH: c.coupling.mEffectiveUH,
      k: c.coupling.kEffective,
      vOut: c.vOut,
      pInDC: c.pInDC,
      pAC: c.pAC,
      pOut: c.pOut,
      etaPct: c.efficiencyPct,
      dPPct: c.relativeDropPct,
    };
  });

  return { lateral, angular };
}

/** Experiment 4: 29-point frequency sweep (40..180 kHz, 5 kHz step), S-S vs Uncompensated. */
export function runExp4FrequencySweep(): Exp4Point[] {
  const pRef = getReferencePowerW();
  const points: Exp4Point[] = [];

  for (let freqKHz = 40; freqKHz <= 180; freqKHz += 5) {
    const ss = solveCircuit(
      { ...DEFAULT_PARAMS, freqKHz, resonantEnabled: true },
      pRef
    );
    const uc = solveCircuit(
      { ...DEFAULT_PARAMS, freqKHz, resonantEnabled: false },
      pRef
    );

    points.push({
      freqKHz,
      vOutSS: ss.vOut,
      vOutUncomp: uc.vOut,
      pOutSS: ss.pOut,
      pOutUncomp: uc.pOut,
      pInDCSS: ss.pInDC,
      pACSS: ss.pAC,
      etaSS: ss.efficiencyPct,
      etaUncomp: uc.efficiencyPct,
      phaseSSDeg: ss.phaseDeg,
      iTxSS: ss.iTxRms,
    });
  }

  return points;
}

/** Experiment 5: 30-min transient thermal & loss run across 4 operating scenarios. */
export function runExp5ThermalRun(): Exp5Result {
  const pRef = getReferencePowerW();

  const defs: {
    id: ThermalScenarioResult['id'];
    label: string;
    fodType: FodType;
    loadOhm: number;
  }[] = [
    { id: 'matched', label: 'Matched (20 Ω)', fodType: 'none', loadOhm: 20 },
    {
      id: 'mismatched',
      label: 'Mismatched (200 Ω)',
      fodType: 'none',
      loadOhm: 200,
    },
    {
      id: 'al_fod',
      label: 'Aluminum FOD (1 mm)',
      fodType: 'aluminum',
      loadOhm: 20,
    },
    {
      id: 'cu_fod',
      label: 'Copper FOD (1 mm)',
      fodType: 'copper',
      loadOhm: 20,
    },
  ];

  const scenarios: ThermalScenarioResult[] = defs.map(
    ({ id, label, fodType, loadOhm }) => {
      const params: WptParams = { ...DEFAULT_PARAMS, fodType, loadOhm };
      const c = solveCircuit(params, pRef);
      const series = runThermalSimulation(params, c);
      const last = series[series.length - 1];
      return {
        id,
        label,
        fodType,
        loadOhm,
        pOutW: c.pOut,
        pLossTotalW: c.pInDC - c.pOut,
        pFodLossW: c.pFodLoss,
        efficiencyPct: c.efficiencyPct,
        series,
        finalTemps: {
          coilTempC: last.coilTempC,
          ferriteTempC: last.ferriteTempC,
          mosfetTempC: last.mosfetTempC,
          fodTempC: last.fodTempC,
          ambientTempC: last.ambientTempC,
        },
      };
    }
  );

  const [matched, mismatched, alFod, cuFod] = scenarios;
  const combinedSeries: Exp5CombinedRow[] = matched.series.map((_, idx) => ({
    timeMin: matched.series[idx].timeMin,
    matchedCoilC: matched.series[idx].coilTempC,
    matchedMosfetC: matched.series[idx].mosfetTempC,
    mismatchedCoilC: mismatched.series[idx].coilTempC,
    mismatchedMosfetC: mismatched.series[idx].mosfetTempC,
    alCoilC: alFod.series[idx].coilTempC,
    alFodC: alFod.series[idx].fodTempC,
    cuCoilC: cuFod.series[idx].coilTempC,
    cuFodC: cuFod.series[idx].fodTempC,
  }));

  return { scenarios, combinedSeries };
}

function findThresholdBoundary(
  axis: BoundaryResult['axis'],
  label: string,
  unit: string,
  minVal: number,
  maxVal: number,
  makeParams: (v: number) => WptParams,
  pRef: number
): BoundaryResult {
  const cMin = solveCircuit(makeParams(minVal), pRef);
  if (cMin.vOut < V_OUT_FAILURE_THRESHOLD_V) {
    return {
      axis,
      label,
      unit,
      failValue: minVal,
      vOutAtFail: cMin.vOut,
      kAtFail: cMin.coupling.kEffective,
      searchMax: maxVal,
      crossedThreshold: true,
    };
  }

  const cMax = solveCircuit(makeParams(maxVal), pRef);
  if (cMax.vOut >= V_OUT_FAILURE_THRESHOLD_V) {
    return {
      axis,
      label,
      unit,
      failValue: maxVal,
      vOutAtFail: cMax.vOut,
      kAtFail: cMax.coupling.kEffective,
      searchMax: maxVal,
      crossedThreshold: false,
    };
  }

  let lo = minVal;
  let hi = maxVal;
  for (let i = 0; i < BOUNDARY_BISECT_ITERS; i++) {
    const mid = 0.5 * (lo + hi);
    const probe = solveCircuit(makeParams(mid), pRef);
    if (probe.vOut >= V_OUT_FAILURE_THRESHOLD_V) {
      lo = mid;
    } else {
      hi = mid;
    }
  }

  const failValue = hi;
  const cFail = solveCircuit(makeParams(failValue), pRef);
  return {
    axis,
    label,
    unit,
    failValue,
    vOutAtFail: cFail.vOut,
    kAtFail: cFail.coupling.kEffective,
    searchMax: maxVal,
    crossedThreshold: true,
  };
}

/** Experiment 6: Negative control tests & exact 5.0 V output failure boundaries. */
export function runExp6BoundaryControl(): Exp6Result {
  const pRef = getReferencePowerW();

  const unpoweredParams: WptParams = { ...DEFAULT_PARAMS, powered: false };
  const unpoweredC = solveCircuit(unpoweredParams, pRef);
  const unpoweredTemps = computeSteadyStateThermal(unpoweredParams, unpoweredC);

  const openCircuitC = solveCircuit(
    { ...DEFAULT_PARAMS, openCircuit: true },
    pRef
  );

  const acrylicParams: WptParams = { ...DEFAULT_PARAMS, fodType: 'acrylic' };
  const acrylicC = solveCircuit(acrylicParams, pRef);
  const acrylicTemps = computeSteadyStateThermal(acrylicParams, acrylicC);

  const boundaries = {
    z: findThresholdBoundary(
      'z',
      'Axial Gap Limit',
      'mm',
      10,
      60,
      (zMm) => ({ ...DEFAULT_PARAMS, zMm }),
      pRef
    ),
    dx: findThresholdBoundary(
      'dx',
      'Lateral Offset Limit',
      'mm',
      0,
      35,
      (dxMm) => ({ ...DEFAULT_PARAMS, dxMm }),
      pRef
    ),
    theta: findThresholdBoundary(
      'theta',
      'Tilt Angle Limit',
      '°',
      0,
      60,
      (thetaDeg) => ({ ...DEFAULT_PARAMS, thetaDeg }),
      pRef
    ),
  };

  const zCurve: { value: number; vOut: number; k: number }[] = [];
  for (let zMm = 2; zMm <= 60; zMm += 2) {
    const c = solveCircuit({ ...DEFAULT_PARAMS, zMm }, pRef);
    zCurve.push({ value: zMm, vOut: c.vOut, k: c.coupling.kEffective });
  }

  const dxCurve: { value: number; vOut: number; k: number }[] = [];
  for (let dxMm = 0; dxMm <= 35; dxMm += 2.5) {
    const c = solveCircuit({ ...DEFAULT_PARAMS, dxMm }, pRef);
    dxCurve.push({ value: dxMm, vOut: c.vOut, k: c.coupling.kEffective });
  }

  const thetaCurve: { value: number; vOut: number; k: number }[] = [];
  for (let thetaDeg = 0; thetaDeg <= 60; thetaDeg += 5) {
    const c = solveCircuit({ ...DEFAULT_PARAMS, thetaDeg }, pRef);
    thetaCurve.push({ value: thetaDeg, vOut: c.vOut, k: c.coupling.kEffective });
  }

  return {
    unpoweredControl: {
      vOut: unpoweredC.vOut,
      pInDC: unpoweredC.pInDC,
      pAC: unpoweredC.pAC,
      pOut: unpoweredC.pOut,
      etaPct: unpoweredC.efficiencyPct,
      temps: unpoweredTemps,
    },
    openCircuitControl: {
      vOut: openCircuitC.vOut,
      pInDC: openCircuitC.pInDC,
      pAC: openCircuitC.pAC,
      pOut: openCircuitC.pOut,
      etaPct: openCircuitC.efficiencyPct,
      iTxRms: openCircuitC.iTxRms,
    },
    acrylicControl: {
      vOut: acrylicC.vOut,
      pOut: acrylicC.pOut,
      etaPct: acrylicC.efficiencyPct,
      pFodLoss: acrylicC.pFodLoss,
      fodTempC: acrylicTemps.fodTempC,
      dPPct: acrylicC.relativeDropPct,
    },
    boundaries,
    curves: {
      z: zCurve,
      dx: dxCurve,
      theta: thetaCurve,
    },
  };
}
