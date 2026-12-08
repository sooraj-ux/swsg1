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
}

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
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-slate-100">
          <div className="space-y-1">
            <h1 className="font-display text-2xl font-semibold text-slate-900">
              My Progress
            </h1>
            <p className="text-sm text-slate-600 max-w-2xl">
              Each lesson you finish gets a score out of 100, based on how close you were to each note and how steadily you held it. Higher is better.
            </p>
          </div>

          {sessions.length > 0 && (
            <div className="flex items-center gap-2 shrink-0">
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
                    Confirm Reset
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
                  <span>Reset History</span>
                </button>
              )}
            </div>
          )}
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
            {/* 4-Column Real Score Summary Row */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 pb-5 border-b border-slate-100">
              <div className="p-4 rounded-lg bg-slate-50 border border-slate-200/80">
                <div className="text-xs text-slate-500">Latest Score</div>
                <div className="mt-1 flex items-baseline gap-2">
                  <span className="font-mono tabular-nums text-2xl font-semibold text-slate-900">
                    {analytics.latestScore}
                  </span>
                  <span className="text-xs font-mono text-slate-500">/ 100</span>
                </div>
                <div className="mt-1 text-xs text-slate-500 font-mono tabular-nums">
                  Best: {analytics.bestScore} · Avg: {analytics.averageScore}
                </div>
              </div>

              <div className="p-4 rounded-lg bg-slate-50 border border-slate-200/80">
                <div className="text-xs text-slate-500">Improvement Trend</div>
                <div className="mt-1 flex items-center gap-1.5">
                  {analytics.improvementDelta === null ? (
                    <span className="font-mono tabular-nums text-2xl font-semibold text-slate-700">
                      —
                    </span>
                  ) : analytics.improvementDelta >= 0 ? (
                    <>
                      <ArrowUpRight className="w-5 h-5 text-emerald-600 shrink-0" aria-hidden="true" />
                      <span className="font-mono tabular-nums text-2xl font-semibold text-emerald-700">
                        +{analytics.improvementDelta} pts
                      </span>
                    </>
                  ) : (
                    <>
                      <ArrowDownRight className="w-5 h-5 text-amber-600 shrink-0" aria-hidden="true" />
                      <span className="font-mono tabular-nums text-2xl font-semibold text-amber-700">
                        {analytics.improvementDelta} pts
                      </span>
                    </>
                  )}
                </div>
                <div className="mt-1 text-xs text-slate-500">
                  {analytics.improvementDelta === null
                    ? 'Complete 2+ sessions to track trend'
                    : 'Recent vs earlier sessions'}
                </div>
              </div>

              <div className="p-4 rounded-lg bg-slate-50 border border-slate-200/80">
                <div className="text-xs text-slate-500">Average steadiness</div>
                <div className="mt-1 flex items-baseline gap-1">
                  <span className="font-mono tabular-nums text-2xl font-semibold text-slate-900">
                    {analytics.avgStability}%
                  </span>
                </div>
                <div className="mt-1 text-xs text-slate-500">
                  Steadiness inside target corridor
                </div>
              </div>

              <div className="p-4 rounded-lg bg-slate-50 border border-slate-200/80">
                <div className="text-xs text-slate-500">Notes Mastered</div>
                <div className="mt-1 font-mono tabular-nums text-2xl font-semibold text-slate-900">
                  {analytics.totalNotesMastered}
                </div>
                <div className="mt-1 text-xs text-slate-500 font-mono tabular-nums">
                  Across {analytics.totalSessions}{' '}
                  {analytics.totalSessions === 1 ? 'session' : 'sessions'}
                </div>
              </div>
            </div>

            {/* Score Over Time SVG Chart */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-lg font-semibold text-slate-900">
                  Score Progression
                </h2>
                <span className="text-xs text-slate-500">
                  Last {chartPoints.length}{' '}
                  {chartPoints.length === 1 ? 'session' : 'sessions'} (0–100 scale)
                </span>
              </div>

              <div className="w-full overflow-x-auto rounded-lg border border-slate-200 bg-slate-50 p-4">
                <svg
                  viewBox="0 0 640 190"
                  className="w-full h-44 min-w-[300px]"
                  role="img"
                  aria-label="Line chart of vocal pitch scores over completed sessions"
                >
                  {/* Reference horizontal score lines */}
                  {[100, 80, 60, 40].map((val) => {
                    const y = 20 + ((100 - val) / 60) * 130;
                    return (
                      <g key={val}>
                        <line
                          x1={42}
                          y1={y}
                          x2={620}
                          y2={y}
                          stroke="#D4C5B0"
                          strokeDasharray={val === 100 ? undefined : '4 4'}
                          strokeWidth={1}
                        />
                        <text
                          x={34}
                          y={y + 4}
                          textAnchor="end"
                          fill="#806E61"
                          fontSize={10}
                          fontFamily="IBM Plex Mono, monospace"
                        >
                          {val}
                        </text>
                      </g>
                    );
                  })}

                  {/* Polyline connecting sessions */}
                  {chartPoints.length > 1 && (
                    <polyline
                      fill="none"
                      stroke="#8B2C22"
                      strokeWidth={2.5}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      points={chartPoints
                        .map((pt, i) => {
                          const x =
                            56 + (i / (chartPoints.length - 1)) * (604 - 56);
                          const clamped = Math.max(40, Math.min(100, pt.overallScore));
                          const y = 20 + ((100 - clamped) / 60) * 130;
                          return `${x},${y}`;
                        })
                        .join(' ')}
                    />
                  )}

                  {/* Data point circles + score labels */}
                  {chartPoints.map((pt, i) => {
                    const x =
                      chartPoints.length === 1
                        ? 330
                        : 56 + (i / (chartPoints.length - 1)) * (604 - 56);
                    const clamped = Math.max(40, Math.min(100, pt.overallScore));
                    const y = 20 + ((100 - clamped) / 60) * 130;

                    return (
                      <g key={pt.id}>
                        <circle
                          cx={x}
                          cy={y}
                          r={4.5}
                          fill="#8B2C22"
                          stroke="#FFFCF6"
                          strokeWidth={2}
                        />
                        <text
                          x={x}
                          y={y - 10}
                          textAnchor="middle"
                          fill="#1A1220"
                          fontSize={10}
                          fontWeight={600}
                          fontFamily="IBM Plex Mono, monospace"
                        >
                          {pt.overallScore}
                        </text>
                        <text
                          x={x}
                          y={174}
                          textAnchor="middle"
                          fill="#806E61"
                          fontSize={9.5}
                          fontFamily="IBM Plex Mono, monospace"
                        >
                          #{sessions.length - (chartPoints.length - 1 - i)}
                        </text>
                      </g>
                    );
                  })}
                </svg>
              </div>
            </div>

            {/* Per-Swara Mastery Breakdown */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-lg font-semibold text-slate-900">
                  Accuracy by Swara
                </h2>
                <span className="text-xs text-slate-500">
                  Tap any Swara to drill it in Pitch Lab
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2.5">
                {analytics.swaraMastery.map((item) => {
                  const hasData = item.avgScore !== null;
                  return (
                    <button
                      key={item.swaraId}
                      type="button"
                      onClick={() => onPracticeSwaraInLab(item.swaraId)}
                      className="text-left p-3 rounded-lg border border-slate-200 hover:border-blue-600 hover:bg-blue-50/40 transition-colors space-y-1.5"
                    >
                      <div className="flex items-baseline justify-between">
                        <span className="font-display text-base font-semibold text-slate-900">
                          {item.label}
                        </span>
                        <span className="text-xs text-slate-400">{item.swarasthana}</span>
                      </div>

                      <div className="font-mono tabular-nums text-lg font-semibold text-slate-900">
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

                      <div className="text-[11px] font-mono tabular-nums text-slate-500">
                        {hasData
                          ? `±${item.avgCents}¢ · ${item.attempts}×`
                          : 'Not practiced'}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Recent Session Log */}
            <div className="space-y-3">
              <h2 className="font-display text-lg font-semibold text-slate-900">
                Recent Sessions
              </h2>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 text-xs font-medium text-slate-500">
                      <th className="py-2.5 pr-4">Date</th>
                      <th className="py-2.5 px-3">Lesson</th>
                      <th className="py-2.5 px-3">Scale (Sa)</th>
                      <th className="py-2.5 px-3 text-right">Avg. Error</th>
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
          <h2 className="font-display text-lg font-semibold text-slate-900">Move to another device</h2>
          <p className="text-sm text-slate-600">
            Your progress is saved only in this browser. To continue on your phone or laptop, save a
            backup file here, send it to yourself (email, WhatsApp, Drive…), then load it on the other
            device. Loading adds the lessons to what&apos;s already there; nothing is deleted.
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
        {backupNote && (
          <p role="status" className={`text-sm ${backupNote.ok ? 'text-emerald-700' : 'text-red-700'}`}>
            {backupNote.message}
          </p>
        )}
      </div>
    </div>
  );
}
