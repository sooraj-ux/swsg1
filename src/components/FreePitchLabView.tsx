import { RefObject, useState } from 'react';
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
import { SargamChartView } from './SargamChartView';
import { WaveformStrip } from './WaveformStrip';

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

  return (
    <div className="space-y-6">
      <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-6 space-y-5">
        {/* Header Row */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-slate-100">
          <div className="space-y-1">
            <h1 className="font-display text-2xl font-semibold text-slate-900">
              Free Sing
            </h1>
            <p className="text-sm text-slate-600">
              Sing anything and see which note you are on. Tap a note below to practise just that one, or leave it on “Any note” and the glowing string will follow your voice.
            </p>
          </div>

          {/* Live Readout */}
          <div className="flex items-center gap-6 shrink-0 font-mono tabular-nums">
            <div>
              <div className="text-[11px] text-slate-500">You&apos;re singing</div>
              <div className="text-xl font-semibold text-slate-900 font-display">
                {nearest ? `${nearest.label} (${nearest.westernName})` : '—'}
              </div>
            </div>
            <div>
              <div className="text-[11px] text-slate-500">Pitch</div>
              <div className="text-lg font-medium text-slate-900">
                {liveReading.frequency
                  ? `${liveReading.frequency.toFixed(1)} Hz`
                  : '— Hz'}
              </div>
            </div>
            <div>
              <div className="text-[11px] text-slate-500">Off by (cents)</div>
              <div
                className={`text-lg font-medium ${
                  liveAlignment === 'in_tune'
                    ? 'text-emerald-700'
                    : liveAlignment === 'sharp'
                      ? 'text-amber-700'
                      : liveAlignment === 'flat'
                        ? 'text-red-700'
                        : 'text-slate-400'
                }`}
              >
                {liveReading.centsFromNearest !== null
                  ? `${liveReading.centsFromNearest >= 0 ? '+' : ''}${Math.round(liveReading.centsFromNearest)}¢`
                  : '—'}
              </div>
            </div>
          </div>
        </div>

        {/* Interactive Swara Bar + Mode Controls */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => onSelectSwaraId('auto')}
              className={`px-3 py-2 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap ${
                selectedSwaraId === 'auto'
                  ? 'bg-slate-900 text-white border-slate-900'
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
                  onClick={() => {
                    onSelectSwaraId(swara.id);
                    onPlaySwaraTone(swara);
                  }}
                  className={`px-3 py-2 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-blue-700 text-white border-blue-700'
                      : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50 hover:border-slate-300'
                  }`}
                >
                  <span className="font-display text-sm mr-1">{swara.label}</span>
                  <span className="font-mono text-[11px] opacity-80">
                    {swara.westernName}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="w-full sm:w-auto sm:min-w-[320px]">
            <QuickSettingsPill
              shruti={shruti}
              difficultyLabel={TOLERANCE_PRESETS.find((p) => p.id === toleranceId)?.label ?? ''}
              droneActive={droneActive}
              onClick={() => setSheetOpen(true)}
            />
          </div>
        </div>

        {/* Full Octave Pitch Canvas */}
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
          height={compact ? 320 : 440}
          compact={compact}
        />
        {!compact && <WaveformStrip historyRef={historyRef} />}
      </div>

      <BottomSheet open={sheetOpen} title="Free Sing settings" onClose={() => setSheetOpen(false)}>
        <QuickSettingsPanel {...quickSettings} />
      </BottomSheet>

      {/* Interactive Sargam Frequency & Ratio Chart */}
      <SargamChartView
        scale={scale}
        shruti={shruti}
        onChangeShruti={onChangeShruti}
        tuning={tuning}
        onChangeTuning={onChangeTuning}
        onPlaySwaraTone={onPlaySwaraTone}
        liveReading={liveReading}
      />
    </div>
  );
}
