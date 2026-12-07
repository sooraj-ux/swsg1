import { RefObject } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  Mic,
  Pause,
  Play,
  RotateCcw,
  SkipForward,
  Sliders,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  PRACTICE_EXERCISES,
  SHRUTI_OPTIONS,
  TOLERANCE_PRESETS,
  getSwaraById,
} from '../data/sargam';
import {
  CompletedNoteStat,
  PitchAlignment,
  PitchHistoryPoint,
  PitchReading,
  PracticeExercise,
  PracticePhase,
  ShrutiOption,
  SwaraNote,
  TolerancePresetId,
  TuningSystem,
} from '../types/music';
import { PitchCanvas } from './PitchCanvas';

interface GuidedPracticeViewProps {
  scale: SwaraNote[];
  shruti: ShrutiOption;
  onChangeShruti: (shruti: ShrutiOption) => void;
  onMatchVoiceToSa: () => void;
  tuning: TuningSystem;
  onChangeTuning: (tuning: TuningSystem) => void;
  exercise: PracticeExercise;
  onSelectExercise: (ex: PracticeExercise) => void;
  stepIndex: number;
  onSelectStep: (index: number) => void;
  phase: PracticePhase;
  targetSwara: SwaraNote;
  toleranceId: TolerancePresetId;
  toleranceCents: number;
  onChangeTolerance: (id: TolerancePresetId) => void;
  holdDurationSec: number;
  onChangeHoldDuration: (sec: number) => void;
  viewMode: 'focused' | 'octave';
  onChangeViewMode: (mode: 'focused' | 'octave') => void;
  droneActive: boolean;
  onToggleDrone: () => void;
  droneVolume: number;
  onChangeDroneVolume: (vol: number) => void;
  micActive: boolean;
  micError: string | null;
  virtualMode: boolean;
  virtualFreq: number;
  virtualSinging: boolean;
  onToggleVirtualMode: () => void;
  onChangeVirtualPitch: (freq: number, singing: boolean) => void;
  onStartOrPause: () => void;
  onReplayReference: () => void;
  onSkipStep: () => void;
  onResetExercise: () => void;
  onNextExercise: () => void;
  onOpenProgress: () => void;
  onOpenGuide: () => void;
  liveReading: PitchReading;
  liveAlignment: PitchAlignment;
  targetCentsDiff: number | null;
  octaveHint: 'octave_low' | 'octave_high' | null;
  holdSecondsElapsed: number;
  completedStats: CompletedNoteStat[];
  historyRef: RefObject<PitchHistoryPoint[]>;
  liveSemitoneRef: RefObject<number | null>;
  liveAlignmentRef: RefObject<PitchAlignment>;
  holdProgressRef: RefObject<number>;
}

export function GuidedPracticeView({
  scale,
  shruti,
  onChangeShruti,
  onMatchVoiceToSa,
  tuning,
  onChangeTuning,
  exercise,
  onSelectExercise,
  stepIndex,
  onSelectStep,
  phase,
  targetSwara,
  toleranceId,
  toleranceCents,
  onChangeTolerance,
  holdDurationSec,
  onChangeHoldDuration,
  viewMode,
  onChangeViewMode,
  droneActive,
  onToggleDrone,
  droneVolume,
  onChangeDroneVolume,
  micActive,
  micError,
  virtualMode,
  virtualFreq,
  virtualSinging,
  onToggleVirtualMode,
  onChangeVirtualPitch,
  onStartOrPause,
  onReplayReference,
  onSkipStep,
  onResetExercise,
  onNextExercise,
  onOpenProgress,
  onOpenGuide,
  liveReading,
  liveAlignment,
  targetCentsDiff,
  octaveHint,
  holdSecondsElapsed,
  completedStats,
  historyRef,
  liveSemitoneRef,
  liveAlignmentRef,
  holdProgressRef,
}: GuidedPracticeViewProps) {
  const isRunning =
    phase === 'listening' || phase === 'singing' || phase === 'note_complete';

  const avgSessionDeviation =
    completedStats.length > 0
      ? Math.round(
          completedStats.reduce((sum, s) => sum + s.avgAbsCents, 0) /
            completedStats.length
        )
      : null;

  const avgSessionScore =
    completedStats.length > 0
      ? Math.round(
          completedStats.reduce((sum, s) => sum + s.overallScore, 0) /
            completedStats.length
        )
      : null;

  const avgSessionStability =
    completedStats.length > 0
      ? Math.round(
          completedStats.reduce((sum, s) => sum + s.stabilityScore, 0) /
            completedStats.length
        )
      : null;

  const minVirtualFreq = scale[0].frequency * 0.85;
  const maxVirtualFreq = scale[scale.length - 1].frequency * 1.12;

  const renderPhaseInstruction = () => {
    if (phase === 'listening') {
      return `Listen carefully to the reference tone for ${targetSwara.label} (${targetSwara.fullName}).`;
    }
    if (phase === 'singing') {
      if (!micActive && !virtualMode) {
        return `Enable your microphone or test slider to sing ${targetSwara.label} between the two lines.`;
      }
      return `Sing ${targetSwara.label} and hold your pitch curve steady between the two horizontal lines.`;
    }
    if (phase === 'note_complete') {
      return `Well held on ${targetSwara.label}. Preparing the next Swara...`;
    }
    if (phase === 'exercise_complete') {
      return `Sequence complete. Your score has been saved to Progress.`;
    }
    return `Press Start Exercise to hear ${targetSwara.label} first, then sing it back between the two lines.`;
  };

  const renderAlignmentStatus = () => {
    if (phase === 'listening') {
      return (
        <div className="flex items-center gap-2 text-blue-700 font-medium text-sm">
          <Volume2 className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>Playing Reference</span>
        </div>
      );
    }
    if (liveAlignment === 'in_tune') {
      return (
        <div className="flex items-center gap-1.5 text-emerald-700 font-semibold text-sm">
          <Check className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>
            In Tune ·{' '}
            {targetCentsDiff !== null
              ? `${targetCentsDiff >= 0 ? '+' : ''}${Math.round(targetCentsDiff)}¢`
              : '0¢'}
          </span>
        </div>
      );
    }
    if (liveAlignment === 'sharp') {
      return (
        <div className="flex items-center gap-1.5 text-amber-700 font-semibold text-sm">
          <ArrowDown className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>
            Too High — Sing Lower (
            {targetCentsDiff !== null ? `+${Math.round(targetCentsDiff)}¢` : ''})
          </span>
        </div>
      );
    }
    if (liveAlignment === 'flat') {
      return (
        <div className="flex items-center gap-1.5 text-red-700 font-semibold text-sm">
          <ArrowUp className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>
            Too Low — Sing Higher (
            {targetCentsDiff !== null ? `${Math.round(targetCentsDiff)}¢` : ''})
          </span>
        </div>
      );
    }
    return (
      <div className="flex items-center gap-1.5 text-slate-500 font-medium text-sm">
        <Mic className="w-4 h-4 shrink-0" aria-hidden="true" />
        <span>{micActive || virtualMode ? 'Listening for voice' : 'Input paused'}</span>
      </div>
    );
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_360px] gap-6 items-start">
      {/* LEFT ZONE: Interactive Pitch Stage */}
      <section aria-label="Vocal pitch stage" className="space-y-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 space-y-4">
          {/* Stage Top Summary Bar */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100">
            <div className="space-y-1">
              <div className="flex items-baseline gap-3">
                <h1 className="font-display text-2xl sm:text-3xl font-semibold text-slate-900 tracking-tight">
                  {targetSwara.label}
                  <span className="ml-3 text-2xl sm:text-3xl font-normal text-blue-700">
                    {targetSwara.devanagari}
                  </span>
                </h1>
                <span className="text-xs font-mono tabular-nums text-slate-500">
                  {targetSwara.westernName} · {targetSwara.frequency.toFixed(1)} Hz
                </span>
              </div>
              <p className="text-sm text-slate-600">{renderPhaseInstruction()}</p>
            </div>

            {/* Live Frequency & Alignment Readout */}
            <div className="flex flex-col sm:items-end gap-1 shrink-0">
              {renderAlignmentStatus()}
              <div className="flex flex-wrap items-center gap-2 text-xs font-mono tabular-nums text-slate-500">
                <span>
                  Pitch:{' '}
                  <strong className="font-medium text-slate-900">
                    {liveReading.frequency
                      ? `${liveReading.frequency.toFixed(1)} Hz`
                      : '— Hz'}
                  </strong>
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  Hold:{' '}
                  <strong className="font-medium text-slate-900">
                    {holdSecondsElapsed.toFixed(1)}s / {holdDurationSec.toFixed(1)}s
                  </strong>
                </span>
                {avgSessionScore !== null && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>
                      Score:{' '}
                      <strong className="font-semibold text-blue-700">
                        {avgSessionScore}/100
                      </strong>
                    </span>
                  </>
                )}
              </div>
            </div>
          </div>

          {/* Contextual Microphone Error or Octave Mismatch Hint */}
          {micError && (
            <div
              role="alert"
              className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 py-3 rounded-lg bg-red-50 border border-red-200 text-sm text-red-800"
            >
              <span>{micError}</span>
              <button
                type="button"
                onClick={onToggleVirtualMode}
                className="px-3 py-1.5 text-xs font-medium bg-white text-slate-900 border border-red-200 rounded-md hover:bg-slate-50 whitespace-nowrap shrink-0"
              >
                Use Virtual Pitch Slider
              </button>
            </div>
          )}

          {octaveHint && phase === 'singing' && (
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-4 py-2.5 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-900">
              <span>
                {octaveHint === 'octave_low'
                  ? 'Your voice is one full octave below the target. Sing higher, or tap Match Sa to fit your natural voice.'
                  : 'Your voice is one full octave above the target. Sing lower, or pick a higher Sa scale.'}
              </span>
              <button
                type="button"
                onClick={onMatchVoiceToSa}
                className="px-2.5 py-1 text-xs font-semibold rounded bg-white border border-amber-300 text-amber-950 hover:bg-amber-100 whitespace-nowrap shrink-0"
              >
                Match Sa to My Voice
              </button>
            </div>
          )}

          {/* Canvas Toolbar: View Zoom + Virtual Pitch Test Toggle */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div
              role="group"
              aria-label="Pitch viewport scale"
              className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg"
            >
              <button
                type="button"
                onClick={() => onChangeViewMode('focused')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  viewMode === 'focused'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Focused Target Lines
              </button>
              <button
                type="button"
                onClick={() => onChangeViewMode('octave')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  viewMode === 'octave'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Full Octave
              </button>
            </div>

            <button
              type="button"
              onClick={onToggleVirtualMode}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
                virtualMode
                  ? 'bg-slate-900 text-white border-slate-900'
                  : 'bg-white text-slate-600 border-slate-200 hover:text-slate-900 hover:border-slate-300'
              }`}
            >
              <Sliders className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>{virtualMode ? 'Virtual Voice Active' : 'Test Without Mic'}</span>
            </button>
          </div>

          {/* Real-Time Pitch Canvas */}
          <PitchCanvas
            scale={scale}
            targetSwara={targetSwara}
            toleranceCents={toleranceCents}
            phase={phase}
            viewMode={viewMode}
            historyRef={historyRef}
            liveSemitoneRef={liveSemitoneRef}
            liveAlignmentRef={liveAlignmentRef}
            holdProgressRef={holdProgressRef}
            height={400}
          />

          {/* Compact Contextual Mouth & Breath Tip */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-3.5 py-2.5 rounded-lg bg-slate-50 border border-slate-200/80 text-xs text-slate-600">
            <span>
              {liveAlignment === 'flat' ? (
                <>
                  <strong className="text-slate-900">Higher-pitch cue: </strong>
                  Drop your jaw vertically (don&apos;t pull lips wide), keep your chin level, and lift the back of your palate with steady belly breath.
                </>
              ) : liveAlignment === 'sharp' ? (
                <>
                  <strong className="text-slate-900">Relaxation cue: </strong>
                  Soften throat tension, lower air pressure slightly, and let your voice settle gently down between the lines.
                </>
              ) : (
                <>
                  <strong className="text-slate-900">Vocal tip: </strong>
                  Sustain an open vowel (&ldquo;Aa&rdquo;) after the consonant so your pitch curve stays smooth and unbroken.
                </>
              )}
            </span>
            <button
              type="button"
              onClick={onOpenGuide}
              className="text-blue-700 font-semibold hover:underline whitespace-nowrap shrink-0 self-start sm:self-auto"
            >
              Full Vocal Guide
            </button>
          </div>

          {/* Optional Virtual Voice Slider */}
          {virtualMode && (
            <div className="p-4 rounded-lg bg-slate-50 border border-slate-200 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-xs font-semibold text-slate-900">
                    Virtual Pitch Simulator (Web Audio Oscillator → AnalyserNode)
                  </p>
                  <p className="text-xs text-slate-500">
                    Drag the slider to steer the pitch curve between the two horizontal target lines.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-xs font-mono tabular-nums text-slate-700">
                    {virtualFreq.toFixed(1)} Hz
                  </span>
                  <button
                    type="button"
                    onClick={() => onChangeVirtualPitch(virtualFreq, !virtualSinging)}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                      virtualSinging
                        ? 'bg-emerald-700 text-white hover:bg-emerald-800'
                        : 'bg-blue-700 text-white hover:bg-blue-800'
                    }`}
                  >
                    {virtualSinging ? 'Stop Singing' : 'Sing Tone'}
                  </button>
                </div>
              </div>
              <input
                type="range"
                aria-label="Simulated vocal pitch frequency"
                min={minVirtualFreq}
                max={maxVirtualFreq}
                step={0.2}
                value={virtualFreq}
                onChange={(e) =>
                  onChangeVirtualPitch(parseFloat(e.target.value), true)
                }
                className="w-full cursor-pointer"
              />
              <div className="flex items-center justify-between text-[11px] font-mono text-slate-500">
                <span>
                  {scale[0].label} ({scale[0].frequency.toFixed(0)} Hz)
                </span>
                <span>
                  Target: {targetSwara.label} ({targetSwara.frequency.toFixed(1)} Hz)
                </span>
                <span>
                  {scale[scale.length - 1].label} (
                  {scale[scale.length - 1].frequency.toFixed(0)} Hz)
                </span>
              </div>
            </div>
          )}

          {/* Exercise Sequence Strip */}
          <div className="pt-2 space-y-2">
            <div className="flex items-center justify-between text-xs text-slate-500">
              <span>
                {exercise.number}. {exercise.title} · Tap any note to practice it
              </span>
              <span className="font-mono tabular-nums">
                Note {Math.min(stepIndex + 1, exercise.steps.length)} of{' '}
                {exercise.steps.length}
              </span>
            </div>

            <div className="grid grid-cols-4 sm:grid-cols-8 gap-2">
              {exercise.steps.map((swaraId, idx) => {
                const note = getSwaraById(scale, swaraId);
                const completedStat = completedStats.find(
                  (s) => s.stepIndex === idx
                );
                const isCurrent =
                  idx === stepIndex && phase !== 'exercise_complete';

                return (
                  <button
                    key={`${swaraId}-${idx}`}
                    type="button"
                    onClick={() => onSelectStep(idx)}
                    className={`relative flex flex-col items-center justify-center py-2.5 px-2 rounded-lg border text-center transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                      isCurrent
                        ? 'bg-saffron-300/30 border-saffron-500 text-slate-900 shadow-[0_0_0_3px_rgba(242,184,75,0.2)]'
                        : completedStat
                          ? 'bg-emerald-50/70 border-emerald-200 text-emerald-900 hover:bg-emerald-50'
                          : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50 hover:border-slate-300'
                    }`}
                  >
                    <span className="font-display text-base font-semibold leading-tight">
                      {note.label}
                    </span>
                    <span className="text-[11px] font-mono tabular-nums text-slate-500 mt-0.5">
                      {completedStat
                        ? `${completedStat.overallScore} · ±${Math.round(completedStat.avgAbsCents)}¢`
                        : note.westernName}
                    </span>
                    {completedStat && (
                      <Check
                        className="w-3.5 h-3.5 text-emerald-600 absolute top-1.5 right-1.5"
                        aria-hidden="true"
                      />
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Completion Score Breakdown Panel */}
        {phase === 'exercise_complete' && (
          <div className="bg-white border border-emerald-200 rounded-xl p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <h2 className="font-display text-xl font-semibold text-slate-900">
                  Sequence Complete: {exercise.title}
                </h2>
                <p className="text-sm text-slate-600">
                  Session saved to your Progress tracker.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={onOpenProgress}
                  className="px-3.5 py-2 text-xs font-medium rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
                >
                  View Progress
                </button>
                <button
                  type="button"
                  onClick={onResetExercise}
                  className="px-3.5 py-2 text-xs font-medium rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
                >
                  Practice Again
                </button>
                <button
                  type="button"
                  onClick={onNextExercise}
                  className="px-4 py-2 text-xs font-semibold rounded-lg bg-blue-700 text-white hover:bg-blue-800 whitespace-nowrap shrink-0"
                >
                  Next Sequence
                </button>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3 pt-3 border-t border-slate-100">
              <div>
                <div className="text-xs text-slate-500">Overall Score</div>
                <div className="font-mono tabular-nums text-xl font-semibold text-emerald-700 mt-0.5">
                  {avgSessionScore ?? 0} / 100
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-500">Avg. Pitch Error</div>
                <div className="font-mono tabular-nums text-xl font-semibold text-slate-900 mt-0.5">
                  ±{avgSessionDeviation ?? 0}¢
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-500">Hold Stability</div>
                <div className="font-mono tabular-nums text-xl font-semibold text-slate-900 mt-0.5">
                  {avgSessionStability ?? 0}%
                </div>
              </div>
            </div>
          </div>
        )}
      </section>

      {/* RIGHT ZONE: Control & Session Deck */}
      <aside
        aria-label="Practice controls and vocal settings"
        className="space-y-4"
      >
        {/* Session Transport Controls */}
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-semibold text-slate-900">
              Call & Response
            </h2>
            <span className="text-xs font-mono tabular-nums text-slate-500">
              Sa = {shruti.westernNote} ({shruti.frequency.toFixed(0)} Hz)
            </span>
          </div>

          <button
            type="button"
            onClick={onStartOrPause}
            className={`w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold rounded-lg transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2 ${
              isRunning
                ? 'bg-slate-900 text-white hover:bg-slate-800'
                : 'bg-blue-700 text-white hover:bg-blue-800'
            }`}
          >
            {isRunning ? (
              <>
                <Pause className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Pause Session</span>
              </>
            ) : (
              <>
                <Play className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>
                  {phase === 'exercise_complete'
                    ? 'Restart Exercise'
                    : 'Start Exercise'}
                </span>
              </>
            )}
          </button>

          <div className="grid grid-cols-3 gap-2">
            <button
              type="button"
              onClick={onReplayReference}
              className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 hover:text-slate-900 transition-colors whitespace-nowrap"
            >
              <Volume2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Hear Note</span>
            </button>
            <button
              type="button"
              onClick={onSkipStep}
              className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 hover:text-slate-900 transition-colors whitespace-nowrap"
            >
              <SkipForward className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Skip</span>
            </button>
            <button
              type="button"
              onClick={onResetExercise}
              className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 hover:text-slate-900 transition-colors whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Reset</span>
            </button>
          </div>
        </div>

        {/* Progressive Exercise Selector */}
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
          <h2 className="font-display text-lg font-semibold text-slate-900">
            Practice Sequences
          </h2>
          <div className="divide-y divide-slate-100">
            {PRACTICE_EXERCISES.map((item) => {
              const selected = item.id === exercise.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectExercise(item)}
                  className={`w-full text-left py-2.5 px-2.5 -mx-2.5 rounded-lg transition-colors ${
                    selected
                      ? 'bg-blue-50/80 text-slate-900'
                      : 'hover:bg-slate-50 text-slate-700'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`text-sm font-medium ${
                        selected ? 'text-blue-900 font-semibold' : 'text-slate-900'
                      }`}
                    >
                      {item.number}. {item.title}
                    </span>
                    <span className="text-xs font-mono tabular-nums text-slate-500 shrink-0">
                      {item.steps.length} notes
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {item.subtitle} · {item.difficulty}
                  </p>
                </button>
              );
            })}
          </div>
        </div>

        {/* Acoustic Scale, Tolerance Lines & Tanpura Drone Settings */}
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-5">
          <h2 className="font-display text-lg font-semibold text-slate-900">
            Scale & Target Lines
          </h2>

          {/* Tonic (Sa) Selector */}
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <label className="text-xs font-semibold text-slate-700">
                Root Pitch (Sa)
              </label>
              <button
                type="button"
                onClick={onMatchVoiceToSa}
                disabled={!liveReading.frequency}
                className="text-xs font-medium text-blue-700 hover:underline disabled:text-slate-400 disabled:no-underline whitespace-nowrap"
              >
                {liveReading.frequency ? 'Match Sa to My Voice' : 'Hum to match Sa'}
              </button>
            </div>
            <div className="grid grid-cols-7 gap-1">
              {SHRUTI_OPTIONS.map((opt) => {
                const active = opt.id === shruti.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => onChangeShruti(opt)}
                    className={`py-1.5 text-xs font-mono font-medium rounded-md border transition-colors ${
                      active
                        ? 'bg-slate-900 text-white border-slate-900'
                        : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
            <p className="text-xs text-slate-500">{shruti.vocalRangeHint}</p>
          </div>

          {/* Horizontal Target Corridor Tolerance */}
          <div className="space-y-2">
            <label className="block text-xs font-semibold text-slate-700">
              Line Spacing (Pitch Tolerance)
            </label>
            <div className="grid grid-cols-3 gap-1 p-1 bg-slate-100 rounded-lg">
              {TOLERANCE_PRESETS.map((preset) => {
                const active = preset.id === toleranceId;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => onChangeTolerance(preset.id)}
                    className={`py-1.5 px-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                      active
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    ±{preset.cents}¢
                  </button>
                );
              })}
            </div>
            <p className="text-xs text-slate-500">
              {TOLERANCE_PRESETS.find((p) => p.id === toleranceId)?.description}
            </p>
          </div>

          {/* Hold Duration Slider */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <label
                htmlFor="hold-duration-slider"
                className="font-semibold text-slate-700"
              >
                Hold Time to Pass
              </label>
              <span className="font-mono tabular-nums text-slate-600">
                {holdDurationSec.toFixed(1)} s
              </span>
            </div>
            <input
              id="hold-duration-slider"
              type="range"
              min={0.8}
              max={3.0}
              step={0.1}
              value={holdDurationSec}
              onChange={(e) => onChangeHoldDuration(parseFloat(e.target.value))}
              className="w-full cursor-pointer"
            />
          </div>

          {/* Tanpura Drone Control */}
          <div className="pt-3 border-t border-slate-100 space-y-2.5">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-semibold text-slate-700">
                  Tanpura Drone (Sa + Pa)
                </p>
                <p className="text-xs text-slate-500">Continuous tonal anchor</p>
              </div>
              <button
                type="button"
                onClick={onToggleDrone}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
                  droneActive
                    ? 'bg-emerald-700 text-white border-emerald-700 hover:bg-emerald-800'
                    : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                }`}
              >
                {droneActive ? (
                  <>
                    <Volume2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>Drone On</span>
                  </>
                ) : (
                  <>
                    <VolumeX className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>Drone Off</span>
                  </>
                )}
              </button>
            </div>

            {droneActive && (
              <div className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <label htmlFor="drone-volume-slider" className="text-slate-600">
                    Drone Volume
                  </label>
                  <span className="font-mono tabular-nums text-slate-600">
                    {Math.round(droneVolume * 100)}%
                  </span>
                </div>
                <input
                  id="drone-volume-slider"
                  type="range"
                  min={0.05}
                  max={0.6}
                  step={0.01}
                  value={droneVolume}
                  onChange={(e) => onChangeDroneVolume(parseFloat(e.target.value))}
                  className="w-full cursor-pointer"
                />
              </div>
            )}
          </div>

          {/* Tuning System Toggle */}
          <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-3">
            <span className="text-xs font-semibold text-slate-700">Tuning</span>
            <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
              <button
                type="button"
                onClick={() => onChangeTuning('equal')}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  tuning === 'equal'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                12-TET
              </button>
              <button
                type="button"
                onClick={() => onChangeTuning('just')}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  tuning === 'just'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Just Intonation
              </button>
            </div>
          </div>

          {/* Live Session Metrics Footer */}
          {completedStats.length > 0 && (
            <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-600 font-mono tabular-nums">
              <span>Score: {avgSessionScore}/100</span>
              <span aria-hidden="true">·</span>
              <span>Stability: {avgSessionStability}%</span>
              <span aria-hidden="true">·</span>
              <span>±{avgSessionDeviation ?? 0}¢</span>
            </div>
          )}
        </div>
      </aside>
    </div>
  );
}
