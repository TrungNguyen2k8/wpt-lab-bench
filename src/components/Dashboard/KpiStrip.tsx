import React from 'react';
import type { CircuitResult, ThermalSnapshot, WptParams } from '../../types/wpt';
import { V_OUT_FAILURE_THRESHOLD_V } from '../../physics';

export interface KpiStripProps {
  circuit: CircuitResult;
  thermal: ThermalSnapshot;
  params: WptParams;
}

interface MathVarProps {
  symbol: string;
  sub?: string;
  italic?: boolean;
  className?: string;
}

const MathVar: React.FC<MathVarProps> = ({
  symbol,
  sub,
  italic = true,
  className = '',
}) => (
  <span
    className={`inline-flex items-baseline font-serif leading-none ${
      italic ? 'italic' : 'not-italic'
    } ${className}`}
  >
    <span>{symbol}</span>
    {sub && (
      <sub className="not-italic font-sans text-[0.68em] font-medium ml-[1px] leading-none tracking-normal">
        {sub}
      </sub>
    )}
  </span>
);

function getHottestNode(thermal: ThermalSnapshot): { label: string; tempC: number } {
  const nodes: { label: string; tempC: number }[] = [
    { label: 'Coil', tempC: thermal.coilTempC },
    { label: 'Ferrite', tempC: thermal.ferriteTempC },
    { label: 'MOSFET', tempC: thermal.mosfetTempC },
    { label: 'FOD', tempC: thermal.fodTempC },
  ];
  return nodes.reduce((max, n) => (n.tempC > max.tempC ? n : max), nodes[0]);
}

export const KpiStrip: React.FC<KpiStripProps> = ({ circuit, thermal, params }) => {
  const { coupling } = circuit;
  const hottest = getHottestNode(thermal);
  const peakTempC = hottest.tempC;
  const totalLossW = Math.max(0, circuit.pInDC - circuit.pOut);

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-6 gap-3">
      {/* 1. Mutual Inductance & Coupling */}
      <div className="min-h-[144px] 2xl:min-h-[156px] bg-slate-900/95 border border-slate-800 rounded-xl p-3.5 flex flex-col justify-between gap-2.5 overflow-hidden">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Mutual Coupling
          </span>
          <span className="px-1.5 py-0.5 rounded bg-slate-950/90 border border-slate-800 text-[11px] text-cyan-300 whitespace-nowrap shrink-0">
            <MathVar symbol="M" />, <MathVar symbol="k" />
          </span>
        </div>

        <div className="flex items-baseline gap-1.5 whitespace-nowrap">
          <MathVar symbol="M" className="text-base text-slate-400" />
          <span className="text-slate-500 text-sm font-mono">=</span>
          <span className="text-xl font-mono font-semibold text-cyan-300 tabular-nums">
            {coupling.mEffectiveUH.toFixed(2)}
          </span>
          <span className="text-xs font-mono text-slate-400">µH</span>
        </div>

        <div className="border-t border-slate-800/80 pt-2 space-y-1">
          <div className="flex items-center justify-between gap-2 text-xs whitespace-nowrap">
            <span className="text-slate-400">
              <MathVar symbol="k" />
            </span>
            <span className="font-mono text-slate-200 tabular-nums">
              {coupling.kEffective.toFixed(4)}
            </span>
          </div>
          <div className="flex items-center justify-between gap-2 text-xs whitespace-nowrap">
            <span className="text-slate-400">
              <MathVar symbol="M" /> / <MathVar symbol="M" sub="air" />
            </span>
            <span className="font-mono text-slate-300 tabular-nums">
              {params.ferriteEnabled ? `×${coupling.ferriteFactor.toFixed(2)}` : '1.00 (Air)'}
            </span>
          </div>
          <div className="flex items-center justify-between gap-2 text-xs whitespace-nowrap">
            <span className="text-slate-400">
              <MathVar symbol="L" sub="aid" />
            </span>
            <span className="font-mono text-slate-200 tabular-nums">
              {coupling.lAidUH.toFixed(2)} µH
            </span>
          </div>
          <div className="flex items-center justify-between gap-2 text-xs whitespace-nowrap">
            <span className="text-slate-400">
              <MathVar symbol="L" sub="opp" />
            </span>
            <span className="font-mono text-slate-300 tabular-nums">
              {coupling.lOppUH.toFixed(2)} µH
            </span>
          </div>
        </div>
      </div>

      {/* 2. Output Voltage */}
      <div
        className={`min-h-[144px] 2xl:min-h-[156px] border rounded-xl p-3.5 flex flex-col justify-between gap-2.5 overflow-hidden ${
          circuit.belowThreshold
            ? 'bg-rose-950/35 border-rose-500/50'
            : 'bg-slate-900/95 border-slate-800'
        }`}
      >
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Output Voltage
          </span>
          {circuit.belowThreshold ? (
            <span className="px-1.5 py-0.5 rounded bg-rose-500/20 text-rose-300 border border-rose-500/40 text-[10px] font-mono font-bold whitespace-nowrap shrink-0">
              FAULT &lt; {V_OUT_FAILURE_THRESHOLD_V.toFixed(1)} V
            </span>
          ) : (
            <span className="px-1.5 py-0.5 rounded bg-slate-950/90 border border-slate-800 text-[11px] text-emerald-300 whitespace-nowrap shrink-0">
              <MathVar symbol="V" sub="out" />
            </span>
          )}
        </div>

        <div className="flex items-baseline gap-1.5 whitespace-nowrap">
          <MathVar symbol="V" sub="out" className="text-base text-slate-400" />
          <span className="text-slate-500 text-sm font-mono">=</span>
          <span
            className={`text-xl font-mono font-semibold tabular-nums ${
              circuit.belowThreshold ? 'text-rose-300' : 'text-emerald-300'
            }`}
          >
            {circuit.vOut.toFixed(2)}
          </span>
          <span className="text-xs font-mono text-slate-400">V</span>
        </div>

        <div className="border-t border-slate-800/80 pt-2 space-y-1.5">
          <div className="flex items-center justify-between gap-2 text-xs whitespace-nowrap">
            <span className="text-slate-400">
              <MathVar symbol="I" sub="out" />
            </span>
            <span className="font-mono text-slate-200 tabular-nums">
              {params.openCircuit ? '0.000 A (OC)' : `${circuit.iOut.toFixed(3)} A`}
            </span>
          </div>
          <div className="flex items-center justify-between gap-2 text-xs whitespace-nowrap">
            <span className="text-slate-400">
              <MathVar symbol="V" sub="th" /> = {V_OUT_FAILURE_THRESHOLD_V.toFixed(2)} V
            </span>
            <span
              className={`font-mono font-semibold ${
                circuit.belowThreshold ? 'text-rose-300' : 'text-emerald-400'
              }`}
            >
              {circuit.belowThreshold ? 'LOW' : 'OK'}
            </span>
          </div>
        </div>
      </div>

      {/* 3. Power Flow */}
      <div className="min-h-[144px] 2xl:min-h-[156px] bg-slate-900/95 border border-slate-800 rounded-xl p-3.5 flex flex-col justify-between gap-2.5 overflow-hidden">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Power Flow
          </span>
          <span className="px-1.5 py-0.5 rounded bg-slate-950/90 border border-slate-800 text-[11px] text-slate-200 whitespace-nowrap shrink-0">
            <MathVar symbol="P" sub="out" />
          </span>
        </div>

        <div className="flex items-baseline gap-1.5 whitespace-nowrap">
          <MathVar symbol="P" sub="out" className="text-base text-slate-400" />
          <span className="text-slate-500 text-sm font-mono">=</span>
          <span className="text-xl font-mono font-semibold text-slate-100 tabular-nums">
            {circuit.pOut.toFixed(2)}
          </span>
          <span className="text-xs font-mono text-slate-400">W</span>
        </div>

        <div className="border-t border-slate-800/80 pt-2 space-y-1.5">
          <div className="flex items-center justify-between gap-2 text-xs whitespace-nowrap">
            <span className="text-slate-400">
              <MathVar symbol="P" sub="AC" />
            </span>
            <span className="font-mono text-slate-200 tabular-nums">
              {circuit.pAC.toFixed(2)} W
            </span>
          </div>
          <div className="flex items-center justify-between gap-2 text-xs whitespace-nowrap">
            <span className="text-slate-400">
              <MathVar symbol="P" sub="in,DC" />
            </span>
            <span className="font-mono text-slate-300 tabular-nums">
              {circuit.pInDC.toFixed(2)} W
            </span>
          </div>
        </div>
      </div>

      {/* 4. Efficiency & Loss */}
      <div className="min-h-[144px] 2xl:min-h-[156px] bg-slate-900/95 border border-slate-800 rounded-xl p-3.5 flex flex-col justify-between gap-2.5 overflow-hidden">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Efficiency &amp; Loss
          </span>
          <span className="px-1.5 py-0.5 rounded bg-slate-950/90 border border-slate-800 text-[11px] text-cyan-300 whitespace-nowrap shrink-0">
            <MathVar symbol="η" />, <MathVar symbol="L" />
          </span>
        </div>

        <div className="flex items-baseline gap-1.5 whitespace-nowrap">
          <MathVar symbol="η" className="text-base text-slate-400" />
          <span className="text-slate-500 text-sm font-mono">=</span>
          <span className="text-xl font-mono font-semibold text-cyan-300 tabular-nums">
            {circuit.efficiencyPct.toFixed(1)}
          </span>
          <span className="text-xs font-mono text-slate-400">%</span>
        </div>

        <div className="border-t border-slate-800/80 pt-2 space-y-1.5">
          <div className="flex items-center justify-between gap-2 text-xs whitespace-nowrap">
            <span className="text-slate-400">
              <MathVar symbol="L" /> = 100% − <MathVar symbol="η" />
            </span>
            <span className="font-mono text-slate-200 tabular-nums">
              {circuit.lossPct.toFixed(1)} %
            </span>
          </div>
          {circuit.pFodLoss > 0 ? (
            <div className="flex items-center justify-between gap-2 text-xs whitespace-nowrap">
              <span className="text-rose-300/90">
                <MathVar symbol="P" sub="FOD" />
              </span>
              <span className="font-mono text-rose-300 tabular-nums">
                {circuit.pFodLoss.toFixed(2)} W
              </span>
            </div>
          ) : (
            <div className="flex items-center justify-between gap-2 text-xs whitespace-nowrap">
              <span className="text-slate-400">
                <MathVar symbol="P" sub="loss" />
              </span>
              <span className="font-mono text-slate-300 tabular-nums">
                {totalLossW.toFixed(2)} W
              </span>
            </div>
          )}
        </div>
      </div>

      {/* 5. Relative Power Drop */}
      <div className="min-h-[144px] 2xl:min-h-[156px] bg-slate-900/95 border border-slate-800 rounded-xl p-3.5 flex flex-col justify-between gap-2.5 overflow-hidden">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Rel. Power Drop
          </span>
          <span className="px-1.5 py-0.5 rounded bg-slate-950/90 border border-slate-800 text-[11px] text-slate-200 whitespace-nowrap shrink-0">
            <MathVar symbol="Δ" italic={false} />
            <MathVar symbol="P" />
          </span>
        </div>

        <div className="flex items-baseline gap-1.5 whitespace-nowrap">
          <span className="text-base text-slate-400 inline-flex items-baseline">
            <MathVar symbol="Δ" italic={false} />
            <MathVar symbol="P" />
          </span>
          <span className="text-slate-500 text-sm font-mono">=</span>
          <span
            className={`text-xl font-mono font-semibold tabular-nums ${
              circuit.relativeDropPct > 25 ? 'text-amber-300' : 'text-slate-100'
            }`}
          >
            {circuit.relativeDropPct.toFixed(1)}
          </span>
          <span className="text-xs font-mono text-slate-400">%</span>
        </div>

        <div className="border-t border-slate-800/80 pt-2 space-y-1.5">
          <div className="text-[11px] text-slate-400 whitespace-nowrap">
            (<MathVar symbol="P" sub="ref" /> − <MathVar symbol="P" sub="out" />) /{' '}
            <MathVar symbol="P" sub="ref" />
          </div>
          <div className="flex items-center justify-between gap-2 text-[11px] whitespace-nowrap">
            <span className="text-slate-400">
              Ref (<MathVar symbol="f" sub="0" />, <MathVar symbol="R" sub="L" />)
            </span>
            <span className="font-mono text-slate-300 tabular-nums">
              {circuit.f0KHz.toFixed(0)} kHz, 20 Ω
            </span>
          </div>
        </div>
      </div>

      {/* 6. Peak Temperature & DC Supply */}
      <div
        className={`min-h-[144px] 2xl:min-h-[156px] border rounded-xl p-3.5 flex flex-col justify-between gap-2.5 overflow-hidden ${
          circuit.currentLimited
            ? 'bg-amber-950/35 border-amber-500/50'
            : 'bg-slate-900/95 border-slate-800'
        }`}
      >
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Thermal &amp; Supply
          </span>
          {circuit.currentLimited ? (
            <span className="px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-500/40 text-[10px] font-mono font-bold whitespace-nowrap shrink-0">
              5 A CC LIMIT
            </span>
          ) : (
            <span className="px-1.5 py-0.5 rounded bg-slate-950/90 border border-slate-800 text-[11px] text-amber-300 whitespace-nowrap shrink-0">
              <MathVar symbol="T" sub="max" /> · {hottest.label}
            </span>
          )}
        </div>

        <div className="flex items-baseline gap-1.5 whitespace-nowrap">
          <MathVar symbol="T" sub="max" className="text-base text-slate-400" />
          <span className="text-slate-500 text-sm font-mono">=</span>
          <span
            className={`text-xl font-mono font-semibold tabular-nums ${
              peakTempC >= 75
                ? 'text-rose-300'
                : peakTempC >= 50
                  ? 'text-amber-300'
                  : 'text-slate-100'
            }`}
          >
            {peakTempC.toFixed(1)}
          </span>
          <span className="text-xs font-mono text-slate-400">°C</span>
        </div>

        <div className="border-t border-slate-800/80 pt-2 space-y-1.5">
          <div className="flex items-center justify-between gap-2 text-xs whitespace-nowrap">
            <span className="text-slate-400">
              <MathVar symbol="I" sub="DC" />
            </span>
            <span
              className={`font-mono tabular-nums ${
                circuit.currentLimited ? 'text-amber-300 font-semibold' : 'text-slate-200'
              }`}
            >
              {circuit.iDcSupplyA.toFixed(2)} A
            </span>
          </div>
          <div className="flex items-center justify-between gap-2 text-xs whitespace-nowrap">
            <span className="text-slate-400">
              <MathVar symbol="V" sub="DC,eff" />
            </span>
            <span className="font-mono text-slate-300 tabular-nums">
              {circuit.vdcEffective.toFixed(1)} V
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
