export type SlipStatus = 'PENDING' | 'WIN' | 'LOSS';

export type SlipNumber = 1 | 2 | 3 | 4 | 5 | 6;

export interface SlipLeg {
  id: string;
  date: string; // YYYY-MM-DD (EAT)
  kickoffEAT: string; // e.g. "17:00 EAT"
  competition?: string; // e.g. "Football. England. Premier League"
  match: string; // Team A vs Team B (no league names)
  primarySelection: string; // Market selection only
  legOdds?: number; // Individual leg decimal odds when available
  trendSummary?: string; // Concise team form, goals & H2H trend line
  oddsSource?: string; // e.g. "Sofascore / Flashscore"
  saferAlternative: string;
  rationale: string; // 2-sentence forensic Shark Rationale
}

export interface SharkSlip {
  id: string;
  slipNumber: SlipNumber;
  tierName: string;
  targetOddsRange: string;
  stakeKES: number;
  totalSlipOdds: number;
  confidenceRating: string;
  confidenceScore?: number; // 0-100 score used to rank slips High -> Moderate
  status: SlipStatus;
  isBonus?: boolean;
  legs: SlipLeg[];
}

export interface BlacklistedTrap {
  matchOrTeam: string;
  reason: string;
}

export interface SharkBriefing {
  slipOfTheDay: string;
  earlyKickoffSequencing: string;
  favoritesPlayingToday?: string[];
  crossReferenceConsensus?: string;
  blacklistedTraps: BlacklistedTrap[];
}

export interface GroundingSource {
  title: string;
  uri: string;
}

export type AiProvider = 'auto' | 'gemini' | 'claude' | 'perplexity';
export type SearchMode = 'fast' | 'deep';
export type GeminiModelChoice = 'gemini-3.1-flash-lite' | 'gemini-4-hydrogen';

export interface AiProviderAvailability {
  gemini: boolean;
  claude: boolean;
  perplexity: boolean;
  runtime?: 'express' | 'netlify';
  googleSearchEnabled?: boolean;
}

export interface AiConfigSettings {
  searchMode: SearchMode;
  geminiModel: GeminiModelChoice;
  customPrompt: string;
  useExclusiveCustomPrompt: boolean;
}

export interface AiConnectionTestResult {
  ok: boolean;
  provider: string;
  model?: string;
  searchMode: SearchMode;
  googleSearchActive: boolean;
  latencyMs: number;
  groundedSourcesCount: number;
  sampleSources: GroundingSource[];
  detail: string;
  error?: string;
}

export interface RedFlagFixtureAlert {
  teamName: string;
  match: string;
  kickoffEAT: string;
  competition: string;
  dateEAT: string;
  caveat: string;
}

export interface ReferenceWebsite {
  id: string;
  label: string;
  url: string;
  enabled: boolean;
  note?: string;
}

export interface SlipRunBatch {
  runNumber: 1 | 2;
  runLabel: string;
  generatedAtEAT: string;
  lockedAtEAT?: string;
  isLocked: boolean;
  providerUsed?: string;
  searchModeUsed?: SearchMode;
  promptModeUsed?: 'custom-exclusive' | 'custom-blended' | 'default';
  latencyMs?: number;
  briefing?: SharkBriefing;
  slips: SharkSlip[];
  sources?: GroundingSource[];
}

export interface DailySharkCard {
  dateEAT: string; // YYYY-MM-DD
  generatedAtEAT: string;
  providerUsed?: string;
  searchModeUsed?: SearchMode;
  promptModeUsed?: 'custom-exclusive' | 'custom-blended' | 'default';
  latencyMs?: number;
  dailyDepositKES: number;
  customTeamsInput: string;
  briefing: SharkBriefing;
  slips: SharkSlip[];
  runs?: SlipRunBatch[];
  sources: GroundingSource[];
  redFlagFixtures?: RedFlagFixtureAlert[];
  isFirstPredictionLocked?: boolean;
  lockedFirstPredictionAtEAT?: string;
}

export interface RedFlagEntry {
  id: string;
  teamName: string;
  note: string;
  addedAtEAT: string;
}

export interface SchedulerSettings {
  autoRunEnabled: boolean;
  autoRunTimeEAT?: string; // "HH:MM" 24-hour EAT, e.g. "08:00"
  autoDeepSearch?: boolean;
  autoStartOnLaunch?: boolean;
  lockFirstPredictionOfDay?: boolean;
  lastAutoRunDateEAT: string | null;
  lastAutoAttemptDateEAT?: string | null;
}

export type ConfederationCode =
  | 'UEFA'
  | 'CAF'
  | 'CONMEBOL'
  | 'CONCACAF'
  | 'AFC'
  | 'OFC'
  | 'FIFA';

export type ContinentName =
  | 'Europe'
  | 'Africa'
  | 'South America'
  | 'North America'
  | 'Asia'
  | 'Oceania';

export type TeamType = 'Club' | 'National Team';

export interface CatalogTeam {
  id: string;
  name: string;
  nicknames: string[];
  crestUrl: string | null;
  country: string;
  confederation: ConfederationCode;
  continent: ContinentName;
  league: string;
  leagues: string[];
  teamType: TeamType;
  city: string;
}

export interface TeamCatalogPayload {
  teams: CatalogTeam[];
  totalCount: number;
  syncedAt: string;
  source: string;
  cached?: boolean;
}

export interface LiveMatchOddsSnapshot {
  id: string;
  competition: string;
  dateEAT: string;
  kickoffEAT: string;
  homeTeam: string;
  awayTeam: string;
  match: string;
  homeForm: string;
  awayForm: string;
  homeRecord: string;
  awayRecord: string;
  homeWinOdds: number | null;
  drawOdds: number | null;
  awayWinOdds: number | null;
  doubleChance1X: number | null;
  doubleChanceX2: number | null;
  doubleChance12: number | null;
  totalLine: number | null;
  overTotalOdds: number | null;
  underTotalOdds: number | null;
  spreadLine: string | null;
  homeSpreadOdds: number | null;
  awaySpreadOdds: number | null;
  oddsProvider: string;
}

export interface UserSlipLegDraft {
  id: string;
  teamName: string;
  match: string;
  kickoffEAT: string;
  competition: string;
  market: string;
  userNotes?: string;
  isFavorite?: boolean;
  isRedFlagWarning?: boolean;
}

export interface CritiquedLegFeedback {
  match: string;
  userMarket: string;
  verdict: 'RECOMMEND' | 'MODIFY' | 'REJECT';
  brutalCritique: string;
  polishedMarket: string;
  legOdds: number;
  trendSummary: string;
  saferAlternative: string;
}

export interface CustomAnalysisCritiqueResult {
  id: string;
  dateEAT: string;
  analyzedAtEAT: string;
  providerUsed: string;
  latencyMs: number;
  overallVerdict: 'STRONG SLIP' | 'NEEDS REWORK' | 'HIGH-RISK TRAP';
  overallCritique: string;
  stakeKES: number;
  polishedSlip: SharkSlip;
  legCritiques: CritiquedLegFeedback[];
  sources: GroundingSource[];
}

export interface TierBlueprint {
  slipNumber: SlipNumber;
  tierName: string;
  defaultStakeKES: number;
  targetOddsRange: string;
  tabLabel: string;
  isBonus?: boolean;
}

export const DAILY_DEPOSIT_BASELINE_KES = 10000;

export const TIER_BLUEPRINTS: TierBlueprint[] = [
  {
    slipNumber: 1,
    tierName: 'The Anchor',
    defaultStakeKES: 4500,
    targetOddsRange: '1.90–2.10',
    tabLabel: 'Slip 1: The Anchor (4,500 KES | ~1.90–2.10)',
  },
  {
    slipNumber: 2,
    tierName: 'Profit Trigger',
    defaultStakeKES: 2500,
    targetOddsRange: '2.20–2.50',
    tabLabel: 'Slip 2: Profit Trigger (2,500 KES | ~2.20–2.50)',
  },
  {
    slipNumber: 3,
    tierName: 'Margin Builder',
    defaultStakeKES: 1500,
    targetOddsRange: '~3.00',
    tabLabel: 'Slip 3: Margin Builder (1,500 KES | ~3.00)',
  },
  {
    slipNumber: 4,
    tierName: 'Prop Shield',
    defaultStakeKES: 1000,
    targetOddsRange: '3.00–3.50',
    tabLabel: 'Slip 4: Prop Shield (1,000 KES | ~3.00–3.50)',
  },
  {
    slipNumber: 5,
    tierName: 'Daily Kicker',
    defaultStakeKES: 500,
    targetOddsRange: '~5.00',
    tabLabel: 'Slip 5: Daily Kicker (500 KES | ~5.00)',
  },
  {
    slipNumber: 6,
    tierName: '7-Day Weekly Longshot',
    defaultStakeKES: 0,
    targetOddsRange: '7.00–15.00',
    tabLabel: 'Bonus Slip 6: 7-Day Weekly Longshot (~7.00–15.00)',
    isBonus: true,
  },
];

/**
 * Returns the current date string in EAT (UTC+3) formatted as YYYY-MM-DD.
 */
export function getTodayDateEAT(now: Date = new Date()): string {
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Africa/Nairobi',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
  return formatter.format(now);
}

/**
 * Formats a Date into HH:MM:SS EAT (UTC+3).
 */
export function formatTimeEAT(now: Date = new Date()): string {
  const formatter = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Africa/Nairobi',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  });
  return `${formatter.format(now)} EAT`;
}

export function parseScheduledTimeEAT(timeStr: string = '08:00'): {
  hour: number;
  minute: number;
  normalized: string;
} {
  const match = /^(\d{1,2}):(\d{2})$/.exec((timeStr || '').trim());
  if (!match) {
    return { hour: 8, minute: 0, normalized: '08:00' };
  }
  const hour = Math.min(23, Math.max(0, Number(match[1])));
  const minute = Math.min(59, Math.max(0, Number(match[2])));
  return {
    hour,
    minute,
    normalized: `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`,
  };
}

/**
 * Returns numeric EAT clock parts for configurable EAT scheduling & countdown math.
 */
export function getEatClockParts(
  now: Date = new Date(),
  scheduledTimeEAT: string = '08:00'
): {
  dateEAT: string;
  hours: number;
  minutes: number;
  seconds: number;
  secondsSinceMidnightEAT: number;
  scheduledTimeEAT: string;
  isAfterScheduledEAT: boolean;
  isAfter0800EAT: boolean;
  secondsUntilNextScheduledEAT: number;
  secondsUntilNext0800EAT: number;
  countdownFormatted: string;
} {
  const dateEAT = getTodayDateEAT(now);
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Africa/Nairobi',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).formatToParts(now);

  const getNum = (type: string) =>
    Number(parts.find((p) => p.type === type)?.value ?? 0);

  const hours = getNum('hour') % 24;
  const minutes = getNum('minute');
  const seconds = getNum('second');

  const secondsSinceMidnightEAT = hours * 3600 + minutes * 60 + seconds;
  const parsedSchedule = parseScheduledTimeEAT(scheduledTimeEAT);
  const targetSeconds = parsedSchedule.hour * 3600 + parsedSchedule.minute * 60;
  const isAfterScheduledEAT = secondsSinceMidnightEAT >= targetSeconds;

  const secondsUntilNextScheduledEAT = isAfterScheduledEAT
    ? 24 * 3600 - secondsSinceMidnightEAT + targetSeconds
    : targetSeconds - secondsSinceMidnightEAT;

  const h = Math.floor(secondsUntilNextScheduledEAT / 3600);
  const m = Math.floor((secondsUntilNextScheduledEAT % 3600) / 60);
  const s = secondsUntilNextScheduledEAT % 60;

  const countdownFormatted = `${String(h).padStart(2, '0')}h ${String(m).padStart(
    2,
    '0'
  )}m ${String(s).padStart(2, '0')}s`;

  return {
    dateEAT,
    hours,
    minutes,
    seconds,
    secondsSinceMidnightEAT,
    scheduledTimeEAT: parsedSchedule.normalized,
    isAfterScheduledEAT,
    isAfter0800EAT: isAfterScheduledEAT,
    secondsUntilNextScheduledEAT,
    secondsUntilNext0800EAT: secondsUntilNextScheduledEAT,
    countdownFormatted,
  };
}

/**
 * Formats a Date into human-readable EAT date, e.g. "Sun, 06 Dec 2026".
 */
export function formatDisplayDateEAT(now: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Africa/Nairobi',
    weekday: 'short',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(now);
}

export function formatKES(amount: number): string {
  const rounded = Math.round(amount);
  return `${rounded.toLocaleString('en-KE')} KES`;
}

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Checks whether a text string contains a blacklisted team name (whole-phrase case-insensitive).
 */
export function matchesBlacklistedTeam(text: string, teamName: string): boolean {
  const cleanTeam = teamName.trim();
  if (!cleanTeam) return false;
  const pattern = new RegExp(`(^|[^a-z0-9])${escapeRegExp(cleanTeam)}($|[^a-z0-9])`, 'i');
  return pattern.test(text);
}

/**
 * Strips any Red-Flag Blacklisted teams from a comma/newline-separated custom match input.
 * Returns the cleaned string plus the exact names of blocked teams removed.
 */
export function sanitizeCustomMatchesAgainstBlacklist(
  rawInput: string,
  blacklist: RedFlagEntry[]
): { cleanedInput: string; blockedTeams: string[] } {
  if (!rawInput.trim() || blacklist.length === 0) {
    return { cleanedInput: rawInput, blockedTeams: [] };
  }

  const tokens = rawInput
    .split(/[\n,;]+/)
    .map((t) => t.trim())
    .filter(Boolean);

  const kept: string[] = [];
  const blockedTeams: string[] = [];

  for (const token of tokens) {
    const matched = blacklist.find((entry) =>
      matchesBlacklistedTeam(token, entry.teamName)
    );
    if (matched) {
      if (!blockedTeams.includes(matched.teamName)) {
        blockedTeams.push(matched.teamName);
      }
    } else {
      kept.push(token);
    }
  }

  return {
    cleanedInput: kept.join(', '),
    blockedTeams,
  };
}

export function getCardRuns(card: DailySharkCard | undefined): SlipRunBatch[] {
  if (!card) return [];
  if (Array.isArray(card.runs) && card.runs.length > 0) {
    return [...card.runs].sort((a, b) => a.runNumber - b.runNumber);
  }
  const hasContent =
    Array.isArray(card.slips) &&
    card.slips.some((s) => s.legs.length > 0 || s.stakeKES > 0 || s.status !== 'PENDING');
  if (!hasContent) return [];
  return [
    {
      runNumber: 1,
      runLabel: 'Run 1 · Initial 5 Slips',
      generatedAtEAT: card.generatedAtEAT,
      lockedAtEAT: card.lockedFirstPredictionAtEAT || card.generatedAtEAT,
      isLocked: card.isFirstPredictionLocked ?? true,
      providerUsed: card.providerUsed,
      searchModeUsed: card.searchModeUsed,
      promptModeUsed: card.promptModeUsed,
      latencyMs: card.latencyMs,
      briefing: card.briefing,
      slips: card.slips,
      sources: card.sources,
    },
  ];
}

export interface DayBankrollSummary {
  dateEAT: string;
  dailyDepositKES: number;
  totalStakedKES: number;
  activeStakedKES: number;
  settledStakedKES: number;
  realizedPayoutKES: number;
  projectedReturnKES: number;
  netProfitLossKES: number;
  withdrawTonightKES: number;
  winCount: number;
  lossCount: number;
  pendingCount: number;
  runCount: number;
}

export function calculateDaySummary(card: DailySharkCard | undefined): DayBankrollSummary {
  if (!card) {
    return {
      dateEAT: getTodayDateEAT(),
      dailyDepositKES: DAILY_DEPOSIT_BASELINE_KES,
      totalStakedKES: 0,
      activeStakedKES: 0,
      settledStakedKES: 0,
      realizedPayoutKES: 0,
      projectedReturnKES: 0,
      netProfitLossKES: 0,
      withdrawTonightKES: 0,
      winCount: 0,
      lossCount: 0,
      pendingCount: 0,
      runCount: 0,
    };
  }

  const runs = getCardRuns(card);
  const allSlips =
    runs.length > 0 ? runs.flatMap((r) => r.slips) : card.slips;

  let totalStakedKES = 0;
  let activeStakedKES = 0;
  let settledStakedKES = 0;
  let realizedPayoutKES = 0;
  let projectedReturnKES = 0;
  let winCount = 0;
  let lossCount = 0;
  let pendingCount = 0;

  for (const slip of allSlips) {
    const stake = Number(slip.stakeKES) || 0;
    const odds = Number(slip.totalSlipOdds) || 0;
    const payout = stake * odds;
    totalStakedKES += stake;

    if (slip.status === 'WIN') {
      winCount += 1;
      settledStakedKES += stake;
      realizedPayoutKES += payout;
      projectedReturnKES += payout;
    } else if (slip.status === 'LOSS') {
      lossCount += 1;
      settledStakedKES += stake;
    } else {
      pendingCount += 1;
      activeStakedKES += stake;
      projectedReturnKES += payout;
    }
  }

  const netProfitLossKES = Math.round(realizedPayoutKES - settledStakedKES);
  const effectiveDepositBaseline = Math.max(
    card.dailyDepositKES,
    runs.length > 1 ? runs.length * DAILY_DEPOSIT_BASELINE_KES : card.dailyDepositKES
  );
  const withdrawTonightKES =
    netProfitLossKES > 0 && realizedPayoutKES > effectiveDepositBaseline
      ? Math.round(realizedPayoutKES - effectiveDepositBaseline)
      : netProfitLossKES > 0 && pendingCount === 0
        ? Math.round(Math.max(0, realizedPayoutKES - effectiveDepositBaseline))
        : 0;

  return {
    dateEAT: card.dateEAT,
    dailyDepositKES: card.dailyDepositKES,
    totalStakedKES: Math.round(totalStakedKES),
    activeStakedKES: Math.round(activeStakedKES),
    settledStakedKES: Math.round(settledStakedKES),
    realizedPayoutKES: Math.round(realizedPayoutKES),
    projectedReturnKES: Math.round(projectedReturnKES),
    netProfitLossKES,
    withdrawTonightKES,
    winCount,
    lossCount,
    pendingCount,
    runCount: runs.length,
  };
}
