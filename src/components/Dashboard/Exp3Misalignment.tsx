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
import type { Exp3Result } from '../../types/wpt';
import { exportToCsv } from '../../utils/export';
import { ChartCard } from './ChartCard';

export interface Exp3MisalignmentProps {
  data: Exp3Result;
}

const LATERAL_HEADERS = [
  'dx (mm)',
  'M (uH)',
  'k',
  'Vout (V)',
  'PinDC (W)',
  'PAC (W)',
  'Pout (W)',
  'eta (%)',
  'dP (%)',
];

const ANGULAR_HEADERS = [
  'theta (deg)',
  'M (uH)',
  'k',
  'Vout (V)',
  'PinDC (W)',
  'PAC (W)',
  'Pout (W)',
  'eta (%)',
  'dP (%)',
];

export const Exp3Misalignment: React.FC<Exp3MisalignmentProps> = ({ data }) => {
  const handleExportLateralCsv = () => {
    const rows = data.lateral.map((p) => [
      p.dxMm,
      Number(p.mUH.toFixed(4)),
      Number(p.k.toFixed(5)),
      Number(p.vOut.toFixed(4)),
      Number(p.pInDC.toFixed(4)),
      Number(p.pAC.toFixed(4)),
      Number(p.pOut.toFixed(4)),
      Number(p.etaPct.toFixed(4)),
      Number(p.dPPct.toFixed(4)),
    ]);
    exportToCsv('exp3_lateral_misalignment.csv', LATERAL_HEADERS, rows);
  };

  const handleExportAngularCsv = () => {
    const rows = data.angular.map((p) => [
      p.thetaDeg,
      Number(p.mUH.toFixed(4)),
      Number(p.k.toFixed(5)),
      Number(p.vOut.toFixed(4)),
      Number(p.pInDC.toFixed(4)),
      Number(p.pAC.toFixed(4)),
      Number(p.pOut.toFixed(4)),
      Number(p.etaPct.toFixed(4)),
      Number(p.dPPct.toFixed(4)),
    ]);
    exportToCsv('exp3_angular_misalignment.csv', ANGULAR_HEADERS, rows);
  };

  return (
    <div className="h-full min-h-0 grid grid-cols-1 lg:grid-cols-2 gap-3">
      {/* Lateral Misalignment */}
      <ChartCard
        title="Lateral Misalignment (dx = 0–35 mm at z = 10 mm)"
        subtitle="V_out (V) & Efficiency η (%) vs radial coil offset dx"
        onExportCsv={handleExportLateralCsv}
        csvButtonLabel="Export Lateral CSV"
        exportFilename="exp3_lateral_misalignment.png"
        exportTitle="Exp 3: Lateral Misalignment (dx = 0–35 mm, z = 10 mm)"
      >
        <div className="w-full h-full min-h-[180px] lg:min-h-0">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={data.lateral} margin={{ top: 10, right: 12, left: 0, bottom: 10 }}>
              <CartesianGrid stroke="#1e293b" strokeDasharray="3 3" />
              <XAxis
                dataKey="dxMm"
                type="number"
                domain={[0, 35]}
                stroke="#64748b"
                tick={{ fill: '#94a3b8', fontSize: 11 }}
                label={{
                  value: 'Lateral Offset dx (mm)',
                  position: 'insideBottom',
                  offset: -4,
                  fill: '#94a3b8',
                  fontSize: 11,
                }}
              />
              <YAxis
                yAxisId="v"
                stroke="#22d3ee"
                tick={{ fill: '#22d3ee', fontSize: 11 }}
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
                domain={[0, 100]}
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
                labelFormatter={(v) => `dx = ${v} mm`}
                formatter={(value: number, name: string) => [
                  name.includes('η') ? `${value.toFixed(2)} %` : `${value.toFixed(2)} V`,
                  name,
                ]}
              />
              <Legend wrapperStyle={{ fontSize: '11px', paddingTop: '6px' }} />
              <Line
                yAxisId="v"
                type="monotone"
                dataKey="vOut"
                name="V_out (V)"
                stroke="#22d3ee"
                strokeWidth={2.2}
                dot={{ r: 2.2 }}
              />
              <Line
                yAxisId="eta"
                type="monotone"
                dataKey="etaPct"
                name="Efficiency η (%)"
                stroke="#4ade80"
                strokeWidth={2}
                dot={{ r: 2.2 }}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </ChartCard>

      {/* Angular Misalignment */}
      <ChartCard
        title="Angular Tilt Misalignment (θ = 0–60° at z = 10 mm)"
        subtitle="Clearance-preserving center elevation; V_out (V) & Efficiency η (%)"
        onExportCsv={handleExportAngularCsv}
        csvButtonLabel="Export Angular CSV"
        exportFilename="exp3_angular_misalignment.png"
        exportTitle="Exp 3: Angular Misalignment (θ = 0–60°, z = 10 mm)"
      >
        <div className="w-full h-full min-h-[180px] lg:min-h-0">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={data.angular} margin={{ top: 10, right: 12, left: 0, bottom: 10 }}>
              <CartesianGrid stroke="#1e293b" strokeDasharray="3 3" />
              <XAxis
                dataKey="thetaDeg"
                type="number"
                domain={[0, 60]}
                stroke="#64748b"
                tick={{ fill: '#94a3b8', fontSize: 11 }}
                label={{
                  value: 'Tilt Angle θ (°)',
                  position: 'insideBottom',
                  offset: -4,
                  fill: '#94a3b8',
                  fontSize: 11,
                }}
              />
              <YAxis
                yAxisId="v"
                stroke="#22d3ee"
                tick={{ fill: '#22d3ee', fontSize: 11 }}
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
                domain={[0, 100]}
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
                labelFormatter={(v) => `θ = ${v}°`}
                formatter={(value: number, name: string) => [
                  name.includes('η') ? `${value.toFixed(2)} %` : `${value.toFixed(2)} V`,
                  name,
                ]}
              />
              <Legend wrapperStyle={{ fontSize: '11px', paddingTop: '6px' }} />
              <Line
                yAxisId="v"
                type="monotone"
                dataKey="vOut"
                name="V_out (V)"
                stroke="#22d3ee"
                strokeWidth={2.2}
                dot={{ r: 2.2 }}
              />
              <Line
                yAxisId="eta"
                type="monotone"
                dataKey="etaPct"
                name="Efficiency η (%)"
                stroke="#4ade80"
                strokeWidth={2}
                dot={{ r: 2.2 }}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </ChartCard>
    </div>
  );
};
