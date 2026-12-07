import {
  PracticeExercise,
  ShrutiOption,
  SwaraDefinition,
  SwaraId,
  SwaraNote,
  TolerancePreset,
  TuningSystem,
} from '../types/music';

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

export const SHRUTI_OPTIONS: ShrutiOption[] = [
  {
    id: 'A2',
    label: 'A2',
    westernNote: 'A2',
    frequency: 110.0,
    midiNote: 45,
    vocalRangeHint: 'Deep Voice · Bass',
  },
  {
    id: 'C3',
    label: 'C3',
    westernNote: 'C3',
    frequency: 130.81,
    midiNote: 48,
    vocalRangeHint: 'Low Voice · Baritone',
  },
  {
    id: 'D3',
    label: 'D3',
    westernNote: 'D3',
    frequency: 146.83,
    midiNote: 50,
    vocalRangeHint: 'Low-Mid · Baritone / Tenor',
  },
  {
    id: 'E3',
    label: 'E3',
    westernNote: 'E3',
    frequency: 164.81,
    midiNote: 52,
    vocalRangeHint: 'Mid-Low · Tenor',
  },
  {
    id: 'G3',
    label: 'G3',
    westernNote: 'G3',
    frequency: 196.0,
    midiNote: 55,
    vocalRangeHint: 'Mid Voice · Tenor / Alto',
  },
  {
    id: 'A3',
    label: 'A3',
    westernNote: 'A3',
    frequency: 220.0,
    midiNote: 57,
    vocalRangeHint: 'Mid-High · Alto / Mezzo',
  },
  {
    id: 'C4',
    label: 'C4',
    westernNote: 'C4',
    frequency: 261.63,
    midiNote: 60,
    vocalRangeHint: 'High Voice · Soprano (Middle C)',
  },
];

export const TOLERANCE_PRESETS: TolerancePreset[] = [
  {
    id: 'relaxed',
    label: 'Relaxed (±40¢)',
    cents: 40,
    description: 'Wider corridor for early vocal ear-training',
  },
  {
    id: 'standard',
    label: 'Standard (±25¢)',
    cents: 25,
    description: 'Balanced studio pitch target band',
  },
  {
    id: 'strict',
    label: 'Precise (±15¢)',
    cents: 15,
    description: 'Tight intonation lines for fine pitch control',
  },
];

export const PRACTICE_EXERCISES: PracticeExercise[] = [
  {
    id: 'sa-re-ga-ma',
    number: '01',
    title: 'Sa – Re – Ga – Ma',
    subtitle: 'Four foundational ascending Swaras',
    difficulty: 'Beginner',
    steps: ['Sa', 'Re', 'Ga', 'Ma'],
  },
  {
    id: 'full-aaroh',
    number: '02',
    title: 'Full Aaroh (Octave)',
    subtitle: 'Complete ascending scale from Sa to Ṡa',
    difficulty: 'Beginner',
    steps: ['Sa', 'Re', 'Ga', 'Ma', 'Pa', 'Dha', 'Ni', 'SaHigh'],
  },
  {
    id: 'aaroh-avroh',
    number: '03',
    title: 'Aaroh & Avroh',
    subtitle: 'Ascend to Taar Sa and return smoothly',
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
    title: 'Alankar Step Pattern',
    subtitle: 'Sa Re Ga · Re Ga Ma · Ga Ma Pa melodic turns',
    difficulty: 'Intermediate',
    steps: ['Sa', 'Re', 'Ga', 'Re', 'Ga', 'Ma', 'Ga', 'Ma', 'Pa', 'Ma', 'Pa', 'Dha'],
  },
  {
    id: 'swara-sadhana',
    number: '05',
    title: 'Swara Sadhana Pillars',
    subtitle: 'Anchor your voice on tonic, fifth, and octave',
    difficulty: 'Steady Hold',
    steps: ['Sa', 'Pa', 'SaHigh', 'Pa', 'Sa'],
  },
];

const WESTERN_NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];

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
