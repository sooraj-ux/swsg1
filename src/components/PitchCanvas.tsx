import { RefObject, useEffect, useRef } from 'react';
import {
  PitchAlignment,
  PitchHistoryPoint,
  PracticePhase,
  SwaraNote,
} from '../types/music';

interface PitchCanvasProps {
  scale: SwaraNote[];
  targetSwara: SwaraNote | null;
  toleranceCents: number;
  phase: PracticePhase;
  viewMode: 'focused' | 'octave';
  historyRef: RefObject<PitchHistoryPoint[]>;
  liveSemitoneRef: RefObject<number | null>;
  liveAlignmentRef: RefObject<PitchAlignment>;
  holdProgressRef: RefObject<number>;
  height?: number;
  /** Phone view: no in-canvas direction labels, and a 4px live mic-level bar at the bottom. */
  compact?: boolean;
}

export const HISTORY_WINDOW_MS = 5500;

/**
 * Horizontal plot margins. Shared with WaveformStrip so both graphs use the
 * same time axis and a moment in one lines up with the same moment in the other.
 */
export function getPlotGutters(cssWidth: number): { leftGutter: number; rightMargin: number } {
  const isCompact = cssWidth < 480;
  return { leftGutter: isCompact ? 56 : 82, rightMargin: isCompact ? 62 : 88 };
}
const TOP_PAD = 28;
const BOTTOM_PAD = 34;

// Subtle extra octave markers (Mayamalavagowla) when a singer's voice dips
// below Sa (mandra sthayi) or rises above upper Sa (tara sthayi)
const EXTRA_OCTAVE_MARKERS: Array<{ semitones: number; label: string }> = [
  { semitones: -1, label: 'Ṇi' },
  { semitones: -4, label: 'Ḍa' },
  { semitones: -5, label: 'P̣a' },
  { semitones: -7, label: 'Ṃa' },
  { semitones: -8, label: 'G̣a' },
  { semitones: -11, label: 'Ṛi' },
  { semitones: -12, label: 'Ṣa' },
  { semitones: 13, label: 'Ṙi' },
  { semitones: 16, label: 'Ġa' },
];

export function PitchCanvas({
  scale,
  targetSwara,
  toleranceCents,
  phase,
  viewMode,
  historyRef,
  liveSemitoneRef,
  liveAlignmentRef,
  holdProgressRef,
  height = 420,
  compact = false,
}: PitchCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const minSemiRef = useRef<number>(-1.5);
  const maxSemiRef = useRef<number>(13.5);

  const propsRef = useRef({
    scale,
    targetSwara,
    toleranceCents,
    phase,
    viewMode,
    compact,
  });
  propsRef.current = { scale, targetSwara, toleranceCents, phase, viewMode, compact };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;

    const draw = (nowMs: number) => {
      const {
        scale: curScale,
        targetSwara: curTarget,
        toleranceCents: curTolCents,
        phase: curPhase,
        viewMode: curViewMode,
        compact: curCompact,
      } = propsRef.current;

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const rect = canvas.getBoundingClientRect();
      const cssW = Math.max(280, rect.width);
      const cssH = Math.max(260, rect.height);

      if (
        canvas.width !== Math.round(cssW * dpr) ||
        canvas.height !== Math.round(cssH * dpr)
      ) {
        canvas.width = Math.round(cssW * dpr);
        canvas.height = Math.round(cssH * dpr);
      }

      ctx.save();
      ctx.scale(dpr, dpr);

      // Responsive gutters so mobile screens get maximum horizontal curve room
      const isCompact = cssW < 480;
      const { leftGutter, rightMargin } = getPlotGutters(cssW);

      const plotTop = TOP_PAD;
      const plotBottom = cssH - BOTTOM_PAD;
      const plotHeight = plotBottom - plotTop;
      const plotLeft = leftGutter;
      const plotRight = cssW - rightMargin;
      const presentX = plotRight;
      const plotWidth = Math.max(80, presentX - plotLeft);

      const nowPerf = performance.now();
      const history = historyRef.current ?? [];
      const liveSemi = liveSemitoneRef.current;

      // Compute desired Y-axis span & auto-expand if singer's pitch is below Sa or above Ṡa
      let baseMin =
        curViewMode === 'focused' && curTarget
          ? curTarget.semitonesFromSa - 3.3
          : -1.6;
      let baseMax =
        curViewMode === 'focused' && curTarget
          ? curTarget.semitonesFromSa + 3.3
          : 13.6;

      // Inspect live voice + last 2.2s of curve so the curve NEVER disappears off-screen
      let observedMin = Infinity;
      let observedMax = -Infinity;
      if (liveSemi !== null) {
        observedMin = Math.min(observedMin, liveSemi);
        observedMax = Math.max(observedMax, liveSemi);
      }
      for (let i = history.length - 1; i >= 0; i--) {
        const pt = history[i];
        if (nowPerf - pt.timestamp > 2400) break;
        if (pt.semitonesFromSa !== null) {
          observedMin = Math.min(observedMin, pt.semitonesFromSa);
          observedMax = Math.max(observedMax, pt.semitonesFromSa);
        }
      }

      let desiredMin = baseMin;
      let desiredMax = baseMax;

      if (observedMin < baseMin + 0.6) {
        desiredMin = Math.max(-13, observedMin - 1.4);
      }
      if (observedMax > baseMax - 0.6) {
        desiredMax = Math.min(18, observedMax + 1.4);
      }

      // Smoothly glide viewport bounds so expansion feels calm and steady
      minSemiRef.current += (desiredMin - minSemiRef.current) * 0.11;
      maxSemiRef.current += (desiredMax - maxSemiRef.current) * 0.11;

      const minSemi = minSemiRef.current;
      const maxSemi = Math.max(minSemi + 2, maxSemiRef.current);

      const semitoneToY = (semi: number): number => {
        const norm = (semi - minSemi) / (maxSemi - minSemi);
        return plotBottom - norm * plotHeight;
      };

      // 1. Deep plum studio acoustic background
      ctx.fillStyle = '#1A1220';
      ctx.fillRect(0, 0, cssW, cssH);

      // Left gutter backdrop
      ctx.fillStyle = '#221829';
      ctx.fillRect(0, 0, plotLeft, cssH);
      ctx.strokeStyle = 'rgba(214, 196, 170, 0.16)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(plotLeft, 0);
      ctx.lineTo(plotLeft, cssH);
      ctx.stroke();

      // Subtle vertical time grid (1 second intervals)
      ctx.strokeStyle = 'rgba(214, 196, 170, 0.08)';
      ctx.lineWidth = 1;
      for (let sec = 1; sec <= 5; sec++) {
        const x = presentX - ((sec * 1000) / HISTORY_WINDOW_MS) * plotWidth;
        if (x > plotLeft + 10) {
          ctx.beginPath();
          ctx.moveTo(x, plotTop);
          ctx.lineTo(x, plotBottom);
          ctx.stroke();
        }
      }

      // 2. Subtle lower/upper octave guide lines when auto-expanded
      for (const extra of EXTRA_OCTAVE_MARKERS) {
        const y = semitoneToY(extra.semitones);
        if (y < plotTop + 8 || y > plotBottom - 8) continue;

        ctx.strokeStyle = 'rgba(214, 196, 170, 0.07)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(plotLeft, y);
        ctx.lineTo(cssW, y);
        ctx.stroke();

        ctx.textAlign = 'right';
        ctx.textBaseline = 'middle';
        ctx.font = '500 11px "Plus Jakarta Sans", sans-serif';
        ctx.fillStyle = '#806E61';
        ctx.fillText(extra.label, plotLeft - (isCompact ? 10 : 18), y);
      }

      // 3. Main octave Swara reference lines & left axis labels
      for (const swara of curScale) {
        const y = semitoneToY(swara.semitonesFromSa);
        if (y < plotTop - 10 || y > plotBottom + 10) continue;

        const isTarget = curTarget?.id === swara.id;

        ctx.strokeStyle = isTarget
          ? 'rgba(214, 196, 170, 0.28)'
          : 'rgba(214, 196, 170, 0.13)';
        ctx.lineWidth = 1;
        ctx.setLineDash(isTarget ? [4, 4] : []);
        ctx.beginPath();
        ctx.moveTo(plotLeft, y);
        ctx.lineTo(cssW, y);
        ctx.stroke();
        ctx.setLineDash([]);

        ctx.textAlign = 'right';
        ctx.textBaseline = 'middle';
        ctx.font = isTarget
          ? '600 13px "Plus Jakarta Sans", sans-serif'
          : '500 11px "Plus Jakarta Sans", sans-serif';
        ctx.fillStyle = isTarget ? '#FBF7F0' : '#AB9884';
        ctx.fillText(swara.label, plotLeft - (isCompact ? 26 : 36), y);

        ctx.font = '500 9.5px "IBM Plex Mono", monospace';
        ctx.fillStyle = isTarget ? '#F2B84B' : '#806E61';
        ctx.fillText(swara.westernName, plotLeft - (isCompact ? 5 : 10), y);
      }

      // 4. TWO HORIZONTAL TARGET BOUNDARY LINES
      const alignment = liveAlignmentRef.current;
      const isInTune = alignment === 'in_tune';

      if (curTarget) {
        const tolSemis = curTolCents / 100;
        const upperY = semitoneToY(curTarget.semitonesFromSa + tolSemis);
        const lowerY = semitoneToY(curTarget.semitonesFromSa - tolSemis);
        const centerY = semitoneToY(curTarget.semitonesFromSa);
        const bandHeight = Math.max(4, lowerY - upperY);

        if (isInTune) {
          ctx.fillStyle = 'rgba(16, 185, 129, 0.22)';
        } else if (curPhase === 'listening') {
          ctx.fillStyle = 'rgba(242, 184, 75, 0.16)';
        } else {
          ctx.fillStyle = 'rgba(242, 184, 75, 0.09)';
        }
        ctx.fillRect(plotLeft, upperY, cssW - plotLeft, bandHeight);

        const lineColor = isInTune
          ? '#34D399'
          : curPhase === 'listening'
            ? '#F2B84B'
            : '#E2A23A';

        ctx.strokeStyle = lineColor;
        ctx.lineWidth = isInTune ? 2.5 : 2;

        // Top horizontal target line
        ctx.beginPath();
        ctx.moveTo(plotLeft, upperY);
        ctx.lineTo(cssW, upperY);
        ctx.stroke();

        // Bottom horizontal target line
        ctx.beginPath();
        ctx.moveTo(plotLeft, lowerY);
        ctx.lineTo(cssW, lowerY);
        ctx.stroke();

        // Exact 0-cent center dashed line
        ctx.strokeStyle = isInTune
          ? 'rgba(110, 231, 183, 0.75)'
          : 'rgba(248, 208, 138, 0.45)';
        ctx.lineWidth = 1;
        ctx.setLineDash([6, 6]);
        ctx.beginPath();
        ctx.moveTo(plotLeft, centerY);
        ctx.lineTo(cssW, centerY);
        ctx.stroke();
        ctx.setLineDash([]);

        // Animated standing wave while reference tone plays
        if (curPhase === 'listening') {
          ctx.save();
          ctx.strokeStyle = '#F2B84B';
          ctx.lineWidth = 2.4;
          ctx.beginPath();
          const waveAmp = Math.min(bandHeight * 0.34, 13);
          const phaseShift = nowMs * 0.008;
          for (let x = plotLeft; x <= presentX; x += 4) {
            const normX = (x - plotLeft) / plotWidth;
            const envelope = Math.sin(normX * Math.PI);
            const wy =
              centerY + Math.sin(normX * 16 - phaseShift) * waveAmp * envelope;
            if (x === plotLeft) ctx.moveTo(x, wy);
            else ctx.lineTo(x, wy);
          }
          ctx.stroke();
          ctx.restore();
        }

        // Tolerance labels on right margin
        ctx.textAlign = 'left';
        ctx.font = '500 10px "IBM Plex Mono", monospace';
        ctx.fillStyle = lineColor;
        ctx.textBaseline = 'bottom';
        ctx.fillText(`+${curTolCents}¢`, presentX + 6, upperY - 4);
        ctx.textBaseline = 'top';
        ctx.fillText(`-${curTolCents}¢`, presentX + 6, lowerY + 4);

        ctx.textBaseline = 'middle';
        ctx.font = isCompact
          ? '600 10px "Plus Jakarta Sans", sans-serif'
          : '600 11.5px "Plus Jakarta Sans", sans-serif';
        ctx.fillStyle = isInTune ? '#6EE7B7' : '#F4EDE1';
        ctx.fillText(
          isInTune ? 'HOLD' : `${curTarget.label} ZONE`,
          presentX + 6,
          centerY
        );
      }

      // 5. Present-time playhead line
      ctx.strokeStyle = 'rgba(244, 237, 225, 0.24)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(presentX, plotTop);
      ctx.lineTo(presentX, plotBottom);
      ctx.stroke();

      // 6. Real-Time Scrolling Vocal Pitch Curve (always visible & glitch-filtered)
      let drewAnyCurve = false;
      if (history.length > 1) {
        ctx.save();
        ctx.beginPath();
        ctx.rect(plotLeft, plotTop, presentX - plotLeft + 2, plotHeight);
        ctx.clip();

        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';

        for (let i = 1; i < history.length; i++) {
          const prev = history[i - 1];
          const curr = history[i];

          if (
            prev.semitonesFromSa === null ||
            curr.semitonesFromSa === null ||
            curr.timestamp - prev.timestamp > 260
          ) {
            continue;
          }

          // Skip unrealistic single-frame octave spikes so vertical streaks never appear
          if (Math.abs(curr.semitonesFromSa - prev.semitonesFromSa) > 6.5) {
            continue;
          }

          const agePrev = nowPerf - prev.timestamp;
          const ageCurr = nowPerf - curr.timestamp;
          if (agePrev > HISTORY_WINDOW_MS && ageCurr > HISTORY_WINDOW_MS) {
            continue;
          }

          const x1 = presentX - (agePrev / HISTORY_WINDOW_MS) * plotWidth;
          const x2 = presentX - (ageCurr / HISTORY_WINDOW_MS) * plotWidth;
          const y1 = Math.max(
            plotTop + 4,
            Math.min(plotBottom - 4, semitoneToY(prev.semitonesFromSa))
          );
          const y2 = Math.max(
            plotTop + 4,
            Math.min(plotBottom - 4, semitoneToY(curr.semitonesFromSa))
          );

          const fade = Math.max(0.24, 1 - ageCurr / HISTORY_WINDOW_MS);

          let rgb = '201, 184, 245'; // neutral lilac
          if (curr.inTune) {
            rgb = '52, 211, 153'; // emerald
          } else if (curTarget && curr.semitonesFromSa > curTarget.semitonesFromSa) {
            rgb = '251, 191, 36'; // amber (sharp / too high)
          } else if (curTarget && curr.semitonesFromSa < curTarget.semitonesFromSa) {
            rgb = '248, 113, 113'; // coral (flat / too low)
          }

          // Soft glow pass for high visibility on mobile screens
          ctx.lineWidth = 7;
          ctx.strokeStyle = `rgba(${rgb}, ${fade * 0.22})`;
          ctx.beginPath();
          ctx.moveTo(x1, y1);
          ctx.lineTo(x2, y2);
          ctx.stroke();

          // Crisp primary pitch ribbon
          ctx.lineWidth = 3.5;
          ctx.strokeStyle = `rgba(${rgb}, ${fade})`;
          ctx.beginPath();
          ctx.moveTo(x1, y1);
          ctx.lineTo(x2, y2);
          ctx.stroke();

          drewAnyCurve = true;
        }
        ctx.restore();
      }

      // 7. Live Pitch Cursor & Clear Directional Cue
      if (liveSemi !== null) {
        const rawY = semitoneToY(liveSemi);
        const cursorY = Math.max(plotTop + 10, Math.min(plotBottom - 10, rawY));

        const cursorColor =
          alignment === 'in_tune'
            ? '#34D399'
            : alignment === 'sharp'
              ? '#FBBF24'
              : alignment === 'flat'
                ? '#F87171'
                : '#C9B8F5';

        // Outer soft halo
        ctx.beginPath();
        ctx.arc(
          presentX,
          cursorY,
          alignment === 'in_tune' ? 14 : 11,
          0,
          Math.PI * 2
        );
        ctx.fillStyle =
          alignment === 'in_tune'
            ? 'rgba(52, 211, 153, 0.30)'
            : alignment === 'sharp'
              ? 'rgba(251, 191, 36, 0.26)'
              : alignment === 'flat'
                ? 'rgba(248, 113, 113, 0.26)'
                : 'rgba(201, 184, 245, 0.26)';
        ctx.fill();

        // Crisp core cursor dot
        ctx.beginPath();
        ctx.arc(presentX, cursorY, 6, 0, Math.PI * 2);
        ctx.fillStyle = cursorColor;
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = '#FFFCF6';
        ctx.stroke();

        // Clear contextual cue next to cursor when outside the two horizontal lines.
        // Left out in the compact (phone) view: it clips at the edge and the coach
        // banner above the canvas already says "A little higher / lower".
        if (!curCompact && curTarget && alignment !== 'in_tune' && alignment !== 'silent') {
          ctx.font = '600 11px "Plus Jakarta Sans", sans-serif';
          ctx.fillStyle = cursorColor;
          ctx.textAlign = 'right';
          ctx.textBaseline = 'middle';
          const cueText =
            alignment === 'flat'
              ? '▲ Pitch up toward zone'
              : '▼ Pitch down toward zone';
          ctx.fillText(cueText, presentX - 15, cursorY);
        }
      } else if (!drewAnyCurve && curPhase !== 'listening') {
        // Hint before any singing: kept inside the plot area (right of the swara
        // labels), wrapped to fit narrow phone screens, on a solid backing so
        // grid lines don't run through it.
        const areaLeft = plotLeft + 8;
        const areaRight = cssW - 8;
        const maxTextW = Math.max(120, areaRight - areaLeft - 28);
        ctx.font = '500 12px "Plus Jakarta Sans", sans-serif';
        const words = 'Sing or hum steadily to draw your live pitch line'.split(' ');
        const lines: string[] = [];
        let line = '';
        for (const w of words) {
          const test = line ? `${line} ${w}` : w;
          if (line && ctx.measureText(test).width > maxTextW) {
            lines.push(line);
            line = w;
          } else {
            line = test;
          }
        }
        if (line) lines.push(line);
        const lineH = 17;
        const boxW = Math.min(
          areaRight - areaLeft,
          Math.max(...lines.map((l) => ctx.measureText(l).width)) + 28
        );
        const boxH = lines.length * lineH + 16;
        const cx = (areaLeft + areaRight) / 2;
        const cy = plotTop + plotHeight * 0.72;
        ctx.fillStyle = 'rgba(26, 18, 32, 0.92)';
        ctx.strokeStyle = 'rgba(214, 196, 170, 0.18)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        if (typeof ctx.roundRect === 'function') {
          ctx.roundRect(cx - boxW / 2, cy - boxH / 2, boxW, boxH, 10);
        } else {
          ctx.rect(cx - boxW / 2, cy - boxH / 2, boxW, boxH);
        }
        ctx.fill();
        ctx.stroke();
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = 'rgba(214, 196, 170, 0.85)';
        lines.forEach((l, i) => {
          ctx.fillText(l, cx, cy - ((lines.length - 1) * lineH) / 2 + i * lineH);
        });
      }

      // 8. Bottom integrated hold-progress track. In the compact view it shares
      // the bottom edge with a 4px live mic-level bar (in place of the Volume panel).
      const holdProgress = Math.max(0, Math.min(1, holdProgressRef.current));
      const holdH = curCompact ? 4 : 8;
      const barY = cssH - 8;
      ctx.fillStyle = 'rgba(49, 36, 54, 0.9)';
      ctx.fillRect(0, barY, cssW, holdH);
      if (holdProgress > 0.005) {
        ctx.fillStyle = holdProgress >= 1 ? '#10B981' : '#34D399';
        ctx.fillRect(0, barY, cssW * holdProgress, holdH);
      }
      if (curCompact) {
        const hist = historyRef.current ?? [];
        const last = hist.length > 0 ? hist[hist.length - 1] : null;
        const fresh = last && nowMs - last.timestamp < 250 ? last.rms : 0;
        // Square-root scale so soft singing still shows (same as the Volume panel).
        const level = Math.min(1, Math.sqrt(Math.max(0, fresh) / 0.2));
        ctx.fillStyle = 'rgba(26, 18, 32, 1)';
        ctx.fillRect(0, cssH - 4, cssW, 4);
        if (level > 0.02) {
          ctx.fillStyle = '#F2B84B';
          ctx.fillRect(0, cssH - 4, cssW * level, 4);
        }
      }

      // Top captions
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.font = '500 10px "IBM Plex Mono", monospace';
      ctx.fillStyle = '#806E61';
      ctx.fillText('SWARA', 10, 10);

      ctx.textAlign = 'right';
      ctx.fillText('LIVE PITCH', presentX - 6, 10);

      ctx.restore();
      rafId = window.requestAnimationFrame(draw);
    };

    rafId = window.requestAnimationFrame(draw);
    return () => window.cancelAnimationFrame(rafId);
  }, [historyRef, liveSemitoneRef, liveAlignmentRef, holdProgressRef]);

  return (
    <div
      className="theme-ink relative w-full overflow-hidden rounded-lg bg-slate-900 border border-slate-800"
      style={{ height }}
    >
      <canvas
        ref={canvasRef}
        className="block w-full h-full"
        aria-label="Real-time vocal pitch graph showing your pitch curve and the two horizontal target boundary lines"
      />
    </div>
  );
}
