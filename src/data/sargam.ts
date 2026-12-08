import {
  PracticeExercise,
  ShrutiOption,
  SwaraDefinition,
  SwaraId,
  SwaraNote,
  TolerancePreset,
  TuningSystem,
} from '../types/music';

const WESTERN_NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];

export const SWARA_DEFINITIONS: SwaraDefinition[] = [
  {
    id: 'Sa',
    label: 'Sa',
    devanagari: 'सा',
    fullName: 'Shadja',
    semitonesFromSa: 0,
    justRatio: 1,
    ratioLabel: '1:1',
    westernInterval: 'Unison (1)',
  },
  {
    id: 'Re',
    label: 'Re',
    devanagari: 'रे',
    fullName: 'Shuddha Rishabha',
    semitonesFromSa: 2,
    justRatio: 9 / 8,
    ratioLabel: '9:8',
    westernInterval: 'Major 2nd',
  },
  {
    id: 'Ga',
    label: 'Ga',
    devanagari: 'ग',
    fullName: 'Shuddha Gandhara',
    semitonesFromSa: 4,
    justRatio: 5 / 4,
    ratioLabel: '5:4',
    westernInterval: 'Major 3rd',
  },
  {
    id: 'Ma',
    label: 'Ma',
    devanagari: 'म',
    fullName: 'Shuddha Madhyama',
    semitonesFromSa: 5,
    justRatio: 4 / 3,
    ratioLabel: '4:3',
    westernInterval: 'Perfect 4th',
  },
  {
    id: 'Pa',
    label: 'Pa',
    devanagari: 'प',
    fullName: 'Panchama',
    semitonesFromSa: 7,
    justRatio: 3 / 2,
    ratioLabel: '3:2',
    westernInterval: 'Perfect 5th',
  },
  {
    id: 'Dha',
    label: 'Dha',
    devanagari: 'ध',
    fullName: 'Shuddha Dhaivata',
    semitonesFromSa: 9,
    justRatio: 5 / 3,
    ratioLabel: '5:3',
    westernInterval: 'Major 6th',
  },
  {
    id: 'Ni',
    label: 'Ni',
    devanagari: 'नि',
    fullName: 'Shuddha Nishada',
    semitonesFromSa: 11,
    justRatio: 15 / 8,
    ratioLabel: '15:8',
    westernInterval: 'Major 7th',
  },
  {
    id: 'SaHigh',
    label: 'Ṡa',
    devanagari: 'सां',
    fullName: 'Taar Shadja',
    semitonesFromSa: 12,
    justRatio: 2,
    ratioLabel: '2:1',
    westernInterval: 'Octave (8)',
  },
];

/** MIDI range offered for Sa: A2 (45) up to C4 (60), every semitone. */
const SHRUTI_MIN_MIDI = 45;
const SHRUTI_MAX_MIDI = 60;

/** Carnatic "kattai" number for each pitch class (C = 1, C# = 1.5, D = 2 ...). */
const KATTAI_BY_PITCH_CLASS = ['1', '1½', '2', '2½', '3', '4', '4½', '5', '5½', '6', '6½', '7'];

function vocalRangeHintFor(midi: number): string {
  if (midi <= 46) return 'Very deep voice';
  if (midi <= 49) return 'Deep voice (many men)';
  if (midi <= 52) return 'Low-medium voice (most men)';
  if (midi <= 54) return 'Medium voice';
  if (midi <= 56) return 'Medium-high voice (many women)';
  if (midi <= 58) return 'High voice (most women)';
  return 'Very high voice';
}

function shortLabelFor(midi: number): string {
  if (midi <= 46) return 'Deepest';
  if (midi <= 49) return 'Deep';
  if (midi <= 52) return 'Low';
  if (midi <= 54) return 'Medium';
  if (midi <= 56) return 'Mid-high';
  if (midi <= 58) return 'High';
  return 'Highest';
}

function makeShruti(midi: number): ShrutiOption {
  const name = midiToWesternName(midi);
  return {
    id: name,
    label: name,
    westernNote: name,
    frequency: 440 * Math.pow(2, (midi - 69) / 12),
    midiNote: midi,
    vocalRangeHint: vocalRangeHintFor(midi),
  };
}

/**
 * Every semitone from A2 to C4, so the Sa can match any voice to within
 * half a semitone (the old list had gaps of up to three semitones).
 */
export const SHRUTI_OPTIONS: ShrutiOption[] = Array.from(
  { length: SHRUTI_MAX_MIDI - SHRUTI_MIN_MIDI + 1 },
  (_, i) => makeShruti(SHRUTI_MIN_MIDI + i)
);

/** D3 (146.8 Hz): a comfortable starting point for most beginners. */
export const DEFAULT_SHRUTI: ShrutiOption =
  SHRUTI_OPTIONS.find((o) => o.id === 'D3') ?? SHRUTI_OPTIONS[0];

/** Short plain-language word describing how deep or high a Sa is. */
export function shrutiShortLabel(opt: ShrutiOption): string {
  return shortLabelFor(opt.midiNote);
}

/** The Carnatic kattai number for a Sa, e.g. D -> "2", F# -> "4½". */
export function shrutiKattai(opt: ShrutiOption): string {
  return KATTAI_BY_PITCH_CLASS[((opt.midiNote % 12) + 12) % 12];
}

/** The Sa one semitone above (+1) or below (-1), or null at the ends of the range. */
export function stepShruti(opt: ShrutiOption, direction: 1 | -1): ShrutiOption | null {
  const idx = SHRUTI_OPTIONS.findIndex((o) => o.id === opt.id);
  const next = SHRUTI_OPTIONS[idx + direction];
  return next ?? null;
}

const SHRUTI_STORAGE_KEY = 'swaraline.shruti';

/** The Sa saved from the last visit, or the default. */
export function loadSavedShruti(): ShrutiOption {
  try {
    const id = window.localStorage.getItem(SHRUTI_STORAGE_KEY);
    return SHRUTI_OPTIONS.find((o) => o.id === id) ?? DEFAULT_SHRUTI;
  } catch {
    return DEFAULT_SHRUTI;
  }
}

export function saveShruti(opt: ShrutiOption): void {
  try {
    window.localStorage.setItem(SHRUTI_STORAGE_KEY, opt.id);
  } catch {
    // Storage can be unavailable (private mode); the choice just won't persist.
  }
}

export const TOLERANCE_PRESETS: TolerancePreset[] = [
  {
    id: 'relaxed',
    label: 'Easy',
    cents: 40,
    description: 'Lines far apart. Best when you are just starting.',
  },
  {
    id: 'standard',
    label: 'Medium',
    cents: 25,
    description: 'A good everyday challenge.',
  },
  {
    id: 'strict',
    label: 'Hard',
    cents: 15,
    description: 'Lines close together, for very precise singing.',
  },
];

export const PRACTICE_EXERCISES: PracticeExercise[] = [
  {
    id: 'sa-re-ga-ma',
    number: '01',
    title: 'First steps: Sa Re Ga Ma',
    subtitle: 'Your first four notes, going up one at a time',
    difficulty: 'Beginner',
    steps: ['Sa', 'Re', 'Ga', 'Ma'],
  },
  {
    id: 'full-aaroh',
    number: '02',
    title: 'The full scale',
    subtitle: 'All eight notes, from Sa up to high Sa (Aaroh)',
    difficulty: 'Beginner',
    steps: ['Sa', 'Re', 'Ga', 'Ma', 'Pa', 'Dha', 'Ni', 'SaHigh'],
  },
  {
    id: 'aaroh-avroh',
    number: '03',
    title: 'Up and back down',
    subtitle: 'Climb to high Sa, then come back down (Aaroh & Avroh)',
    difficulty: 'Intermediate',
    steps: [
      'Sa',
      'Re',
      'Ga',
      'Ma',
      'Pa',
      'Dha',
      'Ni',
      'SaHigh',
      'Ni',
      'Dha',
      'Pa',
      'Ma',
      'Ga',
      'Re',
      'Sa',
    ],
  },
  {
    id: 'alankar-triplets',
    number: '04',
    title: 'Little patterns',
    subtitle: 'Groups of three: Sa Re Ga, Re Ga Ma, Ga Ma Pa (Alankar)',
    difficulty: 'Intermediate',
    steps: ['Sa', 'Re', 'Ga', 'Re', 'Ga', 'Ma', 'Ga', 'Ma', 'Pa', 'Ma', 'Pa', 'Dha'],
  },
  {
    id: 'swara-sadhana',
    number: '05',
    title: 'Steady anchors',
    subtitle: 'Hold the strongest notes: Sa, Pa and high Sa',
    difficulty: 'Steady Hold',
    steps: ['Sa', 'Pa', 'SaHigh', 'Pa', 'Sa'],
  },
];

/** Plain-language difficulty shown to learners. */
export function difficultyLabel(d: PracticeExercise['difficulty']): string {
  return d === 'Beginner' ? 'Easy' : d === 'Intermediate' ? 'Medium' : 'Breath control';
}

export function midiToWesternName(midi: number): string {
  const rounded = Math.round(midi);
  const noteName = WESTERN_NOTE_NAMES[((rounded % 12) + 12) % 12];
  const octave = Math.floor(rounded / 12) - 1;
  return `${noteName}${octave}`;
}

export function frequencyToWesternName(freq: number): string {
  const midi = 69 + 12 * Math.log2(freq / 440);
  return midiToWesternName(midi);
}

export function frequencyToSemitonesFromBase(freq: number, baseFreq: number): number {
  return 12 * Math.log2(freq / baseFreq);
}

export function centsDifference(detectedFreq: number, targetFreq: number): number {
  return 1200 * Math.log2(detectedFreq / targetFreq);
}

export function buildSargamScale(
  shruti: ShrutiOption,
  tuning: TuningSystem = 'equal'
): SwaraNote[] {
  return SWARA_DEFINITIONS.map((def) => {
    const frequency =
      tuning === 'just'
        ? shruti.frequency * def.justRatio
        : shruti.frequency * Math.pow(2, def.semitonesFromSa / 12);

    const exactSemitoneOffset = frequencyToSemitonesFromBase(frequency, shruti.frequency);

    return {
      id: def.id,
      label: def.label,
      devanagari: def.devanagari,
      fullName: def.fullName,
      semitonesFromSa: exactSemitoneOffset,
      frequency,
      westernName: midiToWesternName(shruti.midiNote + def.semitonesFromSa),
      ratioLabel: def.ratioLabel,
      westernInterval: def.westernInterval,
    };
  });
}

export function getSwaraById(scale: SwaraNote[], id: SwaraId): SwaraNote {
  return scale.find((s) => s.id === id) ?? scale[0];
}

export function findNearestSwara(
  freq: number,
  scale: SwaraNote[]
): { swara: SwaraNote; cents: number } {
  let nearest = scale[0];
  let bestAbsCents = Infinity;
  let bestCents = 0;

  for (const swara of scale) {
    const cents = centsDifference(freq, swara.frequency);
    const absCents = Math.abs(cents);
    if (absCents < bestAbsCents) {
      bestAbsCents = absCents;
      bestCents = cents;
      nearest = swara;
    }
  }

  return { swara: nearest, cents: bestCents };
}

export function findClosestShrutiOption(freq: number): ShrutiOption {
  let best = SHRUTI_OPTIONS[0];
  let minDiff = Infinity;
  for (const opt of SHRUTI_OPTIONS) {
    const diff = Math.abs(centsDifference(freq, opt.frequency));
    if (diff < minDiff) {
      minDiff = diff;
      best = opt;
    }
  }
  return best;
}

export function detectOctaveMismatch(
  detectedFreq: number,
  targetFreq: number
): 'octave_low' | 'octave_high' | null {
  const lowCents = Math.abs(centsDifference(detectedFreq, targetFreq / 2));
  if (lowCents < 85) return 'octave_low';

  const highCents = Math.abs(centsDifference(detectedFreq, targetFreq * 2));
  if (highCents < 85) return 'octave_high';

  return null;
}
