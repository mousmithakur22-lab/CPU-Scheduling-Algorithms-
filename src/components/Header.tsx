import { Pause, Play } from 'lucide-react';
import { ViewTab } from '../types/scheduler';

interface HeaderProps {
  activeTab: ViewTab;
  onSelectTab: (tab: ViewTab) => void;
  isPlaying: boolean;
  onTogglePlay: () => void;
  isFinished: boolean;
}

const NAV_ITEMS: { id: ViewTab; label: string }[] = [
  { id: 'simulator', label: 'Simulator' },
  { id: 'structures', label: 'Data Structures' },
  { id: 'compare', label: 'Compare' },
  { id: 'guide', label: 'Guide' },
];

export function Header({
  activeTab,
  onSelectTab,
  isPlaying,
  onTogglePlay,
  isFinished,
}: HeaderProps) {
  return (
    <header className="sticky top-0 z-30 bg-white/88 backdrop-blur-md border-b border-slate-200/80 shadow-[0_1px_12px_rgba(15,23,42,0.03)]">
      <div className="max-w-[1360px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
        <button
          type="button"
          onClick={() => onSelectTab('simulator')}
          className="text-lg font-bold tracking-tight text-slate-950 whitespace-nowrap shrink-0 hover:text-blue-600 transition-colors"
        >
          CPU Scheduler
        </button>

        <nav
          aria-label="Primary navigation"
          className="hidden sm:flex items-center gap-7 text-sm font-medium text-slate-600"
        >
          {NAV_ITEMS.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                className={`py-1.5 whitespace-nowrap shrink-0 transition-colors border-b-2 ${
                  active
                    ? 'text-slate-950 font-semibold border-blue-600'
                    : 'border-transparent hover:text-slate-900 hover:border-slate-300'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        <button
          type="button"
          onClick={() => {
            if (activeTab !== 'simulator') {
              onSelectTab('simulator');
              if (!isPlaying) onTogglePlay();
            } else {
              onTogglePlay();
            }
          }}
          className="btn-elevated-blue inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white rounded-lg whitespace-nowrap shrink-0"
        >
          {isPlaying && activeTab === 'simulator' ? (
            <>
              <Pause className="w-4 h-4" aria-hidden="true" />
              <span>Pause</span>
            </>
          ) : (
            <>
              <Play className="w-4 h-4" aria-hidden="true" />
              <span>{isFinished && activeTab === 'simulator' ? 'Replay' : 'Run'}</span>
            </>
          )}
        </button>
      </div>

      {/* Compact single-row mobile nav */}
      <nav
        aria-label="Mobile navigation"
        className="sm:hidden flex items-center gap-5 px-4 pb-2.5 overflow-x-auto text-xs font-medium text-slate-600 border-t border-slate-100 pt-2"
      >
        {NAV_ITEMS.map((item) => {
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectTab(item.id)}
              className={`whitespace-nowrap shrink-0 pb-0.5 border-b-2 transition-colors ${
                active
                  ? 'text-slate-900 border-blue-600'
                  : 'border-transparent hover:text-slate-900'
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </nav>
    </header>
  );
}
