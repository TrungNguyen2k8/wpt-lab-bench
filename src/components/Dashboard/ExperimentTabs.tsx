import React, { useState } from 'react';
import {
  Sliders,
  ArrowDownUp,
  Compass,
  Radio,
  Thermometer,
  ShieldAlert,
} from 'lucide-react';
import type {
  Exp1Result,
  Exp2Point,
  Exp3Result,
  Exp4Point,
  Exp5Result,
  Exp6Result,
} from '../../types/wpt';
import { Exp1Operating } from './Exp1Operating';
import { Exp2Axial } from './Exp2Axial';
import { Exp3Misalignment } from './Exp3Misalignment';
import { Exp4Frequency } from './Exp4Frequency';
import { Exp5Thermal } from './Exp5Thermal';
import { Exp6Boundary } from './Exp6Boundary';

export interface ExperimentTabsProps {
  exp1: Exp1Result;
  exp2: Exp2Point[];
  exp3: Exp3Result;
  exp4: Exp4Point[];
  exp5: Exp5Result;
  exp6: Exp6Result;
}

type TabId = 'exp1' | 'exp2' | 'exp3' | 'exp4' | 'exp5' | 'exp6';

const TABS: { id: TabId; shortTitle: string; subtitle: string; icon: React.ReactNode }[] = [
  {
    id: 'exp1',
    shortTitle: 'Exp 1: Operating & Load',
    subtitle: 'R_L 1–500 Ω',
    icon: <Sliders className="w-3.5 h-3.5" />,
  },
  {
    id: 'exp2',
    shortTitle: 'Exp 2: Axial Gap z',
    subtitle: '2–60 mm',
    icon: <ArrowDownUp className="w-3.5 h-3.5" />,
  },
  {
    id: 'exp3',
    shortTitle: 'Exp 3: Misalignment',
    subtitle: 'dx & θ',
    icon: <Compass className="w-3.5 h-3.5" />,
  },
  {
    id: 'exp4',
    shortTitle: 'Exp 4: Frequency',
    subtitle: '40–180 kHz',
    icon: <Radio className="w-3.5 h-3.5" />,
  },
  {
    id: 'exp5',
    shortTitle: 'Exp 5: Thermal & Loss',
    subtitle: '30-min RC',
    icon: <Thermometer className="w-3.5 h-3.5" />,
  },
  {
    id: 'exp6',
    shortTitle: 'Exp 6: Control & Boundary',
    subtitle: '5.0 V Limits',
    icon: <ShieldAlert className="w-3.5 h-3.5" />,
  },
];

export const ExperimentTabs: React.FC<ExperimentTabsProps> = ({
  exp1,
  exp2,
  exp3,
  exp4,
  exp5,
  exp6,
}) => {
  const [activeTab, setActiveTab] = useState<TabId>('exp1');

  return (
    <section className="flex-1 min-h-0 h-full bg-slate-900/60 border border-slate-800 rounded-xl p-3 flex flex-col gap-2.5 shadow-xl overflow-hidden">
      <div className="shrink-0 flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-2">
        <div className="flex flex-wrap items-baseline gap-2.5">
          <h2 className="text-sm font-semibold text-slate-100">
            6-Experiment Virtual Characterization Suite
          </h2>
          <p className="text-xs text-slate-400">
            Publication-ready sweeps with one-click RFC-4180 CSV &amp; 3× White-BG PNG export
          </p>
        </div>
      </div>

      {/* Tab Selector */}
      <div className="shrink-0 grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-2" role="tablist">
        {TABS.map((tab) => {
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setActiveTab(tab.id)}
              className={`px-2.5 py-1.5 rounded-lg border text-left transition-colors flex items-center gap-2 ${
                active
                  ? 'bg-cyan-500/15 border-cyan-500/50 text-cyan-200'
                  : 'bg-slate-950/70 hover:bg-slate-800/80 border-slate-800 text-slate-300'
              }`}
            >
              <span className={active ? 'text-cyan-400' : 'text-slate-400'}>{tab.icon}</span>
              <div className="min-w-0">
                <div className="text-xs font-semibold truncate">{tab.shortTitle}</div>
                <div className="text-[10px] font-mono text-slate-400 truncate">{tab.subtitle}</div>
              </div>
            </button>
          );
        })}
      </div>

      {/* Active Experiment Panel */}
      <div className="flex-1 min-h-0 flex flex-col">
        {activeTab === 'exp1' && <Exp1Operating data={exp1} />}
        {activeTab === 'exp2' && <Exp2Axial data={exp2} />}
        {activeTab === 'exp3' && <Exp3Misalignment data={exp3} />}
        {activeTab === 'exp4' && <Exp4Frequency data={exp4} />}
        {activeTab === 'exp5' && <Exp5Thermal data={exp5} />}
        {activeTab === 'exp6' && <Exp6Boundary data={exp6} />}
      </div>
    </section>
  );
};
