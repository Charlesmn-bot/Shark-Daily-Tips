import { useEffect, useState } from 'react';
import { Download, Wifi, WifiOff } from 'lucide-react';
import { formatDisplayDateEAT, formatTimeEAT } from '../types/shark';
import { PWAInstallButton } from './PWAInstallButton';

export type ActivePanel = 'slips' | 'teams' | 'bankroll' | 'scheduler';

interface HeaderBarProps {
  activePanel: ActivePanel;
  onSelectPanel: (panel: ActivePanel) => void;
  hasExportableCard: boolean;
  onExportCsv: () => void;
  isOnline: boolean;
}

const NAV_ITEMS: Array<{ id: ActivePanel; label: string }> = [
  { id: 'slips', label: 'Slips' },
  { id: 'teams', label: 'Teams & Blacklist' },
  { id: 'bankroll', label: 'Bankroll & Calendars' },
  { id: 'scheduler', label: 'Scheduler & Briefing' },
];

export function HeaderBar({
  activePanel,
  onSelectPanel,
  hasExportableCard,
  onExportCsv,
  isOnline,
}: HeaderBarProps) {
  const [now, setNow] = useState<Date>(() => new Date());

  useEffect(() => {
    const interval = window.setInterval(() => {
      setNow(new Date());
    }, 1000);
    return () => window.clearInterval(interval);
  }, []);

  return (
    <header className="sticky top-0 z-30 border-b border-[#136E80] bg-[#063B47]/95 backdrop-blur-sm">
      <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-6 px-4 py-3 sm:px-6 lg:px-8">
        {/* Zone 1: Single-element wordmark */}
        <button
          type="button"
          onClick={() => onSelectPanel('slips')}
          className="font-display text-lg font-bold tracking-tight text-white whitespace-nowrap shrink-0"
        >
          Shark Syndicator
        </button>

        {/* Zone 2: Clean single-line panel links */}
        <nav
          aria-label="Workspace panels"
          className="hidden md:flex items-center gap-6 text-sm font-medium"
        >
          {NAV_ITEMS.map((item) => {
            const isActive = activePanel === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectPanel(item.id)}
                className={`border-b-2 py-1 transition-colors whitespace-nowrap shrink-0 ${
                  isActive
                    ? 'border-emerald-400 text-white'
                    : 'border-transparent text-teal-100/75 hover:text-white'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Live EAT Clock + Connectivity + Install + Export */}
        <div className="flex items-center gap-3 shrink-0">
          <div
            className="hidden xl:flex items-center gap-2 text-xs text-teal-100/80 whitespace-nowrap shrink-0"
            title="East Africa Time (UTC+3)"
          >
            <span>{formatDisplayDateEAT(now)}</span>
            <span aria-hidden="true" className="text-teal-400/50">
              ·
            </span>
            <time
              dateTime={now.toISOString()}
              className="font-mono font-semibold text-white tabular-nums"
            >
              {formatTimeEAT(now)}
            </time>
            <span aria-hidden="true" className="text-teal-400/50">
              ·
            </span>
            <span
              className={`inline-flex items-center gap-1 font-medium ${
                isOnline ? 'text-emerald-300' : 'text-amber-300'
              }`}
            >
              {isOnline ? (
                <Wifi className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <WifiOff className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              <span>{isOnline ? 'Online' : 'Offline'}</span>
            </span>
          </div>

          <PWAInstallButton />

          <button
            type="button"
            onClick={onExportCsv}
            disabled={!hasExportableCard}
            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500 px-3.5 py-2 text-xs font-semibold text-[#042C35] transition-colors hover:bg-emerald-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-300 disabled:cursor-not-allowed disabled:bg-[#0D5260] disabled:text-teal-200/40 whitespace-nowrap shrink-0"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Export .CSV</span>
          </button>
        </div>
      </div>

      {/* Mobile Panel Navigation Strip */}
      <nav
        aria-label="Mobile workspace panels"
        className="flex items-center gap-4 overflow-x-auto border-t border-[#136E80] px-4 py-2 text-xs font-medium md:hidden"
      >
        {NAV_ITEMS.map((item) => {
          const isActive = activePanel === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectPanel(item.id)}
              className={`whitespace-nowrap shrink-0 border-b-2 pb-1 transition-colors ${
                isActive
                  ? 'border-emerald-400 text-white'
                  : 'border-transparent text-teal-100/75 hover:text-white'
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
