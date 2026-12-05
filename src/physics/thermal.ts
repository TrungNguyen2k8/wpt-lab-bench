import {
  CircuitResult,
  EnvironmentPerturbation,
  ThermalPoint,
  ThermalSnapshot,
  WptParams,
} from '../types/wpt';
import { AMBIENT_TEMP_C } from './constants';
import { solveCircuit } from './circuit';

const RTH_COIL = 11.0;
const CTH_COIL = 35;
const RCF_COIL_FERRITE = 8.0;

const RTH_FERRITE = 14.0;
const CTH_FERRITE = 45;

const RTH_MOSFET = 12.0;
const CTH_MOSFET = 28;

const DT_SEC = 1;
const TOTAL_SEC = 1800; // 30 minutes
const SAMPLE_EVERY_SEC = 180; // 3 minutes -> 11 points (0, 3, ..., 30)
const CIRCUIT_UPDATE_INTERVAL_SEC = 30;

interface ThermalInputs {
  pCoil: number;
  pFerrite: number;
  pMosfet: number;
  pFod: number;
  rthCoil: number;
  rthFerrite: number;
  rthMosfet: number;
  rthFod: number;
  cthFod: number;
  fodActive: boolean;
  ferriteEnabled: boolean;
  ambientTempC: number;
}

function getThermalInputs(
  params: WptParams,
  circuit: CircuitResult,
  env?: EnvironmentPerturbation
): ThermalInputs {
  const ambientTempC = AMBIENT_TEMP_C + (env?.deltaAmbientC ?? 0);
  const convScale = 1 + (env?.convectionFrac ?? 0);

  const pCoil = 0.72 * circuit.pCoilLoss;
  const pFerrite = params.ferriteEnabled ? 0.16 * circuit.pCoilLoss : 0;
  const pMosfet = circuit.pMosfetLoss;

  let fodActive = false;
  let rthFod = 1.0;
  let cthFod = 1.0;
  let pFod = 0;

  if (params.fodType === 'aluminum') {
    fodActive = true;
    rthFod = 7.5 * convScale;
    cthFod = 18;
    pFod = circuit.pFodLoss;
  } else if (params.fodType === 'copper') {
    fodActive = true;
    rthFod = 7.2 * convScale;
    cthFod = 24;
    pFod = circuit.pFodLoss;
  }

  return {
    pCoil,
    pFerrite,
    pMosfet,
    pFod,
    rthCoil: RTH_COIL * convScale,
    rthFerrite: RTH_FERRITE * convScale,
    rthMosfet: RTH_MOSFET * convScale,
    rthFod,
    cthFod,
    fodActive,
    ferriteEnabled: params.ferriteEnabled,
    ambientTempC,
  };
}

function derivatives(
  tc: number,
  tf: number,
  tm: number,
  tfod: number,
  inp: ThermalInputs
): [number, number, number, number] {
  const ta = inp.ambientTempC;

  let dTc: number;
  let dTf: number;
  if (inp.ferriteEnabled) {
    dTc =
      (inp.pCoil -
        (tc - ta) / inp.rthCoil -
        (tc - tf) / RCF_COIL_FERRITE) /
      CTH_COIL;
    dTf =
      (inp.pFerrite -
        (tf - ta) / inp.rthFerrite +
        (tc - tf) / RCF_COIL_FERRITE) /
      CTH_FERRITE;
  } else {
    dTc = (inp.pCoil - (tc - ta) / inp.rthCoil) / CTH_COIL;
    dTf = 0;
  }

  const dTm = (inp.pMosfet - (tm - ta) / inp.rthMosfet) / CTH_MOSFET;
  const dTfod = inp.fodActive
    ? (inp.pFod - (tfod - ta) / inp.rthFod) / inp.cthFod
    : 0;

  return [dTc, dTf, dTm, dTfod];
}

function ambientSnapshot(ambientTempC = AMBIENT_TEMP_C): ThermalSnapshot {
  return {
    coilTempC: ambientTempC,
    ferriteTempC: ambientTempC,
    mosfetTempC: ambientTempC,
    fodTempC: ambientTempC,
    ambientTempC,
  };
}

/**
 * Integrates the 4-node coupled lumped RC thermal ODE from 0 to 30 minutes
 * using 4th-order Runge-Kutta (dt = 1 s), updating temperature-dependent electrical
 * losses every 30 s of simulated time and sampling every 3 minutes (11 points).
 */
export function runThermalSimulation(
  params: WptParams,
  circuit?: CircuitResult,
  env?: EnvironmentPerturbation
): ThermalPoint[] {
  const ta = AMBIENT_TEMP_C + (env?.deltaAmbientC ?? 0);
  const points: ThermalPoint[] = [];

  if (!params.powered || params.vdcSupply <= 0) {
    for (let s = 0; s <= TOTAL_SEC; s += SAMPLE_EVERY_SEC) {
      points.push({
        timeMin: s / 60,
        ...ambientSnapshot(ta),
      });
    }
    return points;
  }

  let tc = ta;
  let tf = ta;
  let tm = ta;
  let tfod = ta;

  let currentCircuit =
    circuit ??
    solveCircuit(params, undefined, ambientSnapshot(ta), env);
  let inp = getThermalInputs(params, currentCircuit, env);

  points.push({
    timeMin: 0,
    coilTempC: tc,
    ferriteTempC: tf,
    mosfetTempC: tm,
    fodTempC: tfod,
    ambientTempC: ta,
  });

  for (let sec = 1; sec <= TOTAL_SEC; sec++) {
    if (sec % CIRCUIT_UPDATE_INTERVAL_SEC === 0) {
      currentCircuit = solveCircuit(
        params,
        undefined,
        {
          coilTempC: tc,
          ferriteTempC: tf,
          mosfetTempC: tm,
          fodTempC: tfod,
          ambientTempC: ta,
        },
        env
      );
      inp = getThermalInputs(params, currentCircuit, env);
    }

    const [k1c, k1f, k1m, k1fod] = derivatives(tc, tf, tm, tfod, inp);
    const [k2c, k2f, k2m, k2fod] = derivatives(
      tc + 0.5 * DT_SEC * k1c,
      tf + 0.5 * DT_SEC * k1f,
      tm + 0.5 * DT_SEC * k1m,
      tfod + 0.5 * DT_SEC * k1fod,
      inp
    );
    const [k3c, k3f, k3m, k3fod] = derivatives(
      tc + 0.5 * DT_SEC * k2c,
      tf + 0.5 * DT_SEC * k2f,
      tm + 0.5 * DT_SEC * k2m,
      tfod + 0.5 * DT_SEC * k2fod,
      inp
    );
    const [k4c, k4f, k4m, k4fod] = derivatives(
      tc + DT_SEC * k3c,
      tf + DT_SEC * k3f,
      tm + DT_SEC * k3m,
      tfod + DT_SEC * k3fod,
      inp
    );

    tc += (DT_SEC / 6) * (k1c + 2 * k2c + 2 * k3c + k4c);
    tf = inp.ferriteEnabled
      ? tf + (DT_SEC / 6) * (k1f + 2 * k2f + 2 * k3f + k4f)
      : ta;
    tm += (DT_SEC / 6) * (k1m + 2 * k2m + 2 * k3m + k4m);
    tfod = inp.fodActive
      ? tfod + (DT_SEC / 6) * (k1fod + 2 * k2fod + 2 * k3fod + k4fod)
      : ta;

    if (sec % SAMPLE_EVERY_SEC === 0) {
      points.push({
        timeMin: sec / 60,
        coilTempC: tc,
        ferriteTempC: tf,
        mosfetTempC: tm,
        fodTempC: tfod,
        ambientTempC: ta,
      });
    }
  }

  return points;
}

/**
 * Computes the steady-state equilibrium temperatures of the 4-node RC thermal network.
 */
export function computeSteadyStateThermal(
  params: WptParams,
  circuit?: CircuitResult,
  env?: EnvironmentPerturbation
): ThermalSnapshot {
  const ta = AMBIENT_TEMP_C + (env?.deltaAmbientC ?? 0);
  const c = circuit ?? solveCircuit(params, undefined, ambientSnapshot(ta), env);
  if (!params.powered || params.vdcSupply <= 0) {
    return ambientSnapshot(ta);
  }

  const inp = getThermalInputs(params, c, env);

  let coilTempC: number;
  let ferriteTempC: number;
  if (inp.ferriteEnabled) {
    const a11 = 1 / inp.rthCoil + 1 / RCF_COIL_FERRITE;
    const a12 = -1 / RCF_COIL_FERRITE;
    const a21 = -1 / RCF_COIL_FERRITE;
    const a22 = 1 / inp.rthFerrite + 1 / RCF_COIL_FERRITE;
    const det = a11 * a22 - a12 * a21;
    coilTempC = ta + (inp.pCoil * a22 - inp.pFerrite * a12) / det;
    ferriteTempC = ta + (a11 * inp.pFerrite - a21 * inp.pCoil) / det;
  } else {
    coilTempC = ta + inp.pCoil * inp.rthCoil;
    ferriteTempC = ta;
  }

  const mosfetTempC = ta + inp.pMosfet * inp.rthMosfet;
  const fodTempC = inp.fodActive ? ta + inp.pFod * inp.rthFod : ta;

  return {
    coilTempC,
    ferriteTempC,
    mosfetTempC,
    fodTempC,
    ambientTempC: ta,
  };
}

/**
 * Self-consistent coupled electro-thermal steady-state solver (4 fixed-point iterations)
 * coupling temperature-dependent electrical losses with the 4-node thermal network.
 */
export function solveElectroThermalSteadyState(
  params: WptParams,
  env?: EnvironmentPerturbation
): { circuit: CircuitResult; thermal: ThermalSnapshot } {
  const ta = AMBIENT_TEMP_C + (env?.deltaAmbientC ?? 0);
  let thermal = ambientSnapshot(ta);
  let circuit = solveCircuit(params, undefined, thermal, env);

  if (!params.powered || params.vdcSupply <= 0) {
    return { circuit, thermal };
  }

  for (let iter = 0; iter < 4; iter++) {
    thermal = computeSteadyStateThermal(params, circuit, env);
    circuit = solveCircuit(params, undefined, thermal, env);
  }
  thermal = computeSteadyStateThermal(params, circuit, env);

  return { circuit, thermal };
}
