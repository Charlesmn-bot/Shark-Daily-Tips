import { useEffect, useState } from 'react';
import {
  Bell,
  BellRing,
  Clock,
  Loader2,
  Play,
  Search,
  Volume2,
  WifiOff,
  X,
} from 'lucide-react';
import {
  AiConfigSettings,
  AiProvider,
  AiProviderAvailability,
  formatDisplayDateEAT,
  formatTimeEAT,
  getEatClockParts,
  parseScheduledTimeEAT,
} from '../types/shark';
import { BrowserNotificationPermission } from '../utils/notifications';

interface AutoSchedulerPanelProps {
  selectedDate: string;
  onChangeDate: (date: string) => void;
  selectedProvider: AiProvider;
  onChangeProvider: (provider: AiProvider) => void;
  providerAvailability: AiProviderAvailability;
  autoRunEnabled: boolean;
  autoRunTimeEAT?: string;
  onToggleAutoRun: () => void;
  autoDeepSearch: boolean;
  onToggleAutoDeepSearch: () => void;
  autoStartOnLaunch: boolean;
  onToggleAutoStartOnLaunch: () => void;
  aiConfig: AiConfigSettings;
  onOpenITPanel: () => void;
  onOpenAutoRunTimeTab: () => void;
  onTestAutoRunNow: () => void;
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
  autoRunTimeEAT = '08:00',
  onToggleAutoRun,
  autoDeepSearch,
  onToggleAutoDeepSearch,
  autoStartOnLaunch,
  onToggleAutoStartOnLaunch,
  aiConfig,
  onOpenITPanel,
  onOpenAutoRunTimeTab,
  onTestAutoRunNow,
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

  const scheduledTime = parseScheduledTimeEAT(autoRunTimeEAT).normalized;
  const clock = getEatClockParts(now, scheduledTime);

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
      aria-label={`Daily ${scheduledTime} EAT Auto-Scheduler`}
      className="mt-6 space-y-3"
    >
      {!isOnline && (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs text-amber-950 shadow-md"
        >
          <div className="flex items-center gap-2.5">
            <WifiOff className="h-4 w-4 text-amber-700 shrink-0" aria-hidden="true" />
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
          className="flex items-center justify-between gap-4 rounded-xl border border-green-300 bg-green-50 px-4 py-3 text-sm text-green-950 shadow-md"
        >
          <div className="flex items-center gap-2.5">
            <BellRing className="h-4 w-4 text-green-700 shrink-0" aria-hidden="true" />
            <span className="font-semibold">{autoReadyBanner}</span>
          </div>
          <button
            type="button"
            onClick={onDismissAutoReadyBanner}
            aria-label="Dismiss notification banner"
            className="rounded p-1 text-green-700 hover:bg-green-100 hover:text-green-950"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      )}

      <div className="rounded-xl border border-blue-200 bg-white p-5 text-slate-900 shadow-md">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          {/* Left: Live EAT Clock & Custom Scheduled EAT Countdown */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-8">
            <div>
              <p className="text-xs font-semibold text-slate-500">
                Live East Africa Time (UTC+3)
              </p>
              <div className="mt-1 flex items-baseline gap-2.5">
                <time
                  dateTime={now.toISOString()}
                  className="font-mono text-2xl font-bold tracking-tight text-slate-900 tabular-nums"
                >
                  {formatTimeEAT(now)}
                </time>
                <span className="text-xs text-slate-600">
                  {formatDisplayDateEAT(now)}
                </span>
              </div>
              <p className="mt-1 text-xs text-slate-600">
                {clock.isAfterScheduledEAT
                  ? hasTodaySlips
                    ? `Today's 5 slips are ready (${clock.dateEAT})`
                    : `Past ${scheduledTime} EAT · Today's slate awaiting generation`
                  : `Pre-${scheduledTime} EAT window · Scheduled scan pending`}
              </p>
            </div>

            <div className="sm:border-l sm:border-blue-100 sm:pl-8">
              <p className="flex items-center gap-1.5 text-xs font-semibold text-slate-500">
                <Clock className="h-3.5 w-3.5 text-blue-700" aria-hidden="true" />
                <span>Countdown to Next {scheduledTime} EAT</span>
              </p>
              <p className="mt-1 font-mono text-2xl font-bold tracking-tight text-blue-900 tabular-nums">
                {clock.countdownFormatted}
              </p>
              <p className="mt-1 text-xs text-slate-600">
                {lastAutoRunDateEAT === clock.dateEAT
                  ? `Auto-run completed for ${clock.dateEAT}`
                  : `Triggers automatically at ${scheduledTime}:00 EAT`}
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
              className={`inline-flex items-center gap-2.5 rounded-lg border px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                autoRunEnabled
                  ? 'border-green-300 bg-green-50 text-green-950'
                  : 'border-blue-200 bg-slate-50 text-slate-700 hover:border-blue-400'
              }`}
            >
              <span
                className={`relative inline-flex h-4 w-7 items-center rounded-full transition-colors ${
                  autoRunEnabled ? 'bg-green-600' : 'bg-slate-300'
                }`}
              >
                <span
                  className={`inline-block h-3 w-3 transform rounded-full bg-white transition-transform ${
                    autoRunEnabled ? 'translate-x-3.5' : 'translate-x-0.5'
                  }`}
                />
              </span>
              <span>Auto-Run {scheduledTime} EAT</span>
            </button>

            {/* Auto-Start on App Launch Toggle */}
            <button
              type="button"
              role="switch"
              aria-checked={autoStartOnLaunch}
              onClick={onToggleAutoStartOnLaunch}
              className={`inline-flex items-center gap-2.5 rounded-lg border px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                autoStartOnLaunch
                  ? 'border-green-300 bg-green-50 text-green-950'
                  : 'border-blue-200 bg-slate-50 text-slate-700 hover:border-blue-400'
              }`}
            >
              <span
                className={`relative inline-flex h-4 w-7 items-center rounded-full transition-colors ${
                  autoStartOnLaunch ? 'bg-green-600' : 'bg-slate-300'
                }`}
              >
                <span
                  className={`inline-block h-3 w-3 transform rounded-full bg-white transition-transform ${
                    autoStartOnLaunch ? 'translate-x-3.5' : 'translate-x-0.5'
                  }`}
                />
              </span>
              <span>Auto-Start on Open</span>
            </button>

            {/* Force Deep Search on Auto-Start Toggle */}
            <button
              type="button"
              role="switch"
              aria-checked={autoDeepSearch}
              onClick={onToggleAutoDeepSearch}
              className={`inline-flex items-center gap-2.5 rounded-lg border px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                autoDeepSearch
                  ? 'border-blue-300 bg-blue-50 text-blue-950'
                  : 'border-blue-200 bg-slate-50 text-slate-700 hover:border-blue-400'
              }`}
            >
              <span
                className={`relative inline-flex h-4 w-7 items-center rounded-full transition-colors ${
                  autoDeepSearch ? 'bg-blue-700' : 'bg-slate-300'
                }`}
              >
                <span
                  className={`inline-block h-3 w-3 transform rounded-full bg-white transition-transform ${
                    autoDeepSearch ? 'translate-x-3.5' : 'translate-x-0.5'
                  }`}
                />
              </span>
              <span>Deep Search on Auto-Start</span>
            </button>

            <button
              type="button"
              onClick={onTestAutoRunNow}
              disabled={isGenerating}
              className="inline-flex items-center gap-1.5 rounded-lg border border-green-700 bg-white px-3 py-2 text-xs font-semibold text-green-800 transition-colors hover:bg-green-50 disabled:opacity-50 whitespace-nowrap shrink-0"
            >
              <Play className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Test Auto-Run</span>
            </button>

            {/* Enable Notifications Button */}
            <button
              type="button"
              onClick={onEnableNotifications}
              disabled={notificationPermission === 'unsupported'}
              className={`inline-flex items-center gap-2 rounded-lg border px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                notificationPermission === 'granted'
                  ? 'border-green-300 bg-green-50 text-green-900'
                  : notificationPermission === 'denied'
                    ? 'border-red-300 bg-red-50 text-red-900'
                    : 'border-blue-200 bg-white text-slate-800 hover:border-blue-400'
              }`}
            >
              <Bell className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{notifButtonLabel}</span>
            </button>

            <button
              type="button"
              onClick={onTestChime}
              title="Test alert chime and notification"
              className="inline-flex items-center gap-1.5 rounded-lg border border-blue-200 bg-white px-3 py-2 text-xs font-semibold text-slate-800 transition-colors hover:border-blue-400 hover:bg-blue-50 whitespace-nowrap shrink-0"
            >
              <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Test Chime</span>
            </button>

            <select
              value={selectedProvider}
              onChange={(e) => onChangeProvider(e.target.value as AiProvider)}
              aria-label="Select AI Engine for scheduled scans"
              className="rounded-lg border border-blue-200 bg-white px-3 py-2 text-xs font-semibold text-slate-900 focus:border-blue-600 focus:outline-none"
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

            <label className="flex items-center gap-2 text-xs text-slate-700">
              <span className="sr-only">Slate Date (EAT)</span>
              <input
                type="date"
                value={selectedDate}
                onChange={(e) => onChangeDate(e.target.value)}
                className="rounded-lg border border-blue-200 bg-white px-3 py-2 font-mono text-xs font-medium text-slate-900 focus:border-blue-600 focus:outline-none tabular-nums"
              />
            </label>

            <button
              type="button"
              onClick={onGenerate}
              disabled={isGenerating}
              className="inline-flex items-center gap-2 rounded-lg bg-green-700 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-green-600 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-green-500 disabled:cursor-not-allowed disabled:bg-green-900/40 whitespace-nowrap shrink-0"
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

        {/* Auto-Start Deep Search + AI Prompt Binding Summary */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-blue-100 pt-3 text-xs">
          <div className="text-slate-700">
            <span className="font-semibold text-slate-900">Scheduled Time: </span>
            <span className="font-mono font-bold text-blue-900">{scheduledTime} EAT</span>
            {' · '}
            <span className="font-semibold text-slate-900">Auto-Start Search: </span>
            <span className="font-semibold text-blue-800">
              {autoDeepSearch
                ? 'Deep Google Search'
                : aiConfig.searchMode === 'deep'
                  ? 'Deep Google Search'
                  : 'Fast Search'}
            </span>
            {' · '}
            <span className="font-semibold text-slate-900">AI Instruction Prompt: </span>
            {aiConfig.customPrompt.trim().length > 0 ? (
              <span className="font-semibold text-green-700">
                {aiConfig.useExclusiveCustomPrompt
                  ? `Custom Exclusive (${aiConfig.customPrompt.trim().length} chars)`
                  : `Custom Blended (${aiConfig.customPrompt.trim().length} chars)`}
              </span>
            ) : (
              <span className="text-slate-600">Built-in Default (No custom prompt pasted yet)</span>
            )}
          </div>

          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={onOpenAutoRunTimeTab}
              className="font-semibold text-green-800 underline decoration-green-400 underline-offset-2 hover:text-green-950"
            >
              Change Auto-Run Time
            </button>
            <button
              type="button"
              onClick={onOpenITPanel}
              className="font-semibold text-blue-800 underline decoration-blue-400 underline-offset-2 hover:text-blue-950"
            >
              Edit AI Instruction Prompt
            </button>
          </div>
        </div>

        {errorMessage && (
          <div
            role="alert"
            className="mt-4 rounded-lg border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-900"
          >
            <strong className="font-bold text-red-950">Scan Error: </strong>
            {errorMessage}
          </div>
        )}
      </div>
    </section>
  );
}
