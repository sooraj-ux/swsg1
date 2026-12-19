interface HoldRingProps {
  /** 0 to 1. */
  progress: number;
  /** Total time the ring represents, in seconds (shown in the middle). */
  totalSec: number;
  size?: number;
  label?: string;
}

/** A circular progress ring that fills while the learner holds a steady hum. */
export function HoldRing({ progress, totalSec, size = 72, label = 'Hum progress' }: HoldRingProps) {
  const stroke = 6;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const p = Math.max(0, Math.min(1, progress));
  const done = p >= 1;
  return (
    <div
      className="relative shrink-0"
      style={{ width: size, height: size }}
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(p * 100)}
    >
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--color-slate-200)" strokeWidth={stroke} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={done ? 'var(--color-saffron-500)' : 'var(--color-saffron-400)'}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - p)}
          style={{ transition: 'stroke-dashoffset 120ms linear' }}
        />
      </svg>
      <span className="absolute inset-0 grid place-items-center text-xs font-semibold tabular-nums text-slate-800">
        {(p * totalSec).toFixed(1)}s
      </span>
    </div>
  );
}
