import { Volume2 } from 'lucide-react';
import { SHRUTI_OPTIONS } from '../data/sargam';
import {
  PitchReading,
  ShrutiOption,
  SwaraNote,
  TuningSystem,
} from '../types/music';

interface SargamChartViewProps {
  scale: SwaraNote[];
  shruti: ShrutiOption;
  onChangeShruti: (shruti: ShrutiOption) => void;
  tuning: TuningSystem;
  onChangeTuning: (tuning: TuningSystem) => void;
  onPlaySwaraTone: (swara: SwaraNote) => void;
  liveReading: PitchReading;
}

export function SargamChartView({
  scale,
  shruti,
  onChangeShruti,
  tuning,
  onChangeTuning,
  onPlaySwaraTone,
  liveReading,
}: SargamChartViewProps) {
  return (
    <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-5 border-b border-slate-100">
        <div className="space-y-1">
          <h1 className="font-display text-2xl font-semibold text-slate-900">
            Sargam Frequency & Interval Reference
          </h1>
          <p className="text-sm text-slate-600 max-w-2xl">
            Every Shuddha Swara in Bilawal Thaat relative to your chosen root pitch (Sa). Click Hear Tone on any row to audition the exact reference frequency.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
            {SHRUTI_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => onChangeShruti(opt)}
                className={`px-2.5 py-1 text-xs font-mono font-medium rounded-md transition-colors ${
                  opt.id === shruti.id
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
            <button
              type="button"
              onClick={() => onChangeTuning('equal')}
              className={`px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                tuning === 'equal'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              12-TET
            </button>
            <button
              type="button"
              onClick={() => onChangeTuning('just')}
              className={`px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                tuning === 'just'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Just Intonation
            </button>
          </div>
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-slate-200 text-xs font-medium text-slate-500">
              <th className="py-3 pr-4">Swara</th>
              <th className="py-3 px-4">Classical Name</th>
              <th className="py-3 px-4">Western Note</th>
              <th className="py-3 px-4">Interval</th>
              <th className="py-3 px-4">Just Ratio</th>
              <th className="py-3 px-4 text-right">Target Frequency</th>
              <th className="py-3 pl-4 text-right">Reference Audio</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 text-sm">
            {scale.map((swara) => {
              const isSungNow =
                liveReading.nearestSwara?.id === swara.id &&
                liveReading.centsFromNearest !== null &&
                Math.abs(liveReading.centsFromNearest) < 35;

              return (
                <tr
                  key={swara.id}
                  className={`transition-colors ${
                    isSungNow ? 'bg-emerald-50/70' : 'hover:bg-slate-50/70'
                  }`}
                >
                  <td className="py-3.5 pr-4 whitespace-nowrap">
                    <span className="font-display text-lg font-semibold text-slate-900">
                      {swara.label}
                    </span>
                    <span className="ml-2 text-slate-400">{swara.devanagari}</span>
                    {isSungNow && (
                      <span className="ml-2.5 text-xs font-medium text-emerald-700">
                        Singing now
                      </span>
                    )}
                  </td>
                  <td className="py-3.5 px-4 text-slate-700">{swara.fullName}</td>
                  <td className="py-3.5 px-4 font-mono tabular-nums text-slate-700">
                    {swara.westernName}
                  </td>
                  <td className="py-3.5 px-4 text-slate-600">{swara.westernInterval}</td>
                  <td className="py-3.5 px-4 font-mono tabular-nums text-slate-600">
                    {swara.ratioLabel}
                  </td>
                  <td className="py-3.5 px-4 text-right font-mono tabular-nums font-medium text-slate-900">
                    {swara.frequency.toFixed(2)} Hz
                  </td>
                  <td className="py-3.5 pl-4 text-right">
                    <button
                      type="button"
                      onClick={() => onPlaySwaraTone(swara)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-900 hover:text-white hover:border-slate-900 transition-colors whitespace-nowrap"
                    >
                      <Volume2 className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Hear Tone</span>
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
