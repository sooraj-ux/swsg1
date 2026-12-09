export type SwaraId = 'Sa' | 'Ri' | 'Ga' | 'Ma' | 'Pa' | 'Da' | 'Ni' | 'SaHigh';

export interface SwaraDefinition {
  id: SwaraId;
  label: string;
  /** Carnatic swarasthana symbol, e.g. R₁, G₃. */
  swarasthana: string;
  fullName: string;
  semitonesFromSa: number;
  justRatio: number;
  ratioLabel: string;
  westernInterval: string;
}

export interface SwaraNote {
  id: SwaraId;
  label: string;
  /** Carnatic swarasthana symbol, e.g. R₁, G₃. */
  swarasthana: string;
  fullName: string;
  semitonesFromSa: number;
  frequency: number;
  westernName: string;
  ratioLabel: string;
  westernInterval: string;
}

export interface ShrutiOption {
  id: string;
  label: string;
  westernNote: string;
  frequency: number;
  midiNote: number;
  vocalRangeHint: string;
}

export type TuningSystem = 'equal' | 'just';

/** Difficulty badge shown on a lesson. Matches the Easy / Medium / Hard setting. */
export type LessonDifficulty = 'easy' | 'medium' | 'hard';

/**
 * How a lesson runs.
 * - standard: hear each note, then sing it back.
 * - connected_pairs: hear two notes, then sing both in one breath (no pause between).
 * - graduation: a check-in test with fixed band and hold; passing is tracked by day.
 */
export type LessonMode = 'standard' | 'connected_pairs' | 'graduation';

export interface PracticeExercise {
  id: string;
  /** Position in the lesson path, from 1. */
  order: number;
  title: string;
  subtitle: string;
  difficulty: LessonDifficulty;
  /** The gold band used when the lesson opens (the learner may still change difficulty). */
  toleranceCents: number;
  /** Hold time per note in seconds; when absent, the learner's own setting is used. */
  holdSeconds?: number;
  mode: LessonMode;
  /** Whether the soft sing-along tone starts on for this lesson. */
  singAlongDefault: boolean;
  /** Score (out of 100) that marks the lesson complete. */
  unlockThreshold: number;
  steps: SwaraId[];
  /** Short line for the lesson list, e.g. "3 holds" or "4 pairs". */
  countLabel: string;
  /** Tips shown while singing a given swara in this lesson. */
  contextTips?: Partial<Record<SwaraId, string>>;
  /** Tips shown on particular steps (by index), overriding contextTips. */
  stepTips?: Record<number, string>;
}

export type TolerancePresetId = 'relaxed' | 'standard' | 'strict';

export interface TolerancePreset {
  id: TolerancePresetId;
  label: string;
  cents: number;
  description: string;
}

export type PracticePhase =
  | 'idle'
  | 'listening'
  | 'singing'
  | 'note_complete'
  | 'exercise_complete';

export type PitchAlignment = 'silent' | 'in_tune' | 'sharp' | 'flat';

export interface PitchReading {
  frequency: number | null;
  clarity: number;
  rms: number;
  timestamp: number;
  semitonesFromSa: number | null;
  nearestSwara: SwaraNote | null;
  centsFromNearest: number | null;
  westernNoteName: string | null;
}

export interface PitchHistoryPoint {
  timestamp: number;
  semitonesFromSa: number | null;
  inTune: boolean;
  frequency: number | null;
  /** Input loudness (RMS) for this frame; drives the separate waveform panel. */
  rms: number;
}

export interface CompletedNoteStat {
  stepIndex: number;
  swaraId: SwaraId;
  swaraLabel: string;
  avgAbsCents: number;
  stabilityScore: number; // 0-100 steadiness while holding
  accuracyScore: number; // 0-100 closeness to exact center
  overallScore: number; // 0-100 combined score
  /** Negative = sang flat (low), positive = sharp (high), in cents. */
  meanSignedCents: number;
  /** % of the hold spent inside the tolerance band. */
  timeInBandPct: number;
  /** ms from first sound to locking into the band; null if it never locked. */
  settlingMs: number | null;
  /** Slow sag/climb over the hold, cents per second; null if too short. */
  driftCentsPerSec: number | null;
  completedAt: number;
}

export interface PracticeSessionRecord {
  id: string;
  timestamp: number;
  exerciseId: string;
  exerciseTitle: string;
  shrutiLabel: string;
  toleranceCents: number;
  overallScore: number;
  accuracyScore: number;
  stabilityScore: number;
  avgAbsCents: number;
  notesCompleted: number;
  totalNotes: number;
  // Added with the fuller scoring (Dec 2026); missing on older records.
  timeInBandPct?: number;
  meanSignedCents?: number;
  settlingMs?: number | null;
  driftCentsPerSec?: number | null;
  swaraScores: Array<{
    swaraId: SwaraId;
    swaraLabel: string;
    score: number;
    avgAbsCents: number;
  }>;
}

export type AppView = 'practice' | 'lab' | 'progress' | 'guide' | 'engine';

/** One frame of a recorded lesson attempt, for drawing it during playback. */
export interface TakeTracePoint {
  /** ms since the take started (paused time not counted, matching the audio). */
  t: number;
  /** The singer's pitch in semitones from Sa; null when silent. */
  voice: number | null;
  /** The target swara in semitones from Sa. */
  target: number;
  inTune: boolean;
}

/** The latest lesson attempt: audio (if the browser could record) plus the pitch trace. */
export interface RecordedTake {
  audioUrl: string | null;
  durationMs: number;
  trace: TakeTracePoint[];
  toleranceCents: number;
  exerciseTitle: string;
}
