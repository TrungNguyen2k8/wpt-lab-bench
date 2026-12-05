import React from 'react';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import { Download } from 'lucide-react';
import type { Exp1Result } from '../../types/wpt';
import { exportToCsv } from '../../utils/export';
import { ChartCard } from './ChartCard';

export interface Exp1OperatingProps {
  data: Exp1Result;
}

const EXP1_CSV_HEADERS = [
  'RL (Ohm)',
  'eta_SS_Ferrite (%)',
  'eta_SS_Air (%)',
  'eta_Uncomp_Ferrite (%)',
  'Pout_SS_Ferrite (W)',
  'Pout_SS_Air (W)',
  'Pout_Uncomp_Ferrite (W)',
  'Vout_SS_Ferrite (V)',
  'Vout_SS_Air (V)',
  'Vout_Uncomp_Ferrite (V)',
];

export const Exp1Operating: React.FC<Exp1OperatingProps> = ({ data }) => {
  const handleExportCsv = () => {
    const rows = data.points.map((p) => [
      p.loadOhm,
      Number(p.etaResFerrite.toFixed(4)),
      Number(p.etaResAir.toFixed(4)),
      Number(p.etaUncompFerrite.toFixed(4)),
      Number(p.pOutResFerrite.toFixed(4)),
      Number(p.pOutResAir.toFixed(4)),
      Number(p.pOutUncompFerrite.toFixed(4)),
      Number(p.vOutResFerrite.toFixed(4)),
      Number(p.vOutResAir.toFixed(4)),
      Number(p.vOutUncompFerrite.toFixed(4)),
    ]);
    exportToCsv('exp1_operating_load_sweep.csv', EXP1_CSV_HEADERS, rows);
  };

  const handleExportRefTableCsv = () => {
    const headers = [
      'Condition',
      'Resonant',
      'Ferrite',
      'M (uH)',
      'k',
      'Vout (V)',
      'PinDC (W)',
      'PAC (W)',
      'Pout (W)',
      'Efficiency (%)',
      'Loss (%)',
    ];
    const rows = data.referenceComparison.map((r) => [
      r.condition,
      r.resonant ? 'ON' : 'OFF',
      r.ferrite ? 'ON' : 'OFF',
      Number(r.mUH.toFixed(4)),
      Number(r.k.toFixed(5)),
      Number(r.vOut.toFixed(4)),
      Number(r.pInDC.toFixed(4)),
      Number(r.pAC.toFixed(4)),
      Number(r.pOut.toFixed(4)),
      Number(r.efficiencyPct.toFixed(4)),
      Number(r.lossPct.toFixed(4)),
    ]);
    exportToCsv('exp1_reference_comparison_20ohm.csv', headers, rows);
  };

  return (
    <div className="h-full min-h-0 flex flex-col gap-2.5">
      <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-2 gap-3">
        <ChartCard
          title="System Efficiency η (%) vs Load Resistance R_L"
          subtitle="z = 10 mm, f = f₀ (100 kHz), V_DC = 12 V (R_L = 1–500 Ω)"
          onExportCsv={handleExportCsv}
          exportFilename="exp1_efficiency_vs_load.png"
          exportTitle="Exp 1: Efficiency η (%) vs Load Resistance R_L (z = 10 mm, f = 100 kHz)"
        >
          <div className="w-full h-full min-h-[160px] lg:min-h-0">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={data.points} margin={{ top: 10, right: 16, left: 0, bottom: 10 }}>
                <CartesianGrid stroke="#1e293b" strokeDasharray="3 3" />
                <XAxis
                  dataKey="loadOhm"
                  type="number"
                  domain={[1, 500]}
                  stroke="#64748b"
                  tick={{ fill: '#94a3b8', fontSize: 11 }}
                  label={{
                    value: 'Load Resistance R_L (Ω)',
                    position: 'insideBottom',
                    offset: -4,
                    fill: '#94a3b8',
                    fontSize: 11,
                  }}
                />
                <YAxis
                  domain={[0, 100]}
                  stroke="#64748b"
                  tick={{ fill: '#94a3b8', fontSize: 11 }}
                  label={{
                    value: 'Efficiency η (%)',
                    angle: -90,
                    position: 'insideLeft',
                    fill: '#94a3b8',
                    fontSize: 11,
                  }}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0f172a',
                    borderColor: '#334155',
                    borderRadius: '8px',
                    fontSize: '12px',
                  }}
                  labelFormatter={(v) => `R_L = ${v} Ω`}
                  formatter={(value: number, name: string) => [`${value.toFixed(2)} %`, name]}
                />
                <Legend wrapperStyle={{ fontSize: '11px', paddingTop: '6px' }} />
                <Line
                  type="monotone"
                  dataKey="etaResFerrite"
                  name="S-S + Ferrite"
                  stroke="#22d3ee"
                  strokeWidth={2.2}
                  dot={{ r: 2.5 }}
                />
                <Line
                  type="monotone"
                  dataKey="etaResAir"
                  name="S-S Air-Core"
                  stroke="#4ade80"
                  strokeWidth={2}
                  dot={{ r: 2 }}
                />
                <Line
                  type="monotone"
                  dataKey="etaUncompFerrite"
                  name="Uncompensated"
                  stroke="#f59e0b"
                  strokeWidth={2}
                  strokeDasharray="5 3"
                  dot={{ r: 2 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>

        <ChartCard
          title="Output Power P_out (W) vs Load Resistance R_L"
          subtitle="5A CC Supply Limit enforced at low R_L (< 10 Ω)"
          onExportCsv={handleExportCsv}
          exportFilename="exp1_pout_vs_load.png"
          exportTitle="Exp 1: Output Power P_out (W) vs Load Resistance R_L (z = 10 mm, f = 100 kHz)"
        >
          <div className="w-full h-full min-h-[160px] lg:min-h-0">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={data.points} margin={{ top: 10, right: 16, left: 0, bottom: 10 }}>
                <CartesianGrid stroke="#1e293b" strokeDasharray="3 3" />
                <XAxis
                  dataKey="loadOhm"
                  type="number"
                  domain={[1, 500]}
                  stroke="#64748b"
                  tick={{ fill: '#94a3b8', fontSize: 11 }}
                  label={{
                    value: 'Load Resistance R_L (Ω)',
                    position: 'insideBottom',
                    offset: -4,
                    fill: '#94a3b8',
                    fontSize: 11,
                  }}
                />
                <YAxis
                  stroke="#64748b"
                  tick={{ fill: '#94a3b8', fontSize: 11 }}
                  label={{
                    value: 'Output Power P_out (W)',
                    angle: -90,
                    position: 'insideLeft',
                    fill: '#94a3b8',
                    fontSize: 11,
                  }}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0f172a',
                    borderColor: '#334155',
                    borderRadius: '8px',
                    fontSize: '12px',
                  }}
                  labelFormatter={(v) => `R_L = ${v} Ω`}
                  formatter={(value: number, name: string) => [`${value.toFixed(2)} W`, name]}
                />
                <Legend wrapperStyle={{ fontSize: '11px', paddingTop: '6px' }} />
                <Line
                  type="monotone"
                  dataKey="pOutResFerrite"
                  name="S-S + Ferrite"
                  stroke="#22d3ee"
                  strokeWidth={2.2}
                  dot={{ r: 2.5 }}
                />
                <Line
                  type="monotone"
                  dataKey="pOutResAir"
                  name="S-S Air-Core"
                  stroke="#4ade80"
                  strokeWidth={2}
                  dot={{ r: 2 }}
                />
                <Line
                  type="monotone"
                  dataKey="pOutUncompFerrite"
                  name="Uncompensated"
                  stroke="#f59e0b"
                  strokeWidth={2}
                  strokeDasharray="5 3"
                  dot={{ r: 2 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>
      </div>

      {/* 4-Row Reference Comparison Table */}
      <div className="shrink-0 bg-slate-900/90 border border-slate-800 rounded-xl p-3 shadow-lg">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
          <div className="flex flex-wrap items-baseline gap-2">
            <h3 className="text-xs sm:text-sm font-semibold text-slate-100">
              Reference Operating Condition Comparison (R_L = 20 Ω, z = 10 mm, f = f₀)
            </h3>
            <p className="text-[11px] text-slate-400">
              S-S Resonance &amp; MnZn Ferrite + Cu EMI Shielding ablation summary
            </p>
          </div>
          <button
            type="button"
            onClick={handleExportRefTableCsv}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-medium bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 transition-colors"
          >
            <Download className="w-3.5 h-3.5 text-emerald-400" />
            <span>Export Table CSV</span>
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-slate-800 text-slate-400 font-mono text-[11px]">
                <th className="py-1.5 pr-3">Condition</th>
                <th className="py-1.5 px-2">S-S</th>
                <th className="py-1.5 px-2">Ferrite</th>
                <th className="py-1.5 px-2 text-right">M (µH)</th>
                <th className="py-1.5 px-2 text-right">k</th>
                <th className="py-1.5 px-2 text-right">V_out (V)</th>
                <th className="py-1.5 px-2 text-right">P_in,DC (W)</th>
                <th className="py-1.5 px-2 text-right">P_AC (W)</th>
                <th className="py-1.5 px-2 text-right">P_out (W)</th>
                <th className="py-1.5 px-2 text-right">η (%)</th>
                <th className="py-1.5 pl-2 text-right">Loss L (%)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70 font-mono tabular-nums">
              {data.referenceComparison.map((row) => (
                <tr key={row.condition} className="hover:bg-slate-800/40 transition-colors">
                  <td className="py-1 pr-3 font-sans font-medium text-slate-200">
                    {row.condition}
                  </td>
                  <td className="py-1 px-2">
                    <span
                      className={`px-1.5 py-0.5 rounded text-[10px] ${
                        row.resonant
                          ? 'bg-cyan-500/15 text-cyan-300'
                          : 'bg-slate-800 text-slate-400'
                      }`}
                    >
                      {row.resonant ? 'ON' : 'OFF'}
                    </span>
                  </td>
                  <td className="py-1 px-2">
                    <span
                      className={`px-1.5 py-0.5 rounded text-[10px] ${
                        row.ferrite
                          ? 'bg-emerald-500/15 text-emerald-300'
                          : 'bg-slate-800 text-slate-400'
                      }`}
                    >
                      {row.ferrite ? 'ON' : 'OFF'}
                    </span>
                  </td>
                  <td className="py-1 px-2 text-right text-slate-200">{row.mUH.toFixed(2)}</td>
                  <td className="py-1 px-2 text-right text-slate-300">{row.k.toFixed(4)}</td>
                  <td className="py-1 px-2 text-right text-slate-100">{row.vOut.toFixed(2)}</td>
                  <td className="py-1 px-2 text-right text-slate-300">{row.pInDC.toFixed(2)}</td>
                  <td className="py-1 px-2 text-right text-slate-300">{row.pAC.toFixed(2)}</td>
                  <td className="py-1 px-2 text-right text-emerald-300 font-semibold">
                    {row.pOut.toFixed(2)}
                  </td>
                  <td className="py-1 px-2 text-right text-cyan-300 font-semibold">
                    {row.efficiencyPct.toFixed(1)}%
                  </td>
                  <td className="py-1 pl-2 text-right text-amber-300">
                    {row.lossPct.toFixed(1)}%
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
