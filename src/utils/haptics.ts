import { useSyncExternalStore } from 'react';

/**
 * Optional short buzz when your voice lands on the note (phones only).
 * Off by default: on some phones the microphone can hear the buzz.
 */
const STORAGE_KEY = 'swaraline.buzz';
const listeners = new Set<() => void>();

export const canVibrate = typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function';

let enabled = (() => {
  try {
    return localStorage.getItem(STORAGE_KEY) === '1';
  } catch {
    return false;
  }
})();

export function setBuzzEnabled(on: boolean) {
  enabled = on;
  try {
    localStorage.setItem(STORAGE_KEY, on ? '1' : '0');
  } catch {
    // Storage unavailable: the choice lasts for this visit only.
  }
  listeners.forEach((l) => l());
}

export function useBuzzEnabled(): boolean {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    () => enabled
  );
}

let lastBuzz = 0;
/** One short tap, at most every 1.5 seconds. */
export function buzzOnNote() {
  if (!enabled || !canVibrate) return;
  const now = performance.now();
  if (now - lastBuzz < 1500) return;
  lastBuzz = now;
  try {
    navigator.vibrate(18);
  } catch {
    // Some browsers block vibration without a recent tap; nothing to do.
  }
}
