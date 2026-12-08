import { SWARA_DEFINITIONS } from '../data/sargam';
import {
  CompletedNoteStat,
  PracticeExercise,
  PracticeSessionRecord,
  SwaraId,
} from '../types/music';

const STORAGE_KEY = 'swaraline_progress_v1';
const MAX_SAVED_SESSIONS = 60;

/**
 * Computes real per-note accuracy (closeness to 0¢) and stability (low wobble)
 * strictly from the cents samples captured while holding the note in tune.
 */
export function calculateNoteScores(
  signedCentsSamples: number[],
  toleranceCents: number
): {
  avgAbsCents: number;
  accuracyScore: number;
  stabilityScore: number;
  overallScore: number;
} {
  if (signedCentsSamples.length === 0) {
    return {
      avgAbsCents: 0,
      accuracyScore: 100,
      stabilityScore: 100,
      overallScore: 100,
    };
  }

  const n = signedCentsSamples.length;
  const meanSigned = signedCentsSamples.reduce((a, b) => a + b, 0) / n;
  const avgAbsCents =
    signedCentsSamples.reduce((a, b) => a + Math.abs(b), 0) / n;

  const variance =
    signedCentsSamples.reduce((sum, v) => sum + (v - meanSigned) ** 2, 0) / n;
  const stdDev = Math.sqrt(variance);

  // Accuracy: 100 at 0¢ error, ~68 at full tolerance edge
  const normalizedErr = avgAbsCents / Math.max(15, toleranceCents);
  const accuracyScore = Math.round(
    Math.max(45, Math.min(100, 100 - normalizedErr * 32))
  );

  // Stability: 100 at <= 2¢ wobble, decreases smoothly with pitch jitter
  const stabilityScore = Math.round(
    Math.max(45, Math.min(100, 100 - Math.max(0, stdDev - 2) * 2.1))
  );

  const overallScore = Math.round(accuracyScore * 0.65 + stabilityScore * 0.35);

  return {
    avgAbsCents,
    accuracyScore,
    stabilityScore,
    overallScore,
  };
}

export function buildSessionRecord(
  exercise: PracticeExercise,
  shrutiLabel: string,
  toleranceCents: number,
  stats: CompletedNoteStat[]
): PracticeSessionRecord {
  const count = Math.max(1, stats.length);
  const overallScore = Math.round(
    stats.reduce((s, item) => s + item.overallScore, 0) / count
  );
  const accuracyScore = Math.round(
    stats.reduce((s, item) => s + item.accuracyScore, 0) / count
  );
  const stabilityScore = Math.round(
    stats.reduce((s, item) => s + item.stabilityScore, 0) / count
  );
  const avgAbsCents =
    stats.reduce((s, item) => s + item.avgAbsCents, 0) / count;

  return {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    timestamp: Date.now(),
    exerciseId: exercise.id,
    exerciseTitle: exercise.title,
    shrutiLabel,
    toleranceCents,
    overallScore,
    accuracyScore,
    stabilityScore,
    avgAbsCents,
    notesCompleted: stats.length,
    totalNotes: exercise.steps.length,
    swaraScores: stats.map((st) => ({
      swaraId: st.swaraId,
      swaraLabel: st.swaraLabel,
      score: st.overallScore,
      avgAbsCents: st.avgAbsCents,
    })),
  };
}

/** Older saves used Hindustani names (Re, Dha); map them to Ri and Da. */
const LEGACY_SWARA_NAMES: Record<string, string> = { Re: 'Ri', Dha: 'Da' };

function migrateSwaraIds(record: PracticeSessionRecord): PracticeSessionRecord {
  if (!Array.isArray(record.swaraScores)) return record;
  return {
    ...record,
    swaraScores: record.swaraScores.map((item) => ({
      ...item,
      swaraId: (LEGACY_SWARA_NAMES[item.swaraId] ?? item.swaraId) as SwaraId,
      swaraLabel: LEGACY_SWARA_NAMES[item.swaraLabel] ?? item.swaraLabel,
    })),
  };
}

export function loadProgressHistory(): PracticeSessionRecord[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return (parsed as PracticeSessionRecord[]).map(migrateSwaraIds);
  } catch {
    return [];
  }
}

export function saveSessionRecord(
  record: PracticeSessionRecord
): PracticeSessionRecord[] {
  const existing = loadProgressHistory();
  const updated = [record, ...existing].slice(0, MAX_SAVED_SESSIONS);
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
  } catch {
    // Ignore storage quota errors
  }
  return updated;
}

export function clearProgressHistory(): PracticeSessionRecord[] {
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore
  }
  return [];
}

export interface SwaraMasterySummary {
  swaraId: SwaraId;
  label: string;
  swarasthana: string;
  attempts: number;
  avgScore: number | null;
  avgCents: number | null;
}

export interface ProgressAnalytics {
  totalSessions: number;
  totalNotesMastered: number;
  latestScore: number | null;
  bestScore: number | null;
  averageScore: number | null;
  avgStability: number | null;
  improvementDelta: number | null; // Recent 3 vs previous sessions
  swaraMastery: SwaraMasterySummary[];
}

export function computeProgressAnalytics(
  sessions: PracticeSessionRecord[]
): ProgressAnalytics {
  const totalSessions = sessions.length;
  const totalNotesMastered = sessions.reduce((s, r) => s + r.notesCompleted, 0);

  const latestScore = sessions.length > 0 ? sessions[0].overallScore : null;
  const bestScore =
    sessions.length > 0
      ? Math.max(...sessions.map((s) => s.overallScore))
      : null;
  const averageScore =
    sessions.length > 0
      ? Math.round(
          sessions.reduce((s, r) => s + r.overallScore, 0) / sessions.length
        )
      : null;
  const avgStability =
    sessions.length > 0
      ? Math.round(
          sessions.reduce((s, r) => s + r.stabilityScore, 0) / sessions.length
        )
      : null;

  // Compute genuine trend: newest up to 3 sessions vs older sessions (if >= 2 sessions exist)
  let improvementDelta: number | null = null;
  if (sessions.length >= 2) {
    const split = Math.min(3, Math.floor(sessions.length / 2));
    const recentSlice = sessions.slice(0, split);
    const earlierSlice = sessions.slice(split, split * 2 + 2);
    const recentAvg =
      recentSlice.reduce((s, r) => s + r.overallScore, 0) / recentSlice.length;
    const earlierAvg =
      earlierSlice.reduce((s, r) => s + r.overallScore, 0) / earlierSlice.length;
    improvementDelta = Math.round(recentAvg - earlierAvg);
  }

  // Per-Swara breakdown
  const swaraBuckets = new Map<
    SwaraId,
    { scoreSum: number; centsSum: number; count: number }
  >();

  for (const session of sessions) {
    for (const item of session.swaraScores) {
      const bucket = swaraBuckets.get(item.swaraId) ?? {
        scoreSum: 0,
        centsSum: 0,
        count: 0,
      };
      bucket.scoreSum += item.score;
      bucket.centsSum += item.avgAbsCents;
      bucket.count += 1;
      swaraBuckets.set(item.swaraId, bucket);
    }
  }

  const swaraMastery: SwaraMasterySummary[] = SWARA_DEFINITIONS.map((def) => {
    const b = swaraBuckets.get(def.id);
    return {
      swaraId: def.id,
      label: def.label,
      swarasthana: def.swarasthana,
      attempts: b?.count ?? 0,
      avgScore: b ? Math.round(b.scoreSum / b.count) : null,
      avgCents: b ? Math.round(b.centsSum / b.count) : null,
    };
  });

  return {
    totalSessions,
    totalNotesMastered,
    latestScore,
    bestScore,
    averageScore,
    avgStability,
    improvementDelta,
    swaraMastery,
  };
}
