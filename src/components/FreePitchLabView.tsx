import { RefObject, useState } from 'react';
import { Mic } from 'lucide-react';
import { TOLERANCE_PRESETS } from '../data/sargam';
import { BottomSheet, QuickSettingsPanel, QuickSettingsPill, QuickSettingsProps } from './QuickSettings';
import {
  PitchAlignment,
  PitchHistoryPoint,
  PitchReading,
  ShrutiOption,
  SwaraId,
  SwaraNote,
  TolerancePresetId,
  TuningSystem,
} from '../types/music';
import { PitchCanvas } from './PitchCanvas';
import { SwaraGlyph } from './SwaraGlyph';

interface FreePitchLabViewProps {
  scale: SwaraNote[];
  shruti: ShrutiOption;
  onChangeShruti: (s: ShrutiOption) => void;
  onMatchVoiceToSa: () => void;
  tuning: TuningSystem;
  onChangeTuning: (t: TuningSystem) => void;
  selectedSwaraId: SwaraId | 'auto';
  onSelectSwaraId: (id: SwaraId | 'auto') => void;
  activeTargetSwara: SwaraNote | null;
  toleranceId: TolerancePresetId;
  toleranceCents: number;
  onChangeTolerance: (id: TolerancePresetId) => void;
  droneActive: boolean;
  onToggleDrone: () => void;
  onPlaySwaraTone: (swara: SwaraNote) => void;
  liveReading: PitchReading;
  liveAlignment: PitchAlignment;
  historyRef: RefObject<PitchHistoryPoint[]>;
  liveSemitoneRef: RefObject<number | null>;
  liveAlignmentRef: RefObject<PitchAlignment>;
  holdProgressRef: RefObject<number>;
  /** The shared settings sheet (same as the Practice Player). */
  quickSettings: QuickSettingsProps;
  /** Phone layout: smaller canvas with a mic-level bar instead of the Volume panel. */
  compact: boolean;
}

export function FreePitchLabView({
  scale,
  shruti,
  onChangeShruti,
  onMatchVoiceToSa,
  tuning,
  onChangeTuning,
  selectedSwaraId,
  onSelectSwaraId,
  activeTargetSwara,
  toleranceId,
  toleranceCents,
  onChangeTolerance,
  droneActive,
  onToggleDrone,
  onPlaySwaraTone,
  liveReading,
  liveAlignment,
  historyRef,
  liveSemitoneRef,
  liveAlignmentRef,
  holdProgressRef,
  quickSettings,
  compact,
}: FreePitchLabViewProps) {
  const [sheetOpen, setSheetOpen] = useState(false);
  const nearest = liveReading.nearestSwara;
  const { micActive, onEnableMic } = quickSettings;
  // A voice can also come from the demo slider, so go by the reading, not just the mic
  const singing = nearest !== null && liveReading.frequency !== null;
  const needsMic = !micActive && !singing;

  // One plain line about what you're singing, at the top of the picture
  const coach = needsMic
    ? { title: 'Tap Start listening, then sing', tone: 'text-slate-100' }
    : !singing
      ? { title: 'Sing or hum anything', tone: 'text-slate-100' }
      : liveAlignment === 'in_tune'
        ? { title: `You're on ${nearest!.label}`, tone: 'text-saffron-300' }
        : liveAlignment === 'flat'
          ? { title: `Just under ${activeTargetSwara?.label ?? nearest!.label}`, tone: 'text-[#F6A08B]' }
          : liveAlignment === 'sharp'
            ? { title: `Just over ${activeTargetSwara?.label ?? nearest!.label}`, tone: 'text-[#F6A08B]' }
            : { title: `Near ${nearest!.label}`, tone: 'text-slate-100' };

  const coachLine = (
    <div aria-live="polite" className={`px-4 pt-3 pb-1 text-lg font-semibold leading-tight ${coach.tone}`}>
      {coach.title}
    </div>
  );

  return (
    <div className="space-y-4 max-w-4xl">
      <div className="space-y-1">
        <h1 className="font-display text-3xl font-semibold text-slate-900 leading-tight">Free Sing</h1>
        <p className="text-base text-slate-600">
          Sing anything and see which note you&apos;re on. Pick a note to practise just that one.
        </p>
      </div>

      {needsMic && (
        <button
          type="button"
          onClick={() => void onEnableMic()}
          className="inline-flex items-center gap-2 px-6 py-3 text-base font-semibold rounded-full bg-blue-700 text-white hover:bg-blue-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-saffron-400 focus-visible:ring-offset-2"
        >
          <Mic className="w-4 h-4" aria-hidden="true" />
          Start listening
        </button>
      )}

      <div role="radiogroup" aria-label="Note to practise" className="flex flex-wrap gap-1.5">
        <button
          type="button"
          role="radio"
          aria-checked={selectedSwaraId === 'auto'}
          onClick={() => onSelectSwaraId('auto')}
          className={`h-10 px-4 text-sm font-semibold rounded-full border transition-colors ${
            selectedSwaraId === 'auto'
              ? 'bg-saffron-400 text-slate-950 border-saffron-400'
              : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
          }`}
        >
          Any note
        </button>
        {scale.map((swara) => {
          const active = selectedSwaraId === swara.id;
          return (
            <button
              key={swara.id}
              type="button"
              role="radio"
              aria-checked={active}
              onClick={() => {
                onSelectSwaraId(swara.id);
                onPlaySwaraTone(swara);
              }}
              className={`h-10 min-w-10 px-3 text-base font-semibold rounded-full border transition-colors ${
                active
                  ? 'bg-saffron-400 text-slate-950 border-saffron-400'
                  : 'bg-white text-slate-800 border-slate-200 hover:bg-slate-50'
              }`}
            >
              {swara.label}
              <SwaraGlyph id={swara.id} className="ml-1.5 text-sm font-medium opacity-75" />
            </button>
          );
        })}
      </div>

      <div className="max-w-md">
      <QuickSettingsPill
        shruti={shruti}
        difficultyLabel={TOLERANCE_PRESETS.find((p) => p.id === toleranceId)?.label ?? ''}
        droneActive={droneActive}
        onClick={() => setSheetOpen(true)}
      />
      </div>

      <PitchCanvas
        scale={scale}
        targetSwara={activeTargetSwara}
        toleranceCents={toleranceCents}
        phase="singing"
        viewMode="octave"
        historyRef={historyRef}
        liveSemitoneRef={liveSemitoneRef}
        liveAlignmentRef={liveAlignmentRef}
        holdProgressRef={holdProgressRef}
        height={compact ? 340 : 420}
        compact={compact}
        header={coachLine}
      />

      <BottomSheet open={sheetOpen} title="Free Sing settings" onClose={() => setSheetOpen(false)}>
        <QuickSettingsPanel {...quickSettings} />
      </BottomSheet>
    </div>
  );
}
