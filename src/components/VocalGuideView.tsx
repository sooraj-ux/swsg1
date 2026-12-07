import { Play } from 'lucide-react';
import { ShrutiOption } from '../types/music';

interface VocalGuideViewProps {
  currentShruti: ShrutiOption;
  onQuickSetLowShruti: () => void;
  onStartWarmup: () => void;
}

const HIGH_PITCH_TECHNIQUES = [
  {
    number: '01',
    title: 'Drop Your Jaw Vertically (Do Not Smile Wide)',
    doCue:
      'Let your lower jaw hang down loosely — roughly two fingers of vertical space on upper notes like Pa, Dha, Ni, and Ṡa.',
    avoidCue:
      'Pulling the corners of your mouth wide horizontally tightens the throat and makes high notes sound strained or flat.',
  },
  {
    number: '02',
    title: 'Keep Your Chin Level',
    doCue:
      'Look straight ahead with a relaxed neck. Imagine the higher note floating forward toward the front of your eyes rather than reaching upward.',
    avoidCue:
      'Tilting your chin up when reaching for high notes stretches and squeezes the vocal cords, limiting your range.',
  },
  {
    number: '03',
    title: 'Lift the Soft Palate (The Pre-Yawn Space)',
    doCue:
      'Notice how the back roof of your mouth lifts gently right as a yawn begins. Keep that light open dome inside your mouth as pitch rises.',
    avoidCue:
      'Letting the back of the mouth collapse forces the sound into the nose or throat and caps your upper notes.',
  },
  {
    number: '04',
    title: 'Keep the Tongue Tip Relaxed Behind Lower Teeth',
    doCue:
      'Rest the tip of your tongue gently against the back of your bottom front teeth so the airway stays wide and clear.',
    avoidCue:
      'Pulling the tongue backward into your throat creates tension and causes the pitch line to wobble or drop sharp/flat.',
  },
  {
    number: '05',
    title: 'Round Your Vowels & Use Steady Breath',
    doCue:
      'Support from your lower ribs with calm, steady air speed — not extra volume. On high notes, slightly round "Aa" toward "Aw" and "Ee" toward "Ih".',
    avoidCue:
      'Pushing louder air from the chest to force a high note causes cracking and overshooting above the top horizontal line.',
  },
];

const STEADY_LINE_TIPS = [
  {
    step: '1. Hear It Inside First (Audiation)',
    detail:
      'During the Listen phase, silently hear the reference note in your head for half a second before opening your mouth. This removes upward "scooping".',
  },
  {
    step: '2. Sing on a Clean Open Vowel',
    detail:
      'After saying the consonant ("S-" in Sa or "G-" in Ga), immediately sustain the open "Aa" vowel. Consonants briefly interrupt pitch tracking; vowels draw a smooth curve.',
  },
  {
    step: '3. Anchor With the Tanpura Drone',
    detail:
      'Turn on the Sa + Pa Tanpura Drone in Guided Practice. Hearing the tonic continuously helps your ear feel when your voice locks effortlessly in tune.',
  },
];

export function VocalGuideView({
  currentShruti,
  onQuickSetLowShruti,
  onStartWarmup,
}: VocalGuideViewProps) {
  return (
    <div className="space-y-6">
      {/* Section 1: Mouth, Jaw & Breath Technique for Higher Notes */}
      <section className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-4 border-b border-slate-100">
          <div className="space-y-1">
            <h1 className="font-display text-2xl font-semibold text-slate-900">
              How to Sing Higher Notes Comfortably
            </h1>
            <p className="text-sm text-slate-600 max-w-2xl">
              Higher pitches come from vocal cord thinning, vertical mouth resonance, and steady breath — never throat squeezing. Use these five physical cues while watching your pitch curve.
            </p>
          </div>
          <button
            type="button"
            onClick={onStartWarmup}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-lg bg-blue-700 text-white hover:bg-blue-800 whitespace-nowrap shrink-0"
          >
            <Play className="w-4 h-4" aria-hidden="true" />
            <span>Practice Sa – Re – Ga – Ma</span>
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
            What Does &ldquo;Sing Higher&rdquo; Mean?
          </h2>
          <p className="text-sm text-slate-600 leading-relaxed">
            When the pitch tracker shows <strong>Pitch up / Sing Higher</strong>, the frequency coming from your voice is currently lower than the target note between the two horizontal lines.
          </p>
          <p className="text-sm text-slate-600 leading-relaxed">
            This happens for one of two reasons: either you are slightly flat on the current Swara, or your natural voice sits lower than the selected root pitch (currently{' '}
            <span className="font-mono font-medium text-slate-900">
              Sa = {currentShruti.label} ({currentShruti.frequency.toFixed(0)} Hz)
            </span>
            ). Most male voices feel far more comfortable with <strong>Sa = C3 or D3</strong>, while higher voices often prefer <strong>Sa = G3, A3, or C4</strong>.
          </p>
          <div className="pt-1 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={onQuickSetLowShruti}
              className="px-4 py-2 text-xs font-semibold rounded-lg border border-slate-300 text-slate-900 hover:bg-slate-50 whitespace-nowrap"
            >
              Switch to Lower Scale (Sa = C3)
            </button>
            <span className="text-xs text-slate-500">
              Or tap &ldquo;Match Sa to My Voice&rdquo; in Practice while humming naturally.
            </span>
          </div>
        </section>

        {/* Section 3: Holding Steady Between the Two Lines */}
        <section className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-4">
          <h2 className="font-display text-xl font-semibold text-slate-900">
            Holding Steady Between the Two Lines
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
