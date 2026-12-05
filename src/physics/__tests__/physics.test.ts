import { describe, expect, it } from 'vitest';
import {
  AMBIENT_TEMP_C,
  C_NOMINAL_F,
  DEFAULT_PARAMS,
  F0_HZ,
  F0_KHZ,
  L_NOMINAL_H,
  RS_100KHZ_OHM,
  V_OUT_FAILURE_THRESHOLD_V,
  ZERO_ENVIRONMENT,
  computeCoilRsOhm,
  computeCoupling,
  computeSteadyStateThermal,
  runExp1OperatingCondition,
  runExp2AxialSweep,
  runExp3MisalignmentSweep,
  runExp4FrequencySweep,
  runExp5ThermalRun,
  runExp6BoundaryControl,
  runThermalSimulation,
  solveCircuit,
  solveElectroThermalSteadyState,
  stepEnvironment,
} from '../index';
import type { CircuitResult, FodType, WptParams } from '../../types/wpt';

function assertCircuitEnergyConservation(res: CircuitResult, label: string): void {
  expect(Number.isFinite(res.pInDC), `${label}: pInDC finite`).toBe(true);
  expect(Number.isFinite(res.pAC), `${label}: pAC finite`).toBe(true);
  expect(Number.isFinite(res.pOut), `${label}: pOut finite`).toBe(true);
  expect(Number.isFinite(res.efficiencyPct), `${label}: efficiencyPct finite`).toBe(true);

  expect(res.pInDC, `${label}: pInDC >= pAC - 1e-9`).toBeGreaterThanOrEqual(res.pAC - 1e-9);
  expect(res.pAC, `${label}: pAC >= pOut - 1e-9`).toBeGreaterThanOrEqual(res.pOut - 1e-9);
  expect(res.pOut, `${label}: pOut >= 0`).toBeGreaterThanOrEqual(0);
  expect(res.efficiencyPct, `${label}: eta >= 0`).toBeGreaterThanOrEqual(0);
  expect(res.efficiencyPct, `${label}: eta < 100`).toBeLessThan(100);
}

describe('WPT Lab Bench Physics Engine', () => {
  it('computes resonant frequency f0 = 100.0 kHz ± 0.2 kHz and Q ≈ 60 for L = 24.0 uH, C = 105.5 nF', () => {
    expect(L_NOMINAL_H).toBeCloseTo(24.0e-6, 12);
    expect(C_NOMINAL_F).toBeCloseTo(105.5e-9, 15);
    expect(Math.abs(F0_KHZ - 100.0)).toBeLessThanOrEqual(0.2);

    const res = solveCircuit(DEFAULT_PARAMS);
    expect(Math.abs(res.f0KHz - 100.0)).toBeLessThanOrEqual(0.2);

    const qFactor = (2 * Math.PI * F0_HZ * L_NOMINAL_H) / RS_100KHZ_OHM;
    expect(qFactor).toBeGreaterThan(55);
    expect(qFactor).toBeLessThan(65);
  });

  it('maintains 0 < k < 1 strictly across all valid (z, dx, theta) combinations (air-core and ferrite ON)', () => {
    const zValues = [2, 5, 10, 20, 40, 60];
    const dxValues = [0, 10, 20, 35];
    const thetaValues = [0, 15, 30, 45, 60];

    for (const ferriteEnabled of [false, true]) {
      for (const zMm of zValues) {
        for (const dxMm of dxValues) {
          for (const thetaDeg of thetaValues) {
            const c = computeCoupling(zMm, dxMm, thetaDeg, ferriteEnabled, 'none');
            expect(c.kAir).toBeGreaterThan(0);
            expect(c.kAir).toBeLessThan(1);
            expect(c.kEffective).toBeGreaterThan(0);
            expect(c.kEffective).toBeLessThan(1);
            expect(c.mAirUH).toBeGreaterThan(0);
            expect(c.mEffectiveUH).toBeGreaterThan(0);
          }
        }
      }
    }
  });

  it('decreases M and k strictly monotonically with increasing z, dx, and theta', () => {
    for (const ferriteEnabled of [false, true]) {
      // Axial gap z: 2..60 mm
      const zGrid = [2, 5, 10, 15, 20, 30, 40, 50, 60];
      for (let i = 1; i < zGrid.length; i++) {
        const prev = computeCoupling(zGrid[i - 1], 0, 0, ferriteEnabled, 'none');
        const curr = computeCoupling(zGrid[i], 0, 0, ferriteEnabled, 'none');
        expect(curr.mAirUH).toBeLessThan(prev.mAirUH);
        expect(curr.mEffectiveUH).toBeLessThan(prev.mEffectiveUH);
        expect(curr.kAir).toBeLessThan(prev.kAir);
        expect(curr.kEffective).toBeLessThan(prev.kEffective);
      }

      // Lateral offset dx: 0..35 mm
      const dxGrid = [0, 5, 10, 15, 20, 25, 30, 35];
      for (let i = 1; i < dxGrid.length; i++) {
        const prev = computeCoupling(10, dxGrid[i - 1], 0, ferriteEnabled, 'none');
        const curr = computeCoupling(10, dxGrid[i], 0, ferriteEnabled, 'none');
        expect(curr.mAirUH).toBeLessThan(prev.mAirUH);
        expect(curr.mEffectiveUH).toBeLessThan(prev.mEffectiveUH);
        expect(curr.kAir).toBeLessThan(prev.kAir);
        expect(curr.kEffective).toBeLessThan(prev.kEffective);
      }

      // Tilt angle theta: 0..60 deg
      const thetaGrid = [0, 5, 10, 20, 30, 40, 50, 60];
      for (let i = 1; i < thetaGrid.length; i++) {
        const prev = computeCoupling(10, 0, thetaGrid[i - 1], ferriteEnabled, 'none');
        const curr = computeCoupling(10, 0, thetaGrid[i], ferriteEnabled, 'none');
        expect(curr.mAirUH).toBeLessThan(prev.mAirUH);
        expect(curr.mEffectiveUH).toBeLessThan(prev.mEffectiveUH);
        expect(curr.kAir).toBeLessThan(prev.kAir);
        expect(curr.kEffective).toBeLessThan(prev.kEffective);
      }
    }
  });

  it('enforces strict energy conservation across edge cases and all 6 sweeps (Exp 1-6)', () => {
    const edgeCases: WptParams[] = [
      DEFAULT_PARAMS,
      { ...DEFAULT_PARAMS, ferriteEnabled: false },
      { ...DEFAULT_PARAMS, resonantEnabled: false },
      { ...DEFAULT_PARAMS, loadOhm: 1, vdcSupply: 24 }, // current-limited
      { ...DEFAULT_PARAMS, loadOhm: 500 },
      { ...DEFAULT_PARAMS, zMm: 2, loadOhm: 5, vdcSupply: 24 },
      { ...DEFAULT_PARAMS, zMm: 60, dxMm: 35, thetaDeg: 60 },
      { ...DEFAULT_PARAMS, freqKHz: 20 },
      { ...DEFAULT_PARAMS, freqKHz: 300 },
      { ...DEFAULT_PARAMS, fodType: 'acrylic' },
      { ...DEFAULT_PARAMS, fodType: 'aluminum' },
      { ...DEFAULT_PARAMS, fodType: 'copper' },
      { ...DEFAULT_PARAMS, openCircuit: true },
      { ...DEFAULT_PARAMS, powered: false },
      { ...DEFAULT_PARAMS, vdcSupply: 0 },
    ];

    for (const [idx, params] of edgeCases.entries()) {
      assertCircuitEnergyConservation(solveCircuit(params), `edgeCase[${idx}]`);
    }

    // Exp 1
    const exp1 = runExp1OperatingCondition();
    for (const row of exp1.referenceComparison) {
      expect(row.pInDC).toBeGreaterThanOrEqual(row.pAC - 1e-9);
      expect(row.pAC).toBeGreaterThanOrEqual(row.pOut - 1e-9);
      expect(row.pOut).toBeGreaterThanOrEqual(0);
      expect(row.efficiencyPct).toBeGreaterThanOrEqual(0);
      expect(row.efficiencyPct).toBeLessThan(100);
    }
    for (const pt of exp1.points) {
      for (const variant of [
        { resonantEnabled: true, ferriteEnabled: true },
        { resonantEnabled: true, ferriteEnabled: false },
        { resonantEnabled: false, ferriteEnabled: true },
      ]) {
        assertCircuitEnergyConservation(
          solveCircuit({ ...DEFAULT_PARAMS, loadOhm: pt.loadOhm, ...variant }),
          `Exp1(RL=${pt.loadOhm},res=${variant.resonantEnabled},fer=${variant.ferriteEnabled})`
        );
      }
    }

    // Exp 2
    const exp2 = runExp2AxialSweep();
    for (const pt of exp2) {
      expect(pt.pInDCFerrite).toBeGreaterThanOrEqual(pt.pACFerrite - 1e-9);
      expect(pt.pACFerrite).toBeGreaterThanOrEqual(pt.pOutFerrite - 1e-9);
      expect(pt.pOutFerrite).toBeGreaterThanOrEqual(0);
      expect(pt.etaFerrite).toBeGreaterThanOrEqual(0);
      expect(pt.etaFerrite).toBeLessThan(100);
      expect(pt.pOutAir).toBeGreaterThanOrEqual(0);
      expect(pt.etaAir).toBeGreaterThanOrEqual(0);
      expect(pt.etaAir).toBeLessThan(100);
      assertCircuitEnergyConservation(
        solveCircuit({ ...DEFAULT_PARAMS, zMm: pt.zMm, ferriteEnabled: false }),
        `Exp2Air(z=${pt.zMm})`
      );
    }

    // Exp 3
    const exp3 = runExp3MisalignmentSweep();
    for (const pt of exp3.lateral) {
      expect(pt.pInDC).toBeGreaterThanOrEqual(pt.pAC - 1e-9);
      expect(pt.pAC).toBeGreaterThanOrEqual(pt.pOut - 1e-9);
      expect(pt.pOut).toBeGreaterThanOrEqual(0);
      expect(pt.etaPct).toBeGreaterThanOrEqual(0);
      expect(pt.etaPct).toBeLessThan(100);
    }
    for (const pt of exp3.angular) {
      expect(pt.pInDC).toBeGreaterThanOrEqual(pt.pAC - 1e-9);
      expect(pt.pAC).toBeGreaterThanOrEqual(pt.pOut - 1e-9);
      expect(pt.pOut).toBeGreaterThanOrEqual(0);
      expect(pt.etaPct).toBeGreaterThanOrEqual(0);
      expect(pt.etaPct).toBeLessThan(100);
    }

    // Exp 4
    const exp4 = runExp4FrequencySweep();
    for (const pt of exp4) {
      expect(pt.pInDCSS).toBeGreaterThanOrEqual(pt.pACSS - 1e-9);
      expect(pt.pACSS).toBeGreaterThanOrEqual(pt.pOutSS - 1e-9);
      expect(pt.pOutSS).toBeGreaterThanOrEqual(0);
      expect(pt.etaSS).toBeGreaterThanOrEqual(0);
      expect(pt.etaSS).toBeLessThan(100);
      expect(pt.pOutUncomp).toBeGreaterThanOrEqual(0);
      expect(pt.etaUncomp).toBeGreaterThanOrEqual(0);
      expect(pt.etaUncomp).toBeLessThan(100);
      assertCircuitEnergyConservation(
        solveCircuit({ ...DEFAULT_PARAMS, freqKHz: pt.freqKHz, resonantEnabled: false }),
        `Exp4Uncomp(f=${pt.freqKHz})`
      );
    }

    // Exp 5
    const exp5 = runExp5ThermalRun();
    for (const s of exp5.scenarios) {
      expect(s.pOutW).toBeGreaterThanOrEqual(0);
      expect(s.pLossTotalW).toBeGreaterThanOrEqual(0);
      expect(s.pFodLossW).toBeGreaterThanOrEqual(0);
      expect(s.efficiencyPct).toBeGreaterThanOrEqual(0);
      expect(s.efficiencyPct).toBeLessThan(100);
      const res = solveCircuit({ ...DEFAULT_PARAMS, loadOhm: s.loadOhm, fodType: s.fodType });
      assertCircuitEnergyConservation(res, `Exp5(${s.id})`);
    }

    // Exp 6
    const exp6 = runExp6BoundaryControl();
    expect(exp6.unpoweredControl.pInDC).toBeGreaterThanOrEqual(exp6.unpoweredControl.pAC - 1e-9);
    expect(exp6.unpoweredControl.pAC).toBeGreaterThanOrEqual(exp6.unpoweredControl.pOut - 1e-9);
    expect(exp6.openCircuitControl.pInDC).toBeGreaterThanOrEqual(exp6.openCircuitControl.pAC - 1e-9);
    expect(exp6.openCircuitControl.pAC).toBeGreaterThanOrEqual(exp6.openCircuitControl.pOut - 1e-9);
    expect(exp6.acrylicControl.pOut).toBeGreaterThanOrEqual(0);
    expect(exp6.acrylicControl.etaPct).toBeGreaterThanOrEqual(0);
    expect(exp6.acrylicControl.etaPct).toBeLessThan(100);
    for (const pt of exp6.curves.z) {
      assertCircuitEnergyConservation(
        solveCircuit({ ...DEFAULT_PARAMS, zMm: pt.value }),
        `Exp6CurveZ(z=${pt.value})`
      );
    }
    for (const pt of exp6.curves.dx) {
      assertCircuitEnergyConservation(
        solveCircuit({ ...DEFAULT_PARAMS, dxMm: pt.value }),
        `Exp6CurveDx(dx=${pt.value})`
      );
    }
    for (const pt of exp6.curves.theta) {
      assertCircuitEnergyConservation(
        solveCircuit({ ...DEFAULT_PARAMS, thetaDeg: pt.value }),
        `Exp6CurveTheta(theta=${pt.value})`
      );
    }
  });

  it('shows S-S resonant efficiency significantly exceeds uncompensated efficiency at 100 kHz', () => {
    const resonant = solveCircuit({ ...DEFAULT_PARAMS, freqKHz: 100, resonantEnabled: true });
    const uncompensated = solveCircuit({ ...DEFAULT_PARAMS, freqKHz: 100, resonantEnabled: false });

    expect(resonant.efficiencyPct).toBeGreaterThan(50);
    expect(uncompensated.efficiencyPct).toBeLessThan(25);
    expect(resonant.efficiencyPct).toBeGreaterThan(3 * uncompensated.efficiencyPct);
  });

  it('returns exact 0 W and ambient 25.0 °C across 0..30 min for the unpowered control', () => {
    const unpoweredParams: WptParams = { ...DEFAULT_PARAMS, powered: false };
    const circuit = solveCircuit(unpoweredParams);
    expect(circuit.pInDC).toBe(0);
    expect(circuit.pAC).toBe(0);
    expect(circuit.pOut).toBe(0);
    expect(circuit.vOut).toBe(0);

    const series = runThermalSimulation(unpoweredParams, circuit);
    expect(series).toHaveLength(11);
    for (const pt of series) {
      expect(pt.coilTempC).toBe(AMBIENT_TEMP_C);
      expect(pt.ferriteTempC).toBe(AMBIENT_TEMP_C);
      expect(pt.mosfetTempC).toBe(AMBIENT_TEMP_C);
      expect(pt.fodTempC).toBe(AMBIENT_TEMP_C);
      expect(pt.ambientTempC).toBe(AMBIENT_TEMP_C);
    }

    const steady = computeSteadyStateThermal(unpoweredParams, circuit);
    expect(steady.coilTempC).toBe(25.0);
    expect(steady.ferriteTempC).toBe(25.0);
    expect(steady.mosfetTempC).toBe(25.0);
    expect(steady.fodTempC).toBe(25.0);

    const exp6 = runExp6BoundaryControl();
    expect(exp6.unpoweredControl.pInDC).toBe(0);
    expect(exp6.unpoweredControl.pAC).toBe(0);
    expect(exp6.unpoweredControl.pOut).toBe(0);
    expect(exp6.unpoweredControl.vOut).toBe(0);
    expect(exp6.unpoweredControl.temps.coilTempC).toBe(25.0);
    expect(exp6.unpoweredControl.temps.ferriteTempC).toBe(25.0);
    expect(exp6.unpoweredControl.temps.mosfetTempC).toBe(25.0);
    expect(exp6.unpoweredControl.temps.fodTempC).toBe(25.0);
  });

  it('increases M and k with Ferrite ON by an enhancement factor in [1.35, 1.55]', () => {
    for (const zMm of [2, 5, 10, 20, 40, 60]) {
      const air = computeCoupling(zMm, 0, 0, false, 'none');
      const ferrite = computeCoupling(zMm, 0, 0, true, 'none');

      expect(ferrite.ferriteFactor).toBeGreaterThanOrEqual(1.35);
      expect(ferrite.ferriteFactor).toBeLessThanOrEqual(1.55);
      expect(ferrite.mEffectiveUH).toBeGreaterThan(air.mAirUH);
      expect(ferrite.kEffective).toBeGreaterThan(air.kAir);
      expect(ferrite.mEffectiveUH / air.mAirUH).toBeCloseTo(ferrite.ferriteFactor, 6);
    }
  });

  it('distinguishes metallic FOD (Al/Cu losses and heating > 25 °C) from acrylic control (0 loss, 25.0 °C)', () => {
    const baseline = solveCircuit({ ...DEFAULT_PARAMS, fodType: 'none' });
    const acrylic = solveCircuit({ ...DEFAULT_PARAMS, fodType: 'acrylic' });
    const aluminum = solveCircuit({ ...DEFAULT_PARAMS, fodType: 'aluminum' });
    const copper = solveCircuit({ ...DEFAULT_PARAMS, fodType: 'copper' });

    // Acrylic matches baseline identically
    expect(acrylic.pFodLoss).toBe(0);
    expect(acrylic.pOut).toBeCloseTo(baseline.pOut, 10);
    expect(acrylic.efficiencyPct).toBeCloseTo(baseline.efficiencyPct, 10);
    const acrylicThermal = computeSteadyStateThermal({ ...DEFAULT_PARAMS, fodType: 'acrylic' }, acrylic);
    expect(acrylicThermal.fodTempC).toBe(25.0);

    // Metallic FOD introduces losses, lowers efficiency, and heats above 25 °C
    for (const [fodType, res] of [
      ['aluminum', aluminum] as const,
      ['copper', copper] as const,
    ]) {
      expect(res.pFodLoss).toBeGreaterThan(0);
      expect(res.efficiencyPct).toBeLessThan(baseline.efficiencyPct);
      const thermal = computeSteadyStateThermal({ ...DEFAULT_PARAMS, fodType }, res);
      expect(thermal.fodTempC).toBeGreaterThan(25.0);
    }
  });

  it('validates sweep structures for Exp 4 (29 pts), Exp 5 (11 pts), and Exp 6 (V_out = 5.0 V crossings)', () => {
    // Exp 4: 40..180 kHz in 5 kHz steps -> 29 points
    const exp4 = runExp4FrequencySweep();
    expect(exp4).toHaveLength(29);
    expect(exp4[0].freqKHz).toBe(40);
    expect(exp4[28].freqKHz).toBe(180);
    for (let i = 1; i < exp4.length; i++) {
      expect(exp4[i].freqKHz - exp4[i - 1].freqKHz).toBe(5);
    }

    // Exp 5: 0..30 min in 3 min steps -> 11 points
    const exp5 = runExp5ThermalRun();
    expect(exp5.combinedSeries).toHaveLength(11);
    expect(exp5.scenarios).toHaveLength(4);
    for (const scenario of exp5.scenarios) {
      expect(scenario.series).toHaveLength(11);
      for (let i = 0; i < scenario.series.length; i++) {
        expect(scenario.series[i].timeMin).toBe(i * 3);
      }
    }

    // Exp 6: valid V_out = 5.0 V boundary crossings
    const exp6 = runExp6BoundaryControl();
    const { z, dx, theta } = exp6.boundaries;

    expect(z.crossedThreshold).toBe(true);
    expect(z.failValue).toBeGreaterThan(10);
    expect(z.failValue).toBeLessThan(60);
    expect(Math.abs(z.vOutAtFail - V_OUT_FAILURE_THRESHOLD_V)).toBeLessThanOrEqual(0.25);

    expect(dx.crossedThreshold).toBe(true);
    expect(dx.failValue).toBeGreaterThan(5);
    expect(dx.failValue).toBeLessThan(35);
    expect(Math.abs(dx.vOutAtFail - V_OUT_FAILURE_THRESHOLD_V)).toBeLessThanOrEqual(0.25);

    expect(theta.crossedThreshold).toBe(true);
    expect(theta.failValue).toBeGreaterThan(10);
    expect(theta.failValue).toBeLessThan(60);
    expect(Math.abs(theta.vOutAtFail - V_OUT_FAILURE_THRESHOLD_V)).toBeLessThanOrEqual(0.25);
  });

  it('models temperature-dependent coil resistance Rs(f, T) and self-consistent electro-thermal feedback', () => {
    const rsCold = computeCoilRsOhm(100, 25);
    const rsHot = computeCoilRsOhm(100, 65);
    expect(rsCold).toBeCloseTo(RS_100KHZ_OHM, 4);
    expect(rsHot).toBeGreaterThan(rsCold);

    const eq = solveElectroThermalSteadyState(DEFAULT_PARAMS);
    assertCircuitEnergyConservation(eq.circuit, 'electroThermalEq');
    expect(eq.thermal.coilTempC).toBeGreaterThan(AMBIENT_TEMP_C);
    expect(eq.thermal.mosfetTempC).toBeGreaterThan(AMBIENT_TEMP_C);
    expect(eq.circuit.rsOhm).toBeGreaterThan(rsCold);
  });

  it('applies bounded Ornstein-Uhlenbeck laboratory environment perturbations while preserving energy conservation', () => {
    let env = ZERO_ENVIRONMENT;
    for (let i = 1; i <= 120; i++) {
      env = stepEnvironment(env, 1 / 120, i / 120);
      expect(Math.abs(env.deltaAmbientC)).toBeLessThanOrEqual(0.40 + 1e-9);
      expect(Math.abs(env.deltaZMm)).toBeLessThanOrEqual(0.045 + 1e-9);
      expect(Math.abs(env.deltaDxMm)).toBeLessThanOrEqual(0.045 + 1e-9);
      expect(Math.abs(env.deltaThetaDeg)).toBeLessThanOrEqual(0.065 + 1e-9);
      expect(Math.abs(env.emiCouplingFrac)).toBeLessThanOrEqual(0.00175 + 1e-9);
      expect(Math.abs(env.strayCapFrac)).toBeLessThanOrEqual(0.00055 + 1e-9);
      expect(Math.abs(env.convectionFrac)).toBeLessThanOrEqual(0.035 + 1e-9);
    }

    const eqEnv = solveElectroThermalSteadyState(DEFAULT_PARAMS, env);
    assertCircuitEnergyConservation(eqEnv.circuit, 'electroThermalEnv');
    expect(eqEnv.circuit.coupling.kEffective).toBeGreaterThan(0);
    expect(eqEnv.circuit.coupling.kEffective).toBeLessThan(1);
  });

  it('computes series-aiding (lAidUH) and series-opposing (lOppUH) inductances accurately across air-core, ferrite ON, and FOD cases', () => {
    const zValues = [2, 5, 10, 20, 40, 60];
    const dxValues = [0, 10, 20, 35];
    const thetaValues = [0, 15, 30, 45, 60];
    const fodTypes: FodType[] = ['none', 'acrylic', 'aluminum', 'copper'];

    for (const ferriteEnabled of [false, true]) {
      for (const fodType of fodTypes) {
        for (const zMm of zValues) {
          for (const dxMm of dxValues) {
            for (const thetaDeg of thetaValues) {
              const c = computeCoupling(zMm, dxMm, thetaDeg, ferriteEnabled, fodType);
              const expectedAid = c.l1EffectiveUH + c.l2EffectiveUH + 2 * c.mEffectiveUH;
              const expectedOpp = c.l1EffectiveUH + c.l2EffectiveUH - 2 * c.mEffectiveUH;

              expect(c.lAidUH).toBeCloseTo(expectedAid, 10);
              expect(c.lOppUH).toBeCloseTo(expectedOpp, 10);
              expect((c.lAidUH - c.lOppUH) / 4).toBeCloseTo(c.mEffectiveUH, 10);
              expect(c.lOppUH).toBeGreaterThan(0);
              expect(c.lAidUH).toBeGreaterThan(c.lOppUH);
            }
          }
        }
      }
    }
  });
});
