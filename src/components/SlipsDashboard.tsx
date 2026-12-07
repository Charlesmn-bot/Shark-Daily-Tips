import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Copy,
  Download,
  ExternalLink,
  Layers,
  Loader2,
  Lock,
  Plus,
  RefreshCw,
  Search,
  Settings2,
  ShieldBan,
  Sparkles,
  TrendingUp,
  XCircle,
} from 'lucide-react';
import {
  AiConfigSettings,
  AiProvider,
  AiProviderAvailability,
  CatalogTeam,
  DailySharkCard,
  RedFlagFixtureAlert,
  SharkSlip,
  SlipLeg,
  SlipNumber,
  SlipRunBatch,
  SlipStatus,
  TIER_BLUEPRINTS,
  TeamCatalogPayload,
  getCardRuns,
} from '../types/shark';
import { TeamCrest } from './GlobalTeamDirectory';
import { ActivePanel } from './HeaderBar';

interface SlipsDashboardProps {
  activeCard: DailySharkCard | undefined;
  teamCatalog: TeamCatalogPayload;
  selectedDate: string;
  onChangeDate: (date: string) => void;
  selectedProvider: AiProvider;
  onChangeProvider: (provider: AiProvider) => void;
  aiConfig: AiConfigSettings;
  onChangeAiConfig: (config: AiConfigSettings) => void;
  providerAvailability: AiProviderAvailability;
  redFlagFixtures: RedFlagFixtureAlert[];
  lockFirstPredictionOfDay: boolean;
  isGenerating: boolean;
  isOnline: boolean;
  errorMessage: string | null;
  dailyLockNotice: string | null;
  onGenerate: () => void;
  onRunSecondSet: () => void;
  onForceRegenerate: () => void;
  onRegenerateRun: (runNumber: 1 | 2) => void;
  onExportCsv: () => void;
  onSetSlipStatus: (
    slipNumber: SlipNumber,
    status: SlipStatus,
    runNumber?: 1 | 2
  ) => void;
  onOpenPanel: (panel: ActivePanel) => void;
}

function SoccerBallIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      className="h-4 w-4 text-slate-500 shrink-0"
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="9.5" />
      <polygon points="12,7.5 16,10.3 14.5,15 9.5,15 8,10.3" />
      <path d="M12 7.5V2.5M16 10.3l4.5-1.5M14.5 15l3 4M9.5 15l-3 4M8 10.3L3.5 8.8" />
    </svg>
  );
}

function normalizeTeamLookup(name: string): string {
  return name
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function buildTeamLookupMap(teams: CatalogTeam[]): Map<string, CatalogTeam> {
  const map = new Map<string, CatalogTeam>();
  for (const team of teams) {
    map.set(normalizeTeamLookup(team.name), team);
    for (const nick of team.nicknames) {
      const key = normalizeTeamLookup(nick);
      if (key && !map.has(key)) {
        map.set(key, team);
      }
    }
  }
  return map;
}

function findTeamMeta(
  rawName: string,
  lookupMap: Map<string, CatalogTeam>
): CatalogTeam | undefined {
  const key = normalizeTeamLookup(rawName);
  if (!key) return undefined;
  const exact = lookupMap.get(key);
  if (exact) return exact;

  const stripped = key.replace(/\b(fc|cf|sc|ac|afc)\b/g, '').replace(/\s+/g, ' ').trim();
  if (stripped && lookupMap.has(stripped)) {
    return lookupMap.get(stripped);
  }
  return undefined;
}

function splitMatchTeams(matchText: string): { home: string; away: string } {
  const parts = matchText.split(/\s+vs\.?\s+|\s+v\s+/i);
  if (parts.length >= 2) {
    return {
      home: parts[0].trim(),
      away: parts.slice(1).join(' vs ').trim(),
    };
  }
  return {
    home: matchText.trim() || 'Home Team',
    away: 'Away Team',
  };
}

function formatReceiptDate(dateStr: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec((dateStr || '').trim());
  if (!m) return dateStr || 'Today';
  return `${m[3]}.${m[2]}.${m[1]}`;
}

function formatReceiptTime(kickoffEAT: string): string {
  const m = /(\d{1,2}):(\d{2})/.exec(kickoffEAT || '');
  if (!m) return kickoffEAT || 'TBD';
  const hour24 = Number(m[1]) % 24;
  const minute = m[2];
  const suffix = hour24 >= 12 ? 'pm' : 'am';
  const hour12 = hour24 % 12 === 0 ? 12 : hour24 % 12;
  return `${String(hour12).padStart(2, '0')}:${minute} ${suffix}`;
}

function getLegOddsDisplay(
  leg: SlipLeg,
  slip: SharkSlip
): { label: string; isEstimated: boolean } {
  if (typeof leg.legOdds === 'number' && Number.isFinite(leg.legOdds) && leg.legOdds > 1) {
    return { label: leg.legOdds.toFixed(2), isEstimated: false };
  }
  if (slip.totalSlipOdds > 1 && slip.legs.length > 0) {
    if (slip.legs.length === 1) {
      return { label: slip.totalSlipOdds.toFixed(2), isEstimated: false };
    }
    const approx = Math.pow(slip.totalSlipOdds, 1 / slip.legs.length);
    return { label: `~${approx.toFixed(2)}`, isEstimated: true };
  }
  return { label: '~1.50', isEstimated: true };
}

function getSofascoreSearchUrl(matchName: string): string {
  return `https://www.sofascore.com/search?q=${encodeURIComponent(matchName.trim())}`;
}

function getFlashscoreSearchUrl(matchName: string): string {
  return `https://www.flashscore.com/search/?q=${encodeURIComponent(matchName.trim())}`;
}

function SlipCard({
  slip,
  runNumber,
  showRunBadge,
  teamLookup,
  onSetStatus,
}: {
  slip: SharkSlip;
  runNumber: 1 | 2;
  showRunBadge: boolean;
  teamLookup: Map<string, CatalogTeam>;
  onSetStatus: (status: SlipStatus) => void;
}) {
  const [expandedLegId, setExpandedLegId] = useState<string | null>(null);
  const [copiedSlip, setCopiedSlip] = useState(false);

  const probableWinKES = Number((slip.stakeKES * slip.totalSlipOdds).toFixed(2));
  const completedCount = slip.status === 'PENDING' ? 0 : slip.legs.length;

  const statusDisplayLabel =
    slip.status === 'WIN'
      ? 'Won'
      : slip.status === 'LOSS'
        ? 'Lost'
        : 'Accepted';

  const statusTextClass =
    slip.status === 'WIN'
      ? 'text-green-700'
      : slip.status === 'LOSS'
        ? 'text-red-700'
        : 'text-[#5B21B6]';

  function handleCopySlip() {
    const lines = [
      `Run ${runNumber} · ${slip.isBonus ? `Bonus Slip ${slip.slipNumber}` : `Slip ${slip.slipNumber}`} — ${slip.tierName}`,
      `Stake: ${slip.stakeKES.toLocaleString('en-KE')} KSh | Total Odds: ${slip.totalSlipOdds.toFixed(2)} | Payout: ${probableWinKES.toLocaleString('en-KE')} KSh`,
      ...slip.legs.map(
        (leg, idx) =>
          `${idx + 1}. ${leg.match} (${formatReceiptDate(leg.date)} ${formatReceiptTime(leg.kickoffEAT)}) -> ${leg.primarySelection} [${getLegOddsDisplay(leg, slip).label}]`
      ),
    ];
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      void navigator.clipboard.writeText(lines.join('\n')).catch(() => {});
    }
    setCopiedSlip(true);
    window.setTimeout(() => setCopiedSlip(false), 2000);
  }

  return (
    <article className="flex flex-col justify-between overflow-hidden rounded-xl border border-slate-200 bg-white text-slate-900 shadow-md">
      <div>
        {/* Top Slip Header Bar (Compact Title + Run Badge + Status Controls) */}
        <div className="flex items-center justify-between gap-2 border-b border-slate-200 bg-slate-50 px-4 py-2.5">
          <div className="flex min-w-0 items-center gap-1.5">
            {showRunBadge && (
              <span
                className={`rounded px-1.5 py-0.5 font-mono text-[10px] font-bold shrink-0 ${
                  runNumber === 2
                    ? 'bg-purple-100 text-purple-900'
                    : 'bg-blue-100 text-blue-900'
                }`}
              >
                R{runNumber}
              </span>
            )}
            <p className="truncate text-xs font-bold text-slate-900">
              {slip.isBonus ? `Bonus Slip ${slip.slipNumber}` : `Slip ${slip.slipNumber}`}
              <span className="font-medium text-slate-500"> · {slip.tierName}</span>
            </p>
          </div>

          <div className="flex items-center gap-0.5 rounded-md border border-slate-200 bg-white p-0.5 shrink-0">
            {(['WIN', 'LOSS', 'PENDING'] as SlipStatus[]).map((statusOpt) => {
              const active = slip.status === statusOpt;
              const cls = active
                ? statusOpt === 'WIN'
                  ? 'bg-green-600 text-white'
                  : statusOpt === 'LOSS'
                    ? 'bg-red-600 text-white'
                    : 'bg-[#5B21B6] text-white'
                : 'text-slate-500 hover:text-slate-900';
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

        {/* Bet Details Summary Receipt Block */}
        <div className="space-y-1.5 border-b border-slate-200 px-4 py-3 text-xs">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 font-bold text-slate-900">
              <Layers className="h-3.5 w-3.5 text-slate-700" aria-hidden="true" />
              <span>Number of events: {slip.legs.length}</span>
            </span>
            <span className="font-semibold text-slate-800 tabular-nums">
              {completedCount} of {slip.legs.length} completed
            </span>
          </div>

          <div className="flex items-center justify-between gap-2">
            <span className="text-slate-500">Stake:</span>
            <span className="font-bold text-slate-900 tabular-nums">
              {slip.stakeKES.toLocaleString('en-KE')} KSh
            </span>
          </div>

          <div className="flex items-center justify-between gap-2">
            <span className="text-slate-500">Minimum payout:</span>
            <span className="font-bold text-slate-900 tabular-nums">
              {probableWinKES.toLocaleString('en-KE', {
                minimumFractionDigits: probableWinKES % 1 === 0 ? 0 : 2,
                maximumFractionDigits: 2,
              })}{' '}
              KSh
              <span className="ml-1.5 font-mono text-[11px] font-semibold text-slate-500">
                ({slip.totalSlipOdds.toFixed(2)})
              </span>
            </span>
          </div>

          <div className="flex items-center justify-between gap-2">
            <span className="text-slate-500">Confidence:</span>
            <span
              className={`font-bold tabular-nums ${
                (slip.confidenceScore ?? 80) >= 84 || /very high|lock|high/i.test(slip.confidenceRating)
                  ? 'text-green-700'
                  : 'text-amber-700'
              }`}
            >
              {slip.confidenceRating || 'High'}
            </span>
          </div>

          <div className="flex items-center justify-between gap-2">
            <span className="text-slate-500">Status:</span>
            <span className={`inline-flex items-center gap-1 font-bold ${statusTextClass}`}>
              {slip.status === 'LOSS' ? (
                <XCircle className="h-3.5 w-3.5 fill-red-600 text-white" aria-hidden="true" />
              ) : (
                <CheckCircle2
                  className={`h-3.5 w-3.5 ${
                    slip.status === 'WIN'
                      ? 'fill-green-600 text-white'
                      : 'fill-[#5B21B6] text-white'
                  }`}
                  aria-hidden="true"
                />
              )}
              <span>{statusDisplayLabel}</span>
            </span>
          </div>
        </div>

        {/* Match Events List */}
        <div className="divide-y divide-slate-200">
          {slip.legs.length === 0 ? (
            <div className="px-4 py-6 text-center text-xs text-slate-500">
              No matches generated for this slip yet.
            </div>
          ) : (
            slip.legs.map((leg) => {
              const isOpen = expandedLegId === leg.id;
              const { home, away } = splitMatchTeams(leg.match);
              const homeMeta = findTeamMeta(home, teamLookup);
              const awayMeta = findTeamMeta(away, teamLookup);
              const resolvedMeta = homeMeta || awayMeta;
              const competitionLabel =
                leg.competition ||
                (resolvedMeta
                  ? `Football. ${resolvedMeta.country}. ${resolvedMeta.league}`
                  : 'Football. Match Fixture');
              const legOddsInfo = getLegOddsDisplay(leg, slip);
              const sofascoreUrl = getSofascoreSearchUrl(leg.match);
              const flashscoreUrl = getFlashscoreSearchUrl(leg.match);

              return (
                <div key={leg.id} className="px-4 py-3">
                  {/* Competition & Kickoff Timestamp */}
                  <div className="flex items-start gap-2">
                    <SoccerBallIcon />
                    <div className="min-w-0 leading-tight">
                      <p className="truncate text-xs font-medium text-slate-500">
                        {competitionLabel}
                      </p>
                      <p className="mt-0.5 text-[11px] text-slate-500 tabular-nums">
                        {formatReceiptDate(leg.date)} ({formatReceiptTime(leg.kickoffEAT)})
                      </p>
                    </div>
                  </div>

                  {/* Centered Team vs Team Crests */}
                  <div className="my-3 grid grid-cols-[1fr_auto_1fr] items-center gap-2">
                    <div className="flex min-w-0 items-center justify-end gap-2">
                      <span className="text-right text-xs font-semibold leading-tight text-slate-900 line-clamp-2">
                        {home}
                      </span>
                      <TeamCrest
                        name={homeMeta?.name || home}
                        crestUrl={homeMeta?.crestUrl ?? null}
                        size="sm"
                      />
                    </div>

                    <span className="px-1 text-xs font-extrabold tracking-wide text-slate-900">
                      VS
                    </span>

                    <div className="flex min-w-0 items-center justify-start gap-2">
                      <TeamCrest
                        name={awayMeta?.name || away}
                        crestUrl={awayMeta?.crestUrl ?? null}
                        size="sm"
                      />
                      <span className="text-left text-xs font-semibold leading-tight text-slate-900 line-clamp-2">
                        {away}
                      </span>
                    </div>
                  </div>

                  {/* Market Selection + Odds */}
                  <div className="flex items-baseline justify-between gap-3 text-xs">
                    <p className="font-bold leading-snug text-slate-900">
                      {leg.primarySelection}
                    </p>
                    <span
                      title={
                        legOddsInfo.isEstimated
                          ? 'Estimated from pre-update cached total odds — click Regenerate Fresh for verified Sofascore/Flashscore leg odds'
                          : leg.oddsSource || 'Verified against Sofascore / Flashscore'
                      }
                      className={`font-mono font-bold tabular-nums shrink-0 ${
                        legOddsInfo.isEstimated ? 'text-amber-700' : 'text-slate-900'
                      }`}
                    >
                      {legOddsInfo.label}
                    </span>
                  </div>

                  {/* Verified Form & Match Trends Strip */}
                  {leg.trendSummary && (
                    <p className="mt-1 flex items-start gap-1 text-[11px] leading-snug text-slate-600">
                      <TrendingUp
                        className="mt-0.5 h-3 w-3 text-blue-700 shrink-0"
                        aria-hidden="true"
                      />
                      <span>{leg.trendSummary}</span>
                    </p>
                  )}

                  {/* Leg Status + Sofascore/Flashscore Links + Expandable Safer Alternative */}
                  <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                    <div className="flex items-center gap-2">
                      <span className="text-slate-500">Status:</span>
                      <a
                        href={sofascoreUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-0.5 font-medium text-blue-700 hover:text-blue-900 hover:underline"
                      >
                        <span>Sofascore</span>
                        <ExternalLink className="h-2.5 w-2.5" aria-hidden="true" />
                      </a>
                      <span className="text-slate-300" aria-hidden="true">
                        ·
                      </span>
                      <a
                        href={flashscoreUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-0.5 font-medium text-blue-700 hover:text-blue-900 hover:underline"
                      >
                        <span>Flashscore</span>
                        <ExternalLink className="h-2.5 w-2.5" aria-hidden="true" />
                      </a>
                    </div>

                    <div className="flex items-center gap-2.5">
                      {(leg.rationale || leg.saferAlternative) && (
                        <button
                          type="button"
                          onClick={() => setExpandedLegId(isOpen ? null : leg.id)}
                          aria-expanded={isOpen}
                          className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-slate-500 hover:text-slate-900"
                        >
                          {isOpen ? (
                            <ChevronDown className="h-3 w-3" aria-hidden="true" />
                          ) : (
                            <ChevronRight className="h-3 w-3" aria-hidden="true" />
                          )}
                          <span>Alt &amp; Why</span>
                        </button>
                      )}
                      <span className={`font-bold ${statusTextClass}`}>
                        {statusDisplayLabel}
                      </span>
                    </div>
                  </div>

                  {isOpen && (
                    <div className="mt-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-[11px] text-slate-700 space-y-1">
                      {leg.saferAlternative && (
                        <p>
                          <strong className="text-slate-900">Safer Alt: </strong>
                          {leg.saferAlternative}
                        </p>
                      )}
                      {leg.oddsSource && (
                        <p className="text-slate-500">
                          <strong className="text-slate-700">Odds Ref: </strong>
                          {leg.oddsSource}
                        </p>
                      )}
                      {leg.rationale && (
                        <p className="leading-relaxed text-slate-600">{leg.rationale}</p>
                      )}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* Bottom Copy / Duplicate Bet Slip Button */}
      <div className="border-t border-slate-100 bg-white p-2.5">
        <button
          type="button"
          onClick={handleCopySlip}
          disabled={slip.legs.length === 0}
          className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#E9DDFB] px-4 py-2.5 text-xs font-bold tracking-wide text-[#4C1D95] transition-colors hover:bg-[#DDD0F7] disabled:cursor-not-allowed disabled:opacity-50"
        >
          {copiedSlip ? (
            <>
              <Check className="h-3.5 w-3.5" aria-hidden="true" />
              <span>COPIED BET SLIP</span>
            </>
          ) : (
            <>
              <Copy className="h-3.5 w-3.5" aria-hidden="true" />
              <span>DUPLICATE / COPY BET SLIP</span>
            </>
          )}
        </button>
      </div>
    </article>
  );
}

function RunBatchSection({
  run,
  showRunHeader,
  showRunBadge,
  teamLookup,
  isGenerating,
  isOnline,
  onRegenerateRun,
  onSetSlipStatus,
}: {
  run: SlipRunBatch;
  showRunHeader: boolean;
  showRunBadge: boolean;
  teamLookup: Map<string, CatalogTeam>;
  isGenerating: boolean;
  isOnline: boolean;
  onRegenerateRun: () => void;
  onSetSlipStatus: (slipNumber: SlipNumber, status: SlipStatus) => void;
}) {
  const [showBonusLongshot, setShowBonusLongshot] = useState(false);
  const dailyFiveSlips = run.slips
    .filter((s) => s.slipNumber >= 1 && s.slipNumber <= 5)
    .sort((a, b) => {
      if (
        typeof a.confidenceScore === 'number' &&
        typeof b.confidenceScore === 'number' &&
        b.confidenceScore !== a.confidenceScore
      ) {
        return b.confidenceScore - a.confidenceScore;
      }
      return a.slipNumber - b.slipNumber;
    });
  const bonusSlip = run.slips.find((s) => s.slipNumber === 6);

  const wonCount = dailyFiveSlips.filter((s) => s.status === 'WIN').length;
  const lostCount = dailyFiveSlips.filter((s) => s.status === 'LOSS').length;
  const pendingCount = dailyFiveSlips.filter((s) => s.status === 'PENDING').length;

  return (
    <div className="space-y-4">
      {showRunHeader && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-blue-300/30 bg-[#0B163B]/80 px-4 py-2.5 text-xs">
          <div className="flex flex-wrap items-center gap-2.5">
            <span
              className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 font-mono text-[11px] font-bold ${
                run.runNumber === 2
                  ? 'bg-purple-500/20 text-purple-200 border border-purple-400/40'
                  : 'bg-green-500/20 text-green-200 border border-green-400/40'
              }`}
            >
              <Lock className="h-3 w-3" aria-hidden="true" />
              <span>{run.runLabel}</span>
            </span>
            <span className="font-mono text-[11px] text-blue-100/80">
              Locked at {run.lockedAtEAT || run.generatedAtEAT}
            </span>
            {run.providerUsed && (
              <span className="text-[11px] text-green-300">
                · {run.providerUsed}
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <span className="font-mono text-[11px] text-blue-100">
              <strong className="text-green-300">{wonCount}W</strong> ·{' '}
              <strong className="text-red-300">{lostCount}L</strong> ·{' '}
              <strong className="text-blue-200">{pendingCount}P</strong>
            </span>

            <button
              type="button"
              onClick={onRegenerateRun}
              disabled={isGenerating || !isOnline}
              className="inline-flex items-center gap-1 rounded-lg border border-blue-300/40 bg-[#172B66] px-2.5 py-1 text-[11px] font-semibold text-white transition-colors hover:border-amber-300 hover:bg-[#1E3A8A] disabled:opacity-50"
            >
              <RefreshCw className="h-3 w-3" aria-hidden="true" />
              <span>Regenerate Run {run.runNumber}</span>
            </button>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
        {dailyFiveSlips.map((slip) => (
          <SlipCard
            key={`run-${run.runNumber}-${slip.id}`}
            slip={slip}
            runNumber={run.runNumber}
            showRunBadge={showRunBadge}
            teamLookup={teamLookup}
            onSetStatus={(status) => onSetSlipStatus(slip.slipNumber, status)}
          />
        ))}
      </div>

      {bonusSlip && bonusSlip.legs.length > 0 && (
        <div>
          <button
            type="button"
            onClick={() => setShowBonusLongshot((prev) => !prev)}
            className="text-xs font-semibold text-green-300 underline decoration-green-400/50 underline-offset-4 hover:text-white"
          >
            {showBonusLongshot
              ? `Hide Run ${run.runNumber} Bonus 7-Day Longshot (Slip 6)`
              : `View Run ${run.runNumber} Bonus 7-Day Longshot (Slip 6)`}
          </button>

          {showBonusLongshot && (
            <div className="mt-3 max-w-md">
              <SlipCard
                slip={bonusSlip}
                runNumber={run.runNumber}
                showRunBadge={showRunBadge}
                teamLookup={teamLookup}
                onSetStatus={(status) =>
                  onSetSlipStatus(bonusSlip.slipNumber, status)
                }
              />
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export function SlipsDashboard({
  activeCard,
  teamCatalog,
  selectedDate,
  onChangeDate,
  selectedProvider,
  onChangeProvider,
  aiConfig,
  onChangeAiConfig,
  providerAvailability,
  redFlagFixtures,
  lockFirstPredictionOfDay,
  isGenerating,
  isOnline,
  errorMessage,
  dailyLockNotice,
  onGenerate,
  onRunSecondSet,
  onForceRegenerate,
  onRegenerateRun,
  onExportCsv,
  onSetSlipStatus,
  onOpenPanel,
}: SlipsDashboardProps) {
  const [runView, setRunView] = useState<'all' | 1 | 2>('all');
  const [showSourcesPanel, setShowSourcesPanel] = useState(false);

  const teamLookup = useMemo(
    () => buildTeamLookupMap(teamCatalog.teams),
    [teamCatalog.teams]
  );

  const uniqueSources = useMemo(() => {
    const map = new Map<string, { title: string; uri: string }>();
    for (const run of activeCard ? getCardRuns(activeCard) : []) {
      for (const s of run.sources ?? []) {
        if (s.uri && !map.has(s.uri)) {
          map.set(s.uri, s);
        }
      }
    }
    for (const s of activeCard?.sources ?? []) {
      if (s.uri && !map.has(s.uri)) {
        map.set(s.uri, s);
      }
    }
    return Array.from(map.values()).filter((src) => {
      try {
        const u = new URL(src.uri);
        return u.protocol === 'https:' || u.protocol === 'http:';
      } catch {
        return false;
      }
    });
  }, [activeCard]);

  const cardRuns = useMemo(
    () => (activeCard ? getCardRuns(activeCard) : []),
    [activeCard]
  );

  const run1 = cardRuns.find((r) => r.runNumber === 1);
  const run2 = cardRuns.find((r) => r.runNumber === 2);
  const hasRun1Legs = Boolean(run1 && run1.slips.some((s) => s.legs.length > 0));
  const hasRun2Legs = Boolean(run2 && run2.slips.some((s) => s.legs.length > 0));
  const hasAnyLegs = hasRun1Legs || hasRun2Legs;

  const placeholderSlips = useMemo(
    () =>
      TIER_BLUEPRINTS.filter((t) => t.slipNumber <= 5).map((t) => ({
        id: `${selectedDate}-slip-${t.slipNumber}`,
        slipNumber: t.slipNumber,
        tierName: t.tierName,
        targetOddsRange: t.targetOddsRange,
        stakeKES: t.defaultStakeKES,
        totalSlipOdds: 0,
        confidenceRating: 'Awaiting Scan',
        status: 'PENDING' as SlipStatus,
        legs: [],
      })),
    [selectedDate]
  );

  const visibleRuns = useMemo(() => {
    if (!hasAnyLegs) return [];
    if (runView === 1) return run1 ? [run1] : [];
    if (runView === 2) return run2 ? [run2] : [];
    return cardRuns.filter((r) => r.slips.some((s) => s.legs.length > 0));
  }, [cardRuns, hasAnyLegs, run1, run2, runView]);

  const combinedRedFlagAlerts: RedFlagFixtureAlert[] = [...redFlagFixtures];
  for (const cardFix of activeCard?.redFlagFixtures ?? []) {
    const exists = combinedRedFlagAlerts.some(
      (f) =>
        f.teamName.toLowerCase() === cardFix.teamName.toLowerCase() &&
        f.match.toLowerCase() === cardFix.match.toLowerCase()
    );
    if (!exists) {
      combinedRedFlagAlerts.push(cardFix);
    }
  }

  return (
    <section aria-label="Daily Slips Dashboard" className="py-5 pb-12">
      {/* Clean Dashboard Action Bar */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-white">
            {hasRun1Legs && hasRun2Legs
              ? "Today's 2 Locked Runs (10 Slips)"
              : "Today's 5 Slips"}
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
              Favorites, Red-Flags &amp; Sites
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
            onClick={hasRun1Legs && !hasRun2Legs ? onRunSecondSet : onGenerate}
            disabled={isGenerating}
            className="inline-flex items-center gap-2 rounded-lg bg-green-500 px-4 py-2 text-xs font-bold text-slate-950 transition-colors hover:bg-green-400 disabled:cursor-not-allowed disabled:bg-green-900/50 disabled:text-green-200/60 whitespace-nowrap shrink-0"
          >
            {isGenerating ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                <span>Analyzing Fixtures, Favorites &amp; Consensus…</span>
              </>
            ) : hasRun1Legs && !hasRun2Legs ? (
              <>
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Run &amp; Lock 2nd Set (5 Slips)</span>
              </>
            ) : (
              <>
                <Search className="h-3.5 w-3.5" aria-hidden="true" />
                <span>
                  {isOnline
                    ? hasRun1Legs && hasRun2Legs
                      ? 'Both Runs Locked'
                      : 'Generate & Lock Run 1'
                    : 'Queue Scan (Offline)'}
                </span>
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

      {/* Dual-Run Lock Bar & Run Switcher */}
      {hasAnyLegs && (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-green-400/35 bg-[#0B163B]/85 px-4 py-2.5 text-xs text-blue-100">
          <div className="flex flex-wrap items-center gap-2.5">
            <Lock className="h-3.5 w-3.5 text-green-400 shrink-0" aria-hidden="true" />
            <span>
              {hasRun1Legs && hasRun2Legs ? (
                <>
                  <strong className="text-white">
                    Both Runs Locked &amp; Saved ({selectedDate}):
                  </strong>{' '}
                  Run 1 (5 slips) + Run 2 (5 fresh slips) are saved permanently to your calendar ledger.
                </>
              ) : (
                <>
                  <strong className="text-white">
                    {lockFirstPredictionOfDay
                      ? `Run 1 Locked (${selectedDate}):`
                      : `Run 1 Saved (${selectedDate}):`}
                  </strong>{' '}
                  {dailyLockNotice ||
                    `First 5 slips saved (${
                      run1?.lockedAtEAT ||
                      activeCard?.lockedFirstPredictionAtEAT ||
                      activeCard?.generatedAtEAT ||
                      'locked'
                    }). You can now run & lock a 2nd set of 5 slips without losing Run 1.`}
                </>
              )}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {hasRun1Legs && hasRun2Legs && (
              <div className="flex items-center rounded-lg border border-blue-400/40 bg-[#102052] p-0.5 text-[11px] font-semibold">
                <button
                  type="button"
                  onClick={() => setRunView('all')}
                  className={`rounded-md px-2.5 py-1 transition-colors ${
                    runView === 'all'
                      ? 'bg-green-500 text-slate-950'
                      : 'text-blue-100 hover:text-white'
                  }`}
                >
                  Both Runs (10)
                </button>
                <button
                  type="button"
                  onClick={() => setRunView(1)}
                  className={`rounded-md px-2.5 py-1 transition-colors ${
                    runView === 1
                      ? 'bg-blue-600 text-white'
                      : 'text-blue-100 hover:text-white'
                  }`}
                >
                  Run 1 (5)
                </button>
                <button
                  type="button"
                  onClick={() => setRunView(2)}
                  className={`rounded-md px-2.5 py-1 transition-colors ${
                    runView === 2
                      ? 'bg-purple-600 text-white'
                      : 'text-blue-100 hover:text-white'
                  }`}
                >
                  Run 2 (5)
                </button>
              </div>
            )}

            {hasRun1Legs && !hasRun2Legs && (
              <button
                type="button"
                onClick={onRunSecondSet}
                disabled={isGenerating || !isOnline}
                className="inline-flex items-center gap-1 rounded-lg bg-green-500 px-3 py-1 text-[11px] font-bold text-slate-950 transition-colors hover:bg-green-400 disabled:opacity-50"
              >
                <Plus className="h-3 w-3" aria-hidden="true" />
                <span>Run &amp; Lock 2nd Set (5 Slips)</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => onOpenPanel('autorun')}
              className="font-semibold text-blue-200 underline decoration-blue-400/40 underline-offset-2 hover:text-white"
            >
              Auto-Run Time
            </button>

            <button
              type="button"
              onClick={onForceRegenerate}
              disabled={isGenerating || !isOnline}
              className="inline-flex items-center gap-1 rounded-lg border border-blue-300/40 bg-[#172B66] px-2.5 py-1 text-[11px] font-semibold text-white transition-colors hover:border-amber-300 hover:bg-[#1E3A8A] disabled:opacity-50"
            >
              <RefreshCw className="h-3 w-3" aria-hidden="true" />
              <span>Regen Run 1</span>
            </button>
          </div>
        </div>
      )}

      {/* Red-Flagged Teams Playing Today Caveat Warning */}
      {combinedRedFlagAlerts.length > 0 && (
        <div
          role="alert"
          className="mt-4 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3.5 text-xs text-amber-950 shadow-md"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-amber-200 pb-2">
            <div className="flex items-center gap-2 font-bold text-red-900">
              <AlertTriangle className="h-4 w-4 text-red-700 shrink-0" aria-hidden="true" />
              <span>
                Red-Flag Warning: {combinedRedFlagAlerts.length} Red-Flagged Team
                {combinedRedFlagAlerts.length === 1 ? ' Plays' : 's Play'} Today — Do Not Bet By Mistake
              </span>
            </div>
            <button
              type="button"
              onClick={() => onOpenPanel('teams')}
              className="font-semibold text-red-800 underline underline-offset-2 hover:text-red-950"
            >
              View Red-Flag Caveats
            </button>
          </div>

          <ul className="mt-2.5 grid grid-cols-1 gap-2 md:grid-cols-2">
            {combinedRedFlagAlerts.map((fix, idx) => (
              <li
                key={`${fix.teamName}-${idx}`}
                className="flex items-start gap-2 rounded-lg border border-red-200 bg-white px-3 py-2"
              >
                <ShieldBan className="mt-0.5 h-3.5 w-3.5 text-red-700 shrink-0" aria-hidden="true" />
                <div className="min-w-0">
                  <p className="font-bold text-slate-900">
                    {fix.match}{' '}
                    <span className="font-mono text-[11px] font-semibold text-red-800">
                      ({fix.kickoffEAT} · {fix.competition})
                    </span>
                  </p>
                  <p className="mt-0.5 text-[11px] leading-snug text-red-900">
                    {fix.caveat}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}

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

      {/* Compact Loading Skeleton or Empty or Dual-Run Slip Grids */}
      {isGenerating && !hasAnyLegs ? (
        <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 5 }).map((_, idx) => (
            <div
              key={idx}
              className="h-64 animate-pulse rounded-xl border border-slate-200 bg-white/95 p-4"
            >
              <div className="h-4 w-40 rounded bg-slate-200" />
              <div className="mt-4 h-16 rounded bg-slate-100" />
              <div className="mt-4 h-24 rounded bg-slate-100" />
            </div>
          ))}
        </div>
      ) : !hasAnyLegs ? (
        <div className="mt-5 rounded-xl border border-blue-300/40 bg-white/95 px-6 py-10 text-center text-slate-900 shadow-md">
          <p className="font-display text-lg font-bold text-slate-900">
            No slips generated for {selectedDate} yet
          </p>
          <p className="mx-auto mt-1.5 max-w-lg text-xs leading-relaxed text-slate-600">
            Intelligence Priority: 1. Analyze daily fixtures → 2. Pick Favorites &amp; Red-Flags playing today → 3. Cross-reference websites, influencers &amp; social media → 4. Pick top consensus → 5. Compile slips ordered High Confidence to Moderate.
          </p>
          <div className="mt-4 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={onGenerate}
              className="inline-flex items-center gap-2 rounded-lg bg-green-700 px-5 py-2 text-xs font-semibold text-white transition-colors hover:bg-green-600"
            >
              <Sparkles className="h-4 w-4" aria-hidden="true" />
              <span>Generate &amp; Lock Run 1 (5 Slips)</span>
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
          <div className="mt-6 hidden">
            {placeholderSlips.length}
          </div>
        </div>
      ) : (
        <div className="mt-5 space-y-8">
          {visibleRuns.map((run) => (
            <RunBatchSection
              key={`batch-${run.runNumber}`}
              run={run}
              showRunHeader={hasRun1Legs}
              showRunBadge={hasRun1Legs && hasRun2Legs}
              teamLookup={teamLookup}
              isGenerating={isGenerating}
              isOnline={isOnline}
              onRegenerateRun={() => onRegenerateRun(run.runNumber)}
              onSetSlipStatus={(slipNumber, status) =>
                onSetSlipStatus(slipNumber, status, run.runNumber)
              }
            />
          ))}

          {isGenerating && (
            <div className="rounded-xl border border-green-400/40 bg-[#0B163B]/80 px-5 py-6 text-center text-xs text-green-200">
              <Loader2 className="mx-auto h-5 w-5 animate-spin text-green-400" aria-hidden="true" />
              <p className="mt-2 font-semibold">
                Scanning fresh fixtures &amp; Sofascore/Flashscore odds for Run 2 (keeping Run 1 safely locked)…
              </p>
            </div>
          )}

          {/* Dedicated Run 2 CTA Banner right under Run 1 when Run 2 hasn't been generated yet */}
          {hasRun1Legs && !hasRun2Legs && !isGenerating && (
            <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-dashed border-green-400/50 bg-[#0B163B]/75 px-5 py-4 text-xs text-blue-100">
              <div>
                <p className="font-display text-sm font-bold text-white">
                  Need a Second Batch of 5 Fresh Slips?
                </p>
                <p className="mt-0.5 text-blue-100/85">
                  Run 1 is safely locked. Generate and lock a 2nd independent set of 5 slips (Run 2) for {selectedDate} — both sets stay saved on your calendar.
                </p>
              </div>
              <button
                type="button"
                onClick={onRunSecondSet}
                disabled={isGenerating || !isOnline}
                className="inline-flex items-center gap-2 rounded-lg bg-green-500 px-4 py-2 text-xs font-bold text-slate-950 transition-colors hover:bg-green-400 disabled:opacity-50 whitespace-nowrap shrink-0"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>Run &amp; Lock 2nd Set (5 Slips)</span>
              </button>
            </div>
          )}
          {/* Collapsible Multi-Channel Cross-Referenced Sources Strip */}
          {uniqueSources.length > 0 && (
            <div className="rounded-xl border border-blue-400/30 bg-[#0B163B]/75 px-4 py-3 text-xs text-blue-100">
              <button
                type="button"
                onClick={() => setShowSourcesPanel((prev) => !prev)}
                aria-expanded={showSourcesPanel}
                className="flex w-full items-center justify-between gap-2 text-left font-semibold text-white hover:text-green-300"
              >
                <span className="inline-flex items-center gap-2">
                  <TrendingUp className="h-3.5 w-3.5 text-green-400" aria-hidden="true" />
                  <span>
                    Cross-Referenced Websites, Apps &amp; Social Sources ({uniqueSources.length})
                  </span>
                </span>
                {showSourcesPanel ? (
                  <ChevronDown className="h-4 w-4 text-blue-200" aria-hidden="true" />
                ) : (
                  <ChevronRight className="h-4 w-4 text-blue-200" aria-hidden="true" />
                )}
              </button>

              {showSourcesPanel && (
                <div className="mt-3 flex flex-wrap gap-x-4 gap-y-2 border-t border-blue-400/20 pt-3">
                  {uniqueSources.slice(0, 18).map((src) => (
                    <a
                      key={src.uri}
                      href={src.uri}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 rounded-md border border-blue-400/30 bg-[#172B66]/70 px-2.5 py-1 text-[11px] font-medium text-blue-100 hover:border-green-400 hover:text-white"
                    >
                      <span className="max-w-[220px] truncate">{src.title}</span>
                      <ExternalLink className="h-3 w-3 shrink-0" aria-hidden="true" />
                    </a>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
