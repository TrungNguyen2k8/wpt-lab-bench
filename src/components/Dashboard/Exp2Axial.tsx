import React, { useMemo, useState } from 'react';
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
import type { Exp2Point } from '../../types/wpt';
import { exportToCsv } from '../../utils/export';
import { ChartCard } from './ChartCard';

export interface Exp2AxialProps {
  data: Exp2Point[];
}

const EXP2_CSV_HEADERS = [
  'z (mm)',
  'M_air (uH)',
  'M_ferrite (uH)',
  'k_air',
  'k_ferrite',
  'Vout_ferrite (V)',
  'Vout_air (V)',
  'Pout_ferrite (W)',
  'Pout_air (W)',
  'PinDC_ferrite (W)',
  'PAC_ferrite (W)',
  'eta_ferrite (%)',
  'eta_air (%)',
  'Loss_ferrite (%)',
  'dP_ferrite (%)',
];

const LOG_FLOOR = 1e-2;

export const Exp2Axial: React.FC<Exp2AxialProps> = ({ data }) => {
  const [scaleM, setScaleM] = useState<'linear' | 'log'>('linear');
  const [scaleV, setScaleV] = useState<'linear' | 'log'>('linear');

  const logSafeMData = useMemo(() => {
    if (scaleM === 'linear') return data;
    return data
      .filter((p) => p.zMm > 0)
      .map((p) => ({
        ...p,
        mFerriteUH: Math.max(p.mFerriteUH, LOG_FLOOR),
        mAirUH: Math.max(p.mAirUH, LOG_FLOOR),
      }));
  }, [data, scaleM]);

  const logSafeVData = useMemo(() => {
    if (scaleV === 'linear') return data;
    return data
      .filter((p) => p.zMm > 0)
      .map((p) => ({
        ...p,
        vOutFerrite: Math.max(p.vOutFerrite, LOG_FLOOR),
        vOutAir: Math.max(p.vOutAir, LOG_FLOOR),
        etaFerrite: Math.max(p.etaFerrite, LOG_FLOOR),
      }));
  }, [data, scaleV]);

  const handleExportCsv = () => {
    const rows = data.map((p) => [
      p.zMm,
      Number(p.mAirUH.toFixed(4)),
      Number(p.mFerriteUH.toFixed(4)),
      Number(p.kAir.toFixed(5)),
      Number(p.kFerrite.toFixed(5)),
      Number(p.vOutFerrite.toFixed(4)),
      Number(p.vOutAir.toFixed(4)),
      Number(p.pOutFerrite.toFixed(4)),
      Number(p.pOutAir.toFixed(4)),
      Number(p.pInDCFerrite.toFixed(4)),
      Number(p.pACFerrite.toFixed(4)),
      Number(p.etaFerrite.toFixed(4)),
      Number(p.etaAir.toFixed(4)),
      Number(p.lossPctFerrite.toFixed(4)),
      Number(p.dPFerritePct.toFixed(4)),
    ]);
    exportToCsv('exp2_axial_gap_sweep.csv', EXP2_CSV_HEADERS, rows);
  };

  return (
    <div className="h-full min-h-0 grid grid-cols-1 lg:grid-cols-2 gap-3">
      {/* M(z) Chart */}
      <ChartCard
        title="Mutual Inductance M(z) vs Axial Gap z"
        subtitle="Neumann Filament Integral: Ferrite+Cu Shield vs Air-Core (2–60 mm)"
        scaleMode={scaleM}
        onScaleModeChange={setScaleM}
        onExportCsv={handleExportCsv}
        exportFilename="exp2_mutual_inductance_vs_z.png"
        exportTitle={`Exp 2: Mutual Inductance M(z) (${scaleM === 'log' ? 'Log-Log' : 'Linear'})`}
      >
        <div className="w-full h-full min-h-[180px] lg:min-h-0">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={logSafeMData} margin={{ top: 10, right: 16, left: 0, bottom: 10 }}>
              <CartesianGrid stroke="#1e293b" strokeDasharray="3 3" />
              <XAxis
                dataKey="zMm"
                type="number"
                scale={scaleM === 'log' ? 'log' : 'linear'}
                domain={scaleM === 'log' ? [2, 60] : [2, 60]}
                allowDataOverflow={scaleM === 'log'}
                stroke="#64748b"
                tick={{ fill: '#94a3b8', fontSize: 11 }}
                label={{
                  value: 'Axial Gap z (mm)',
                  position: 'insideBottom',
                  offset: -4,
                  fill: '#94a3b8',
                  fontSize: 11,
                }}
              />
              <YAxis
                scale={scaleM === 'log' ? 'log' : 'linear'}
                domain={scaleM === 'log' ? [0.1, 20] : [0, 'auto']}
                allowDataOverflow={scaleM === 'log'}
                stroke="#64748b"
                tick={{ fill: '#94a3b8', fontSize: 11 }}
                tickFormatter={(v: number) => (v < 1 ? v.toFixed(2) : v.toFixed(1))}
                label={{
                  value: 'Mutual Inductance M (µH)',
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
                labelFormatter={(v) => `z = ${v} mm`}
                formatter={(value: number, name: string) => [`${value.toFixed(3)} µH`, name]}
              />
              <Legend wrapperStyle={{ fontSize: '11px', paddingTop: '6px' }} />
              <Line
                type="monotone"
                dataKey="mFerriteUH"
                name="M Ferrite+Cu (µH)"
                stroke="#22d3ee"
                strokeWidth={2.2}
                dot={{ r: 2 }}
              />
              <Line
                type="monotone"
                dataKey="mAirUH"
                name="M Air-Core (µH)"
                stroke="#a78bfa"
                strokeWidth={2}
                strokeDasharray="5 3"
                dot={{ r: 2 }}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </ChartCard>

      {/* V_out(z) & Efficiency(z) Chart */}
      <ChartCard
        title="Output Voltage V_out(z) & Efficiency η(z) vs Axial Gap z"
        subtitle="Dashed red line marks 5.0 V minimum usable output threshold"
        scaleMode={scaleV}
        onScaleModeChange={setScaleV}
        onExportCsv={handleExportCsv}
        exportFilename="exp2_vout_eta_vs_z.png"
        exportTitle={`Exp 2: V_out(z) & η(z) (${scaleV === 'log' ? 'Log-Log' : 'Linear'})`}
      >
        <div className="w-full h-full min-h-[180px] lg:min-h-0">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={logSafeVData} margin={{ top: 10, right: 12, left: 0, bottom: 10 }}>
              <CartesianGrid stroke="#1e293b" strokeDasharray="3 3" />
              <XAxis
                dataKey="zMm"
                type="number"
                scale={scaleV === 'log' ? 'log' : 'linear'}
                domain={[2, 60]}
                allowDataOverflow={scaleV === 'log'}
                stroke="#64748b"
                tick={{ fill: '#94a3b8', fontSize: 11 }}
                label={{
                  value: 'Axial Gap z (mm)',
                  position: 'insideBottom',
                  offset: -4,
                  fill: '#94a3b8',
                  fontSize: 11,
                }}
              />
              <YAxis
                yAxisId="v"
                scale={scaleV === 'log' ? 'log' : 'linear'}
                domain={scaleV === 'log' ? [0.1, 30] : [0, 'auto']}
                allowDataOverflow={scaleV === 'log'}
                stroke="#22d3ee"
                tick={{ fill: '#22d3ee', fontSize: 11 }}
                tickFormatter={(v: number) => (v < 1 ? v.toFixed(2) : v.toFixed(1))}
                label={{
                  value: 'V_out (V)',
                  angle: -90,
                  position: 'insideLeft',
                  fill: '#22d3ee',
                  fontSize: 11,
                }}
              />
              <YAxis
                yAxisId="eta"
                orientation="right"
                scale={scaleV === 'log' ? 'log' : 'linear'}
                domain={scaleV === 'log' ? [0.5, 100] : [0, 100]}
                allowDataOverflow={scaleV === 'log'}
                stroke="#4ade80"
                tick={{ fill: '#4ade80', fontSize: 11 }}
                label={{
                  value: 'Efficiency η (%)',
                  angle: 90,
                  position: 'insideRight',
                  fill: '#4ade80',
                  fontSize: 11,
                }}
              />
              <ReferenceLine
                yAxisId="v"
                y={5.0}
                stroke="#ef4444"
                strokeDasharray="6 4"
                strokeWidth={1.6}
                label={{
                  value: '5.0 V Threshold',
                  fill: '#ef4444',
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
                labelFormatter={(v) => `z = ${v} mm`}
                formatter={(value: number, name: string) => [
                  name.includes('η') ? `${value.toFixed(2)} %` : `${value.toFixed(2)} V`,
                  name,
                ]}
              />
              <Legend wrapperStyle={{ fontSize: '11px', paddingTop: '6px' }} />
              <Line
                yAxisId="v"
                type="monotone"
                dataKey="vOutFerrite"
                name="V_out Ferrite (V)"
                stroke="#22d3ee"
                strokeWidth={2.2}
                dot={{ r: 2 }}
              />
              <Line
                yAxisId="v"
                type="monotone"
                dataKey="vOutAir"
                name="V_out Air-Core (V)"
                stroke="#f59e0b"
                strokeWidth={1.8}
                strokeDasharray="4 3"
                dot={{ r: 1.5 }}
              />
              <Line
                yAxisId="eta"
                type="monotone"
                dataKey="etaFerrite"
                name="η Ferrite (%)"
                stroke="#4ade80"
                strokeWidth={2}
                dot={{ r: 2 }}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </ChartCard>
    </div>
  );
};
