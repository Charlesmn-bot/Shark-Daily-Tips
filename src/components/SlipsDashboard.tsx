import { useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  Download,
  Loader2,
  Search,
  Settings2,
  Sparkles,
} from 'lucide-react';
import {
  AiConfigSettings,
  AiProvider,
  AiProviderAvailability,
  DailySharkCard,
  SharkSlip,
  SlipNumber,
  SlipStatus,
  TIER_BLUEPRINTS,
  formatKES,
} from '../types/shark';
import { ActivePanel } from './HeaderBar';

interface SlipsDashboardProps {
  activeCard: DailySharkCard | undefined;
  selectedDate: string;
  onChangeDate: (date: string) => void;
  selectedProvider: AiProvider;
  onChangeProvider: (provider: AiProvider) => void;
  aiConfig: AiConfigSettings;
  onChangeAiConfig: (config: AiConfigSettings) => void;
  providerAvailability: AiProviderAvailability;
  isGenerating: boolean;
  isOnline: boolean;
  errorMessage: string | null;
  onGenerate: () => void;
  onExportCsv: () => void;
  onSetSlipStatus: (slipNumber: SlipNumber, status: SlipStatus) => void;
  onOpenPanel: (panel: ActivePanel) => void;
}

function SlipCard({
  slip,
  onSetStatus,
}: {
  slip: SharkSlip;
  onSetStatus: (status: SlipStatus) => void;
}) {
  const [expandedLegId, setExpandedLegId] = useState<string | null>(null);
  const probableWinKES = Math.round(slip.stakeKES * slip.totalSlipOdds);

  return (
    <article className="flex flex-col justify-between overflow-hidden rounded-xl border border-blue-200/80 bg-white shadow-md">
      {/* Compact Slip Header (Royal Stadium Blue Strip) */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-blue-900/10 bg-[#132968] px-3.5 py-2.5 text-white">
        <div className="min-w-0">
          <div className="flex items-baseline gap-1.5">
            <h2 className="font-display text-sm font-bold text-white">
              {slip.isBonus ? `Bonus Slip ${slip.slipNumber}` : `Slip ${slip.slipNumber}`}
            </h2>
            <span className="truncate text-xs font-medium text-green-300">
              · {slip.tierName}
            </span>
          </div>
          <p className="font-mono text-[11px] text-blue-100/80 tabular-nums">
            {slip.confidenceRating} · Target {slip.targetOddsRange}
          </p>
        </div>

        {/* Compact WIN / LOSS / PENDING Selector */}
        <div className="flex items-center gap-0.5 rounded-md bg-[#0B163B] p-0.5">
          {(['WIN', 'LOSS', 'PENDING'] as SlipStatus[]).map((statusOpt) => {
            const active = slip.status === statusOpt;
            const cls = active
              ? statusOpt === 'WIN'
                ? 'bg-green-500 text-slate-950'
                : statusOpt === 'LOSS'
                  ? 'bg-red-600 text-white'
                  : 'bg-amber-400 text-slate-950'
              : 'text-blue-100/75 hover:text-white';
            return (
              <button
                key={statusOpt}
                type="button"
                onClick={() => onSetStatus(statusOpt)}
                className={`rounded px-2 py-0.5 text-[10px] font-bold transition-colors whitespace-nowrap shrink-0 ${cls}`}
              >
                {statusOpt}
              </button>
            );
          })}
        </div>
      </div>

      {/* Compact Match Legs */}
      <div className="divide-y divide-slate-100 px-3.5">
        {slip.legs.length === 0 ? (
          <div className="py-4 text-center text-xs text-slate-500">
            No matches generated for this slip yet.
          </div>
        ) : (
          slip.legs.map((leg) => {
            const isOpen = expandedLegId === leg.id;
            return (
              <div key={leg.id} className="py-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h3 className="truncate text-sm font-bold text-slate-900">
                      {leg.match}
                    </h3>
                    <p className="font-mono text-[11px] text-slate-500 tabular-nums">
                      {leg.date} · {leg.kickoffEAT}
                    </p>
                  </div>

                  {leg.rationale && (
                    <button
                      type="button"
                      onClick={() => setExpandedLegId(isOpen ? null : leg.id)}
                      aria-expanded={isOpen}
                      className="inline-flex items-center gap-0.5 rounded border border-blue-200 bg-blue-50 px-2 py-0.5 text-[10px] font-semibold text-blue-900 hover:border-blue-400 hover:bg-blue-100 shrink-0"
                    >
                      {isOpen ? (
                        <ChevronDown className="h-3 w-3" aria-hidden="true" />
                      ) : (
                        <ChevronRight className="h-3 w-3" aria-hidden="true" />
                      )}
                      <span>Why</span>
                    </button>
                  )}
                </div>

                <div className="mt-1.5 grid grid-cols-1 gap-2 rounded-md border border-green-200 bg-green-50/80 px-2.5 py-1.5 sm:grid-cols-2">
                  <div className="min-w-0">
                    <p className="text-[10px] font-semibold text-slate-500">
                      Market
                    </p>
                    <p className="truncate text-xs font-bold text-green-800">
                      {leg.primarySelection}
                    </p>
                  </div>

                  <div className="min-w-0">
                    <p className="text-[10px] font-semibold text-slate-500">
                      Alternative Market
                    </p>
                    <p className="truncate text-xs font-semibold text-slate-800">
                      {leg.saferAlternative}
                    </p>
                  </div>
                </div>

                {isOpen && leg.rationale && (
                  <p className="mt-1.5 text-[11px] leading-relaxed text-slate-600">
                    {leg.rationale}
                  </p>
                )}
              </div>
            );
          })
        )}
      </div>

      {/* Compact Slip Financial Summary Footer */}
      <div className="grid grid-cols-3 divide-x divide-slate-200 border-t border-slate-200 bg-slate-50">
        <div className="px-3 py-2">
          <p className="text-[10px] font-medium text-slate-500">Total Odds</p>
          <p className="font-mono text-sm font-bold text-blue-900 tabular-nums">
            {slip.totalSlipOdds.toFixed(2)}
          </p>
        </div>

        <div className="px-3 py-2">
          <p className="text-[10px] font-medium text-slate-500">Wage Amount</p>
          <p className="font-mono text-sm font-bold text-slate-900 tabular-nums">
            {formatKES(slip.stakeKES)}
          </p>
        </div>

        <div className="px-3 py-2">
          <p className="text-[10px] font-medium text-slate-500">Probable Win</p>
          <p className="font-mono text-sm font-bold text-green-700 tabular-nums">
            {formatKES(probableWinKES)}
          </p>
        </div>
      </div>
    </article>
  );
}

export function SlipsDashboard({
  activeCard,
  selectedDate,
  onChangeDate,
  selectedProvider,
  onChangeProvider,
  aiConfig,
  onChangeAiConfig,
  providerAvailability,
  isGenerating,
  isOnline,
  errorMessage,
  onGenerate,
  onExportCsv,
  onSetSlipStatus,
  onOpenPanel,
}: SlipsDashboardProps) {
  const [showBonusLongshot, setShowBonusLongshot] = useState(false);

  const dailyFiveSlips = activeCard
    ? activeCard.slips.filter((s) => s.slipNumber >= 1 && s.slipNumber <= 5)
    : TIER_BLUEPRINTS.filter((t) => t.slipNumber <= 5).map((t) => ({
        id: `${selectedDate}-slip-${t.slipNumber}`,
        slipNumber: t.slipNumber,
        tierName: t.tierName,
        targetOddsRange: t.targetOddsRange,
        stakeKES: t.defaultStakeKES,
        totalSlipOdds: 0,
        confidenceRating: 'Awaiting Scan',
        status: 'PENDING' as SlipStatus,
        legs: [],
      }));

  const bonusSlip = activeCard?.slips.find((s) => s.slipNumber === 6);
  const hasAnyLegs = Boolean(
    activeCard && activeCard.slips.some((s) => s.legs.length > 0)
  );

  return (
    <section aria-label="Five Daily Slips Dashboard" className="py-5 pb-12">
      {/* Clean, Minimal Dashboard Action Bar */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-white">
            Today&apos;s 5 Slips
          </h1>
          <p className="mt-0.5 text-xs text-blue-100/90">
            Slate Date:{' '}
            <span className="font-mono font-semibold text-white tabular-nums">
              {selectedDate}
            </span>
            {activeCard?.providerUsed ? (
              <>
                {' · '}
                <span className="font-medium text-green-300">
                  {activeCard.providerUsed}
                </span>
              </>
            ) : null}
            {typeof activeCard?.latencyMs === 'number' && activeCard.latencyMs > 0 ? (
              <>
                {' · '}
                <span className="font-mono text-blue-100 tabular-nums">
                  {(activeCard.latencyMs / 1000).toFixed(1)}s
                </span>
              </>
            ) : null}
            {' · '}
            <button
              type="button"
              onClick={() => onOpenPanel('it')}
              className={`font-medium underline underline-offset-2 ${
                aiConfig.customPrompt.trim().length > 0
                  ? 'text-green-300 decoration-green-400/50 hover:text-white'
                  : 'text-blue-200 decoration-blue-300/40 hover:text-white'
              }`}
            >
              {aiConfig.customPrompt.trim().length > 0
                ? aiConfig.useExclusiveCustomPrompt
                  ? 'Prompt: Custom Exclusive'
                  : 'Prompt: Custom Blended'
                : 'Edit AI Prompt'}
            </button>
            {' · '}
            <button
              type="button"
              onClick={() => onOpenPanel('teams')}
              className="font-medium text-blue-200 underline decoration-blue-300/40 underline-offset-2 hover:text-white"
            >
              Favorites &amp; Blacklist
            </button>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <label className="flex items-center gap-1.5 text-xs text-white">
            <span className="sr-only">AI Engine</span>
            <select
              value={selectedProvider}
              onChange={(e) => onChangeProvider(e.target.value as AiProvider)}
              aria-label="Select AI Engine"
              className="rounded-lg border border-blue-400/40 bg-[#0B163B] px-3 py-2 text-xs font-semibold text-white focus:border-green-400 focus:outline-none"
            >
              <option value="auto">Auto AI (Gemini → Perplexity → Claude)</option>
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
          </label>

          {/* Fast vs Deep Google Search Toggle */}
          <div
            role="group"
            aria-label="Google Search Mode"
            className="flex items-center rounded-lg border border-blue-400/40 bg-[#0B163B] p-0.5 text-xs font-semibold"
          >
            <button
              type="button"
              onClick={() => onChangeAiConfig({ ...aiConfig, searchMode: 'fast' })}
              className={`rounded-md px-2.5 py-1.5 transition-colors whitespace-nowrap shrink-0 ${
                aiConfig.searchMode === 'fast'
                  ? 'bg-green-500 text-slate-950'
                  : 'text-blue-100/80 hover:text-white'
              }`}
            >
              Fast Search
            </button>
            <button
              type="button"
              onClick={() => onChangeAiConfig({ ...aiConfig, searchMode: 'deep' })}
              className={`rounded-md px-2.5 py-1.5 transition-colors whitespace-nowrap shrink-0 ${
                aiConfig.searchMode === 'deep'
                  ? 'bg-blue-600 text-white'
                  : 'text-blue-100/80 hover:text-white'
              }`}
            >
              Deep Google
            </button>
          </div>

          <input
            type="date"
            aria-label="Slate Date (EAT)"
            value={selectedDate}
            onChange={(e) => onChangeDate(e.target.value)}
            className="rounded-lg border border-blue-400/40 bg-[#0B163B] px-3 py-2 font-mono text-xs font-medium text-white focus:border-green-400 focus:outline-none tabular-nums"
          />

          <button
            type="button"
            onClick={onGenerate}
            disabled={isGenerating}
            className="inline-flex items-center gap-2 rounded-lg bg-green-500 px-4 py-2 text-xs font-bold text-slate-950 transition-colors hover:bg-green-400 disabled:cursor-not-allowed disabled:bg-green-900/50 disabled:text-green-200/60 whitespace-nowrap shrink-0"
          >
            {isGenerating ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                <span>Searching Google &amp; AI…</span>
              </>
            ) : (
              <>
                <Search className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{isOnline ? 'Generate Slips' : 'Queue Scan (Offline)'}</span>
              </>
            )}
          </button>

          {hasAnyLegs && (
            <button
              type="button"
              onClick={onExportCsv}
              className="inline-flex items-center gap-1.5 rounded-lg border border-blue-300/40 bg-[#172B66] px-3.5 py-2 text-xs font-semibold text-white hover:border-green-400 hover:bg-[#1E3A8A] whitespace-nowrap shrink-0"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Export .CSV</span>
            </button>
          )}
        </div>
      </div>

      {errorMessage && (
        <div
          role="alert"
          className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-900 shadow-sm"
        >
          <div>
            <strong className="font-bold text-red-950">Scan Error: </strong>
            {errorMessage}
          </div>
          <button
            type="button"
            onClick={() => onOpenPanel('it')}
            className="inline-flex items-center gap-1.5 rounded-lg border border-red-300 bg-white px-3 py-1.5 text-xs font-semibold text-red-900 hover:bg-red-100 whitespace-nowrap shrink-0"
          >
            <Settings2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Open IT &amp; AI Panel</span>
          </button>
        </div>
      )}

      {/* Compact Loading Skeleton */}
      {isGenerating ? (
        <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 5 }).map((_, idx) => (
            <div
              key={idx}
              className="h-44 animate-pulse rounded-xl border border-blue-200/50 bg-white/95 p-4"
            >
              <div className="h-4 w-36 rounded bg-blue-100" />
              <div className="mt-3 h-12 rounded bg-green-50" />
              <div className="mt-3 h-10 rounded bg-slate-100" />
            </div>
          ))}
        </div>
      ) : !hasAnyLegs ? (
        <div className="mt-5 rounded-xl border border-blue-300/40 bg-white/95 px-6 py-10 text-center text-slate-900 shadow-md">
          <p className="font-display text-lg font-bold text-slate-900">
            No slips generated for {selectedDate} yet
          </p>
          <p className="mx-auto mt-1.5 max-w-md text-xs leading-relaxed text-slate-600">
            Connected to Google Search Grounding, Perplexity AI, and Claude AI. Click Generate Slips to scan today&apos;s fixtures or paste your exact instructions in the IT &amp; AI panel.
          </p>
          <div className="mt-4 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={onGenerate}
              className="inline-flex items-center gap-2 rounded-lg bg-green-700 px-5 py-2 text-xs font-semibold text-white transition-colors hover:bg-green-600"
            >
              <Sparkles className="h-4 w-4" aria-hidden="true" />
              <span>Generate Slips</span>
            </button>

            <button
              type="button"
              onClick={() => onOpenPanel('it')}
              className="inline-flex items-center gap-2 rounded-lg border border-blue-300 bg-blue-50 px-4 py-2 text-xs font-semibold text-blue-900 transition-colors hover:bg-blue-100"
            >
              <Settings2 className="h-4 w-4" aria-hidden="true" />
              <span>AI Prompt &amp; IT Panel</span>
            </button>
          </div>
        </div>
      ) : (
        <>
          {/* 5 Compact, Easy-to-Read Slips (3x2 grid on wide desktop, 2-col tablet) */}
          <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
            {dailyFiveSlips.map((slip) => (
              <SlipCard
                key={slip.id}
                slip={slip}
                onSetStatus={(status) => onSetSlipStatus(slip.slipNumber, status)}
              />
            ))}
          </div>

          {/* Optional Toggle for Bonus Slip 6 */}
          {bonusSlip && bonusSlip.legs.length > 0 && (
            <div className="mt-5">
              <button
                type="button"
                onClick={() => setShowBonusLongshot((prev) => !prev)}
                className="text-xs font-semibold text-green-300 underline decoration-green-400/50 underline-offset-4 hover:text-white"
              >
                {showBonusLongshot
                  ? 'Hide Bonus 7-Day Weekly Longshot (Slip 6)'
                  : 'View Bonus 7-Day Weekly Longshot (Slip 6)'}
              </button>

              {showBonusLongshot && (
                <div className="mt-3 max-w-md">
                  <SlipCard
                    slip={bonusSlip}
                    onSetStatus={(status) =>
                      onSetSlipStatus(bonusSlip.slipNumber, status)
                    }
                  />
                </div>
              )}
            </div>
          )}
        </>
      )}
    </section>
  );
}
