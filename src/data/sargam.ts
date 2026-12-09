import {
  PracticeExercise,
  ShrutiOption,
  SwaraDefinition,
  SwaraId,
  SwaraNote,
  TolerancePreset,
  TolerancePresetId,
  TuningSystem,
} from '../types/music';

const WESTERN_NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];

/**
 * The seven swaras of raga Mayamalavagowla (melakarta 15), the raga every
 * Carnatic beginner starts with. Each swara is labelled with its
 * swarasthana (R₁ = Shuddha Rishabham, G₃ = Antara Gandharam, ...).
 */
export const SWARA_DEFINITIONS: SwaraDefinition[] = [
  {
    id: 'Sa',
    label: 'Sa',
    swarasthana: 'S',
    fullName: 'Shadjam',
    semitonesFromSa: 0,
    justRatio: 1,
    ratioLabel: '1:1',
    westernInterval: 'Unison (1)',
  },
  {
    id: 'Ri',
    label: 'Ri',
    swarasthana: 'R₁',
    fullName: 'Shuddha Rishabham',
    semitonesFromSa: 1,
    justRatio: 16 / 15,
    ratioLabel: '16:15',
    westernInterval: 'Minor 2nd',
  },
  {
    id: 'Ga',
    label: 'Ga',
    swarasthana: 'G₃',
    fullName: 'Antara Gandharam',
    semitonesFromSa: 4,
    justRatio: 5 / 4,
    ratioLabel: '5:4',
    westernInterval: 'Major 3rd',
  },
  {
    id: 'Ma',
    label: 'Ma',
    swarasthana: 'M₁',
    fullName: 'Shuddha Madhyamam',
    semitonesFromSa: 5,
    justRatio: 4 / 3,
    ratioLabel: '4:3',
    westernInterval: 'Perfect 4th',
  },
  {
    id: 'Pa',
    label: 'Pa',
    swarasthana: 'P',
    fullName: 'Panchamam',
    semitonesFromSa: 7,
    justRatio: 3 / 2,
    ratioLabel: '3:2',
    westernInterval: 'Perfect 5th',
  },
  {
    id: 'Da',
    label: 'Da',
    swarasthana: 'D₁',
    fullName: 'Shuddha Dhaivatam',
    semitonesFromSa: 8,
    justRatio: 8 / 5,
    ratioLabel: '8:5',
    westernInterval: 'Minor 6th',
  },
  {
    id: 'Ni',
    label: 'Ni',
    swarasthana: 'N₃',
    fullName: 'Kakali Nishadam',
    semitonesFromSa: 11,
    justRatio: 15 / 8,
    ratioLabel: '15:8',
    westernInterval: 'Major 7th',
  },
  {
    id: 'SaHigh',
    label: 'Ṡa',
    swarasthana: 'Ṡ',
    fullName: 'Tara Shadjam',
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

// Lessons follow the traditional Carnatic order, all in raga Mayamalavagowla.
// Fixed notes (Sa, Pa) come first so the ear has anchors before the moving notes.
// Ṡa (SaHigh) is upper Sa. Lesson ids from v0.1 are kept where the content is the
// same, so old scores still count towards completion.
const R1_TIP = 'Try humming “Mmm” or singing “Aaa” if “Ri” feels tight.';

export const PRACTICE_EXERCISES: PracticeExercise[] = [
  {
    id: 'meet-sa',
    order: 1,
    title: 'Meet your Sa',
    subtitle: 'Your home note, three times. The note keeps playing softly until you find it.',
    difficulty: 'easy',
    toleranceCents: 40,
    mode: 'standard',
    singAlongDefault: true,
    unlockThreshold: 70,
    steps: ['Sa', 'Sa', 'Sa'],
    countLabel: '3 holds',
    contextTips: {
      Sa: 'Sing a long, easy “Saaa”. If the line is far away, hum along with the soft note until it turns green.',
    },
  },
  {
    id: 'swara-sadhana',
    order: 2,
    title: 'Steady anchors',
    subtitle: 'Breath control · Sa, Pa and upper Sa, the notes that never move',
    difficulty: 'easy',
    toleranceCents: 40,
    mode: 'standard',
    singAlongDefault: true,
    unlockThreshold: 70,
    steps: ['Sa', 'Pa', 'SaHigh', 'Pa', 'Sa'],
    countLabel: '5 notes',
    contextTips: {
      Pa: 'Pa never moves in any raga. Lock it in and it will anchor every other note.',
      SaHigh: 'Upper Sa is the same note as Sa, one step higher. Open your mouth a little taller, not wider.',
    },
  },
  {
    id: 'sa-ri-ga-ma',
    order: 3,
    title: 'First four notes',
    subtitle: 'Sa Ri Ga Ma: a small step up to Ri, then a wider jump to Ga',
    difficulty: 'easy',
    toleranceCents: 40,
    mode: 'standard',
    singAlongDefault: true,
    unlockThreshold: 70,
    steps: ['Sa', 'Ri', 'Ga', 'Ma'],
    countLabel: '4 notes',
    contextTips: {
      Ri: R1_TIP,
      Ga: 'Ga is a wider jump from Ri than Ri was from Sa. Hear it in your head first.',
    },
  },
  {
    id: 'connected-pairs',
    order: 4,
    title: 'Connected pairs',
    subtitle: 'Smooth transitions · two notes in one breath, no pause between them',
    difficulty: 'easy',
    toleranceCents: 40,
    holdSeconds: 1.0,
    mode: 'connected_pairs',
    singAlongDefault: true,
    unlockThreshold: 70,
    steps: ['Sa', 'Ri', 'Ri', 'Ga', 'Ga', 'Ma', 'Ma', 'Pa'],
    countLabel: '4 pairs',
    contextTips: {
      Ri: R1_TIP,
    },
  },
  {
    id: 'arohanam',
    order: 5,
    title: 'Climbing to upper Sa',
    subtitle: 'All eight notes going up (arohanam)',
    difficulty: 'easy',
    toleranceCents: 40,
    mode: 'standard',
    singAlongDefault: true,
    unlockThreshold: 70,
    steps: ['Sa', 'Ri', 'Ga', 'Ma', 'Pa', 'Da', 'Ni', 'SaHigh'],
    countLabel: '8 notes',
    contextTips: {
      Ri: R1_TIP,
      Pa: 'Pa–Da–Ni–Sa has the exact same spacing as Sa–Ri–Ga–Ma. Sing it with the same shape.',
      Da: 'Pa–Da–Ni–Sa has the exact same spacing as Sa–Ri–Ga–Ma. Sing it with the same shape.',
      Ni: 'Pa–Da–Ni–Sa has the exact same spacing as Sa–Ri–Ga–Ma. Sing it with the same shape.',
      SaHigh: 'Pa–Da–Ni–Sa has the exact same spacing as Sa–Ri–Ga–Ma. Sing it with the same shape.',
    },
  },
  {
    id: 'sarali-1',
    order: 6,
    title: 'Sarali varisai 1',
    subtitle: 'Up to upper Sa and back down (arohanam and avarohanam)',
    difficulty: 'medium',
    toleranceCents: 25,
    mode: 'standard',
    singAlongDefault: false,
    unlockThreshold: 70,
    steps: [
      'Sa', 'Ri', 'Ga', 'Ma', 'Pa', 'Da', 'Ni', 'SaHigh',
      'SaHigh', 'Ni', 'Da', 'Pa', 'Ma', 'Ga', 'Ri', 'Sa',
    ],
    countLabel: '16 notes',
    contextTips: { Ri: R1_TIP },
    stepTips: {
      8: 'Coming down now. Keep your breath steady so the notes don’t sink flat.',
      9: 'Coming down now. Keep your breath steady so the notes don’t sink flat.',
      10: 'Coming down now. Keep your breath steady so the notes don’t sink flat.',
    },
  },
  {
    id: 'sarali-2',
    order: 7,
    title: 'Sarali varisai 2',
    subtitle: 'Your first pattern: Sa Ri, Sa Ri, then the full scale, and back',
    difficulty: 'medium',
    toleranceCents: 25,
    mode: 'standard',
    singAlongDefault: false,
    unlockThreshold: 70,
    steps: [
      'Sa', 'Ri', 'Sa', 'Ri', 'Sa', 'Ri', 'Ga', 'Ma', 'Pa', 'Da', 'Ni', 'SaHigh',
      'SaHigh', 'Ni', 'SaHigh', 'Ni', 'SaHigh', 'Ni', 'Da', 'Pa', 'Ma', 'Ga', 'Ri', 'Sa',
    ],
    countLabel: '24 notes',
    contextTips: {
      Ri: R1_TIP,
      Sa: 'Each time you come back to Sa, land on exactly the same note.',
    },
  },
  {
    id: 'graduation-1',
    order: 8,
    title: 'Stage 1 graduation',
    subtitle: 'Hold Sa, Pa and upper Sa for 5 seconds each. Pass on 3 different days.',
    difficulty: 'medium',
    toleranceCents: 20,
    holdSeconds: 5,
    mode: 'graduation',
    singAlongDefault: false,
    unlockThreshold: 70,
    steps: ['Sa', 'Pa', 'SaHigh'],
    countLabel: '3 long holds',
    contextTips: {
      Sa: 'Slow, steady breath. Stay inside the lines for the whole 5 seconds.',
      Pa: 'Slow, steady breath. Stay inside the lines for the whole 5 seconds.',
      SaHigh: 'Slow, steady breath. Stay inside the lines for the whole 5 seconds.',
    },
  },
];

/** Graduation rule: on each note, at least this much of the time inside the band. */
export const GRADUATION_MIN_TIME_IN_BAND = 80;
/** Graduation rule: number of separate calendar days the test must be passed. */
export const GRADUATION_DAYS_NEEDED = 3;

/** Plain-language difficulty shown to learners. */
export function difficultyLabel(d: PracticeExercise['difficulty']): string {
  return d === 'easy' ? 'Easy' : d === 'medium' ? 'Medium' : 'Hard';
}

/** The Easy / Medium / Hard setting that matches a lesson's difficulty badge. */
export function presetForDifficulty(d: PracticeExercise['difficulty']): TolerancePresetId {
  return d === 'easy' ? 'relaxed' : d === 'medium' ? 'standard' : 'strict';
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
      swarasthana: def.swarasthana,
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
