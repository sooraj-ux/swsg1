import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { DspTelemetry, WebAudioPitchTracker } from './audio/pitchDetector';
import { SoundEngine } from './audio/soundEngine';
import { TakeRecorder } from './audio/takeRecorder';
import { AudioEngineView } from './components/AudioEngineView';
import { FreePitchLabView } from './components/FreePitchLabView';
import { GuidedPracticeView } from './components/GuidedPracticeView';
import { ProgressView } from './components/ProgressView';
import { TopBar } from './components/TopBar';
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
import { NoteFrame, analyzeNote } from './utils/noteScoring';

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
      return localStorage.getItem('swaraline.welcomed') ? null : 0;
    } catch {
      return 0;
    }
  });
  const [autoStartLesson, setAutoStartLesson] = useState(false);
  // Restore the Sa from the last visit (defaults to D3, 146.8 Hz)
  const [shruti, setShruti] = useState<ShrutiOption>(loadSavedShruti);
  const [tuning, setTuning] = useState<TuningSystem>('equal');
  const [toleranceId, setToleranceId] = useState<TolerancePresetId>('standard');
  const [holdDurationSec, setHoldDurationSec] = useState<number>(1.5);
  const [viewMode, setViewMode] = useState<'focused' | 'octave'>('focused');

  // Drone state
  const [droneActive, setDroneActive] = useState<boolean>(false);
  const [droneVolume, setDroneVolume] = useState<number>(0.22);

  // Microphone & virtual voice state
  const [micActive, setMicActive] = useState<boolean>(false);
  const [micLoading, setMicLoading] = useState<boolean>(false);
  const [micError, setMicError] = useState<string | null>(null);
  const [virtualMode, setVirtualMode] = useState<boolean>(false);
  const [virtualFreq, setVirtualFreq] = useState<number>(DEFAULT_SHRUTI.frequency);
  const [virtualSinging, setVirtualSinging] = useState<boolean>(false);

  // Guided Practice state
  const [exercise, setExercise] = useState<PracticeExercise>(PRACTICE_EXERCISES[0]);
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
  const toleranceCents = useMemo(
    () => TOLERANCE_PRESETS.find((p) => p.id === toleranceId)?.cents ?? 25,
    [toleranceId]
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
  const loopStateRef = useRef({
    activeView,
    scale,
    shruti,
    practiceTargetSwara,
    labSwaraId,
    toleranceCents,
    holdDurationSec,
    phase,
    exercise,
    stepIndex,
  });
  loopStateRef.current = {
    activeView,
    scale,
    shruti,
    practiceTargetSwara,
    labSwaraId,
    toleranceCents,
    holdDurationSec,
    phase,
    exercise,
    stepIndex,
  };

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

  // Keep Tanpura drone in sync with Shruti changes
  useEffect(() => {
    if (droneActive) {
      soundRef.current?.startDrone(shruti.frequency, droneVolume);
    }
  }, [shruti, droneActive, droneVolume]);

  const clearPendingTransitions = useCallback(() => {
    sessionTokenRef.current += 1;
    if (advanceTimerRef.current !== null) {
      window.clearTimeout(advanceTimerRef.current);
      advanceTimerRef.current = null;
    }
    soundRef.current?.stopActiveReference();
  }, []);

  const resetHoldTracker = useCallback(() => {
    holdElapsedRef.current = 0;
    holdProgressRef.current = 0;
    noteFramesRef.current = [];
    setHoldSecondsElapsed(0);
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

      await soundRef.current?.playReferenceTone(swara.frequency, 1.4);

      if (sessionTokenRef.current !== token) return;

      advanceTimerRef.current = window.setTimeout(() => {
        if (sessionTokenRef.current !== token) return;
        setPhase('singing');
      }, 180);
    },
    [clearPendingTransitions, resetHoldTracker]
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

    soundRef.current?.playSuccessChime(swara.frequency);
    setPhase('note_complete');

    const token = ++sessionTokenRef.current;
    const nextIdx = curIdx + 1;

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
      const sample = tracker.samplePitch();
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
        if (isInTune && centsDiff !== null) {
          holdElapsedRef.current += dtSec;
        } else {
          holdElapsedRef.current = Math.max(
            0,
            holdElapsedRef.current - dtSec * 0.45
          );
        }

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
      setPhase('idle');
    },
    [clearPendingTransitions, resetHoldTracker, discardTake]
  );

  const handleNextExercise = useCallback(() => {
    const currentIdx = PRACTICE_EXERCISES.findIndex((e) => e.id === exercise.id);
    const nextEx =
      PRACTICE_EXERCISES[(currentIdx + 1) % PRACTICE_EXERCISES.length];
    handleSelectExercise(nextEx);
    void playStepReferenceAndListen(0, nextEx, scale);
  }, [exercise.id, handleSelectExercise, playStepReferenceAndListen, scale]);

  const handleSelectStep = useCallback(
    (idx: number) => {
      void playStepReferenceAndListen(idx, exercise, scale);
    },
    [playStepReferenceAndListen, exercise, scale]
  );

  const handleToggleDrone = useCallback(() => {
    if (droneActive) {
      soundRef.current?.stopDrone();
      setDroneActive(false);
    } else {
      soundRef.current?.startDrone(shruti.frequency, droneVolume);
      setDroneActive(true);
    }
  }, [droneActive, shruti.frequency, droneVolume]);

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
  }, [handleSelectExercise]);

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

  return (
    <div className="min-h-screen flex flex-col text-slate-900">
      <TopBar
        activeView={activeView}
        onSelectView={handleSelectView}
        micActive={micActive}
        onToggleMic={handleToggleMic}
        micLoading={micLoading}
        onOpenHelp={() => setWelcomeStep(0)}
      />

      {welcomeStep !== null && (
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
      )}

      <main className="flex-1 w-full max-w-[1360px] mx-auto px-4 sm:px-6 py-6">
        {activeView === 'practice' && (
          <GuidedPracticeView
            scale={scale}
            shruti={shruti}
            onChangeShruti={setShruti}
            onPreviewSa={handlePlayFrequency}
            lastTake={lastTake}
            onMatchVoiceToSa={handleMatchVoiceToSa}
            tuning={tuning}
            onChangeTuning={setTuning}
            exercise={exercise}
            onSelectExercise={handleSelectExercise}
            stepIndex={stepIndex}
            onSelectStep={handleSelectStep}
            phase={phase}
            targetSwara={practiceTargetSwara}
            toleranceId={toleranceId}
            toleranceCents={toleranceCents}
            onChangeTolerance={setToleranceId}
            holdDurationSec={holdDurationSec}
            onChangeHoldDuration={setHoldDurationSec}
            viewMode={viewMode}
            onChangeViewMode={setViewMode}
            droneActive={droneActive}
            onToggleDrone={handleToggleDrone}
            droneVolume={droneVolume}
            onChangeDroneVolume={handleChangeDroneVolume}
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
            onOpenProgress={() => handleSelectView('progress')}
            onOpenGuide={() => handleSelectView('guide')}
            onOpenFindSa={() => setWelcomeStep(1)}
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
          />
        )}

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
            droneActive={droneActive}
            onToggleDrone={handleToggleDrone}
            onPlaySwaraTone={handlePlaySwaraTone}
            liveReading={liveReading}
            liveAlignment={liveAlignment}
            historyRef={historyRef}
            liveSemitoneRef={liveSemitoneRef}
            liveAlignmentRef={liveAlignmentRef}
            holdProgressRef={holdProgressRef}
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
            <span className="font-display font-semibold text-slate-700">SwaraLine</span> · sing,
            see, and learn your swaras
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
              For the curious: audio engine
            </button>
          </span>
        </div>
      </footer>
    </div>
  );
}
