import { ReactNode, useEffect, useId, useRef, useState } from 'react';
import { HelpCircle } from 'lucide-react';

interface InfoTipProps {
  /** Short name of the thing being explained, used for the button's accessible label. */
  term: string;
  children: ReactNode;
  align?: 'left' | 'right';
}

/**
 * A small "?" button that opens a plain-language explanation.
 * Works by tap on phones and closes when you tap anywhere else.
 */
export function InfoTip({ term, children, align = 'left' }: InfoTipProps) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLSpanElement>(null);
  const id = useId();

  useEffect(() => {
    if (!open) return;
    const close = (e: PointerEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('pointerdown', close);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', close);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <span ref={ref} className="relative inline-flex align-middle">
      <button
        type="button"
        aria-label={`What is ${term}?`}
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen((v) => !v)}
        className="inline-flex items-center justify-center w-5 h-5 rounded-full text-slate-400 hover:text-blue-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-saffron-400"
      >
        <HelpCircle className="w-4 h-4" aria-hidden="true" />
      </button>
      {open && (
        <span
          id={id}
          role="note"
          className={`absolute z-40 top-7 ${
            align === 'right' ? 'right-0' : 'left-0'
          } w-64 max-w-[80vw] p-3 rounded-lg bg-slate-900 text-slate-50 text-xs leading-relaxed font-normal normal-case tracking-normal shadow-xl`}
        >
          <strong className="block mb-1 text-saffron-300 font-semibold">{term}</strong>
          {children}
        </span>
      )}
    </span>
  );
}
