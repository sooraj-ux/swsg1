import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Check, Headphones, Mic, Volume2, X } from 'lucide-react';
import { DEFAULT_SHRUTI, SHRUTI_OPTIONS, centsDifference, findClosestShrutiOption } from '../data/sargam';
import { ShrutiOption } from '../types/music';
import { HoldRing } from './HoldRing';

interface WelcomeFlowProps {
  /** 0 = welcome, 1 = find your Sa, 2 = tips. */
  initialStep?: number;
  micActive: boolean;
  micLoading: boolean;
  micError: string | null;
  onEnableMic: () => Promise<boolean>;
  liveFrequency: number | null;
  liveTimestamp: number;
  currentShruti: ShrutiOption;
  onSetShruti: (shruti: ShrutiOption) => void;
  onPlayTone: (frequency: number) => void;
  onClose: () => void;
  onStartFirstLesson: () => void;
}

const HOLD_MS = 1500;

/** Mini picture of the pitch screen: a wavy voice line settling between two gold lines. */
function PitchPicture() {
  return (
    <svg viewBox="0 0 320 120" className="w-full h-auto rounded-xl bg-slate-900" aria-hidden="true">
      <rect x="0" y="44" width="320" height="32" fill="rgba(242,184,75,0.14)" />
      <line x1="0" y1="44" x2="320" y2="44" stroke="#F2B84B" strokeWidth="2" />
      <line x1="0" y1="76" x2="320" y2="76" stroke="#F2B84B" strokeWidth="2" />
      <path
        d="M10 104 C 40 100, 60 92, 80 84 S 120 66, 140 62 S 180 58, 200 60 S 260 60, 300 60"
        fill="none"
        stroke="#34D399"
        strokeWidth="4"
        strokeLinecap="round"
      />
      <circle cx="300" cy="60" r="7" fill="#34D399" />
      <text x="14" y="38" fill="#F8D08A" fontSize="12" fontFamily="sans-serif">
        target: stay between the lines
      </text>
      <text x="14" y="116" fill="#AB9884" fontSize="11" fontFamily="sans-serif">
        your voice
      </text>
    </svg>
  );
}

export function WelcomeFlow({
  initialStep = 0,
  micActive,
  micLoading,
  micError,
  onEnableMic,
  liveFrequency,
  liveTimestamp,
  currentShruti,
  onSetShruti,
  onPlayTone,
  onClose,
  onStartFirstLesson,
}: WelcomeFlowProps) {
  const [step, setStep] = useState(initialStep);
  const [found, setFound] = useState<ShrutiOption | null>(null);
  const [holdProgress, setHoldProgress] = useState(0);
  const samplesRef = useRef<Array<{ t: number; f: number }>>([]);

  // Listen for a steady hum on the "find your Sa" step.
  useEffect(() => {
    if (step !== 1 || found || !micActive) return;
    const now = performance.now();
    if (!liveFrequency) {
      samplesRef.current = [];
      setHoldProgress(0);
      return;
    }
    const samples = samplesRef.current;
    samples.push({ t: now, f: liveFrequency });
    // Restart if the voice jumps more than ~60 cents away from where the hum began.
    if (Math.abs(centsDifference(liveFrequency, samples[0].f)) > 60) {
      samplesRef.current = [{ t: now, f: liveFrequency }];
      setHoldProgress(0);
      return;
    }
    const elapsed = now - samples[0].t;
    setHoldProgress(Math.min(1, elapsed / HOLD_MS));
    if (elapsed >= HOLD_MS) {
      const sorted = samples.map((s) => s.f).sort((a, b) => a - b);
      const median = sorted[Math.floor(sorted.length / 2)];
      const match = findClosestShrutiOption(median);
      setFound(match);
      onSetShruti(match);
      onPlayTone(match.frequency);
    }
  }, [step, found, micActive, liveFrequency, liveTimestamp, onSetShruti, onPlayTone]);

  const resetFind = () => {
    samplesRef.current = [];
    setHoldProgress(0);
    setFound(null);
  };

  const pickManual = (id: string) => {
    const opt = SHRUTI_OPTIONS.find((o) => o.id === id);
    if (!opt) return;
    setFound(opt);
    onSetShruti(opt);
    onPlayTone(opt.frequency);
  };

  const dots = (
    <div className="flex items-center gap-1.5" aria-label={`Step ${step + 1} of 3`}>
      {[0, 1, 2].map((i) => (
        <span
          key={i}
          className={`h-1.5 rounded-full transition-all ${
            i === step ? 'w-6 bg-saffron-500' : 'w-1.5 bg-slate-300'
          }`}
        />
      ))}
    </div>
  );

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="welcome-title"
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/60 backdrop-blur-sm p-0 sm:p-4"
    >
      <div className="w-full sm:max-w-lg max-h-[92vh] overflow-y-auto bg-white rounded-t-2xl sm:rounded-2xl shadow-2xl">
        <div className="flex items-center justify-between px-5 pt-4">
          {dots}
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="p-1.5 rounded-full text-slate-400 hover:text-slate-900 hover:bg-slate-100"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        <div className="px-5 sm:px-6 pb-6 pt-3 space-y-5">
          {step === 0 && (
            <>
              <div className="space-y-2">
                <h2 id="welcome-title" className="font-display text-2xl font-semibold">
                  Learn to sing in tune, one note at a time
                </h2>
                <p className="text-sm text-slate-600 leading-relaxed">
                  No music knowledge needed. SwaraLine plays a note, you sing it back, and you
                  can <strong>see</strong> whether your voice is too high, too low, or just right.
                </p>
              </div>
              <PitchPicture />
              <ol className="space-y-3 text-sm">
                {[
                  ['Listen', 'You hear a note, for example “Sa”.'],
                  ['Sing it back', 'Sing “saaa” and watch your voice draw a line.'],
                  ['Stay between the gold lines', 'The line turns green when you are in tune. Hold it for a moment and you move to the next note.'],
                ].map(([title, text], i) => (
                  <li key={title} className="flex gap-3">
                    <span className="grid place-items-center w-6 h-6 shrink-0 rounded-full bg-saffron-300/50 text-slate-900 text-xs font-bold">
                      {i + 1}
                    </span>
                    <span>
                      <strong className="font-semibold">{title}.</strong>{' '}
                      <span className="text-slate-600">{text}</span>
                    </span>
                  </li>
                ))}
              </ol>
              <button
                type="button"
                onClick={() => setStep(1)}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 text-sm font-semibold rounded-full bg-blue-700 text-white hover:bg-blue-800"
              >
                Let&apos;s set up your voice
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </>
          )}

          {step === 1 && (
            <>
              <div className="space-y-2">
                <h2 id="welcome-title" className="font-display text-2xl font-semibold">
                  Find your home note, <span className="italic">Sa</span>
                </h2>
                <p className="text-sm text-slate-600 leading-relaxed">
                  In Indian music every song is built on a starting note called <strong>Sa</strong>.
                  Everyone&apos;s voice is different, so we&apos;ll set Sa to suit <em>your</em> voice.
                </p>
              </div>

              {!found && !micActive && (
                <div className="space-y-3">
                  <button
                    type="button"
                    onClick={() => void onEnableMic()}
                    disabled={micLoading}
                    className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 text-sm font-semibold rounded-full bg-saffron-400 text-slate-950 hover:bg-saffron-300 disabled:opacity-60"
                  >
                    <Mic className="w-4 h-4" aria-hidden="true" />
                    {micLoading ? 'Waiting for permission…' : 'Turn on microphone'}
                  </button>
                  <p className="text-xs text-slate-500 text-center">
                    Your browser will ask for permission. Your voice is only analysed on this
                    device; nothing is recorded or uploaded.
                  </p>
                  {micError && (
                    <p role="alert" className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg p-3">
                      {micError}
                    </p>
                  )}
                </div>
              )}

              {!found && micActive && (
                <div className="space-y-3 p-4 rounded-xl bg-slate-50 border border-slate-200">
                  <div className="flex items-center gap-4">
                    <HoldRing progress={holdProgress} totalSec={HOLD_MS / 1000} />
                    <div className="space-y-1">
                      <p className="text-sm font-semibold">
                        Hum or sing “aaa” at a relaxed, comfortable pitch.
                      </p>
                      <p className="text-xs text-slate-600">
                        Like a calm “hmm” when you are thinking. Keep it steady until the ring fills.
                      </p>
                    </div>
                  </div>
                  <p className="text-xs text-slate-500" aria-live="polite">
                    {liveFrequency ? 'Hearing you… keep it steady' : 'Listening…'}
                  </p>
                </div>
              )}

              {found && (
                <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 space-y-2">
                  <p className="flex items-center gap-2 text-sm font-semibold text-emerald-900">
                    <Check className="w-4 h-4" aria-hidden="true" />
                    Your Sa is set: {found.vocalRangeHint.toLowerCase()}
                  </p>
                  <p className="text-xs text-emerald-900/80">
                    That&apos;s the note you just heard. You can change it any time in Settings.
                  </p>
                  <div className="flex flex-wrap gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => onPlayTone(found.frequency)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-full bg-white border border-emerald-200 hover:bg-emerald-100"
                    >
                      <Volume2 className="w-3.5 h-3.5" aria-hidden="true" /> Hear it again
                    </button>
                    <button
                      type="button"
                      onClick={resetFind}
                      className="px-3 py-1.5 text-xs font-medium rounded-full bg-white border border-emerald-200 hover:bg-emerald-100"
                    >
                      Try again
                    </button>
                  </div>
                </div>
              )}

              {!found && (
                <div className="space-y-2">
                  <p className="text-xs text-slate-500">No mic, or prefer to choose?</p>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => pickManual('D3')}
                      className="px-3 py-2.5 text-sm font-medium rounded-xl border border-slate-200 hover:bg-slate-50 text-left"
                    >
                      Deeper voice
                      <span className="block text-xs text-slate-500 font-normal">usually men</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => pickManual('A3')}
                      className="px-3 py-2.5 text-sm font-medium rounded-xl border border-slate-200 hover:bg-slate-50 text-left"
                    >
                      Higher voice
                      <span className="block text-xs text-slate-500 font-normal">usually women &amp; kids</span>
                    </button>
                  </div>
                </div>
              )}

              <div className="flex items-center justify-between gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => setStep(0)}
                  className="inline-flex items-center gap-1.5 text-sm text-slate-600 hover:text-slate-900"
                >
                  <ArrowLeft className="w-4 h-4" aria-hidden="true" /> Back
                </button>
                <button
                  type="button"
                  onClick={() => setStep(2)}
                  className={`inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold rounded-full ${
                    found
                      ? 'bg-blue-700 text-white hover:bg-blue-800'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {found
                    ? 'Next'
                    : currentShruti.id === DEFAULT_SHRUTI.id
                      ? 'Skip, use a medium-low voice'
                      : 'Skip, keep my current Sa'}
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            </>
          )}

          {step === 2 && (
            <>
              <div className="space-y-2">
                <h2 id="welcome-title" className="font-display text-2xl font-semibold">
                  Three tips before you start
                </h2>
              </div>
              <ul className="space-y-3 text-sm">
                <li className="flex gap-3">
                  <Headphones className="w-5 h-5 shrink-0 text-blue-700" aria-hidden="true" />
                  <span>
                    <strong className="font-semibold">Find a quiet spot.</strong>{' '}
                    <span className="text-slate-600">Background noise and music confuse the pitch line.</span>
                  </span>
                </li>
                <li className="flex gap-3">
                  <Mic className="w-5 h-5 shrink-0 text-blue-700" aria-hidden="true" />
                  <span>
                    <strong className="font-semibold">Hold your phone about an arm&apos;s length away.</strong>{' '}
                    <span className="text-slate-600">Sing at a normal, relaxed volume. No need to be loud.</span>
                  </span>
                </li>
                <li className="flex gap-3">
                  <Volume2 className="w-5 h-5 shrink-0 text-blue-700" aria-hidden="true" />
                  <span>
                    <strong className="font-semibold">Stretch the vowel.</strong>{' '}
                    <span className="text-slate-600">Sing “Saaaa”, “Reeee”, “Gaaaa”. The long vowel makes a smooth line.</span>
                  </span>
                </li>
              </ul>
              <div className="flex flex-col-reverse sm:flex-row sm:items-center justify-between gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => setStep(1)}
                  className="inline-flex items-center justify-center gap-1.5 text-sm text-slate-600 hover:text-slate-900"
                >
                  <ArrowLeft className="w-4 h-4" aria-hidden="true" /> Back
                </button>
                <button
                  type="button"
                  onClick={onStartFirstLesson}
                  className="inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-semibold rounded-full bg-blue-700 text-white hover:bg-blue-800"
                >
                  Start my first lesson
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
