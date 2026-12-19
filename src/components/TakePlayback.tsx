import { PointerEvent, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Pause, Play } from 'lucide-react';
import { RecordedTake, SwaraNote } from '../types/music';

interface TakePlaybackProps {
  take: RecordedTake;
  scale: SwaraNote[];
}

const HEIGHT = 170;
const PAD_X = 8;
const PAD_Y = 14;
const LABEL_W = 30;

function formatTime(ms: number): string {
  const s = Math.max(0, Math.round(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

/**
 * Plays back the learner's last lesson attempt with the whole pitch line
 * drawn against the target notes, and a playhead that follows the audio.
 */
export function TakePlayback({ take, scale }: TakePlaybackProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const audioRef = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);
  const [positionMs, setPositionMs] = useState(0);
  const [width, setWidth] = useState(320);

  const durationMs = Math.max(1, take.durationMs);
  const tolSemis = take.toleranceCents / 100;

  // Vertical range: every target note and every sung pitch, plus a little room.
  const [minY, maxY] = useMemo(() => {
    let lo = Infinity;
    let hi = -Infinity;
    for (const p of take.trace) {
      lo = Math.min(lo, p.target);
      hi = Math.max(hi, p.target);
      if (p.voice !== null && Math.abs(p.voice - p.target) < 7) {
        lo = Math.min(lo, p.voice);
        hi = Math.max(hi, p.voice);
      }
    }
    if (!Number.isFinite(lo)) return [-1, 13];
    return [lo - 1, hi + 1];
  }, [take.trace]);

  // Contiguous stretches with the same target note, drawn as gold bands.
  const segments = useMemo(() => {
    const out: Array<{ start: number; end: number; target: number }> = [];
    for (const p of take.trace) {
      const last = out[out.length - 1];
      if (last && last.target === p.target) last.end = p.t;
      else out.push({ start: p.t, end: p.t, target: p.target });
    }
    return out;
  }, [take.trace]);

  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setWidth(el.clientWidth));
    ro.observe(el);
    setWidth(el.clientWidth);
    return () => ro.disconnect();
  }, []);

  const draw = useCallback(
    (playheadMs: number) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const dpr = window.devicePixelRatio || 1;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(HEIGHT * dpr);
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const plotL = LABEL_W;
      const plotR = width - PAD_X;
      const x = (t: number) => plotL + (t / durationMs) * (plotR - plotL);
      const y = (semi: number) =>
        PAD_Y + (1 - (semi - minY) / (maxY - minY)) * (HEIGHT - 2 * PAD_Y);

      ctx.fillStyle = '#12152B';
      ctx.fillRect(0, 0, width, HEIGHT);

      // Swara guide lines with labels
      ctx.font = '10px ui-sans-serif, system-ui, sans-serif';
      ctx.textBaseline = 'middle';
      for (const sw of scale) {
        const semi = sw.semitonesFromSa;
        if (semi < minY || semi > maxY) continue;
        ctx.strokeStyle = 'rgba(201, 162, 92, 0.16)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(plotL, y(semi));
        ctx.lineTo(plotR, y(semi));
        ctx.stroke();
        ctx.fillStyle = '#9A98B2';
        ctx.fillText(sw.label, 4, y(semi));
      }

      // Target strings, each with its glow
      for (const seg of segments) {
        const top = y(seg.target + tolSemis);
        const bottom = y(seg.target - tolSemis);
        ctx.fillStyle = 'rgba(242, 184, 75, 0.14)';
        ctx.fillRect(x(seg.start), top, Math.max(1, x(seg.end) - x(seg.start)), bottom - top);
        ctx.strokeStyle = 'rgba(201, 162, 92, 0.9)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(x(seg.start), y(seg.target));
        ctx.lineTo(x(seg.end), y(seg.target));
        ctx.stroke();
      }

      // The singer's pitch line: thick gold while in tune, thin kumkum otherwise
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      let prev: { px: number; py: number; inTune: boolean } | null = null;
      for (const p of take.trace) {
        if (p.voice === null || p.voice < minY - 0.5 || p.voice > maxY + 0.5) {
          prev = null;
          continue;
        }
        const px = x(p.t);
        const py = y(p.voice);
        if (prev) {
          ctx.strokeStyle = p.inTune ? '#FFE3A3' : '#E0644F';
          ctx.lineWidth = p.inTune ? 3 : 1.75;
          ctx.beginPath();
          ctx.moveTo(prev.px, prev.py);
          ctx.lineTo(px, py);
          ctx.stroke();
        }
        prev = { px, py, inTune: p.inTune };
      }

      // Playhead
      const hx = x(Math.min(durationMs, playheadMs));
      ctx.strokeStyle = 'rgba(244, 237, 225, 0.85)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(hx, 4);
      ctx.lineTo(hx, HEIGHT - 4);
      ctx.stroke();
    },
    [width, durationMs, minY, maxY, scale, segments, tolSemis, take.trace]
  );

  useEffect(() => {
    draw(positionMs);
  }, [draw, positionMs]);

  // Follow the audio while it plays
  useEffect(() => {
    if (!playing) return;
    let raf = 0;
    const tick = () => {
      const audio = audioRef.current;
      if (audio) setPositionMs(audio.currentTime * 1000);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [playing]);

  // A new take starts from the beginning
  useEffect(() => {
    setPlaying(false);
    setPositionMs(0);
  }, [take]);

  const togglePlay = () => {
    const audio = audioRef.current;
    if (!audio) return;
    if (playing) {
      audio.pause();
    } else {
      if (audio.ended || audio.currentTime * 1000 >= durationMs - 50) audio.currentTime = 0;
      void audio.play().catch(() => setPlaying(false));
    }
  };

  const seek = (e: PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const frac = Math.min(1, Math.max(0, (e.clientX - rect.left - LABEL_W) / (rect.width - LABEL_W - PAD_X)));
    const ms = frac * durationMs;
    setPositionMs(ms);
    if (audioRef.current) audioRef.current.currentTime = ms / 1000;
  };

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <div>
          <div className="text-sm font-semibold text-slate-800">Hear your attempt</div>
          <div className="text-[11px] text-slate-500">
            Your voice (gold = in tune) against the target notes. Tap the picture to jump.
          </div>
        </div>
        {take.audioUrl && (
          <button
            type="button"
            onClick={togglePlay}
            aria-label={playing ? 'Pause your recording' : 'Play your recording'}
            className="shrink-0 flex items-center justify-center w-10 h-10 rounded-full bg-slate-900 text-white hover:bg-slate-800"
          >
            {playing ? <Pause className="w-4 h-4" aria-hidden="true" /> : <Play className="w-4 h-4" aria-hidden="true" />}
          </button>
        )}
      </div>

      <div ref={wrapRef} className="rounded-xl overflow-hidden">
        <canvas
          ref={canvasRef}
          onPointerDown={seek}
          style={{ width: '100%', height: HEIGHT, display: 'block', touchAction: 'none' }}
          aria-label="Your pitch over the whole lesson"
        />
      </div>

      <div className="flex justify-between text-[11px] tabular-nums text-slate-500">
        <span>{formatTime(positionMs)}</span>
        {!take.audioUrl && <span>This browser can't record audio, so only the picture is shown.</span>}
        <span>{formatTime(durationMs)}</span>
      </div>

      {take.audioUrl && (
        <audio
          ref={audioRef}
          src={take.audioUrl}
          preload="auto"
          onLoadedMetadata={(e) => {
            // Chrome's recordings often report an unknown length, which breaks
            // seeking. Jumping far ahead once makes the browser work it out.
            const a = e.currentTarget;
            if (a.duration === Infinity) {
              const reset = () => {
                a.removeEventListener('timeupdate', reset);
                a.currentTime = 0;
              };
              a.addEventListener('timeupdate', reset);
              a.currentTime = 1e101;
            }
          }}
          onPlay={() => setPlaying(true)}
          onPause={() => setPlaying(false)}
          onEnded={() => {
            setPlaying(false);
            setPositionMs(durationMs);
          }}
        />
      )}
    </div>
  );
}
