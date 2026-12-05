import { WptParams } from '../types/wpt';

export const N_TURNS = 15;
export const D_IN_MM = 20;
export const D_OUT_MM = 50;
export const R_IN_M = 0.010;
export const R_OUT_M = 0.025;

export const LITZ_STRANDS = 100;
export const STRAND_DIAM_MM = 0.10;
export const RHO_CU = 1.68e-8;

export const L_NOMINAL_H = 24.0e-6;
export const C_NOMINAL_F = 105.5e-9;
export const RS_100KHZ_OHM = 0.25;

export const F0_HZ = 1 / (2 * Math.PI * Math.sqrt(L_NOMINAL_H * C_NOMINAL_F));
export const F0_KHZ = F0_HZ / 1000;

export const DIODE_VF_V = 0.32;
export const C_SMOOTH_UF = 100;

export const R_DS_ON_OHM = 0.12;
export const AMBIENT_TEMP_C = 25.0;
export const V_OUT_FAILURE_THRESHOLD_V = 5.0;

// Electromagnetic & temperature-dependent physical constants (T_ref = 25 °C)
export const MU_0 = 4 * Math.PI * 1e-7;
export const ALPHA_CU = 0.00393; // Copper resistivity tempco (1/K)
export const ALPHA_AL = 0.00390; // Aluminum resistivity tempco (1/K)
export const ALPHA_MOSFET_RDS = 0.0055; // Si MOSFET R_DS(on) tempco (1/K)
export const DIODE_VF_TEMPCO_V_PER_K = -0.0016; // Schottky barrier Vf tempco (V/K)
export const CAP_PP_TEMPCO = -2.0e-4; // Polypropylene film capacitor C(T) tempco (1/K)
export const FERRITE_MU_TEMPCO = 8.0e-4; // MnZn ferrite permeability tempco below Curie (1/K)
export const RHO_CU_25 = 1.72e-8; // Copper resistivity at 25 °C (ohm*m)
export const RHO_AL_25 = 2.82e-8; // Aluminum resistivity at 25 °C (ohm*m)
export const FOD_PLATE_THICKNESS_M = 0.001; // 1 mm metallic FOD plate thickness

export const DEFAULT_PARAMS: WptParams = {
  zMm: 10,
  dxMm: 0,
  thetaDeg: 0,
  freqKHz: 100,
  vdcSupply: 12,
  iLimitA: 5.0,
  loadOhm: 20,
  ferriteEnabled: true,
  resonantEnabled: true,
  fodType: 'none',
  powered: true,
  openCircuit: false,
};
