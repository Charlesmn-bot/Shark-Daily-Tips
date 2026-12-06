import { Fragment, useMemo, useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  Download,
  Search,
  Sparkles,
} from 'lucide-react';
import {
  DailySharkCard,
  SlipNumber,
  SlipStatus,
  TIER_BLUEPRINTS,
  formatKES,
} from '../types/shark';

interface PortfolioSectionProps {
  activeCard: DailySharkCard | undefined;
  selectedDate: string;
  isGenerating: boolean;
  onGenerate: () => void;
  onExportCsv: () => void;
  onSetSlipStatus: (slipNumber: SlipNumber, status: SlipStatus) => void;
}

type FilterTab = 'ALL' | SlipNumber;

export function PortfolioSection({
  activeCard,
  selectedDate,
  isGenerating,
  onGenerate,
  onExportCsv,
  onSetSlipStatus,
}: PortfolioSectionProps) {
  const [activeTab, setActiveTab] = useState<FilterTab>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [expandedLegIds, setExpandedLegIds] = useState<Record<string, boolean>>({});

  const visibleRows = useMemo(() => {
    if (!activeCard) return [];
    const query = searchQuery.trim().toLowerCase();

    const rows: Array<{
      slipNumber: SlipNumber;
      tierName: string;
      stakeKES: number;
      totalSlipOdds: number;
      confidenceRating: string;
      status: SlipStatus;
      isBonus: boolean;
      legId: string;
      date: string;
      kickoffEAT: string;
      match: string;
      primarySelection: string;
      saferAlternative: string;
      rationale: string;
    }> = [];

    for (const slip of activeCard.slips) {
      if (activeTab !== 'ALL' && slip.slipNumber !== activeTab) continue;
      for (const leg of slip.legs) {
        if (
          query &&
          !leg.match.toLowerCase().includes(query) &&
          !leg.primarySelection.toLowerCase().includes(query) &&
          !slip.tierName.toLowerCase().includes(query)
        ) {
          continue;
        }
        rows.push({
          slipNumber: slip.slipNumber,
          tierName: slip.tierName,
          stakeKES: slip.stakeKES,
          totalSlipOdds: slip.totalSlipOdds,
          confidenceRating: slip.confidenceRating,
          status: slip.status,
          isBonus: Boolean(slip.isBonus),
          legId: leg.id,
          date: leg.date || activeCard.dateEAT,
          kickoffEAT: leg.kickoffEAT,
          match: leg.match,
          primarySelection: leg.primarySelection,
          saferAlternative: leg.saferAlternative,
          rationale: leg.rationale,
        });
      }
    }
    return rows;
  }, [activeCard, activeTab, searchQuery]);

  const activeSlipSummary = useMemo(() => {
    if (!activeCard || activeTab === 'ALL') return null;
    return activeCard.slips.find((s) => s.slipNumber === activeTab) ?? null;
  }, [activeCard, activeTab]);

  const allExpanded =
    visibleRows.length > 0 && visibleRows.every((r) => Boolean(expandedLegIds[r.legId]));

  function toggleLeg(legId: string) {
    setExpandedLegIds((prev) => ({
      ...prev,
      [legId]: !prev[legId],
    }));
  }

  function toggleAllExpanded() {
    if (allExpanded) {
      setExpandedLegIds({});
    } else {
      const next: Record<string, boolean> = {};
      for (const row of visibleRows) {
        next[row.legId] = true;
      }
      setExpandedLegIds(next);
    }
  }

  return (
    <section id="portfolio" aria-label="5-Slip Portfolio" className="mt-8 pb-12">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="font-display text-xl font-bold tracking-tight text-slate-900">
            5-Slip + Weekly Longshot Portfolio
          </h2>
          <p className="mt-0.5 text-xs text-slate-600">
            Click any leg row to expand its 2-sentence forensic Shark Rationale. Match titles exclude leagues; selections exclude individual leg odds.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Filter team or market…"
              className="w-52 rounded-lg border border-cyan-300 bg-white py-1.5 pl-8 pr-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-cyan-600 focus:outline-none"
            />
          </div>

          <button
            type="button"
            onClick={toggleAllExpanded}
            disabled={visibleRows.length === 0}
            className="rounded-lg border border-cyan-300 bg-white px-3 py-1.5 text-xs font-semibold text-cyan-900 transition-colors hover:border-cyan-500 hover:bg-cyan-50 disabled:cursor-not-allowed disabled:opacity-40 whitespace-nowrap shrink-0"
          >
            {allExpanded ? 'Collapse All Rationales' : 'Expand All Rationales'}
          </button>

          <button
            type="button"
            onClick={onExportCsv}
            disabled={!activeCard || visibleRows.length === 0}
            className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-600 bg-emerald-700 px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-emerald-600 disabled:cursor-not-allowed disabled:opacity-40 whitespace-nowrap shrink-0"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Export to Excel (.CSV)</span>
          </button>
        </div>
      </div>

      {/* Filterable Segmented Tabs */}
      <div
        role="tablist"
        aria-label="Slip tier filter"
        className="mt-4 flex items-center gap-1.5 overflow-x-auto rounded-xl border border-cyan-200 bg-white p-1.5 shadow-xs"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'ALL'}
          onClick={() => setActiveTab('ALL')}
          className={`rounded-lg px-3 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
            activeTab === 'ALL'
              ? 'bg-cyan-700 text-white'
              : 'text-slate-700 hover:bg-cyan-50 hover:text-slate-950'
          }`}
        >
          All Slips
        </button>

        {TIER_BLUEPRINTS.map((tier) => {
          const isSelected = activeTab === tier.slipNumber;
          return (
            <button
              key={tier.slipNumber}
              type="button"
              role="tab"
              aria-selected={isSelected}
              onClick={() => setActiveTab(tier.slipNumber)}
              className={`rounded-lg px-3 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                isSelected
                  ? 'bg-emerald-700 text-white'
                  : 'text-slate-700 hover:bg-cyan-50 hover:text-slate-950'
              }`}
            >
              {tier.tabLabel}
            </button>
          );
        })}
      </div>

      {/* Selected Slip Quick Summary Strip */}
      {activeSlipSummary && (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-4 rounded-xl border border-cyan-200 bg-white px-4 py-3 text-xs shadow-xs">
          <div className="flex flex-wrap items-center gap-4 text-slate-700">
            <span>
              <strong className="font-bold text-slate-900">
                Slip {activeSlipSummary.slipNumber}: {activeSlipSummary.tierName}
              </strong>
            </span>
            <span aria-hidden="true" className="text-slate-300">
              ·
            </span>
            <span>
              Stake:{' '}
              <strong className="font-mono text-slate-900 tabular-nums">
                {formatKES(activeSlipSummary.stakeKES)}
              </strong>
            </span>
            <span aria-hidden="true" className="text-slate-300">
              ·
            </span>
            <span>
              Total Odds:{' '}
              <strong className="font-mono text-emerald-700 tabular-nums">
                {activeSlipSummary.totalSlipOdds.toFixed(2)}
              </strong>
            </span>
            <span aria-hidden="true" className="text-slate-300">
              ·
            </span>
            <span>
              Potential Payout:{' '}
              <strong className="font-mono text-slate-900 tabular-nums">
                {formatKES(activeSlipSummary.stakeKES * activeSlipSummary.totalSlipOdds)}
              </strong>
            </span>
          </div>

          <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
            {(['WIN', 'LOSS', 'PENDING'] as SlipStatus[]).map((statusOption) => {
              const active = activeSlipSummary.status === statusOption;
              const style = active
                ? statusOption === 'WIN'
                  ? 'bg-emerald-600 text-white'
                  : statusOption === 'LOSS'
                    ? 'bg-red-600 text-white'
                    : 'bg-amber-400 text-slate-950'
                : 'text-slate-600 hover:text-slate-900';
              return (
                <button
                  key={statusOption}
                  type="button"
                  onClick={() => onSetSlipStatus(activeSlipSummary.slipNumber, statusOption)}
                  className={`rounded-md px-2.5 py-1 text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 ${style}`}
                >
                  {statusOption}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Portfolio Table / Loading / Empty States */}
      <div className="mt-3 overflow-hidden rounded-xl border border-cyan-200 bg-white shadow-xs">
        {isGenerating ? (
          <div
            className="divide-y divide-cyan-100"
            aria-busy="true"
            aria-label="Loading generated slips"
          >
            {Array.from({ length: 6 }).map((_, idx) => (
              <div
                key={idx}
                className="flex h-11 items-center justify-between gap-4 px-4 animate-pulse"
              >
                <div className="h-3 w-20 rounded bg-cyan-100" />
                <div className="h-3 w-32 rounded bg-cyan-100" />
                <div className="h-3 w-44 rounded bg-emerald-100" />
                <div className="h-3 w-40 rounded bg-slate-100" />
                <div className="h-3 w-20 rounded bg-slate-100" />
              </div>
            ))}
          </div>
        ) : !activeCard || activeCard.slips.every((s) => s.legs.length === 0) ? (
          <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
            <p className="font-display text-base font-bold text-slate-900">
              No Shark Card generated for {selectedDate} yet
            </p>
            <p className="mt-1.5 max-w-md text-xs leading-relaxed text-slate-600">
              Saved favorites and custom teams are ready locally. Run an AI scan when online to populate all 5 daily slips plus Bonus Slip 6.
            </p>
            <button
              type="button"
              onClick={onGenerate}
              className="mt-4 inline-flex items-center gap-2 rounded-lg bg-emerald-700 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-emerald-600 whitespace-nowrap shrink-0"
            >
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Run Forensic AI Scan</span>
            </button>
          </div>
        ) : visibleRows.length === 0 ? (
          <div className="px-6 py-10 text-center text-sm text-slate-600">
            No legs match the current filter. Clear your search or switch to All Slips.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1040px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-cyan-100 bg-[#F4FBFB] text-[11px] font-semibold text-slate-600">
                  <th scope="col" className="w-8 px-3 py-3">
                    <span className="sr-only">Expand</span>
                  </th>
                  <th scope="col" className="px-3 py-3 whitespace-nowrap">
                    Date
                  </th>
                  <th scope="col" className="px-3 py-3 whitespace-nowrap">
                    Slip # &amp; Tier
                  </th>
                  <th scope="col" className="px-3 py-3 whitespace-nowrap">
                    Kick-Off (EAT)
                  </th>
                  <th scope="col" className="px-3 py-3">
                    Match
                  </th>
                  <th scope="col" className="px-3 py-3">
                    Primary Market Selection
                  </th>
                  <th scope="col" className="px-3 py-3">
                    Best Safer Alternative
                  </th>
                  <th scope="col" className="px-3 py-3 text-right whitespace-nowrap">
                    Total Slip Odds
                  </th>
                  <th scope="col" className="px-3 py-3 text-right whitespace-nowrap">
                    Confidence Rating
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {visibleRows.map((row) => {
                  const isOpen = Boolean(expandedLegIds[row.legId]);
                  return (
                    <Fragment key={row.legId}>
                      <tr
                        onClick={() => toggleLeg(row.legId)}
                        className="cursor-pointer transition-colors hover:bg-cyan-50/40"
                      >
                        <td className="px-3 py-2.5 text-slate-500">
                          <button
                            type="button"
                            aria-expanded={isOpen}
                            aria-label={`Toggle Shark Rationale for ${row.match}`}
                            onClick={(e) => {
                              e.stopPropagation();
                              toggleLeg(row.legId);
                            }}
                            className="flex h-6 w-6 items-center justify-center rounded hover:bg-cyan-100 hover:text-slate-900"
                          >
                            {isOpen ? (
                              <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                            ) : (
                              <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                            )}
                          </button>
                        </td>
                        <td className="px-3 py-2.5 font-mono text-slate-600 tabular-nums whitespace-nowrap">
                          {row.date}
                        </td>
                        <td className="px-3 py-2.5 whitespace-nowrap">
                          <span className="font-semibold text-slate-900">
                            {row.isBonus
                              ? `Bonus Slip ${row.slipNumber}`
                              : `Slip ${row.slipNumber}`}
                          </span>
                          <span className="text-slate-400"> · </span>
                          <span className="text-slate-700">{row.tierName}</span>
                          {row.status !== 'PENDING' && (
                            <span
                              className={`ml-2 font-mono text-[11px] font-bold ${
                                row.status === 'WIN' ? 'text-emerald-700' : 'text-red-700'
                              }`}
                            >
                              [{row.status}]
                            </span>
                          )}
                        </td>
                        <td className="px-3 py-2.5 font-mono text-slate-600 tabular-nums whitespace-nowrap">
                          {row.kickoffEAT}
                        </td>
                        <td className="px-3 py-2.5 font-bold text-slate-900">
                          {row.match}
                        </td>
                        <td className="px-3 py-2.5 font-semibold text-emerald-700">
                          {row.primarySelection}
                        </td>
                        <td className="px-3 py-2.5 text-slate-700">
                          {row.saferAlternative}
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono font-bold text-slate-900 tabular-nums whitespace-nowrap">
                          {row.totalSlipOdds.toFixed(2)}
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono text-slate-700 tabular-nums whitespace-nowrap">
                          {row.confidenceRating}
                        </td>
                      </tr>

                      {isOpen && (
                        <tr className="bg-[#F4FBFB]">
                          <td colSpan={9} className="px-11 py-3">
                            <p className="text-xs leading-relaxed text-slate-700">
                              <strong className="font-bold text-slate-900">
                                Shark Rationale:{' '}
                              </strong>
                              {row.rationale}
                            </p>
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </section>
  );
}
