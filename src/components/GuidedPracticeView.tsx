import { RefObject, useEffect, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  MoreVertical,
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
import { GlossaryText } from './Glossary';
import { SwaraGlyph } from './SwaraGlyph';
import { buzzOnNote } from '../utils/haptics';
import { PitchCanvas } from './PitchCanvas';
import { ShrutiPicker } from './ShrutiPicker';
import { TakePlayback } from './TakePlayback';
import { WaveformStrip } from './WaveformStrip';
import { LessonStatus, nextUpLesson } from '../utils/lessonProgress';
import { LessonList } from './LessonList';
import { BottomSheet, QuickSettingsPanel, QuickSettingsPill, QuickSettingsProps } from './QuickSettings';

interface GuidedPracticeViewProps {
  scale: SwaraNote[];
  shruti: ShrutiOption;
  /** The latest recorded lesson attempt, shown on the results card. */
  lastTake: RecordedTake | null;
  onMatchVoiceToSa: () => void;
  exercise: PracticeExercise;
  onSelectExercise: (ex: PracticeExercise) => void;
  /** Opens a lesson and starts singing it. */
  onStartLesson: (ex: PracticeExercise) => void;
  stepIndex: number;
  onSelectStep: (index: number) => void;
  phase: PracticePhase;
  targetSwara: SwaraNote;
  toleranceId: TolerancePresetId;
  toleranceCents: number;
  holdDurationSec: number;
  viewMode: 'focused' | 'octave';
  onChangeViewMode: (mode: 'focused' | 'octave') => void;
  droneActive: boolean;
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
  /** Completion, best score and lock state for every lesson. */
  lessonStatuses: LessonStatus[];
  /** True when the learner has been off the note for a while on a tight vowel (Ri, Ni). */
  struggling: boolean;
  /** Days the Stage 1 graduation test has been passed, and the latest attempt. */
  graduation: GraduationSummary;
  /** The shared settings (also used by Free Sing). */
  quickSettings: QuickSettingsProps;
  /** 'player' = the full-screen phone Practice Player. */
  layout: 'desktop' | 'player';
  /** Leaves the Practice Player (phones). */
  onExitPlayer: () => void;
}

export interface GraduationSummary {
  daysPassed: number;
  daysNeeded: number;
  passedToday: boolean;
  /** Set after an attempt finishes. */
  lastAttempt: null | { passed: boolean; weakest: { label: string; pct: number } | null };
}

const AKAARA_TIP =
  'Tight vowels like “ee” can pull your voice off pitch. Try humming “Mmm” or singing “Aaa” to find the string first.';

export function GuidedPracticeView({
  scale,
  shruti,
  lastTake,
  onMatchVoiceToSa,
  exercise,
  onSelectExercise,
  onStartLesson,
  stepIndex,
  onSelectStep,
  phase,
  targetSwara,
  toleranceId,
  toleranceCents,
  holdDurationSec,
  viewMode,
  onChangeViewMode,
  droneActive,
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
  lessonStatuses,
  struggling,
  graduation,
  quickSettings,
  layout,
  onExitPlayer,
}: GuidedPracticeViewProps) {
  const isPlayer = layout === 'player';
  const [sheetOpen, setSheetOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [showVolume, setShowVolume] = useState(false);
  // The tip only appears when it can help: after a few seconds off the note.
  const [offAWhile, setOffAWhile] = useState(false);
  const isOff = phase === 'singing' && (liveAlignment === 'flat' || liveAlignment === 'sharp');
  useEffect(() => {
    if (!isOff) {
      setOffAWhile(false);
      return;
    }
    const t = window.setTimeout(() => setOffAWhile(true), 2500);
    return () => window.clearTimeout(t);
  }, [isOff]);
  // On phones the results replace the canvas; bring them into view.
  useEffect(() => {
    if (isPlayer && phase === 'exercise_complete') window.scrollTo({ top: 0 });
  }, [isPlayer, phase]);
  // Optional buzz the moment the voice lands on the note
  useEffect(() => {
    if (phase === 'singing' && liveAlignment === 'in_tune') buzzOnNote();
  }, [phase, liveAlignment]);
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
      return { tone: 'done', title: 'Lesson complete', sub: 'Here’s how it went.' };
    }
    if (phase === 'idle') {
      return {
        tone: 'idle',
        title: 'Tap Start to begin',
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
      return { tone: 'good', title: 'That’s it. Hold it there', sub: 'Keep it steady while the string lights up.' };
    }
    if (liveAlignment === 'flat') {
      return { tone: 'low', title: 'A little higher', sub: 'Your voice is under the glowing string.' };
    }
    if (liveAlignment === 'sharp') {
      return { tone: 'high', title: 'A little lower', sub: 'Your voice is over the glowing string.' };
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

  // The key to the picture, for the first few lessons only
  const showLegend = exercise.order <= 3;
  const showTip = phase === 'singing' && (struggling || offAWhile);

  const passedThisTime =
    avgSessionScore !== null && avgSessionScore >= exercise.unlockThreshold;

  // Icon with a short word under it on phones, side by side on wider screens
  const secondaryBtn =
    'inline-flex flex-col sm:flex-row items-center justify-center gap-0.5 sm:gap-1.5 min-w-14 px-2.5 sm:px-3 py-1.5 sm:py-2.5 text-xs font-medium rounded-2xl sm:rounded-full border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 hover:text-slate-900 transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-saffron-400';

  const targetHeader = (
    <>
      {/* What you're singing now */}
      <div className="flex items-end justify-between gap-3">
        <div className="space-y-1 min-w-0">
          <p className="text-xs font-medium text-slate-500 truncate">
            {isPlayer ? `Note ${noteNumber} of ${exercise.steps.length}` : `${exercise.title}: note ${noteNumber} of ${exercise.steps.length}`}
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-semibold text-slate-900 tracking-tight leading-none">
            {targetSwara.label}
            <SwaraGlyph id={targetSwara.id} className="ml-3 font-medium text-brass-400" />
            <span className="ml-3 text-xl sm:text-2xl font-normal text-slate-500">
              {targetSwara.swarasthana}
            </span>
          </h1>
        </div>
        <div className="text-right shrink-0">
          <p className="text-xs text-slate-500">You&apos;re singing</p>
          <p className="font-display text-xl font-semibold text-slate-900">
            {liveReading.nearestSwara && hasInput ? liveReading.nearestSwara.label : '—'}
          </p>
        </div>
      </div>
    </>
  );

  const coachColor: Record<CoachTone, string> = {
    idle: 'text-slate-100',
    listen: 'text-slate-50',
    good: 'text-saffron-300',
    low: 'text-[#F6A08B]',
    high: 'text-[#F6A08B]',
    done: 'text-saffron-300',
  };
  // The coach, as one line at the top of the pitch picture
  const coachLine = (
    <div aria-live="polite" className={`flex items-start gap-2.5 px-4 pt-3 pb-1 ${coachColor[coach.tone]}`}>
      <CoachIcon className="w-5 h-5 mt-0.5 shrink-0" aria-hidden="true" />
      <div className="min-w-0">
        <p className="text-lg font-semibold leading-tight">{coach.title}</p>
        {coach.sub && (phase === 'idle' || phase === 'listening' || !hasInput) && (
          <p className="text-sm text-slate-300 mt-0.5">{coach.sub}</p>
        )}
      </div>
    </div>
  );

  const alerts = (
    <>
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
    </>
  );

  const canvasEl = (
    <>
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
        height={isPlayer ? 260 : 280}
        compact={isPlayer}
        header={coachLine}
      />
    </>
  );

  const legendRow = (
    <>
      {/* How to read the picture + view options */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600">
          {showLegend && <VoiceLegend />}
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
          <button
            type="button"
            onClick={() => setShowVolume((v) => !v)}
            aria-pressed={showVolume}
            className={`px-3 py-1 text-xs font-medium rounded-full border transition-colors whitespace-nowrap ${
              showVolume ? 'bg-slate-900 text-white border-slate-900' : 'bg-white text-slate-600 border-slate-200 hover:text-slate-900'
            }`}
          >
            {showVolume ? 'Hide volume' : 'Show volume'}
          </button>
        </div>
      </div>
    </>
  );

  const controls = (
    <>
      {/* Main actions, right under the picture so they're easy to reach on a phone */}
      <div className="grid grid-cols-[1fr_auto_auto_auto] gap-2">
        <button
          type="button"
          onClick={onStartOrPause}
          className={`inline-flex items-center justify-center gap-2 px-4 py-3.5 text-base font-semibold rounded-full transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-saffron-400 focus-visible:ring-offset-2 ${
            isRunning
              ? 'border border-slate-300 bg-transparent text-slate-800 hover:bg-slate-50'
              : 'bg-blue-700 text-white hover:bg-blue-800'
          }`}
        >
          {isRunning ? (
            <>
              <Pause className="w-4 h-4" aria-hidden="true" /> Pause
            </>
          ) : (
            <>
              <Play className="w-4 h-4" aria-hidden="true" />
              {phase === 'exercise_complete' ? 'Sing again' : stepIndex > 0 ? 'Resume' : 'Start'}
            </>
          )}
        </button>
        <button type="button" onClick={onReplayReference} className={secondaryBtn} title="Hear the note again">
          <Volume2 className="w-4 h-4" aria-hidden="true" />
          <span>Hear<span className="hidden sm:inline"> note</span></span>
        </button>
        <button type="button" onClick={onSkipStep} className={secondaryBtn} title="Skip to the next note">
          <SkipForward className="w-4 h-4" aria-hidden="true" />
          <span>Skip</span>
        </button>
        <button type="button" onClick={onResetExercise} className={secondaryBtn} title="Start again from the first note">
          <RotateCcw className="w-4 h-4" aria-hidden="true" />
          <span>Restart</span>
        </button>
      </div>
    </>
  );

  const demoPanel = (
    <>
      {virtualMode && (
        <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-sm font-semibold text-slate-900">Demo voice</p>
              <p className="text-xs text-slate-500">
                No microphone needed. Press “Sing”, then drag the slider to move your line onto the glowing string.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onChangeVirtualPitch(virtualFreq, !virtualSinging)}
              className={`px-4 py-1.5 text-xs font-semibold rounded-full transition-colors whitespace-nowrap ${
                virtualSinging ? 'bg-slate-900 text-white hover:bg-slate-800' : 'bg-blue-700 text-white hover:bg-blue-800'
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
    </>
  );

  const renderStep = (idx: number) => {
    const swaraId = exercise.steps[idx];
    const note = getSwaraById(scale, swaraId);
    const done = completedStats.some((s) => s.stepIndex === idx);
    const isCurrent = idx === stepIndex && phase !== 'exercise_complete';
    return (
      <button
            key={`${swaraId}-${idx}`}
            type="button"
            onClick={() => onSelectStep(idx)}
            aria-current={isCurrent ? 'step' : undefined}
            aria-label={`Note ${idx + 1}: ${note.label}${done ? ', sung' : ''}. Practise from here.`}
            className={`min-w-9 h-8 px-2 rounded-full text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-saffron-400 ${
              isCurrent
                ? 'bg-saffron-400 text-slate-950'
                : done
                  ? 'text-slate-900 underline decoration-brass-400 decoration-2 underline-offset-4 hover:bg-slate-100'
                  : 'text-slate-500 hover:bg-slate-100 hover:text-slate-900'
            }`}
          >
            {note.label}
          </button>
    );
  };

  // The notes in this lesson as a thin strip; tap one to practise just that note
  const noteChips = (
    <nav aria-label="Notes in this lesson" className={`flex flex-wrap ${isPairs ? 'gap-x-3 gap-y-1.5' : 'gap-1.5'}`}>
      {exercise.steps.map((_swaraId, idx) => {
        // Connected pairs: show Sa–Ri, Ri–Ga… as pairs, not a list with repeats
        if (isPairs && idx % 2 === 1) return null;
        return (
          isPairs && idx + 1 < exercise.steps.length ? (
            <span key={`pair-${idx}`} className="inline-flex items-center rounded-full bg-slate-100/60">
              {renderStep(idx)}
              <span aria-hidden="true" className="text-slate-400">–</span>
              {renderStep(idx + 1)}
            </span>
          ) : (
            renderStep(idx)
          )
        );
      })}
    </nav>
  );

  const tipBar = !showTip ? null : (
    <>
      {/* One simple singing tip */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-4 py-3 rounded-xl bg-slate-50 border border-slate-200/80 text-sm text-slate-600">
        <span>
          <strong className="text-slate-900">Tip: </strong>
          <GlossaryText text={liveTip} />
        </span>
        <button
          type="button"
          onClick={onOpenGuide}
          className="text-blue-700 font-semibold hover:underline whitespace-nowrap self-start sm:self-auto"
        >
          More singing tips
        </button>
      </div>
    </>
  );

  // What to do next: the weakest note if it clearly needs work, else move on (or try again).
  const primaryAction: { label: string; onClick: () => void } =
    showWeakest && weakestStat
      ? { label: `Try ${weakestStat.swaraLabel} again`, onClick: () => onSelectStep(weakestStat.stepIndex) }
      : passedThisTime || (isGraduation && graduation.lastAttempt?.passed)
        ? { label: 'Next lesson', onClick: onNextExercise }
        : { label: 'Sing again', onClick: onResetExercise };

  const summary = summarizeTake(completedStats, toleranceCents, avgSessionScore, avgSessionStability);

  const resultsCard = (
    <>
      <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4" aria-live="polite">
        <h2 className="font-display text-2xl font-semibold text-slate-900 leading-snug max-w-[34ch]">
          {summary}
        </h2>

        {isGraduation ? (
          <div
            className={`rounded-xl border px-4 py-3 text-sm ${
              graduation.lastAttempt?.passed
                ? 'bg-saffron-300/20 border-saffron-400/60 text-slate-900'
                : 'bg-slate-50 border-slate-200 text-slate-800'
            }`}
          >
            <p className="font-semibold">
              {graduation.lastAttempt?.passed
                ? graduation.daysPassed >= graduation.daysNeeded
                  ? 'Stage 1 complete. You passed on 3 different days.'
                  : `Passed today. ${graduation.daysPassed} of ${graduation.daysNeeded} days done.`
                : 'Not passed this time.'}
            </p>
            <p className="mt-0.5 opacity-90">
              {graduation.lastAttempt?.passed
                ? graduation.daysPassed >= graduation.daysNeeded
                  ? 'Your pitch control is steady. Tala and the three speeds come in a future update.'
                  : 'Come back on another day and pass again. Spreading practice over days is what makes it stick.'
                : graduation.lastAttempt?.weakest
                  ? `${graduation.lastAttempt.weakest.label} was on the string ${graduation.lastAttempt.weakest.pct}% of the time. You need 80% on every note.`
                  : 'You need to stay on the string 80% of the time on every note.'}
            </p>
          </div>
        ) : (
          <p className="flex items-center gap-2 text-sm text-slate-700">
            {passedThisTime ? (
              <>
                <Check className="w-4 h-4 shrink-0 text-brass-400" aria-hidden="true" />
                {nextUp.lesson.id !== exercise.id && !nextUp.complete
                  ? `Lesson ticked off. Next up: ${nextUp.lesson.title}.`
                  : 'Lesson ticked off.'}
              </>
            ) : (
              <>
                You scored {avgSessionScore ?? 0}. Score {exercise.unlockThreshold} to tick this lesson off.
              </>
            )}
          </p>
        )}

        {scoreTips.length > 0 && (
          <p className="text-base text-slate-700 border-l-2 border-brass-400 pl-3">
            <GlossaryText text={scoreTips[0]} />
          </p>
        )}

        {lastTake && lastTake.trace.length > 0 && <TakePlayback take={lastTake} scale={scale} />}

        <div className="space-y-2">
          <button
            type="button"
            onClick={primaryAction.onClick}
            className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 text-base font-semibold rounded-full bg-blue-700 text-white hover:bg-blue-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-saffron-400 focus-visible:ring-offset-2"
          >
            {primaryAction.label}
          </button>
          <div className="flex flex-wrap justify-center gap-x-5 gap-y-1 text-sm">
            {primaryAction.onClick !== onNextExercise && (
              <button type="button" onClick={onNextExercise} className="py-1.5 text-slate-600 hover:text-slate-900 underline-offset-4 hover:underline">
                Next lesson
              </button>
            )}
            {primaryAction.onClick !== onResetExercise && (
              <button type="button" onClick={onResetExercise} className="py-1.5 text-slate-600 hover:text-slate-900 underline-offset-4 hover:underline">
                Sing again
              </button>
            )}
            <button type="button" onClick={onOpenProgress} className="py-1.5 text-slate-600 hover:text-slate-900 underline-offset-4 hover:underline">
              See my progress
            </button>
          </div>
        </div>

        {completedStats.length > 0 && (
          <details className="group border-t border-slate-200 pt-3">
            <summary className="cursor-pointer list-none inline-flex items-center gap-1.5 py-1 text-sm font-semibold text-slate-700 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-saffron-400 rounded">
              <ListChecks className="w-4 h-4" aria-hidden="true" />
              <span className="group-open:hidden">See details</span>
              <span className="hidden group-open:inline">Hide details</span>
            </summary>

            <div className="mt-3 space-y-4">
              <dl className="grid grid-cols-2 sm:grid-cols-5 gap-x-4 gap-y-3 text-sm">
                <div>
                  <dt className="text-slate-500">Score</dt>
                  <dd className="font-semibold text-slate-900 tabular-nums">{avgSessionScore ?? 0} of 100</dd>
                </div>
                <div>
                  <dt className="flex items-center gap-1 text-slate-500">
                    Closeness
                    <InfoTip term="Closeness (cents)">
                      How far you were from the exact note, on average. Notes are measured in
                      “cents”: 100 cents is the gap between two neighbouring piano keys. Under 15 is
                      excellent, under 25 is good.
                    </InfoTip>
                  </dt>
                  <dd className="font-semibold text-slate-900 tabular-nums">±{avgSessionDeviation ?? 0} cents</dd>
                </div>
                <div>
                  <dt className="flex items-center gap-1 text-slate-500">
                    Steadiness
                    <InfoTip term="Steadiness" align="right">
                      How still your voice stayed while holding each note. 100% means a perfectly
                      steady line.
                    </InfoTip>
                  </dt>
                  <dd className="font-semibold text-slate-900 tabular-nums">{avgSessionStability ?? 0}%</dd>
                </div>
                <div>
                  <dt className="flex items-center gap-1 text-slate-500">
                    On the note
                    <InfoTip term="Time on the note">
                      How much of the time your voice stayed on the string, after the first
                      moment of each note. 80% or more is very good.
                    </InfoTip>
                  </dt>
                  <dd className="font-semibold text-slate-900 tabular-nums">
                    {avgTimeInBand === null ? '–' : `${Math.round(avgTimeInBand)}%`}
                  </dd>
                </div>
                <div>
                  <dt className="flex items-center gap-1 text-slate-500">
                    Finding it
                    <InfoTip term="Finding the note" align="right">
                      How long it took, on average, from when you started singing until your voice
                      settled on the note. Under half a second is quick.
                    </InfoTip>
                  </dt>
                  <dd className="font-semibold text-slate-900 tabular-nums">
                    {avgSettlingMs === null ? '–' : `${(avgSettlingMs / 1000).toFixed(1)} sec`}
                  </dd>
                </div>
              </dl>

              <ul className="divide-y divide-slate-200/70">
                {completedStats.map((st) => (
                  <li key={st.stepIndex} className="flex items-center gap-3 py-2">
                    <span className="w-10 font-display font-semibold text-slate-900">{st.swaraLabel}</span>
                    <div className="flex-1 min-w-0">
                      <div className="h-1.5 rounded-full bg-slate-100 overflow-hidden">
                        <div
                          className={`h-full rounded-full ${
                            st.overallScore >= 85 ? 'bg-saffron-400' : st.overallScore >= 65 ? 'bg-brass-400' : 'bg-blue-500'
                          }`}
                          style={{ width: `${Math.max(4, st.overallScore)}%` }}
                        />
                      </div>
                      <div className="text-xs text-slate-500 mt-0.5">{noteFeedback(st, toleranceCents)}</div>
                    </div>
                    <span className="w-8 text-right text-sm tabular-nums text-slate-700">{st.overallScore}</span>
                  </li>
                ))}
              </ul>

              {scoreTips.length > 1 && (
                <ul className="space-y-1 text-sm text-slate-700">
                  {scoreTips.slice(1).map((tip) => (
                    <li key={tip}>
                      <GlossaryText text={tip} />
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </details>
        )}
      </div>
    </>
  );

  const settingsPanel = <QuickSettingsPanel {...quickSettings} />;

  // ---------------------------------------------------------------------------
  // Phone: a distraction-free, full-screen Practice Player
  // ---------------------------------------------------------------------------
  if (isPlayer) {
    const finished = phase === 'exercise_complete';
    return (
      <div className="min-h-[100dvh] flex flex-col bg-[var(--color-page)]">
        <header className="theme-ink sticky top-0 z-30 bg-slate-900 text-slate-50 pt-[env(safe-area-inset-top)]">
          <div className="h-14 px-2 flex items-center gap-1">
            <button
              type="button"
              onClick={onExitPlayer}
              aria-label="Back to lessons"
              className="p-2.5 rounded-full hover:bg-slate-50/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-saffron-400"
            >
              <ArrowLeft className="w-5 h-5" aria-hidden="true" />
            </button>
            <p className="flex-1 min-w-0 truncate text-sm font-semibold">
              {exercise.title}
            </p>
            <div className="relative">
              <button
                type="button"
                onClick={() => setMenuOpen((o) => !o)}
                aria-label="More options"
                aria-haspopup="menu"
                aria-expanded={menuOpen}
                className="p-2.5 rounded-full hover:bg-slate-50/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-saffron-400"
              >
                <MoreVertical className="w-5 h-5" aria-hidden="true" />
              </button>
              {menuOpen && (
                <>
                  <button
                    type="button"
                    aria-label="Close menu"
                    className="fixed inset-0 z-40 cursor-default"
                    onClick={() => setMenuOpen(false)}
                  />
                  <div
                    role="menu"
                    className="absolute right-0 top-full mt-1 z-50 w-56 rounded-2xl bg-white text-slate-800 shadow-xl border border-slate-200 p-1.5"
                  >
                    <p className="px-3 pt-1.5 pb-1 text-xs font-semibold text-slate-500">
                      Show
                    </p>
                    {(['focused', 'octave'] as const).map((mode) => (
                      <button
                        key={mode}
                        type="button"
                        role="menuitemradio"
                        aria-checked={viewMode === mode}
                        onClick={() => {
                          onChangeViewMode(mode);
                          setMenuOpen(false);
                        }}
                        className="w-full flex items-center justify-between px-3 py-2.5 text-sm rounded-xl hover:bg-slate-50"
                      >
                        {mode === 'focused' ? 'Close-up' : 'All notes'}
                        {viewMode === mode && <Check className="w-4 h-4 text-brass-400" aria-hidden="true" />}
                      </button>
                    ))}
                    <div className="my-1 border-t border-slate-100" />
                    <button
                      type="button"
                      role="menuitemcheckbox"
                      aria-checked={virtualMode}
                      onClick={() => {
                        onToggleVirtualMode();
                        setMenuOpen(false);
                      }}
                      className="w-full flex items-center justify-between px-3 py-2.5 text-sm rounded-xl hover:bg-slate-50"
                    >
                      No mic? Demo voice
                      {virtualMode && <Check className="w-4 h-4 text-brass-400" aria-hidden="true" />}
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        </header>

        <main className={`flex-1 w-full max-w-xl mx-auto px-3 pt-3 space-y-3 ${finished ? 'pb-[max(1rem,env(safe-area-inset-bottom))]' : 'pb-0'}`}>
          {finished ? (
            <>
              {resultsCard}
            </>
          ) : (
            <>
              <QuickSettingsPill
                shruti={shruti}
                difficultyLabel={
                  isGraduation
                    ? `±${exercise.toleranceCents}¢ test`
                    : TOLERANCE_PRESETS.find((p) => p.id === toleranceId)?.label ?? ''
                }
                droneActive={droneActive}
                onClick={() => setSheetOpen(true)}
              />
              <div className="space-y-3">
                {targetHeader}
                {noteChips}
                {alerts}
                {canvasEl}
                {showLegend && (
                  <div className="text-xs text-slate-600">
                    <VoiceLegend />
                  </div>
                )}
                {tipBar}
                {demoPanel}
              </div>
              {/* Main actions stay at the bottom, where a thumb reaches */}
              <div className="sticky bottom-0 z-20 -mx-3 px-3 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] bg-gradient-to-t from-[var(--color-page)] via-[var(--color-page)] to-transparent">
                {controls}
              </div>
            </>
          )}
        </main>

        <BottomSheet open={sheetOpen} title="Practice settings" onClose={() => setSheetOpen(false)}>
          {settingsPanel}
        </BottomSheet>
      </div>
    );
  }

  // ---------------------------------------------------------------------------
  // Desktop and tablet: singing card on the left, lessons and settings on the right
  // ---------------------------------------------------------------------------
  return (
    <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_360px] gap-6 items-start">
      <section aria-label="Singing area" className="space-y-4">
        <div className="space-y-4">
          {targetHeader}
          {noteChips}
          {alerts}
          {canvasEl}
          {legendRow}
          {tipBar}
          {controls}
          {/* Volume panel (same time axis as the pitch graph), on request */}
          {showVolume && <WaveformStrip historyRef={historyRef} height={64} />}
          {demoPanel}
        </div>

        {phase === 'exercise_complete' && resultsCard}
      </section>

      <aside aria-label="Lessons and settings" className="space-y-4">
        <div className="space-y-3">
          <h2 className="font-display text-xl font-semibold text-slate-900">Lessons</h2>
          <LessonList
            lessonStatuses={lessonStatuses}
            currentLessonId={exercise.id}
            graduation={graduation}
            onStartLesson={onStartLesson}
          />
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-5">
          <h2 className="font-display text-lg font-semibold text-slate-900">Settings</h2>
          {settingsPanel}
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

/** The key to the picture: how your voice and the target look. */
function VoiceLegend() {
  return (
    <span className="flex flex-wrap items-center gap-x-4 gap-y-1">
      <span className="inline-flex items-center gap-1.5">
        <svg width="26" height="10" viewBox="0 0 26 10" aria-hidden="true" className="shrink-0">
          <line x1="1" y1="5" x2="12" y2="5" stroke="#E0644F" strokeWidth="2" strokeLinecap="round" />
          <line x1="15" y1="5" x2="25" y2="5" stroke="#F2B84B" strokeWidth="4.5" strokeLinecap="round" />
        </svg>
        Your voice: thin red when off, thick gold on the note
      </span>
      <span className="inline-flex items-center gap-1.5">
        <svg width="18" height="10" viewBox="0 0 18 10" aria-hidden="true" className="shrink-0">
          <rect x="0" y="1" width="18" height="8" rx="4" fill="rgba(242,184,75,0.25)" />
          <line x1="0" y1="5" x2="18" y2="5" stroke="#C9A25C" strokeWidth="1.75" />
        </svg>
        The glowing string is the note to sing
      </span>
    </span>
  );
}

/**
 * One plain sentence about the whole lesson: how it went overall and the one
 * thing to fix first, e.g. "Steady, but you start a little low on Ga."
 */
function summarizeTake(
  stats: CompletedNoteStat[],
  toleranceCents: number,
  score: number | null,
  steadiness: number | null
): string {
  if (stats.length === 0 || score === null) return 'Lesson done.';
  const weakest = stats.reduce((w, st) => (st.overallScore < w.overallScore ? st : w));
  const name = weakest.swaraLabel;
  let issue: string | null = null;
  if (weakest.overallScore < 80) {
    const off = weakest.meanSignedCents;
    if (Math.abs(off) >= Math.max(8, toleranceCents * 0.4)) {
      issue = off < 0 ? `you sing a little low on ${name}` : `you sing a little high on ${name}`;
    } else if (weakest.settlingMs !== null && weakest.settlingMs > 700) {
      issue = `${name} takes you a moment to find`;
    } else if (weakest.stabilityScore < 70) {
      issue = `${name} wobbles a little`;
    } else if (weakest.driftCentsPerSec !== null && Math.abs(weakest.driftCentsPerSec) >= 6) {
      issue = weakest.driftCentsPerSec < 0 ? `${name} sinks as you hold it` : `${name} creeps up as you hold it`;
    } else {
      issue = `${name} needs a little more work`;
    }
  }
  const steady = steadiness !== null && steadiness >= 80;
  if (!issue) return score >= 85 ? 'Right on every note. Lovely, steady singing.' : 'Every note was close. Well done.';
  if (score >= 85) return `Right on the notes, but ${issue}.`;
  if (steady) return `Steady, but ${issue}.`;
  if (score >= 65) return `Mostly in tune, but ${issue}.`;
  return `A good start. For now, ${issue}.`;
}
