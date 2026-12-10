import { BookOpen, HelpCircle, LineChart, ListMusic, Mic, MicOff, Moon, Sun } from 'lucide-react';
import { AppView } from '../types/music';

interface TopBarProps {
  activeView: AppView;
  onSelectView: (view: AppView) => void;
  micActive: boolean;
  onToggleMic: () => void;
  micLoading: boolean;
  onOpenHelp: () => void;
  theme: 'dark' | 'light';
  onToggleTheme: () => void;
}

const NAV_ITEMS: Array<{ id: AppView; label: string; shortLabel?: string }> = [
  { id: 'practice', label: 'Lessons' },
  { id: 'lab', label: 'Free Sing' },
  { id: 'progress', label: 'My Progress', shortLabel: 'Progress' },
  { id: 'guide', label: 'Learn' },
];

/** Round brass seal with the Devanagari "सा" (Sa), the tonic every swara is sung against. */
function BrandMark() {
  return (
    <span
      aria-hidden="true"
      className="relative grid place-items-center shrink-0 w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-gradient-to-br from-saffron-300 via-saffron-400 to-saffron-600 shadow-[0_0_0_3px_rgba(242,184,75,0.18),0_6px_18px_-6px_rgba(242,184,75,0.6)]"
    >
      <span className="font-display text-[17px] leading-none text-slate-950 translate-y-[1px]">सा</span>
    </span>
  );
}

export function TopBar({
  activeView,
  onSelectView,
  micActive,
  onToggleMic,
  micLoading,
  onOpenHelp,
  theme,
  onToggleTheme,
}: TopBarProps) {
  return (
    <header className="theme-ink sticky top-0 z-30 bg-slate-900/95 backdrop-blur-md text-slate-50">
      <div className="max-w-[1360px] mx-auto px-4 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-2 sm:gap-8">
        <button
          type="button"
          onClick={() => onSelectView('practice')}
          className="flex items-center gap-2 sm:gap-3 min-w-0 rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-saffron-400 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-900"
        >
          <BrandMark />
          <span className="font-display text-xl sm:text-[22px] font-semibold tracking-tight whitespace-nowrap">
            Swara<span className="italic font-medium text-saffron-400">Line</span>
          </span>
        </button>

        <nav aria-label="Primary navigation" className="hidden md:flex items-center gap-1">
          {NAV_ITEMS.map((item) => {
            const isActive = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectView(item.id)}
                className={`relative px-3.5 py-1.5 text-sm font-medium rounded-full transition-colors duration-150 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-saffron-400 ${
                  isActive
                    ? 'bg-slate-50/10 text-saffron-300'
                    : 'text-slate-300 hover:text-slate-50 hover:bg-slate-50/5'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        <div className="flex items-center gap-1 sm:gap-2 shrink-0">
          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            title={theme === 'dark' ? 'Light mode' : 'Dark mode'}
            className="p-2 rounded-full text-slate-300 hover:text-slate-50 hover:bg-slate-50/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-saffron-400"
          >
            {theme === 'dark' ? (
              <Sun className="w-5 h-5 sm:w-4 sm:h-4" aria-hidden="true" />
            ) : (
              <Moon className="w-5 h-5 sm:w-4 sm:h-4" aria-hidden="true" />
            )}
          </button>
          <button
            type="button"
            onClick={onOpenHelp}
            className="inline-flex items-center gap-1.5 p-2 sm:px-3 sm:py-2 text-sm font-medium rounded-full text-slate-300 hover:text-slate-50 hover:bg-slate-50/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-saffron-400"
          >
            <HelpCircle className="w-5 h-5 sm:w-4 sm:h-4" aria-hidden="true" />
            <span className="sr-only sm:not-sr-only">How it works</span>
          </button>
          <button
            type="button"
            onClick={onToggleMic}
            disabled={micLoading}
            className={`inline-flex items-center gap-1.5 sm:gap-2 pl-3 pr-3.5 sm:pl-3.5 sm:pr-4 py-2 text-sm font-semibold rounded-full transition-all duration-150 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-saffron-300 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-900 disabled:opacity-60 ${
              micActive
                ? 'bg-blue-600 text-slate-50 hover:bg-blue-500 shadow-[0_0_0_4px_rgba(191,76,51,0.25)]'
                : 'bg-saffron-400 text-slate-950 hover:bg-saffron-300'
            }`}
          >
            {micActive ? (
              <>
                <span className="relative hidden sm:flex w-2 h-2" aria-hidden="true">
                  <span className="absolute inline-flex w-full h-full rounded-full bg-slate-50 opacity-75 animate-ping" />
                  <span className="relative inline-flex w-2 h-2 rounded-full bg-slate-50" />
                </span>
                <MicOff className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Stop<span className="hidden sm:inline"> Mic</span></span>
              </>
            ) : (
              <>
                <Mic className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{micLoading ? (<>Connecting<span className="hidden sm:inline">...</span></>) : (<><span className="hidden sm:inline">Turn on </span>Mic</>)}</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Brass rule: a thin gradient line under the header */}
      <div
        aria-hidden="true"
        className="h-[2px] bg-gradient-to-r from-transparent via-saffron-400/80 to-transparent"
      />

    </header>
  );
}

const TAB_ICONS: Record<string, typeof BookOpen> = {
  practice: ListMusic,
  lab: Mic,
  progress: LineChart,
  guide: BookOpen,
};

/**
 * Phones: the four main tabs in a floating pill near the bottom of the screen.
 * The selected tab sits in a solid "bubble" that slides across with a small
 * spring when you switch tabs (it moves straight there if reduced motion is on).
 */
export function BottomTabBar({
  activeView,
  onSelectView,
}: {
  activeView: AppView;
  onSelectView: (view: AppView) => void;
}) {
  const activeIndex = Math.max(
    0,
    NAV_ITEMS.findIndex((item) => item.id === activeView)
  );
  return (
    <nav
      aria-label="Main"
      className="md:hidden fixed inset-x-3 z-30 bottom-[calc(0.625rem+env(safe-area-inset-bottom))] rounded-[1.75rem] bg-[var(--tabbar-bg)] border border-[var(--tabbar-border)] shadow-[0_12px_32px_-10px_rgba(10,6,14,0.55),0_2px_6px_rgba(10,6,14,0.18)]"
    >
      <div className="relative grid grid-cols-4 p-1.5">
        {/* The sliding bubble behind the selected tab */}
        <span
          aria-hidden="true"
          className="absolute top-1.5 bottom-1.5 left-1.5 rounded-[1.375rem] bg-[var(--tabbar-bubble)] transition-transform duration-[380ms] ease-[cubic-bezier(0.34,1.45,0.64,1)]"
          style={{
            width: 'calc((100% - 0.75rem) / 4)',
            transform: `translateX(${activeIndex * 100}%)`,
          }}
        />
        {NAV_ITEMS.map((item) => {
          const isActive = activeView === item.id;
          const Icon = TAB_ICONS[item.id] ?? BookOpen;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectView(item.id)}
              aria-current={isActive ? 'page' : undefined}
              className={`relative z-10 flex flex-col items-center justify-center gap-0.5 min-h-[3.25rem] rounded-[1.375rem] text-[11px] font-semibold transition-[color,transform] duration-200 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-saffron-400 ${
                isActive ? 'text-[var(--tabbar-active)]' : 'text-slate-500'
              }`}
            >
              <Icon className="w-5 h-5" strokeWidth={isActive ? 2.4 : 2} aria-hidden="true" />
              {item.shortLabel ?? item.label}
            </button>
          );
        })}
      </div>
    </nav>
  );
}
