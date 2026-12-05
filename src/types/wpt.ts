export type FodType = 'none' | 'acrylic' | 'aluminum' | 'copper';

export interface EnvironmentPerturbation {
  deltaAmbientC: number;
  deltaZMm: number;
  deltaDxMm: number;
  deltaThetaDeg: number;
  emiCouplingFrac: number;
  strayCapFrac: number;
  convectionFrac: number;
}

export interface WptParams {
  zMm: number;             // Axial gap 2..60 mm (default 10)
  dxMm: number;            // Lateral offset 0..35 mm (default 0)
  thetaDeg: number;        // Tilt angle 0..60 deg (default 0)
  freqKHz: number;         // Operating frequency 20..300 kHz (default 100)
  vdcSupply: number;       // DC supply voltage 0..24 V (default 12)
  iLimitA: number;         // Current limit A (default 5.0)
  loadOhm: number;         // Load resistance RL 1..500 ohm (default 20)
  ferriteEnabled: boolean; // 55x55x1.5mm MnZn ferrite + 0.1mm Cu backing (default true)
  resonantEnabled: boolean;// S-S 105.5nF compensation ON/OFF (default true)
  fodType: FodType;        // Foreign object in air gap (default 'none')
  powered: boolean;        // Supply ON/OFF (default true)
  openCircuit: boolean;    // Secondary open-circuit test (default false)
}

export interface CouplingResult {
  mAirUH: number;        // Air-core mutual inductance (uH)
  mEffectiveUH: number;  // Effective M incl. ferrite enhancement & FOD shielding (uH)
  ferriteFactor: number; // 1.0 when OFF, ~1.38-1.52 when ON
  kAir: number;          // Air-core k = M_air / sqrt(L1*L2)
  kEffective: number;    // Effective k, strictly 0 < k < 1
  l1EffectiveUH: number; // Effective L1 (uH)
  l2EffectiveUH: number; // Effective L2 (uH)
  lAidUH: number;        // Series-aiding inductance L1_eff + L2_eff + 2*M_eff (uH)
  lOppUH: number;        // Series-opposing inductance L1_eff + L2_eff - 2*M_eff (uH)
}

export interface WaveformSample {
  tUs: number; // Time in microseconds
  vTx: number; // Primary tank voltage (V)
  iTx: number; // Primary coil current (A)
}

export interface CircuitResult {
  coupling: CouplingResult;
  f0KHz: number;
  rsOhm: number;
  rReflectedOhm: number;
  rFodOhm: number;
  vdcEffective: number;
  iDcSupplyA: number;
  currentLimited: boolean;
  vTxRms: number;
  iTxRms: number;
  iRxRms: number;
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
  efficiencyPct: number;
  lossPct: number;
  relativeDropPct: number;
  belowThreshold: boolean;
  waveforms: WaveformSample[];
}

export interface ThermalSnapshot {
  coilTempC: number;
  ferriteTempC: number;
  mosfetTempC: number;
  fodTempC: number;
  ambientTempC: number;
}

export interface ThermalPoint extends ThermalSnapshot {
  timeMin: number; // 0, 3, 6, ..., 30
}

export interface ThermalScenarioResult {
  id: 'matched' | 'mismatched' | 'al_fod' | 'cu_fod';
  label: string;
  fodType: FodType;
  loadOhm: number;
  pOutW: number;
  pLossTotalW: number;
  pFodLossW: number;
  efficiencyPct: number;
  series: ThermalPoint[];
  finalTemps: ThermalSnapshot;
}

export interface Exp1Point {
  loadOhm: number;
  etaResFerrite: number;
  etaResAir: number;
  etaUncompFerrite: number;
  pOutResFerrite: number;
  pOutResAir: number;
  pOutUncompFerrite: number;
  vOutResFerrite: number;
  vOutResAir: number;
  vOutUncompFerrite: number;
}

export interface Exp1Result {
  points: Exp1Point[];
  referenceComparison: {
    condition: string;
    resonant: boolean;
    ferrite: boolean;
    mUH: number;
    k: number;
    vOut: number;
    pInDC: number;
    pAC: number;
    pOut: number;
    efficiencyPct: number;
    lossPct: number;
  }[];
}

export interface Exp2Point {
  zMm: number;
  mAirUH: number;
  mFerriteUH: number;
  kAir: number;
  kFerrite: number;
  vOutFerrite: number;
  vOutAir: number;
  pOutFerrite: number;
  pOutAir: number;
  pInDCFerrite: number;
  pACFerrite: number;
  etaFerrite: number;
  etaAir: number;
  lossPctFerrite: number;
  dPFerritePct: number;
}

export interface Exp3LateralPoint {
  dxMm: number;
  mUH: number;
  k: number;
  vOut: number;
  pInDC: number;
  pAC: number;
  pOut: number;
  etaPct: number;
  dPPct: number;
}

export interface Exp3AngularPoint {
  thetaDeg: number;
  mUH: number;
  k: number;
  vOut: number;
  pInDC: number;
  pAC: number;
  pOut: number;
  etaPct: number;
  dPPct: number;
}

export interface Exp3Result {
  lateral: Exp3LateralPoint[];
  angular: Exp3AngularPoint[];
}

export interface Exp4Point {
  freqKHz: number;
  vOutSS: number;
  vOutUncomp: number;
  pOutSS: number;
  pOutUncomp: number;
  pInDCSS: number;
  pACSS: number;
  etaSS: number;
  etaUncomp: number;
  phaseSSDeg: number;
  iTxSS: number;
}

export interface Exp5CombinedRow {
  timeMin: number;
  matchedCoilC: number;
  matchedMosfetC: number;
  mismatchedCoilC: number;
  mismatchedMosfetC: number;
  alCoilC: number;
  alFodC: number;
  cuCoilC: number;
  cuFodC: number;
}

export interface Exp5Result {
  scenarios: ThermalScenarioResult[];
  combinedSeries: Exp5CombinedRow[];
}

export interface BoundaryResult {
  axis: 'z' | 'dx' | 'theta';
  label: string;
  unit: string;
  failValue: number;
  vOutAtFail: number;
  kAtFail: number;
  searchMax: number;
  crossedThreshold: boolean;
}

export interface Exp6Result {
  unpoweredControl: {
    vOut: number;
    pInDC: number;
    pAC: number;
    pOut: number;
    etaPct: number;
    temps: ThermalSnapshot;
  };
  openCircuitControl: {
    vOut: number;
    pInDC: number;
    pAC: number;
    pOut: number;
    etaPct: number;
    iTxRms: number;
  };
  acrylicControl: {
    vOut: number;
    pOut: number;
    etaPct: number;
    pFodLoss: number;
    fodTempC: number;
    dPPct: number;
  };
  boundaries: {
    z: BoundaryResult;
    dx: BoundaryResult;
    theta: BoundaryResult;
  };
  curves: {
    z: { value: number; vOut: number; k: number }[];
    dx: { value: number; vOut: number; k: number }[];
    theta: { value: number; vOut: number; k: number }[];
  };
}
