import { CSSProperties, useEffect, useState } from 'react';
import { PracticeExercise } from '../types/music';
import { LessonStatus } from '../utils/lessonProgress';

interface KolamPathProps {
  lessonStatuses: LessonStatus[];
  currentLessonId: string | null;
  /** Tapping a dot shows that lesson. */
  onPickLesson: (lesson: PracticeExercise) => void;
  /** Phones: large, centred, the main thing on the Lessons screen. */
  hero?: boolean;
}

// Eight dots on a 3×3 pulli grid, going round the centre. Lesson 1 starts at
// the bottom left; the last lesson's line closes the ring and the centre blooms.
const DOTS: Array<[number, number]> = [
  [40, 160],
  [40, 100],
  [40, 40],
  [100, 40],
  [160, 40],
  [160, 100],
  [160, 160],
  [100, 160],
];
const CENTRE = 100;
const SEEN_KEY = 'swaraline.kolamSeen';

/** A curved kolam line from one dot to the next, bowing outward like a real kolam. */
function segment(a: [number, number], b: [number, number]): string {
  const mx = (a[0] + b[0]) / 2;
  const my = (a[1] + b[1]) / 2;
  const cx = mx + (mx - CENTRE) * 0.65;
  const cy = my + (my - CENTRE) * 0.65;
  return `M${a[0]} ${a[1]} Q${cx} ${cy} ${b[0]} ${b[1]}`;
}

/**
 * The lesson path as a kolam. Each finished lesson draws its line on to the
 * next dot; finishing all eight closes the ring. The newest line draws itself
 * once, the first time you see it.
 */
export function KolamPath({ lessonStatuses, currentLessonId, onPickLesson, hero = false }: KolamPathProps) {
  const count = Math.min(DOTS.length, lessonStatuses.length);
  const statuses = lessonStatuses.slice(0, count);
  const doneCount = statuses.filter((s) => s.complete).length;
  const allDone = doneCount === count && count > 0;

  // Which lines are new since last time, so only they animate.
  const [seen] = useState<number>(() => {
    try {
      return Number(localStorage.getItem(SEEN_KEY) ?? '0') || 0;
    } catch {
      return doneCount;
    }
  });
  useEffect(() => {
    try {
      localStorage.setItem(SEEN_KEY, String(doneCount));
    } catch {
      // Storage unavailable: lines just draw again next visit.
    }
  }, [doneCount]);

  let completedSoFar = 0;
  return (
    <figure className={hero ? 'flex flex-col items-center gap-3' : 'flex items-center gap-4'}>
      <svg
        viewBox="0 0 200 200"
        className={hero ? 'w-56 h-56 shrink-0' : 'w-28 h-28 shrink-0'}
        role="img"
        aria-label={`Your kolam: ${doneCount} of ${count} lessons done`}
      >
        {/* Lines: lesson i finished draws i → i+1 (the last one closes the ring) */}
        {statuses.map((st, i) => {
          if (!st.complete) return null;
          completedSoFar += 1;
          const isNew = completedSoFar > seen;
          const next = DOTS[(i + 1) % count];
          return (
            <g key={`line-${st.lesson.id}`}>
              <path
                d={segment(DOTS[i], next)}
                fill="none"
                stroke="var(--color-brass-400)"
                strokeWidth="3"
                strokeLinecap="round"
                className={isNew ? 'kolam-new' : undefined}
                style={isNew ? ({ ['--kolam-len' as string]: 150 } as CSSProperties) : undefined}
              />
              {/* A kolam line loops around its dot */}
              <circle cx={DOTS[i][0]} cy={DOTS[i][1]} r="12" fill="none" stroke="var(--color-brass-400)" strokeWidth="2" opacity="0.7" />
            </g>
          );
        })}

        {/* The centre blooms once every lesson is done */}
        {allDone && (
          <g transform={`translate(${CENTRE} ${CENTRE})`} stroke="var(--color-saffron-400)" strokeWidth="2.5" fill="none">
            {[0, 90, 180, 270].map((deg) => (
              <path key={deg} d="M0 0 C 10 -8, 10 -22, 0 -28 C -10 -22, -10 -8, 0 0" transform={`rotate(${deg})`} />
            ))}
          </g>
        )}
        {!allDone && <circle cx={CENTRE} cy={CENTRE} r="3" fill="var(--color-slate-300)" />}

        {/* Dots */}
        {statuses.map((st, i) => {
          const [x, y] = DOTS[i];
          const isCurrent = currentLessonId ? st.lesson.id === currentLessonId : i === statuses.findIndex((x) => !x.complete);
          const open = st.complete || st.unlocked;
          return (
            <g key={`dot-${st.lesson.id}`}>
              {isCurrent && <circle cx={x} cy={y} r="17" fill="none" stroke="var(--color-saffron-400)" strokeWidth="2.5" />}
              <circle
                cx={x}
                cy={y}
                r={st.complete ? 7 : 6}
                fill={st.complete ? 'var(--color-saffron-400)' : open ? 'var(--color-slate-500)' : 'var(--color-slate-300)'}
              />
              {open && (
                <circle
                  cx={x}
                  cy={y}
                  r="24"
                  fill="transparent"
                  className="cursor-pointer focus:outline-none focus-visible:stroke-saffron-400"
                  strokeWidth="2"
                  role="button"
                  tabIndex={0}
                  aria-label={`Lesson ${st.lesson.order}: ${st.lesson.title}${st.complete ? ', done' : ''}`}
                  onClick={() => onPickLesson(st.lesson)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onPickLesson(st.lesson);
                    }
                  }}
                />
              )}
            </g>
          );
        })}
      </svg>
      <figcaption className={`text-sm text-slate-600 leading-snug ${hero ? 'max-w-[32ch] text-balance' : ''}`}>
        <span className={`block font-display font-semibold text-slate-900 ${hero ? 'text-2xl' : 'text-lg'}`}>
          {allDone ? 'Your kolam is complete' : `${doneCount} of ${count} lessons done`}
        </span>
        {allDone
          ? 'Stage 1 is finished. Every line is drawn.'
          : 'Score 70 or more in a lesson to draw its line.'}
      </figcaption>
    </figure>
  );
}
