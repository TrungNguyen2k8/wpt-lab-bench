import React, { Component, useEffect, useRef, useState } from 'react';
import { Canvas, useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import { Flame, RotateCcw, AlertTriangle, Zap } from 'lucide-react';
import type { CouplingResult, ThermalSnapshot, WptParams } from '../../types/wpt';
import { SpiralCoilMesh } from './SpiralCoilMesh';
import { StageHardware } from './StageHardware';
import { FluxLines, type RxPose } from './FluxLines';
import { getIronbowCssGradient, tempToHex } from './ThermalShader';

export interface WptStage3DProps {
  params: WptParams;
  coupling: CouplingResult;
  thermal: ThermalSnapshot;
  irMode: boolean;
  onToggleIrMode: () => void;
  circuitPowerOutW?: number;
}

const DEFAULT_CAM_POS: [number, number, number] = [8.0, 4.8, 9.2];
const DEFAULT_CAM_TARGET: [number, number, number] = [0.6, 1.7, -0.5];

interface ErrorBoundaryProps {
  children: React.ReactNode;
  params: WptParams;
  coupling: CouplingResult;
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

class WebGLErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || 'WebGL context initialization failed.',
    };
  }

  render() {
    if (this.state.hasError) {
      const { params, coupling } = this.props;
      return (
        <div className="w-full h-full min-h-[360px] flex flex-col items-center justify-center bg-slate-950/90 text-slate-200 p-6 text-center">
          <AlertTriangle className="w-8 h-8 text-amber-400 mb-3" />
          <h3 className="text-sm font-semibold text-slate-100">
            3D WebGL Viewport Unavailable
          </h3>
          <p className="text-xs text-slate-400 mt-1 max-w-md">{this.state.message}</p>
          <div className="mt-4 grid grid-cols-4 gap-3 text-xs font-mono bg-slate-900/90 border border-slate-800 rounded-lg px-4 py-2.5">
            <div>
              <span className="text-slate-500">z:</span> {params.zMm.toFixed(1)} mm
            </div>
            <div>
              <span className="text-slate-500">dx:</span> {params.dxMm.toFixed(1)} mm
            </div>
            <div>
              <span className="text-slate-500">θ:</span> {params.thetaDeg}°
            </div>
            <div>
              <span className="text-slate-500">k:</span> {coupling.kEffective.toFixed(3)}
            </div>
          </div>
          <button
            type="button"
            onClick={() => this.setState({ hasError: false, message: '' })}
            className="mt-4 px-3 py-1.5 rounded-md bg-slate-800 hover:bg-slate-700 text-xs font-medium text-slate-200 border border-slate-700 transition-colors"
          >
            Retry 3D Stage
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

interface CameraRigProps {
  resetCounter: number;
}

const CameraRig: React.FC<CameraRigProps> = ({ resetCounter }) => {
  const controlsRef = useRef<React.ComponentRef<typeof OrbitControls>>(null);
  const { camera } = useThree();

  useEffect(() => {
    if (resetCounter === 0) return;
    camera.position.set(...DEFAULT_CAM_POS);
    if (controlsRef.current) {
      controlsRef.current.target.set(...DEFAULT_CAM_TARGET);
      controlsRef.current.update();
    }
  }, [resetCounter, camera]);

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      target={DEFAULT_CAM_TARGET}
      enableDamping
      dampingFactor={0.08}
      minDistance={5}
      maxDistance={28}
      maxPolarAngle={Math.PI * 0.62}
    />
  );
};

interface SceneContentProps {
  params: WptParams;
  coupling: CouplingResult;
  thermal: ThermalSnapshot;
  irMode: boolean;
  resetCounter: number;
}

const SceneContent: React.FC<SceneContentProps> = ({
  params,
  coupling,
  thermal,
  irMode,
  resetCounter,
}) => {
  const initialY =
    (params.zMm + 4.0 + 25 * Math.sin(Math.abs((params.thetaDeg * Math.PI) / 180))) / 10;

  const rxPoseRef = useRef<RxPose>({
    x: params.dxMm / 10,
    y: initialY,
    thetaRad: (params.thetaDeg * Math.PI) / 180,
  });

  const isPowerOn = params.powered && params.vdcSupply > 0;

  return (
    <>
      <color attach="background" args={[irMode ? '#040212' : '#070b14']} />
      <fog attach="fog" args={[irMode ? '#040212' : '#070b14', 22, 42]} />

      {/* Clean procedural studio lighting (no external HDRI network fetches) */}
      <ambientLight intensity={irMode ? 0.35 : 0.65} />
      <hemisphereLight
        args={[irMode ? '#3b0764' : '#bae6fd', '#0f172a', irMode ? 0.45 : 0.7]}
      />
      <directionalLight
        position={[9, 14, 10]}
        intensity={irMode ? 0.65 : 1.5}
        color={irMode ? '#cbd5e1' : '#f8fafc'}
      />
      <directionalLight
        position={[-10, 7, -8]}
        intensity={irMode ? 0.35 : 0.75}
        color="#38bdf8"
      />
      <pointLight
        position={[0, 3.5, 4]}
        intensity={isPowerOn && !irMode ? 0.6 : 0.15}
        color="#f59e0b"
        distance={15}
      />

      {/* Subtle optical bench grid */}
      <gridHelper
        args={[24, 24, irMode ? '#1e1b4b' : '#1e293b', irMode ? '#0f172a' : '#0f172a']}
        position={[0.6, -1.28, -0.4]}
      />

      {/* 3-Axis Lab Bench Hardware + Animated Rx Gimbal Cradle */}
      <StageHardware
        params={params}
        thermal={thermal}
        irMode={irMode}
        rxPoseRef={rxPoseRef}
        rxChildren={
          <SpiralCoilMesh
            role="rx"
            ferriteEnabled={params.ferriteEnabled}
            irMode={irMode}
            coilTempC={thermal.coilTempC}
            ferriteTempC={thermal.ferriteTempC}
            ambientTempC={thermal.ambientTempC}
            powered={isPowerOn}
          />
        }
      />

      {/* Stationary Tx Spiral Coil Assembly at origin y = 0 */}
      <SpiralCoilMesh
        role="tx"
        ferriteEnabled={params.ferriteEnabled}
        irMode={irMode}
        coilTempC={thermal.coilTempC}
        ferriteTempC={thermal.ferriteTempC}
        ambientTempC={thermal.ambientTempC}
        powered={isPowerOn}
      />

      {/* 3D Magnetic Flux Loop Curves & Eddy-Current Swirl Rings */}
      <FluxLines
        coupling={coupling}
        powered={params.powered}
        vdcSupply={params.vdcSupply}
        zMm={params.zMm}
        fodType={params.fodType}
        irMode={irMode}
        rxPoseRef={rxPoseRef}
      />

      <CameraRig resetCounter={resetCounter} />
    </>
  );
};

export const WptStage3D: React.FC<WptStage3DProps> = ({
  params,
  coupling,
  thermal,
  irMode,
  onToggleIrMode,
  circuitPowerOutW,
}) => {
  const [resetCounter, setResetCounter] = useState(0);
  const isPowerOn = params.powered && params.vdcSupply > 0;

  const tempItems = [
    { label: 'Tx Coil', tempC: thermal.coilTempC },
    { label: 'Ferrite', tempC: thermal.ferriteTempC },
    { label: 'MOSFET', tempC: thermal.mosfetTempC },
    { label: 'FOD', tempC: thermal.fodTempC },
  ];

  return (
    <div className="w-full h-full min-h-0 flex flex-col rounded-xl overflow-hidden bg-[#070b14] border border-slate-800/80 select-none">
      {/* External Top Toolbar: Geometry Readouts & Stage Controls (never obscures 3D view) */}
      <div className="shrink-0 flex flex-wrap items-center justify-between gap-2 px-3 py-2 bg-slate-950/95 border-b border-slate-800/90">
        <div className="flex flex-wrap items-center gap-1.5">
          <div className="flex items-center gap-2.5 text-xs font-mono tabular-nums text-slate-200">
            <span>
              <span className="font-serif italic text-slate-400">z</span>{' '}
              <span className="text-cyan-300 font-semibold">{params.zMm.toFixed(1)}</span>
              <span className="text-slate-500"> mm</span>
            </span>
            <span className="text-slate-700">|</span>
            <span>
              <span className="font-serif italic text-slate-400">Δx</span>{' '}
              <span className="text-cyan-300 font-semibold">{params.dxMm.toFixed(1)}</span>
              <span className="text-slate-500"> mm</span>
            </span>
            <span className="text-slate-700">|</span>
            <span>
              <span className="font-serif italic text-slate-400">θ</span>{' '}
              <span className="text-cyan-300 font-semibold">{params.thetaDeg}</span>
              <span className="text-slate-500">°</span>
            </span>
            <span className="text-slate-700">|</span>
            <span>
              <span className="font-serif italic text-slate-400">k</span>{' '}
              <span className="text-emerald-300 font-semibold">
                {coupling.kEffective.toFixed(3)}
              </span>
            </span>
            {circuitPowerOutW !== undefined && (
              <>
                <span className="text-slate-700">|</span>
                <span className="flex items-center gap-1">
                  <Zap className="w-3.5 h-3.5 text-amber-400" />
                  <span className="font-serif italic text-slate-400">
                    P<sub className="not-italic font-sans text-[0.72em]">out</sub>
                  </span>{' '}
                  <span className="text-amber-300 font-semibold">
                    {circuitPowerOutW.toFixed(2)} W
                  </span>
                </span>
              </>
            )}
          </div>

          {!isPowerOn && (
            <div className="px-2 py-0.5 rounded-md bg-rose-950/80 border border-rose-700/60 text-[10px] font-mono font-semibold text-rose-200">
              SUPPLY OFF
            </div>
          )}
          {params.fodType !== 'none' && (
            <div className="px-2 py-0.5 rounded-md bg-amber-950/80 border border-amber-700/60 text-[10px] font-mono font-semibold text-amber-200 uppercase">
              FOD: {params.fodType}
            </div>
          )}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onToggleIrMode}
            className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium border transition-all ${
              irMode
                ? 'bg-gradient-to-r from-purple-700/90 to-orange-600/90 border-orange-400/70 text-white'
                : 'bg-slate-900 hover:bg-slate-800 border-slate-700/80 text-slate-200'
            }`}
            title="Toggle Ironbow FLIR Thermal View"
          >
            <Flame className={`w-3.5 h-3.5 ${irMode ? 'text-yellow-200' : 'text-orange-400'}`} />
            <span>IR Thermal View</span>
          </button>

          <button
            type="button"
            onClick={() => setResetCounter((c) => c + 1)}
            className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium bg-slate-900 hover:bg-slate-800 border border-slate-700/80 text-slate-200 transition-colors"
            title="Reset 3D Camera View"
          >
            <RotateCcw className="w-3.5 h-3.5 text-slate-400" />
            <span>Reset Camera</span>
          </button>
        </div>
      </div>

      {/* Unobstructed 3D Canvas Viewport */}
      <div className="relative flex-1 min-h-[260px] lg:min-h-0 w-full">
        <WebGLErrorBoundary params={params} coupling={coupling}>
          <Canvas
            camera={{ position: DEFAULT_CAM_POS, fov: 36, near: 0.1, far: 80 }}
            dpr={[1, 2]}
            gl={{ antialias: true, powerPreference: 'high-performance' }}
          >
            <SceneContent
              params={params}
              coupling={coupling}
              thermal={thermal}
              irMode={irMode}
              resetCounter={resetCounter}
            />
          </Canvas>
        </WebGLErrorBoundary>
      </div>

      {/* External Bottom Bar: FLIR Ironbow Colorbar & Component Temp Readouts (visible in IR mode) */}
      {irMode && (
        <div className="shrink-0 flex flex-wrap items-center justify-between gap-3 px-3 py-2 bg-slate-950/95 border-t border-slate-800/90">
          {/* Component temp readouts */}
          <div className="flex flex-wrap items-center gap-4">
            {tempItems.map((item) => (
              <div key={item.label} className="flex items-center gap-1.5 text-xs">
                <span
                  className="inline-block w-2.5 h-2.5 rounded-full border border-white/25 shrink-0"
                  style={{ backgroundColor: tempToHex(item.tempC) }}
                />
                <span className="text-slate-400">{item.label}:</span>
                <span className="font-mono tabular-nums font-semibold text-slate-100">
                  {item.tempC.toFixed(1)} °C
                </span>
              </div>
            ))}
          </div>

          {/* FLIR Ironbow Colorbar (25 °C - 110 °C) */}
          <div className="flex items-center gap-2.5 min-w-[240px]">
            <span className="text-[10px] font-mono text-slate-300 whitespace-nowrap">
              FLIR 25–110 °C
            </span>
            <div className="flex-1">
              <div
                className="w-full h-2 rounded-sm border border-slate-700/80"
                style={{ background: getIronbowCssGradient() }}
              />
              <div className="flex justify-between text-[9px] font-mono tabular-nums text-slate-400 mt-0.5">
                <span>25°</span>
                <span>55°</span>
                <span>75°</span>
                <span>110°C</span>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
