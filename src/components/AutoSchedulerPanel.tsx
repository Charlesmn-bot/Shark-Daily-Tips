import { useEffect, useState } from 'react';
import {
  Bell,
  BellRing,
  Clock,
  Loader2,
  Search,
  Volume2,
  WifiOff,
  X,
} from 'lucide-react';
import {
  AiProvider,
  AiProviderAvailability,
  formatDisplayDateEAT,
  formatTimeEAT,
  getEatClockParts,
} from '../types/shark';
import { BrowserNotificationPermission } from '../utils/notifications';

interface AutoSchedulerPanelProps {
  selectedDate: string;
  onChangeDate: (date: string) => void;
  selectedProvider: AiProvider;
  onChangeProvider: (provider: AiProvider) => void;
  providerAvailability: AiProviderAvailability;
  autoRunEnabled: boolean;
  onToggleAutoRun: () => void;
  notificationPermission: BrowserNotificationPermission;
  onEnableNotifications: () => void;
  onTestChime: () => void;
  isGenerating: boolean;
  isOnline: boolean;
  queuedOfflineDate: string | null;
  hasTodaySlips: boolean;
  lastAutoRunDateEAT: string | null;
  autoReadyBanner: string | null;
  onDismissAutoReadyBanner: () => void;
  errorMessage: string | null;
  onGenerate: () => void;
}

export function AutoSchedulerPanel({
  selectedDate,
  onChangeDate,
  selectedProvider,
  onChangeProvider,
  providerAvailability,
  autoRunEnabled,
  onToggleAutoRun,
  notificationPermission,
  onEnableNotifications,
  onTestChime,
  isGenerating,
  isOnline,
  queuedOfflineDate,
  hasTodaySlips,
  lastAutoRunDateEAT,
  autoReadyBanner,
  onDismissAutoReadyBanner,
  errorMessage,
  onGenerate,
}: AutoSchedulerPanelProps) {
  const [now, setNow] = useState<Date>(() => new Date());

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const clock = getEatClockParts(now);

  const notifButtonLabel =
    notificationPermission === 'granted'
      ? 'Notifications Enabled'
      : notificationPermission === 'denied'
        ? 'Notifications Blocked'
        : notificationPermission === 'unsupported'
          ? 'Notifications Unsupported'
          : 'Enable Notifications';

  return (
    <section
      id="scheduler"
      aria-label="Daily 08:00 AM EAT Auto-Scheduler"
      className="mt-6 space-y-3"
    >
      {!isOnline && (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-400/50 bg-amber-950/45 px-4 py-3 text-xs text-amber-100"
        >
          <div className="flex items-center gap-2.5">
            <WifiOff className="h-4 w-4 text-amber-300 shrink-0" aria-hidden="true" />
            <span>
              <strong>Offline-First Mode Active:</strong> Saved slips, bankroll ledger, favorites, and Red-Flag blacklist are running from your local machine.
              {queuedOfflineDate
                ? ` Scan for ${queuedOfflineDate} is queued and will auto-sync as soon as internet reconnects.`
                : ''}
            </span>
          </div>
        </div>
      )}

      {autoReadyBanner && (
        <div
          role="status"
          className="flex items-center justify-between gap-4 rounded-xl border border-emerald-400/50 bg-emerald-950/45 px-4 py-3 text-sm text-emerald-100"
        >
          <div className="flex items-center gap-2.5">
            <BellRing className="h-4 w-4 text-emerald-300 shrink-0" aria-hidden="true" />
            <span className="font-medium">{autoReadyBanner}</span>
          </div>
          <button
            type="button"
            onClick={onDismissAutoReadyBanner}
            aria-label="Dismiss notification banner"
            className="rounded p-1 text-emerald-200 hover:bg-emerald-900/50 hover:text-white"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      )}

      <div className="rounded-xl border border-[#136E80] bg-[#094B59] p-5">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          {/* Left: Live EAT Clock & 08:00 AM EAT Countdown */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-8">
            <div>
              <p className="text-xs font-medium text-teal-100/80">
                Live East Africa Time (UTC+3)
              </p>
              <div className="mt-1 flex items-baseline gap-2.5">
                <time
                  dateTime={now.toISOString()}
                  className="font-mono text-2xl font-bold tracking-tight text-white tabular-nums"
                >
                  {formatTimeEAT(now)}
                </time>
                <span className="text-xs text-teal-100/80">
                  {formatDisplayDateEAT(now)}
                </span>
              </div>
              <p className="mt-1 text-xs text-teal-200/75">
                {clock.isAfter0800EAT
                  ? hasTodaySlips
                    ? `Today's 5 slips are ready (${clock.dateEAT})`
                    : `Past 08:00 AM EAT · Today's slate awaiting generation`
                  : `Pre-08:00 AM EAT window · Scheduled scan pending`}
              </p>
            </div>

            <div className="sm:border-l sm:border-[#136E80] sm:pl-8">
              <p className="flex items-center gap-1.5 text-xs font-medium text-teal-100/80">
                <Clock className="h-3.5 w-3.5 text-teal-300" aria-hidden="true" />
                <span>Countdown to Next 08:00 AM EAT</span>
              </p>
              <p className="mt-1 font-mono text-2xl font-bold tracking-tight text-teal-200 tabular-nums">
                {clock.countdownFormatted}
              </p>
              <p className="mt-1 text-xs text-teal-200/75">
                {lastAutoRunDateEAT === clock.dateEAT
                  ? `Auto-run completed for ${clock.dateEAT}`
                  : 'Triggers automatically at 08:00:00 EAT'}
              </p>
            </div>
          </div>

          {/* Right: Controls */}
          <div className="flex flex-wrap items-center gap-3">
            {/* Auto-Run Daily Toggle */}
            <button
              type="button"
              role="switch"
              aria-checked={autoRunEnabled}
              onClick={onToggleAutoRun}
              className={`inline-flex items-center gap-2.5 rounded-lg border px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                autoRunEnabled
                  ? 'border-emerald-400/50 bg-emerald-950/35 text-emerald-100'
                  : 'border-[#1A8499] bg-[#05303A] text-teal-100 hover:border-teal-300'
              }`}
            >
              <span
                className={`relative inline-flex h-4 w-7 items-center rounded-full transition-colors ${
                  autoRunEnabled ? 'bg-emerald-400' : 'bg-[#1A8499]'
                }`}
              >
                <span
                  className={`inline-block h-3 w-3 transform rounded-full bg-[#042C35] transition-transform ${
                    autoRunEnabled ? 'translate-x-3.5' : 'translate-x-0.5'
                  }`}
                />
              </span>
              <span>Auto-Run Daily at 08:00 AM EAT</span>
            </button>

            {/* Enable Notifications Button */}
            <button
              type="button"
              onClick={onEnableNotifications}
              disabled={notificationPermission === 'unsupported'}
              className={`inline-flex items-center gap-2 rounded-lg border px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                notificationPermission === 'granted'
                  ? 'border-emerald-400/50 bg-[#05303A] text-emerald-200'
                  : notificationPermission === 'denied'
                    ? 'border-red-400/50 bg-red-950/35 text-red-200'
                    : 'border-[#1A8499] bg-[#05303A] text-teal-100 hover:border-teal-300'
              }`}
            >
              <Bell className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{notifButtonLabel}</span>
            </button>

            <button
              type="button"
              onClick={onTestChime}
              title="Test alert chime and notification"
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#1A8499] bg-[#05303A] px-3 py-2 text-xs font-medium text-teal-100 transition-colors hover:border-teal-300 hover:text-white whitespace-nowrap shrink-0"
            >
              <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Test Chime</span>
            </button>

            <select
              value={selectedProvider}
              onChange={(e) => onChangeProvider(e.target.value as AiProvider)}
              aria-label="Select AI Engine for scheduled scans"
              className="rounded-lg border border-[#1A8499] bg-[#05303A] px-3 py-2 text-xs font-medium text-white focus:border-teal-300 focus:outline-none"
            >
              <option value="auto">Auto AI</option>
              <option value="gemini">
                Gemini AI {providerAvailability.gemini ? '(Ready)' : '(Key Needed)'}
              </option>
              <option value="perplexity">
                Perplexity AI{' '}
                {providerAvailability.perplexity ? '(Ready)' : '(Key Needed)'}
              </option>
              <option value="claude">
                Claude AI {providerAvailability.claude ? '(Ready)' : '(Key Needed)'}
              </option>
            </select>

            <label className="flex items-center gap-2 text-xs text-teal-100">
              <span className="sr-only">Slate Date (EAT)</span>
              <input
                type="date"
                value={selectedDate}
                onChange={(e) => onChangeDate(e.target.value)}
                className="rounded-lg border border-[#1A8499] bg-[#05303A] px-3 py-2 font-mono text-xs text-white focus:border-teal-300 focus:outline-none tabular-nums"
              />
            </label>

            <button
              type="button"
              onClick={onGenerate}
              disabled={isGenerating}
              className="inline-flex items-center gap-2 rounded-lg bg-emerald-500 px-4 py-2 text-xs font-semibold text-[#042C35] transition-colors hover:bg-emerald-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-300 disabled:cursor-not-allowed disabled:bg-emerald-900/50 disabled:text-emerald-200/60 whitespace-nowrap shrink-0"
            >
              {isGenerating ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                  <span>Connecting to AI…</span>
                </>
              ) : (
                <>
                  <Search className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>
                    {isOnline ? 'Generate Slips' : 'Queue Scan (Offline)'}
                  </span>
                </>
              )}
            </button>
          </div>
        </div>

        {errorMessage && (
          <div
            role="alert"
            className="mt-4 rounded-lg border border-red-400/50 bg-red-950/45 px-4 py-3 text-sm text-red-100"
          >
            <strong className="font-semibold text-red-200">Scan Error: </strong>
            {errorMessage}
          </div>
        )}
      </div>
    </section>
  );
}
