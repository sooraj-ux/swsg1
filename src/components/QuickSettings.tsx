import { ReactNode, useCallback, useEffect, useState } from 'react';
import { ChevronDown, Mic, SlidersHorizontal, Volume2, VolumeX, X } from 'lucide-react';
import { TOLERANCE_PRESETS, shrutiKattai } from '../data/sargam';
import { HUM_HOLD_MS, useHumToSa } from '../hooks/useHumToSa';
import { ShrutiOption, TolerancePresetId, TuningSystem } from '../types/music';
import { HoldRing } from './HoldRing';
import { InfoTip } from './InfoTip';
import { ShrutiPicker } from './ShrutiPicker';
import { SWARA_SCRIPTS, setSwaraScript, useSwaraScript } from '../utils/swaraScript';
import { canVibrate, setBuzzEnabled, useBuzzEnabled } from '../utils/haptics';

// ---------------------------------------------------------------------------
// The one settings panel used everywhere: the Lessons sidebar on desktop, and
// the bottom sheet opened from the pill above the canvas (Practice Player on
// phones, Free Sing everywhere).
// ---------------------------------------------------------------------------

export interface QuickSettingsProps {
  shruti: ShrutiOption;
  onChangeShruti: (shruti: ShrutiOption) => void;
  onPreviewSa: (frequency: number) => void;

  /** For "Find my Sa": the mic and the live pitch, so the hum can be heard here. */
  micActive: boolean;
  onEnableMic: () => Promise<boolean>;
  liveFrequency: number | null;
  liveTimestamp: number;
  /** Tells the app a hum is being listened for (so the drone and sing-along stay quiet). */
  onHumListeningChange: (listening: boolean) => void;

  toleranceId: TolerancePresetId;
  onChangeTolerance: (id: TolerancePresetId) => void;
  /** When set, difficulty is fixed (e.g. the graduation test) and this explains why. */
  difficultyLockedNote?: string | null;

  droneActive: boolean;
  onToggleDrone: () => void;
  droneVolume?: number;
  onChangeDroneVolume?: (vol: number) => void;

  /** Omit to hide the sing-along switch (Free Sing has no target to sing along with). */
  singAlong?: { enabled: boolean; onToggle: () => void };

  /** Omit to hide the hold-length slider. */
  hold?: { seconds: number; onChange: (sec: number) => void; lockedNote?: string | null };
  tuning: TuningSystem;
  onChangeTuning: (tuning: TuningSystem) => void;
}

function Switch({ on, onClick, label }: { on: boolean; onClick: () => void; label: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      role="switch"
      aria-checked={on}
      aria-label={label}
      className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-full border transition-colors whitespace-nowrap shrink-0 ${
        on
          ? 'bg-emerald-700 text-white border-emerald-700 hover:bg-emerald-800'
          : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
      }`}
    >
      {on ? 'On' : 'Off'}
    </button>
  );
}

export function QuickSettingsPanel(props: QuickSettingsProps) {
  const {
    shruti,
    onChangeShruti,
    onPreviewSa,
    micActive,
    onEnableMic,
    liveFrequency,
    liveTimestamp,
    onHumListeningChange,
    toleranceId,
    onChangeTolerance,
    difficultyLockedNote,
    droneActive,
    onToggleDrone,
    droneVolume,
    onChangeDroneVolume,
    singAlong,
    hold,
    tuning,
    onChangeTuning,
  } = props;

  const script = useSwaraScript();
  const buzz = useBuzzEnabled();

  // --- Find my Sa: hum for 1.5 s, right here ---
  const [humming, setHumming] = useState(false);
  const handleFound = useCallback(
    (sa: ShrutiOption) => {
      onChangeShruti(sa);
      onPreviewSa(sa.frequency);
      setHumming(false);
    },
    [onChangeShruti, onPreviewSa]
  );
  const hum = useHumToSa(humming && micActive, liveFrequency, liveTimestamp, handleFound);

  useEffect(() => {
    onHumListeningChange(humming);
  }, [humming, onHumListeningChange]);
  // Stop listening if the panel goes away mid-hum.
  useEffect(() => () => onHumListeningChange(false), [onHumListeningChange]);

  const startFindSa = async () => {
    hum.reset();
    if (!micActive) {
      const ok = await onEnableMic();
      if (!ok) return;
    }
    setHumming(true);
  };

  return (
    <div className="space-y-5">
      {/* Sa */}
      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <span className="flex items-center gap-1 text-sm font-semibold text-slate-800">
            Your home note (Sa)
            <InfoTip term="Sa">
              Sa is the starting note that all the other notes are built on, like “Do” in
              Do-Re-Mi. Pick a Sa that matches your voice so the notes feel comfortable, not
              strained. Deeper voices need a lower Sa.
            </InfoTip>
          </span>
        </div>
        <ShrutiPicker shruti={shruti} onChange={onChangeShruti} onPreview={onPreviewSa} />

        {humming ? (
          <div className="flex items-center gap-3 p-3 rounded-xl bg-slate-50 border border-slate-200">
            <HoldRing progress={hum.progress} totalSec={HUM_HOLD_MS / 1000} size={60} />
            <div className="min-w-0 flex-1 space-y-0.5">
              <p className="text-sm font-semibold text-slate-900">Hum a relaxed “aaa”</p>
              <p className="text-xs text-slate-600">
                {liveFrequency ? 'Hearing you… keep it steady' : 'Listening…'} The ring fills in{' '}
                {HUM_HOLD_MS / 1000} seconds.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setHumming(false)}
              className="px-3 py-1.5 text-xs font-medium rounded-full border border-slate-200 bg-white hover:bg-slate-50"
            >
              Cancel
            </button>
          </div>
        ) : (
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => void startFindSa()}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-full bg-saffron-400 text-slate-950 hover:bg-saffron-300"
            >
              <Mic className="w-3.5 h-3.5" aria-hidden="true" />
              Find my Sa
            </button>
            {hum.found && (
              <span className="text-xs text-emerald-800" role="status">
                Set to {hum.found.label} from your hum.
              </span>
            )}
          </div>
        )}
      </div>

      {/* Difficulty */}
      <div className="space-y-2">
        <span className="flex items-center gap-1 text-sm font-semibold text-slate-800">
          Difficulty
          <InfoTip term="Difficulty">
            Sets how wide the glow around the string is. On Easy you can be a little off and still
            count as in tune. On Hard you need to be very close to the exact note.
          </InfoTip>
        </span>
        <div
          className={`grid grid-cols-3 gap-1 p-1 bg-slate-100 rounded-full ${
            difficultyLockedNote ? 'opacity-50' : ''
          }`}
        >
          {TOLERANCE_PRESETS.map((preset) => {
            const active = preset.id === toleranceId;
            return (
              <button
                key={preset.id}
                type="button"
                disabled={!!difficultyLockedNote}
                onClick={() => onChangeTolerance(preset.id)}
                aria-pressed={active}
                className={`py-1.5 text-xs font-semibold rounded-full transition-colors ${
                  active ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {preset.label}
              </button>
            );
          })}
        </div>
        <p className="text-xs text-slate-500">
          {difficultyLockedNote ?? TOLERANCE_PRESETS.find((p) => p.id === toleranceId)?.description}
        </p>
      </div>

      {/* Practice aids */}
      <div className="pt-4 border-t border-slate-100 space-y-4">
        <p className="text-sm font-semibold text-slate-500">Practice aids</p>
        <div className="space-y-2.5">
          <div className="flex items-center justify-between gap-3">
            <div>
              <span className="flex items-center gap-1 text-sm font-semibold text-slate-800">
                Tanpura drone
                <InfoTip term="Tanpura drone">
                  A soft, continuous hum of your Sa and Pa, like the tanpura heard behind classical
                  singers. It gives your ear something to lean on, so staying in tune is easier.
                </InfoTip>
              </span>
              <p className="text-xs text-slate-500">A soft hum that helps you stay in tune</p>
            </div>
            <Switch on={droneActive} onClick={onToggleDrone} label="Tanpura drone" />
          </div>
          {droneActive && droneVolume !== undefined && onChangeDroneVolume && (
            <div className="space-y-1">
              <div className="flex items-center justify-between text-xs text-slate-600">
                <label htmlFor="drone-volume-slider">Drone volume</label>
                <span>{Math.round(droneVolume * 100)}%</span>
              </div>
              <input
                id="drone-volume-slider"
                type="range"
                min={0.05}
                max={0.6}
                step={0.01}
                value={droneVolume}
                onChange={(e) => onChangeDroneVolume(parseFloat(e.target.value))}
                className="w-full cursor-pointer"
              />
            </div>
          )}
        </div>

        {singAlong && (
          <div className="flex items-center justify-between gap-3">
            <div>
              <span className="flex items-center gap-1 text-sm font-semibold text-slate-800">
                Sing-along tone
                <InfoTip term="Sing-along tone">
                  The note keeps playing softly while you look for it, so you can sing along with
                  it. It fades away once your line turns gold. Works best with headphones.
                </InfoTip>
              </span>
              <p className="text-xs text-slate-500">The note plays softly until you find it</p>
            </div>
            <Switch on={singAlong.enabled} onClick={singAlong.onToggle} label="Sing-along tone" />
          </div>
        )}
      </div>

      {/* More settings */}
      <details className="group pt-4 border-t border-slate-100">
        <summary className="cursor-pointer list-none flex items-center justify-between text-sm font-semibold text-slate-800">
          More settings
          <ChevronDown
            className="w-4 h-4 text-slate-500 transition-transform group-open:rotate-180"
            aria-hidden="true"
          />
        </summary>
        <div className="pt-4 space-y-4">
          <div className="space-y-2">
            <span className="block text-xs font-semibold text-slate-700">Swara letters</span>
            <p className="text-xs text-slate-500">Show the notes in a script you read, next to Sa Ri Ga.</p>
            <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="Swara letters">
              {SWARA_SCRIPTS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  role="radio"
                  aria-checked={script === opt.id}
                  onClick={() => setSwaraScript(opt.id)}
                  className={`px-3 py-1.5 text-sm rounded-full border transition-colors ${
                    script === opt.id
                      ? 'bg-saffron-400 border-saffron-400 text-slate-950 font-semibold'
                      : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  {opt.id === 'latin' ? opt.label : <span lang={opt.id === 'tamil' ? 'ta' : opt.id === 'devanagari' ? 'sa' : opt.id === 'kannada' ? 'kn' : 'te'}>{opt.sample}</span>}
                  {opt.id !== 'latin' && <span className="sr-only"> ({opt.label})</span>}
                </button>
              ))}
            </div>
          </div>

          {canVibrate && (
            <div className="flex items-center justify-between gap-3">
              <div>
                <span className="block text-xs font-semibold text-slate-700">Buzz when you find the note</span>
                <p className="text-xs text-slate-500">
                  A short tap on your phone. If your line jumps when it buzzes, the mic is hearing it: turn this off.
                </p>
              </div>
              <Switch on={buzz} onClick={() => setBuzzEnabled(!buzz)} label="Buzz when you find the note" />
            </div>
          )}

          {hold && (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <label htmlFor="hold-duration-slider" className="font-semibold text-slate-700">
                  How long to hold each note
                </label>
                <span className="text-slate-600">{hold.seconds.toFixed(1)} seconds</span>
              </div>
              <input
                id="hold-duration-slider"
                type="range"
                min={0.8}
                max={3.0}
                step={0.1}
                value={Math.min(3, hold.seconds)}
                disabled={!!hold.lockedNote}
                onChange={(e) => hold.onChange(parseFloat(e.target.value))}
                className="w-full cursor-pointer disabled:opacity-50"
              />
              {hold.lockedNote && <p className="text-[11px] text-slate-500">{hold.lockedNote}</p>}
            </div>
          )}

          <div className="space-y-2">
            <span className="flex items-center gap-1 text-xs font-semibold text-slate-700">
              Tuning style
              <InfoTip term="Tuning style">
                “Just intonation” (the default) uses the pure note spacing of classical Indian
                music, so Pa and Ma blend perfectly with the drone. “Equal” spaces the notes
                evenly, like a keyboard or harmonium.
              </InfoTip>
            </span>
            <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-full">
              {(['just', 'equal'] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => onChangeTuning(t)}
                  aria-pressed={tuning === t}
                  className={`py-1.5 text-xs font-semibold rounded-full transition-colors ${
                    tuning === t ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {t === 'just' ? 'Just intonation' : 'Equal'}
                </button>
              ))}
            </div>
          </div>
        </div>
      </details>
    </div>
  );
}

/** The tappable summary above the canvas: "Sa: D3 (2 kattai) · Easy · 🔊". */
export function QuickSettingsPill({
  shruti,
  difficultyLabel,
  droneActive,
  onClick,
}: {
  shruti: ShrutiOption;
  difficultyLabel: string;
  droneActive: boolean;
  onClick: () => void;
}) {
  const DroneIcon = droneActive ? Volume2 : VolumeX;
  return (
    <button
      type="button"
      onClick={onClick}
      aria-haspopup="dialog"
      className="w-full inline-flex items-center justify-between gap-2 px-4 py-2 rounded-full bg-white border border-slate-200 text-sm text-slate-800 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-saffron-400"
    >
      <span className="inline-flex items-center gap-2 min-w-0">
        <SlidersHorizontal className="w-4 h-4 text-slate-500 shrink-0" aria-hidden="true" />
        <span className="truncate">
          <span className="font-semibold">Sa: {shruti.label}</span>
          <span className="text-slate-500"> ({shrutiKattai(shruti)} kattai)</span>
          <span className="text-slate-400"> · </span>
          {difficultyLabel}
          <span className="text-slate-400"> · </span>
        </span>
        <DroneIcon
          className={`w-4 h-4 shrink-0 ${droneActive ? 'text-emerald-700' : 'text-slate-400'}`}
          aria-label={droneActive ? 'Drone on' : 'Drone off'}
        />
      </span>
      <ChevronDown className="w-4 h-4 text-slate-500 shrink-0" aria-hidden="true" />
    </button>
  );
}

/** A sheet that slides up from the bottom of the screen (centred dialog on wide screens). */
export function BottomSheet({
  open,
  title,
  onClose,
  children,
}: {
  open: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-end md:items-center justify-center" role="presentation">
      <button
        type="button"
        aria-label="Close settings"
        onClick={onClose}
        className="absolute inset-0 bg-[rgba(12,7,16,0.55)] backdrop-blur-[2px] cursor-default"
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="relative w-full md:max-w-md max-h-[88vh] overflow-y-auto bg-white rounded-t-3xl md:rounded-3xl shadow-2xl px-5 pt-3 pb-[max(1.25rem,env(safe-area-inset-bottom))] animate-[sheet-in_200ms_ease-out]"
      >
        <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-slate-200 md:hidden" aria-hidden="true" />
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-display text-xl font-semibold text-slate-900">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="p-2 -mr-2 rounded-full text-slate-500 hover:bg-slate-100"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}
