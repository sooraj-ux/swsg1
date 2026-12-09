import { ChangeEvent, useRef, useState } from 'react';
import { ArrowDownRight, ArrowUpRight, Download, Play, Trash2, Upload } from 'lucide-react';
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

  return (
    <div className="space-y-6">
      <div className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-6">
        <div className="pb-4 sm:pb-5 border-b border-slate-100">
          <div className="space-y-1">
            <h1 className="font-display text-2xl font-semibold text-slate-900">
              My Progress
            </h1>
            <p className="text-sm text-slate-600 max-w-2xl">
              Each lesson gets a score out of 100 for how close and how steady your notes were.
            </p>
          </div>

        </div>

        {/* Empty State */}
        {sessions.length === 0 ? (
          <div className="py-12 text-center space-y-4 max-w-md mx-auto">
            <h2 className="font-display text-xl font-semibold text-slate-900">
              Nothing here yet
            </h2>
            <p className="text-sm text-slate-600">
              Finish your first lesson and your score will appear here. Over time you'll see a chart of how much you're improving, and which notes need a little more practice.
            </p>
            <button
              type="button"
              onClick={onStartPractice}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold rounded-lg bg-blue-700 text-white hover:bg-blue-800 transition-colors"
            >
              <Play className="w-4 h-4" aria-hidden="true" />
              <span>Start a lesson</span>
            </button>
          </div>
        ) : (
          <>
            {/* Summary tiles: short labels so two fit side by side on a phone */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-4 pb-5 border-b border-slate-100">
              <Tile
                label="Latest score"
                value={`${analytics.latestScore}`}
                unit="/100"
                note={`Best ${analytics.bestScore} · average ${analytics.averageScore}`}
              />
              <Tile
                label="Recent change"
                value={
                  analytics.improvementDelta === null
                    ? '—'
                    : `${analytics.improvementDelta >= 0 ? '+' : '−'}${Math.abs(analytics.improvementDelta)}`
                }
                unit={analytics.improvementDelta === null ? undefined : 'pts'}
                tone={
                  analytics.improvementDelta === null
                    ? 'plain'
                    : analytics.improvementDelta >= 0
                      ? 'up'
                      : 'down'
                }
                note={
                  analytics.improvementDelta === null
                    ? 'Sing 2 lessons to see this'
                    : 'Compared with earlier lessons'
                }
              />
              <Tile
                label="Steadiness"
                value={`${analytics.avgStability}%`}
                note="How still you held notes"
              />
              <Tile
                label="Swaras above 80"
                value={`${analytics.swarasAbove80}`}
                unit={`/${analytics.swaraMastery.length}`}
                note={`${analytics.totalNotesSung} notes sung`}
              />
            </div>

            {/* Score Over Time SVG Chart */}
            <div className="space-y-3">
              <div>
                <h2 className="font-display text-lg font-semibold text-slate-900">
                  Your scores over time
                </h2>
                {chartPoints.length >= MIN_TREND_SESSIONS && (
                  <p className="text-xs text-slate-500">Last {chartPoints.length} lessons, out of 100</p>
                )}
              </div>

              {chartPoints.length < MIN_TREND_SESSIONS ? (
                <div className="w-full rounded-lg border border-dashed border-slate-300 bg-slate-50 px-4 py-8 text-center space-y-1">
                  <p className="text-sm font-medium text-slate-800">
                    Sing {MIN_TREND_SESSIONS} lessons to see your progress trend.
                  </p>
                  <p className="text-xs text-slate-500">
                    {MIN_TREND_SESSIONS - chartPoints.length} more to go. Each lesson you finish adds a point here.
                  </p>
                </div>
              ) : (
              <ScoreChart points={chartPoints} totalSessions={sessions.length} compact={compact} />
              )}
            </div>

            {/* Per-Swara Mastery Breakdown */}
            <div className="space-y-3">
              <div>
                <h2 className="font-display text-lg font-semibold text-slate-900">
                  How each swara is going
                </h2>
                <p className="text-xs text-slate-500">Tap a swara to practise it in Free Sing</p>
              </div>

              <div className="grid grid-cols-4 lg:grid-cols-8 gap-2 sm:gap-2.5">
                {analytics.swaraMastery.map((item) => {
                  const hasData = item.avgScore !== null;
                  return (
                    <button
                      key={item.swaraId}
                      type="button"
                      onClick={() => onPracticeSwaraInLab(item.swaraId)}
                      aria-label={`${item.label}: ${hasData ? `${item.avgScore} out of 100` : 'not sung yet'}. Practise in Free Sing.`}
                      className="text-left p-2.5 sm:p-3 rounded-lg border border-slate-200 hover:border-blue-600 hover:bg-blue-50/40 transition-colors space-y-1.5"
                    >
                      <div className="flex items-baseline justify-between gap-1">
                        <span className="font-display text-sm sm:text-base font-semibold text-slate-900">
                          {item.label}
                        </span>
                        <span className="hidden sm:inline text-xs text-slate-400">{item.swarasthana}</span>
                      </div>

                      <div className="font-display tabular-nums text-xl font-semibold text-slate-900 leading-none">
                        {hasData ? `${item.avgScore}` : '—'}
                      </div>

                      <div className="w-full h-1.5 rounded-full bg-slate-100 overflow-hidden">
                        <div
                          className={`h-full rounded-full ${
                            !hasData
                              ? 'bg-slate-200'
                              : item.avgScore! >= 85
                                ? 'bg-emerald-600'
                                : item.avgScore! >= 70
                                  ? 'bg-blue-600'
                                  : 'bg-amber-500'
                          }`}
                          style={{ width: `${hasData ? item.avgScore : 0}%` }}
                        />
                      </div>

                      <div className="hidden sm:block text-[11px] tabular-nums text-slate-500">
                        {hasData
                          ? `±${item.avgCents}¢ · sung ${item.attempts}×`
                          : 'Not sung yet'}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Recent Session Log */}
            <div className="space-y-3">
              <h2 className="font-display text-lg font-semibold text-slate-900">
                Recent lessons
              </h2>
              <ul className="sm:hidden divide-y divide-slate-100">
                {sessions.slice(0, 12).map((session) => (
                  <li key={session.id} className="flex items-center justify-between gap-3 py-2.5">
                    <span className="min-w-0">
                      <span className="block text-sm font-medium text-slate-900 truncate">
                        {session.exerciseTitle}
                      </span>
                      <span className="block text-xs text-slate-500">
                        {formatSessionDate(session.timestamp)} · Sa {session.shrutiLabel}
                      </span>
                    </span>
                    <span className="shrink-0 font-display text-lg font-semibold tabular-nums text-slate-900">
                      {session.overallScore}
                      <span className="text-xs font-normal text-slate-500">/100</span>
                    </span>
                  </li>
                ))}
              </ul>
              <div className="hidden sm:block overflow-x-auto">
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 text-xs font-medium text-slate-500">
                      <th className="py-2.5 pr-4">Date</th>
                      <th className="py-2.5 px-3">Lesson</th>
                      <th className="py-2.5 px-3">Sa and difficulty</th>
                      <th className="py-2.5 px-3 text-right">Closeness</th>
                      <th className="py-2.5 px-3 text-right">Steadiness</th>
                      <th className="py-2.5 pl-3 text-right">Score</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {sessions.slice(0, 12).map((session) => (
                      <tr key={session.id} className="hover:bg-slate-50/70">
                        <td className="py-3 pr-4 text-xs text-slate-500 whitespace-nowrap">
                          {formatSessionDate(session.timestamp)}
                        </td>
                        <td className="py-3 px-3 font-medium text-slate-900 whitespace-nowrap">
                          {session.exerciseTitle}
                        </td>
                        <td className="py-3 px-3 font-mono text-xs text-slate-600 whitespace-nowrap">
                          {session.shrutiLabel} (±{session.toleranceCents}¢)
                        </td>
                        <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-700 whitespace-nowrap">
                          ±{Math.round(session.avgAbsCents)}¢
                        </td>
                        <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-700 whitespace-nowrap">
                          {session.stabilityScore}%
                        </td>
                        <td className="py-3 pl-3 text-right font-mono tabular-nums font-semibold text-slate-900 whitespace-nowrap">
                          {session.overallScore} / 100
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </>
        )}
      </div>

      {/* Backup: move progress between devices */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-3">
        <div className="space-y-1">
          <h2 className="font-display text-lg font-semibold text-slate-900">Your saved progress</h2>
          <p className="text-sm text-slate-600">
            It&apos;s saved only on this device. To move it, save a backup file, send it to yourself
            (email, WhatsApp, Drive…) and load it on the other device. Loading adds to what&apos;s
            there; nothing is deleted.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={onExportBackup}
            disabled={sessions.length === 0}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium rounded-full bg-slate-900 text-white hover:bg-slate-800 disabled:opacity-40 disabled:cursor-not-allowed"
          >
            <Download className="w-4 h-4" aria-hidden="true" />
            Save backup file
          </button>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium rounded-full border border-slate-200 text-slate-700 hover:bg-slate-50"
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
        {sessions.length > 0 && (
            <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-slate-100">
              {confirmClear ? (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      onClearHistory();
                      setConfirmClear(false);
                    }}
                    className="px-3 py-1.5 text-xs font-medium rounded-lg bg-red-600 text-white hover:bg-red-700 whitespace-nowrap"
                  >
                    Yes, clear it
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmClear(false)}
                    className="px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 whitespace-nowrap"
                  >
                    Cancel
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmClear(true)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 text-slate-600 hover:text-red-700 hover:border-red-200 transition-colors whitespace-nowrap"
                >
                  <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Clear history</span>
                </button>
              )}
            </div>
          )}
        {backupNote && (
          <p role="status" className={`text-sm ${backupNote.ok ? 'text-emerald-700' : 'text-red-700'}`}>
            {backupNote.message}
          </p>
        )}
      </div>
    </div>
  );
}

function Tile({
  label,
  value,
  unit,
  note,
  tone = 'plain',
}: {
  label: string;
  value: string;
  unit?: string;
  note: string;
  tone?: 'plain' | 'up' | 'down';
}) {
  const color =
    tone === 'up' ? 'text-emerald-700' : tone === 'down' ? 'text-amber-700' : 'text-slate-900';
  const Arrow = tone === 'up' ? ArrowUpRight : tone === 'down' ? ArrowDownRight : null;
  return (
    <div className="min-w-0 p-3 sm:p-4 rounded-xl bg-slate-50 border border-slate-200/80">
      <div className="text-xs text-slate-500 truncate">{label}</div>
      <div className={`mt-1 flex items-baseline gap-1 whitespace-nowrap ${color}`}>
        {Arrow && <Arrow className="w-4 h-4 shrink-0 self-center" aria-hidden="true" />}
        <span className="font-display tabular-nums text-2xl sm:text-3xl font-semibold leading-none">
          {value}
        </span>
        {unit && <span className="text-xs sm:text-sm opacity-70">{unit}</span>}
      </div>
      <div className="mt-1.5 text-[11px] sm:text-xs leading-snug text-slate-500">{note}</div>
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
    <div className="w-full rounded-lg border border-slate-200 bg-slate-50 p-2 sm:p-4">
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
            stroke="var(--color-blue-700)"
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
              <circle cx={x} cy={y} r={4.5} fill="var(--color-blue-700)" stroke="var(--color-white)" strokeWidth={2} />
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
