import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Cpu, Box, BarChart3, Wind } from 'lucide-react';
import type { EnvironmentPerturbation, WptParams } from './types/wpt';
import {
  DEFAULT_PARAMS,
  ZERO_ENVIRONMENT,
  stepEnvironment,
  solveCircuit,
  solveElectroThermalSteadyState,
  runExp1OperatingCondition,
  runExp2AxialSweep,
  runExp3MisalignmentSweep,
  runExp4FrequencySweep,
  runExp5ThermalRun,
  runExp6BoundaryControl,
} from './physics';
import { WptStage3D } from './components/Scene3D';
import {
  ParameterSidebar,
  KpiStrip,
  DsoMonitor,
  ExperimentTabs,
} from './components/Dashboard';

type AppView = 'simulation' | 'experiments';

const TARGET_FRAME_MS = 1000 / 120;

function getLiveStatus(params: WptParams, circuit: ReturnType<typeof solveCircuit>) {
  if (!params.powered || params.vdcSupply <= 0) {
    return {
      label: 'UNPOWERED',
      classes: 'bg-slate-800 text-slate-300 border-slate-700',
      dot: 'bg-slate-400',
    };
  }
  if (params.openCircuit) {
    return {
      label: 'OPEN-CIRCUIT',
      classes: 'bg-amber-500/15 text-amber-300 border-amber-500/40',
      dot: 'bg-amber-400',
    };
  }
  if (circuit.belowThreshold) {
    return {
      label: 'FAULT < 5.0V',
      classes: 'bg-rose-500/15 text-rose-300 border-rose-500/40',
      dot: 'bg-rose-400',
    };
  }
  if (circuit.currentLimited) {
    return {
      label: '5A CC LIMIT',
      classes: 'bg-amber-500/15 text-amber-300 border-amber-500/40',
      dot: 'bg-amber-400',
    };
  }
  if (params.fodType === 'aluminum' || params.fodType === 'copper') {
    return {
      label: `FOD FAULT (${params.fodType.toUpperCase()})`,
      classes: 'bg-rose-500/15 text-rose-300 border-rose-500/40',
      dot: 'bg-rose-400',
    };
  }
  return {
    label: 'NOMINAL RESONANT',
    classes: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40',
    dot: 'bg-emerald-400',
  };
}

export function App(): React.ReactElement {
  const [params, setParams] = useState<WptParams>(() => ({ ...DEFAULT_PARAMS }));
  const [irMode, setIrMode] = useState(false);
  const [activeView, setActiveView] = useState<AppView>('simulation');
  const [environmentEnabled, setEnvironmentEnabled] = useState(false);
  const [envState, setEnvState] = useState<EnvironmentPerturbation>(ZERO_ENVIRONMENT);
  const envRef = useRef<EnvironmentPerturbation>(ZERO_ENVIRONMENT);

  // 120 FPS real-time laboratory environmental perturbation loop (hidden fluctuations; ideal devices)
  useEffect(() => {
    if (!environmentEnabled) {
      envRef.current = ZERO_ENVIRONMENT;
      setEnvState(ZERO_ENVIRONMENT);
      return;
    }

    let rafId = 0;
    let lastTime = performance.now();
    const startTime = lastTime;

    const tick = (now: number) => {
      rafId = requestAnimationFrame(tick);
      const elapsedMs = now - lastTime;
      if (elapsedMs < TARGET_FRAME_MS - 0.5) return;

      const dtSec = Math.min(elapsedMs / 1000, 0.1);
      lastTime = now;
      const next = stepEnvironment(
        envRef.current,
        dtSec,
        (now - startTime) / 1000
      );
      envRef.current = next;
      setEnvState(next);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [environmentEnabled]);

  // Self-consistent coupled electro-thermal equilibrium
  const { circuit, thermal } = useMemo(
    () =>
      solveElectroThermalSteadyState(
        params,
        environmentEnabled ? envState : ZERO_ENVIRONMENT
      ),
    [params, environmentEnabled, envState]
  );

  // Memoized 6-experiment characterization sweeps (unaffected by 120 FPS live env loop)
  const exp1 = useMemo(() => runExp1OperatingCondition(), []);
  const exp2 = useMemo(() => runExp2AxialSweep(), []);
  const exp3 = useMemo(() => runExp3MisalignmentSweep(), []);
  const exp4 = useMemo(() => runExp4FrequencySweep(), []);
  const exp5 = useMemo(() => runExp5ThermalRun(), []);
  const exp6 = useMemo(() => runExp6BoundaryControl(), []);

  const status = getLiveStatus(params, circuit);

  return (
    <div className="min-h-screen lg:h-screen lg:overflow-hidden bg-[#06090f] text-slate-100 flex flex-col">
      {/* Top Header Bar with 2-Tab View Switcher & Environment Button */}
      <header className="border-b border-slate-800/90 bg-slate-950/90 backdrop-blur px-4 lg:px-5 py-2.5 sticky top-0 lg:static shrink-0 z-30">
        <div className="max-w-[1920px] mx-auto flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-cyan-500/15 border border-cyan-500/40 flex items-center justify-center">
              <Cpu className="w-4 h-4 text-cyan-400" />
            </div>
            <div>
              <h1 className="text-sm sm:text-base font-bold tracking-tight text-slate-100">
                Inductive WPT Lab Bench Simulator
              </h1>
              <div className="text-[11px] font-mono text-slate-400">
                S-S Topology •{' '}
                <span className="font-serif italic">f</span> = {params.freqKHz.toFixed(1)} kHz •{' '}
                <span className="font-serif italic">
                  f<sub className="not-italic font-sans text-[0.75em]">0</sub>
                </span>{' '}
                = {circuit.f0KHz.toFixed(1)} kHz • 24 µH / 105.5 nF
              </div>
            </div>
          </div>

          {/* Primary 2-Tab Navigation */}
          <nav
            className="inline-flex items-center rounded-xl bg-slate-900 border border-slate-800 p-1 gap-1"
            role="tablist"
            aria-label="Workspace View"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeView === 'simulation'}
              onClick={() => setActiveView('simulation')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                activeView === 'simulation'
                  ? 'bg-cyan-500/20 text-cyan-200 border border-cyan-500/50 shadow-sm'
                  : 'text-slate-400 hover:text-slate-200 border border-transparent'
              }`}
            >
              <Box className="w-3.5 h-3.5" />
              <span>Live Simulation</span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={activeView === 'experiments'}
              onClick={() => setActiveView('experiments')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                activeView === 'experiments'
                  ? 'bg-cyan-500/20 text-cyan-200 border border-cyan-500/50 shadow-sm'
                  : 'text-slate-400 hover:text-slate-200 border border-transparent'
              }`}
            >
              <BarChart3 className="w-3.5 h-3.5" />
              <span>6-Experiment Suite</span>
            </button>
          </nav>

          <div className="flex items-center gap-2">
            {/* Laboratory Environment Perturbation Toggle (errors hidden, real-time physical effect only) */}
            <button
              type="button"
              role="switch"
              aria-checked={environmentEnabled}
              onClick={() => setEnvironmentEnabled((prev) => !prev)}
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium border transition-all ${
                environmentEnabled
                  ? 'bg-emerald-500/15 text-emerald-200 border-emerald-500/50'
                  : 'bg-slate-900 hover:bg-slate-800 text-slate-300 border-slate-700'
              }`}
              title="Simulate tiny real-time laboratory environmental fluctuations (ambient air, micro-vibration, stray coupling); ideal zero-error instruments"
            >
              <Wind
                className={`w-3.5 h-3.5 ${
                  environmentEnabled ? 'text-emerald-300' : 'text-slate-400'
                }`}
              />
              <span>Environment</span>
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  environmentEnabled ? 'bg-emerald-400 animate-pulse' : 'bg-slate-600'
                }`}
              />
            </button>

            <div
              className={`inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-mono font-semibold border ${status.classes}`}
            >
              <span className={`w-2 h-2 rounded-full ${status.dot}`} />
              <span>{status.label}</span>
            </div>
          </div>
        </div>
      </header>

      {/* Main Engineering Workspace */}
      <main className="flex-1 lg:min-h-0 lg:overflow-hidden max-w-[1920px] w-full mx-auto flex flex-col lg:flex-row">
        {activeView === 'simulation' ? (
          <>
            {/* Frame 1: Independent Bench Controls Sidebar */}
            <div className="w-full lg:w-[324px] xl:w-[344px] shrink-0 p-3 lg:py-3 lg:pl-3 lg:pr-1.5 lg:h-full flex flex-col">
              <ParameterSidebar
                params={params}
                onChange={setParams}
                onReset={() => setParams({ ...DEFAULT_PARAMS })}
              />
            </div>

            {/* Frame 2: Zero-Overflow Simulation Stage + DSO + KPI Strip */}
            <div className="flex-1 min-w-0 w-full lg:h-full lg:overflow-hidden p-3 lg:py-3 lg:pl-1.5 lg:pr-3 flex flex-col gap-3">
              <div className="flex-1 lg:min-h-0 grid grid-cols-1 lg:grid-cols-12 gap-3">
                <div className="lg:col-span-7 xl:col-span-8 min-h-[340px] lg:min-h-0 h-full">
                  <WptStage3D
                    params={params}
                    coupling={circuit.coupling}
                    thermal={thermal}
                    irMode={irMode}
                    onToggleIrMode={() => setIrMode((prev) => !prev)}
                    circuitPowerOutW={circuit.pOut}
                  />
                </div>

                <div className="lg:col-span-5 xl:col-span-4 min-h-[260px] lg:min-h-0 h-full">
                  <DsoMonitor circuit={circuit} freqKHz={params.freqKHz} />
                </div>
              </div>

              <div className="shrink-0">
                <KpiStrip circuit={circuit} thermal={thermal} params={params} />
              </div>
            </div>
          </>
        ) : (
          /* Tab 2: Full-Width 6-Experiment Characterization Suite (Bench Controls hidden) */
          <div className="flex-1 min-w-0 w-full lg:h-full lg:overflow-hidden p-3 flex flex-col">
            <ExperimentTabs
              exp1={exp1}
              exp2={exp2}
              exp3={exp3}
              exp4={exp4}
              exp5={exp5}
              exp6={exp6}
            />
          </div>
        )}
      </main>
    </div>
  );
}

export default App;
