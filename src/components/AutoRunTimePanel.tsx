import { FormEvent, useEffect, useState } from 'react';
import {
  Check,
  Clock,
  Lock,
  Play,
  RefreshCw,
  Unlock,
} from 'lucide-react';
import {
  AiConfigSettings,
  SchedulerSettings,
  formatDisplayDateEAT,
  formatTimeEAT,
  getEatClockParts,
  parseScheduledTimeEAT,
} from '../types/shark';

interface AutoRunTimePanelProps {
  schedulerSettings: SchedulerSettings;
  aiConfig: AiConfigSettings;
  isGenerating: boolean;
  isOnline: boolean;
  hasTodaySlips: boolean;
  todayLockedAtEAT?: string;
  onSaveScheduleTime: (timeEAT: string) => void;
  onToggleAutoRun: () => void;
  onToggleAutoStartOnLaunch: () => void;
  onToggleAutoDeepSearch: () => void;
  onToggleLockFirstPrediction: () => void;
  onTestAutoRunNow: () => void;
  onForceRegenerateFresh: () => void;
  onOpenITPanel: () => void;
}

const PRESET_EAT_TIMES = [
  '06:00',
  '07:00',
  '08:00',
  '09:00',
  '10:00',
  '12:00',
  '15:00',
  '18:00',
];

export function AutoRunTimePanel({
  schedulerSettings,
  aiConfig,
  isGenerating,
  isOnline,
  hasTodaySlips,
  todayLockedAtEAT,
  onSaveScheduleTime,
  onToggleAutoRun,
  onToggleAutoStartOnLaunch,
  onToggleAutoDeepSearch,
  onToggleLockFirstPrediction,
  onTestAutoRunNow,
  onForceRegenerateFresh,
  onOpenITPanel,
}: AutoRunTimePanelProps) {
  const scheduledTimeEAT = parseScheduledTimeEAT(
    schedulerSettings.autoRunTimeEAT
  ).normalized;
  const [draftTime, setDraftTime] = useState<string>(scheduledTimeEAT);
  const [savedFeedback, setSavedFeedback] = useState<boolean>(false);
  const [now, setNow] = useState<Date>(() => new Date());

  useEffect(() => {
    setDraftTime(scheduledTimeEAT);
  }, [scheduledTimeEAT]);

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const clock = getEatClockParts(now, scheduledTimeEAT);
  const lockEnabled = schedulerSettings.lockFirstPredictionOfDay !== false;

  function handleSaveSubmit(e: FormEvent) {
    e.preventDefault();
    const clean = parseScheduledTimeEAT(draftTime).normalized;
    setDraftTime(clean);
    onSaveScheduleTime(clean);
    setSavedFeedback(true);
    window.setTimeout(() => setSavedFeedback(false), 3000);
  }

  return (
    <section
      id="auto-run-time"
      aria-label="Auto-Run Time and Daily Prediction Lock"
      className="py-6 space-y-6"
    >
      {/* Header Row */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-white">
            Auto-Run Time &amp; Daily Lock
          </h1>
          <p className="mt-0.5 text-xs text-blue-100/90">
            Change your daily EAT (UTC+3) auto-run time, test auto-run immediately, and lock the first predictions of the day so repeat runs never shift your picks.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={onTestAutoRunNow}
            disabled={isGenerating}
            className="inline-flex items-center gap-1.5 rounded-lg bg-green-500 px-4 py-2 text-xs font-bold text-slate-950 transition-colors hover:bg-green-400 disabled:cursor-not-allowed disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            <Play className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{isGenerating ? 'Running Auto-Search…' : 'Test Auto-Run Now'}</span>
          </button>

          {hasTodaySlips && (
            <button
              type="button"
              onClick={onForceRegenerateFresh}
              disabled={isGenerating || !isOnline}
              className="inline-flex items-center gap-1.5 rounded-lg border border-blue-300/40 bg-[#172B66] px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:border-amber-300 hover:bg-[#1E3A8A] disabled:cursor-not-allowed disabled:opacity-50 whitespace-nowrap shrink-0"
            >
              <Unlock className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Unlock &amp; Regenerate Fresh</span>
            </button>
          )}
        </div>
      </div>

      {/* Main Grid: Change Auto-Run Time + Live EAT Diagnostics */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left: Time Picker & Presets */}
        <div className="rounded-xl border border-blue-200 bg-white p-5 text-slate-900 shadow-md lg:col-span-6">
          <div className="flex items-center justify-between gap-2 border-b border-blue-100 pb-3">
            <h2 className="flex items-center gap-2 font-display text-base font-bold text-slate-900">
              <Clock className="h-4 w-4 text-blue-700" aria-hidden="true" />
              <span>Set Daily Auto-Run Time (EAT / UTC+3)</span>
            </h2>
            <span className="font-mono text-xs font-bold text-green-700 tabular-nums">
              Active: {scheduledTimeEAT} EAT
            </span>
          </div>

          <form onSubmit={handleSaveSubmit} className="mt-4 space-y-4">
            <div className="flex flex-wrap items-end gap-3">
              <div>
                <label
                  htmlFor="auto-run-time-input"
                  className="block text-xs font-semibold text-slate-700"
                >
                  Choose Time (24-Hour EAT)
                </label>
                <input
                  id="auto-run-time-input"
                  type="time"
                  value={draftTime}
                  onChange={(e) => {
                    setDraftTime(e.target.value);
                    setSavedFeedback(false);
                  }}
                  required
                  className="mt-1.5 rounded-lg border border-blue-300 bg-slate-50 px-3.5 py-2 font-mono text-base font-bold text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none tabular-nums"
                />
              </div>

              <button
                type="submit"
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#132968] px-4 py-2.5 text-xs font-bold text-white transition-colors hover:bg-blue-800 whitespace-nowrap shrink-0"
              >
                <Check className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Save Auto-Run Time</span>
              </button>

              {savedFeedback && (
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-green-700">
                  <Check className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Schedule updated to {scheduledTimeEAT} EAT</span>
                </span>
              )}
            </div>

            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                Quick Preset Times (EAT)
              </p>
              <div className="mt-2 flex flex-wrap gap-2">
                {PRESET_EAT_TIMES.map((preset) => {
                  const isSelected = scheduledTimeEAT === preset;
                  return (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => {
                        setDraftTime(preset);
                        onSaveScheduleTime(preset);
                        setSavedFeedback(true);
                        window.setTimeout(() => setSavedFeedback(false), 3000);
                      }}
                      className={`rounded-lg border px-3 py-1.5 font-mono text-xs font-semibold transition-colors tabular-nums ${
                        isSelected
                          ? 'border-green-700 bg-green-700 text-white'
                          : 'border-blue-200 bg-blue-50 text-blue-900 hover:border-blue-400 hover:bg-blue-100'
                      }`}
                    >
                      {preset} EAT
                    </button>
                  );
                })}
              </div>
            </div>
          </form>

          {/* Switches */}
          <div className="mt-5 grid grid-cols-1 gap-2.5 border-t border-blue-100 pt-4 sm:grid-cols-2">
            <button
              type="button"
              role="switch"
              aria-checked={schedulerSettings.autoRunEnabled}
              onClick={onToggleAutoRun}
              className={`flex items-center justify-between gap-2 rounded-lg border px-3.5 py-2.5 text-xs font-semibold transition-colors ${
                schedulerSettings.autoRunEnabled
                  ? 'border-green-300 bg-green-50 text-green-950'
                  : 'border-blue-200 bg-slate-50 text-slate-700'
              }`}
            >
              <span>Daily Scheduled Auto-Run</span>
              <span className="font-mono text-[11px] font-bold">
                {schedulerSettings.autoRunEnabled ? 'ON' : 'OFF'}
              </span>
            </button>

            <button
              type="button"
              role="switch"
              aria-checked={schedulerSettings.autoStartOnLaunch !== false}
              onClick={onToggleAutoStartOnLaunch}
              className={`flex items-center justify-between gap-2 rounded-lg border px-3.5 py-2.5 text-xs font-semibold transition-colors ${
                schedulerSettings.autoStartOnLaunch !== false
                  ? 'border-green-300 bg-green-50 text-green-950'
                  : 'border-blue-200 bg-slate-50 text-slate-700'
              }`}
            >
              <span>Auto-Start on Open</span>
              <span className="font-mono text-[11px] font-bold">
                {schedulerSettings.autoStartOnLaunch !== false ? 'ON' : 'OFF'}
              </span>
            </button>

            <button
              type="button"
              role="switch"
              aria-checked={schedulerSettings.autoDeepSearch !== false}
              onClick={onToggleAutoDeepSearch}
              className={`flex items-center justify-between gap-2 rounded-lg border px-3.5 py-2.5 text-xs font-semibold transition-colors ${
                schedulerSettings.autoDeepSearch !== false
                  ? 'border-blue-300 bg-blue-50 text-blue-950'
                  : 'border-blue-200 bg-slate-50 text-slate-700'
              }`}
            >
              <span>Use Deep Search on Auto-Run</span>
              <span className="font-mono text-[11px] font-bold">
                {schedulerSettings.autoDeepSearch !== false ? 'ON' : 'OFF'}
              </span>
            </button>

            <button
              type="button"
              role="switch"
              aria-checked={lockEnabled}
              onClick={onToggleLockFirstPrediction}
              className={`flex items-center justify-between gap-2 rounded-lg border px-3.5 py-2.5 text-xs font-semibold transition-colors ${
                lockEnabled
                  ? 'border-green-300 bg-green-50 text-green-950'
                  : 'border-amber-300 bg-amber-50 text-amber-950'
              }`}
            >
              <span className="flex items-center gap-1.5">
                <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Lock 1st Prediction of Day</span>
              </span>
              <span className="font-mono text-[11px] font-bold">
                {lockEnabled ? 'LOCKED' : 'UNLOCKED'}
              </span>
            </button>
          </div>
        </div>

        {/* Right: Live Status & Solid Prediction Lock Diagnostics */}
        <div className="rounded-xl border border-blue-200 bg-white p-5 text-slate-900 shadow-md lg:col-span-6">
          <div className="flex items-center justify-between gap-2 border-b border-blue-100 pb-3">
            <h2 className="flex items-center gap-2 font-display text-base font-bold text-slate-900">
              <RefreshCw className="h-4 w-4 text-green-700" aria-hidden="true" />
              <span>Auto-Run Diagnostics &amp; Lock Status</span>
            </h2>
            <span className="font-mono text-xs text-slate-500 tabular-nums">
              {clock.dateEAT}
            </span>
          </div>

          <dl className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="rounded-lg border border-blue-100 bg-slate-50 p-3.5">
              <dt className="text-[11px] font-semibold text-slate-500">
                Current Live EAT Clock
              </dt>
              <dd className="mt-1 font-mono text-lg font-bold text-slate-900 tabular-nums">
                {formatTimeEAT(now)}
              </dd>
              <p className="text-[11px] text-slate-600">{formatDisplayDateEAT(now)}</p>
            </div>

            <div className="rounded-lg border border-blue-100 bg-slate-50 p-3.5">
              <dt className="text-[11px] font-semibold text-slate-500">
                Countdown to {scheduledTimeEAT} EAT
              </dt>
              <dd className="mt-1 font-mono text-lg font-bold text-blue-900 tabular-nums">
                {clock.countdownFormatted}
              </dd>
              <p className="text-[11px] text-slate-600">
                {clock.isAfterScheduledEAT
                  ? `Daily trigger window (${scheduledTimeEAT} EAT) is active`
                  : `Waiting for ${scheduledTimeEAT} EAT`}
              </p>
            </div>
          </dl>

          <div className="mt-4 space-y-2.5 rounded-lg border border-green-200 bg-green-50/70 p-4 text-xs text-slate-800">
            <p className="font-bold text-green-950">
              Solid Daily Prediction Protection
            </p>
            <p className="leading-relaxed">
              {lockEnabled
                ? 'Active: Once today’s first solid 5 slips are generated, repeat runs automatically stick to that first prediction set so odds and picks remain consistent all day.'
                : 'Disabled: Repeat runs will query AI fresh each time instead of holding the first predictions of the day.'}
            </p>
            <p className="font-mono text-[11px] text-green-900">
              {hasTodaySlips
                ? `Today (${clock.dateEAT}): Locked${
                    todayLockedAtEAT ? ` at ${todayLockedAtEAT}` : ''
                  }`
                : `Today (${clock.dateEAT}): No slips locked yet — ready to auto-run.`}
            </p>
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-blue-100 pt-3 text-xs text-slate-600">
            <span>
              AI Prompt:{' '}
              <strong className="text-slate-900">
                {aiConfig.customPrompt.trim().length > 0
                  ? aiConfig.useExclusiveCustomPrompt
                    ? 'Custom Exclusive Prompt Active'
                    : 'Custom Blended Prompt Active'
                  : 'Built-in 3-Phase Strategy'}
              </strong>
            </span>
            <button
              type="button"
              onClick={onOpenITPanel}
              className="font-semibold text-blue-800 underline decoration-blue-400 underline-offset-2 hover:text-blue-950"
            >
              Edit AI Prompt
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
