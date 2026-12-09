/**
 * A tanpura whose string turns into a voice line: wobbly at first, then steady
 * on the note (the same idea as the app icon). Flat line art, coloured by the theme.
 */
export function TanpuraArt({ className = '' }: { className?: string }) {
  const ink = 'var(--color-blue-700)';
  const face = 'var(--color-white)';
  const wave = 'var(--art-wave, #c98a1c)';
  return (
    <svg viewBox="0 0 290 264" className={className} aria-hidden="true" focusable="false">
      <g fill="none" stroke={ink} strokeLinecap="round" strokeLinejoin="round">
      <path d="M68 12 q6 -9 12 0" strokeWidth="3"/>
      <line x1="64" y1="26" x2="55" y2="26" strokeWidth="4"/>
      <line x1="64" y1="40" x2="55" y2="40" strokeWidth="4"/>
      <line x1="84" y1="26" x2="93" y2="26" strokeWidth="4"/>
      <line x1="84" y1="40" x2="93" y2="40" strokeWidth="4"/>
      <rect x="64" y="12" width="20" height="148" rx="6" strokeWidth="3"/>
      <line x1="66" y1="52" x2="82" y2="52" strokeWidth="2.5"/>
      <path d="M62 156 C 6 168, 4 254, 74 258 C 144 254, 142 168, 86 156" strokeWidth="3" fill={face}/>
      <ellipse cx="74" cy="212" rx="40" ry="28" strokeWidth="2" opacity="0.5"/>
      <line x1="60" y1="222" x2="88" y2="222" strokeWidth="4"/>
      </g>
      <g stroke={ink} strokeWidth="1.3" strokeLinecap="round">
      <line x1="69" y1="52" x2="69" y2="222"/><line x1="72.5" y1="52" x2="72.5" y2="222"/>
      <line x1="76" y1="52" x2="76" y2="222"/><line x1="79.5" y1="52" x2="79.5" y2="96"/>
      <line x1="79.5" y1="96" x2="79.5" y2="222" opacity="0.45"/>
      </g>
      <g fill={ink}><circle cx="69" cy="196" r="2.6"/><circle cx="72.5" cy="202" r="2.6"/><circle cx="76" cy="196" r="2.6"/><circle cx="79.5" cy="202" r="2.6"/></g>
      <path d="M84 96 C 94 120, 104 116, 112 104 S 124 86, 134 86 S 150 98, 161 101 S 182 93, 196 93 S 224 97, 240 95.5 S 262 96, 276 96" fill="none" stroke={wave} strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round"/>
      <circle cx="276" cy="96" r="6" fill="#34D399" stroke={face} strokeWidth="2"/>
    </svg>
  );
}
