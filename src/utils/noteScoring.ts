/**
 * Scores one sung note from every voiced frame captured while the learner
 * was singing it (not only the in-tune frames, which would hide mistakes).
 *
 * Metrics (see the Swasignal roadmap):
 * - Accuracy:      mean |cents| from the target, after skipping the attack
 * - Steadiness:    standard deviation of the pitch (wobble), in cents
 * - Time in band:  % of frames within the tolerance band
 * - Settling time: from first sound until the pitch locks into the band
 * - Drift:         slow sag or climb over the hold, in cents per second
 */

export interface NoteFrame {
  /** Time in milliseconds (performance.now()). */
  t: number;
  /** Signed distance from the target swara, in cents. */
  cents: number;
}

export interface NoteAnalysis {
  /** Mean absolute error in cents (each frame capped at 100). */
  avgAbsCents: number;
  /** Mean signed error: negative = flat (low), positive = sharp (high). */
  meanSignedCents: number;
  /** Standard deviation of the pitch in cents. */
  wobbleCents: number;
  /** Share of frames inside the tolerance band, 0-100. */
  timeInBandPct: number;
  /** Milliseconds from first sound to locking into the band; null if it never locked. */
  settlingMs: number | null;
  /** Cents per second over the hold; null when the hold is too short to tell. */
  driftCentsPerSec: number | null;
  accuracyScore: number;
  stabilityScore: number;
  overallScore: number;
}

/** The first moments of a note are the attack: the voice is still finding the pitch. */
export const ATTACK_MS = 300;
/** The pitch counts as "locked" once it stays in the band this long. */
const LOCK_MS = 250;
/** Errors beyond a semitone count as a semitone, so one octave slip can't swamp the average. */
const MAX_COUNTED_CENTS = 100;
/** Drift needs at least this much steady singing to mean anything. */
const MIN_DRIFT_SPAN_MS = 800;

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/** 100 at ≤5¢ average error, falling to 0 at 50¢ (half a semitone). */
export function accuracyScoreFromCents(avgAbsCents: number): number {
  return Math.round(clamp(100 - Math.max(0, avgAbsCents - 5) * (100 / 45), 0, 100));
}

/** 100 at ≤4¢ wobble, falling to 0 at 34¢. */
export function stabilityScoreFromWobble(wobbleCents: number): number {
  return Math.round(clamp(100 - Math.max(0, wobbleCents - 4) * (100 / 30), 0, 100));
}

export function combineScores(accuracy: number, stability: number, timeInBandPct: number): number {
  return Math.round(0.4 * accuracy + 0.3 * stability + 0.3 * timeInBandPct);
}

function findSettlingMs(frames: NoteFrame[], toleranceCents: number): number | null {
  const onset = frames[0].t;
  for (let i = 0; i < frames.length; i++) {
    if (Math.abs(frames[i].cents) > toleranceCents) continue;
    const start = frames[i].t;
    let held = true;
    for (let j = i + 1; j < frames.length && frames[j].t <= start + LOCK_MS; j++) {
      if (Math.abs(frames[j].cents) > toleranceCents) {
        held = false;
        break;
      }
    }
    // Staying in the band until the note ends also counts as locked.
    if (held) {
      return Math.round(start - onset);
    }
  }
  return null;
}

/** Least-squares slope of cents over time, in cents per second. */
function slopeCentsPerSec(frames: NoteFrame[]): number | null {
  const n = frames.length;
  if (n < 3 || frames[n - 1].t - frames[0].t < MIN_DRIFT_SPAN_MS) return null;
  const t0 = frames[0].t;
  let sx = 0;
  let sy = 0;
  let sxx = 0;
  let sxy = 0;
  for (const f of frames) {
    const x = (f.t - t0) / 1000;
    const y = clamp(f.cents, -MAX_COUNTED_CENTS, MAX_COUNTED_CENTS);
    sx += x;
    sy += y;
    sxx += x * x;
    sxy += x * y;
  }
  const denom = n * sxx - sx * sx;
  if (denom === 0) return null;
  return (n * sxy - sx * sy) / denom;
}

export function analyzeNote(frames: NoteFrame[], toleranceCents: number): NoteAnalysis {
  if (frames.length === 0) {
    return {
      avgAbsCents: 0,
      meanSignedCents: 0,
      wobbleCents: 0,
      timeInBandPct: 0,
      settlingMs: null,
      driftCentsPerSec: null,
      accuracyScore: 0,
      stabilityScore: 0,
      overallScore: 0,
    };
  }

  const sorted = [...frames].sort((a, b) => a.t - b.t);
  const onset = sorted[0].t;

  // Skip the attack, unless that would leave almost nothing to judge.
  const afterAttack = sorted.filter((f) => f.t >= onset + ATTACK_MS);
  const window = afterAttack.length >= 5 ? afterAttack : sorted;

  const capped = window.map((f) => clamp(f.cents, -MAX_COUNTED_CENTS, MAX_COUNTED_CENTS));
  const n = capped.length;
  const meanSignedCents = capped.reduce((a, b) => a + b, 0) / n;
  const avgAbsCents = capped.reduce((a, b) => a + Math.abs(b), 0) / n;
  const wobbleCents = Math.sqrt(
    capped.reduce((sum, v) => sum + (v - meanSignedCents) ** 2, 0) / n
  );
  const inBand = window.filter((f) => Math.abs(f.cents) <= toleranceCents).length;
  const timeInBandPct = Math.round((100 * inBand) / n);

  const accuracyScore = accuracyScoreFromCents(avgAbsCents);
  const stabilityScore = stabilityScoreFromWobble(wobbleCents);

  return {
    avgAbsCents,
    meanSignedCents,
    wobbleCents,
    timeInBandPct,
    settlingMs: findSettlingMs(sorted, toleranceCents),
    driftCentsPerSec: slopeCentsPerSec(window),
    accuracyScore,
    stabilityScore,
    overallScore: combineScores(accuracyScore, stabilityScore, timeInBandPct),
  };
}

// ---------------------------------------------------------------------------
// Hold timer: how long the learner has stayed on the note
// ---------------------------------------------------------------------------

export interface HoldState {
  /** Seconds counted towards the hold so far. */
  elapsed: number;
  /** How long the voice has currently been outside the band, in seconds. */
  outFor: number;
}

/** Dips shorter than this don't cost anything on Easy (a breath, a consonant). */
export const EASY_DIP_GRACE_SEC = 0.25;
/** Rate at which the hold drains while the voice is outside the band. */
export const HOLD_DRAIN_RATE = 0.45;
/** On Easy, longer dips drain more gently. */
export const EASY_HOLD_DRAIN_RATE = 0.5 * HOLD_DRAIN_RATE;

/**
 * Advances the hold timer by one frame.
 * - In tune: the hold grows.
 * - Out of tune (or silent) on Easy: the first 250 ms only pause the hold;
 *   after that it drains at half the normal speed.
 * - Out of tune on Medium and Hard: the hold drains straight away, as before.
 */
export function advanceHold(
  prev: HoldState,
  inTune: boolean,
  dtSec: number,
  forgiving: boolean
): HoldState {
  if (inTune) return { elapsed: prev.elapsed + dtSec, outFor: 0 };
  const outFor = prev.outFor + dtSec;
  if (forgiving) {
    if (outFor <= EASY_DIP_GRACE_SEC) return { elapsed: prev.elapsed, outFor };
    return { elapsed: Math.max(0, prev.elapsed - dtSec * EASY_HOLD_DRAIN_RATE), outFor };
  }
  return { elapsed: Math.max(0, prev.elapsed - dtSec * HOLD_DRAIN_RATE), outFor };
}
