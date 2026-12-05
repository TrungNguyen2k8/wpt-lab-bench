import React, { useRef, useState } from 'react';
import { Download, Image as ImageIcon } from 'lucide-react';
import { exportChartToPng } from '../../utils/export';

export interface ChartCardProps {
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  scaleMode?: 'linear' | 'log';
  onScaleModeChange?: (mode: 'linear' | 'log') => void;
  onExportCsv?: () => void;
  csvButtonLabel?: string;
  exportFilename: string;
  exportTitle?: string;
  headerExtra?: React.ReactNode;
  className?: string;
}

export const ChartCard: React.FC<ChartCardProps> = ({
  title,
  subtitle,
  children,
  scaleMode,
  onScaleModeChange,
  onExportCsv,
  csvButtonLabel = 'Export CSV',
  exportFilename,
  exportTitle,
  headerExtra,
  className = '',
}) => {
  const chartContainerRef = useRef<HTMLDivElement>(null);
  const [whiteBgPng, setWhiteBgPng] = useState(true);
  const [exportingPng, setExportingPng] = useState(false);

  const handleExportPng = async () => {
    if (!chartContainerRef.current || exportingPng) return;
    setExportingPng(true);
    try {
      await exportChartToPng(chartContainerRef.current, exportFilename, {
        whiteBackground: whiteBgPng,
        title: exportTitle ?? title,
        scale: 3,
      });
    } finally {
      setExportingPng(false);
    }
  };

  return (
    <div
      className={`h-full min-h-0 bg-slate-900/90 border border-slate-800 rounded-xl p-3 flex flex-col gap-2 shadow-lg ${className}`}
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="text-sm font-semibold text-slate-100 tracking-tight">{title}</h3>
          {subtitle && <p className="text-xs text-slate-400 mt-0.5">{subtitle}</p>}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {headerExtra}

          {scaleMode && onScaleModeChange && (
            <div
              className="inline-flex rounded-lg bg-slate-950 border border-slate-800 p-0.5 text-[11px]"
              role="group"
              aria-label="Axis Scale Mode"
            >
              <button
                type="button"
                onClick={() => onScaleModeChange('linear')}
                className={`px-2 py-1 rounded-md font-medium transition-colors ${
                  scaleMode === 'linear'
                    ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40'
                    : 'text-slate-400 hover:text-slate-200 border border-transparent'
                }`}
              >
                Linear
              </button>
              <button
                type="button"
                onClick={() => onScaleModeChange('log')}
                className={`px-2 py-1 rounded-md font-medium transition-colors ${
                  scaleMode === 'log'
                    ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40'
                    : 'text-slate-400 hover:text-slate-200 border border-transparent'
                }`}
              >
                Log-Log
              </button>
            </div>
          )}

          {onExportCsv && (
            <button
              type="button"
              onClick={onExportCsv}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-medium bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 transition-colors"
              title="Download UTF-8 CSV with BOM"
            >
              <Download className="w-3.5 h-3.5 text-emerald-400" />
              <span>{csvButtonLabel}</span>
            </button>
          )}

          <div className="inline-flex items-center rounded-lg border border-slate-700 bg-slate-800 overflow-hidden">
            <button
              type="button"
              onClick={() => void handleExportPng()}
              disabled={exportingPng}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-[11px] font-medium text-slate-100 hover:bg-slate-700 disabled:opacity-50 transition-colors"
              title="Export high-resolution 3x PNG for Word / LaTeX"
            >
              <ImageIcon className="w-3.5 h-3.5 text-cyan-400" />
              <span>
                {exportingPng
                  ? 'Exporting...'
                  : whiteBgPng
                    ? 'Export PNG (White BG)'
                    : 'Export PNG (Dark BG)'}
              </span>
            </button>
            <button
              type="button"
              onClick={() => setWhiteBgPng((prev) => !prev)}
              className="px-2 py-1.5 text-[10px] font-mono border-l border-slate-700 text-slate-300 hover:bg-slate-700 transition-colors"
              title="Toggle PNG background between Publication White and Dark"
            >
              {whiteBgPng ? 'WHT' : 'DRK'}
            </button>
          </div>
        </div>
      </div>

      <div ref={chartContainerRef} className="w-full flex-1 min-h-[160px] lg:min-h-0">
        {children}
      </div>
    </div>
  );
};
