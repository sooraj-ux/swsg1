import { ReactNode, RefObject, useEffect, useRef } from 'react';
import { getSwaraScript, scriptLetter } from '../utils/swaraScript';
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
  /** A line drawn above the graph, inside the same dark panel (the coach message). */
  header?: ReactNode;
}

export const HISTORY_WINDOW_MS = 5500;

/**
 * Horizontal plot margins. Shared with WaveformStrip so both graphs use the
 * same time axis and a moment in one lines up with the same moment in the other.
 */
export function getPlotGutters(cssWidth: number): { leftGutter: number; rightMargin: number } {
  const isCompact = cssWidth < 480;
  return { leftGutter: isCompact ? 44 : 56, rightMargin: isCompact ? 34 : 48 };
}
const TOP_PAD = 18;
const BOTTOM_PAD = 18;
/** How long the string takes to settle flat after a note is held. */
const SETTLE_MS = 750;
const FONT = '"Anek Latin Variable", "Anek Tamil Variable", "Anek Devanagari Variable", "Anek Kannada Variable", "Anek Telugu Variable", sans-serif';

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
  header,
}: PitchCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const minSemiRef = useRef<number>(-1.5);
  const maxSemiRef = useRef<number>(13.5);
  const prevHoldRef = useRef(0);
  const settleStartRef = useRef(-Infinity);
  const reduceMotionRef = useRef(false);

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => (reduceMotionRef.current = mq.matches);
    update();
    mq.addEventListener('change', update);
    return () => mq.removeEventListener('change', update);
  }, []);

  const propsRef = useRef({
    scale,
    targetSwara,
    toleranceCents,
    phase,
    viewMode,
    compact,
    hasHeader: !!header,
  });
  propsRef.current = { scale, targetSwara, toleranceCents, phase, viewMode, compact, hasHeader: !!header };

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
        hasHeader,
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
      // Close-up: frame the target between its neighbouring strings, so the
      // note and your voice fill the picture instead of empty space.
      let baseMin = -1.6;
      let baseMax = 13.6;
      if (curViewMode === 'focused' && curTarget) {
        const t = curTarget.semitonesFromSa;
        const positions = [
          ...curScale.map((sw) => sw.semitonesFromSa),
          ...EXTRA_OCTAVE_MARKERS.map((m) => m.semitones),
        ];
        const below = Math.max(...positions.filter((p) => p < t - 0.01), t - 2);
        const above = Math.min(...positions.filter((p) => p > t + 0.01), t + 2);
        baseMin = below - 0.45;
        baseMax = above + 0.45;
      }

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

      const script = getSwaraScript();
      const reduceMotion = reduceMotionRef.current;

      // 1. Indigo concert-hall night
      ctx.fillStyle = '#12152B';
      ctx.fillRect(0, 0, cssW, cssH);
      ctx.fillStyle = '#161931';
      ctx.fillRect(0, 0, plotLeft, cssH);

      // 2. Faint strings for notes outside the middle octave (only when the view widens)
      for (const extra of EXTRA_OCTAVE_MARKERS) {
        const y = semitoneToY(extra.semitones);
        if (y < plotTop + 8 || y > plotBottom - 8) continue;
        ctx.strokeStyle = 'rgba(201, 162, 92, 0.10)';
        ctx.lineWidth = 0.75;
        ctx.beginPath();
        ctx.moveTo(plotLeft, y);
        ctx.lineTo(cssW, y);
        ctx.stroke();
        ctx.textAlign = 'right';
        ctx.textBaseline = 'middle';
        ctx.font = `500 11px ${FONT}`;
        ctx.fillStyle = '#73759A';
        ctx.fillText(extra.label, plotLeft - 10, y);
      }

      // 3. Every swara is a tanpura string; the target is drawn separately below
      const alignment = liveAlignmentRef.current;
      const isInTune = alignment === 'in_tune';
      for (const swara of curScale) {
        const y = semitoneToY(swara.semitonesFromSa);
        if (y < plotTop - 10 || y > plotBottom + 10) continue;
        const isTarget = curTarget?.id === swara.id;

        if (!isTarget) {
          ctx.strokeStyle = 'rgba(201, 162, 92, 0.22)';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(plotLeft, y);
          ctx.lineTo(cssW, y);
          ctx.stroke();
        }

        const letter = scriptLetter(swara.id, script);
        const labelX = plotLeft - 10;
        ctx.textAlign = 'right';
        ctx.textBaseline = 'middle';
        ctx.font = isTarget ? `650 ${letter ? 14 : 15}px ${FONT}` : `500 12px ${FONT}`;
        ctx.fillStyle = isTarget ? (isInTune ? '#FFE3A3' : '#F6F0E2') : '#9A98B2';
        if (letter) {
          // Two rows: "Sa" above, the chosen script below.
          ctx.fillText(swara.label, labelX, y - 7);
          ctx.font = isTarget ? `600 13px ${FONT}` : `500 11px ${FONT}`;
          ctx.fillText(letter.text, labelX, y + 8);
          if (letter.upper) {
            const w = ctx.measureText(letter.text).width;
            ctx.beginPath();
            ctx.arc(labelX - w / 2, y + 0, 1.6, 0, Math.PI * 2);
            ctx.fill();
          }
        } else {
          ctx.fillText(swara.label, labelX, y);
        }
      }

      // Hold progress and the "settled" moment
      const holdProgress = Math.max(0, Math.min(1, holdProgressRef.current));
      if (holdProgress >= 0.999 && prevHoldRef.current < 0.999) settleStartRef.current = nowMs;
      prevHoldRef.current = holdProgress;
      const settleAge = nowMs - settleStartRef.current;
      const settling = settleAge >= 0 && settleAge < SETTLE_MS;

      // 4. The target string, with a soft glow showing how close is "close enough"
      if (curTarget) {
        const tolSemis = curTolCents / 100;
        const upperY = semitoneToY(curTarget.semitonesFromSa + tolSemis);
        const lowerY = semitoneToY(curTarget.semitonesFromSa - tolSemis);
        const centerY = semitoneToY(curTarget.semitonesFromSa);
        const halfBand = Math.max(3, (lowerY - upperY) / 2);

        // Glow: brightest on the string, fading to nothing at the edge of the band
        const glow = ctx.createLinearGradient(0, centerY - halfBand, 0, centerY + halfBand);
        const glowAlpha = isInTune ? 0.32 : curPhase === 'listening' ? 0.2 : 0.13;
        glow.addColorStop(0, 'rgba(242, 184, 75, 0)');
        glow.addColorStop(0.5, `rgba(242, 184, 75, ${glowAlpha})`);
        glow.addColorStop(1, 'rgba(242, 184, 75, 0)');
        ctx.fillStyle = glow;
        ctx.fillRect(plotLeft, centerY - halfBand, cssW - plotLeft, halfBand * 2);
        // Faint edges, so the band still reads without colour
        ctx.strokeStyle = 'rgba(242, 184, 75, 0.18)';
        ctx.lineWidth = 1;
        ctx.setLineDash([2, 5]);
        for (const ey of [centerY - halfBand, centerY + halfBand]) {
          ctx.beginPath();
          ctx.moveTo(plotLeft, ey);
          ctx.lineTo(cssW, ey);
          ctx.stroke();
        }
        ctx.setLineDash([]);

        // The string's shape: still, ringing (in tune), plucked (listening) or settling
        const stringY = (x: number): number => {
          if (reduceMotion) return centerY;
          const normX = (x - plotLeft) / (cssW - plotLeft);
          const envelope = Math.sin(normX * Math.PI);
          if (settling) {
            const t = settleAge / SETTLE_MS;
            const amp = Math.min(halfBand * 0.8, 10) * (1 - t) * (1 - t);
            return centerY + Math.sin(normX * 9 - nowMs * 0.02) * amp * envelope;
          }
          if (curPhase === 'listening') {
            const amp = Math.min(halfBand * 0.4, 7);
            return centerY + Math.sin(normX * 16 - nowMs * 0.008) * amp * envelope;
          }
          if (isInTune) return centerY + Math.sin(normX * 30 - nowMs * 0.05) * 1.2 * envelope;
          return centerY;
        };
        const strokeString = (fromX: number, toX: number) => {
          ctx.beginPath();
          for (let x = fromX; x <= toX; x += 3) {
            const y = stringY(x);
            if (x === fromX) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
          }
          ctx.stroke();
        };

        ctx.lineCap = 'round';
        // Slack and dim when you're off; taut and bright when you're on it
        ctx.strokeStyle = isInTune || settling ? '#F2B84B' : 'rgba(201, 162, 92, 0.75)';
        ctx.lineWidth = isInTune || settling ? 2.5 : 1.75;
        strokeString(plotLeft, cssW);

        // Held time lights the string up from the left
        const litTo = plotLeft + (presentX - plotLeft) * holdProgress;
        if (holdProgress > 0.005) {
          ctx.save();
          ctx.shadowColor = 'rgba(255, 214, 120, 0.9)';
          ctx.shadowBlur = 10;
          ctx.strokeStyle = '#FFE3A3';
          ctx.lineWidth = 3;
          strokeString(plotLeft, litTo);
          ctx.restore();
        }
      }

      // 5. "Now" line, where your voice is drawn
      ctx.strokeStyle = 'rgba(246, 240, 226, 0.14)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(presentX, plotTop);
      ctx.lineTo(presentX, plotBottom);
      ctx.stroke();

      // 6. Your voice: a trail of ink. Thick and bright when in tune, thin kumkum when off,
      // so it reads by thickness as well as colour.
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
          if (Math.abs(curr.semitonesFromSa - prev.semitonesFromSa) > 6.5) continue;

          const agePrev = nowPerf - prev.timestamp;
          const ageCurr = nowPerf - curr.timestamp;
          if (agePrev > HISTORY_WINDOW_MS && ageCurr > HISTORY_WINDOW_MS) continue;

          const x1 = presentX - (agePrev / HISTORY_WINDOW_MS) * plotWidth;
          const x2 = presentX - (ageCurr / HISTORY_WINDOW_MS) * plotWidth;
          const y1 = Math.max(plotTop + 4, Math.min(plotBottom - 4, semitoneToY(prev.semitonesFromSa)));
          const y2 = Math.max(plotTop + 4, Math.min(plotBottom - 4, semitoneToY(curr.semitonesFromSa)));
          // Ink dries as it moves left
          const fade = Math.max(0.2, 1 - ageCurr / HISTORY_WINDOW_MS);

          const onNote = curr.inTune || !curTarget;
          const rgb = curr.inTune ? '255, 227, 163' : curTarget ? '224, 100, 79' : '214, 210, 236';
          const width = curr.inTune ? 4.5 : onNote ? 3.5 : 2.5;

          if (curr.inTune) {
            ctx.lineWidth = width + 6;
            ctx.strokeStyle = `rgba(242, 184, 75, ${fade * 0.22})`;
            ctx.beginPath();
            ctx.moveTo(x1, y1);
            ctx.lineTo(x2, y2);
            ctx.stroke();
          }
          ctx.lineWidth = width;
          ctx.strokeStyle = `rgba(${rgb}, ${fade})`;
          ctx.beginPath();
          ctx.moveTo(x1, y1);
          ctx.lineTo(x2, y2);
          ctx.stroke();
          drewAnyCurve = true;
        }
        ctx.restore();
      }

      // 7. The bead at "now", with an arrow toward the string when you're off
      if (liveSemi !== null) {
        const rawY = semitoneToY(liveSemi);
        const cursorY = Math.max(plotTop + 10, Math.min(plotBottom - 10, rawY));
        const off = curTarget && (alignment === 'flat' || alignment === 'sharp');

        ctx.beginPath();
        ctx.arc(presentX, cursorY, isInTune ? 14 : 10, 0, Math.PI * 2);
        ctx.fillStyle = isInTune ? 'rgba(242, 184, 75, 0.35)' : off ? 'rgba(224, 100, 79, 0.28)' : 'rgba(214, 210, 236, 0.22)';
        ctx.fill();

        ctx.beginPath();
        ctx.arc(presentX, cursorY, isInTune ? 6.5 : 5, 0, Math.PI * 2);
        ctx.fillStyle = isInTune ? '#FFE3A3' : off ? '#E0644F' : '#D6D2EC';
        ctx.fill();

        if (off) {
          // A small triangle pointing toward the target string
          const up = alignment === 'flat';
          const ax = presentX + 20;
          const ay = cursorY + (up ? -4 : 4);
          ctx.beginPath();
          ctx.moveTo(ax, ay + (up ? -7 : 7));
          ctx.lineTo(ax - 6, ay + (up ? 3 : -3));
          ctx.lineTo(ax + 6, ay + (up ? 3 : -3));
          ctx.closePath();
          ctx.fillStyle = '#F6F0E2';
          ctx.fill();
        }
      } else if (!drewAnyCurve && curPhase !== 'listening' && !hasHeader) {
        // Hint before any singing, inside the plot and wrapped to fit phones
        const areaLeft = plotLeft + 8;
        const areaRight = cssW - 8;
        const maxTextW = Math.max(120, areaRight - areaLeft - 28);
        ctx.font = `500 13px ${FONT}`;
        const words = (curTarget ? 'Sing or hum, and your voice draws a line here' : 'Sing or hum to draw your voice').split(' ');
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
        const lineH = 18;
        const boxW = Math.min(areaRight - areaLeft, Math.max(...lines.map((l) => ctx.measureText(l).width)) + 28);
        const boxH = lines.length * lineH + 16;
        const cx = (areaLeft + areaRight) / 2;
        const cy = plotTop + plotHeight * 0.78;
        ctx.fillStyle = 'rgba(18, 21, 43, 0.92)';
        ctx.strokeStyle = 'rgba(201, 162, 92, 0.25)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        if (typeof ctx.roundRect === 'function') ctx.roundRect(cx - boxW / 2, cy - boxH / 2, boxW, boxH, 10);
        else ctx.rect(cx - boxW / 2, cy - boxH / 2, boxW, boxH);
        ctx.fill();
        ctx.stroke();
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = 'rgba(246, 240, 226, 0.85)';
        lines.forEach((l, i) => {
          ctx.fillText(l, cx, cy - ((lines.length - 1) * lineH) / 2 + i * lineH);
        });
      }

      // 8. Phones: a 4px live mic-level bar along the bottom edge
      if (curCompact) {
        const hist = historyRef.current ?? [];
        const last = hist.length > 0 ? hist[hist.length - 1] : null;
        const fresh = last && nowMs - last.timestamp < 250 ? last.rms : 0;
        // Square-root scale so soft singing still shows (same as the Volume panel).
        const level = Math.min(1, Math.sqrt(Math.max(0, fresh) / 0.2));
        ctx.fillStyle = 'rgba(24, 27, 54, 1)';
        ctx.fillRect(0, cssH - 4, cssW, 4);
        if (level > 0.02) {
          ctx.fillStyle = 'rgba(201, 162, 92, 0.8)';
          ctx.fillRect(0, cssH - 4, cssW * level, 4);
        }
      }

      ctx.restore();
      rafId = window.requestAnimationFrame(draw);
    };

    rafId = window.requestAnimationFrame(draw);
    return () => window.cancelAnimationFrame(rafId);
  }, [historyRef, liveSemitoneRef, liveAlignmentRef, holdProgressRef]);

  return (
    <div className="theme-ink relative w-full overflow-hidden rounded-xl bg-slate-900 border border-slate-800">
      {header}
      <div style={{ height }}>
      <canvas
        ref={canvasRef}
        className="block w-full h-full"
        role="img"
        aria-label="Your voice as a moving line, with the note to sing drawn as a glowing string. Stay on the string."
      />
      </div>
    </div>
  );
}
