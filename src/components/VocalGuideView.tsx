import { useRef, useState } from 'react';
import { Play, Volume2 } from 'lucide-react';
import { ShrutiOption, SwaraNote } from '../types/music';

interface VocalGuideViewProps {
  currentShruti: ShrutiOption;
  onQuickSetLowShruti: () => void;
  onStartWarmup: () => void;
  scale: SwaraNote[];
  onPlaySwaraTone: (swara: SwaraNote) => void;
  onOpenWalkthrough: () => void;
  /** Opens the hum-to-find-Sa helper. */
  onOpenFindSa: () => void;
}

const BASICS = [
  {
    q: 'What are swaras?',
    a: 'Swaras are the seven notes of Carnatic music: Sa, Ri, Ga, Ma, Pa, Da, Ni. They are like Do, Re, Mi, Fa, So, La, Ti in Western music. After Ni comes Sa again, one step higher (upper Sa). SwaraLine starts with raga Mayamalavagowla, the scale every Carnatic beginner learns first.',
  },
  {
    q: 'What is Sa?',
    a: 'Sa is your home note. Every other note is measured from it. There is no single “correct” Sa: you choose one that suits your voice, and SwaraLine can find it for you.',
  },
  {
    q: 'What does “in tune” mean?',
    a: 'Every note has an exact pitch, how high or low it sounds. Being in tune means your voice hits that pitch. On screen, that is when your line sits between the two gold lines and turns green.',
  },
  {
    q: 'Higher and lower?',
    a: 'Higher means a thinner, brighter sound (like a bird). Lower means a deeper, heavier sound (like a big drum). If you are told “a little higher”, slide your voice up gently, the way your voice rises when you ask a question.',
  },
];

const HIGH_PITCH_TECHNIQUES = [
  {
    number: '1',
    title: 'Let your jaw drop, don’t smile wide',
    doCue:
      'Let your jaw hang loose, about two fingers of space between your teeth, on high notes like Pa, Da, Ni and upper Sa.',
    avoidCue:
      'A wide smile tightens your throat, so high notes come out strained or a little low.',
  },
  {
    number: '2',
    title: 'Keep your chin level',
    doCue:
      'Look straight ahead with a relaxed neck. Picture the high note floating out in front of you, not above you.',
    avoidCue:
      'Lifting your chin to reach a high note tightens your neck and makes the note harder to reach.',
  },
  {
    number: '3',
    title: 'Yawn gently to open your throat',
    doCue:
      'Start a small yawn and notice the space that opens at the back of your mouth. Keep that open feeling as you go up.',
    avoidCue:
      'If that space closes, the sound gets pinched or nasal and stops short of the high notes.',
  },
  {
    number: '4',
    title: 'Let your tongue rest',
    doCue:
      'Rest the tip of your tongue lightly behind your bottom front teeth, so the sound has a clear path out.',
    avoidCue:
      'Pulling your tongue back makes the line on screen wobble or drop.',
  },
  {
    number: '5',
    title: 'Breathe steadily, don’t push',
    doCue:
      'Breathe in low, into your belly, and let the air out slowly and evenly. Sing “Aaa” rather than “Eee” on high notes.',
    avoidCue:
      'Singing louder to force a high note makes the voice crack and jump above the gold lines.',
  },
];

const STEADY_LINE_TIPS = [
  {
    step: '1. Hear the note in your head first',
    detail:
      'While the note plays, imagine singing it before you open your mouth. Then you land on the note straight away instead of sliding up to it.',
  },
  {
    step: '2. Stretch the vowel',
    detail:
      'Say the start of the note (“S” in Sa, “G” in Ga) quickly, then hold a long open “Aaa”. The app follows vowels best, so a long “Aaa” draws a smooth line.',
  },
  {
    step: '3. Lean on the drone',
    detail:
      'Turn on the background drone (the tanpura). Its steady hum gives your ear something to match, so you can feel when your voice settles in tune.',
  },
];

export function VocalGuideView({
  currentShruti,
  onQuickSetLowShruti,
  onStartWarmup,
  scale,
  onPlaySwaraTone,
  onOpenWalkthrough,
  onOpenFindSa,
}: VocalGuideViewProps) {
  const [playingId, setPlayingId] = useState<string | null>(null);
  const timersRef = useRef<number[]>([]);

  const playOne = (swara: SwaraNote) => {
    onPlaySwaraTone(swara);
    setPlayingId(swara.id);
    timersRef.current.push(window.setTimeout(() => setPlayingId(null), 1200));
  };

  const playAll = () => {
    timersRef.current.forEach((t) => window.clearTimeout(t));
    timersRef.current = scale.map((swara, i) =>
      window.setTimeout(() => {
        onPlaySwaraTone(swara);
        setPlayingId(swara.id);
      }, i * 750)
    );
    timersRef.current.push(window.setTimeout(() => setPlayingId(null), scale.length * 750 + 600));
  };

  return (
    <div className="space-y-6">
      {/* Section 0: Music basics for complete beginners */}
      <section className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="space-y-1">
            <h1 className="font-display text-2xl font-semibold text-slate-900">
              Music basics in two minutes
            </h1>
            <p className="text-sm text-slate-600 max-w-2xl">
              Never learned music? Start here. Tap a note to hear it.
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenWalkthrough}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-full border border-slate-200 text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0 self-start sm:self-auto"
          >
            Replay the walkthrough
          </button>
        </div>

        <div className="space-y-3">
          <div className="grid grid-cols-4 sm:grid-cols-8 gap-2">
            {scale.map((swara) => (
              <button
                key={swara.id}
                type="button"
                onClick={() => playOne(swara)}
                className={`flex flex-col items-center py-3 rounded-xl border transition-all ${
                  playingId === swara.id
                    ? 'bg-saffron-300/40 border-saffron-500 scale-105'
                    : 'bg-white border-slate-200 hover:bg-slate-50'
                }`}
              >
                <span className="font-display text-2xl text-blue-700 leading-none">{swara.swarasthana}</span>
                <span className="text-sm font-semibold text-slate-900 mt-1">{swara.label}</span>
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={playAll}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold rounded-full bg-saffron-400 text-slate-950 hover:bg-saffron-300"
          >
            <Volume2 className="w-4 h-4" aria-hidden="true" />
            Hear all notes, Sa to high Sa
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {BASICS.map((item) => (
            <div key={item.q} className="p-4 rounded-xl bg-slate-50 border border-slate-200/80">
              <h2 className="text-sm font-semibold text-slate-900">{item.q}</h2>
              <p className="text-sm text-slate-600 leading-relaxed mt-1">{item.a}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Section 1: Mouth, Jaw & Breath Technique for Higher Notes */}
      <section className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-4 border-b border-slate-100">
          <div className="space-y-1">
            <h2 className="font-display text-2xl font-semibold text-slate-900">
              How to sing higher notes comfortably
            </h2>
            <p className="text-sm text-slate-600 max-w-2xl">
              High notes come from a relaxed, open mouth and steady breath, not from squeezing your throat. Try these five things while you watch your line on screen.
            </p>
          </div>
          <button
            type="button"
            onClick={onStartWarmup}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-lg bg-blue-700 text-white hover:bg-blue-800 whitespace-nowrap shrink-0"
          >
            <Play className="w-4 h-4" aria-hidden="true" />
            <span>Try lesson 1</span>
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {HIGH_PITCH_TECHNIQUES.map((tip) => (
            <article
              key={tip.number}
              className="p-4 rounded-lg bg-slate-50 border border-slate-200/80 space-y-2.5"
            >
              <h2 className="text-sm font-semibold text-slate-900">
                {tip.number}. {tip.title}
              </h2>
              <p className="text-sm text-slate-700 leading-relaxed">
                <span className="font-semibold text-emerald-700">Try: </span>
                {tip.doCue}
              </p>
              <p className="text-xs text-slate-500 leading-relaxed">
                <span className="font-semibold text-slate-700">Avoid: </span>
                {tip.avoidCue}
              </p>
            </article>
          ))}
        </div>
      </section>

      {/* Section 2: Explaining "Sing Higher" & Picking Your Right Sa Scale */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-4">
          <h2 className="font-display text-xl font-semibold text-slate-900">
            What does &ldquo;A little higher&rdquo; mean?
          </h2>
          <p className="text-sm text-slate-600 leading-relaxed">
            When the app says <strong>&ldquo;A little higher&rdquo;</strong>, your voice is just below the gold lines. Slide your voice up gently, the way it rises when you ask a question.
          </p>
          <p className="text-sm text-slate-600 leading-relaxed">
            If you keep hearing it on every note, your Sa may be set too high for your voice (it is now{' '}
            <span className="font-medium text-slate-900">
              {currentShruti.label}, {currentShruti.frequency.toFixed(0)} Hz
            </span>
            ). Deeper voices are usually comfortable with <strong>Sa at C3 or D3</strong>; higher voices often like <strong>G3, A3 or C4</strong>.
          </p>
          <div className="pt-1 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={onQuickSetLowShruti}
              className="px-4 py-2 text-xs font-semibold rounded-lg border border-slate-300 text-slate-900 hover:bg-slate-50 whitespace-nowrap"
            >
              Use a lower Sa (C3)
            </button>
            <button
              type="button"
              onClick={onOpenFindSa}
              className="px-4 py-2 text-xs font-semibold rounded-lg bg-saffron-400 text-slate-950 hover:bg-saffron-300 whitespace-nowrap"
            >
              Find my Sa
            </button>
          </div>
        </section>

        {/* Section 3: Holding Steady Between the Two Lines */}
        <section className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-4">
          <h2 className="font-display text-xl font-semibold text-slate-900">
            Holding steady between the gold lines
          </h2>
          <div className="space-y-3">
            {STEADY_LINE_TIPS.map((item) => (
              <div key={item.step} className="space-y-0.5">
                <h3 className="text-sm font-semibold text-slate-900">{item.step}</h3>
                <p className="text-sm text-slate-600 leading-relaxed">{item.detail}</p>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
