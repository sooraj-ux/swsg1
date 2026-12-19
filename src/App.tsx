import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { DspTelemetry, WebAudioPitchTracker } from './audio/pitchDetector';
import { SoundEngine } from './audio/soundEngine';
import { TakeRecorder } from './audio/takeRecorder';
import { AudioEngineView } from './components/AudioEngineView';
import { FreePitchLabView } from './components/FreePitchLabView';
import { GuidedPracticeView } from './components/GuidedPracticeView';
import { ProgressView } from './components/ProgressView';
import { BottomTabBar, TopBar } from './components/TopBar';
import { LessonList } from './components/LessonList';
import { QuickSettingsProps } from './components/QuickSettings';
import { MOBILE_QUERY, useMediaQuery } from './hooks/useMediaQuery';
import { useTheme } from './hooks/useTheme';
import { VocalGuideView } from './components/VocalGuideView';
import { WelcomeFlow } from './components/WelcomeFlow';
import {
  PRACTICE_EXERCISES,
  SHRUTI_OPTIONS,
  DEFAULT_SHRUTI,
  loadSavedShruti,
  saveShruti,
  TOLERANCE_PRESETS,
  buildSargamScale,
  centsDifference,
  detectOctaveMismatch,
  findClosestShrutiOption,
  findNearestSwara,
  frequencyToSemitonesFromBase,
  frequencyToWesternName,
  getSwaraById,
} from './data/sargam';
import {
  AppView,
  CompletedNoteStat,
  PitchAlignment,
  PitchHistoryPoint,
  PitchReading,
  PracticeExercise,
  PracticePhase,
  PracticeSessionRecord,
  RecordedTake,
  TakeTracePoint,
  ShrutiOption,
  SwaraId,
  SwaraNote,
  TolerancePresetId,
  TuningSystem,
} from './types/music';
import {
  buildSessionRecord,
  clearProgressHistory,
  downloadProgressBackup,
  importProgressBackup,
  loadProgressHistory,
  saveSessionRecord,
} from './utils/progressStore';
import { HoldState, NoteFrame, advanceHold, analyzeNote } from './utils/noteScoring';
import {
  GRADUATION_DAYS_NEEDED,
  GRADUATION_MIN_TIME_IN_BAND,
  presetForDifficulty,
} from './data/sargam';
import {
  clearLessonProgress,
  computeLessonStatuses,
  loadLessonProgress,
  nextUpLesson,
  recordGraduationPass,
  recordLessonScore,
  todayKey,
} from './utils/lessonProgress';
import { GraduationSummary } from './components/GuidedPracticeView';

const INITIAL_READING: PitchReading = {
  frequency: null,
  clarity: 0,
  rms: 0,
  timestamp: 0,
  semitonesFromSa: null,
  nearestSwara: null,
  centsFromNearest: null,
  westernNoteName: null,
};

/** How long the learner must sit inside the band before the sing-along tone fades. */
const SING_ALONG_FADE_AFTER_SEC = 0.3;
/** Off the note this long on Ri or Ni (while singing) before the vowel tip appears. */
const STRUGGLE_TIP_AFTER_SEC = 4;
/** Quiet gap after the reference note, used to measure how loud our own sounds are in the mic. */
const LEAK_MEASURE_MS = 320;
/** The voice must be this many times louder than our own drone / sing-along leaking into the mic. */
const LEAK_GATE_FACTOR = 2.2;

/** The lesson to open on: the first one not yet complete. */
function initialLesson(): PracticeExercise {
  try {
    return nextUpLesson(computeLessonStatuses(loadLessonProgress(), loadProgressHistory())).lesson;
  } catch {
    return PRACTICE_EXERCISES[0];
  }
}

const INITIAL_TELEMETRY: DspTelemetry = {
  sampleRate: 44100,
  fftSize: 4096,
  rms: 0,
  clarity: 0,
  rawFrequency: null,
  smoothedFrequency: null,
  sourceMode: 'idle',
};

export default function App() {
  // Singleton audio engines
  const trackerRef = useRef<WebAudioPitchTracker | null>(null);
  const soundRef = useRef<SoundEngine | null>(null);
  if (!trackerRef.current) {
    trackerRef.current = new WebAudioPitchTracker();
  }
  if (!soundRef.current) {
    soundRef.current = new SoundEngine();
  }

  // Navigation & acoustic configuration
  const [activeView, setActiveView] = useState<AppView>('practice');
  // First-visit walkthrough. null = closed, otherwise the step to open on.
  const [welcomeStep, setWelcomeStep] = useState<number | null>(() => {
    try {
      // First visit: go straight to finding your Sa (the intro is one tap away).
      return localStorage.getItem('swaraline.welcomed') ? null : 1;
    } catch {
      return 0;
    }
  });
  const [autoStartLesson, setAutoStartLesson] = useState(false);
  // Restore the Sa from the last visit (defaults to D3, 146.8 Hz)
  const [shruti, setShruti] = useState<ShrutiOption>(loadSavedShruti);
  // The lesson to open on (computed once), so difficulty and sing-along can match it.
  const [startLesson] = useState<PracticeExercise>(initialLesson);
  // Just intonation by default: pure 3:2 Pa and 4:3 Ma blend with the tanpura.
  const [tuning, setTuning] = useState<TuningSystem>('just');
  const [toleranceId, setToleranceId] = useState<TolerancePresetId>(() =>
    presetForDifficulty(startLesson.difficulty)
  );
  const [holdDurationSec, setHoldDurationSec] = useState<number>(1.5);
  const [viewMode, setViewMode] = useState<'focused' | 'octave'>('focused');

  // Drone state. On by default at a gentle level; it starts sounding after the
  // first tap or key press (browsers block audio before that).
  const [droneActive, setDroneActive] = useState<boolean>(true);
  const [droneVolume, setDroneVolume] = useState<number>(0.14);
  const [audioUnlocked, setAudioUnlocked] = useState(false);
  // Free Sing keeps its own drone switch, off by default as before (lessons
  // measure the drone's loudness in the mic; free singing has no pause to do so).
  const [labDroneOn, setLabDroneOn] = useState(false);
  // Phones: the Lessons tab is a path; a lesson opens in a full-screen player.
  const isMobile = useMediaQuery(MOBILE_QUERY);
  const { theme, toggleTheme } = useTheme();
  const [playerOpen, setPlayerOpen] = useState(false);
  // "Find my Sa" in the settings sheet is listening for a hum: keep our own sounds quiet.
  const [humListening, setHumListening] = useState(false);
  // Sing-along (unison) tone: on for Easy lessons by default.
  const [singAlongEnabled, setSingAlongEnabled] = useState<boolean>(startLesson.singAlongDefault);
  const [struggling, setStruggling] = useState(false);
  const [lessonProgress, setLessonProgress] = useState(loadLessonProgress);
  const [graduationAttempt, setGraduationAttempt] =
    useState<GraduationSummary['lastAttempt']>(null);

  // Microphone & virtual voice state
  const [micActive, setMicActive] = useState<boolean>(false);
  const [micLoading, setMicLoading] = useState<boolean>(false);
  const [micError, setMicError] = useState<string | null>(null);
  const [virtualMode, setVirtualMode] = useState<boolean>(false);
  const [virtualFreq, setVirtualFreq] = useState<number>(DEFAULT_SHRUTI.frequency);
  const [virtualSinging, setVirtualSinging] = useState<boolean>(false);

  // Guided Practice state
  const [exercise, setExercise] = useState<PracticeExercise>(startLesson);
  const [stepIndex, setStepIndex] = useState<number>(0);
  const [phase, setPhase] = useState<PracticePhase>('idle');
  const [completedStats, setCompletedStats] = useState<CompletedNoteStat[]>([]);

  // Persisted score & progress history
  const [sessionHistory, setSessionHistory] = useState<PracticeSessionRecord[]>(() =>
    loadProgressHistory()
  );

  // Free Pitch Lab state
  const [labSwaraId, setLabSwaraId] = useState<SwaraId | 'auto'>('auto');

  // Throttled live UI state for text readouts
  const [liveReading, setLiveReading] = useState<PitchReading>(INITIAL_READING);
  const [liveAlignment, setLiveAlignment] = useState<PitchAlignment>('silent');
  const [targetCentsDiff, setTargetCentsDiff] = useState<number | null>(null);
  const [octaveHint, setOctaveHint] = useState<'octave_low' | 'octave_high' | null>(null);
  const [holdSecondsElapsed, setHoldSecondsElapsed] = useState<number>(0);
  const [telemetry, setTelemetry] = useState<DspTelemetry>(INITIAL_TELEMETRY);

  // High-frequency refs for 60fps PitchCanvas rendering & accurate note scoring
  const historyRef = useRef<PitchHistoryPoint[]>([]);
  const liveSemitoneRef = useRef<number | null>(null);
  const liveAlignmentRef = useRef<PitchAlignment>('silent');
  const holdProgressRef = useRef<number>(0);
  const holdElapsedRef = useRef<number>(0);
  const holdOutForRef = useRef<number>(0);
  // Sing-along tone and the loudness of our own sounds as heard by the mic
  const singAlongActiveRef = useRef(false);
  const inZoneStreakRef = useRef(0);
  const offNoteSecRef = useRef(0);
  const leakRmsRef = useRef(0);
  const leakSamplesRef = useRef<number[] | null>(null);
  // Every voiced frame of the current note (in tune or not), for scoring
  const noteFramesRef = useRef<NoteFrame[]>([]);
  const completedStatsRef = useRef<CompletedNoteStat[]>([]);
  const sessionTokenRef = useRef<number>(0);
  const advanceTimerRef = useRef<number | null>(null);

  completedStatsRef.current = completedStats;

  // Recording of the current lesson attempt ("take") for playback afterwards
  const takeRecorderRef = useRef<TakeRecorder | null>(null);
  const takeActiveRef = useRef(false);
  const takePausedRef = useRef(false);
  const takeElapsedMsRef = useRef(0);
  const takeTraceRef = useRef<TakeTracePoint[]>([]);
  const [lastTake, setLastTake] = useState<RecordedTake | null>(null);

  // Derived Sargam scale & active targets
  const scale = useMemo(() => buildSargamScale(shruti, tuning), [shruti, tuning]);
  const presetCents = useMemo(
    () => TOLERANCE_PRESETS.find((p) => p.id === toleranceId)?.cents ?? 25,
    [toleranceId]
  );
  const isGraduation = exercise.mode === 'graduation';
  // The graduation test has a fixed band; every other lesson follows the Difficulty setting.
  const toleranceCents =
    activeView === 'practice' && isGraduation ? exercise.toleranceCents : presetCents;
  const effectiveHoldSec = exercise.holdSeconds ?? holdDurationSec;
  const lessonStatuses = useMemo(
    () => computeLessonStatuses(lessonProgress, sessionHistory),
    [lessonProgress, sessionHistory]
  );
  const graduationSummary = useMemo<GraduationSummary>(
    () => ({
      daysPassed: lessonProgress.graduationDays.length,
      daysNeeded: GRADUATION_DAYS_NEEDED,
      passedToday: lessonProgress.graduationDays.includes(todayKey()),
      lastAttempt: graduationAttempt,
    }),
    [lessonProgress, graduationAttempt]
  );

  const practiceTargetSwara = useMemo(() => {
    const safeIdx = Math.min(stepIndex, exercise.steps.length - 1);
    return getSwaraById(scale, exercise.steps[safeIdx]);
  }, [scale, exercise, stepIndex]);

  const labTargetSwara = useMemo<SwaraNote | null>(() => {
    if (labSwaraId === 'auto') {
      return liveReading.nearestSwara;
    }
    return getSwaraById(scale, labSwaraId);
  }, [labSwaraId, liveReading.nearestSwara, scale]);

  // Keep latest values in a ref for the 60fps RAF pitch-sampling loop
  // Easy (±40¢ or wider) gets the forgiving hold; the graduation test never does.
  const forgivingHold = !isGraduation && toleranceCents >= 40;
  const loopSnapshot = {
    activeView,
    scale,
    shruti,
    practiceTargetSwara,
    labSwaraId,
    toleranceCents,
    holdDurationSec: effectiveHoldSec,
    forgivingHold,
    phase,
    exercise,
    stepIndex,
    singAlongEnabled,
  };
  const loopStateRef = useRef(loopSnapshot);
  loopStateRef.current = loopSnapshot;

  // Cleanup audio contexts on unmount
  useEffect(() => {
    const tracker = trackerRef.current;
    const sound = soundRef.current;
    return () => {
      if (advanceTimerRef.current !== null) {
        window.clearTimeout(advanceTimerRef.current);
      }
      tracker?.dispose();
      sound?.dispose();
    };
  }, []);

  // Start, pause, resume and finish the take along with the lesson.
  useEffect(() => {
    const running =
      activeView === 'practice' &&
      (phase === 'listening' || phase === 'singing' || phase === 'note_complete');

    if (running) {
      if (!takeActiveRef.current) {
        takeActiveRef.current = true;
        takePausedRef.current = false;
        takeTraceRef.current = [];
        takeElapsedMsRef.current = 0;
        const stream = trackerRef.current?.getRecordingStream() ?? null;
        if (stream && TakeRecorder.isSupported()) {
          takeRecorderRef.current ??= new TakeRecorder();
          takeRecorderRef.current.start(stream);
        }
      } else if (takePausedRef.current) {
        takePausedRef.current = false;
        takeRecorderRef.current?.resume();
      }
      return;
    }

    if (!takeActiveRef.current) return;

    if (phase === 'exercise_complete') {
      takeActiveRef.current = false;
      const trace = takeTraceRef.current;
      const durationMs = takeElapsedMsRef.current;
      const title = exercise.title;
      const tol = toleranceCents;
      takeTraceRef.current = [];
      const recorder = takeRecorderRef.current;
      void (recorder?.isActive ? recorder.stop() : Promise.resolve(null)).then((blob) => {
        setLastTake((prev) => {
          if (prev?.audioUrl) URL.revokeObjectURL(prev.audioUrl);
          return {
            audioUrl: blob ? URL.createObjectURL(blob) : null,
            durationMs,
            trace,
            toleranceCents: tol,
            exerciseTitle: title,
          };
        });
      });
    } else if (!takePausedRef.current) {
      takePausedRef.current = true;
      takeRecorderRef.current?.pause();
    }
  }, [phase, activeView, exercise.title, toleranceCents]);

  // Remember the chosen Sa for the next visit
  useEffect(() => {
    saveShruti(shruti);
  }, [shruti]);

  // Browsers only allow sound after the first tap or key press.
  useEffect(() => {
    if (audioUnlocked) return;
    const unlock = () => setAudioUnlocked(true);
    window.addEventListener('pointerdown', unlock, { once: true });
    window.addEventListener('keydown', unlock, { once: true });
    return () => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
    };
  }, [audioUnlocked]);

  // The tanpura plays during Lessons (on by default) and in Free Sing when switched
  // on there, and follows the chosen Sa. It stays quiet while the walkthrough is
  // open, so the hum detector hears only the learner.
  const droneShouldPlay =
    audioUnlocked &&
    welcomeStep === null &&
    !humListening &&
    ((activeView === 'practice' && droneActive) || (activeView === 'lab' && labDroneOn));
  useEffect(() => {
    if (droneShouldPlay) {
      soundRef.current?.startDrone(shruti.frequency, droneVolume);
    } else {
      soundRef.current?.stopDrone();
    }
    // Volume changes are applied directly by handleChangeDroneVolume.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shruti, droneShouldPlay]);

  const stopSingAlong = useCallback((fadeSec = 0.6) => {
    singAlongActiveRef.current = false;
    soundRef.current?.stopSingAlong(fadeSec);
  }, []);

  /** Plays the target softly while the learner searches for it (when switched on). */
  const startSingAlongFor = useCallback((frequency: number) => {
    inZoneStreakRef.current = 0;
    if (!loopStateRef.current.singAlongEnabled) return;
    soundRef.current?.startSingAlong(frequency);
    singAlongActiveRef.current = true;
  }, []);

  const clearPendingTransitions = useCallback(() => {
    sessionTokenRef.current += 1;
    if (advanceTimerRef.current !== null) {
      window.clearTimeout(advanceTimerRef.current);
      advanceTimerRef.current = null;
    }
    soundRef.current?.stopActiveReference();
    stopSingAlong(0.15);
    leakSamplesRef.current = null;
  }, [stopSingAlong]);

  const resetHoldTracker = useCallback(() => {
    holdElapsedRef.current = 0;
    holdOutForRef.current = 0;
    holdProgressRef.current = 0;
    offNoteSecRef.current = 0;
    noteFramesRef.current = [];
    setHoldSecondsElapsed(0);
    setStruggling(false);
  }, []);

  const discardTake = useCallback(() => {
    takeRecorderRef.current?.discard();
    takeActiveRef.current = false;
    takePausedRef.current = false;
    takeTraceRef.current = [];
    takeElapsedMsRef.current = 0;
  }, []);

  const enableMicrophone = useCallback(async (): Promise<boolean> => {
    setMicLoading(true);
    setMicError(null);
    try {
      await trackerRef.current!.startMicrophone();
      setMicActive(true);
      setVirtualMode(false);
      setVirtualSinging(false);
      return true;
    } catch (err) {
      const message =
        err instanceof Error && err.name === 'NotAllowedError'
          ? 'Microphone access was blocked. Allow microphone permission in your browser, or use the virtual pitch slider to test.'
          : 'Could not access a microphone on this device. You can still test the pitch tracker using the virtual pitch slider.';
      setMicError(message);
      setMicActive(false);
      return false;
    } finally {
      setMicLoading(false);
    }
  }, []);

  const handleToggleMic = useCallback(async () => {
    if (micActive) {
      trackerRef.current?.stopMicrophone();
      setMicActive(false);
      return;
    }
    await enableMicrophone();
  }, [micActive, enableMicrophone]);

  const handleToggleVirtualMode = useCallback(() => {
    if (virtualMode) {
      trackerRef.current?.stopVirtualSource();
      setVirtualMode(false);
      setVirtualSinging(false);
      return;
    }
    setMicActive(false);
    setMicError(null);
    const startFreq = practiceTargetSwara.frequency * 0.94;
    setVirtualFreq(startFreq);
    setVirtualSinging(false);
    trackerRef.current?.startVirtualVoice(startFreq, false);
    setVirtualMode(true);
  }, [virtualMode, practiceTargetSwara.frequency]);

  const handleChangeVirtualPitch = useCallback((freq: number, singing: boolean) => {
    setVirtualFreq(freq);
    setVirtualSinging(singing);
    trackerRef.current?.updateVirtualVoice(freq, singing);
  }, []);

  const handleMatchVoiceToSa = useCallback(() => {
    if (!liveReading.frequency) return;
    const matched = findClosestShrutiOption(liveReading.frequency);
    setShruti(matched);
    historyRef.current = [];
  }, [liveReading.frequency]);

  const playStepReferenceAndListen = useCallback(
    async (targetIdx: number, ex: PracticeExercise, currentScale: SwaraNote[]) => {
      clearPendingTransitions();
      const token = sessionTokenRef.current;
      resetHoldTracker();

      const swara = getSwaraById(currentScale, ex.steps[targetIdx]);
      setStepIndex(targetIdx);
      setPhase('listening');

      if (trackerRef.current?.getSourceMode() === 'virtual') {
        setVirtualSinging(false);
        trackerRef.current.updateVirtualVoice(swara.frequency * 0.96, false);
        setVirtualFreq(swara.frequency * 0.96);
      }

      // Connected pairs: hear both notes of the pair, then sing them in one breath.
      const pairPartner =
        ex.mode === 'connected_pairs' && targetIdx % 2 === 0 && targetIdx + 1 < ex.steps.length
          ? getSwaraById(currentScale, ex.steps[targetIdx + 1])
          : null;
      if (pairPartner) {
        await soundRef.current?.playReferenceTone(swara.frequency, 1.0);
        if (sessionTokenRef.current !== token) return;
        await soundRef.current?.playReferenceTone(pairPartner.frequency, 1.0);
      } else {
        await soundRef.current?.playReferenceTone(swara.frequency, 1.4);
      }

      if (sessionTokenRef.current !== token) return;

      // Start the sing-along, then listen briefly to how loud our own sounds
      // (drone + sing-along) are in the mic, before the learner's turn.
      startSingAlongFor(swara.frequency);
      leakSamplesRef.current = [];
      advanceTimerRef.current = window.setTimeout(() => {
        if (sessionTokenRef.current !== token) return;
        const samples = leakSamplesRef.current ?? [];
        leakSamplesRef.current = null;
        // The quietest moment is the best guess of "only our sounds, no voice".
        leakRmsRef.current = samples.length > 0 ? Math.min(...samples) : 0;
        setPhase('singing');
      }, LEAK_MEASURE_MS);
    },
    [clearPendingTransitions, resetHoldTracker, startSingAlongFor]
  );

  // Triggered inside RAF loop when user completes holding a Swara cleanly
  const completeCurrentNoteRef = useRef<() => void>(() => {});
  completeCurrentNoteRef.current = () => {
    const {
      exercise: curEx,
      stepIndex: curIdx,
      scale: curScale,
      shruti: curShruti,
      toleranceCents: curTolCents,
    } = loopStateRef.current;
    const swara = getSwaraById(curScale, curEx.steps[curIdx]);

    const analysis = analyzeNote(noteFramesRef.current, curTolCents);

    const newStat: CompletedNoteStat = {
      stepIndex: curIdx,
      swaraId: swara.id,
      swaraLabel: swara.label,
      avgAbsCents: analysis.avgAbsCents,
      accuracyScore: analysis.accuracyScore,
      stabilityScore: analysis.stabilityScore,
      overallScore: analysis.overallScore,
      meanSignedCents: analysis.meanSignedCents,
      timeInBandPct: analysis.timeInBandPct,
      settlingMs: analysis.settlingMs,
      driftCentsPerSec: analysis.driftCentsPerSec,
      completedAt: Date.now(),
    };

    const nextStats = [
      ...completedStatsRef.current.filter((item) => item.stepIndex !== curIdx),
      newStat,
    ].sort((a, b) => a.stepIndex - b.stepIndex);

    completedStatsRef.current = nextStats;
    setCompletedStats(nextStats);

    const nextIdx = curIdx + 1;

    // Connected pairs: after the first note of a pair, go straight on to the
    // second without a chime or a Listen pause, so it is sung in one breath.
    if (curEx.mode === 'connected_pairs' && curIdx % 2 === 0 && nextIdx < curEx.steps.length) {
      const partner = getSwaraById(curScale, curEx.steps[nextIdx]);
      holdElapsedRef.current = 0;
      holdOutForRef.current = 0;
      holdProgressRef.current = 0;
      offNoteSecRef.current = 0;
      noteFramesRef.current = [];
      // Point the loop at the new target now, before React re-renders.
      loopStateRef.current = {
        ...loopStateRef.current,
        stepIndex: nextIdx,
        practiceTargetSwara: partner,
      };
      setStepIndex(nextIdx);
      setHoldSecondsElapsed(0);
      if (loopStateRef.current.singAlongEnabled) startSingAlongFor(partner.frequency);
      return;
    }

    stopSingAlong(0.2);
    soundRef.current?.playSuccessChime(swara.frequency);
    setPhase('note_complete');

    const token = ++sessionTokenRef.current;

    if (nextIdx >= curEx.steps.length) {
      // Persist completed session score for improvement tracking
      const record = buildSessionRecord(
        curEx,
        curShruti.label,
        curTolCents,
        nextStats
      );
      const updatedHistory = saveSessionRecord(record);
      setSessionHistory(updatedHistory);

      if (curEx.mode === 'graduation') {
        // Pass = every note held, each inside the band at least 80% of the time.
        const allSung = nextStats.length === curEx.steps.length;
        const weakest = nextStats.reduce<CompletedNoteStat | null>(
          (w, st) => (w === null || st.timeInBandPct < w.timeInBandPct ? st : w),
          null
        );
        const passed =
          allSung && weakest !== null && weakest.timeInBandPct >= GRADUATION_MIN_TIME_IN_BAND;
        setGraduationAttempt({
          passed,
          weakest: weakest ? { label: weakest.swaraLabel, pct: weakest.timeInBandPct } : null,
        });
        const afterScore = recordLessonScore(curEx.id, record.overallScore);
        setLessonProgress(passed ? recordGraduationPass() : afterScore);
      } else {
        setLessonProgress(recordLessonScore(curEx.id, record.overallScore));
      }

      advanceTimerRef.current = window.setTimeout(() => {
        if (sessionTokenRef.current !== token) return;
        setPhase('exercise_complete');
      }, 850);
    } else {
      advanceTimerRef.current = window.setTimeout(() => {
        if (sessionTokenRef.current !== token) return;
        void playStepReferenceAndListen(nextIdx, curEx, curScale);
      }, 900);
    }
  };

  // Core 60fps real-time Web Audio API pitch sampling loop
  useEffect(() => {
    let rafId = 0;
    let lastFrameTime = performance.now();
    let lastUiUpdate = 0;
    // Whether the last React update was "voiced", so silence re-renders only once.
    let lastUiVoiced = false;

    const tick = (now: number) => {
      const dtSec = Math.min(0.1, Math.max(0.001, (now - lastFrameTime) / 1000));
      lastFrameTime = now;

      const tracker = trackerRef.current!;
      const sample = { ...tracker.samplePitch() };
      const fromMic = tracker.getSourceMode() === 'microphone';
      // While measuring, collect how loud our own drone / sing-along is in the mic.
      if (leakSamplesRef.current && fromMic) leakSamplesRef.current.push(sample.rms);
      // Ignore sound that is no louder than our own drone or sing-along leaking
      // into the mic, so the app can't hear itself and count it as singing.
      const ourSoundPlaying =
        fromMic && (singAlongActiveRef.current || soundRef.current?.isDroneActive());
      if (
        ourSoundPlaying &&
        sample.frequency !== null &&
        sample.rms < Math.min(0.035, leakRmsRef.current * LEAK_GATE_FACTOR)
      ) {
        sample.frequency = null;
      }
      const {
        activeView: curView,
        scale: curScale,
        shruti: curShruti,
        practiceTargetSwara: curPracticeTarget,
        labSwaraId: curLabId,
        toleranceCents: curTolCents,
        holdDurationSec: curHoldDur,
        phase: curPhase,
      } = loopStateRef.current;

      let semitonesFromSa: number | null = null;
      let nearestSwara: SwaraNote | null = null;
      let centsFromNearest: number | null = null;
      let westernNoteName: string | null = null;
      let alignment: PitchAlignment = 'silent';
      let centsDiff: number | null = null;
      let octHint: 'octave_low' | 'octave_high' | null = null;
      let isInTune = false;

      if (sample.frequency !== null) {
        semitonesFromSa = frequencyToSemitonesFromBase(
          sample.frequency,
          curShruti.frequency
        );
        const nearest = findNearestSwara(sample.frequency, curScale);
        nearestSwara = nearest.swara;
        centsFromNearest = nearest.cents;
        westernNoteName = frequencyToWesternName(sample.frequency);

        const activeTarget =
          curView === 'practice'
            ? curPracticeTarget
            : curLabId === 'auto'
              ? nearestSwara
              : getSwaraById(curScale, curLabId);

        if (activeTarget) {
          centsDiff = centsDifference(sample.frequency, activeTarget.frequency);
          if (Math.abs(centsDiff) <= curTolCents) {
            alignment = 'in_tune';
            isInTune = true;
          } else if (centsDiff > curTolCents) {
            alignment = 'sharp';
          } else {
            alignment = 'flat';
          }

          if (!isInTune && curView === 'practice') {
            octHint = detectOctaveMismatch(sample.frequency, activeTarget.frequency);
          }
        }
      }

      const suppressForReference =
        curView === 'practice' && curPhase === 'listening';

      if (suppressForReference) {
        liveSemitoneRef.current = null;
        liveAlignmentRef.current = 'silent';
      } else {
        liveSemitoneRef.current = semitonesFromSa;
        liveAlignmentRef.current = alignment;

        historyRef.current.push({
          timestamp: now,
          semitonesFromSa,
          inTune: isInTune,
          frequency: sample.frequency,
          rms: sample.rms,
        });

        const cutoff = now - 6000;
        while (
          historyRef.current.length > 0 &&
          historyRef.current[0].timestamp < cutoff
        ) {
          historyRef.current.shift();
        }
      }

      if (curView === 'practice' && takeActiveRef.current && !takePausedRef.current) {
        takeElapsedMsRef.current += dtSec * 1000;
        if (takeTraceRef.current.length < 30000) {
          takeTraceRef.current.push({
            t: takeElapsedMsRef.current,
            voice: suppressForReference ? null : semitonesFromSa,
            target: curPracticeTarget.semitonesFromSa,
            inTune: !suppressForReference && isInTune,
          });
        }
      }

      if (curView === 'practice' && curPhase === 'singing') {
        if (centsDiff !== null) {
          noteFramesRef.current.push({ t: now, cents: centsDiff });
        }
        const inTuneNow = isInTune && centsDiff !== null;
        const hold: HoldState = advanceHold(
          { elapsed: holdElapsedRef.current, outFor: holdOutForRef.current },
          inTuneNow,
          dtSec,
          loopStateRef.current.forgivingHold
        );
        holdElapsedRef.current = hold.elapsed;
        holdOutForRef.current = hold.outFor;

        // Sing-along fades once the learner has found the note for a moment.
        inZoneStreakRef.current = inTuneNow ? inZoneStreakRef.current + dtSec : 0;
        if (singAlongActiveRef.current && inZoneStreakRef.current >= SING_ALONG_FADE_AFTER_SEC) {
          singAlongActiveRef.current = false;
          soundRef.current?.stopSingAlong(0.6);
        }

        // Voiced but off the note: count towards the vowel tip on Ri and Ni.
        if (!inTuneNow && centsDiff !== null) offNoteSecRef.current += dtSec;

        const progress = Math.min(1, holdElapsedRef.current / curHoldDur);
        holdProgressRef.current = progress;

        if (holdElapsedRef.current >= curHoldDur) {
          holdProgressRef.current = 1;
          completeCurrentNoteRef.current();
        }
      } else if (curView !== 'practice') {
        holdProgressRef.current = 0;
      }

      // Text readouts only need ~10 updates a second. The graphs read refs
      // directly, so React re-renders stay out of the per-frame audio loop.
      if (now - lastUiUpdate >= 100) {
        lastUiUpdate = now;
        const voiced = !suppressForReference && sample.frequency !== null;
        // While silent, push one "silent" reading and then stop re-rendering.
        if (voiced || lastUiVoiced) {
          setLiveReading({
            frequency: voiced ? sample.frequency : null,
            clarity: sample.clarity,
            rms: sample.rms,
            timestamp: now,
            semitonesFromSa: voiced ? semitonesFromSa : null,
            nearestSwara: voiced ? nearestSwara : null,
            centsFromNearest: voiced ? centsFromNearest : null,
            westernNoteName: voiced ? westernNoteName : null,
          });
        }
        lastUiVoiced = voiced;
        // Primitive values: React skips the render when they are unchanged.
        setLiveAlignment(suppressForReference ? 'silent' : alignment);
        setTargetCentsDiff(
          suppressForReference || centsDiff === null ? null : Math.round(centsDiff)
        );
        setOctaveHint(suppressForReference ? null : octHint);
        setHoldSecondsElapsed(Math.round(holdElapsedRef.current * 10) / 10);
        setStruggling(
          curView === 'practice' &&
            curPhase === 'singing' &&
            (curPracticeTarget.id === 'Ri' || curPracticeTarget.id === 'Ni') &&
            offNoteSecRef.current >= STRUGGLE_TIP_AFTER_SEC
        );
        // Engine stats are only displayed on the Engine tab.
        if (curView === 'engine') {
          setTelemetry(tracker.getTelemetry());
        }
      }

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, []);

  // Session handlers
  const handleStartOrPause = useCallback(async () => {
    const isRunning =
      phase === 'listening' || phase === 'singing' || phase === 'note_complete';

    if (isRunning) {
      clearPendingTransitions();
      setPhase('idle');
      return;
    }

    if (!micActive && !virtualMode) {
      await enableMicrophone();
    }

    if (phase === 'exercise_complete') {
      setCompletedStats([]);
      void playStepReferenceAndListen(0, exercise, scale);
    } else {
      void playStepReferenceAndListen(stepIndex, exercise, scale);
    }
  }, [
    phase,
    clearPendingTransitions,
    micActive,
    virtualMode,
    enableMicrophone,
    playStepReferenceAndListen,
    exercise,
    scale,
    stepIndex,
  ]);

  const handleReplayReference = useCallback(() => {
    void playStepReferenceAndListen(stepIndex, exercise, scale);
  }, [playStepReferenceAndListen, stepIndex, exercise, scale]);

  const handleSkipStep = useCallback(() => {
    const nextIdx = (stepIndex + 1) % exercise.steps.length;
    void playStepReferenceAndListen(nextIdx, exercise, scale);
  }, [stepIndex, exercise, scale, playStepReferenceAndListen]);

  const handleResetExercise = useCallback(() => {
    discardTake();
    clearPendingTransitions();
    resetHoldTracker();
    historyRef.current = [];
    setCompletedStats([]);
    setStepIndex(0);
    setPhase('idle');
  }, [clearPendingTransitions, resetHoldTracker, discardTake]);

  const handleSelectExercise = useCallback(
    (nextEx: PracticeExercise) => {
      discardTake();
      clearPendingTransitions();
      resetHoldTracker();
      historyRef.current = [];
      setExercise(nextEx);
      setStepIndex(0);
      setCompletedStats([]);
      setGraduationAttempt(null);
      setPhase('idle');
      // Each lesson opens at its own difficulty, with sing-along on for Easy ones.
      setToleranceId(presetForDifficulty(nextEx.difficulty));
      setSingAlongEnabled(nextEx.singAlongDefault);
      loopStateRef.current = { ...loopStateRef.current, singAlongEnabled: nextEx.singAlongDefault };
    },
    [clearPendingTransitions, resetHoldTracker, discardTake]
  );

  /** Changing difficulty also resets sing-along to its default for that level. */
  const handleChangeTolerance = useCallback((id: TolerancePresetId) => {
    setToleranceId(id);
    setSingAlongEnabled(id === 'relaxed');
  }, []);

  const handleToggleSingAlong = useCallback(() => {
    setSingAlongEnabled((on) => {
      if (on) {
        singAlongActiveRef.current = false;
        soundRef.current?.stopSingAlong(0.3);
      }
      return !on;
    });
  }, []);

  const handleNextExercise = useCallback(() => {
    const currentIdx = PRACTICE_EXERCISES.findIndex((e) => e.id === exercise.id);
    const nextEx =
      PRACTICE_EXERCISES[Math.min(currentIdx + 1, PRACTICE_EXERCISES.length - 1)];
    handleSelectExercise(nextEx);
    void playStepReferenceAndListen(0, nextEx, scale);
  }, [exercise.id, handleSelectExercise, playStepReferenceAndListen, scale]);

  const handleSelectStep = useCallback(
    (idx: number) => {
      void playStepReferenceAndListen(idx, exercise, scale);
    },
    [playStepReferenceAndListen, exercise, scale]
  );

  // The drone effect above starts and stops the sound.
  const handleToggleDrone = useCallback(() => {
    setAudioUnlocked(true);
    setDroneActive((on) => !on);
  }, []);

  const handleToggleLabDrone = useCallback(() => {
    setAudioUnlocked(true);
    setLabDroneOn((on) => !on);
  }, []);

  const handleChangeDroneVolume = useCallback((vol: number) => {
    setDroneVolume(vol);
    soundRef.current?.setDroneVolume(vol);
  }, []);

  const handlePlaySwaraTone = useCallback((swara: SwaraNote) => {
    void soundRef.current?.playReferenceTone(swara.frequency, 1.35);
  }, []);

  const handleSelectView = useCallback(
    (view: AppView) => {
      if (
        view !== 'practice' &&
        (phase === 'listening' || phase === 'note_complete')
      ) {
        clearPendingTransitions();
        setPhase('idle');
      }
      setActiveView(view);
    },
    [phase, clearPendingTransitions]
  );

  const handleExportBackup = useCallback(() => {
    downloadProgressBackup(sessionHistory, shruti.id);
  }, [sessionHistory, shruti.id]);

  const handleImportBackup = useCallback(async (fileText: string) => {
    try {
      const result = importProgressBackup(fileText);
      setSessionHistory(result.sessions);
      setLessonProgress(loadLessonProgress());
      const savedSa = SHRUTI_OPTIONS.find((o) => o.id === result.shrutiId);
      if (savedSa) setShruti(savedSa);
      const lessons = result.added === 1 ? '1 lesson' : `${result.added} lessons`;
      const saNote = savedSa ? ` Your Sa is set to ${savedSa.label}.` : '';
      return {
        ok: true,
        message:
          result.added > 0
            ? `Loaded ${lessons} from the backup.${saNote}`
            : `Everything in that backup was already here.${saNote}`,
      };
    } catch (err) {
      return { ok: false, message: err instanceof Error ? err.message : "That file couldn't be loaded." };
    }
  }, []);

  const handleClearHistory = useCallback(() => {
    setSessionHistory(clearProgressHistory());
    setLessonProgress(clearLessonProgress());
  }, []);

  const handlePracticeSwaraInLab = useCallback(
    (swaraId: SwaraId) => {
      setLabSwaraId(swaraId);
      setActiveView('lab');
      const swara = getSwaraById(scale, swaraId);
      void soundRef.current?.playReferenceTone(swara.frequency, 1.25);
    },
    [scale]
  );

  const handleQuickSetLowShruti = useCallback(() => {
    const c3 = SHRUTI_OPTIONS.find((s) => s.id === 'C3') ?? SHRUTI_OPTIONS[1];
    setShruti(c3);
    historyRef.current = [];
    setActiveView('practice');
  }, []);

  const handleStartWarmupFromGuide = useCallback(() => {
    handleSelectExercise(PRACTICE_EXERCISES[0]);
    setActiveView('practice');
    setPlayerOpen(true);
  }, [handleSelectExercise]);

  /** From the lesson path (phones): open the lesson in the full-screen player. */
  const handleOpenLessonInPlayer = useCallback(
    (lesson: PracticeExercise) => {
      // Re-opening the current lesson keeps its place (e.g. paused on note 3).
      if (lesson.id !== exercise.id) handleSelectExercise(lesson);
      setPlayerOpen(true);
      window.scrollTo({ top: 0 });
    },
    [exercise.id, handleSelectExercise]
  );

  /** "Start" on a lesson: open it (the player on phones) and begin singing. */
  const handleStartLesson = useCallback(
    (lesson: PracticeExercise) => {
      if (isMobile) {
        handleOpenLessonInPlayer(lesson);
      } else {
        if (lesson.id !== exercise.id) handleSelectExercise(lesson);
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
      setActiveView('practice');
      setAutoStartLesson(true);
    },
    [isMobile, exercise.id, handleOpenLessonInPlayer, handleSelectExercise]
  );

  const handleExitPlayer = useCallback(() => {
    if (phase === 'listening' || phase === 'singing' || phase === 'note_complete') {
      clearPendingTransitions();
      setPhase('idle');
    }
    setPlayerOpen(false);
    window.scrollTo({ top: 0 });
  }, [phase, clearPendingTransitions]);

  const handleHumListeningChange = useCallback((listening: boolean) => {
    setHumListening(listening);
    if (listening) stopSingAlong(0.2);
  }, [stopSingAlong]);

  const markWelcomed = useCallback(() => {
    try {
      localStorage.setItem('swaraline.welcomed', '1');
    } catch {
      // Storage can be unavailable (private mode); the walkthrough will just show again.
    }
  }, []);

  const handleCloseWelcome = useCallback(() => {
    markWelcomed();
    setWelcomeStep(null);
  }, [markWelcomed]);

  const handleStartFirstLesson = useCallback(() => {
    markWelcomed();
    setWelcomeStep(null);
    handleSelectExercise(PRACTICE_EXERCISES[0]);
    setActiveView('practice');
    setPlayerOpen(true);
    setAutoStartLesson(true);
  }, [markWelcomed, handleSelectExercise]);

  // Start lesson 1 once the walkthrough has closed and state has settled.
  useEffect(() => {
    if (!autoStartLesson || activeView !== 'practice' || phase !== 'idle') return;
    setAutoStartLesson(false);
    void handleStartOrPause();
  }, [autoStartLesson, activeView, phase, handleStartOrPause]);

  const handlePlayFrequency = useCallback((frequency: number) => {
    void soundRef.current?.playReferenceTone(frequency, 1.4);
  }, []);

  // One settings panel, shared by Lessons and Free Sing.
  const baseQuickSettings = {
    shruti,
    onChangeShruti: setShruti,
    onPreviewSa: handlePlayFrequency,
    micActive,
    onEnableMic: enableMicrophone,
    liveFrequency: liveReading.frequency,
    liveTimestamp: liveReading.timestamp,
    onHumListeningChange: handleHumListeningChange,
    toleranceId,
    tuning,
    onChangeTuning: setTuning,
  };
  const lessonQuickSettings: QuickSettingsProps = {
    ...baseQuickSettings,
    onChangeTolerance: handleChangeTolerance,
    difficultyLockedNote: isGraduation
      ? `The graduation test always uses ±${exercise.toleranceCents} cents and a ${effectiveHoldSec}-second hold.`
      : null,
    droneActive,
    onToggleDrone: handleToggleDrone,
    droneVolume,
    onChangeDroneVolume: handleChangeDroneVolume,
    singAlong: { enabled: singAlongEnabled, onToggle: handleToggleSingAlong },
    hold: {
      seconds: effectiveHoldSec,
      onChange: setHoldDurationSec,
      lockedNote: exercise.holdSeconds
        ? `This lesson uses a ${exercise.holdSeconds}-second hold.`
        : null,
    },
  };
  const freeSingQuickSettings: QuickSettingsProps = {
    ...baseQuickSettings,
    onChangeTolerance: setToleranceId,
    droneActive: labDroneOn,
    onToggleDrone: handleToggleLabDrone,
    droneVolume,
    onChangeDroneVolume: handleChangeDroneVolume,
  };

  const welcome =
    welcomeStep !== null ? (
      <WelcomeFlow
        initialStep={welcomeStep}
        micActive={micActive}
        micLoading={micLoading}
        micError={micError}
        onEnableMic={enableMicrophone}
        liveFrequency={liveReading.frequency}
        liveTimestamp={liveReading.timestamp}
        currentShruti={shruti}
        onSetShruti={setShruti}
        onPlayTone={handlePlayFrequency}
        onClose={handleCloseWelcome}
        onStartFirstLesson={handleStartFirstLesson}
      />
    ) : null;

  const practiceView = (layout: 'desktop' | 'player') => (
    <GuidedPracticeView
      layout={layout}
      onExitPlayer={handleExitPlayer}
      quickSettings={lessonQuickSettings}
      scale={scale}
      shruti={shruti}
      lastTake={lastTake}
      onMatchVoiceToSa={handleMatchVoiceToSa}
      exercise={exercise}
      onSelectExercise={handleSelectExercise}
      onStartLesson={handleStartLesson}
      stepIndex={stepIndex}
      onSelectStep={handleSelectStep}
      phase={phase}
      targetSwara={practiceTargetSwara}
      toleranceId={toleranceId}
      toleranceCents={toleranceCents}
      holdDurationSec={effectiveHoldSec}
      viewMode={viewMode}
      onChangeViewMode={setViewMode}
      droneActive={droneActive}
      micActive={micActive}
      micError={micError}
      virtualMode={virtualMode}
      virtualFreq={virtualFreq}
      virtualSinging={virtualSinging}
      onToggleVirtualMode={handleToggleVirtualMode}
      onChangeVirtualPitch={handleChangeVirtualPitch}
      onStartOrPause={handleStartOrPause}
      onReplayReference={handleReplayReference}
      onSkipStep={handleSkipStep}
      onResetExercise={handleResetExercise}
      onNextExercise={handleNextExercise}
      onOpenProgress={() => {
        setPlayerOpen(false);
        handleSelectView('progress');
      }}
      onOpenGuide={() => {
        setPlayerOpen(false);
        handleSelectView('guide');
      }}
      liveReading={liveReading}
      liveAlignment={liveAlignment}
      targetCentsDiff={targetCentsDiff}
      octaveHint={octaveHint}
      holdSecondsElapsed={holdSecondsElapsed}
      completedStats={completedStats}
      historyRef={historyRef}
      liveSemitoneRef={liveSemitoneRef}
      liveAlignmentRef={liveAlignmentRef}
      holdProgressRef={holdProgressRef}
      lessonStatuses={lessonStatuses}
      struggling={struggling}
      graduation={graduationSummary}
    />
  );

  // Phones: a full-screen Practice Player with no tab bars, so a tap can't leave mid-note.
  if (isMobile && activeView === 'practice' && playerOpen) {
    return (
      <div className="text-slate-900">
        {practiceView('player')}
        {welcome}
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col text-slate-900 pb-[calc(5.5rem+env(safe-area-inset-bottom))] md:pb-0">
      <TopBar
        activeView={activeView}
        onSelectView={handleSelectView}
        micActive={micActive}
        onToggleMic={handleToggleMic}
        micLoading={micLoading}
        onOpenHelp={() => setWelcomeStep(0)}
        theme={theme}
        onToggleTheme={toggleTheme}
      />

      {welcome}

      <main className="flex-1 w-full max-w-[1360px] mx-auto px-4 sm:px-6 py-6">
        {activeView === 'practice' &&
          (isMobile ? (
            <div className="space-y-4">
              <h1 className="sr-only">Lessons</h1>
              <LessonList
                lessonStatuses={lessonStatuses}
                currentLessonId={null}
                graduation={graduationSummary}
                onStartLesson={handleStartLesson}
                hero
              />
            </div>
          ) : (
            practiceView('desktop')
          ))}

        {activeView === 'lab' && (
          <FreePitchLabView
            scale={scale}
            shruti={shruti}
            onChangeShruti={setShruti}
            onMatchVoiceToSa={handleMatchVoiceToSa}
            tuning={tuning}
            onChangeTuning={setTuning}
            selectedSwaraId={labSwaraId}
            onSelectSwaraId={setLabSwaraId}
            activeTargetSwara={labTargetSwara}
            toleranceId={toleranceId}
            toleranceCents={toleranceCents}
            onChangeTolerance={setToleranceId}
            droneActive={labDroneOn}
            onToggleDrone={handleToggleLabDrone}
            onPlaySwaraTone={handlePlaySwaraTone}
            liveReading={liveReading}
            liveAlignment={liveAlignment}
            historyRef={historyRef}
            liveSemitoneRef={liveSemitoneRef}
            liveAlignmentRef={liveAlignmentRef}
            holdProgressRef={holdProgressRef}
            quickSettings={freeSingQuickSettings}
            compact={isMobile}
          />
        )}

        {activeView === 'progress' && (
          <ProgressView
            sessions={sessionHistory}
            onClearHistory={handleClearHistory}
            onExportBackup={handleExportBackup}
            onImportBackup={handleImportBackup}
            onStartPractice={() => handleSelectView('practice')}
            onPracticeSwaraInLab={handlePracticeSwaraInLab}
            compact={isMobile}
            lessonsDone={lessonStatuses.filter((s) => s.complete).length}
            lessonsTotal={lessonStatuses.length}
          />
        )}

        {activeView === 'guide' && (
          <VocalGuideView
            currentShruti={shruti}
            onQuickSetLowShruti={handleQuickSetLowShruti}
            onStartWarmup={handleStartWarmupFromGuide}
            scale={scale}
            onPlaySwaraTone={handlePlaySwaraTone}
            onOpenWalkthrough={() => setWelcomeStep(0)}
            onOpenFindSa={() => setWelcomeStep(1)}
            onChangeShruti={setShruti}
            tuning={tuning}
            onChangeTuning={setTuning}
            liveReading={liveReading}
          />
        )}

        {activeView === 'engine' && (
          <AudioEngineView
            tracker={trackerRef.current!}
            telemetry={telemetry}
            micActive={micActive}
            onToggleMic={handleToggleMic}
          />
        )}
      </main>

      <footer className="border-t border-slate-200/70 mt-6">
        <div className="max-w-[1360px] mx-auto px-4 sm:px-6 py-5 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500">
          <span>
            <span className="font-display font-semibold text-slate-700">SwaraLine.</span> Sing, see
            and learn your swaras.
          </span>
          <span className="flex items-center gap-4">
            <button type="button" onClick={() => setWelcomeStep(0)} className="hover:text-slate-900 hover:underline">
              How it works
            </button>
            <button
              type="button"
              onClick={() => handleSelectView('engine')}
              className="hover:text-slate-900 hover:underline"
            >
              How the pitch tracking works
            </button>
          </span>
        </div>
      </footer>

      <BottomTabBar activeView={activeView} onSelectView={handleSelectView} />
    </div>
  );
}
