import React from 'react';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ReferenceLine,
} from 'recharts';
import { ShieldCheck, AlertOctagon } from 'lucide-react';
import type { Exp6Result } from '../../types/wpt';
import { exportToCsv } from '../../utils/export';
import { ChartCard } from './ChartCard';

export interface Exp6BoundaryProps {
  data: Exp6Result;
}

export const Exp6Boundary: React.FC<Exp6BoundaryProps> = ({ data }) => {
  const { unpoweredControl, openCircuitControl, acrylicControl, boundaries, curves } = data;

  const exportBoundaryCsv = (
    axisName: string,
    unit: string,
    points: { value: number; vOut: number; k: number }[],
    filename: string
  ) => {
    exportToCsv(
      filename,
      [`${axisName} (${unit})`, 'Vout (V)', 'k_effective'],
      points.map((p) => [p.value, Number(p.vOut.toFixed(4)), Number(p.k.toFixed(5))])
    );
  };

  return (
    <div className="h-full min-h-0 flex flex-col gap-2.5">
      {/* Control Baselines & Exact Failure Boundary Cards */}
      <div className="shrink-0 grid grid-cols-1 md:grid-cols-3 gap-2.5">
        {/* Unpowered Baseline */}
        <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-2.5 space-y-1">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-100 flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
              Unpowered Control Baseline
            </span>
            <span className="px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-300 text-[10px] font-mono">
              PASS
            </span>
          </div>
          <div className="grid grid-cols-2 gap-x-2 gap-y-0.5 text-[11px] font-mono tabular-nums text-slate-300">
            <div>P_out: {unpoweredControl.pOut.toFixed(2)} W</div>
            <div>P_in: {unpoweredControl.pInDC.toFixed(2)} W</div>
            <div>V_out: {unpoweredControl.vOut.toFixed(2)} V</div>
            <div>All Nodes: {unpoweredControl.temps.coilTempC.toFixed(1)} °C</div>
          </div>
        </div>

        {/* Open-Circuit Baseline */}
        <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-2.5 space-y-1">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-100 flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
              Open-Circuit Baseline
            </span>
            <span className="px-1.5 py-0.5 rounded bg-cyan-500/15 text-cyan-300 text-[10px] font-mono">
              I_rx = 0 A
            </span>
          </div>
          <div className="grid grid-cols-2 gap-x-2 gap-y-0.5 text-[11px] font-mono tabular-nums text-slate-300">
            <div>V_oc: {openCircuitControl.vOut.toFixed(2)} V</div>
            <div>P_out: {openCircuitControl.pOut.toFixed(2)} W</div>
            <div>P_in: {openCircuitControl.pInDC.toFixed(2)} W</div>
            <div>I_tx: {openCircuitControl.iTxRms.toFixed(2)} A</div>
          </div>
        </div>

        {/* Acrylic Dielectric Control */}
        <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-2.5 space-y-1">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-100 flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
              Acrylic 5mm Dielectric Control
            </span>
            <span className="px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-300 text-[10px] font-mono">
              NO EDDY LOSS
            </span>
          </div>
          <div className="grid grid-cols-2 gap-x-2 gap-y-0.5 text-[11px] font-mono tabular-nums text-slate-300">
            <div>P_FOD: {acrylicControl.pFodLoss.toFixed(2)} W</div>
            <div>T_FOD: {acrylicControl.fodTempC.toFixed(1)} °C</div>
            <div>V_out: {acrylicControl.vOut.toFixed(2)} V</div>
            <div>η: {acrylicControl.etaPct.toFixed(1)} %</div>
          </div>
        </div>
      </div>

      {/* Exact Failure Boundary Cards (V_out < 5.0 V) */}
      <div className="shrink-0 grid grid-cols-1 md:grid-cols-3 gap-2.5">
        {[boundaries.z, boundaries.dx, boundaries.theta].map((b) => (
          <div
            key={b.axis}
            className="bg-rose-950/25 border border-rose-500/40 rounded-xl p-2.5 flex items-center justify-between gap-2"
          >
            <div>
              <div className="text-[11px] font-medium text-rose-300 flex items-center gap-1.5">
                <AlertOctagon className="w-3.5 h-3.5" />
                {b.label} Boundary (V_out &lt; 5.0 V)
              </div>
              <div className="text-lg font-mono font-bold text-slate-100 tabular-nums mt-0.5">
                {b.axis}_fail = {b.failValue.toFixed(2)} {b.unit}
              </div>
              <div className="text-[11px] font-mono text-slate-400 tabular-nums">
                V_out = {b.vOutAtFail.toFixed(2)} V · k = {b.kAtFail.toFixed(4)}
              </div>
            </div>
            <span className="px-2 py-0.5 rounded bg-rose-500/20 text-rose-200 border border-rose-500/40 text-[10px] font-mono shrink-0">
              {b.crossedThreshold ? 'CROSSED' : 'BOUND'}
            </span>
          </div>
        ))}
      </div>

      {/* 3 Boundary Plots */}
      <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-3 gap-3">
        <ChartCard
          title="Axial Boundary: V_out(z)"
          subtitle={`Crosses 5.0 V at z_fail = ${boundaries.z.failValue.toFixed(2)} mm`}
          onExportCsv={() => exportBoundaryCsv('z', 'mm', curves.z, 'exp6_boundary_z.csv')}
          exportFilename="exp6_boundary_z.png"
          exportTitle="Exp 6: Axial Failure Boundary V_out(z) (5.0 V Threshold)"
        >
          <div className="w-full h-full min-h-[160px] lg:min-h-0">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={curves.z} margin={{ top: 10, right: 12, left: -6, bottom: 8 }}>
                <CartesianGrid stroke="#1e293b" strokeDasharray="3 3" />
                <XAxis
                  dataKey="value"
                  type="number"
                  domain={[2, 60]}
                  stroke="#64748b"
                  tick={{ fill: '#94a3b8', fontSize: 10 }}
                  label={{
                    value: 'z (mm)',
                    position: 'insideBottom',
                    offset: -4,
                    fill: '#94a3b8',
                    fontSize: 10,
                  }}
                />
                <YAxis
                  stroke="#64748b"
                  tick={{ fill: '#94a3b8', fontSize: 10 }}
                  label={{
                    value: 'V_out (V)',
                    angle: -90,
                    position: 'insideLeft',
                    fill: '#94a3b8',
                    fontSize: 10,
                  }}
                />
                <ReferenceLine
                  y={5.0}
                  stroke="#ef4444"
                  strokeDasharray="6 4"
                  label={{ value: '5.0 V', fill: '#ef4444', fontSize: 10, position: 'insideTopRight' }}
                />
                {boundaries.z.crossedThreshold && (
                  <ReferenceLine
                    x={boundaries.z.failValue}
                    stroke="#f59e0b"
                    strokeDasharray="4 3"
                  />
                )}
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0f172a',
                    borderColor: '#334155',
                    borderRadius: '8px',
                    fontSize: '11px',
                  }}
                  labelFormatter={(v) => `z = ${v} mm`}
                  formatter={(v: number) => [`${v.toFixed(2)} V`, 'V_out']}
                />
                <Line
                  type="monotone"
                  dataKey="vOut"
                  stroke="#22d3ee"
                  strokeWidth={2}
                  dot={false}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>

        <ChartCard
          title="Lateral Boundary: V_out(dx)"
          subtitle={`Crosses 5.0 V at dx_fail = ${boundaries.dx.failValue.toFixed(2)} mm`}
          onExportCsv={() => exportBoundaryCsv('dx', 'mm', curves.dx, 'exp6_boundary_dx.csv')}
          exportFilename="exp6_boundary_dx.png"
          exportTitle="Exp 6: Lateral Failure Boundary V_out(dx) (5.0 V Threshold)"
        >
          <div className="w-full h-full min-h-[160px] lg:min-h-0">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={curves.dx} margin={{ top: 10, right: 12, left: -6, bottom: 8 }}>
                <CartesianGrid stroke="#1e293b" strokeDasharray="3 3" />
                <XAxis
                  dataKey="value"
                  type="number"
                  domain={[0, 35]}
                  stroke="#64748b"
                  tick={{ fill: '#94a3b8', fontSize: 10 }}
                  label={{
                    value: 'dx (mm)',
                    position: 'insideBottom',
                    offset: -4,
                    fill: '#94a3b8',
                    fontSize: 10,
                  }}
                />
                <YAxis
                  stroke="#64748b"
                  tick={{ fill: '#94a3b8', fontSize: 10 }}
                  label={{
                    value: 'V_out (V)',
                    angle: -90,
                    position: 'insideLeft',
                    fill: '#94a3b8',
                    fontSize: 10,
                  }}
                />
                <ReferenceLine
                  y={5.0}
                  stroke="#ef4444"
                  strokeDasharray="6 4"
                  label={{ value: '5.0 V', fill: '#ef4444', fontSize: 10, position: 'insideTopRight' }}
                />
                {boundaries.dx.crossedThreshold && (
                  <ReferenceLine
                    x={boundaries.dx.failValue}
                    stroke="#f59e0b"
                    strokeDasharray="4 3"
                  />
                )}
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0f172a',
                    borderColor: '#334155',
                    borderRadius: '8px',
                    fontSize: '11px',
                  }}
                  labelFormatter={(v) => `dx = ${v} mm`}
                  formatter={(v: number) => [`${v.toFixed(2)} V`, 'V_out']}
                />
                <Line
                  type="monotone"
                  dataKey="vOut"
                  stroke="#4ade80"
                  strokeWidth={2}
                  dot={false}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>

        <ChartCard
          title="Angular Boundary: V_out(θ)"
          subtitle={`Crosses 5.0 V at θ_fail = ${boundaries.theta.failValue.toFixed(2)}°`}
          onExportCsv={() =>
            exportBoundaryCsv('theta', 'deg', curves.theta, 'exp6_boundary_theta.csv')
          }
          exportFilename="exp6_boundary_theta.png"
          exportTitle="Exp 6: Angular Failure Boundary V_out(θ) (5.0 V Threshold)"
        >
          <div className="w-full h-full min-h-[160px] lg:min-h-0">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={curves.theta} margin={{ top: 10, right: 12, left: -6, bottom: 8 }}>
                <CartesianGrid stroke="#1e293b" strokeDasharray="3 3" />
                <XAxis
                  dataKey="value"
                  type="number"
                  domain={[0, 60]}
                  stroke="#64748b"
                  tick={{ fill: '#94a3b8', fontSize: 10 }}
                  label={{
                    value: 'θ (°)',
                    position: 'insideBottom',
                    offset: -4,
                    fill: '#94a3b8',
                    fontSize: 10,
                  }}
                />
                <YAxis
                  stroke="#64748b"
                  tick={{ fill: '#94a3b8', fontSize: 10 }}
                  label={{
                    value: 'V_out (V)',
                    angle: -90,
                    position: 'insideLeft',
                    fill: '#94a3b8',
                    fontSize: 10,
                  }}
                />
                <ReferenceLine
                  y={5.0}
                  stroke="#ef4444"
                  strokeDasharray="6 4"
                  label={{ value: '5.0 V', fill: '#ef4444', fontSize: 10, position: 'insideTopRight' }}
                />
                {boundaries.theta.crossedThreshold && (
                  <ReferenceLine
                    x={boundaries.theta.failValue}
                    stroke="#f59e0b"
                    strokeDasharray="4 3"
                  />
                )}
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0f172a',
                    borderColor: '#334155',
                    borderRadius: '8px',
                    fontSize: '11px',
                  }}
                  labelFormatter={(v) => `θ = ${v}°`}
                  formatter={(v: number) => [`${v.toFixed(2)} V`, 'V_out']}
                />
                <Line
                  type="monotone"
                  dataKey="vOut"
                  stroke="#a78bfa"
                  strokeWidth={2}
                  dot={false}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>
      </div>
    </div>
  );
};
