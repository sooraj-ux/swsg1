import { RefObject, useEffect, useRef } from 'react';
import { PitchHistoryPoint } from '../types/music';
import { HISTORY_WINDOW_MS, getPlotGutters } from './PitchCanvas';

interface WaveformStripProps {
  historyRef: RefObject<PitchHistoryPoint[]>;
  height?: number;
}

// Matches the detector's silence gate (rmsThreshold in pitchDetector.ts).
const QUIET_RMS = 0.0055;
// Loudness that fills the strip. Square-root scaling keeps soft singing visible.
const FULL_SCALE_RMS = 0.2;

function rmsToAmp(rms: number): number {
  return Math.min(1, Math.sqrt(Math.max(0, rms) / FULL_SCALE_RMS));
}

/**
 * Separate volume (amplitude envelope) panel. It shows when the voice starts,
 * stops and gets louder or softer, on the same time axis as the pitch graph.
 * It deliberately uses one neutral colour: loudness says nothing about tuning.
 */
export function WaveformStrip({ historyRef, height = 76 }: WaveformStripProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;

    const draw = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const rect = canvas.getBoundingClientRect();
      const cssW = Math.max(280, rect.width);
      const cssH = Math.max(48, rect.height);
      if (canvas.width !== Math.round(cssW * dpr) || canvas.height !== Math.round(cssH * dpr)) {
        canvas.width = Math.round(cssW * dpr);
        canvas.height = Math.round(cssH * dpr);
      }

      ctx.save();
      ctx.scale(dpr, dpr);

      const { leftGutter, rightMargin } = getPlotGutters(cssW);
      const plotLeft = leftGutter;
      const presentX = cssW - rightMargin;
      const plotWidth = Math.max(80, presentX - plotLeft);
      const midY = cssH / 2;
      const halfH = cssH / 2 - 8;

      // Background, matching the pitch graph
      ctx.fillStyle = '#12152B';
      ctx.fillRect(0, 0, cssW, cssH);
      ctx.fillStyle = '#181B36';
      ctx.fillRect(0, 0, plotLeft, cssH);

      // Centre line
      ctx.strokeStyle = 'rgba(214, 196, 170, 0.14)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(plotLeft, midY);
      ctx.lineTo(presentX, midY);
      ctx.stroke();

      // "Too quiet" band: below this the pitch detector ignores the sound
      const quietH = rmsToAmp(QUIET_RMS) * halfH;
      ctx.fillStyle = 'rgba(214, 196, 170, 0.06)';
      ctx.fillRect(plotLeft, midY - quietH, plotWidth, quietH * 2);

      // Amplitude envelope bars
      const history = historyRef.current ?? [];
      const now = performance.now();
      ctx.beginPath();
      ctx.rect(plotLeft, 0, plotWidth + 2, cssH);
      ctx.save();
      ctx.clip();
      let lastX = -Infinity;
      let latestAmp = 0;
      for (let i = 0; i < history.length; i++) {
        const pt = history[i];
        const age = now - pt.timestamp;
        if (age > HISTORY_WINDOW_MS) continue;
        const x = presentX - (age / HISTORY_WINDOW_MS) * plotWidth;
        // One bar per ~2px keeps it crisp on wide screens
        if (x - lastX < 2 && i !== history.length - 1) continue;
        lastX = x;
        const amp = rmsToAmp(pt.rms);
        latestAmp = amp;
        const h = Math.max(1, amp * halfH);
        const fade = Math.max(0.3, 1 - age / HISTORY_WINDOW_MS);
        ctx.fillStyle = `rgba(226, 162, 58, ${0.85 * fade})`;
        ctx.fillRect(x - 0.75, midY - h, 1.5, h * 2);
      }
      ctx.restore();

      // Present-time marker
      ctx.strokeStyle = 'rgba(214, 196, 170, 0.35)';
      ctx.beginPath();
      ctx.moveTo(presentX, 4);
      ctx.lineTo(presentX, cssH - 4);
      ctx.stroke();

      // Labels
      ctx.font = '500 10px "Anek Latin Variable", sans-serif';
      ctx.textBaseline = 'middle';
      ctx.textAlign = 'left';
      ctx.fillStyle = '#73759A';
      ctx.fillText('VOLUME', 10, midY);

      // Live level meter in the right margin
      const meterX = presentX + 14;
      const meterW = 8;
      const meterH = cssH - 16;
      ctx.fillStyle = 'rgba(214, 196, 170, 0.12)';
      ctx.fillRect(meterX, 8, meterW, meterH);
      const fresh = history.length > 0 && now - history[history.length - 1].timestamp < 250;
      const level = fresh ? latestAmp : 0;
      ctx.fillStyle = '#E2A23A';
      ctx.fillRect(meterX, 8 + meterH * (1 - level), meterW, meterH * level);

      ctx.restore();
      rafId = window.requestAnimationFrame(draw);
    };

    rafId = window.requestAnimationFrame(draw);
    return () => window.cancelAnimationFrame(rafId);
  }, [historyRef]);

  return (
    <div className="space-y-1.5">
      <div
        className="theme-ink relative w-full overflow-hidden rounded-lg bg-slate-900 border border-slate-800"
        style={{ height }}
      >
        <canvas
          ref={canvasRef}
          className="block w-full h-full"
          aria-label="Volume of your voice over time. Shows when you start and stop singing; it does not measure pitch."
        />
      </div>
      <p className="text-[11px] text-slate-500">
        Volume: shows when your voice starts, stops or runs out of breath. It doesn&apos;t
        tell you if you&apos;re in tune — the graph above does. Sound inside the faint
        middle band is too quiet to read.
      </p>
    </div>
  );
}
