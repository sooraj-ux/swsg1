import { SwaraId } from '../types/music';
import { scriptLetter, useSwaraScript } from '../utils/swaraScript';

/**
 * The swara in the learner's chosen script (Tamil, Devanagari…), for showing
 * next to "Sa", "Ri"… Renders nothing when they chose "Sa Ri Ga only".
 */
export function SwaraGlyph({ id, className = '' }: { id: SwaraId; className?: string }) {
  const script = useSwaraScript();
  const letter = scriptLetter(id, script);
  if (!letter) return null;
  return (
    <span className={`relative inline-block ${className}`} lang={script === 'tamil' ? 'ta' : script === 'devanagari' ? 'sa' : script === 'kannada' ? 'kn' : 'te'}>
      {letter.upper && (
        <span aria-hidden="true" className="absolute left-1/2 -translate-x-1/2 -top-[0.35em] text-[0.7em] leading-none">
          •
        </span>
      )}
      {letter.text}
    </span>
  );
}
