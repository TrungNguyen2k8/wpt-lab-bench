import React, { useMemo, useState } from 'react';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import type { Exp5Result, ThermalScenarioResult } from '../../types/wpt';
import { exportToCsv } from '../../utils/export';
import { ChartCard } from './ChartCard';

export interface Exp5ThermalProps {
  data: Exp5Result;
}

type ScenarioFilter = 'all' | ThermalScenarioResult['id'];

const FILTER_OPTIONS: { id: ScenarioFilter; label: string }[] = [
  { id: 'all', label: 'All Scenarios' },
  { id: 'matched', label: 'Matched 20Ω' },
  { id: 'mismatched', label: 'Mismatched 200Ω' },
  { id: 'al_fod', label: 'Al FOD 1mm' },
  { id: 'cu_fod', label: 'Cu FOD 1mm' },
];

export const Exp5Thermal: React.FC<Exp5ThermalProps> = ({ data }) => {
  const [filter, setFilter] = useState<ScenarioFilter>('all');

  const selectedScenario = useMemo(
    () => (filter === 'all' ? null : data.scenarios.find((s) => s.id === filter) ?? null),
    [data.scenarios, filter]
  );

  const lossBarData = useMemo(() => {
    const list = selectedScenario ? [selectedScenario] : data.scenarios;
    return list.map((s) => ({
      name: s.label,
      pOutW: Number(s.pOutW.toFixed(2)),
      pNonFodLossW: Number(Math.max(0, s.pLossTotalW - s.pFodLossW).toFixed(2)),
      pFodLossW: Number(s.pFodLossW.toFixed(2)),
      efficiencyPct: Number(s.efficiencyPct.toFixed(1)),
    }));
  }, [data.scenarios, selectedScenario]);

  const handleExportCsv = () => {
    if (selectedScenario) {
      const headers = [
        'time (min)',
        'T_coil (C)',
        'T_ferrite (C)',
        'T_mosfet (C)',
        'T_fod (C)',
        'T_ambient (C)',
      ];
      const rows = selectedScenario.series.map((pt) => [
        pt.timeMin,
        Number(pt.coilTempC.toFixed(3)),
        Number(pt.ferriteTempC.toFixed(3)),
        Number(pt.mosfetTempC.toFixed(3)),
        Number(pt.fodTempC.toFixed(3)),
        Number(pt.ambientTempC.toFixed(3)),
      ]);
      exportToCsv(`exp5_thermal_${selectedScenario.id}.csv`, headers, rows);
      return;
    }

    const headers = [
      'time (min)',
      'Matched_Coil (C)',
      'Matched_MOSFET (C)',
      'Mismatched_Coil (C)',
      'Mismatched_MOSFET (C)',
      'Al_FOD_Coil (C)',
      'Al_FOD_Surface (C)',
      'Cu_FOD_Coil (C)',
      'Cu_FOD_Surface (C)',
    ];
    const rows = data.combinedSeries.map((r) => [
      r.timeMin,
      Number(r.matchedCoilC.toFixed(3)),
      Number(r.matchedMosfetC.toFixed(3)),
      Number(r.mismatchedCoilC.toFixed(3)),
      Number(r.mismatchedMosfetC.toFixed(3)),
      Number(r.alCoilC.toFixed(3)),
      Number(r.alFodC.toFixed(3)),
      Number(r.cuCoilC.toFixed(3)),
      Number(r.cuFodC.toFixed(3)),
    ]);
    exportToCsv('exp5_thermal_all_scenarios.csv', headers, rows);
  };

  return (
    <div className="h-full min-h-0 flex flex-col gap-2.5">
      {/* Scenario Filter Bar */}
      <div className="shrink-0 flex flex-wrap items-center justify-between gap-2 bg-slate-900/90 border border-slate-800 rounded-xl px-3 py-2">
        <div className="text-xs font-medium text-slate-300">
          30-Minute Lumped-RC Thermal Run (0–30 min, 3 min steps, T_amb = 25.0 °C)
        </div>
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Thermal Scenario Filter">
          {FILTER_OPTIONS.map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setFilter(opt.id)}
              className={`px-2.5 py-1 rounded-lg text-xs font-medium border transition-colors ${
                filter === opt.id
                  ? 'bg-cyan-500/20 text-cyan-200 border-cyan-500/50'
                  : 'bg-slate-950/70 hover:bg-slate-800 text-slate-300 border-slate-800'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* Charts */}
      <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-2 gap-3">
        <ChartCard
          title={
            selectedScenario
              ? `Multi-Node Temperature Rise — ${selectedScenario.label}`
              : 'Comparative Thermal Trajectories (0–30 min)'
          }
          subtitle={
            selectedScenario
              ? 'T_coil, T_ferrite, T_mosfet, and T_fod coupled RC thermal ODE'
              : 'Key coil & metallic FOD surface nodes across all 4 scenarios'
          }
          onExportCsv={handleExportCsv}
          exportFilename={
            selectedScenario
              ? `exp5_thermal_${selectedScenario.id}.png`
              : 'exp5_thermal_all_scenarios.png'
          }
          exportTitle={
            selectedScenario
              ? `Exp 5: Multi-Node Temperature — ${selectedScenario.label}`
              : 'Exp 5: 30-Min Thermal Comparison Across Scenarios'
          }
        >
          <div className="w-full h-full min-h-[160px] lg:min-h-0">
            <ResponsiveContainer width="100%" height="100%">
              {selectedScenario ? (
                <LineChart
                  data={selectedScenario.series}
                  margin={{ top: 10, right: 16, left: 0, bottom: 10 }}
                >
                  <CartesianGrid stroke="#1e293b" strokeDasharray="3 3" />
                  <XAxis
                    dataKey="timeMin"
                    type="number"
                    domain={[0, 30]}
                    stroke="#64748b"
                    tick={{ fill: '#94a3b8', fontSize: 11 }}
                    label={{
                      value: 'Elapsed Time (min)',
                      position: 'insideBottom',
                      offset: -4,
                      fill: '#94a3b8',
                      fontSize: 11,
                    }}
                  />
                  <YAxis
                    domain={[20, 'auto']}
                    stroke="#64748b"
                    tick={{ fill: '#94a3b8', fontSize: 11 }}
                    label={{
                      value: 'Temperature (°C)',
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
                    labelFormatter={(v) => `t = ${v} min`}
                    formatter={(value: number, name: string) => [`${value.toFixed(1)} °C`, name]}
                  />
                  <Legend wrapperStyle={{ fontSize: '11px', paddingTop: '6px' }} />
                  <Line
                    type="monotone"
                    dataKey="coilTempC"
                    name="T_coil (°C)"
                    stroke="#22d3ee"
                    strokeWidth={2.2}
                    dot={{ r: 2.5 }}
                  />
                  <Line
                    type="monotone"
                    dataKey="ferriteTempC"
                    name="T_ferrite (°C)"
                    stroke="#a78bfa"
                    strokeWidth={2}
                    dot={{ r: 2 }}
                  />
                  <Line
                    type="monotone"
                    dataKey="mosfetTempC"
                    name="T_mosfet (°C)"
                    stroke="#f59e0b"
                    strokeWidth={2}
                    dot={{ r: 2 }}
                  />
                  <Line
                    type="monotone"
                    dataKey="fodTempC"
                    name="T_fod (°C)"
                    stroke="#ef4444"
                    strokeWidth={2.2}
                    dot={{ r: 2.5 }}
                  />
                </LineChart>
              ) : (
                <LineChart
                  data={data.combinedSeries}
                  margin={{ top: 10, right: 16, left: 0, bottom: 10 }}
                >
                  <CartesianGrid stroke="#1e293b" strokeDasharray="3 3" />
                  <XAxis
                    dataKey="timeMin"
                    type="number"
                    domain={[0, 30]}
                    stroke="#64748b"
                    tick={{ fill: '#94a3b8', fontSize: 11 }}
                    label={{
                      value: 'Elapsed Time (min)',
                      position: 'insideBottom',
                      offset: -4,
                      fill: '#94a3b8',
                      fontSize: 11,
                    }}
                  />
                  <YAxis
                    domain={[20, 'auto']}
                    stroke="#64748b"
                    tick={{ fill: '#94a3b8', fontSize: 11 }}
                    label={{
                      value: 'Temperature (°C)',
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
                    labelFormatter={(v) => `t = ${v} min`}
                    formatter={(value: number, name: string) => [`${value.toFixed(1)} °C`, name]}
                  />
                  <Legend wrapperStyle={{ fontSize: '11px', paddingTop: '6px' }} />
                  <Line
                    type="monotone"
                    dataKey="matchedCoilC"
                    name="Matched 20Ω Coil"
                    stroke="#4ade80"
                    strokeWidth={2}
                    dot={{ r: 2 }}
                  />
                  <Line
                    type="monotone"
                    dataKey="mismatchedCoilC"
                    name="Mismatched 200Ω Coil"
                    stroke="#22d3ee"
                    strokeWidth={2}
                    dot={{ r: 2 }}
                  />
                  <Line
                    type="monotone"
                    dataKey="alFodC"
                    name="Al 1mm FOD Surface"
                    stroke="#f59e0b"
                    strokeWidth={2.2}
                    dot={{ r: 2.5 }}
                  />
                  <Line
                    type="monotone"
                    dataKey="cuFodC"
                    name="Cu 1mm FOD Surface"
                    stroke="#ef4444"
                    strokeWidth={2.2}
                    dot={{ r: 2.5 }}
                  />
                </LineChart>
              )}
            </ResponsiveContainer>
          </div>
        </ChartCard>

        {/* Power-Loss Breakdown Bar Chart */}
        <ChartCard
          title="Power Delivery & Loss Breakdown (W)"
          subtitle="Delivered Load Power vs Non-FOD Losses vs Eddy-Current FOD Loss"
          onExportCsv={handleExportCsv}
          exportFilename="exp5_power_loss_breakdown.png"
          exportTitle="Exp 5: Power Delivery & Loss Breakdown Across Thermal Scenarios"
        >
          <div className="w-full h-full min-h-[160px] lg:min-h-0">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={lossBarData} margin={{ top: 10, right: 16, left: 0, bottom: 10 }}>
                <CartesianGrid stroke="#1e293b" strokeDasharray="3 3" />
                <XAxis
                  dataKey="name"
                  stroke="#64748b"
                  tick={{ fill: '#94a3b8', fontSize: 11 }}
                />
                <YAxis
                  stroke="#64748b"
                  tick={{ fill: '#94a3b8', fontSize: 11 }}
                  label={{
                    value: 'Power (W)',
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
                  formatter={(value: number, name: string) => [`${value.toFixed(2)} W`, name]}
                />
                <Legend wrapperStyle={{ fontSize: '11px', paddingTop: '6px' }} />
                <Bar dataKey="pOutW" name="Delivered P_out (W)" stackId="p" fill="#4ade80" />
                <Bar
                  dataKey="pNonFodLossW"
                  name="Coil + Semi + Rect Loss (W)"
                  stackId="p"
                  fill="#f59e0b"
                />
                <Bar dataKey="pFodLossW" name="FOD Eddy Loss (W)" stackId="p" fill="#ef4444" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>
      </div>

      {/* Scenario Final Temperature Summary Cards */}
      <div className="shrink-0 grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-2.5">
        {data.scenarios.map((s) => (
          <div
            key={s.id}
            className="bg-slate-900/90 border border-slate-800 rounded-xl p-2.5 space-y-1"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-100">{s.label}</span>
              <span className="text-[11px] font-mono text-cyan-300">
                η {s.efficiencyPct.toFixed(1)}%
              </span>
            </div>
            <div className="grid grid-cols-2 gap-1 text-[11px] font-mono tabular-nums text-slate-300 pt-1">
              <div>Coil: {s.finalTemps.coilTempC.toFixed(1)}°C</div>
              <div>Ferrite: {s.finalTemps.ferriteTempC.toFixed(1)}°C</div>
              <div>MOSFET: {s.finalTemps.mosfetTempC.toFixed(1)}°C</div>
              <div className={s.pFodLossW > 0 ? 'text-rose-300 font-semibold' : 'text-slate-400'}>
                FOD: {s.finalTemps.fodTempC.toFixed(1)}°C
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
