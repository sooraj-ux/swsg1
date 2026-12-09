import { RefObject, useState } from 'react';
import {
  ArrowDown,
  ArrowRight,
  ArrowUp,
  Check,
  ListChecks,
  Mic,
  Music,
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
  TOLERANCE_PRESETS,
  difficultyLabel,
  getSwaraById,
} from '../data/sargam';
import {
  CompletedNoteStat,
  PitchAlignment,
  PitchHistoryPoint,
  PitchReading,
  PracticeExercise,
  PracticePhase,
  RecordedTake,
  ShrutiOption,
  SwaraNote,
  TolerancePresetId,
  TuningSystem,
} from '../types/music';
import { InfoTip } from './InfoTip';
import { PitchCanvas } from './PitchCanvas';
import { ShrutiPicker } from './ShrutiPicker';
import { TakePlayback } from './TakePlayback';
import { WaveformStrip } from './WaveformStrip';
import { LessonStatus, nextUpLesson, recommendedBefore } from '../utils/lessonProgress';

interface GuidedPracticeViewProps {
  scale: SwaraNote[];
  shruti: ShrutiOption;
  onChangeShruti: (shruti: ShrutiOption) => void;
  /** Plays a frequency, used to let the learner hear the Sa they pick. */
  onPreviewSa?: (frequency: number) => void;
  /** The latest recorded lesson attempt, shown on the results card. */
  lastTake: RecordedTake | null;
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
  onOpenFindSa: () => void;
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
  /** Completion, best score and lock state for every lesson. */
  lessonStatuses: LessonStatus[];
  singAlongEnabled: boolean;
  onToggleSingAlong: () => void;
  /** True when the learner has been off the note for a while on a tight vowel (Ri, Ni). */
  struggling: boolean;
  /** Days the Stage 1 graduation test has been passed, and the latest attempt. */
  graduation: GraduationSummary;
}

export interface GraduationSummary {
  daysPassed: number;
  daysNeeded: number;
  passedToday: boolean;
  /** Set after an attempt finishes. */
  lastAttempt: null | { passed: boolean; weakest: { label: string; pct: number } | null };
}

const AKAARA_TIP =
  'Tight vowels like “ee” can pull your voice off pitch. Try humming “Mmm” or singing “Aaa” to find the band first.';

export function GuidedPracticeView({
  scale,
  shruti,
  onChangeShruti,
  onPreviewSa,
  lastTake,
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
  onOpenFindSa,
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
  lessonStatuses,
  singAlongEnabled,
  onToggleSingAlong,
  struggling,
  graduation,
}: GuidedPracticeViewProps) {
  const [lockedPrompt, setLockedPrompt] = useState<string | null>(null);
  const isPairs = exercise.mode === 'connected_pairs';
  const isGraduation = exercise.mode === 'graduation';
  const pairPartner =
    isPairs && stepIndex % 2 === 0 && stepIndex + 1 < exercise.steps.length
      ? getSwaraById(scale, exercise.steps[stepIndex + 1])
      : null;
  const nextUp = nextUpLesson(lessonStatuses);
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

  const holdFraction = Math.min(1, holdSecondsElapsed / holdDurationSec);
  const noteNumber = Math.min(stepIndex + 1, exercise.steps.length);
  const hasInput = micActive || virtualMode;

  type CoachTone = 'idle' | 'listen' | 'good' | 'low' | 'high' | 'done';
  const coach = ((): { tone: CoachTone; title: string; sub?: string } => {
    const name = targetSwara.label;
    if (phase === 'exercise_complete') {
      return { tone: 'done', title: 'Lesson complete!', sub: 'See how you did below.' };
    }
    if (phase === 'idle') {
      return {
        tone: 'idle',
        title: 'Tap “Start lesson” to begin',
        sub: `You'll hear “${name}” first. Then sing it back.`,
      };
    }
    if (phase === 'listening') {
      if (pairPartner) {
        return {
          tone: 'listen',
          title: `Listen… “${name}” then “${pairPartner.label}”`,
          sub: 'Then sing both in one breath, with no pause between them.',
        };
      }
      return { tone: 'listen', title: `Listen… this is “${name}”`, sub: 'Get ready to sing it back.' };
    }
    if (phase === 'note_complete') {
      return { tone: 'good', title: 'Nice! On to the next note…' };
    }
    if (!hasInput) {
      return { tone: 'idle', title: 'Turn on your mic to sing', sub: 'Tap “Turn on Mic” at the top of the screen.' };
    }
    if (liveAlignment === 'in_tune') {
      return { tone: 'good', title: 'Perfect! Hold it there', sub: 'Keep the note steady until the bar fills.' };
    }
    if (liveAlignment === 'flat') {
      return { tone: 'low', title: 'A little higher', sub: 'Your voice is below the gold lines.' };
    }
    if (liveAlignment === 'sharp') {
      return { tone: 'high', title: 'A little lower', sub: 'Your voice is above the gold lines.' };
    }
    if (pairPartner) {
      return {
        tone: 'listen',
        title: `Your turn: sing “${name}”, then glide to “${pairPartner.label}”`,
        sub: 'Keep the sound going. Don’t stop between the two notes.',
      };
    }
    if (isPairs && stepIndex % 2 === 1) {
      return { tone: 'listen', title: `Now “${name}”, same breath`, sub: `Slide straight onto “${name}aaa…”` };
    }
    return { tone: 'listen', title: `Your turn: sing “${name}”`, sub: `Stretch it out: “${name}aaa…”` };
  })();

  const coachStyles: Record<CoachTone, string> = {
    idle: 'bg-slate-100 border-slate-200 text-slate-900',
    listen: 'bg-saffron-300/25 border-saffron-400/60 text-slate-900',
    good: 'bg-emerald-50 border-emerald-300 text-emerald-900',
    low: 'bg-red-50 border-red-200 text-red-900',
    high: 'bg-amber-50 border-amber-300 text-amber-950',
    done: 'bg-emerald-50 border-emerald-300 text-emerald-900',
  };

  const CoachIcon =
    coach.tone === 'good' || coach.tone === 'done'
      ? Check
      : coach.tone === 'low'
        ? ArrowUp
        : coach.tone === 'high'
          ? ArrowDown
          : phase === 'listening'
            ? Volume2
            : phase === 'idle'
              ? Music
              : Mic;

  const scoreMessage =
    avgSessionScore === null
      ? ''
      : avgSessionScore >= 85
        ? 'Excellent! You were right on the notes.'
        : avgSessionScore >= 65
          ? 'Good work. Most of your notes were in tune.'
          : 'Nice start! It gets easier with practice. Try the Easy setting or sing this lesson again.';

  const avgOf = (values: Array<number | null>): number | null => {
    const known = values.filter((v): v is number => v !== null);
    return known.length > 0 ? known.reduce((a, b) => a + b, 0) / known.length : null;
  };
  const avgTimeInBand = avgOf(completedStats.map((s) => s.timeInBandPct));
  const avgSettlingMs = avgOf(completedStats.map((s) => s.settlingMs));
  const avgMeanSigned = avgOf(completedStats.map((s) => s.meanSignedCents));
  const avgDrift = avgOf(completedStats.map((s) => s.driftCentsPerSec));

  // One or two plain-language tips, picked from the pattern across all notes.
  const scoreTips: string[] = [];
  const tightVowelTrouble = completedStats.some(
    (st) => (st.swaraId === 'Ri' || st.swaraId === 'Ni') && st.overallScore < 60
  );
  if (tightVowelTrouble) scoreTips.push(AKAARA_TIP);
  if (scoreTips.length < 2 && avgMeanSigned !== null && avgMeanSigned <= -8) {
    scoreTips.push('You tend to sing a little low (flat). Aim slightly higher.');
  } else if (scoreTips.length < 2 && avgMeanSigned !== null && avgMeanSigned >= 8) {
    scoreTips.push('You tend to sing a little high (sharp). Aim slightly lower.');
  }
  if (scoreTips.length < 2 && avgDrift !== null && avgDrift <= -6) {
    scoreTips.push('Your notes slowly sink while you hold them. Keep a steady flow of breath to the end.');
  } else if (scoreTips.length < 2 && avgDrift !== null && avgDrift >= 6) {
    scoreTips.push('Your notes slowly creep up while you hold them. Relax and keep the note where it started.');
  }
  if (avgSettlingMs !== null && avgSettlingMs > 700 && scoreTips.length < 2) {
    scoreTips.push('You take a moment to find each note. Try hearing it in your head before you start singing.');
  }

  // The weakest note (only worth pointing out when it clearly needs work).
  const weakestStat =
    completedStats.length > 1
      ? completedStats.reduce((worst, st) => (st.overallScore < worst.overallScore ? st : worst))
      : null;
  const showWeakest = weakestStat !== null && weakestStat.overallScore < 80;

  // The tip under the notes: struggling on a tight vowel first, then this lesson's own
  // tip for the step or swara, then general advice for flat or sharp singing.
  const lessonTip =
    exercise.stepTips?.[stepIndex] ?? exercise.contextTips?.[targetSwara.id] ?? null;
  const liveTip =
    struggling && (targetSwara.id === 'Ri' || targetSwara.id === 'Ni')
      ? AKAARA_TIP
      : lessonTip && phase !== 'idle' && phase !== 'exercise_complete'
        ? lessonTip
        : liveAlignment === 'flat'
          ? 'To go higher, open your mouth a little taller (not wider), keep your chin level, and use a steady breath. Don’t push louder.'
          : liveAlignment === 'sharp'
            ? 'To come down, relax your throat and use a little less air. Let the note settle gently.'
            : lessonTip ??
              'Hold a long open “aa” sound after the first letter. A long vowel gives a smooth, steady line.';

  const passedThisTime =
    avgSessionScore !== null && avgSessionScore >= exercise.unlockThreshold;

  const secondaryBtn =
    'inline-flex items-center justify-center gap-1.5 px-3 py-2.5 text-xs font-medium rounded-full border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 hover:text-slate-900 transition-colors whitespace-nowrap';

  return (
    <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_360px] gap-6 items-start">
      {/* LEFT: the singing stage */}
      <section aria-label="Singing area" className="space-y-4">
        <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 space-y-4">
          {/* What you're singing now */}
          <div className="flex items-end justify-between gap-3">
            <div className="space-y-1 min-w-0">
              <p className="text-xs font-medium text-slate-500 truncate">
                {exercise.title} · Note {noteNumber} of {exercise.steps.length}
              </p>
              <h1 className="font-display text-3xl sm:text-4xl font-semibold text-slate-900 tracking-tight leading-none">
                {targetSwara.label}
                <span className="ml-3 text-3xl sm:text-4xl font-normal text-blue-700">
                  {targetSwara.swarasthana}
                </span>
              </h1>
            </div>
            <div className="text-right shrink-0">
              <p className="text-[11px] text-slate-500">You&apos;re singing</p>
              <p className="font-display text-xl font-semibold text-slate-900">
                {liveReading.nearestSwara && hasInput ? liveReading.nearestSwara.label : '—'}
              </p>
            </div>
          </div>

          {/* Big, plain-language coach */}
          <div
            aria-live="polite"
            className={`rounded-xl border px-4 py-3 transition-colors duration-200 ${coachStyles[coach.tone]}`}
          >
            <div className="flex items-center gap-3">
              <span className="grid place-items-center w-9 h-9 shrink-0 rounded-full bg-white/70">
                <CoachIcon className="w-5 h-5" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <p className="text-base sm:text-lg font-semibold leading-tight">{coach.title}</p>
                {coach.sub && <p className="text-xs sm:text-sm opacity-80 mt-0.5">{coach.sub}</p>}
              </div>
            </div>
            {phase === 'singing' && hasInput && (
              <div className="mt-3 flex items-center gap-2">
                <div className="flex-1 h-2 rounded-full bg-white/70 overflow-hidden" aria-hidden="true">
                  <div
                    className="h-full rounded-full bg-emerald-500 transition-[width] duration-100"
                    style={{ width: `${Math.round(holdFraction * 100)}%` }}
                  />
                </div>
                <span className="text-[11px] font-medium opacity-80 whitespace-nowrap">
                  Hold {holdSecondsElapsed.toFixed(1)} / {holdDurationSec.toFixed(1)}s
                </span>
              </div>
            )}
          </div>

          {micError && (
            <div
              role="alert"
              className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 py-3 rounded-xl bg-red-50 border border-red-200 text-sm text-red-800"
            >
              <span>{micError}</span>
              <button
                type="button"
                onClick={onToggleVirtualMode}
                className="px-3 py-1.5 text-xs font-medium bg-white text-slate-900 border border-red-200 rounded-full hover:bg-slate-50 whitespace-nowrap shrink-0"
              >
                Try the demo instead
              </button>
            </div>
          )}

          {octaveHint && phase === 'singing' && (
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-4 py-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-950">
              <span>
                {octaveHint === 'octave_low'
                  ? 'You’re singing the right note, but in a deeper voice than the target. Try singing higher, or let us fit Sa to your voice.'
                  : 'You’re singing the right note, but in a higher voice than the target. Try singing lower, or let us fit Sa to your voice.'}
              </span>
              <button
                type="button"
                onClick={onMatchVoiceToSa}
                className="px-3 py-1.5 text-xs font-semibold rounded-full bg-white border border-amber-300 hover:bg-amber-100 whitespace-nowrap shrink-0"
              >
                Find my Sa
              </button>
            </div>
          )}

          {/* Live pitch picture */}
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
            height={360}
          />

          {/* How to read the picture + view options */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-slate-600">
              <span className="inline-flex items-center gap-1.5">
                <span className="inline-flex gap-0.5" aria-hidden="true">
                  <span className="w-2 h-[3px] rounded bg-emerald-400" />
                  <span className="w-2 h-[3px] rounded bg-rose-400" />
                </span>
                Your voice: green = in tune, red = off
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-4 h-2.5 rounded-sm border-y-2 border-saffron-400 bg-saffron-300/30" aria-hidden="true" /> Target: stay inside
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <div role="group" aria-label="How much to show" className="inline-flex items-center gap-0.5 p-0.5 bg-slate-100 rounded-full">
                {(['focused', 'octave'] as const).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => onChangeViewMode(mode)}
                    className={`px-3 py-1 text-xs font-medium rounded-full transition-colors whitespace-nowrap ${
                      viewMode === mode ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {mode === 'focused' ? 'Close-up' : 'All notes'}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={onToggleVirtualMode}
                className={`inline-flex items-center gap-1.5 px-3 py-1 text-xs font-medium rounded-full border transition-colors whitespace-nowrap ${
                  virtualMode
                    ? 'bg-slate-900 text-white border-slate-900'
                    : 'bg-white text-slate-600 border-slate-200 hover:text-slate-900'
                }`}
              >
                <Sliders className="w-3.5 h-3.5" aria-hidden="true" />
                {virtualMode ? 'Demo on' : 'No mic? Demo'}
              </button>
            </div>
          </div>

          {/* Main actions, right under the picture so they're easy to reach on a phone */}
          <div className="grid grid-cols-[1fr_auto_auto_auto] gap-2">
            <button
              type="button"
              onClick={onStartOrPause}
              className={`inline-flex items-center justify-center gap-2 px-4 py-3 text-sm font-semibold rounded-full transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-saffron-400 focus-visible:ring-offset-2 ${
                isRunning ? 'bg-slate-900 text-white hover:bg-slate-800' : 'bg-blue-700 text-white hover:bg-blue-800'
              }`}
            >
              {isRunning ? (
                <>
                  <Pause className="w-4 h-4" aria-hidden="true" /> Pause
                </>
              ) : (
                <>
                  <Play className="w-4 h-4" aria-hidden="true" />
                  {phase === 'exercise_complete' ? 'Sing again' : stepIndex > 0 ? 'Continue' : 'Start lesson'}
                </>
              )}
            </button>
            <button type="button" onClick={onReplayReference} className={secondaryBtn} title="Hear the note again">
              <Volume2 className="w-4 h-4" aria-hidden="true" />
              <span className="hidden sm:inline">Hear note</span>
            </button>
            <button type="button" onClick={onSkipStep} className={secondaryBtn} title="Skip to the next note">
              <SkipForward className="w-4 h-4" aria-hidden="true" />
              <span className="hidden sm:inline">Skip</span>
            </button>
            <button type="button" onClick={onResetExercise} className={secondaryBtn} title="Start this lesson over">
              <RotateCcw className="w-4 h-4" aria-hidden="true" />
              <span className="hidden sm:inline">Restart</span>
            </button>
          </div>

          {/* Separate volume panel (same time axis as the pitch graph above) */}
          <WaveformStrip historyRef={historyRef} height={64} />

          {virtualMode && (
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-sm font-semibold text-slate-900">Demo voice</p>
                  <p className="text-xs text-slate-500">
                    No microphone needed. Press “Sing”, then drag the slider to move the line between the gold lines.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onChangeVirtualPitch(virtualFreq, !virtualSinging)}
                  className={`px-4 py-1.5 text-xs font-semibold rounded-full transition-colors whitespace-nowrap ${
                    virtualSinging ? 'bg-emerald-700 text-white hover:bg-emerald-800' : 'bg-blue-700 text-white hover:bg-blue-800'
                  }`}
                >
                  {virtualSinging ? 'Stop' : 'Sing'}
                </button>
              </div>
              <input
                type="range"
                aria-label="Demo voice pitch"
                min={minVirtualFreq}
                max={maxVirtualFreq}
                step={0.2}
                value={virtualFreq}
                onChange={(e) => onChangeVirtualPitch(parseFloat(e.target.value), true)}
                className="w-full cursor-pointer"
              />
              <div className="flex items-center justify-between text-[11px] text-slate-500">
                <span>Lower</span>
                <span>Target: {targetSwara.label}</span>
                <span>Higher</span>
              </div>
            </div>
          )}

          {/* Notes in this lesson */}
          <div className="pt-1 space-y-2">
            <p className="text-xs text-slate-500">
              Notes in this lesson. Tap one to practise just that note.
            </p>
            <div className="grid grid-cols-4 sm:grid-cols-8 gap-2">
              {exercise.steps.map((swaraId, idx) => {
                const note = getSwaraById(scale, swaraId);
                const completedStat = completedStats.find((s) => s.stepIndex === idx);
                const isCurrent = idx === stepIndex && phase !== 'exercise_complete';
                return (
                  <button
                    key={`${swaraId}-${idx}`}
                    type="button"
                    onClick={() => onSelectStep(idx)}
                    className={`relative flex flex-col items-center justify-center py-2.5 px-2 rounded-xl border text-center transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-saffron-400 ${
                      isCurrent
                        ? 'bg-saffron-300/30 border-saffron-500 text-slate-900 shadow-[0_0_0_3px_rgba(242,184,75,0.2)]'
                        : completedStat
                          ? 'bg-emerald-50/70 border-emerald-200 text-emerald-900 hover:bg-emerald-50'
                          : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50 hover:border-slate-300'
                    }`}
                  >
                    <span className="font-display text-base font-semibold leading-tight">{note.label}</span>
                    <span className="text-[11px] text-slate-500 mt-0.5">
                      {completedStat ? `${completedStat.overallScore} pts` : note.swarasthana}
                    </span>
                    {completedStat && (
                      <Check className="w-3.5 h-3.5 text-emerald-600 absolute top-1.5 right-1.5" aria-hidden="true" />
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* One simple singing tip */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-4 py-3 rounded-xl bg-slate-50 border border-slate-200/80 text-xs text-slate-600">
            <span>
              <strong className="text-slate-900">Tip: </strong>
              {liveTip}
            </span>
            <button
              type="button"
              onClick={onOpenGuide}
              className="text-blue-700 font-semibold hover:underline whitespace-nowrap self-start sm:self-auto"
            >
              More singing tips
            </button>
          </div>
        </div>

        {/* Results */}
        {phase === 'exercise_complete' && (
          <div className="bg-white border border-emerald-200 rounded-2xl p-5 space-y-4">
            <div className="space-y-1">
              <h2 className="font-display text-2xl font-semibold text-slate-900">Well done!</h2>
              <p className="text-sm text-slate-600">{scoreMessage}</p>
            </div>

            {isGraduation ? (
              <div
                className={`rounded-xl border px-4 py-3 text-sm ${
                  graduation.lastAttempt?.passed
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                    : 'bg-saffron-300/15 border-saffron-300 text-slate-800'
                }`}
              >
                <p className="font-semibold">
                  {graduation.lastAttempt?.passed
                    ? graduation.daysPassed >= graduation.daysNeeded
                      ? 'Stage 1 complete! You passed on 3 different days.'
                      : `Passed today. ${graduation.daysPassed} of ${graduation.daysNeeded} days done.`
                    : 'Not passed this time.'}
                </p>
                <p className="text-xs mt-0.5 opacity-90">
                  {graduation.lastAttempt?.passed
                    ? graduation.daysPassed >= graduation.daysNeeded
                      ? 'Your pitch control is steady. Tala and the three speeds are next, coming in a future update.'
                      : 'Come back on another day and pass again. Spreading practice over days is what makes it stick.'
                    : graduation.lastAttempt?.weakest
                      ? `${graduation.lastAttempt.weakest.label} was inside the lines ${graduation.lastAttempt.weakest.pct}% of the time. You need 80% on every note.`
                      : 'You need to stay inside the lines 80% of the time on every note.'}
                </p>
              </div>
            ) : (
              <p
                className={`flex items-center gap-2 text-sm font-medium ${
                  passedThisTime ? 'text-emerald-800' : 'text-slate-700'
                }`}
              >
                {passedThisTime ? (
                  <>
                    <Check className="w-4 h-4 shrink-0" aria-hidden="true" />
                    {nextUp.lesson.id !== exercise.id && !nextUp.complete
                      ? `Lesson ticked off. Next up: ${nextUp.lesson.title}.`
                      : 'Lesson ticked off.'}
                  </>
                ) : (
                  <>Score {exercise.unlockThreshold} or more to tick this lesson off.</>
                )}
              </p>
            )}

            <div className="grid grid-cols-3 gap-3 py-3 border-y border-slate-100">
              <div>
                <div className="text-xs text-slate-500">Score</div>
                <div className="font-display text-2xl font-semibold text-emerald-700 mt-0.5">
                  {avgSessionScore ?? 0}
                  <span className="text-sm text-slate-400 font-normal"> / 100</span>
                </div>
              </div>
              <div>
                <div className="flex items-center gap-1 text-xs text-slate-500">
                  Closeness
                  <InfoTip term="Closeness (cents)">
                    How far you were from the exact note, on average. Notes are measured in
                    “cents”: 100 cents is the gap between two neighbouring piano keys. Under 15 is
                    excellent, under 25 is good.
                  </InfoTip>
                </div>
                <div className="font-display text-2xl font-semibold text-slate-900 mt-0.5">
                  ±{avgSessionDeviation ?? 0}
                  <span className="text-sm text-slate-400 font-normal"> cents</span>
                </div>
              </div>
              <div>
                <div className="flex items-center gap-1 text-xs text-slate-500">
                  Steadiness
                  <InfoTip term="Steadiness" align="right">
                    How still your voice stayed while holding each note. 100% means a perfectly
                    steady line.
                  </InfoTip>
                </div>
                <div className="font-display text-2xl font-semibold text-slate-900 mt-0.5">
                  {avgSessionStability ?? 0}%
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 pb-3 border-b border-slate-100">
              <div>
                <div className="flex items-center gap-1 text-xs text-slate-500">
                  Time on the note
                  <InfoTip term="Time on the note">
                    How much of the time your voice stayed between the two lines, after the first
                    moment of each note. 80% or more is very good.
                  </InfoTip>
                </div>
                <div className="font-display text-2xl font-semibold text-slate-900 mt-0.5">
                  {avgTimeInBand === null ? '–' : `${Math.round(avgTimeInBand)}%`}
                </div>
              </div>
              <div>
                <div className="flex items-center gap-1 text-xs text-slate-500">
                  Finding the note
                  <InfoTip term="Finding the note" align="right">
                    How long it took, on average, from when you started singing until your voice
                    settled on the note. Under half a second is quick.
                  </InfoTip>
                </div>
                <div className="font-display text-2xl font-semibold text-slate-900 mt-0.5">
                  {avgSettlingMs === null ? '–' : (avgSettlingMs / 1000).toFixed(1)}
                  <span className="text-sm text-slate-400 font-normal"> sec</span>
                </div>
              </div>
            </div>

            {lastTake && lastTake.trace.length > 0 && (
              <div className="pb-3 border-b border-slate-100">
                <TakePlayback take={lastTake} scale={scale} />
              </div>
            )}

            {completedStats.length > 0 && (
              <details className="group">
                <summary className="cursor-pointer list-none inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-full border border-slate-300 bg-white text-slate-800 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-saffron-400">
                  <ListChecks className="w-3.5 h-3.5" aria-hidden="true" />
                  <span className="group-open:hidden">Show note-by-note</span>
                  <span className="hidden group-open:inline">Hide note-by-note</span>
                </summary>
                <ul className="mt-2 divide-y divide-slate-100">
                  {completedStats.map((st) => (
                    <li key={st.stepIndex} className="flex items-center gap-3 py-1.5">
                      <span className="w-9 font-display font-semibold text-slate-900">{st.swaraLabel}</span>
                      <div className="flex-1 min-w-0">
                        <div className="h-1.5 rounded-full bg-slate-100 overflow-hidden">
                          <div
                            className={`h-full rounded-full ${
                              st.overallScore >= 85
                                ? 'bg-emerald-500'
                                : st.overallScore >= 65
                                  ? 'bg-saffron-400'
                                  : 'bg-rose-400'
                            }`}
                            style={{ width: `${Math.max(4, st.overallScore)}%` }}
                          />
                        </div>
                        <div className="text-[11px] text-slate-500 mt-0.5">{noteFeedback(st, toleranceCents)}</div>
                      </div>
                      <span className="w-8 text-right text-sm tabular-nums text-slate-700">{st.overallScore}</span>
                    </li>
                  ))}
                </ul>
              </details>
            )}

            {showWeakest && weakestStat && (
              <button
                type="button"
                onClick={() => onSelectStep(weakestStat.stepIndex)}
                className="w-full text-left rounded-xl border border-saffron-300 bg-saffron-300/15 px-3 py-2 text-sm text-slate-800 hover:bg-saffron-300/30"
              >
                <span className="font-semibold">Practise {weakestStat.swaraLabel} again</span>
                <span className="block text-xs text-slate-600">
                  Scored {weakestStat.overallScore} out of 100. Restarts the lesson from this note.
                </span>
              </button>
            )}

            {scoreTips.length > 0 && (
              <ul className="space-y-1 text-sm text-slate-700">
                {scoreTips.map((tip) => (
                  <li key={tip} className="flex gap-2">
                    <span aria-hidden="true" className="text-saffron-600">•</span>
                    <span>{tip}</span>
                  </li>
                ))}
              </ul>
            )}

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={onNextExercise}
                className="px-5 py-2.5 text-sm font-semibold rounded-full bg-blue-700 text-white hover:bg-blue-800"
              >
                Next lesson
              </button>
              <button type="button" onClick={onResetExercise} className={secondaryBtn}>
                Sing this again
              </button>
              <button type="button" onClick={onOpenProgress} className={secondaryBtn}>
                See my progress
              </button>
            </div>
          </div>
        )}
      </section>

      {/* RIGHT: lessons and settings */}
      <aside aria-label="Lessons and settings" className="space-y-4">
        <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
          <div>
            <h2 className="font-display text-lg font-semibold text-slate-900">Lessons</h2>
            <p className="text-xs text-slate-500">
              Score {PRACTICE_EXERCISES[0].unlockThreshold} or more to tick a lesson off and open the next one.
            </p>
          </div>

          {nextUp.lesson.id !== exercise.id && !nextUp.complete && (
            <div className="rounded-xl bg-slate-900 text-white p-3.5 space-y-2">
              <p className="text-[11px] font-semibold tracking-wide uppercase text-saffron-300">
                Next up · Lesson {nextUp.lesson.order}
              </p>
              <p className="text-sm font-semibold">{nextUp.lesson.title}</p>
              <button
                type="button"
                onClick={() => onSelectExercise(nextUp.lesson)}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-full bg-saffron-400 text-slate-950 hover:bg-saffron-300"
              >
                Continue lesson <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>
          )}

          <ol className="space-y-1">
            {lessonStatuses.map((status) => {
              const item = status.lesson;
              const selected = item.id === exercise.id;
              const locked = !status.unlocked && !status.complete;
              const before = locked ? recommendedBefore(lessonStatuses, item.id) : null;
              return (
                <li key={item.id}>
                  <button
                    type="button"
                    onClick={() => {
                      if (locked && before) {
                        setLockedPrompt(lockedPrompt === item.id ? null : item.id);
                        return;
                      }
                      setLockedPrompt(null);
                      onSelectExercise(item);
                    }}
                    aria-describedby={locked ? `lock-${item.id}` : undefined}
                    className={`w-full flex items-start gap-3 text-left p-2.5 rounded-xl transition-colors ${
                      selected ? 'bg-saffron-300/25 ring-1 ring-saffron-400/60' : 'hover:bg-slate-50'
                    } ${locked && !selected ? 'opacity-55' : ''}`}
                  >
                    <span
                      className={`grid place-items-center w-7 h-7 shrink-0 rounded-full text-xs font-bold ${
                        status.complete
                          ? 'bg-emerald-600 text-white'
                          : selected
                            ? 'bg-saffron-400 text-slate-950'
                            : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      {status.complete ? <Check className="w-4 h-4" aria-label="Done" /> : item.order}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-baseline justify-between gap-2">
                        <span className="text-sm font-semibold text-slate-900">{item.title}</span>
                        {status.best !== null && (
                          <span
                            className={`text-xs tabular-nums whitespace-nowrap ${
                              status.complete ? 'text-emerald-700 font-semibold' : 'text-slate-500'
                            }`}
                          >
                            {status.best}/100
                          </span>
                        )}
                      </span>
                      <span className="block text-xs text-slate-500 mt-0.5">{item.subtitle}</span>
                      <span className="block text-[11px] text-slate-400 mt-0.5">
                        {difficultyLabel(item.difficulty)} · {item.countLabel}
                        {item.mode === 'graduation' &&
                          ` · passed on ${graduation.daysPassed} of ${graduation.daysNeeded} days`}
                      </span>
                    </span>
                  </button>
                  {lockedPrompt === item.id && before && (
                    <div
                      id={`lock-${item.id}`}
                      role="alert"
                      className="mx-2 mt-1 mb-2 p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-700 space-y-2"
                    >
                      <p>
                        Lesson {before.lesson.order} is recommended first — open anyway?
                      </p>
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setLockedPrompt(null);
                            onSelectExercise(item);
                          }}
                          className="px-3 py-1.5 font-semibold rounded-full bg-slate-900 text-white hover:bg-slate-800"
                        >
                          Open anyway
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setLockedPrompt(null);
                            onSelectExercise(before.lesson);
                          }}
                          className="px-3 py-1.5 font-semibold rounded-full border border-slate-300 bg-white hover:bg-slate-50"
                        >
                          Go to lesson {before.lesson.order}
                        </button>
                      </div>
                    </div>
                  )}
                </li>
              );
            })}
          </ol>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-5">
          <h2 className="font-display text-lg font-semibold text-slate-900">Settings</h2>

          {/* Sa */}
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="flex items-center gap-1 text-sm font-semibold text-slate-800">
                Your home note (Sa)
                <InfoTip term="Sa">
                  Sa is the starting note that all the other notes are built on, like “Do” in
                  Do-Re-Mi. Pick a Sa that matches your voice so the notes feel comfortable, not
                  strained. Deeper voices need a lower Sa.
                </InfoTip>
              </span>
              <button
                type="button"
                onClick={onOpenFindSa}
                className="text-xs font-semibold text-blue-700 hover:underline whitespace-nowrap"
              >
                Find my Sa
              </button>
            </div>
            <ShrutiPicker shruti={shruti} onChange={onChangeShruti} onPreview={onPreviewSa} />
          </div>

          {/* Difficulty */}
          <div className="space-y-2">
            <span className="flex items-center gap-1 text-sm font-semibold text-slate-800">
              Difficulty
              <InfoTip term="Difficulty">
                Sets how far apart the two gold lines are. On Easy you can be a little off and
                still count as in tune. On Hard you need to be very close to the exact note.
              </InfoTip>
            </span>
            <div
              className={`grid grid-cols-3 gap-1 p-1 bg-slate-100 rounded-full ${isGraduation ? 'opacity-50' : ''}`}
            >
              {TOLERANCE_PRESETS.map((preset) => {
                const active = preset.id === toleranceId;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    disabled={isGraduation}
                    onClick={() => onChangeTolerance(preset.id)}
                    className={`py-1.5 text-xs font-semibold rounded-full transition-colors ${
                      active ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {preset.label}
                  </button>
                );
              })}
            </div>
            <p className="text-xs text-slate-500">
              {isGraduation
                ? `The graduation test always uses ±${exercise.toleranceCents} cents and a ${exercise.holdSeconds ?? holdDurationSec}-second hold.`
                : TOLERANCE_PRESETS.find((p) => p.id === toleranceId)?.description}
            </p>
          </div>

          {/* Tanpura */}
          <div className="pt-4 border-t border-slate-100 space-y-2.5">
            <div className="flex items-center justify-between gap-3">
              <div>
                <span className="flex items-center gap-1 text-sm font-semibold text-slate-800">
                  Background drone
                  <InfoTip term="Tanpura drone">
                    A soft, continuous hum of your Sa, like the tanpura heard behind classical
                    singers. It gives your ear something to lean on, so staying in tune is easier.
                  </InfoTip>
                </span>
                <p className="text-xs text-slate-500">A soft tanpura hum that helps you stay in tune</p>
              </div>
              <button
                type="button"
                onClick={onToggleDrone}
                role="switch"
                aria-checked={droneActive}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-full border transition-colors whitespace-nowrap shrink-0 ${
                  droneActive
                    ? 'bg-emerald-700 text-white border-emerald-700 hover:bg-emerald-800'
                    : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                }`}
              >
                {droneActive ? (
                  <>
                    <Volume2 className="w-3.5 h-3.5" aria-hidden="true" /> On
                  </>
                ) : (
                  <>
                    <VolumeX className="w-3.5 h-3.5" aria-hidden="true" /> Off
                  </>
                )}
              </button>
            </div>
            {droneActive && (
              <div className="space-y-1">
                <div className="flex items-center justify-between text-xs text-slate-600">
                  <label htmlFor="drone-volume-slider">Drone volume</label>
                  <span>{Math.round(droneVolume * 100)}%</span>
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

          {/* Sing-along */}
          <div className="pt-4 border-t border-slate-100">
            <div className="flex items-center justify-between gap-3">
              <div>
                <span className="flex items-center gap-1 text-sm font-semibold text-slate-800">
                  Sing-along tone
                  <InfoTip term="Sing-along tone">
                    The note keeps playing softly while you look for it, so you can sing along
                    with it. It fades away once your line turns green. Works best with headphones.
                  </InfoTip>
                </span>
                <p className="text-xs text-slate-500">The note plays softly until you find it</p>
              </div>
              <button
                type="button"
                onClick={onToggleSingAlong}
                role="switch"
                aria-checked={singAlongEnabled}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-full border transition-colors whitespace-nowrap shrink-0 ${
                  singAlongEnabled
                    ? 'bg-emerald-700 text-white border-emerald-700 hover:bg-emerald-800'
                    : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                }`}
              >
                {singAlongEnabled ? 'On' : 'Off'}
              </button>
            </div>
          </div>

          {/* Advanced */}
          <details className="group pt-4 border-t border-slate-100">
            <summary className="cursor-pointer list-none flex items-center justify-between text-sm font-semibold text-slate-800">
              More settings
              <span className="text-xs font-normal text-slate-500 group-open:hidden">Show</span>
              <span className="text-xs font-normal text-slate-500 hidden group-open:inline">Hide</span>
            </summary>
            <div className="pt-4 space-y-4">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <label htmlFor="hold-duration-slider" className="font-semibold text-slate-700">
                    How long to hold each note
                  </label>
                  <span className="text-slate-600">{holdDurationSec.toFixed(1)} seconds</span>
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

              <div className="space-y-2">
                <span className="flex items-center gap-1 text-xs font-semibold text-slate-700">
                  Tuning style
                  <InfoTip term="Tuning style">
                    “Traditional” (the default) uses the pure note spacing of classical Indian
                    music, so Pa and Ma blend perfectly with the drone. “Piano” spaces the notes
                    evenly, like a keyboard or harmonium.
                  </InfoTip>
                </span>
                <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-full">
                  {(['just', 'equal'] as const).map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => onChangeTuning(t)}
                      className={`py-1.5 text-xs font-semibold rounded-full transition-colors ${
                        tuning === t ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {t === 'equal' ? 'Piano' : 'Traditional'}
                    </button>
                  ))}
                </div>
              </div>

              <p className="text-[11px] text-slate-400">
                Sa = {shruti.westernNote} ({shruti.frequency.toFixed(0)} Hz)
                {liveReading.frequency && hasInput ? ` · You: ${liveReading.frequency.toFixed(0)} Hz` : ''}
              </p>
            </div>
          </details>
        </div>
      </aside>
    </div>
  );
}

/** A few plain words about one note: what went well or what to fix first. */
function noteFeedback(st: CompletedNoteStat, toleranceCents: number): string {
  const parts: string[] = [];
  const off = Math.round(st.meanSignedCents);
  if (Math.abs(off) >= Math.max(8, toleranceCents * 0.4)) {
    parts.push(off < 0 ? `a bit low (${off}¢)` : `a bit high (+${off}¢)`);
  }
  if (st.stabilityScore < 70) parts.push('wobbly');
  if (st.driftCentsPerSec !== null && st.driftCentsPerSec <= -6) parts.push('sinking');
  if (st.driftCentsPerSec !== null && st.driftCentsPerSec >= 6) parts.push('creeping up');
  if (st.settlingMs !== null && st.settlingMs > 700) parts.push('slow to find');
  if (st.timeInBandPct < 60) parts.push(`on the note ${st.timeInBandPct}% of the time`);
  if (parts.length === 0) return st.overallScore >= 85 ? 'Spot on' : 'Good';
  return parts.slice(0, 2).join(', ');
}
