import {
  GRADUATION_DAYS_NEEDED,
  PRACTICE_EXERCISES,
} from '../data/sargam';
import { PracticeExercise, PracticeSessionRecord } from '../types/music';

const STORAGE_KEY = 'swaraline.lessons.v1';

/**
 * Lesson completion that survives the 60-lesson history limit: the best score
 * per lesson, and the days on which the graduation test was passed.
 */
export interface LessonProgress {
  best: Record<string, number>;
  /** Local calendar days (YYYY-MM-DD) on which the graduation test was passed. */
  graduationDays: string[];
}

const EMPTY: LessonProgress = { best: {}, graduationDays: [] };

function sanitize(x: unknown): LessonProgress {
  if (!x || typeof x !== 'object') return { ...EMPTY, best: {}, graduationDays: [] };
  const r = x as Partial<LessonProgress>;
  const best: Record<string, number> = {};
  if (r.best && typeof r.best === 'object') {
    for (const [k, v] of Object.entries(r.best)) {
      if (typeof v === 'number' && Number.isFinite(v)) best[k] = v;
    }
  }
  const days = Array.isArray(r.graduationDays)
    ? r.graduationDays.filter((d): d is string => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d))
    : [];
  return { best, graduationDays: [...new Set(days)].sort() };
}

export function loadLessonProgress(): LessonProgress {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    return raw ? sanitize(JSON.parse(raw)) : sanitize(null);
  } catch {
    return sanitize(null);
  }
}

function save(p: LessonProgress): LessonProgress {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(p));
  } catch {
    // Storage may be full or turned off; progress just won't persist.
  }
  return p;
}

export function recordLessonScore(lessonId: string, score: number): LessonProgress {
  const p = loadLessonProgress();
  if (score > (p.best[lessonId] ?? -1)) p.best[lessonId] = score;
  return save(p);
}

/** The learner's local date, e.g. "2026-12-09". */
export function todayKey(d = new Date()): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function recordGraduationPass(day = todayKey()): LessonProgress {
  const p = loadLessonProgress();
  if (!p.graduationDays.includes(day)) p.graduationDays = [...p.graduationDays, day].sort();
  return save(p);
}

/** Adds progress from a backup file to what is on this device. Nothing is lost. */
export function mergeLessonProgress(incoming: unknown): LessonProgress {
  const other = sanitize(incoming);
  const p = loadLessonProgress();
  for (const [k, v] of Object.entries(other.best)) {
    if (v > (p.best[k] ?? -1)) p.best[k] = v;
  }
  p.graduationDays = [...new Set([...p.graduationDays, ...other.graduationDays])].sort();
  return save(p);
}

export function clearLessonProgress(): LessonProgress {
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore
  }
  return sanitize(null);
}

export interface LessonStatus {
  lesson: PracticeExercise;
  best: number | null;
  complete: boolean;
  /** Lesson 1, or the previous lesson is complete. */
  unlocked: boolean;
}

/** Combines stored best scores with the saved lesson history. */
export function computeLessonStatuses(
  progress: LessonProgress,
  sessions: PracticeSessionRecord[]
): LessonStatus[] {
  const bestFromHistory: Record<string, number> = {};
  for (const s of sessions) {
    if (s.overallScore > (bestFromHistory[s.exerciseId] ?? -1)) {
      bestFromHistory[s.exerciseId] = s.overallScore;
    }
  }
  const graduated = progress.graduationDays.length >= GRADUATION_DAYS_NEEDED;
  const statuses: LessonStatus[] = [];
  PRACTICE_EXERCISES.forEach((lesson, i) => {
    const stored = progress.best[lesson.id];
    const fromHistory = bestFromHistory[lesson.id];
    const best =
      stored === undefined && fromHistory === undefined
        ? null
        : Math.max(stored ?? -1, fromHistory ?? -1);
    const complete =
      lesson.mode === 'graduation' ? graduated : best !== null && best >= lesson.unlockThreshold;
    const unlocked = i === 0 || statuses[i - 1].complete;
    statuses.push({ lesson, best, complete, unlocked });
  });
  return statuses;
}

/** The first lesson not yet complete (the last one if everything is done). */
export function nextUpLesson(statuses: LessonStatus[]): LessonStatus {
  return statuses.find((s) => !s.complete) ?? statuses[statuses.length - 1];
}

/** The lesson a locked one should be preceded by: the first incomplete lesson before it. */
export function recommendedBefore(statuses: LessonStatus[], lessonId: string): LessonStatus | null {
  const idx = statuses.findIndex((s) => s.lesson.id === lessonId);
  if (idx <= 0) return null;
  return statuses.slice(0, idx).find((s) => !s.complete) ?? null;
}
