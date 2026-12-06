import { useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  Download,
  Loader2,
  Search,
  Sparkles,
} from 'lucide-react';
import {
  AiProvider,
  AiProviderAvailability,
  DailySharkCard,
  SharkSlip,
  SlipNumber,
  SlipStatus,
  TIER_BLUEPRINTS,
  formatKES,
} from '../types/shark';

interface SlipsDashboardProps {
  activeCard: DailySharkCard | undefined;
  selectedDate: string;
  onChangeDate: (date: string) => void;
  selectedProvider: AiProvider;
  onChangeProvider: (provider: AiProvider) => void;
  providerAvailability: AiProviderAvailability;
  isGenerating: boolean;
  isOnline: boolean;
  errorMessage: string | null;
  onGenerate: () => void;
  onExportCsv: () => void;
  onSetSlipStatus: (slipNumber: SlipNumber, status: SlipStatus) => void;
  onOpenPanel: (panel: 'teams' | 'bankroll' | 'scheduler') => void;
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
    <article className="flex flex-col justify-between rounded-xl border border-[#136E80] bg-[#094B59]">
      {/* Slip Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#136E80] px-5 py-4">
        <div>
          <div className="flex items-baseline gap-2">
            <h2 className="font-display text-lg font-bold text-white">
              {slip.isBonus ? `Bonus Slip ${slip.slipNumber}` : `Slip ${slip.slipNumber}`}
            </h2>
            <span className="text-sm font-medium text-teal-200">
              · {slip.tierName}
            </span>
          </div>
          <p className="mt-0.5 font-mono text-xs text-teal-200/75 tabular-nums">
            Confidence: {slip.confidenceRating} · Target {slip.targetOddsRange}
          </p>
        </div>

        {/* Simple WIN / LOSS / PENDING Selector */}
        <div className="flex items-center gap-1 rounded-lg bg-[#05303A] p-1">
          {(['WIN', 'LOSS', 'PENDING'] as SlipStatus[]).map((statusOpt) => {
            const active = slip.status === statusOpt;
            const cls = active
              ? statusOpt === 'WIN'
                ? 'bg-emerald-500 text-[#042C35]'
                : statusOpt === 'LOSS'
                  ? 'bg-red-500 text-white'
                  : 'bg-amber-400 text-[#042C35]'
              : 'text-teal-100/75 hover:text-white';
            return (
              <button
                key={statusOpt}
                type="button"
                onClick={() => onSetStatus(statusOpt)}
                className={`rounded-md px-2.5 py-1 text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 ${cls}`}
              >
                {statusOpt}
              </button>
            );
          })}
        </div>
      </div>

      {/* Match Legs */}
      <div className="divide-y divide-[#136E80] px-5">
        {slip.legs.length === 0 ? (
          <div className="py-6 text-center text-xs text-teal-200/70">
            No matches generated for this slip yet.
          </div>
        ) : (
          slip.legs.map((leg) => {
            const isOpen = expandedLegId === leg.id;
            return (
              <div key={leg.id} className="py-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="text-base font-semibold text-white">
                      {leg.match}
                    </h3>
                    <p className="mt-0.5 font-mono text-xs text-teal-200/75 tabular-nums">
                      {leg.date} · {leg.kickoffEAT}
                    </p>
                  </div>

                  {leg.rationale && (
                    <button
                      type="button"
                      onClick={() => setExpandedLegId(isOpen ? null : leg.id)}
                      aria-expanded={isOpen}
                      className="inline-flex items-center gap-1 rounded-md border border-[#1A8499] bg-[#05303A] px-2.5 py-1 text-[11px] font-medium text-teal-100 hover:border-teal-300 hover:text-white shrink-0"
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

                <div className="mt-3 grid grid-cols-1 gap-3 rounded-lg bg-[#05303A] p-3 sm:grid-cols-2">
                  <div>
                    <p className="text-[11px] font-medium text-teal-200/75">
                      Market
                    </p>
                    <p className="mt-0.5 text-sm font-semibold text-emerald-300">
                      {leg.primarySelection}
                    </p>
                  </div>

                  <div>
                    <p className="text-[11px] font-medium text-teal-200/75">
                      Alternative Market
                    </p>
                    <p className="mt-0.5 text-sm font-medium text-teal-50">
                      {leg.saferAlternative}
                    </p>
                  </div>
                </div>

                {isOpen && leg.rationale && (
                  <p className="mt-2.5 text-xs leading-relaxed text-teal-100/90">
                    {leg.rationale}
                  </p>
                )}
              </div>
            );
          })
        )}
      </div>

      {/* Slip Financial Summary Footer */}
      <div className="grid grid-cols-3 divide-x divide-[#136E80] rounded-b-xl border-t border-[#136E80] bg-[#05303A]">
        <div className="px-4 py-3.5">
          <p className="text-[11px] font-medium text-teal-200/75">Total Odds</p>
          <p className="mt-0.5 font-mono text-base font-bold text-white tabular-nums">
            {slip.totalSlipOdds.toFixed(2)}
          </p>
        </div>

        <div className="px-4 py-3.5">
          <p className="text-[11px] font-medium text-teal-200/75">Wage Amount</p>
          <p className="mt-0.5 font-mono text-base font-bold text-white tabular-nums">
            {formatKES(slip.stakeKES)}
          </p>
        </div>

        <div className="px-4 py-3.5">
          <p className="text-[11px] font-medium text-teal-200/75">Probable Win</p>
          <p className="mt-0.5 font-mono text-base font-bold text-emerald-300 tabular-nums">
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
    <section aria-label="Five Daily Slips Dashboard" className="py-6">
      {/* Clean, Minimal Dashboard Action Bar */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-white">
            Today&apos;s 5 Slips
          </h1>
          <p className="mt-0.5 text-xs text-teal-100/80">
            Slate Date:{' '}
            <span className="font-mono text-white tabular-nums">{selectedDate}</span>
            {activeCard?.providerUsed ? (
              <>
                {' · '}
                <span className="text-emerald-300">
                  Generated by {activeCard.providerUsed}
                </span>
              </>
            ) : null}
            {' · '}
            <button
              type="button"
              onClick={() => onOpenPanel('teams')}
              className="underline decoration-teal-300/40 underline-offset-2 hover:text-white"
            >
              Manage Favorites &amp; Blacklist
            </button>
            {' · '}
            <button
              type="button"
              onClick={() => onOpenPanel('bankroll')}
              className="underline decoration-teal-300/40 underline-offset-2 hover:text-white"
            >
              View Bankroll &amp; Calendars
            </button>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <label className="flex items-center gap-1.5 text-xs text-teal-100">
            <span className="sr-only">AI Engine</span>
            <select
              value={selectedProvider}
              onChange={(e) => onChangeProvider(e.target.value as AiProvider)}
              aria-label="Select AI Engine"
              className="rounded-lg border border-[#1A8499] bg-[#05303A] px-3 py-2 text-xs font-medium text-white focus:border-teal-300 focus:outline-none"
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

          <input
            type="date"
            aria-label="Slate Date (EAT)"
            value={selectedDate}
            onChange={(e) => onChangeDate(e.target.value)}
            className="rounded-lg border border-[#1A8499] bg-[#05303A] px-3 py-2 font-mono text-xs text-white focus:border-teal-300 focus:outline-none tabular-nums"
          />

          <button
            type="button"
            onClick={onGenerate}
            disabled={isGenerating}
            className="inline-flex items-center gap-2 rounded-lg bg-emerald-500 px-4 py-2 text-xs font-semibold text-[#042C35] transition-colors hover:bg-emerald-400 disabled:cursor-not-allowed disabled:bg-emerald-900/50 disabled:text-emerald-200/60 whitespace-nowrap shrink-0"
          >
            {isGenerating ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                <span>Connecting to AI…</span>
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
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#1A8499] bg-[#094B59] px-3.5 py-2 text-xs font-semibold text-teal-50 hover:border-teal-300 hover:bg-[#0D5D6E] whitespace-nowrap shrink-0"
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
          className="mt-4 rounded-xl border border-red-400/50 bg-red-950/45 px-4 py-3 text-sm text-red-100"
        >
          <strong className="font-semibold text-red-200">Scan Error: </strong>
          {errorMessage}
        </div>
      )}

      {/* Loading Skeleton */}
      {isGenerating ? (
        <div className="mt-6 grid grid-cols-1 gap-5 lg:grid-cols-2">
          {Array.from({ length: 5 }).map((_, idx) => (
            <div
              key={idx}
              className="h-56 animate-pulse rounded-xl border border-[#136E80] bg-[#094B59] p-5"
            >
              <div className="h-5 w-44 rounded bg-[#0E6476]" />
              <div className="mt-4 h-16 rounded bg-[#05303A]" />
              <div className="mt-4 h-12 rounded bg-[#05303A]" />
            </div>
          ))}
        </div>
      ) : !hasAnyLegs ? (
        <div className="mt-6 rounded-xl border border-[#136E80] bg-[#094B59] px-6 py-16 text-center">
          <p className="font-display text-lg font-semibold text-white">
            No slips generated for {selectedDate} yet
          </p>
          <p className="mx-auto mt-1.5 max-w-md text-xs leading-relaxed text-teal-100/80">
            Select Gemini AI, Perplexity AI, Claude AI, or Auto failover and click Generate Slips to run the forensic prompt and populate all 5 slips.
          </p>
          <button
            type="button"
            onClick={onGenerate}
            className="mt-5 inline-flex items-center gap-2 rounded-lg bg-emerald-500 px-5 py-2.5 text-xs font-semibold text-[#042C35] transition-colors hover:bg-emerald-400"
          >
            <Sparkles className="h-4 w-4" aria-hidden="true" />
            <span>Generate Slips</span>
          </button>
        </div>
      ) : (
        <>
          {/* 5 Separate Easy-to-Read Slips */}
          <div className="mt-6 grid grid-cols-1 gap-5 lg:grid-cols-2">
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
            <div className="mt-6">
              <button
                type="button"
                onClick={() => setShowBonusLongshot((prev) => !prev)}
                className="text-xs font-semibold text-teal-200 underline decoration-teal-400/40 underline-offset-4 hover:text-white"
              >
                {showBonusLongshot
                  ? 'Hide Bonus 7-Day Weekly Longshot (Slip 6)'
                  : 'View Bonus 7-Day Weekly Longshot (Slip 6)'}
              </button>

              {showBonusLongshot && (
                <div className="mt-4 max-w-2xl">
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
