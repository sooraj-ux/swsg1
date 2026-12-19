import { useState } from 'react';
import { ArrowRight, Check } from 'lucide-react';
import { difficultyLabel } from '../data/sargam';
import { PracticeExercise } from '../types/music';
import { LessonStatus, nextUpLesson, recommendedBefore } from '../utils/lessonProgress';
import { TanpuraArt } from './TanpuraArt';
import { KolamPath } from './KolamPath';
import { GlossaryText } from './Glossary';

interface LessonListProps {
  lessonStatuses: LessonStatus[];
  /** The lesson open in the player (highlighted), if any. */
  currentLessonId: string | null;
  graduation: { daysPassed: number; daysNeeded: number };
  onOpenLesson: (lesson: PracticeExercise) => void;
  /** Show the "Next up" card even when that lesson is the one already open. */
  alwaysShowNextUp?: boolean;
}

/**
 * The lesson path: a "Next up" card, then every lesson with its tick, best
 * score and difficulty. Later lessons are dimmed; tapping one asks first.
 */
export function LessonList({
  lessonStatuses,
  currentLessonId,
  graduation,
  onOpenLesson,
  alwaysShowNextUp = false,
}: LessonListProps) {
  const [lockedPrompt, setLockedPrompt] = useState<string | null>(null);
  const nextUp = nextUpLesson(lessonStatuses);
  const showNextUp =
    !nextUp.complete && (alwaysShowNextUp || nextUp.lesson.id !== currentLessonId);

  return (
    <div className="space-y-3">
      <KolamPath lessonStatuses={lessonStatuses} currentLessonId={currentLessonId} onOpenLesson={onOpenLesson} />

      {showNextUp && (
        <div className="relative overflow-hidden rounded-2xl border border-slate-200 bg-white p-4 min-h-[150px]">
          <p className="text-sm font-semibold text-blue-700">Next up: lesson {nextUp.lesson.order}</p>
          <p className="mt-1 font-display text-lg font-semibold text-slate-900 max-w-[62%] leading-snug">
            {nextUp.lesson.title}
          </p>
          <p className="mt-1 text-sm text-slate-600 max-w-[62%] leading-snug">
            <GlossaryText text={nextUp.lesson.subtitle} />
          </p>
          <button
            type="button"
            onClick={() => onOpenLesson(nextUp.lesson)}
            className="relative z-10 mt-4 inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold rounded-full bg-blue-700 text-white hover:bg-blue-800"
          >
            Continue lesson <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </button>
          <TanpuraArt className="pointer-events-none absolute right-1 -bottom-7 w-[150px]" />
        </div>
      )}

      <ol className="space-y-1">
        {lessonStatuses.map((status) => {
          const item = status.lesson;
          const selected = item.id === currentLessonId;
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
                  onOpenLesson(item);
                }}
                aria-describedby={locked ? `lock-${item.id}` : undefined}
                className={`w-full flex items-start gap-3 text-left p-2.5 rounded-xl transition-colors ${
                  selected ? 'bg-saffron-300/25 ring-1 ring-saffron-400/60' : 'hover:bg-slate-50'
                } ${locked && !selected ? 'opacity-55' : ''}`}
              >
                <span
                  className={`grid place-items-center w-7 h-7 shrink-0 rounded-full text-xs font-bold ${
                    status.complete
                      ? 'bg-saffron-400 text-slate-950'
                      : selected
                        ? 'bg-slate-100 text-slate-900 ring-2 ring-saffron-400'
                        : 'bg-slate-100 text-slate-600'
                  }`}
                >
                  {status.complete ? <Check className="w-4 h-4" aria-label="Done" /> : item.order}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-baseline justify-between gap-2">
                    <span className="text-base font-semibold text-slate-900">{item.title}</span>
                    {status.best !== null && (
                      <span
                        className={`text-xs tabular-nums whitespace-nowrap ${
                          status.complete ? 'text-slate-900 font-semibold' : 'text-slate-500'
                        }`}
                      >
                        {status.best}/100
                      </span>
                    )}
                  </span>
                  <span className="block text-sm text-slate-500 mt-0.5">{item.subtitle}</span>
                  <span className="block text-xs text-slate-500 mt-0.5">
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
                        onOpenLesson(item);
                      }}
                      className="px-3 py-1.5 font-semibold rounded-full bg-slate-900 text-white hover:bg-slate-800"
                    >
                      Open anyway
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setLockedPrompt(null);
                        onOpenLesson(before.lesson);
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
  );
}
