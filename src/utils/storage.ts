import {
  AiConfigSettings,
  AiProvider,
  DAILY_DEPOSIT_BASELINE_KES,
  DailySharkCard,
  RedFlagEntry,
  SchedulerSettings,
  TIER_BLUEPRINTS,
} from '../types/shark';

const LEDGER_STORAGE_KEY = 'shark_syndicator_ledger_v1';
const FAVORITES_STORAGE_KEY = 'shark_syndicator_favorites_v1';
const FAVORITE_MARKETS_STORAGE_KEY = 'shark_syndicator_favorite_markets_v1';
const BLACKLIST_STORAGE_KEY = 'shark_syndicator_redflag_blacklist_v1';
const CUSTOM_MATCHES_STORAGE_KEY = 'shark_syndicator_custom_matches_v1';
const SCHEDULER_STORAGE_KEY = 'shark_syndicator_scheduler_v1';
const PROVIDER_STORAGE_KEY = 'shark_syndicator_ai_provider_v1';
const AI_CONFIG_STORAGE_KEY = 'shark_syndicator_ai_config_v1';

export function loadSelectedProvider(): AiProvider {
  try {
    const raw = localStorage.getItem(PROVIDER_STORAGE_KEY);
    if (
      raw === 'auto' ||
      raw === 'gemini' ||
      raw === 'claude' ||
      raw === 'perplexity'
    ) {
      return raw;
    }
    return 'auto';
  } catch {
    return 'auto';
  }
}

export function saveSelectedProvider(provider: AiProvider): void {
  try {
    localStorage.setItem(PROVIDER_STORAGE_KEY, provider);
  } catch {
    // Ignore storage errors
  }
}

export function loadAiConfig(): AiConfigSettings {
  try {
    const raw = localStorage.getItem(AI_CONFIG_STORAGE_KEY);
    if (!raw) {
      return {
        searchMode: 'deep',
        geminiModel: 'gemini-3.1-flash-lite',
        customPrompt: '',
        useExclusiveCustomPrompt: true,
      };
    }
    const parsed = JSON.parse(raw) as Partial<AiConfigSettings>;
    return {
      searchMode: parsed.searchMode === 'fast' ? 'fast' : 'deep',
      geminiModel:
        parsed.geminiModel === 'gemini-4-hydrogen'
          ? 'gemini-4-hydrogen'
          : 'gemini-3.1-flash-lite',
      customPrompt: typeof parsed.customPrompt === 'string' ? parsed.customPrompt : '',
      useExclusiveCustomPrompt:
        typeof parsed.useExclusiveCustomPrompt === 'boolean'
          ? parsed.useExclusiveCustomPrompt
          : true,
    };
  } catch {
    return {
      searchMode: 'deep',
      geminiModel: 'gemini-3.1-flash-lite',
      customPrompt: '',
      useExclusiveCustomPrompt: true,
    };
  }
}

export function saveAiConfig(config: AiConfigSettings): void {
  try {
    localStorage.setItem(AI_CONFIG_STORAGE_KEY, JSON.stringify(config));
  } catch {
    // Ignore storage errors
  }
}

export type LedgerMap = Record<string, DailySharkCard>;

export function loadLedger(): LedgerMap {
  try {
    const raw = localStorage.getItem(LEDGER_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object') {
      return parsed as LedgerMap;
    }
    return {};
  } catch {
    return {};
  }
}

export function saveLedger(ledger: LedgerMap): void {
  try {
    localStorage.setItem(LEDGER_STORAGE_KEY, JSON.stringify(ledger));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadFavoriteTeams(): string[] {
  try {
    const raw = localStorage.getItem(FAVORITES_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter((item): item is string => typeof item === 'string')
      : [];
  } catch {
    return [];
  }
}

export function saveFavoriteTeams(teams: string[]): void {
  try {
    localStorage.setItem(FAVORITES_STORAGE_KEY, JSON.stringify(teams));
  } catch {
    // Ignore storage quota errors
  }
}

export type FavoriteMarketsMap = Record<string, string>;

export function loadFavoriteMarkets(): FavoriteMarketsMap {
  try {
    const raw = localStorage.getItem(FAVORITE_MARKETS_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return {};
    }
    const clean: FavoriteMarketsMap = {};
    for (const [key, val] of Object.entries(parsed)) {
      if (typeof key === 'string' && typeof val === 'string' && val.trim()) {
        clean[key.trim().toLowerCase()] = val.trim();
      }
    }
    return clean;
  } catch {
    return {};
  }
}

export function saveFavoriteMarkets(markets: FavoriteMarketsMap): void {
  try {
    localStorage.setItem(FAVORITE_MARKETS_STORAGE_KEY, JSON.stringify(markets));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadRedFlagBlacklist(): RedFlagEntry[] {
  try {
    const raw = localStorage.getItem(BLACKLIST_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as RedFlagEntry[]) : [];
  } catch {
    return [];
  }
}

export function saveRedFlagBlacklist(entries: RedFlagEntry[]): void {
  try {
    localStorage.setItem(BLACKLIST_STORAGE_KEY, JSON.stringify(entries));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadCustomMatchesToday(): string {
  try {
    return localStorage.getItem(CUSTOM_MATCHES_STORAGE_KEY) ?? '';
  } catch {
    return '';
  }
}

export function saveCustomMatchesToday(value: string): void {
  try {
    localStorage.setItem(CUSTOM_MATCHES_STORAGE_KEY, value);
  } catch {
    // Ignore storage quota errors
  }
}

export function loadSchedulerSettings(): SchedulerSettings {
  try {
    const raw = localStorage.getItem(SCHEDULER_STORAGE_KEY);
    if (!raw) {
      return {
        autoRunEnabled: true,
        autoDeepSearch: true,
        autoStartOnLaunch: true,
        lastAutoRunDateEAT: null,
        lastAutoAttemptDateEAT: null,
      };
    }
    const parsed = JSON.parse(raw) as Partial<SchedulerSettings>;
    return {
      autoRunEnabled: parsed.autoRunEnabled ?? true,
      autoDeepSearch: parsed.autoDeepSearch ?? true,
      autoStartOnLaunch: parsed.autoStartOnLaunch ?? true,
      lastAutoRunDateEAT: parsed.lastAutoRunDateEAT ?? null,
      lastAutoAttemptDateEAT: parsed.lastAutoAttemptDateEAT ?? null,
    };
  } catch {
    return {
      autoRunEnabled: true,
      autoDeepSearch: true,
      autoStartOnLaunch: true,
      lastAutoRunDateEAT: null,
      lastAutoAttemptDateEAT: null,
    };
  }
}

export function saveSchedulerSettings(settings: SchedulerSettings): void {
  try {
    localStorage.setItem(SCHEDULER_STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage quota errors
  }
}

export function createBlankCard(dateEAT: string): DailySharkCard {
  return {
    dateEAT,
    generatedAtEAT: `${dateEAT} Manual`,
    dailyDepositKES: DAILY_DEPOSIT_BASELINE_KES,
    customTeamsInput: '',
    briefing: {
      slipOfTheDay: '',
      earlyKickoffSequencing: '',
      blacklistedTraps: [],
    },
    slips: TIER_BLUEPRINTS.map((tier) => ({
      id: `${dateEAT}-slip-${tier.slipNumber}`,
      slipNumber: tier.slipNumber,
      tierName: tier.tierName,
      targetOddsRange: tier.targetOddsRange,
      stakeKES: tier.defaultStakeKES,
      totalSlipOdds: Number(
        tier.slipNumber === 1
          ? 2.0
          : tier.slipNumber === 2
            ? 2.35
            : tier.slipNumber === 3
              ? 3.0
              : tier.slipNumber === 4
                ? 3.25
                : tier.slipNumber === 5
                  ? 5.0
                  : 10.0
      ),
      confidenceRating: 'Pending Scan',
      status: 'PENDING',
      isBonus: Boolean(tier.isBonus),
      legs: [],
    })),
    sources: [],
  };
}
