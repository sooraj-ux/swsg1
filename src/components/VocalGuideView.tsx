import { useRef, useState } from 'react';
import { Play, Volume2 } from 'lucide-react';
import { ChevronDown } from 'lucide-react';
import { PitchReading, ShrutiOption, SwaraNote, TuningSystem } from '../types/music';
import { SargamChartView } from './SargamChartView';
import { GlossaryText } from './Glossary';
import { SwaraGlyph } from './SwaraGlyph';

interface VocalGuideViewProps {
  currentShruti: ShrutiOption;
  onQuickSetLowShruti: () => void;
  onStartWarmup: () => void;
  scale: SwaraNote[];
  onPlaySwaraTone: (swara: SwaraNote) => void;
  onOpenWalkthrough: () => void;
  /** Opens the hum-to-find-Sa helper. */
  onOpenFindSa: () => void;
  /** For the frequency table under "For the curious". */
  onChangeShruti: (s: ShrutiOption) => void;
  tuning: TuningSystem;
  onChangeTuning: (t: TuningSystem) => void;
  liveReading: PitchReading;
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
    a: 'Every note has an exact pitch, how high or low it sounds. Being in tune means your voice hits that pitch. On screen, that is when your line sits on the glowing string and turns gold.',
  },
  {
    q: 'Higher and lower?',
    a: 'Higher means a thinner, brighter sound (like a bird). Lower means a deeper, heavier sound (like a big drum). If you are told “a little higher”, slide your voice up gently, the way your voice rises when you ask a question.',
  },
];

const HIGH_PITCH_TECHNIQUES = [
  {
    title: 'Let your jaw drop, don’t smile wide',
    doCue:
      'Let your jaw hang loose, about two fingers of space between your teeth, on high notes like Pa, Da, Ni and upper Sa.',
    avoidCue:
      'A wide smile tightens your throat, so high notes come out strained or a little low.',
  },
  {
    title: 'Keep your chin level',
    doCue:
      'Look straight ahead with a relaxed neck. Picture the high note floating out in front of you, not above you.',
    avoidCue:
      'Lifting your chin to reach a high note tightens your neck and makes the note harder to reach.',
  },
  {
    title: 'Yawn gently to open your throat',
    doCue:
      'Start a small yawn and notice the space that opens at the back of your mouth. Keep that open feeling as you go up.',
    avoidCue:
      'If that space closes, the sound gets pinched or nasal and stops short of the high notes.',
  },
  {
    title: 'Let your tongue rest',
    doCue:
      'Rest the tip of your tongue lightly behind your bottom front teeth, so the sound has a clear path out.',
    avoidCue:
      'Pulling your tongue back makes the line on screen wobble or drop.',
  },
  {
    title: 'Breathe steadily, don’t push',
    doCue:
      'Breathe in low, into your belly, and let the air out slowly and evenly. Sing “Aaa” rather than “Eee” on high notes.',
    avoidCue:
      'Singing louder to force a high note makes the voice crack and jump above the string.',
  },
];

const STEADY_LINE_TIPS = [
  {
    step: 'Hear the note in your head first',
    detail:
      'While the note plays, imagine singing it before you open your mouth. Then you land on the note straight away instead of sliding up to it.',
  },
  {
    step: 'Stretch the vowel',
    detail:
      'Say the start of the note (“S” in Sa, “G” in Ga) quickly, then hold a long open “Aaa”. The app follows vowels best, so a long “Aaa” draws a smooth line.',
  },
  {
    step: 'Lean on the drone',
    detail:
      'Turn on the tanpura drone. Its steady hum gives your ear something to match, so you can feel when your voice settles in tune.',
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
  onChangeShruti,
  tuning,
  onChangeTuning,
  liveReading,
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

  const sectionCls = 'space-y-5 max-w-3xl';
  const h2Cls = 'font-display text-2xl font-semibold text-slate-900 leading-tight';
  const bodyCls = 'text-base text-slate-700 leading-relaxed';

  return (
    <div className="space-y-14 pb-6">
      {/* Music basics: hear the notes, then four plain answers */}
      <section className={sectionCls}>
        <div className="space-y-2">
          <h1 className="font-display text-3xl font-semibold text-slate-900 leading-tight">
            Music basics in two minutes
          </h1>
          <p className={bodyCls}>Never learned music? Start here. Tap a note to hear it.</p>
        </div>

        <div className="grid grid-cols-4 sm:grid-cols-8 gap-2">
          {scale.map((swara) => (
            <button
              key={swara.id}
              type="button"
              onClick={() => playOne(swara)}
              aria-label={`Play ${swara.label}`}
              className={`flex flex-col items-center py-3 rounded-xl border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-saffron-400 ${
                playingId === swara.id
                  ? 'bg-saffron-400 border-saffron-400 text-slate-950'
                  : 'bg-white border-slate-200 text-slate-900 hover:bg-slate-50'
              }`}
            >
              <span className="font-display text-2xl font-semibold leading-none">{swara.label}</span>
              <span className="text-sm mt-1 opacity-75">
                <SwaraGlyph id={swara.id} className="mr-1" />
                {swara.swarasthana}
              </span>
            </button>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
          <button
            type="button"
            onClick={playAll}
            className="inline-flex items-center gap-2 px-5 py-2.5 text-base font-semibold rounded-full bg-saffron-400 text-slate-950 hover:bg-saffron-300"
          >
            <Volume2 className="w-4 h-4" aria-hidden="true" />
            Hear all eight notes
          </button>
          <button
            type="button"
            onClick={onOpenWalkthrough}
            className="text-base text-slate-600 hover:text-slate-900 underline-offset-4 hover:underline"
          >
            How the app works
          </button>
        </div>

        <dl className="grid grid-cols-1 md:grid-cols-2 gap-x-10 gap-y-6 pt-2">
          {BASICS.map((item) => (
            <div key={item.q}>
              <dt className="font-display text-lg font-semibold text-slate-900">{item.q}</dt>
              <dd className={`${bodyCls} mt-1`}>
                <GlossaryText text={item.a} />
              </dd>
            </div>
          ))}
        </dl>
      </section>

      {/* Higher notes: what to do, and what goes wrong if you don't */}
      <section className={sectionCls}>
        <div className="space-y-2">
          <h2 className={h2Cls}>How to sing higher notes comfortably</h2>
          <p className={bodyCls}>
            High notes come from a relaxed, open mouth and steady breath, not from squeezing your
            throat. Try these while you watch your line on screen.
          </p>
        </div>
        <ul className="space-y-6">
          {HIGH_PITCH_TECHNIQUES.map((tip) => (
            <li key={tip.title} className="border-l-2 border-brass-400 pl-4">
              <h3 className="font-display text-lg font-semibold text-slate-900">{tip.title}</h3>
              <p className={`${bodyCls} mt-1`}>{tip.doCue}</p>
              <p className="text-sm text-slate-500 leading-relaxed mt-1">{tip.avoidCue}</p>
            </li>
          ))}
        </ul>
        <button
          type="button"
          onClick={onStartWarmup}
          className="inline-flex items-center gap-2 px-5 py-2.5 text-base font-semibold rounded-full bg-blue-700 text-white hover:bg-blue-800"
        >
          <Play className="w-4 h-4" aria-hidden="true" />
          Start lesson 1
        </button>
      </section>

      {/* "A little higher", and whether Sa is set too high */}
      <section className={sectionCls}>
        <h2 className={h2Cls}>What does “A little higher” mean?</h2>
        <p className={bodyCls}>
          Your voice is just below the string. Slide it up gently, the way your voice rises when you
          ask a question.
        </p>
        <p className={bodyCls}>
          If you hear it on almost every note, your Sa may be too high for your voice. It is now{' '}
          <span className="font-semibold text-slate-900">{currentShruti.label}</span>. Deeper voices
          are usually comfortable with Sa at C3 or D3; higher voices often like G3, A3 or C4.
        </p>
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={onOpenFindSa}
            className="px-5 py-2.5 text-base font-semibold rounded-full bg-saffron-400 text-slate-950 hover:bg-saffron-300"
          >
            Find my Sa
          </button>
          <button
            type="button"
            onClick={onQuickSetLowShruti}
            className="px-5 py-2.5 text-base font-semibold rounded-full border border-slate-300 text-slate-900 hover:bg-slate-50"
          >
            Use a lower Sa (C3)
          </button>
        </div>
      </section>

      {/* Holding steady */}
      <section className={sectionCls}>
        <h2 className={h2Cls}>Holding steady on the string</h2>
        <ul className="space-y-5">
          {STEADY_LINE_TIPS.map((item) => (
            <li key={item.step}>
              <h3 className="font-display text-lg font-semibold text-slate-900">{item.step}</h3>
              <p className={`${bodyCls} mt-1`}>
                <GlossaryText text={item.detail} />
              </p>
            </li>
          ))}
        </ul>
      </section>

      {/* The numbers behind the notes, for those who want them */}
      <details className="group max-w-4xl">
        <summary className="cursor-pointer list-none inline-flex items-center gap-2 font-display text-2xl font-semibold text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-saffron-400 rounded">
          For the curious: the exact pitch of each note
          <ChevronDown className="w-5 h-5 text-slate-500 transition-transform group-open:rotate-180" aria-hidden="true" />
        </summary>
        <p className="text-base text-slate-600 mt-2 mb-4">
          Each swara&apos;s frequency, its Western note name and the gap from Sa. You don&apos;t need
          any of this to sing.
        </p>
        <SargamChartView
          scale={scale}
          shruti={currentShruti}
          onChangeShruti={onChangeShruti}
          tuning={tuning}
          onChangeTuning={onChangeTuning}
          onPlaySwaraTone={onPlaySwaraTone}
          liveReading={liveReading}
        />
      </details>
    </div>
  );
}
