import { useState } from 'react';
import { Check, ChevronDown, Play } from 'lucide-react';
import { difficultyLabel } from '../data/sargam';
import { PracticeExercise } from '../types/music';
import { LessonStatus, nextUpLesson, recommendedBefore } from '../utils/lessonProgress';
import { KolamPath } from './KolamPath';
import { GlossaryText } from './Glossary';

interface LessonListProps {
  lessonStatuses: LessonStatus[];
  /** The lesson open in the player (highlighted), if any. */
  currentLessonId: string | null;
  graduation: { daysPassed: number; daysNeeded: number };
  /** Opens the lesson and starts singing. */
  onStartLesson: (lesson: PracticeExercise) => void;
  /** Phones: the kolam is the centre of the screen. */
  hero?: boolean;
}

/**
 * The lesson path: the kolam with the next lesson under it, then every lesson
 * by name. Tap a lesson to see what it is and start it. Later lessons are
 * dimmed and say which one is recommended first.
 */
export function LessonList({
  lessonStatuses,
  currentLessonId,
  graduation,
  onStartLesson,
  hero = false,
}: LessonListProps) {
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const nextUp = nextUpLesson(lessonStatuses);
  const allDone = lessonStatuses.every((s) => s.complete);

  const pick = (lessonId: string) => {
    setExpandedId(lessonId);
    // Bring the lesson's details into view (the kolam can sit above it).
    requestAnimationFrame(() =>
      document.getElementById(`lesson-${lessonId}`)?.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
    );
  };

  return (
    <div className={hero ? 'space-y-8' : 'space-y-5'}>
      <div className={hero ? 'flex flex-col items-center text-center gap-4' : 'space-y-3'}>
        <KolamPath
          lessonStatuses={lessonStatuses}
          currentLessonId={currentLessonId}
          onPickLesson={(lesson) => pick(lesson.id)}
          hero={hero}
        />
        {!allDone && (
          <div className={hero ? 'space-y-3' : 'space-y-2'}>
            <p className="text-base text-slate-600">
              Next: <span className="font-semibold text-slate-900">{nextUp.lesson.title}</span>
            </p>
            <button
              type="button"
              onClick={() => onStartLesson(nextUp.lesson)}
              className={`inline-flex items-center justify-center gap-2 rounded-full bg-blue-700 text-white font-semibold hover:bg-blue-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-saffron-400 focus-visible:ring-offset-2 ${
                hero ? 'px-8 py-3.5 text-lg' : 'px-5 py-2.5 text-base'
              }`}
            >
              <Play className="w-4 h-4" aria-hidden="true" />
              Start
            </button>
          </div>
        )}
      </div>

      <ol className="divide-y divide-slate-200/70">
        {lessonStatuses.map((status) => {
          const item = status.lesson;
          const selected = item.id === currentLessonId;
          const locked = !status.unlocked && !status.complete;
          const before = locked ? recommendedBefore(lessonStatuses, item.id) : null;
          const open = expandedId === item.id;
          return (
            <li key={item.id} id={`lesson-${item.id}`} className="scroll-mt-20">
              <button
                type="button"
                onClick={() => setExpandedId(open ? null : item.id)}
                aria-expanded={open}
                aria-controls={`lesson-panel-${item.id}`}
                className="w-full flex items-center gap-3 text-left py-3 px-1 rounded-lg transition-colors hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-saffron-400"
              >
                <span
                  className={`grid place-items-center w-7 h-7 shrink-0 rounded-full text-sm font-semibold ${
                    status.complete
                      ? 'bg-saffron-400 text-slate-950'
                      : selected
                        ? 'bg-slate-100 text-slate-900 ring-2 ring-saffron-400'
                        : 'bg-slate-100 text-slate-600'
                  }`}
                >
                  {status.complete ? <Check className="w-4 h-4" aria-label="Done" /> : item.order}
                </span>
                <span className={`flex-1 min-w-0 text-base font-semibold ${locked ? 'text-slate-500' : 'text-slate-900'}`}>
                  {item.title}
                  {locked && <span className="sr-only"> (recommended later)</span>}
                </span>
                {status.best !== null && (
                  <span className="text-sm tabular-nums text-slate-500" aria-label={`Best score ${status.best}`}>
                    {status.best}
                  </span>
                )}
                <ChevronDown
                  className={`w-4 h-4 shrink-0 text-slate-400 transition-transform ${open ? 'rotate-180' : ''}`}
                  aria-hidden="true"
                />
              </button>

              {open && (
                <div id={`lesson-panel-${item.id}`} className="pl-11 pr-1 pb-4 space-y-3">
                  <p className="text-base text-slate-700 leading-relaxed">
                    <GlossaryText text={item.subtitle} />
                  </p>
                  <p className="text-sm text-slate-500">
                    {difficultyLabel(item.difficulty)}, {item.countLabel}.
                    {status.best !== null && ` Your best score is ${status.best}.`}
                    {item.mode === 'graduation' &&
                      ` Passed on ${graduation.daysPassed} of ${graduation.daysNeeded} days.`}
                  </p>
                  {locked && before && (
                    <p className="text-sm text-slate-700">
                      Lesson {before.lesson.order}, {before.lesson.title}, is recommended first.
                    </p>
                  )}
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => onStartLesson(item)}
                      className="inline-flex items-center gap-2 px-5 py-2.5 text-base font-semibold rounded-full bg-blue-700 text-white hover:bg-blue-800"
                    >
                      <Play className="w-4 h-4" aria-hidden="true" />
                      {locked ? 'Start anyway' : 'Start'}
                    </button>
                    {locked && before && (
                      <button
                        type="button"
                        onClick={() => onStartLesson(before.lesson)}
                        className="px-5 py-2.5 text-base font-semibold rounded-full border border-slate-300 text-slate-800 hover:bg-slate-50"
                      >
                        Start lesson {before.lesson.order}
                      </button>
                    )}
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
