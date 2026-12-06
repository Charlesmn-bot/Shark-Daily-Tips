export type SlipStatus = 'PENDING' | 'WIN' | 'LOSS';

export type SlipNumber = 1 | 2 | 3 | 4 | 5 | 6;

export interface SlipLeg {
  id: string;
  date: string; // YYYY-MM-DD (EAT)
  kickoffEAT: string; // e.g. "17:00 EAT"
  match: string; // Team A vs Team B (no league names)
  primarySelection: string; // Market selection only (no individual leg odds)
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
  sources: GroundingSource[];
}

export interface RedFlagEntry {
  id: string;
  teamName: string;
  note: string;
  addedAtEAT: string;
}

export interface SchedulerSettings {
  autoRunEnabled: boolean;
  autoDeepSearch?: boolean;
  autoStartOnLaunch?: boolean;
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

/**
 * Returns numeric EAT clock parts for exact 08:00 AM EAT scheduling & countdown math.
 */
export function getEatClockParts(now: Date = new Date()): {
  dateEAT: string;
  hours: number;
  minutes: number;
  seconds: number;
  secondsSinceMidnightEAT: number;
  isAfter0800EAT: boolean;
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
  const eightAmSeconds = 8 * 3600;
  const isAfter0800EAT = secondsSinceMidnightEAT >= eightAmSeconds;

  const secondsUntilNext0800EAT = isAfter0800EAT
    ? 24 * 3600 - secondsSinceMidnightEAT + eightAmSeconds
    : eightAmSeconds - secondsSinceMidnightEAT;

  const h = Math.floor(secondsUntilNext0800EAT / 3600);
  const m = Math.floor((secondsUntilNext0800EAT % 3600) / 60);
  const s = secondsUntilNext0800EAT % 60;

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
    isAfter0800EAT,
    secondsUntilNext0800EAT,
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
    };
  }

  let totalStakedKES = 0;
  let activeStakedKES = 0;
  let settledStakedKES = 0;
  let realizedPayoutKES = 0;
  let projectedReturnKES = 0;
  let winCount = 0;
  let lossCount = 0;
  let pendingCount = 0;

  for (const slip of card.slips) {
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
  const withdrawTonightKES =
    netProfitLossKES > 0 && realizedPayoutKES > card.dailyDepositKES
      ? Math.round(realizedPayoutKES - card.dailyDepositKES)
      : netProfitLossKES > 0 && pendingCount === 0
        ? Math.round(Math.max(0, realizedPayoutKES - card.dailyDepositKES))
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
  };
}
