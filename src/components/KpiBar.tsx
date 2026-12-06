import { HardDriveDownload, Upload } from 'lucide-react';
import { ChangeEvent, useRef } from 'react';
import { DayBankrollSummary, formatKES } from '../types/shark';

interface KpiBarProps {
  summary: DayBankrollSummary;
  onExportBackup: () => void;
  onImportBackup: (file: File) => void;
  backupMessage: string | null;
}

export function KpiBar({
  summary,
  onExportBackup,
  onImportBackup,
  backupMessage,
}: KpiBarProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const isProfit = summary.netProfitLossKES > 0;
  const isLoss = summary.netProfitLossKES < 0;

  const netLabel = isProfit ? 'Net Profit' : isLoss ? 'Net Loss' : 'Break Even';
  const netColorClass = isProfit
    ? 'text-emerald-700'
    : isLoss
      ? 'text-red-700'
      : 'text-slate-900';

  const hasWithdrawal = summary.withdrawTonightKES > 0;

  function handleFileChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (file) {
      onImportBackup(file);
      e.target.value = '';
    }
  }

  return (
    <section id="overview" aria-label="Daily Bankroll KPIs" className="pt-6">
      <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            Daily Bankroll Terminal
          </h1>
          <p className="mt-0.5 text-xs text-slate-600">
            Calibrated for Charles · EAT (UTC+3) · Local Machine Persistence · Selected Slate{' '}
            <span className="font-mono font-semibold text-slate-900 tabular-nums">
              {summary.dateEAT}
            </span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs text-slate-700">
          <span>
            Won:{' '}
            <strong className="font-mono text-emerald-700 tabular-nums">
              {summary.winCount}
            </strong>
          </span>
          <span aria-hidden="true" className="text-slate-300">
            /
          </span>
          <span>
            Lost:{' '}
            <strong className="font-mono text-red-700 tabular-nums">
              {summary.lossCount}
            </strong>
          </span>
          <span aria-hidden="true" className="text-slate-300">
            /
          </span>
          <span>
            Pending:{' '}
            <strong className="font-mono text-amber-700 tabular-nums">
              {summary.pendingCount}
            </strong>
          </span>

          <span aria-hidden="true" className="text-slate-300">
            ·
          </span>

          <button
            type="button"
            onClick={onExportBackup}
            className="inline-flex items-center gap-1 text-xs font-semibold text-cyan-800 underline decoration-cyan-500/40 underline-offset-2 hover:text-cyan-950"
          >
            <HardDriveDownload className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Save Local Backup</span>
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1 text-xs font-semibold text-cyan-800 underline decoration-cyan-500/40 underline-offset-2 hover:text-cyan-950"
          >
            <Upload className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Restore Backup</span>
          </button>

          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            onChange={handleFileChange}
            className="hidden"
          />
        </div>
      </div>

      {backupMessage && (
        <p className="mb-3 text-xs font-semibold text-emerald-800">{backupMessage}</p>
      )}

      <div className="grid grid-cols-1 divide-y divide-cyan-100 rounded-xl border border-cyan-200 bg-white shadow-xs sm:grid-cols-2 sm:divide-y-0 lg:grid-cols-5 lg:divide-x">
        {/* KPI 1: Daily Deposit */}
        <div className="p-4 sm:p-5">
          <p className="text-xs font-medium text-slate-500">Daily Deposit</p>
          <p className="mt-1.5 font-mono text-xl font-bold tracking-tight text-slate-900 tabular-nums">
            {formatKES(summary.dailyDepositKES)}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Next-day bankroll reset baseline
          </p>
        </div>

        {/* KPI 2: Active Staked Amount */}
        <div className="border-cyan-100 p-4 sm:border-t lg:border-t-0 sm:p-5">
          <p className="text-xs font-medium text-slate-500">Active Staked Amount</p>
          <p className="mt-1.5 font-mono text-xl font-bold tracking-tight text-slate-900 tabular-nums">
            {formatKES(summary.activeStakedKES)}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Total allocated:{' '}
            <span className="font-mono font-semibold text-slate-800 tabular-nums">
              {formatKES(summary.totalStakedKES)}
            </span>
          </p>
        </div>

        {/* KPI 3: Projected Return */}
        <div className="border-cyan-100 p-4 sm:border-t lg:border-t-0 sm:p-5">
          <p className="text-xs font-medium text-slate-500">Projected Return</p>
          <p className="mt-1.5 font-mono text-xl font-bold tracking-tight text-slate-900 tabular-nums">
            {formatKES(summary.projectedReturnKES)}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Realized:{' '}
            <span className="font-mono font-semibold text-slate-800 tabular-nums">
              {formatKES(summary.realizedPayoutKES)}
            </span>
          </p>
        </div>

        {/* KPI 4: Today's Net Profit/Loss */}
        <div className="border-cyan-100 p-4 sm:border-t lg:border-t-0 sm:p-5">
          <p className="text-xs font-medium text-slate-500">
            Today&apos;s Net Profit / Loss
          </p>
          <p
            className={`mt-1.5 font-mono text-xl font-bold tracking-tight tabular-nums ${netColorClass}`}
          >
            {summary.netProfitLossKES > 0 ? '+' : ''}
            {formatKES(summary.netProfitLossKES)}
          </p>
          <p className="mt-1 text-xs text-slate-600">
            Status: <span className={`font-bold ${netColorClass}`}>{netLabel}</span>
          </p>
        </div>

        {/* KPI 5: Amount to Withdraw Tonight */}
        <div
          className={`border-cyan-100 p-4 sm:col-span-2 sm:border-t lg:col-span-1 lg:border-t-0 sm:p-5 ${
            hasWithdrawal ? 'bg-emerald-50' : ''
          }`}
        >
          <p className="text-xs font-medium text-slate-500">
            Amount to Withdraw Tonight
          </p>
          <p
            className={`mt-1.5 font-mono text-xl font-bold tracking-tight tabular-nums ${
              hasWithdrawal ? 'text-emerald-700' : 'text-slate-700'
            }`}
          >
            {formatKES(summary.withdrawTonightKES)}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {hasWithdrawal
              ? 'Skim tonight · keep 10,000 KES'
              : 'Requires payout above 10,000 KES'}
          </p>
        </div>
      </div>
    </section>
  );
}
