import { RefObject } from 'react';
import { Volume2, VolumeX } from 'lucide-react';
import { SHRUTI_OPTIONS, TOLERANCE_PRESETS } from '../data/sargam';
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
}: FreePitchLabViewProps) {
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
              Sing anything and see which note you are on. Tap a note below to practise just that one, or leave it on “Any note” and the gold lines will follow your voice.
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

          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Select Root Pitch Sa"
              value={shruti.id}
              onChange={(e) => {
                const found = SHRUTI_OPTIONS.find((o) => o.id === e.target.value);
                if (found) onChangeShruti(found);
              }}
              className="px-3 py-2 text-xs font-medium bg-white border border-slate-200 rounded-lg text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-600"
            >
              {SHRUTI_OPTIONS.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  Sa = {opt.label} ({opt.frequency.toFixed(0)} Hz)
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={onMatchVoiceToSa}
              disabled={!liveReading.frequency}
              className="px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 bg-white text-blue-700 hover:bg-blue-50 disabled:text-slate-400 disabled:hover:bg-white transition-colors whitespace-nowrap"
            >
              Find my Sa
            </button>

            <select
              aria-label="Select pitch tolerance width"
              value={toleranceId}
              onChange={(e) =>
                onChangeTolerance(e.target.value as TolerancePresetId)
              }
              className="px-3 py-2 text-xs font-medium bg-white border border-slate-200 rounded-lg text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-600"
            >
              {TOLERANCE_PRESETS.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.label}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={onToggleDrone}
              className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap ${
                droneActive
                  ? 'bg-emerald-700 text-white border-emerald-700'
                  : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
              }`}
            >
              {droneActive ? (
                <>
                  <Volume2 className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Drone On</span>
                </>
              ) : (
                <>
                  <VolumeX className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Tanpura</span>
                </>
              )}
            </button>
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
          height={440}
        />
        <WaveformStrip historyRef={historyRef} />
      </div>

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
