import { useEffect, useRef } from 'react';
import { DspTelemetry, WebAudioPitchTracker } from '../audio/pitchDetector';

interface AudioEngineViewProps {
  tracker: WebAudioPitchTracker;
  telemetry: DspTelemetry;
  micActive: boolean;
  onToggleMic: () => void;
}

const PIPELINE_STAGES = [
  {
    step: '01. Audio Capture & Vocal Bandpass',
    summary:
      'Captures raw audio with echoCancellation, noiseSuppression, and autoGainControl disabled so vocal harmonics stay intact, then passes it through a 65 Hz high-pass and 1450 Hz low-pass BiquadFilterNode.',
  },
  {
    step: '02. AnalyserNode Time-Domain Window',
    summary:
      'Streams 4096-sample Float32 PCM windows via analyser.getFloatTimeDomainData(). A 4096-sample buffer (~93 ms at 44.1 kHz) captures multiple full wave periods even for deep voices down to 68 Hz.',
  },
  {
    step: '03. YIN Fundamental Frequency Estimation',
    summary:
      'Computes the Cumulative Mean Normalized Difference Function instead of naive FFT peak picking, preventing octave errors caused by strong vocal overtones, then refines the lag with parabolic interpolation.',
  },
  {
    step: '04. Logarithmic Cents & Horizontal Corridor',
    summary:
      'Maps detected Hz into musical cents relative to the target Swara using 1200 * log2(f / f_target). When |cents| stays within ±tolerance, your pitch ribbon locks inside the two horizontal lines and fills the hold timer.',
  },
];

export function AudioEngineView({
  tracker,
  telemetry,
  micActive,
  onToggleMic,
}: AudioEngineViewProps) {
  const waveCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const specCanvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    let rafId = 0;

    const renderScopes = () => {
      const waveCanvas = waveCanvasRef.current;
      const specCanvas = specCanvasRef.current;

      if (waveCanvas) {
        const ctx = waveCanvas.getContext('2d');
        if (ctx) {
          const dpr = Math.min(window.devicePixelRatio || 1, 2);
          const rect = waveCanvas.getBoundingClientRect();
          const w = Math.max(240, rect.width);
          const h = Math.max(140, rect.height);
          if (waveCanvas.width !== Math.round(w * dpr) || waveCanvas.height !== Math.round(h * dpr)) {
            waveCanvas.width = Math.round(w * dpr);
            waveCanvas.height = Math.round(h * dpr);
          }

          ctx.save();
          ctx.scale(dpr, dpr);
          ctx.fillStyle = '#1A1220';
          ctx.fillRect(0, 0, w, h);

          // Centerline
          ctx.strokeStyle = 'rgba(214, 196, 170, 0.2)';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(0, h / 2);
          ctx.lineTo(w, h / 2);
          ctx.stroke();

          const samples = tracker.getTimeDomainSnapshot();
          ctx.strokeStyle = '#E2A23A';
          ctx.lineWidth = 2;
          ctx.beginPath();
          const sliceLen = Math.min(1024, samples.length);
          for (let i = 0; i < sliceLen; i++) {
            const x = (i / (sliceLen - 1)) * w;
            const y = h / 2 - samples[i] * (h * 0.42);
            if (i === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
          }
          ctx.stroke();
          ctx.restore();
        }
      }

      if (specCanvas) {
        const ctx = specCanvas.getContext('2d');
        if (ctx) {
          const dpr = Math.min(window.devicePixelRatio || 1, 2);
          const rect = specCanvas.getBoundingClientRect();
          const w = Math.max(240, rect.width);
          const h = Math.max(140, rect.height);
          if (specCanvas.width !== Math.round(w * dpr) || specCanvas.height !== Math.round(h * dpr)) {
            specCanvas.width = Math.round(w * dpr);
            specCanvas.height = Math.round(h * dpr);
          }

          ctx.save();
          ctx.scale(dpr, dpr);
          ctx.fillStyle = '#1A1220';
          ctx.fillRect(0, 0, w, h);

          const bins = tracker.getFrequencySpectrumSnapshot();
          // Display lower vocal spectrum (0 to ~1800 Hz, approx first 165 bins at 44.1kHz/4096)
          const visibleBins = Math.min(165, bins.length);
          const barW = w / visibleBins;

          for (let i = 0; i < visibleBins; i++) {
            const mag = bins[i] / 255;
            const barH = mag * (h - 16);
            ctx.fillStyle = mag > 0.45 ? '#34D399' : '#E2A23A';
            ctx.fillRect(i * barW, h - barH, Math.max(1, barW - 1), barH);
          }
          ctx.restore();
        }
      }

      rafId = window.requestAnimationFrame(renderScopes);
    };

    rafId = window.requestAnimationFrame(renderScopes);
    return () => window.cancelAnimationFrame(rafId);
  }, [tracker]);

  return (
    <div className="space-y-6">
      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-slate-100">
          <div className="space-y-1">
            <h1 className="font-display text-2xl font-semibold text-slate-900">
              Web Audio API Pitch Analysis Pipeline
            </h1>
            <p className="text-sm text-slate-600 max-w-2xl">
              Live time-domain waveform and harmonic spectrum read directly from the browser&apos;s AnalyserNode powering YIN fundamental frequency detection.
            </p>
          </div>
          {!micActive && (
            <button
              type="button"
              onClick={onToggleMic}
              className="px-4 py-2 text-sm font-medium rounded-lg bg-blue-700 text-white hover:bg-blue-800 whitespace-nowrap shrink-0"
            >
              Enable Microphone to Inspect Signal
            </button>
          )}
        </div>

        {/* Live Telemetry Readouts (strictly real DSP values) */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4 pb-5 border-b border-slate-100">
          <div>
            <div className="text-xs text-slate-500">Input Source</div>
            <div className="text-sm font-semibold text-slate-900 mt-0.5 capitalize">
              {telemetry.sourceMode}
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-500">Sample Rate</div>
            <div className="text-sm font-mono tabular-nums font-semibold text-slate-900 mt-0.5">
              {telemetry.sampleRate} Hz
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-500">FFT / Window</div>
            <div className="text-sm font-mono tabular-nums font-semibold text-slate-900 mt-0.5">
              {telemetry.fftSize} samples
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-500">Signal RMS</div>
            <div className="text-sm font-mono tabular-nums font-semibold text-slate-900 mt-0.5">
              {telemetry.rms.toFixed(4)}
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-500">YIN Clarity</div>
            <div className="text-sm font-mono tabular-nums font-semibold text-slate-900 mt-0.5">
              {Math.round(telemetry.clarity * 100)}%
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-500">Detected f₀</div>
            <div className="text-sm font-mono tabular-nums font-semibold text-blue-700 mt-0.5">
              {telemetry.smoothedFrequency
                ? `${telemetry.smoothedFrequency.toFixed(2)} Hz`
                : '— Hz'}
            </div>
          </div>
        </div>

        {/* Live Oscilloscope + Harmonic Spectrum */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-slate-800">
                Time-Domain Waveform (Float32 PCM)
              </span>
              <span className="font-mono text-slate-500">Input to YIN Autocorrelation</span>
            </div>
            <div className="theme-ink h-44 rounded-lg overflow-hidden border border-slate-800 bg-slate-900">
              <canvas ref={waveCanvasRef} className="block w-full h-full" />
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-slate-800">
                Vocal Frequency Spectrum (0 – 1.8 kHz)
              </span>
              <span className="font-mono text-slate-500">Fundamental + Overtones</span>
            </div>
            <div className="theme-ink h-44 rounded-lg overflow-hidden border border-slate-800 bg-slate-900">
              <canvas ref={specCanvasRef} className="block w-full h-full" />
            </div>
          </div>
        </div>

        {/* 4-Stage Architecture Walkthrough */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5 pt-2">
          {PIPELINE_STAGES.map((stage) => (
            <div
              key={stage.step}
              className="p-4 rounded-lg bg-slate-50 border border-slate-200/80 space-y-1.5"
            >
              <h2 className="text-sm font-semibold text-slate-900">{stage.step}</h2>
              <p className="text-sm text-slate-600 leading-relaxed">{stage.summary}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
