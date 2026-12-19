import { ChangeEvent, useRef, useState } from 'react';
import { Download, Play, Trash2, Upload } from 'lucide-react';
import { SwaraGlyph } from './SwaraGlyph';
import { PracticeSessionRecord, SwaraId } from '../types/music';
import { computeProgressAnalytics } from '../utils/progressStore';

interface ProgressViewProps {
  sessions: PracticeSessionRecord[];
  onClearHistory: () => void;
  onStartPractice: () => void;
  onPracticeSwaraInLab: (swaraId: SwaraId) => void;
  onExportBackup: () => void;
  /** Loads a backup file; resolves to a message to show the learner. */
  onImportBackup: (fileText: string) => Promise<{ ok: boolean; message: string }>;
  /** Phone layout: a narrower chart drawn at a readable size. */
  compact: boolean;
  lessonsDone: number;
  lessonsTotal: number;
}

/** The score chart needs a few points before a trend means anything. */
const MIN_TREND_SESSIONS = 3;

function formatSessionDate(ts: number): string {
  try {
    return new Intl.DateTimeFormat(undefined, {
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    }).format(new Date(ts));
  } catch {
    return '';
  }
}

export function ProgressView({
  sessions,
  onClearHistory,
  onStartPractice,
  onPracticeSwaraInLab,
  onExportBackup,
  onImportBackup,
  compact,
  lessonsDone,
  lessonsTotal,
}: ProgressViewProps) {
  const [confirmClear, setConfirmClear] = useState(false);
  const [backupNote, setBackupNote] = useState<{ ok: boolean; message: string } | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileChosen = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      setBackupNote(await onImportBackup(await file.text()));
    } catch {
      setBackupNote({ ok: false, message: "That file couldn't be read." });
    }
  };
  const analytics = computeProgressAnalytics(sessions);

  // Chronological order (oldest -> newest) for trend chart, up to last 16 sessions
  const chartPoints = [...sessions].slice(0, 16).reverse();

  const delta = analytics.improvementDelta;
  const summary =
    sessions.length === 0
      ? null
      : [
          `Your last lesson scored ${analytics.latestScore} out of 100, and your best is ${analytics.bestScore}.`,
          delta === null
            ? null
            : delta > 0
              ? `That's ${delta} points better than your earlier lessons.`
              : delta < 0
                ? `That's ${Math.abs(delta)} points lower than your earlier lessons. Ups and downs are normal.`
                : 'About the same as your earlier lessons.',
          `You've sung ${analytics.totalNotesSung} notes so far.`,
        ]
          .filter(Boolean)
          .join(' ');

  const h2Cls = 'font-display text-2xl font-semibold text-slate-900 leading-tight';

  return (
    <div className="space-y-12 max-w-3xl pb-6">
      <section className="space-y-3">
        <h1 className="font-display text-3xl font-semibold text-slate-900 leading-tight">My progress</h1>
        <p className="text-base text-slate-700">
          {lessonsDone} of {lessonsTotal} lessons done.
          {summary ? ` ${summary}` : ''}
        </p>
        {sessions.length === 0 && (
          <div className="space-y-3 pt-2">
            <p className="text-base text-slate-600">
              Finish a lesson and its score appears here. Over time you&apos;ll see how you&apos;re
              improving, and which notes need a little more practice.
            </p>
            <button
              type="button"
              onClick={onStartPractice}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-base font-semibold rounded-full bg-blue-700 text-white hover:bg-blue-800"
            >
              <Play className="w-4 h-4" aria-hidden="true" />
              Go to lessons
            </button>
          </div>
        )}
      </section>

      {sessions.length > 0 && (
        <>
          <section className="space-y-3">
            <h2 className={h2Cls}>Your scores over time</h2>
            {chartPoints.length < MIN_TREND_SESSIONS ? (
              <p className="text-base text-slate-600">
                Sing {MIN_TREND_SESSIONS - chartPoints.length} more{' '}
                {MIN_TREND_SESSIONS - chartPoints.length === 1 ? 'lesson' : 'lessons'} and a chart of
                your scores appears here.
              </p>
            ) : (
              <>
                <p className="text-sm text-slate-500">Your last {chartPoints.length} lessons, scored out of 100.</p>
                <ScoreChart points={chartPoints} totalSessions={sessions.length} compact={compact} />
              </>
            )}
          </section>

          <section className="space-y-3">
            <div className="space-y-1">
              <h2 className={h2Cls}>How each swara is going</h2>
              <p className="text-sm text-slate-500">Tap a swara to practise it in Free Sing.</p>
            </div>
            <ul className="divide-y divide-slate-200/70">
              {analytics.swaraMastery.map((item) => {
                const hasData = item.avgScore !== null;
                return (
                  <li key={item.swaraId}>
                    <button
                      type="button"
                      onClick={() => onPracticeSwaraInLab(item.swaraId)}
                      aria-label={`${item.label}: ${hasData ? `${item.avgScore} out of 100` : 'not sung yet'}. Practise in Free Sing.`}
                      className="w-full flex items-center gap-4 py-3 text-left hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-saffron-400 rounded"
                    >
                      <span className="w-14 shrink-0 font-display text-xl font-semibold text-slate-900">
                        {item.label}
                        <SwaraGlyph id={item.swaraId} className="ml-1.5 text-base font-medium text-brass-400" />
                      </span>
                      <span className="flex-1 min-w-0">
                        <span className="block h-2 rounded-full bg-slate-100 overflow-hidden">
                          <span
                            className={`block h-full rounded-full ${
                              !hasData ? '' : item.avgScore! >= 85 ? 'bg-saffron-400' : item.avgScore! >= 70 ? 'bg-brass-400' : 'bg-blue-500'
                            }`}
                            style={{ width: `${hasData ? item.avgScore : 0}%` }}
                          />
                        </span>
                        <span className="block text-sm text-slate-500 mt-1">
                          {hasData
                            ? `Sung ${item.attempts} ${item.attempts === 1 ? 'time' : 'times'}, about ${item.avgCents} cents off on average`
                            : 'Not sung yet'}
                        </span>
                      </span>
                      <span className="w-10 text-right font-display text-xl font-semibold tabular-nums text-slate-900">
                        {hasData ? item.avgScore : '–'}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>

          <section className="space-y-3">
            <h2 className={h2Cls}>Recent lessons</h2>
            <ul className="divide-y divide-slate-200/70">
              {sessions.slice(0, 12).map((session) => (
                <li key={session.id} className="flex items-center justify-between gap-3 py-3">
                  <span className="min-w-0">
                    <span className="block text-base font-semibold text-slate-900 truncate">{session.exerciseTitle}</span>
                    <span className="block text-sm text-slate-500">
                      {formatSessionDate(session.timestamp)}, with Sa at {session.shrutiLabel}
                    </span>
                  </span>
                  <span className="shrink-0 font-display text-xl font-semibold tabular-nums text-slate-900">
                    {session.overallScore}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        </>
      )}

      {/* Backup: move progress between devices */}
      <section className="space-y-3">
        <h2 className={h2Cls}>Move your progress to another device</h2>
        <p className="text-base text-slate-700">
          Your progress is saved only on this device. To move it, save a backup file, send it to
          yourself (email, WhatsApp, Drive) and load it on the other device. Loading adds to what&apos;s
          there; nothing is deleted.
        </p>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={onExportBackup}
            disabled={sessions.length === 0}
            className="inline-flex items-center gap-1.5 px-5 py-2.5 text-base font-semibold rounded-full bg-slate-900 text-white hover:bg-slate-800 disabled:opacity-40 disabled:cursor-not-allowed"
          >
            <Download className="w-4 h-4" aria-hidden="true" />
            Save backup file
          </button>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-5 py-2.5 text-base font-semibold rounded-full border border-slate-300 text-slate-800 hover:bg-slate-50"
          >
            <Upload className="w-4 h-4" aria-hidden="true" />
            Load backup file
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            onChange={handleFileChosen}
            className="hidden"
            aria-hidden="true"
            tabIndex={-1}
          />
        </div>
        {backupNote && (
          <p role="status" className={`text-sm ${backupNote.ok ? 'text-slate-900' : 'text-red-700'}`}>
            {backupNote.message}
          </p>
        )}
        {sessions.length > 0 && (
          <div className="flex flex-wrap items-center gap-3 pt-2">
            {confirmClear ? (
              <>
                <span className="text-sm text-slate-700">Delete your lesson history on this device?</span>
                <button
                  type="button"
                  onClick={() => {
                    onClearHistory();
                    setConfirmClear(false);
                  }}
                  className="px-4 py-2 text-sm font-semibold rounded-full bg-red-600 text-white hover:bg-red-700"
                >
                  Delete history
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmClear(false)}
                  className="px-4 py-2 text-sm font-semibold rounded-full border border-slate-300 text-slate-700 hover:bg-slate-50"
                >
                  Keep it
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmClear(true)}
                className="inline-flex items-center gap-1.5 text-sm text-slate-500 hover:text-red-700"
              >
                <Trash2 className="w-4 h-4" aria-hidden="true" />
                Delete history
              </button>
            )}
          </div>
        )}
      </section>
    </div>
  );
}

/** Line chart of lesson scores. The phone version uses a narrower drawing so text stays readable. */
function ScoreChart({
  points,
  totalSessions,
  compact,
}: {
  points: PracticeSessionRecord[];
  totalSessions: number;
  compact: boolean;
}) {
  const W = compact ? 340 : 640;
  const H = compact ? 200 : 190;
  const left = 34;
  const right = W - 18;
  const top = 22;
  const bottom = H - 40;
  const yFor = (score: number) => {
    const clamped = Math.max(40, Math.min(100, score));
    return top + ((100 - clamped) / 60) * (bottom - top);
  };
  const xFor = (i: number) =>
    points.length === 1 ? (left + right) / 2 : left + 12 + (i / (points.length - 1)) * (right - left - 24);
  // On a phone, label every other lesson when there are many.
  const labelEvery = compact && points.length > 8 ? 2 : 1;
  return (
    <div className="w-full">
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="w-full h-auto max-h-64"
        role="img"
        aria-label={`Line chart of your last ${points.length} lesson scores`}
      >
        {[100, 80, 60, 40].map((val) => {
          const y = yFor(val);
          return (
            <g key={val}>
              <line
                x1={left}
                y1={y}
                x2={right}
                y2={y}
                stroke="var(--color-slate-300)"
                strokeDasharray={val === 100 ? undefined : '4 4'}
                strokeWidth={1}
              />
              <text x={left - 6} y={y + 4} textAnchor="end" fill="var(--color-slate-500)" fontSize={11}>
                {val}
              </text>
            </g>
          );
        })}
        {points.length > 1 && (
          <polyline
            fill="none"
            stroke="var(--color-saffron-500)"
            strokeWidth={2.5}
            strokeLinecap="round"
            strokeLinejoin="round"
            points={points.map((pt, i) => `${xFor(i)},${yFor(pt.overallScore)}`).join(' ')}
          />
        )}
        {points.map((pt, i) => {
          const x = xFor(i);
          const y = yFor(pt.overallScore);
          return (
            <g key={pt.id}>
              <circle cx={x} cy={y} r={4.5} fill="var(--color-saffron-500)" stroke="var(--color-page)" strokeWidth={2} />
              <text x={x} y={y - 10} textAnchor="middle" fill="var(--color-slate-900)" fontSize={11} fontWeight={600}>
                {pt.overallScore}
              </text>
              {i % labelEvery === 0 && (
                <text x={x} y={H - 18} textAnchor="middle" fill="var(--color-slate-500)" fontSize={10}>
                  #{totalSessions - (points.length - 1 - i)}
                </text>
              )}
            </g>
          );
        })}
      </svg>
    </div>
  );
}
