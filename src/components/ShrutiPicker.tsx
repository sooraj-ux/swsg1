import { Minus, Plus, Volume2 } from 'lucide-react';
import { shrutiKattai, shrutiShortLabel, stepShruti } from '../data/sargam';
import { ShrutiOption } from '../types/music';

interface ShrutiPickerProps {
  shruti: ShrutiOption;
  onChange: (shruti: ShrutiOption) => void;
  /** Plays the Sa so the learner can hear it. */
  onPreview?: (frequency: number) => void;
}

/**
 * Lower / raise the Sa one semitone at a time. Each change plays the new Sa,
 * so beginners can choose by ear rather than by note names.
 */
export function ShrutiPicker({ shruti, onChange, onPreview }: ShrutiPickerProps) {
  const lower = stepShruti(shruti, -1);
  const higher = stepShruti(shruti, 1);

  const choose = (next: ShrutiOption | null) => {
    if (!next) return;
    onChange(next);
    onPreview?.(next.frequency);
  };

  const stepButton =
    'flex items-center justify-center w-10 h-10 rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 disabled:opacity-35 disabled:cursor-not-allowed transition-colors';

  return (
    <div className="space-y-1.5">
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => choose(lower)}
          disabled={!lower}
          aria-label="Lower Sa by one step"
          className={stepButton}
        >
          <Minus className="w-4 h-4" aria-hidden="true" />
        </button>

        <div className="flex-1 min-w-0 text-center rounded-lg bg-slate-900 text-white py-1.5 px-2">
          <span className="block text-sm font-semibold leading-tight">{shrutiShortLabel(shruti)}</span>
          <span className="block text-[11px] text-slate-300 leading-tight">
            {shruti.label} · {shruti.frequency.toFixed(0)} Hz · {shrutiKattai(shruti)} kattai
          </span>
        </div>

        <button
          type="button"
          onClick={() => choose(higher)}
          disabled={!higher}
          aria-label="Raise Sa by one step"
          className={stepButton}
        >
          <Plus className="w-4 h-4" aria-hidden="true" />
        </button>

        {onPreview && (
          <button
            type="button"
            onClick={() => onPreview(shruti.frequency)}
            aria-label="Hear this Sa"
            className={stepButton}
          >
            <Volume2 className="w-4 h-4" aria-hidden="true" />
          </button>
        )}
      </div>
      <p className="text-xs text-slate-500">
        {shruti.vocalRangeHint}. Tap − or + to move one step and hear it.
      </p>
    </div>
  );
}
