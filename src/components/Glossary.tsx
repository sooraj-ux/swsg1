import { Fragment, ReactNode, useEffect, useId, useRef, useState } from 'react';

/**
 * Plain-language meanings for every music word the app uses. Any of these
 * words in lesson text gets a dotted underline; tapping it shows one line.
 */
export const GLOSSARY: Record<string, { term: string; meaning: string }> = {
  shruti: {
    term: 'Shruti',
    meaning: 'The pitch you pick as your home note, Sa. Every other note is measured from it, so choose one that is easy for your voice.',
  },
  swara: {
    term: 'Swara',
    meaning: 'A note. Carnatic music has seven: Sa Ri Ga Ma Pa Da Ni.',
  },
  swaras: {
    term: 'Swaras',
    meaning: 'Notes. Carnatic music has seven: Sa Ri Ga Ma Pa Da Ni.',
  },
  swarasthana: {
    term: 'Swarasthana',
    meaning: 'The exact position of a note. Ri can sit in three places, for example; R₁ is the lowest of them.',
  },
  tanpura: {
    term: 'Tanpura',
    meaning: 'A string instrument that hums Sa and Pa all the time. It gives your ear a steady home to sing against.',
  },
  drone: {
    term: 'Drone',
    meaning: 'A sound that keeps playing underneath, here the tanpura humming Sa and Pa.',
  },
  arohanam: {
    term: 'Arohanam',
    meaning: 'Going up the notes of a raga, from Sa to upper Sa.',
  },
  avarohanam: {
    term: 'Avarohanam',
    meaning: 'Coming back down the notes of a raga, from upper Sa to Sa.',
  },
  varisai: {
    term: 'Varisai',
    meaning: 'A set exercise pattern. Beginners learn them in a fixed order.',
  },
  'sarali varisai': {
    term: 'Sarali varisai',
    meaning: 'The first set of exercises every Carnatic student sings: simple patterns up and down the scale.',
  },
  'upper sa': {
    term: 'Upper Sa',
    meaning: 'The Sa one step above Ni, the same note as Sa but higher. It is written Ṡa, with a dot on top.',
  },
  raga: {
    term: 'Raga',
    meaning: 'A set of notes plus rules for moving between them. Each raga has its own mood.',
  },
  mayamalavagowla: {
    term: 'Mayamalavagowla',
    meaning: 'The raga beginners start with. All the first exercises are in it.',
  },
  tala: {
    term: 'Tala',
    meaning: 'The rhythm cycle, kept by clapping and counting on your fingers.',
  },
  gamaka: {
    term: 'Gamaka',
    meaning: 'A way of moving on or between notes: a slide, a shake or a quick touch. Gamakas give each raga its character.',
  },
  cents: {
    term: 'Cents',
    meaning: 'A small unit of pitch. 100 cents is the gap between two neighbouring piano keys.',
  },
  kattai: {
    term: 'Kattai',
    meaning: 'The traditional way to name a shruti. 1 kattai is C, 1½ is C♯, 2 is D, and so on.',
  },
  akaara: {
    term: 'Akaara',
    meaning: 'Singing on an open “aa” sound. It keeps the throat relaxed and the note steady.',
  },
  breath: {
    term: 'Breath control',
    meaning: 'Letting the air out slowly and evenly, so a long note stays at the same pitch to the end.',
  },
};

/** A word you can tap to see what it means. */
export function Term({ id, children }: { id: string; children?: ReactNode }) {
  const entry = GLOSSARY[id.toLowerCase()];
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLSpanElement>(null);
  const popId = useId();

  useEffect(() => {
    if (!open) return;
    const close = (e: PointerEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('pointerdown', close);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', close);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  if (!entry) return <>{children}</>;
  return (
    <span ref={ref} className="relative inline">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={popId}
        onClick={(e) => {
          e.stopPropagation();
          setOpen((v) => !v);
        }}
        className="glossary-term inline p-0 m-0 bg-transparent border-0 font-inherit text-inherit focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-saffron-400 rounded-sm"
      >
        {children ?? entry.term}
      </button>
      {open && (
        <span
          id={popId}
          role="note"
          className="theme-ink absolute z-50 left-0 top-full mt-1.5 block w-64 max-w-[80vw] p-3 rounded-lg bg-slate-900 text-slate-50 text-sm leading-snug font-normal normal-case tracking-normal text-left shadow-xl"
        >
          <strong className="block mb-0.5 text-saffron-300 font-semibold">{entry.term}</strong>
          {entry.meaning}
        </span>
      )}
    </span>
  );
}

// Longest first, so "sarali varisai" wins over "varisai".
const KEYS = Object.keys(GLOSSARY).sort((a, b) => b.length - a.length);
const PATTERN = new RegExp(`\\b(${KEYS.map((k) => k.replace(/ /g, '\\s+')).join('|')})\\b`, 'gi');

/**
 * Text with every music word made tappable (each word once per block, so a
 * sentence doesn't fill up with underlines).
 */
export function GlossaryText({ text }: { text: string }) {
  const seen = new Set<string>();
  const parts: ReactNode[] = [];
  let last = 0;
  for (const m of text.matchAll(PATTERN)) {
    const key = m[0].toLowerCase().replace(/\s+/g, ' ');
    const at = m.index ?? 0;
    if (seen.has(key) || !GLOSSARY[key]) continue;
    seen.add(key);
    if (at > last) parts.push(text.slice(last, at));
    parts.push(
      <Term key={`${key}-${at}`} id={key}>
        {m[0]}
      </Term>
    );
    last = at + m[0].length;
  }
  if (last < text.length) parts.push(text.slice(last));
  return (
    <>
      {parts.map((p, i) => (
        <Fragment key={i}>{p}</Fragment>
      ))}
    </>
  );
}
