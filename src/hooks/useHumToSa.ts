import { useCallback, useEffect, useRef, useState } from 'react';
import { centsDifference, findClosestShrutiOption } from '../data/sargam';
import { ShrutiOption } from '../types/music';

/** How long a steady hum must last before Sa is picked from it. */
export const HUM_HOLD_MS = 1500;

/**
 * Listens for a steady hum (within ±60 cents for 1.5 s) and picks the Sa
 * closest to it. Used by the walkthrough and the "Find my Sa" button.
 */
export function useHumToSa(
  active: boolean,
  liveFrequency: number | null,
  liveTimestamp: number,
  onFound: (sa: ShrutiOption) => void
) {
  const [progress, setProgress] = useState(0);
  const [found, setFound] = useState<ShrutiOption | null>(null);
  const samplesRef = useRef<Array<{ t: number; f: number }>>([]);

  useEffect(() => {
    if (!active || found) return;
    const now = performance.now();
    if (!liveFrequency) {
      samplesRef.current = [];
      setProgress(0);
      return;
    }
    const samples = samplesRef.current;
    samples.push({ t: now, f: liveFrequency });
    // Restart if the voice jumps more than ~60 cents away from where the hum began.
    if (Math.abs(centsDifference(liveFrequency, samples[0].f)) > 60) {
      samplesRef.current = [{ t: now, f: liveFrequency }];
      setProgress(0);
      return;
    }
    const elapsed = now - samples[0].t;
    setProgress(Math.min(1, elapsed / HUM_HOLD_MS));
    if (elapsed >= HUM_HOLD_MS) {
      const sorted = samples.map((s) => s.f).sort((a, b) => a - b);
      const median = sorted[Math.floor(sorted.length / 2)];
      const match = findClosestShrutiOption(median);
      setFound(match);
      onFound(match);
    }
  }, [active, found, liveFrequency, liveTimestamp, onFound]);

  const reset = useCallback(() => {
    samplesRef.current = [];
    setProgress(0);
    setFound(null);
  }, []);

  return { progress, found, setFound, reset };
}
