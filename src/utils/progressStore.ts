import { SWARA_DEFINITIONS } from '../data/sargam';
import { loadLessonProgress, mergeLessonProgress, LessonProgress } from './lessonProgress';
import {
  CompletedNoteStat,
  PracticeExercise,
  PracticeSessionRecord,
  SwaraId,
} from '../types/music';

const STORAGE_KEY = 'swaraline_progress_v1';
const MAX_SAVED_SESSIONS = 60;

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
  const timeInBandPct = Math.round(
    stats.reduce((s, item) => s + item.timeInBandPct, 0) / count
  );
  const meanSignedCents =
    stats.reduce((s, item) => s + item.meanSignedCents, 0) / count;
  const average = (values: Array<number | null>): number | null => {
    const known = values.filter((v): v is number => v !== null);
    return known.length > 0 ? known.reduce((a, b) => a + b, 0) / known.length : null;
  };
  const settlingMs = average(stats.map((item) => item.settlingMs));
  const driftCentsPerSec = average(stats.map((item) => item.driftCentsPerSec));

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
    timeInBandPct,
    meanSignedCents,
    settlingMs: settlingMs === null ? null : Math.round(settlingMs),
    driftCentsPerSec,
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
  /** Every note finished, across all lessons (the same swara counts each time). */
  totalNotesSung: number;
  /** Distinct swaras whose average score is 80 or more. */
  swarasAbove80: number;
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
  const totalNotesSung = sessions.reduce((s, r) => s + r.notesCompleted, 0);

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

  const swarasAbove80 = swaraMastery.filter((m) => m.avgScore !== null && m.avgScore >= 80).length;

  return {
    totalSessions,
    totalNotesSung,
    swarasAbove80,
    latestScore,
    bestScore,
    averageScore,
    avgStability,
    improvementDelta,
    swaraMastery,
  };
}

// ---------------------------------------------------------------------------
// Backup files: move progress between devices (phone <-> laptop)
// ---------------------------------------------------------------------------

interface ProgressBackupFile {
  app: 'swaraline';
  version: 1;
  exportedAt: number;
  /** The Sa the learner had chosen, e.g. "D3". */
  shrutiId: string | null;
  sessions: PracticeSessionRecord[];
  /** Lesson completion and graduation days (added in v0.2; optional). */
  lessons?: LessonProgress;
}

function isSessionRecord(x: unknown): x is PracticeSessionRecord {
  if (!x || typeof x !== 'object') return false;
  const r = x as Record<string, unknown>;
  return (
    typeof r.id === 'string' &&
    typeof r.timestamp === 'number' &&
    typeof r.overallScore === 'number' &&
    Array.isArray(r.swaraScores)
  );
}

/** Downloads all saved lessons (and the chosen Sa) as a small JSON file. */
export function downloadProgressBackup(
  sessions: PracticeSessionRecord[],
  shrutiId: string | null
): void {
  const backup: ProgressBackupFile = {
    app: 'swaraline',
    version: 1,
    exportedAt: Date.now(),
    shrutiId,
    sessions,
    lessons: loadLessonProgress(),
  };
  const blob = new Blob([JSON.stringify(backup, null, 1)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const date = new Date().toISOString().slice(0, 10);
  const a = document.createElement('a');
  a.href = url;
  a.download = `swaraline-progress-${date}.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 2000);
}

export interface BackupImportResult {
  sessions: PracticeSessionRecord[];
  added: number;
  shrutiId: string | null;
}

/**
 * Reads a backup file and merges it with what's already saved on this
 * device. Lessons already present are skipped, so loading twice is harmless.
 * Throws an Error with a plain-language message if the file isn't a backup.
 */
export function importProgressBackup(fileText: string): BackupImportResult {
  let parsed: unknown;
  try {
    parsed = JSON.parse(fileText);
  } catch {
    throw new Error("That file couldn't be read. Choose a SwaraLine backup file (.json).");
  }
  const file = parsed as Partial<ProgressBackupFile>;
  if (!file || file.app !== 'swaraline' || !Array.isArray(file.sessions)) {
    throw new Error("That doesn't look like a SwaraLine backup file.");
  }

  const incoming = file.sessions.filter(isSessionRecord).map(migrateSwaraIds);
  if (file.lessons) mergeLessonProgress(file.lessons);
  const existing = loadProgressHistory();
  const known = new Set(existing.map((s) => s.id));
  const fresh = incoming.filter((s) => !known.has(s.id));
  const merged = [...existing, ...fresh]
    .sort((a, b) => b.timestamp - a.timestamp)
    .slice(0, MAX_SAVED_SESSIONS);

  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(merged));
  } catch {
    throw new Error("Couldn't save on this device. Storage may be full or turned off.");
  }

  return {
    sessions: merged,
    added: fresh.length,
    shrutiId: typeof file.shrutiId === 'string' ? file.shrutiId : null,
  };
}
