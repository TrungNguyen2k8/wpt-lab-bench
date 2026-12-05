import React, { useEffect, useRef } from 'react';
import { Activity } from 'lucide-react';
import type { CircuitResult } from '../../types/wpt';

export interface DsoMonitorProps {
  circuit: CircuitResult;
  freqKHz: number;
}

const TARGET_FRAME_MS = 1000 / 120;

export const DsoMonitor: React.FC<DsoMonitorProps> = ({ circuit, freqKHz }) => {
  const { vTxRms, iTxRms, phaseDeg, powerFactor } = circuit;

  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const stateRef = useRef({ circuit, freqKHz });
  stateRef.current = { circuit, freqKHz };

  useEffect(() => {
    let rafId = 0;
    let lastDraw = 0;

    const drawFrame = (now: number) => {
      rafId = requestAnimationFrame(drawFrame);
      if (now - lastDraw < TARGET_FRAME_MS - 0.5) return;
      lastDraw = now;

      const canvas = canvasRef.current;
      const container = containerRef.current;
      if (!canvas || !container) return;

      const width = container.clientWidth;
      const height = container.clientHeight;
      if (width <= 0 || height <= 0) return;

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const targetW = Math.round(width * dpr);
      const targetH = Math.round(height * dpr);
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }

      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);

      // CRT background
      ctx.fillStyle = '#050a14';
      ctx.fillRect(0, 0, width, height);

      const padL = 38;
      const padR = 38;
      const padT = 12;
      const padB = 22;
      const plotW = Math.max(20, width - padL - padR);
      const plotH = Math.max(20, height - padT - padB);

      const { circuit: c, freqKHz: fKHz } = stateRef.current;
      const safeFreqKHz = Math.max(fKHz, 1);
      const totalUs = 2000 / safeFreqKHz;
      const vAmp = c.vTxRms * Math.SQRT2;
      const iAmp = c.iTxRms * Math.SQRT2;
      const vMax = Math.max(5, Math.ceil(vAmp * 1.25));
      const iMax = Math.max(0.5, Number((iAmp * 1.25).toFixed(2)));
      const phaseRad = (c.phaseDeg * Math.PI) / 180;

      // Graticule grid (8 x 4 divisions)
      ctx.save();
      ctx.strokeStyle = '#162235';
      ctx.lineWidth = 1;
      ctx.setLineDash([3, 3]);
      for (let gx = 0; gx <= 8; gx++) {
        const x = padL + (gx / 8) * plotW;
        ctx.beginPath();
        ctx.moveTo(x, padT);
        ctx.lineTo(x, padT + plotH);
        ctx.stroke();
      }
      for (let gy = 0; gy <= 4; gy++) {
        const y = padT + (gy / 4) * plotH;
        ctx.beginPath();
        ctx.moveTo(padL, y);
        ctx.lineTo(padL + plotW, y);
        ctx.stroke();
      }
      ctx.restore();

      // Zero centerline & frame border
      const midY = padT + plotH * 0.5;
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(padL, midY);
      ctx.lineTo(padL + plotW, midY);
      ctx.stroke();
      ctx.strokeRect(padL, padT, plotW, plotH);

      // Axis labels
      ctx.font = '10px "JetBrains Mono", ui-monospace, monospace';
      ctx.textBaseline = 'middle';

      // Left Y-axis (V_tx)
      ctx.fillStyle = '#22d3ee';
      ctx.textAlign = 'right';
      for (let gy = 0; gy <= 4; gy++) {
        const val = vMax * (1 - (gy / 2));
        const y = padT + (gy / 4) * plotH;
        ctx.fillText(val.toFixed(0), padL - 5, y);
      }

      // Right Y-axis (I_tx)
      ctx.fillStyle = '#f59e0b';
      ctx.textAlign = 'left';
      for (let gy = 0; gy <= 4; gy++) {
        const val = iMax * (1 - (gy / 2));
        const y = padT + (gy / 4) * plotH;
        ctx.fillText(val.toFixed(1), padL + plotW + 5, y);
      }

      // Bottom X-axis (t in us)
      ctx.fillStyle = '#94a3b8';
      ctx.textBaseline = 'top';
      ctx.textAlign = 'center';
      for (let gx = 0; gx <= 4; gx++) {
        const tVal = (gx / 4) * totalUs;
        const x = padL + (gx / 4) * plotW;
        ctx.fillText(tVal.toFixed(1), x, padT + plotH + 5);
      }
      ctx.fillStyle = '#64748b';
      ctx.textAlign = 'right';
      ctx.fillText('t (µs)', padL + plotW, padT + plotH + 5);

      // Draw continuous analytical waveforms at 120 FPS (locked trigger on rising zero-crossing of vTx)
      const steps = Math.max(160, Math.round(plotW));
      const omegaCycles = 2 * Math.PI * 2; // 2 periods across plot width

      // Ch1: V_tx (Cyan)
      ctx.save();
      ctx.strokeStyle = '#22d3ee';
      ctx.lineWidth = 2;
      ctx.shadowColor = 'rgba(34, 211, 238, 0.35)';
      ctx.shadowBlur = 4;
      ctx.beginPath();
      for (let s = 0; s <= steps; s++) {
        const frac = s / steps;
        const x = padL + frac * plotW;
        const vVal = vAmp * Math.sin(omegaCycles * frac);
        const y = midY - (vVal / vMax) * (plotH * 0.5);
        if (s === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
      ctx.restore();

      // Ch2: I_tx (Amber)
      ctx.save();
      ctx.strokeStyle = '#f59e0b';
      ctx.lineWidth = 2;
      ctx.shadowColor = 'rgba(245, 158, 11, 0.35)';
      ctx.shadowBlur = 4;
      ctx.beginPath();
      for (let s = 0; s <= steps; s++) {
        const frac = s / steps;
        const x = padL + frac * plotW;
        const iVal = iAmp * Math.sin(omegaCycles * frac - phaseRad);
        const y = midY - (iVal / iMax) * (plotH * 0.5);
        if (s === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
      ctx.restore();
    };

    rafId = requestAnimationFrame(drawFrame);
    return () => cancelAnimationFrame(rafId);
  }, []);

  return (
    <div className="h-full min-h-0 bg-slate-900/95 border border-slate-800 rounded-xl p-3 flex flex-col gap-2 shadow-lg">
      {/* Header */}
      <div className="shrink-0 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Activity className="w-4 h-4 text-cyan-400" />
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-100">
                2-Ch Digital Storage Oscilloscope
              </h3>
              <span className="px-1.5 py-0.5 rounded bg-emerald-500/15 border border-emerald-500/35 text-[9px] font-mono text-emerald-300">
                120 Hz
              </span>
            </div>
            <p className="text-[10px] text-slate-400">
              Primary Tank Waveforms (2 Cycles @ {freqKHz.toFixed(1)} kHz)
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3 text-[11px] font-mono">
          <span className="inline-flex items-center gap-1 text-cyan-300">
            <span className="w-2.5 h-0.5 bg-[#22d3ee] inline-block" />
            Ch1{' '}
            <span className="font-serif italic">
              V<sub className="not-italic font-sans text-[0.72em]">tx</sub>
            </span>{' '}
            (V)
          </span>
          <span className="inline-flex items-center gap-1 text-amber-300">
            <span className="w-2.5 h-0.5 bg-[#f59e0b] inline-block" />
            Ch2{' '}
            <span className="font-serif italic">
              I<sub className="not-italic font-sans text-[0.72em]">tx</sub>
            </span>{' '}
            (A)
          </span>
        </div>
      </div>

      {/* 120 FPS HiDPI CRT Canvas */}
      <div
        ref={containerRef}
        className="flex-1 min-h-[150px] lg:min-h-0 bg-[#050a14] border border-slate-800/90 rounded-lg overflow-hidden"
      >
        <canvas ref={canvasRef} className="block w-full h-full" />
      </div>

      {/* Live DSO Measurements */}
      <div className="shrink-0 grid grid-cols-5 gap-1.5 text-center">
        <div className="bg-slate-950/90 border border-slate-800 rounded-lg px-1.5 py-1.5">
          <div className="text-[10px] text-slate-400">
            <span className="font-serif italic">
              V<sub className="not-italic font-sans text-[0.72em]">tx</sub>
            </span>{' '}
            RMS
          </div>
          <div className="text-xs font-mono font-semibold text-cyan-300 tabular-nums">
            {vTxRms.toFixed(2)} V
          </div>
        </div>
        <div className="bg-slate-950/90 border border-slate-800 rounded-lg px-1.5 py-1.5">
          <div className="text-[10px] text-slate-400">
            <span className="font-serif italic">
              I<sub className="not-italic font-sans text-[0.72em]">tx</sub>
            </span>{' '}
            RMS
          </div>
          <div className="text-xs font-mono font-semibold text-amber-300 tabular-nums">
            {iTxRms.toFixed(2)} A
          </div>
        </div>
        <div className="bg-slate-950/90 border border-slate-800 rounded-lg px-1.5 py-1.5">
          <div className="text-[10px] text-slate-400">
            <span className="font-serif italic">φ</span> (deg)
          </div>
          <div className="text-xs font-mono font-semibold text-slate-100 tabular-nums">
            {phaseDeg.toFixed(1)}°
          </div>
        </div>
        <div className="bg-slate-950/90 border border-slate-800 rounded-lg px-1.5 py-1.5">
          <div className="text-[10px] text-slate-400">
            cos <span className="font-serif italic">φ</span>
          </div>
          <div className="text-xs font-mono font-semibold text-emerald-300 tabular-nums">
            {powerFactor.toFixed(3)}
          </div>
        </div>
        <div className="bg-slate-950/90 border border-slate-800 rounded-lg px-1.5 py-1.5">
          <div className="text-[10px] text-slate-400">
            <span className="font-serif italic">f</span> (kHz)
          </div>
          <div className="text-xs font-mono font-semibold text-slate-100 tabular-nums">
            {freqKHz.toFixed(1)}
          </div>
        </div>
      </div>
    </div>
  );
};
