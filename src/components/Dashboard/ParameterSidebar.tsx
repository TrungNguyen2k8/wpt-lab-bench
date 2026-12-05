import React from 'react';
import { RotateCcw, Power, Shield, Cpu, Zap, AlertTriangle } from 'lucide-react';
import type { FodType, WptParams } from '../../types/wpt';
import { DEFAULT_PARAMS, F0_KHZ } from '../../physics';

export interface ParameterSidebarProps {
  params: WptParams;
  onChange: (next: WptParams) => void;
  onReset: () => void;
}

interface LabPreset {
  id: string;
  label: string;
  badge?: string;
  params: WptParams;
}

const LAB_PRESETS: LabPreset[] = [
  {
    id: 'ref-matched',
    label: 'Matched Resonant',
    badge: 'REF',
    params: { ...DEFAULT_PARAMS },
  },
  {
    id: 'air-core',
    label: 'Air-Core',
    params: { ...DEFAULT_PARAMS, ferriteEnabled: false },
  },
  {
    id: 'uncompensated',
    label: 'Uncompensated',
    params: { ...DEFAULT_PARAMS, resonantEnabled: false },
  },
  {
    id: 'al-fod',
    label: 'Al FOD Fault',
    badge: 'FAULT',
    params: { ...DEFAULT_PARAMS, fodType: 'aluminum' },
  },
  {
    id: 'cu-fod',
    label: 'Cu FOD Fault',
    badge: 'FAULT',
    params: { ...DEFAULT_PARAMS, fodType: 'copper' },
  },
  {
    id: 'near-5v',
    label: 'Near 5V Limit',
    badge: '5V',
    params: { ...DEFAULT_PARAMS, zMm: 27 },
  },
  {
    id: 'unpowered',
    label: 'Unpowered Control',
    badge: 'CTRL',
    params: { ...DEFAULT_PARAMS, powered: false },
  },
];

const FOD_OPTIONS: { value: FodType; label: string }[] = [
  { value: 'none', label: 'None' },
  { value: 'acrylic', label: 'Acrylic 5mm' },
  { value: 'aluminum', label: 'Al 1mm' },
  { value: 'copper', label: 'Cu 1mm' },
];

function isPresetActive(current: WptParams, preset: WptParams): boolean {
  return (
    current.zMm === preset.zMm &&
    current.dxMm === preset.dxMm &&
    current.thetaDeg === preset.thetaDeg &&
    current.freqKHz === preset.freqKHz &&
    current.vdcSupply === preset.vdcSupply &&
    current.loadOhm === preset.loadOhm &&
    current.ferriteEnabled === preset.ferriteEnabled &&
    current.resonantEnabled === preset.resonantEnabled &&
    current.fodType === preset.fodType &&
    current.powered === preset.powered &&
    current.openCircuit === preset.openCircuit
  );
}

interface SliderControlProps {
  label: string;
  symbol: React.ReactNode;
  value: number;
  min: number;
  max: number;
  step: number;
  unit: string;
  decimals?: number;
  onChange: (value: number) => void;
  quickSnap?: { label: string; value: number };
}

const MathSym: React.FC<{ base: string; sub?: string }> = ({ base, sub }) => (
  <span className="inline-flex items-baseline font-serif italic leading-none">
    <span>{base}</span>
    {sub && <sub className="not-italic font-sans text-[0.72em] ml-0.5 leading-none">{sub}</sub>}
  </span>
);

const SliderControl: React.FC<SliderControlProps> = ({
  label,
  symbol,
  value,
  min,
  max,
  step,
  unit,
  decimals = 0,
  onChange,
  quickSnap,
}) => {
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-xs">
          <span className="font-mono text-cyan-400 font-semibold">{symbol}</span>
          <span className="text-slate-300">{label}</span>
        </div>
        <div className="flex items-center gap-1.5">
          {quickSnap && (
            <button
              type="button"
              onClick={() => onChange(quickSnap.value)}
              className={`px-1.5 py-0.5 rounded text-[10px] font-mono border transition-colors ${
                Math.abs(value - quickSnap.value) < 1e-6
                  ? 'bg-cyan-500/20 text-cyan-300 border-cyan-500/40'
                  : 'bg-slate-800 text-slate-400 hover:text-slate-200 border-slate-700'
              }`}
              title={`Snap to ${quickSnap.label}`}
            >
              {quickSnap.label}
            </button>
          )}
          <span className="font-mono text-xs text-slate-100 tabular-nums bg-slate-950 border border-slate-800 px-1.5 py-0.5 rounded min-w-[64px] text-right">
            {value.toFixed(decimals)} {unit}
          </span>
        </div>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(parseFloat(e.target.value))}
        className="w-full h-1.5 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-cyan-400"
      />
      <div className="flex justify-between text-[10px] font-mono text-slate-500 tabular-nums">
        <span>
          {min} {unit}
        </span>
        <span>
          {max} {unit}
        </span>
      </div>
    </div>
  );
};

interface ToggleRowProps {
  label: string;
  sublabel?: React.ReactNode;
  checked: boolean;
  onChange: (checked: boolean) => void;
  icon?: React.ReactNode;
  accent?: 'cyan' | 'emerald' | 'amber' | 'rose';
}

const ToggleRow: React.FC<ToggleRowProps> = ({
  label,
  sublabel,
  checked,
  onChange,
  icon,
  accent = 'cyan',
}) => {
  const trackColors: Record<NonNullable<ToggleRowProps['accent']>, string> = {
    cyan: checked ? 'bg-cyan-500' : 'bg-slate-700',
    emerald: checked ? 'bg-emerald-500' : 'bg-slate-700',
    amber: checked ? 'bg-amber-500' : 'bg-slate-700',
    rose: checked ? 'bg-rose-500' : 'bg-slate-700',
  };

  return (
    <button
      type="button"
      onClick={() => onChange(!checked)}
      role="switch"
      aria-checked={checked}
      className="w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg bg-slate-950/70 hover:bg-slate-900 border border-slate-800 transition-colors text-left"
    >
      <div className="flex items-center gap-2 min-w-0">
        {icon && <span className="shrink-0 text-slate-400">{icon}</span>}
        <div className="min-w-0">
          <div className="text-xs font-medium text-slate-200 truncate">{label}</div>
          {sublabel && <div className="text-[10px] text-slate-400 truncate">{sublabel}</div>}
        </div>
      </div>
      <div className="flex items-center gap-1.5 shrink-0">
        <span
          className={`text-[10px] font-mono font-semibold ${
            checked ? 'text-slate-100' : 'text-slate-500'
          }`}
        >
          {checked ? 'ON' : 'OFF'}
        </span>
        <span
          className={`w-8 h-4 rounded-full p-0.5 transition-colors flex items-center ${trackColors[accent]}`}
        >
          <span
            className={`w-3 h-3 rounded-full bg-white shadow transition-transform ${
              checked ? 'translate-x-4' : 'translate-x-0'
            }`}
          />
        </span>
      </div>
    </button>
  );
};

export const ParameterSidebar: React.FC<ParameterSidebarProps> = ({
  params,
  onChange,
  onReset,
}) => {
  const updateField = <K extends keyof WptParams>(key: K, val: WptParams[K]) => {
    onChange({ ...params, [key]: val });
  };

  return (
    <aside className="w-full lg:h-full bg-slate-900/95 border border-slate-800 rounded-xl shadow-xl flex flex-col overflow-hidden">
      <div className="flex items-center justify-between border-b border-slate-800 px-4 pt-4 pb-3 shrink-0 bg-slate-900/95">
        <div>
          <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-200">
            Bench Controls
          </h2>
          <p className="text-[11px] text-slate-400 mt-0.5">
            Geometry, Resonance &amp; Fault Injection
          </p>
        </div>
        <button
          type="button"
          onClick={onReset}
          className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-medium bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 transition-colors"
          title="Reset to Matched Resonant state"
        >
          <RotateCcw className="w-3 h-3" />
          <span>Reset</span>
        </button>
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto sidebar-scroll px-4 py-3.5 space-y-4">
        {/* 7 Lab Presets */}
      <section className="space-y-2">
        <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
          Lab Presets
        </div>
        <div className="grid grid-cols-2 gap-1.5">
          {LAB_PRESETS.map((preset) => {
            const active = isPresetActive(params, preset.params);
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => onChange({ ...preset.params })}
                className={`px-2 py-1.5 rounded-lg text-[11px] font-medium border text-left transition-colors flex items-center justify-between gap-1 ${
                  active
                    ? 'bg-cyan-500/20 text-cyan-200 border-cyan-500/50'
                    : 'bg-slate-950/70 hover:bg-slate-800/80 text-slate-300 border-slate-800'
                }`}
              >
                <span className="truncate">{preset.label}</span>
                {preset.badge && (
                  <span
                    className={`text-[9px] font-mono px-1 py-0.2 rounded shrink-0 ${
                      preset.badge === 'FAULT'
                        ? 'bg-rose-500/20 text-rose-300'
                        : preset.badge === '5V'
                          ? 'bg-amber-500/20 text-amber-300'
                          : 'bg-slate-800 text-slate-400'
                    }`}
                  >
                    {preset.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </section>

      {/* Sliders */}
      <section className="space-y-3 border-t border-slate-800 pt-3">
        <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
          3-Axis Alignment &amp; Drive
        </div>

        <SliderControl
          label="Axial Gap"
          symbol={<MathSym base="z" />}
          value={params.zMm}
          min={2}
          max={60}
          step={0.5}
          unit="mm"
          decimals={1}
          onChange={(v) => updateField('zMm', v)}
        />

        <SliderControl
          label="Lateral Offset"
          symbol={<MathSym base="Δx" />}
          value={params.dxMm}
          min={0}
          max={35}
          step={0.5}
          unit="mm"
          decimals={1}
          onChange={(v) => updateField('dxMm', v)}
        />

        <SliderControl
          label="Tilt Angle"
          symbol={<MathSym base="θ" />}
          value={params.thetaDeg}
          min={0}
          max={60}
          step={1}
          unit="°"
          decimals={0}
          onChange={(v) => updateField('thetaDeg', v)}
        />

        <SliderControl
          label="Frequency"
          symbol={<MathSym base="f" />}
          value={params.freqKHz}
          min={20}
          max={300}
          step={1}
          unit="kHz"
          decimals={0}
          quickSnap={{ label: `f₀ (${F0_KHZ.toFixed(0)} kHz)`, value: F0_KHZ }}
          onChange={(v) => updateField('freqKHz', v)}
        />

        <SliderControl
          label="DC Supply"
          symbol={<MathSym base="V" sub="DC" />}
          value={params.vdcSupply}
          min={0}
          max={24}
          step={0.5}
          unit="V"
          decimals={1}
          onChange={(v) => updateField('vdcSupply', v)}
        />

        <SliderControl
          label="Load Resistance"
          symbol={<MathSym base="R" sub="L" />}
          value={params.loadOhm}
          min={1}
          max={500}
          step={1}
          unit="Ω"
          decimals={0}
          quickSnap={{ label: '20 Ω', value: 20 }}
          onChange={(v) => updateField('loadOhm', v)}
        />
      </section>

      {/* Toggles */}
      <section className="space-y-1.5 border-t border-slate-800 pt-3">
        <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1">
          Circuit &amp; Core Hardware
        </div>

        <ToggleRow
          label="Power Supply"
          sublabel="DC Bus Enable (0–24 V / 5A CC)"
          checked={params.powered}
          onChange={(v) => updateField('powered', v)}
          icon={<Power className="w-3.5 h-3.5" />}
          accent="emerald"
        />

        <ToggleRow
          label="S-S Compensation (105.5 nF)"
          sublabel="Series-Series Resonant Capacitors"
          checked={params.resonantEnabled}
          onChange={(v) => updateField('resonantEnabled', v)}
          icon={<Zap className="w-3.5 h-3.5" />}
          accent="cyan"
        />

        <ToggleRow
          label="Ferrite + Cu Shielding"
          sublabel="55×55×1.5 mm MnZn + 0.1 mm Cu"
          checked={params.ferriteEnabled}
          onChange={(v) => updateField('ferriteEnabled', v)}
          icon={<Shield className="w-3.5 h-3.5" />}
          accent="cyan"
        />

        <ToggleRow
          label="Secondary Open-Circuit"
          sublabel={
            <span>
              Isolates Load (<MathSym base="I" sub="rx" /> = 0 A)
            </span>
          }
          checked={params.openCircuit}
          onChange={(v) => updateField('openCircuit', v)}
          icon={<Cpu className="w-3.5 h-3.5" />}
          accent="amber"
        />
      </section>

      {/* FOD Selector */}
      <section className="space-y-2 border-t border-slate-800 pt-3">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Foreign Object (FOD)
          </span>
          {params.fodType === 'aluminum' || params.fodType === 'copper' ? (
            <span className="inline-flex items-center gap-1 text-[10px] font-mono text-rose-400">
              <AlertTriangle className="w-3 h-3" /> Eddy Loss
            </span>
          ) : null}
        </div>
        <div className="grid grid-cols-2 gap-1.5">
          {FOD_OPTIONS.map((opt) => {
            const active = params.fodType === opt.value;
            const isMetal = opt.value === 'aluminum' || opt.value === 'copper';
            return (
              <button
                key={opt.value}
                type="button"
                onClick={() => updateField('fodType', opt.value)}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                  active
                    ? isMetal
                      ? 'bg-rose-500/20 text-rose-200 border-rose-500/50'
                      : 'bg-cyan-500/20 text-cyan-200 border-cyan-500/50'
                    : 'bg-slate-950/70 hover:bg-slate-800 text-slate-300 border-slate-800'
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      </section>
      </div>
    </aside>
  );
};
