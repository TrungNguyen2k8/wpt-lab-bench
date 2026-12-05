# Inductive WPT Lab Bench Simulator

Interactive dark-mode web simulator for a **Series-Series (S-S) Inductive Wireless Power Transfer (WPT)** laboratory bench built with React, TypeScript, Vite, Tailwind CSS, Three.js / React Three Fiber, and Recharts.

**Live Demo (GitHub Pages):** https://trungnguyen2k8.github.io/wpt-lab-bench/

## Highlights
- **Physics Engine (`src/physics/`)**:
  - 3D discretized Neumann mutual inductance $M(z, \Delta x, \theta)$ with clearance-preserving tilt geometry and temperature-dependent MnZn ferrite enhancement.
  - First-Harmonic Approximation (FHA) circuit solver with Dowell/Ferreira temperature-dependent Litz-wire AC resistance $R_s(f, T)$, 1D Dodd-Deeds conducting-slab eddy-current losses (Aluminum / Copper FOD), temperature-dependent MOSFET $R_{\text{DS(on)}}(T)$, Schottky bridge drop $V_f(T)$, polypropylene capacitor drift $C(T)$, and 5 A CC supply/bridge limiting.
  - 4-node coupled lumped RC thermal ODE (coil, ferrite, MOSFET, FOD) with electro-thermal feedback.
  - Real-time **Environment** toggle (Ornstein-Uhlenbeck laboratory micro-vibrations, ambient drift, and stray coupling at 120 FPS).
- **3D Interactive Bench & 120 FPS DSO (`src/components/Scene3D/`, `src/components/Dashboard/DsoMonitor.tsx`)**:
  - Real-time 3-axis stage, 15-turn planar spiral coils, toggleable MnZn ferrite + Cu EMI backing, insertable acrylic/Al/Cu FOD plates, magnetic flux lines, FLIR Ironbow IR Thermal View, and 120 Hz HiDPI 2-channel oscilloscope.
- **6 Automated Experiments & Publication Exports**:
  - Load sweep, axial distance sweep (Linear / Log-Log toggle), lateral & angular misalignment, 29-point frequency sweep, 30-min thermal run, and 5.0 V failure boundary + control tests.
  - One-click RFC-4180 CSV and high-resolution white-background PNG export on every experiment tab.

## Local Development
```bash
npm install
npm run dev
npm test
npm run build
```
