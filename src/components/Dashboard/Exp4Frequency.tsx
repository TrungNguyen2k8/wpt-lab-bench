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
  ReferenceLine,
} from 'recharts';
import type { Exp4Point } from '../../types/wpt';
import { exportToCsv } from '../../utils/export';
import { ChartCard } from './ChartCard';

export interface Exp4FrequencyProps {
  data: Exp4Point[];
}

const EXP4_CSV_HEADERS = [
  'f (kHz)',
  'Vout_SS (V)',
  'Vout_Uncomp (V)',
  'Pout_SS (W)',
  'Pout_Uncomp (W)',
  'PinDC_SS (W)',
  'PAC_SS (W)',
  'eta_SS (%)',
  'eta_Uncomp (%)',
  'phase_SS (deg)',
  'Itx_SS (A)',
];

export const Exp4Frequency: React.FC<Exp4FrequencyProps> = ({ data }) => {
  const handleExportCsv = () => {
    const rows = data.map((p) => [
      p.freqKHz,
      Number(p.vOutSS.toFixed(4)),
      Number(p.vOutUncomp.toFixed(4)),
      Number(p.pOutSS.toFixed(4)),
      Number(p.pOutUncomp.toFixed(4)),
      Number(p.pInDCSS.toFixed(4)),
      Number(p.pACSS.toFixed(4)),
      Number(p.etaSS.toFixed(4)),
      Number(p.etaUncomp.toFixed(4)),
      Number(p.phaseSSDeg.toFixed(4)),
      Number(p.iTxSS.toFixed(4)),
    ]);
    exportToCsv('exp4_frequency_sweep.csv', EXP4_CSV_HEADERS, rows);
  };

  return (
    <div className="h-full min-h-0 grid grid-cols-1 lg:grid-cols-2 gap-3">
      {/* V_out vs Frequency */}
      <ChartCard
        title="Output Voltage V_out(f) vs Frequency (40–180 kHz)"
        subtitle="29-point sweep (5 kHz steps): S-S Resonant vs Uncompensated"
        onExportCsv={handleExportCsv}
        exportFilename="exp4_vout_vs_frequency.png"
        exportTitle="Exp 4: Output Voltage V_out(f) — S-S vs Uncompensated (40–180 kHz)"
      >
        <div className="w-full h-full min-h-[180px] lg:min-h-0">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={data} margin={{ top: 10, right: 16, left: 0, bottom: 10 }}>
              <CartesianGrid stroke="#1e293b" strokeDasharray="3 3" />
              <XAxis
                dataKey="freqKHz"
                type="number"
                domain={[40, 180]}
                stroke="#64748b"
                tick={{ fill: '#94a3b8', fontSize: 11 }}
                label={{
                  value: 'Frequency f (kHz)',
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
                  value: 'Output Voltage V_out (V)',
                  angle: -90,
                  position: 'insideLeft',
                  fill: '#94a3b8',
                  fontSize: 11,
                }}
              />
              <ReferenceLine
                x={100}
                stroke="#22d3ee"
                strokeDasharray="5 4"
                strokeWidth={1.4}
                label={{
                  value: 'f0 = 100 kHz',
                  fill: '#22d3ee',
                  fontSize: 11,
                  position: 'insideTopRight',
                }}
              />
              <ReferenceLine
                y={5.0}
                stroke="#ef4444"
                strokeDasharray="6 4"
                strokeWidth={1.5}
                label={{
                  value: '5.0 V Threshold',
                  fill: '#ef4444',
                  fontSize: 11,
                  position: 'insideBottomRight',
                }}
              />
              <Tooltip
                contentStyle={{
                  backgroundColor: '#0f172a',
                  borderColor: '#334155',
                  borderRadius: '8px',
                  fontSize: '12px',
                }}
                labelFormatter={(v) => `f = ${v} kHz`}
                formatter={(value: number, name: string) => [`${value.toFixed(2)} V`, name]}
              />
              <Legend wrapperStyle={{ fontSize: '11px', paddingTop: '6px' }} />
              <Line
                type="monotone"
                dataKey="vOutSS"
                name="V_out S-S Resonant (V)"
                stroke="#22d3ee"
                strokeWidth={2.2}
                dot={{ r: 2 }}
              />
              <Line
                type="monotone"
                dataKey="vOutUncomp"
                name="V_out Uncompensated (V)"
                stroke="#f59e0b"
                strokeWidth={2}
                strokeDasharray="5 3"
                dot={{ r: 2 }}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </ChartCard>

      {/* Efficiency vs Frequency */}
      <ChartCard
        title="Efficiency η(f) vs Frequency (40–180 kHz)"
        subtitle="Resonant tank minimizes reactive VA and peaks at f₀ = 100 kHz"
        onExportCsv={handleExportCsv}
        exportFilename="exp4_efficiency_vs_frequency.png"
        exportTitle="Exp 4: Efficiency η(f) — S-S vs Uncompensated (40–180 kHz)"
      >
        <div className="w-full h-full min-h-[180px] lg:min-h-0">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={data} margin={{ top: 10, right: 16, left: 0, bottom: 10 }}>
              <CartesianGrid stroke="#1e293b" strokeDasharray="3 3" />
              <XAxis
                dataKey="freqKHz"
                type="number"
                domain={[40, 180]}
                stroke="#64748b"
                tick={{ fill: '#94a3b8', fontSize: 11 }}
                label={{
                  value: 'Frequency f (kHz)',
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
              <ReferenceLine
                x={100}
                stroke="#22d3ee"
                strokeDasharray="5 4"
                strokeWidth={1.4}
                label={{
                  value: 'f0 = 100 kHz',
                  fill: '#22d3ee',
                  fontSize: 11,
                  position: 'insideTopRight',
                }}
              />
              <Tooltip
                contentStyle={{
                  backgroundColor: '#0f172a',
                  borderColor: '#334155',
                  borderRadius: '8px',
                  fontSize: '12px',
                }}
                labelFormatter={(v) => `f = ${v} kHz`}
                formatter={(value: number, name: string) => [`${value.toFixed(2)} %`, name]}
              />
              <Legend wrapperStyle={{ fontSize: '11px', paddingTop: '6px' }} />
              <Line
                type="monotone"
                dataKey="etaSS"
                name="η S-S Resonant (%)"
                stroke="#4ade80"
                strokeWidth={2.2}
                dot={{ r: 2 }}
              />
              <Line
                type="monotone"
                dataKey="etaUncomp"
                name="η Uncompensated (%)"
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
  );
};
