import { useMemo, useState } from 'react';
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  ExternalLink,
  Lock,
  Plus,
  XCircle,
} from 'lucide-react';
import {
  DailySharkCard,
  SlipNumber,
  SlipStatus,
  calculateDaySummary,
  formatKES,
  getCardRuns,
  getTodayDateEAT,
} from '../types/shark';
import { LedgerMap } from '../utils/storage';

interface BankrollCalendarLedgerProps {
  ledger: LedgerMap;
  selectedDate: string;
  onSelectDate: (date: string) => void;
  onOpenSlipsForDate?: (date: string) => void;
  onSetSlipStatus: (
    date: string,
    slipNumber: SlipNumber,
    status: SlipStatus,
    runNumber?: 1 | 2
  ) => void;
  onUpdateSlipField: (
    date: string,
    slipNumber: SlipNumber,
    field: 'stakeKES' | 'totalSlipOdds',
    value: number,
    runNumber?: 1 | 2
  ) => void;
  onInitManualDay: (date: string) => void;
}

const WEEKDAYS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

function parseYearMonth(dateStr: string): { year: number; monthIndex: number } {
  const [y, m] = dateStr.split('-').map(Number);
  return {
    year: y || 2026,
    monthIndex: (m || 1) - 1,
  };
}

function getPreviousMonth(year: number, monthIndex: number) {
  if (monthIndex === 0) {
    return { year: year - 1, monthIndex: 11 };
  }
  return { year, monthIndex: monthIndex - 1 };
}

function formatCompactKES(value: number): string {
  const abs = Math.abs(value);
  const sign = value > 0 ? '+' : value < 0 ? '-' : '';
  if (abs >= 1000) {
    return `${sign}${(abs / 1000).toFixed(1)}k`;
  }
  return `${sign}${abs}`;
}

interface MonthMetrics {
  monthPrefix: string;
  monthTitle: string;
  netProfit: number;
  roiPct: number;
  totalWithdrawable: number;
  winDays: number;
  lossDays: number;
}

function computeMonthMetrics(
  ledger: LedgerMap,
  year: number,
  monthIndex: number
): MonthMetrics {
  const monthPrefix = `${year}-${String(monthIndex + 1).padStart(2, '0')}`;
  const monthTitle = new Intl.DateTimeFormat('en-GB', {
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(Date.UTC(year, monthIndex, 1)));

  let totalSettledStake = 0;
  let totalRealizedPayout = 0;
  let totalWithdrawable = 0;
  let winDays = 0;
  let lossDays = 0;

  for (const [dateKey, card] of Object.entries(ledger)) {
    if (!dateKey.startsWith(monthPrefix)) continue;
    const s = calculateDaySummary(card);
    totalSettledStake += s.settledStakedKES;
    totalRealizedPayout += s.realizedPayoutKES;
    totalWithdrawable += s.withdrawTonightKES;
    if (s.netProfitLossKES > 0) winDays += 1;
    else if (s.netProfitLossKES < 0) lossDays += 1;
  }

  const netProfit = Math.round(totalRealizedPayout - totalSettledStake);
  const roiPct = totalSettledStake > 0 ? (netProfit / totalSettledStake) * 100 : 0;

  return {
    monthPrefix,
    monthTitle,
    netProfit,
    roiPct,
    totalWithdrawable: Math.round(totalWithdrawable),
    winDays,
    lossDays,
  };
}

interface CompactMonthCalendarProps {
  label: string;
  year: number;
  monthIndex: number;
  ledger: LedgerMap;
  selectedDate: string;
  todayEAT: string;
  metrics: MonthMetrics;
  onPrev: () => void;
  onNext: () => void;
  onSelectDate: (date: string) => void;
}

function CompactMonthCalendar({
  label,
  year,
  monthIndex,
  ledger,
  selectedDate,
  todayEAT,
  metrics,
  onPrev,
  onNext,
  onSelectDate,
}: CompactMonthCalendarProps) {
  const calendarCells = useMemo(() => {
    const firstDay = new Date(Date.UTC(year, monthIndex, 1));
    const daysInMonth = new Date(Date.UTC(year, monthIndex + 1, 0)).getUTCDate();
    const jsDay = firstDay.getUTCDay();
    const leadingBlanks = (jsDay + 6) % 7;

    const cells: Array<{ dateKey: string | null; dayNum: number | null }> = [];
    for (let i = 0; i < leadingBlanks; i += 1) {
      cells.push({ dateKey: null, dayNum: null });
    }
    for (let d = 1; d <= daysInMonth; d += 1) {
      const dateKey = `${year}-${String(monthIndex + 1).padStart(2, '0')}-${String(
        d
      ).padStart(2, '0')}`;
      cells.push({ dateKey, dayNum: d });
    }
    return cells;
  }, [year, monthIndex]);

  return (
    <div className="rounded-lg border border-blue-200 bg-slate-50 p-3">
      <div className="flex items-center justify-between gap-2">
        <div>
          <span className="text-[10px] font-semibold text-slate-500">{label}</span>
          <h4 className="font-display text-xs font-bold text-slate-900">
            {metrics.monthTitle}
          </h4>
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={onPrev}
            aria-label={`Previous month for ${label}`}
            className="flex h-6 w-6 items-center justify-center rounded border border-blue-200 bg-white text-slate-700 hover:border-blue-500 hover:text-slate-950"
          >
            <ChevronLeft className="h-3 w-3" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={onNext}
            aria-label={`Next month for ${label}`}
            className="flex h-6 w-6 items-center justify-center rounded border border-blue-200 bg-white text-slate-700 hover:border-blue-500 hover:text-slate-950"
          >
            <ChevronRight className="h-3 w-3" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Compact Month Stats */}
      <div className="mt-2 flex items-center justify-between border-y border-blue-100 py-1.5 text-[10px]">
        <span
          className={`font-mono font-bold tabular-nums ${
            metrics.netProfit > 0
              ? 'text-green-700'
              : metrics.netProfit < 0
                ? 'text-red-700'
                : 'text-slate-700'
          }`}
        >
          {metrics.netProfit > 0 ? '+' : ''}
          {formatKES(metrics.netProfit)}
        </span>
        <span className="font-mono text-slate-700 tabular-nums">
          ROI {metrics.roiPct > 0 ? '+' : ''}
          {metrics.roiPct.toFixed(1)}%
        </span>
        <span className="font-mono text-slate-600 tabular-nums">
          {metrics.winDays}W / {metrics.lossDays}L
        </span>
      </div>

      {/* Weekday Row */}
      <div className="mt-2 grid grid-cols-7 gap-1 text-center text-[10px] font-semibold text-slate-500">
        {WEEKDAYS.map((day, idx) => (
          <div key={`${day}-${idx}`} className="py-0.5">
            {day}
          </div>
        ))}
      </div>

      {/* Compact Day Cells */}
      <div className="mt-0.5 grid grid-cols-7 gap-1">
        {calendarCells.map((cell, idx) => {
          if (!cell.dateKey || !cell.dayNum) {
            return (
              <div key={`blank-${idx}`} className="h-9 rounded bg-blue-50/50" />
            );
          }

          const card = ledger[cell.dateKey];
          const summary = card ? calculateDaySummary(card) : null;
          const isSelected = cell.dateKey === selectedDate;
          const isToday = cell.dateKey === todayEAT;

          let cellColorClass =
            'border-blue-200 bg-white text-slate-900 hover:border-blue-500';
          let statusText = '';

          if (
            summary &&
            (summary.winCount > 0 || summary.lossCount > 0 || summary.pendingCount > 0)
          ) {
            if (summary.netProfitLossKES > 0) {
              // Total Win Day -> Green
              cellColorClass =
                'border-green-700 bg-green-600 text-white hover:bg-green-500';
              statusText = formatCompactKES(summary.netProfitLossKES);
            } else if (summary.netProfitLossKES < 0) {
              // Lost Day -> Red
              cellColorClass =
                'border-red-700 bg-red-600 text-white hover:bg-red-500';
              statusText = formatCompactKES(summary.netProfitLossKES);
            } else {
              cellColorClass =
                'border-amber-300 bg-amber-100 text-amber-950 hover:border-amber-500';
              statusText = summary.runCount > 1 ? `${summary.runCount}R` : 'PEND';
            }
          }

          return (
            <button
              key={cell.dateKey}
              type="button"
              onClick={() => onSelectDate(cell.dateKey!)}
              title={`${cell.dateKey}${
                summary && summary.runCount > 0
                  ? ` · ${summary.runCount} Run(s) · ${summary.winCount}W / ${summary.lossCount}L / ${summary.pendingCount}P`
                  : ''
              }`}
              className={`flex h-9 flex-col justify-between rounded border p-1 text-left transition-colors ${cellColorClass} ${
                isSelected ? 'ring-2 ring-blue-800 ring-offset-1 ring-offset-white' : ''
              }`}
            >
              <div className="flex items-center justify-between leading-none">
                <span className="font-mono text-[10px] font-bold tabular-nums">
                  {cell.dayNum}
                </span>
                {summary && summary.runCount > 1 ? (
                  <span className="text-[8px] font-bold opacity-90">2R</span>
                ) : isToday ? (
                  <span className="text-[8px] font-bold opacity-80">·</span>
                ) : null}
              </div>
              {statusText ? (
                <span className="truncate font-mono text-[9px] font-semibold leading-none tabular-nums">
                  {statusText}
                </span>
              ) : (
                <span className="text-[8px] leading-none opacity-40">—</span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function BankrollCalendarLedger({
  ledger,
  selectedDate,
  onSelectDate,
  onOpenSlipsForDate,
  onSetSlipStatus,
  onUpdateSlipField,
  onInitManualDay,
}: BankrollCalendarLedgerProps) {
  const initialYM = parseYearMonth(selectedDate);
  const initialPrev = getPreviousMonth(initialYM.year, initialYM.monthIndex);

  const [calAYear, setCalAYear] = useState(initialYM.year);
  const [calAMonth, setCalAMonth] = useState(initialYM.monthIndex);

  const [calBYear, setCalBYear] = useState(initialPrev.year);
  const [calBMonth, setCalBMonth] = useState(initialPrev.monthIndex);

  const todayEAT = getTodayDateEAT();
  const activeCard: DailySharkCard | undefined = ledger[selectedDate];
  const activeRuns = useMemo(() => getCardRuns(activeCard), [activeCard]);
  const daySummary = useMemo(() => calculateDaySummary(activeCard), [activeCard]);

  const metricsA = useMemo(
    () => computeMonthMetrics(ledger, calAYear, calAMonth),
    [ledger, calAYear, calAMonth]
  );

  const metricsB = useMemo(
    () => computeMonthMetrics(ledger, calBYear, calBMonth),
    [ledger, calBYear, calBMonth]
  );

  const netVariance = metricsA.netProfit - metricsB.netProfit;

  function stepMonth(
    year: number,
    month: number,
    delta: -1 | 1,
    setY: (y: number) => void,
    setM: (m: number) => void
  ) {
    if (delta === -1) {
      if (month === 0) {
        setY(year - 1);
        setM(11);
      } else {
        setM(month - 1);
      }
    } else if (month === 11) {
      setY(year + 1);
      setM(0);
    } else {
      setM(month + 1);
    }
  }

  function handleJumpToday() {
    const ym = parseYearMonth(todayEAT);
    const prev = getPreviousMonth(ym.year, ym.monthIndex);
    setCalAYear(ym.year);
    setCalAMonth(ym.monthIndex);
    setCalBYear(prev.year);
    setCalBMonth(prev.monthIndex);
    onSelectDate(todayEAT);
  }

  return (
    <section id="bankroll" aria-label="Bankroll Ledger and Comparison Calendars" className="mt-10 pb-12">
      <div className="mb-4 flex flex-wrap items-baseline justify-between gap-3">
        <div>
          <h2 className="font-display text-xl font-bold tracking-tight text-white">
            Daily Bankroll Ledger &amp; Dual Comparison Calendars
          </h2>
          <p className="mt-0.5 text-xs text-blue-100/90">
            Compare any two months side-by-side (Green = Total Win Day, Red = Lost Day) and settle daily slips as WIN, LOSS, or PENDING.
          </p>
        </div>

        <button
          type="button"
          onClick={handleJumpToday}
          className="rounded-lg border border-blue-300/40 bg-[#172B66] px-3 py-1.5 text-xs font-semibold text-white hover:border-green-400 hover:bg-[#1E3A8A]"
        >
          Sync Calendars to Today (EAT)
        </button>
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* Left: Compact Dual Comparison Calendars */}
        <div className="rounded-xl border border-blue-200 bg-white p-4 text-slate-900 shadow-md xl:col-span-6">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-blue-100 pb-3 text-xs">
            <div>
              <span className="font-semibold text-slate-900">Month-over-Month Delta: </span>
              <span
                className={`font-mono font-bold tabular-nums ${
                  netVariance > 0
                    ? 'text-green-700'
                    : netVariance < 0
                      ? 'text-red-700'
                      : 'text-slate-700'
                }`}
              >
                {netVariance > 0 ? '+' : ''}
                {formatKES(netVariance)}
              </span>
              <span className="ml-1.5 text-[11px] text-slate-500">
                ({metricsA.monthTitle} vs {metricsB.monthTitle})
              </span>
            </div>

            <div className="flex items-center gap-3 text-[11px] font-semibold">
              <span className="text-green-700">Green = Win Day</span>
              <span aria-hidden="true" className="text-slate-300">
                ·
              </span>
              <span className="text-red-700">Red = Lost Day</span>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <CompactMonthCalendar
              label="Primary Month"
              year={calAYear}
              monthIndex={calAMonth}
              ledger={ledger}
              selectedDate={selectedDate}
              todayEAT={todayEAT}
              metrics={metricsA}
              onPrev={() =>
                stepMonth(calAYear, calAMonth, -1, setCalAYear, setCalAMonth)
              }
              onNext={() =>
                stepMonth(calAYear, calAMonth, 1, setCalAYear, setCalAMonth)
              }
              onSelectDate={onSelectDate}
            />

            <CompactMonthCalendar
              label="Comparison Month"
              year={calBYear}
              monthIndex={calBMonth}
              ledger={ledger}
              selectedDate={selectedDate}
              todayEAT={todayEAT}
              metrics={metricsB}
              onPrev={() =>
                stepMonth(calBYear, calBMonth, -1, setCalBYear, setCalBMonth)
              }
              onNext={() =>
                stepMonth(calBYear, calBMonth, 1, setCalBYear, setCalBMonth)
              }
              onSelectDate={onSelectDate}
            />
          </div>
        </div>

        {/* Right: Daily Slip Settlement Ledger */}
        <div className="rounded-xl border border-blue-200 bg-white text-slate-900 shadow-md xl:col-span-6">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-blue-100 px-5 py-4">
            <div>
              <h3 className="font-display text-base font-bold text-slate-900">
                Daily Settlement Ledger ·{' '}
                <span className="font-mono text-green-700 tabular-nums">
                  {selectedDate}
                </span>
              </h3>
              <p className="mt-0.5 text-xs text-slate-600">
                Adjust live stake/odds if needed and mark each slip WIN, LOSS, or PENDING.
              </p>
            </div>

            {!activeCard && (
              <button
                type="button"
                onClick={() => onInitManualDay(selectedDate)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-900 hover:border-blue-400 hover:bg-blue-100 whitespace-nowrap shrink-0"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Initialize Ledger for {selectedDate}</span>
              </button>
            )}
          </div>

          {!activeCard ? (
            <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
              <p className="text-sm font-semibold text-slate-900">
                No slips recorded for {selectedDate}
              </p>
              <p className="mt-1 max-w-sm text-xs text-slate-600">
                Generate a Shark Card using the AI Scanner or initialize a manual 6-slip ledger to track stakes and settlements offline.
              </p>
              <button
                type="button"
                onClick={() => onInitManualDay(selectedDate)}
                className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-green-700 px-4 py-2 text-xs font-semibold text-white hover:bg-green-600"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Initialize Manual Ledger</span>
              </button>
            </div>
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[580px] border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-blue-100 bg-slate-50 text-[11px] font-semibold text-slate-600">
                      <th scope="col" className="px-4 py-3">
                        Slip # &amp; Tier
                      </th>
                      <th scope="col" className="px-3 py-3 text-right">
                        Stake (KES)
                      </th>
                      <th scope="col" className="px-3 py-3 text-right">
                        Total Odds
                      </th>
                      <th scope="col" className="px-3 py-3 text-right">
                        Payout (KES)
                      </th>
                      <th scope="col" className="px-4 py-3 text-right">
                        Result
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {(activeRuns.length > 0
                      ? activeRuns.flatMap((run) =>
                          run.slips.map((slip) => ({ runNumber: run.runNumber, slip }))
                        )
                      : activeCard.slips.map((slip) => ({
                          runNumber: 1 as const,
                          slip,
                        }))
                    ).map(({ runNumber, slip }) => {
                      const potentialPayout = Math.round(
                        slip.stakeKES * slip.totalSlipOdds
                      );
                      const realized =
                        slip.status === 'WIN'
                          ? potentialPayout
                          : slip.status === 'LOSS'
                            ? 0
                            : potentialPayout;

                      return (
                        <tr
                          key={`r${runNumber}-${slip.id}`}
                          className="hover:bg-blue-50/40"
                        >
                          <td className="px-4 py-2.5 whitespace-nowrap">
                            {activeRuns.length > 1 && (
                              <span className="mr-1.5 rounded bg-blue-100 px-1.5 py-0.5 font-mono text-[10px] font-bold text-blue-900">
                                R{runNumber}
                              </span>
                            )}
                            <span className="font-semibold text-slate-900">
                              {slip.isBonus
                                ? `Bonus Slip ${slip.slipNumber}`
                                : `Slip ${slip.slipNumber}`}
                            </span>
                            <span className="text-slate-400"> · </span>
                            <span className="text-slate-600">{slip.tierName}</span>
                          </td>

                          <td className="px-3 py-2 text-right">
                            <input
                              type="number"
                              min={0}
                              step={100}
                              aria-label={`Stake in KES for Run ${runNumber} Slip ${slip.slipNumber}`}
                              value={slip.stakeKES}
                              onChange={(e) =>
                                onUpdateSlipField(
                                  selectedDate,
                                  slip.slipNumber,
                                  'stakeKES',
                                  Math.max(0, Number(e.target.value) || 0),
                                  runNumber
                                )
                              }
                              className="w-24 rounded border border-blue-200 bg-white px-2 py-1 text-right font-mono text-xs text-slate-900 focus:border-blue-600 focus:outline-none tabular-nums"
                            />
                          </td>

                          <td className="px-3 py-2 text-right">
                            <input
                              type="number"
                              min={1}
                              step={0.05}
                              aria-label={`Total odds for Run ${runNumber} Slip ${slip.slipNumber}`}
                              value={slip.totalSlipOdds}
                              onChange={(e) =>
                                onUpdateSlipField(
                                  selectedDate,
                                  slip.slipNumber,
                                  'totalSlipOdds',
                                  Math.max(1, Number(e.target.value) || 1),
                                  runNumber
                                )
                              }
                              className="w-20 rounded border border-blue-200 bg-white px-2 py-1 text-right font-mono text-xs text-slate-900 focus:border-blue-600 focus:outline-none tabular-nums"
                            />
                          </td>

                          <td className="px-3 py-2.5 text-right font-mono tabular-nums whitespace-nowrap">
                            <span
                              className={
                                slip.status === 'WIN'
                                  ? 'font-bold text-green-700'
                                  : slip.status === 'LOSS'
                                    ? 'font-semibold text-red-700'
                                    : 'text-slate-700'
                              }
                            >
                              {slip.status === 'LOSS'
                                ? '0 KES'
                                : formatKES(realized)}
                            </span>
                            {slip.status === 'PENDING' && (
                              <span className="ml-1 text-[10px] text-slate-400">
                                (Proj)
                              </span>
                            )}
                          </td>

                          <td className="px-4 py-2 text-right">
                            <div className="inline-flex items-center gap-1 rounded-lg bg-slate-100 p-1">
                              {(['WIN', 'LOSS', 'PENDING'] as SlipStatus[]).map(
                                (statusOption) => {
                                  const active = slip.status === statusOption;
                                  const cls = active
                                    ? statusOption === 'WIN'
                                      ? 'bg-green-600 text-white'
                                      : statusOption === 'LOSS'
                                        ? 'bg-red-600 text-white'
                                        : 'bg-amber-400 text-slate-950'
                                    : 'text-slate-600 hover:text-slate-900';
                                  return (
                                    <button
                                      key={statusOption}
                                      type="button"
                                      onClick={() =>
                                        onSetSlipStatus(
                                          selectedDate,
                                          slip.slipNumber,
                                          statusOption,
                                          runNumber
                                        )
                                      }
                                      className={`rounded px-2 py-1 text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 ${cls}`}
                                    >
                                      {statusOption === 'WIN'
                                        ? 'WON'
                                        : statusOption === 'LOSS'
                                          ? 'LOST'
                                          : 'PENDING'}
                                    </button>
                                  );
                                }
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Ledger Footer Calculation Bar */}
              <div className="grid grid-cols-2 divide-y divide-blue-100 rounded-b-xl border-t border-blue-100 bg-slate-50 sm:grid-cols-4 sm:divide-x sm:divide-y-0">
                <div className="px-4 py-3">
                  <p className="text-[11px] text-slate-500">Daily Staked</p>
                  <p className="mt-0.5 font-mono text-sm font-bold text-slate-900 tabular-nums">
                    {formatKES(daySummary.totalStakedKES)}
                  </p>
                </div>
                <div className="px-4 py-3">
                  <p className="text-[11px] text-slate-500">Realized Payout</p>
                  <p className="mt-0.5 font-mono text-sm font-bold text-slate-900 tabular-nums">
                    {formatKES(daySummary.realizedPayoutKES)}
                  </p>
                </div>
                <div className="px-4 py-3">
                  <p className="text-[11px] text-slate-500">Daily Net P/L</p>
                  <p
                    className={`mt-0.5 font-mono text-sm font-bold tabular-nums ${
                      daySummary.netProfitLossKES > 0
                        ? 'text-green-700'
                        : daySummary.netProfitLossKES < 0
                          ? 'text-red-700'
                          : 'text-slate-700'
                    }`}
                  >
                    {daySummary.netProfitLossKES > 0 ? '+' : ''}
                    {formatKES(daySummary.netProfitLossKES)}
                  </p>
                </div>
                <div className="px-4 py-3">
                  <p className="text-[11px] text-slate-500">Withdraw Tonight</p>
                  <p
                    className={`mt-0.5 font-mono text-sm font-bold tabular-nums ${
                      daySummary.withdrawTonightKES > 0
                        ? 'text-green-700'
                        : 'text-slate-700'
                    }`}
                  >
                    {formatKES(daySummary.withdrawTonightKES)}
                  </p>
                </div>
              </div>
            </>
          )}
        </div>
      </div>

      {/* Selected Calendar Day Saved Slips Snapshot (Displays All Slips + WON / LOST Status on Click) */}
      <div className="mt-6 rounded-xl border border-blue-200 bg-white p-5 text-slate-900 shadow-md">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-blue-100 pb-3">
          <div>
            <h3 className="font-display text-base font-bold text-slate-900">
              Saved Slips for{' '}
              <span className="font-mono text-blue-900 tabular-nums">{selectedDate}</span>
            </h3>
            <p className="mt-0.5 text-xs text-slate-600">
              {activeRuns.length > 0
                ? `${activeRuns.length} saved run${activeRuns.length > 1 ? 's' : ''} · ${daySummary.winCount} Won · ${daySummary.lossCount} Lost · ${daySummary.pendingCount} Pending`
                : `Click any shaded calendar date to inspect its stored slips and WON / LOST outcomes.`}
            </p>
          </div>

          {onOpenSlipsForDate && activeRuns.length > 0 && (
            <button
              type="button"
              onClick={() => onOpenSlipsForDate(selectedDate)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#132968] px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-blue-800 whitespace-nowrap shrink-0"
            >
              <span>Open Full Slips View</span>
              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          )}
        </div>

        {activeRuns.length === 0 ? (
          <p className="mt-4 text-xs text-slate-500">
            No generated slips stored for {selectedDate} yet.
          </p>
        ) : (
          <div className="mt-4 space-y-6">
            {activeRuns.map((run) => (
              <div key={`cal-run-${run.runNumber}`} className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-blue-100 bg-slate-50 px-3.5 py-2 text-xs">
                  <div className="flex items-center gap-2 font-bold text-slate-900">
                    {run.isLocked && (
                      <Lock className="h-3.5 w-3.5 text-green-700" aria-hidden="true" />
                    )}
                    <span>{run.runLabel}</span>
                    {run.lockedAtEAT && (
                      <span className="font-mono text-[11px] font-normal text-slate-500">
                        · Locked {run.lockedAtEAT}
                      </span>
                    )}
                  </div>
                  <span className="font-mono text-[11px] font-semibold text-slate-700 tabular-nums">
                    {run.slips.filter((s) => s.status === 'WIN').length} WON ·{' '}
                    {run.slips.filter((s) => s.status === 'LOSS').length} LOST ·{' '}
                    {run.slips.filter((s) => s.status === 'PENDING').length} PENDING
                  </span>
                </div>

                <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
                  {run.slips
                    .filter((s) => s.legs.length > 0 || s.stakeKES > 0)
                    .map((slip) => {
                      const isWon = slip.status === 'WIN';
                      const isLost = slip.status === 'LOSS';
                      const payoutKES = isLost
                        ? 0
                        : Math.round(slip.stakeKES * slip.totalSlipOdds);

                      return (
                        <div
                          key={`cal-slip-${run.runNumber}-${slip.slipNumber}`}
                          className={`flex flex-col justify-between rounded-xl border p-3.5 text-xs shadow-sm ${
                            isWon
                              ? 'border-green-300 bg-green-50/50'
                              : isLost
                                ? 'border-red-300 bg-red-50/50'
                                : 'border-slate-200 bg-white'
                          }`}
                        >
                          <div>
                            <div className="flex items-center justify-between gap-2 border-b border-slate-200/80 pb-2">
                              <div>
                                <p className="font-bold text-slate-900">
                                  {slip.isBonus
                                    ? `Bonus Slip ${slip.slipNumber}`
                                    : `Slip ${slip.slipNumber}`}{' '}
                                  <span className="font-medium text-slate-500">
                                    · {slip.tierName}
                                  </span>
                                </p>
                                <p className="mt-0.5 font-mono text-[11px] text-slate-600 tabular-nums">
                                  Stake {formatKES(slip.stakeKES)} · Odds{' '}
                                  {slip.totalSlipOdds.toFixed(2)} ·{' '}
                                  {isWon
                                    ? `Won ${formatKES(payoutKES)}`
                                    : isLost
                                      ? 'Returned 0 KES'
                                      : `Proj ${formatKES(payoutKES)}`}
                                </p>
                              </div>

                              <span
                                className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-bold whitespace-nowrap shrink-0 ${
                                  isWon
                                    ? 'bg-green-600 text-white'
                                    : isLost
                                      ? 'bg-red-600 text-white'
                                      : 'bg-amber-200 text-amber-950'
                                }`}
                              >
                                {isWon ? (
                                  <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                                ) : isLost ? (
                                  <XCircle className="h-3 w-3" aria-hidden="true" />
                                ) : (
                                  <Clock className="h-3 w-3" aria-hidden="true" />
                                )}
                                <span>
                                  {isWon ? 'WON' : isLost ? 'LOST' : 'PENDING'}
                                </span>
                              </span>
                            </div>

                            {slip.legs.length === 0 ? (
                              <p className="py-2 text-[11px] text-slate-500">
                                Manual ledger entry (no matches attached).
                              </p>
                            ) : (
                              <ul className="mt-2 divide-y divide-slate-200/70">
                                {slip.legs.map((leg) => (
                                  <li key={leg.id} className="py-1.5">
                                    <div className="flex items-baseline justify-between gap-2">
                                      <span className="font-semibold text-slate-900">
                                        {leg.match}
                                      </span>
                                      <span className="font-mono text-[11px] font-bold text-slate-700 tabular-nums shrink-0">
                                        {typeof leg.legOdds === 'number'
                                          ? leg.legOdds.toFixed(2)
                                          : '—'}
                                      </span>
                                    </div>
                                    <p className="text-[11px] text-blue-900 font-medium">
                                      {leg.primarySelection}{' '}
                                      <span className="text-slate-500 font-normal">
                                        · {leg.kickoffEAT}
                                      </span>
                                    </p>
                                  </li>
                                ))}
                              </ul>
                            )}
                          </div>

                          <div className="mt-3 flex items-center justify-end gap-1 border-t border-slate-200/70 pt-2">
                            {(['WIN', 'LOSS', 'PENDING'] as SlipStatus[]).map((st) => {
                              const active = slip.status === st;
                              return (
                                <button
                                  key={st}
                                  type="button"
                                  onClick={() =>
                                    onSetSlipStatus(
                                      selectedDate,
                                      slip.slipNumber,
                                      st,
                                      run.runNumber
                                    )
                                  }
                                  className={`rounded px-2 py-1 text-[10px] font-bold transition-colors ${
                                    active
                                      ? st === 'WIN'
                                        ? 'bg-green-600 text-white'
                                        : st === 'LOSS'
                                          ? 'bg-red-600 text-white'
                                          : 'bg-amber-400 text-slate-950'
                                      : 'bg-slate-100 text-slate-600 hover:text-slate-950'
                                  }`}
                                >
                                  {st === 'WIN'
                                    ? 'WON'
                                    : st === 'LOSS'
                                      ? 'LOST'
                                      : 'PENDING'}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      );
                    })}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
