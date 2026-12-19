import { useSyncExternalStore } from 'react';
import { SwaraId } from '../types/music';

/**
 * Optional second set of swara letters, shown beside "Sa Ri Ga…".
 * Carnatic is taught in many languages; seeing the letters you grew up
 * with makes the notes feel familiar.
 */
export type SwaraScript = 'latin' | 'tamil' | 'devanagari' | 'kannada' | 'telugu';

export const SWARA_SCRIPTS: Array<{ id: SwaraScript; label: string; sample: string }> = [
  { id: 'latin', label: 'Sa Ri Ga only', sample: 'Sa Ri Ga' },
  { id: 'tamil', label: 'Tamil', sample: 'ஸ ரி க' },
  { id: 'devanagari', label: 'Devanagari', sample: 'स रि ग' },
  { id: 'kannada', label: 'Kannada', sample: 'ಸ ರಿ ಗ' },
  { id: 'telugu', label: 'Telugu', sample: 'స రి గ' },
];

const LETTERS: Record<Exclude<SwaraScript, 'latin'>, Record<Exclude<SwaraId, 'SaHigh'>, string>> = {
  tamil: { Sa: 'ஸ', Ri: 'ரி', Ga: 'க', Ma: 'ம', Pa: 'ப', Da: 'த', Ni: 'நி' },
  devanagari: { Sa: 'स', Ri: 'रि', Ga: 'ग', Ma: 'म', Pa: 'प', Da: 'ध', Ni: 'नि' },
  kannada: { Sa: 'ಸ', Ri: 'ರಿ', Ga: 'ಗ', Ma: 'ಮ', Pa: 'ಪ', Da: 'ದ', Ni: 'ನಿ' },
  telugu: { Sa: 'స', Ri: 'రి', Ga: 'గ', Ma: 'మ', Pa: 'ప', Da: 'ద', Ni: 'ని' },
};

/**
 * The swara in the chosen script, or null for "Sa Ri Ga only".
 * `upper` is true for upper Sa, which is written with a dot above.
 */
export function scriptLetter(
  id: SwaraId,
  script: SwaraScript
): { text: string; upper: boolean } | null {
  if (script === 'latin') return null;
  const base = id === 'SaHigh' ? 'Sa' : id;
  return { text: LETTERS[script][base], upper: id === 'SaHigh' };
}

const STORAGE_KEY = 'swaraline.script';
const listeners = new Set<() => void>();

function read(): SwaraScript {
  try {
    const v = localStorage.getItem(STORAGE_KEY);
    return SWARA_SCRIPTS.some((s) => s.id === v) ? (v as SwaraScript) : 'latin';
  } catch {
    return 'latin';
  }
}

let current: SwaraScript = read();

export function setSwaraScript(script: SwaraScript) {
  current = script;
  try {
    localStorage.setItem(STORAGE_KEY, script);
  } catch {
    // Storage unavailable: the choice lasts for this visit only.
  }
  listeners.forEach((l) => l());
}

/** Read outside React (the pitch canvas draws every frame). */
export function getSwaraScript(): SwaraScript {
  return current;
}

export function useSwaraScript(): SwaraScript {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    () => current
  );
}
