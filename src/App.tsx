import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BellRing, X } from 'lucide-react';
import { AutoRunTimePanel } from './components/AutoRunTimePanel';
import { AutoSchedulerPanel } from './components/AutoSchedulerPanel';
import { BankrollCalendarLedger } from './components/BankrollCalendarLedger';
import { BriefingBanner } from './components/BriefingBanner';
import { ActivePanel, HeaderBar } from './components/HeaderBar';
import { ITIntegrationPanel } from './components/ITIntegrationPanel';
import { KpiBar } from './components/KpiBar';
import { MyAnalysisPanel } from './components/MyAnalysisPanel';
import { PortfolioSection } from './components/PortfolioSection';
import { SlipsDashboard } from './components/SlipsDashboard';
import { TeamsAndBlacklistPanel } from './components/TeamsAndBlacklistPanel';
import { useOnlineStatus } from './hooks/useOnlineStatus';
import {
  AiConfigSettings,
  AiConnectionTestResult,
  AiProvider,
  AiProviderAvailability,
  DailySharkCard,
  RedFlagEntry,
  RedFlagFixtureAlert,
  ReferenceWebsite,
  SchedulerSettings,
  SlipNumber,
  SlipRunBatch,
  SlipStatus,
  TeamCatalogPayload,
  calculateDaySummary,
  formatTimeEAT,
  getCardRuns,
  getEatClockParts,
  getTodayDateEAT,
  matchesBlacklistedTeam,
  parseScheduledTimeEAT,
  sanitizeCustomMatchesAgainstBlacklist,
} from './types/shark';
import { exportCardToCsv } from './utils/csvExport';
import {
  LocalBackupBundle,
  downloadLocalBackupJson,
  isValidBackupBundle,
  loadPendingScanQueue,
  mergeLedgerMaps,
  persistBundleToIndexedDB,
  persistTeamCatalogToIndexedDB,
  readBundleFromIndexedDB,
  readTeamCatalogFromIndexedDB,
  savePendingScanQueue,
} from './utils/localDb';
import { STARTER_TEAMS_FALLBACK } from './utils/teamCatalogFallback';
import {
  BrowserNotificationPermission,
  getNotificationPermission,
  playAlertChime,
  requestNotificationPermission,
  triggerSlipsReadyNotification,
} from './utils/notifications';
import {
  DEFAULT_REFERENCE_WEBSITES,
  FavoriteMarketsMap,
  LedgerMap,
  createBlankCard,
  loadAiConfig,
  loadCustomMatchesToday,
  loadFavoriteMarkets,
  loadFavoriteTeams,
  loadLedger,
  loadRedFlagBlacklist,
  loadReferenceWebsites,
  loadSchedulerSettings,
  loadSelectedProvider,
  saveAiConfig,
  saveCustomMatchesToday,
  saveFavoriteMarkets,
  saveFavoriteTeams,
  saveLedger,
  saveRedFlagBlacklist,
  saveReferenceWebsites,
  saveSchedulerSettings,
  saveSelectedProvider,
} from './utils/storage';

async function safeParseJsonResponse(
  response: Response
): Promise<{ json: Record<string, unknown> | null; rawText: string }> {
  const rawText = await response.text();
  if (!rawText) {
    return { json: null, rawText: '' };
  }
  try {
    const parsed = JSON.parse(rawText);
    if (parsed && typeof parsed === 'object') {
      return { json: parsed as Record<string, unknown>, rawText };
    }
    return { json: null, rawText };
  } catch {
    return { json: null, rawText };
  }
}

export default function App() {
  const isOnline = useOnlineStatus();

  const [activePanel, setActivePanel] = useState<ActivePanel>('slips');
  const [selectedDate, setSelectedDate] = useState<string>(() => getTodayDateEAT());
  const [selectedProvider, setSelectedProvider] = useState<AiProvider>(() =>
    loadSelectedProvider()
  );
  const [aiConfig, setAiConfig] = useState<AiConfigSettings>(() => loadAiConfig());
  const [providerAvailability, setProviderAvailability] =
    useState<AiProviderAvailability>({
      gemini: true,
      claude: false,
      perplexity: false,
      googleSearchEnabled: true,
    });
  const [isRefreshingProviders, setIsRefreshingProviders] = useState(false);
  const [isTestingConnection, setIsTestingConnection] = useState(false);
  const [connectionTestResult, setConnectionTestResult] =
    useState<AiConnectionTestResult | null>(null);

  const [ledger, setLedger] = useState<LedgerMap>(() => loadLedger());
  const [favoriteTeams, setFavoriteTeams] = useState<string[]>(() =>
    loadFavoriteTeams()
  );
  const [favoriteMarkets, setFavoriteMarkets] = useState<FavoriteMarketsMap>(() =>
    loadFavoriteMarkets()
  );
  const [redFlagBlacklist, setRedFlagBlacklist] = useState<RedFlagEntry[]>(() =>
    loadRedFlagBlacklist()
  );
  const [referenceWebsites, setReferenceWebsites] = useState<ReferenceWebsite[]>(
    () => loadReferenceWebsites()
  );
  const [customMatchesToday, setCustomMatchesToday] = useState<string>(() =>
    loadCustomMatchesToday()
  );
  const [schedulerSettings, setSchedulerSettings] = useState<SchedulerSettings>(() =>
    loadSchedulerSettings()
  );
  const [notificationPermission, setNotificationPermission] =
    useState<BrowserNotificationPermission>(() => getNotificationPermission());

  const [queuedOfflineDate, setQueuedOfflineDate] = useState<string | null>(
    () => loadPendingScanQueue()?.targetDate ?? null
  );
  const [isGenerating, setIsGenerating] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [dailyLockNotice, setDailyLockNotice] = useState<string | null>(null);
  const [blockedAlerts, setBlockedAlerts] = useState<string[]>([]);
  const [autoReadyBanner, setAutoReadyBanner] = useState<string | null>(null);
  const [backupMessage, setBackupMessage] = useState<string | null>(null);

  const [redFlagFixtures, setRedFlagFixtures] = useState<RedFlagFixtureAlert[]>([]);
  const [isCheckingRedFlagFixtures, setIsCheckingRedFlagFixtures] =
    useState<boolean>(false);

  const autoAttemptedKeyRef = useRef<string | null>(null);
  const isGeneratingRef = useRef<boolean>(false);
  const idbHydratedRef = useRef<boolean>(false);
  const [isIdbHydrated, setIsIdbHydrated] = useState<boolean>(false);

  const [teamCatalog, setTeamCatalog] = useState<TeamCatalogPayload>(() => ({
    teams: STARTER_TEAMS_FALLBACK,
    totalCount: STARTER_TEAMS_FALLBACK.length,
    syncedAt: '',
    source: 'Offline Starter Catalog',
    cached: true,
  }));
  const [isCatalogHydrated, setIsCatalogHydrated] = useState<boolean>(false);
  const [isSyncingCatalog, setIsSyncingCatalog] = useState<boolean>(false);
  const isSyncingCatalogRef = useRef<boolean>(false);

  const refreshProviders = useCallback(async () => {
    if (typeof navigator !== 'undefined' && !navigator.onLine) return;
    setIsRefreshingProviders(true);
    try {
      const res = await fetch('/api/providers', { cache: 'no-store' });
      const { json } = await safeParseJsonResponse(res);
      if (res.ok && json && typeof json.gemini === 'boolean') {
        setProviderAvailability(json as unknown as AiProviderAvailability);
      }
    } catch {
      // Ignore transient network errors on refresh
    } finally {
      setIsRefreshingProviders(false);
    }
  }, []);

  const syncTeamCatalog = useCallback(async (forceRefresh = false) => {
    if (typeof navigator !== 'undefined' && !navigator.onLine) return;
    if (isSyncingCatalogRef.current) return;
    isSyncingCatalogRef.current = true;
    setIsSyncingCatalog(true);
    try {
      const endpoint = forceRefresh
        ? '/api/teams/catalog?refresh=1'
        : '/api/teams/catalog';
      const res = await fetch(endpoint, { cache: 'no-store' });
      const { json } = await safeParseJsonResponse(res);
      if (res.ok && json && Array.isArray(json.teams) && json.teams.length > 0) {
        const nextPayload = json as unknown as TeamCatalogPayload;
        setTeamCatalog(nextPayload);
        await persistTeamCatalogToIndexedDB(nextPayload);
      }
    } catch {
      // Keep existing cached catalog when offline or transient failure occurs
    } finally {
      isSyncingCatalogRef.current = false;
      setIsSyncingCatalog(false);
    }
  }, []);

  const refreshRedFlagFixtures = useCallback(async () => {
    if (redFlagBlacklist.length === 0) {
      setRedFlagFixtures([]);
      return;
    }
    if (typeof navigator !== 'undefined' && !navigator.onLine) return;
    setIsCheckingRedFlagFixtures(true);
    try {
      const res = await fetch('/api/teams/red-flag-fixtures', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          teams: redFlagBlacklist.map((b) => ({
            teamName: b.teamName,
            note: b.note,
          })),
          targetDate: selectedDate,
        }),
      });
      const { json } = await safeParseJsonResponse(res);
      if (res.ok && json && Array.isArray(json.fixtures)) {
        setRedFlagFixtures(json.fixtures as RedFlagFixtureAlert[]);
      }
    } catch {
      // Non-blocking scoreboard check
    } finally {
      setIsCheckingRedFlagFixtures(false);
    }
  }, [redFlagBlacklist, selectedDate]);

  // Query configured AI providers when online
  useEffect(() => {
    if (!isOnline) return;
    void refreshProviders();
  }, [isOnline, refreshProviders]);

  // Auto-check live fixtures for any Red-Flagged teams today
  useEffect(() => {
    if (!isOnline) return;
    void refreshRedFlagFixtures();
  }, [isOnline, refreshRedFlagFixtures]);

  // Hydrate global team catalog from IndexedDB on startup
  useEffect(() => {
    let active = true;
    readTeamCatalogFromIndexedDB()
      .then((cached) => {
        if (!active) return;
        if (cached && cached.teams.length > 0) {
          setTeamCatalog(cached);
        }
        setIsCatalogHydrated(true);
      })
      .catch(() => {
        if (!active) return;
        setIsCatalogHydrated(true);
      });
    return () => {
      active = false;
    };
  }, []);

  // Auto-populate & periodically refresh (every 24h) global teams catalog when online
  useEffect(() => {
    if (!isOnline || !isCatalogHydrated) return;
    const syncedMs = teamCatalog.syncedAt ? Date.parse(teamCatalog.syncedAt) : 0;
    const isStale =
      !syncedMs ||
      Number.isNaN(syncedMs) ||
      Date.now() - syncedMs > 24 * 60 * 60 * 1000 ||
      teamCatalog.teams.length < 1500;

    if (isStale) {
      void syncTeamCatalog(false);
    }
  }, [
    isCatalogHydrated,
    isOnline,
    syncTeamCatalog,
    teamCatalog.syncedAt,
    teamCatalog.teams.length,
  ]);

  // Hydrate from IndexedDB on local machine startup if localStorage was cleared
  useEffect(() => {
    let active = true;
    readBundleFromIndexedDB()
      .then((bundle) => {
        if (!active) return;
        idbHydratedRef.current = true;
        if (!bundle) {
          setIsIdbHydrated(true);
          return;
        }

        setLedger((prev) => mergeLedgerMaps(prev, bundle.ledger ?? {}));
        setFavoriteTeams((prev) =>
          prev.length > 0 ? prev : bundle.favoriteTeams ?? []
        );
        if (bundle.favoriteMarkets) {
          setFavoriteMarkets((prev) =>
            Object.keys(prev).length > 0 ? prev : bundle.favoriteMarkets ?? {}
          );
        }
        setRedFlagBlacklist((prev) =>
          prev.length > 0 ? prev : bundle.redFlagBlacklist ?? []
        );
        if (bundle.referenceWebsites && bundle.referenceWebsites.length > 0) {
          setReferenceWebsites((prev) =>
            prev.length > 0 ? prev : bundle.referenceWebsites!
          );
        }
        setCustomMatchesToday((prev) =>
          prev.trim().length > 0 ? prev : bundle.customMatchesToday ?? ''
        );
        if (bundle.schedulerSettings) {
          setSchedulerSettings((prev) => ({
            ...bundle.schedulerSettings!,
            ...prev,
            autoRunEnabled:
              prev.autoRunEnabled ?? bundle.schedulerSettings!.autoRunEnabled ?? true,
            autoRunTimeEAT: parseScheduledTimeEAT(
              prev.autoRunTimeEAT || bundle.schedulerSettings!.autoRunTimeEAT
            ).normalized,
            autoDeepSearch:
              prev.autoDeepSearch ?? bundle.schedulerSettings!.autoDeepSearch ?? true,
            autoStartOnLaunch:
              prev.autoStartOnLaunch ??
              bundle.schedulerSettings!.autoStartOnLaunch ??
              true,
            lockFirstPredictionOfDay:
              prev.lockFirstPredictionOfDay ??
              bundle.schedulerSettings!.lockFirstPredictionOfDay ??
              true,
          }));
        }
        if (bundle.aiConfig) {
          setAiConfig((prev) => ({
            ...prev,
            searchMode: prev.searchMode || bundle.aiConfig!.searchMode || 'deep',
            geminiModel:
              prev.geminiModel || bundle.aiConfig!.geminiModel || 'gemini-3.1-flash-lite',
            customPrompt:
              prev.customPrompt.trim().length > 0
                ? prev.customPrompt
                : bundle.aiConfig!.customPrompt ?? '',
            useExclusiveCustomPrompt:
              prev.customPrompt.trim().length > 0
                ? prev.useExclusiveCustomPrompt
                : bundle.aiConfig!.useExclusiveCustomPrompt ?? true,
          }));
        }
        setIsIdbHydrated(true);
      })
      .catch(() => {
        if (!active) return;
        idbHydratedRef.current = true;
        setIsIdbHydrated(true);
      });
    return () => {
      active = false;
    };
  }, []);

  // Sync every local mutation to localStorage + IndexedDB
  useEffect(() => {
    saveLedger(ledger);
    saveFavoriteTeams(favoriteTeams);
    saveFavoriteMarkets(favoriteMarkets);
    saveRedFlagBlacklist(redFlagBlacklist);
    saveReferenceWebsites(referenceWebsites);
    saveCustomMatchesToday(customMatchesToday);
    saveSchedulerSettings(schedulerSettings);
    saveSelectedProvider(selectedProvider);
    saveAiConfig(aiConfig);

    if (
      idbHydratedRef.current ||
      Object.keys(ledger).length > 0 ||
      aiConfig.customPrompt.trim().length > 0 ||
      Object.keys(favoriteMarkets).length > 0 ||
      referenceWebsites.length > 0
    ) {
      void persistBundleToIndexedDB({
        version: 1,
        exportedAt: new Date().toISOString(),
        ledger,
        favoriteTeams,
        favoriteMarkets,
        redFlagBlacklist,
        referenceWebsites,
        customMatchesToday,
        schedulerSettings,
        aiConfig,
      });
    }
  }, [
    ledger,
    favoriteTeams,
    favoriteMarkets,
    redFlagBlacklist,
    referenceWebsites,
    customMatchesToday,
    schedulerSettings,
    selectedProvider,
    aiConfig,
  ]);

  const activeCard = ledger[selectedDate];
  const todayEAT = getTodayDateEAT();
  const todayCard = ledger[todayEAT];
  const hasTodaySlips = Boolean(
    todayCard &&
      getCardRuns(todayCard).some((run) =>
        run.slips.some((s) => s.legs.length > 0)
      )
  );

  const daySummary = useMemo(() => {
    const summary = calculateDaySummary(activeCard);
    return {
      ...summary,
      dateEAT: selectedDate,
    };
  }, [activeCard, selectedDate]);

  const handleRunConnectionTest = useCallback(async () => {
    if (isTestingConnection) return;
    setIsTestingConnection(true);
    try {
      const response = await fetch('/api/ai/test', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          provider: selectedProvider,
          searchMode: aiConfig.searchMode,
          geminiModel: aiConfig.geminiModel,
        }),
      });
      const { json, rawText } = await safeParseJsonResponse(response);
      if (json && typeof json.ok === 'boolean') {
        setConnectionTestResult(json as unknown as AiConnectionTestResult);
      } else {
        setConnectionTestResult({
          ok: false,
          provider: selectedProvider,
          searchMode: aiConfig.searchMode,
          googleSearchActive: false,
          latencyMs: 0,
          groundedSourcesCount: 0,
          sampleSources: [],
          detail: 'Unexpected server response.',
          error: `HTTP ${response.status}: ${rawText.slice(0, 180) || response.statusText}`,
        });
      }
      void refreshProviders();
    } catch (err: unknown) {
      setConnectionTestResult({
        ok: false,
        provider: selectedProvider,
        searchMode: aiConfig.searchMode,
        googleSearchActive: false,
        latencyMs: 0,
        groundedSourcesCount: 0,
        sampleSources: [],
        detail: 'Network error testing AI connection.',
        error: err instanceof Error ? err.message : 'Unable to reach /api/ai/test',
      });
    } finally {
      setIsTestingConnection(false);
    }
  }, [aiConfig, isTestingConnection, refreshProviders, selectedProvider]);

  const runSharkCardScan = useCallback(
    async (options?: {
      targetDate?: string;
      runNumber?: 1 | 2;
      isAutoRun?: boolean;
      forceRegenerate?: boolean;
      overrideConfig?: Partial<
        Pick<
          AiConfigSettings,
          'searchMode' | 'customPrompt' | 'useExclusiveCustomPrompt'
        >
      >;
    }) => {
      if (isGeneratingRef.current) return;

      const scanDate = options?.targetDate ?? selectedDate;
      const targetRunNumber: 1 | 2 = options?.runNumber ?? 1;
      const isAutoRun = Boolean(options?.isAutoRun);
      const forceRegenerate = Boolean(options?.forceRegenerate);
      const lockEnabled = schedulerSettings.lockFirstPredictionOfDay !== false;

      // Daily Lock: keep locked predictions rock-solid per runNumber (Run 1 never blocks Run 2)
      const existingCard = ledger[scanDate];
      const existingRuns = existingCard ? getCardRuns(existingCard) : [];
      const existingTargetRun = existingRuns.find(
        (r) => r.runNumber === targetRunNumber
      );
      const targetRunHasSlips = Boolean(
        existingTargetRun &&
          existingTargetRun.slips.some((s) => s.legs.length > 0)
      );

      if (lockEnabled && !forceRegenerate && targetRunHasSlips) {
        setSelectedDate(scanDate);
        setDailyLockNotice(
          `Kept locked Run ${targetRunNumber} slips (${
            existingTargetRun?.lockedAtEAT ||
            existingCard?.lockedFirstPredictionAtEAT ||
            existingCard?.generatedAtEAT
          }). You can run & lock a 2nd set of 5 slips or click Regen Run ${targetRunNumber}.`
        );
        if (isAutoRun) {
          setAutoReadyBanner(
            `Run ${targetRunNumber} predictions for ${scanDate} are locked and ready.`
          );
        }
        return;
      }

      const excludeMatches =
        targetRunNumber === 2
          ? existingRuns
              .filter((r) => r.runNumber !== 2)
              .flatMap((r) =>
                r.slips.flatMap((s) => s.legs.map((l) => l.match.trim()))
              )
              .filter(Boolean)
          : [];

      setDailyLockNotice(null);

      const effectiveSearchMode =
        options?.overrideConfig?.searchMode ??
        (isAutoRun && schedulerSettings.autoDeepSearch !== false
          ? 'deep'
          : aiConfig.searchMode);
      const effectiveCustomPrompt =
        options?.overrideConfig?.customPrompt ?? aiConfig.customPrompt;
      const effectiveExclusive =
        options?.overrideConfig?.useExclusiveCustomPrompt ??
        aiConfig.useExclusiveCustomPrompt;

      // Hybrid Offline-First Handling: queue scan locally when offline
      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        const queued = {
          targetDate: scanDate,
          isAutoRun,
          queuedAt: new Date().toISOString(),
        };
        savePendingScanQueue(queued);
        setQueuedOfflineDate(scanDate);
        setErrorMessage(null);
        return;
      }

      // Enforce Hard-Block sanitization before calling API
      const { cleanedInput, blockedTeams } = sanitizeCustomMatchesAgainstBlacklist(
        customMatchesToday,
        redFlagBlacklist
      );

      if (blockedTeams.length > 0) {
        setCustomMatchesToday(cleanedInput);
        setBlockedAlerts((prev) => Array.from(new Set([...prev, ...blockedTeams])));
      }

      const safeFavorites = favoriteTeams.filter(
        (fav) => !redFlagBlacklist.some((b) => matchesBlacklistedTeam(fav, b.teamName))
      );

      const safeFavoriteMarkets: Record<string, string> = {};
      for (const fav of safeFavorites) {
        const market = favoriteMarkets[fav.toLowerCase()];
        if (market && market.trim()) {
          safeFavoriteMarkets[fav.toLowerCase()] = market.trim();
        }
      }

      const enabledWebsites = referenceWebsites.filter((w) => w.enabled);

      isGeneratingRef.current = true;
      setIsGenerating(true);
      setErrorMessage(null);

      try {
        const postGenerateRequest = async (modeToUse: 'fast' | 'deep') => {
          const res = await fetch('/api/shark-card/generate', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              provider: selectedProvider,
              searchMode: modeToUse,
              geminiModel: aiConfig.geminiModel,
              customPrompt: effectiveCustomPrompt,
              useExclusiveCustomPrompt: effectiveExclusive,
              customMatches: cleanedInput,
              favoriteTeams: safeFavorites,
              favoriteTeamMarkets: safeFavoriteMarkets,
              blacklistedTeams: redFlagBlacklist.map((b) => ({
                teamName: b.teamName,
                note: b.note,
              })),
              referenceWebsites: enabledWebsites.map((w) => ({
                label: w.label,
                url: w.url,
                enabled: w.enabled,
                note: w.note,
              })),
              forceRegenerate: forceRegenerate || targetRunNumber === 2,
              runNumber: targetRunNumber,
              excludeMatches,
              targetDate: scanDate,
            }),
          });
          const parsed = await safeParseJsonResponse(res);
          return { res, ...parsed };
        };

        let result = await postGenerateRequest(effectiveSearchMode);
        if (
          (result.res.status === 502 || result.res.status === 504) &&
          effectiveSearchMode === 'deep'
        ) {
          result = await postGenerateRequest('fast');
        }

        const { res: response, json, rawText } = result;
        if (!response.ok || !json) {
          const jsonErrorMsg =
            json && typeof json.errorMessage === 'string' ? json.errorMessage : null;
          const isGatewayTimeout =
            response.status === 502 ||
            response.status === 504 ||
            jsonErrorMsg === 'An unknown error has occurred';
          const serverError =
            json && typeof json.error === 'string'
              ? json.error
              : json && typeof json.message === 'string'
                ? json.message
                : isGatewayTimeout
                  ? `Search timed out on the server (HTTP ${response.status}). Switch to Fast Search mode or retry now.`
                  : jsonErrorMsg
                    ? jsonErrorMsg
                    : rawText && !rawText.trim().startsWith('<')
                      ? `Server error (${response.status}): ${rawText.slice(0, 180)}`
                      : `Backend endpoint unavailable (HTTP ${response.status}). Check your AI connection and API keys in the IT & AI Panel.`;
          throw new Error(serverError);
        }

        const generatedCard = json as unknown as DailySharkCard & {
          blockedTeamsNotice?: string[];
        };

        if (
          Array.isArray(generatedCard.blockedTeamsNotice) &&
          generatedCard.blockedTeamsNotice.length > 0
        ) {
          setBlockedAlerts((prev) =>
            Array.from(new Set([...prev, ...generatedCard.blockedTeamsNotice!]))
          );
        }

        if (
          Array.isArray(generatedCard.redFlagFixtures) &&
          generatedCard.redFlagFixtures.length > 0
        ) {
          setRedFlagFixtures(generatedCard.redFlagFixtures);
        }

        setLedger((prev) => {
          const prevCard = prev[generatedCard.dateEAT];
          const prevRuns = prevCard ? getCardRuns(prevCard) : [];
          const lockedAtEAT =
            generatedCard.lockedFirstPredictionAtEAT ||
            generatedCard.generatedAtEAT;
          const newBatch: SlipRunBatch = {
            runNumber: targetRunNumber,
            runLabel:
              targetRunNumber === 1
                ? 'Run 1 · Initial 5 Slips'
                : 'Run 2 · Second 5 Slips',
            generatedAtEAT: generatedCard.generatedAtEAT,
            lockedAtEAT,
            isLocked: true,
            providerUsed: generatedCard.providerUsed,
            searchModeUsed: generatedCard.searchModeUsed,
            promptModeUsed: generatedCard.promptModeUsed,
            latencyMs: generatedCard.latencyMs,
            briefing: generatedCard.briefing,
            slips: generatedCard.slips,
            sources: generatedCard.sources,
          };

          const mergedRuns = [
            ...prevRuns.filter((r) => r.runNumber !== targetRunNumber),
            newBatch,
          ].sort((a, b) => a.runNumber - b.runNumber);

          const primaryRun =
            mergedRuns.find((r) => r.runNumber === 1) ?? mergedRuns[0];

          const mergedRedFlagFixtures = [
            ...(prevCard?.redFlagFixtures ?? []),
            ...(generatedCard.redFlagFixtures ?? []),
          ].filter(
            (item, index, arr) =>
              arr.findIndex(
                (x) =>
                  x.teamName.toLowerCase() === item.teamName.toLowerCase() &&
                  x.match.toLowerCase() === item.match.toLowerCase()
              ) === index
          );

          const updatedCard: DailySharkCard = {
            ...(prevCard ?? generatedCard),
            ...generatedCard,
            slips: primaryRun ? primaryRun.slips : generatedCard.slips,
            runs: mergedRuns,
            isFirstPredictionLocked: true,
            lockedFirstPredictionAtEAT:
              prevCard?.lockedFirstPredictionAtEAT || lockedAtEAT,
            redFlagFixtures: mergedRedFlagFixtures,
          };

          return {
            ...prev,
            [generatedCard.dateEAT]: updatedCard,
          };
        });
        setSelectedDate(generatedCard.dateEAT);
        savePendingScanQueue(null);
        setQueuedOfflineDate(null);

        if (targetRunNumber === 2) {
          const run2Text = `Run 2 (5 fresh slips) is now locked & saved alongside Run 1 for ${generatedCard.dateEAT}.`;
          setDailyLockNotice(run2Text);
          setAutoReadyBanner(run2Text);
        } else if (isAutoRun) {
          setSchedulerSettings((prev) => ({
            ...prev,
            lastAutoRunDateEAT: generatedCard.dateEAT,
          }));
          const promptDesc =
            effectiveCustomPrompt.trim().length > 0
              ? 'using your AI instruction prompt'
              : 'using 3-phase strategy';
          const readyText = `Charles, your Run 1 (5 daily slips, ${
            effectiveSearchMode === 'deep' ? 'Deep Search' : 'Fast Search'
          }, ${promptDesc}) is locked and ready.`;
          triggerSlipsReadyNotification("Shark's Daily Slips · Auto-Run Ready", readyText);
          setAutoReadyBanner(readyText);
        }
      } catch (err: unknown) {
        if (typeof navigator !== 'undefined' && !navigator.onLine) {
          const queued = {
            targetDate: scanDate,
            isAutoRun,
            queuedAt: new Date().toISOString(),
          };
          savePendingScanQueue(queued);
          setQueuedOfflineDate(scanDate);
        } else {
          const msg =
            err instanceof Error
              ? err.message
              : 'Unexpected error generating Shark Card.';
          setErrorMessage(msg);
        }
      } finally {
        isGeneratingRef.current = false;
        setIsGenerating(false);
      }
    },
    [
      aiConfig.customPrompt,
      aiConfig.geminiModel,
      aiConfig.searchMode,
      aiConfig.useExclusiveCustomPrompt,
      customMatchesToday,
      favoriteMarkets,
      favoriteTeams,
      ledger,
      redFlagBlacklist,
      referenceWebsites,
      schedulerSettings.autoDeepSearch,
      schedulerSettings.lockFirstPredictionOfDay,
      selectedDate,
      selectedProvider,
    ]
  );

  // Hybrid Online Sync: automatically run any queued scan when internet reconnects
  useEffect(() => {
    if (!isOnline) return;
    const pending = loadPendingScanQueue();
    if (!pending || isGeneratingRef.current) return;

    savePendingScanQueue(null);
    setQueuedOfflineDate(null);
    void runSharkCardScan({
      targetDate: pending.targetDate,
      isAutoRun: pending.isAutoRun,
    });
  }, [isOnline, runSharkCardScan]);

  // Fixed Auto-Start & Configurable Daily EAT Auto-Scheduler loop
  // (No persistent lastAutoAttemptDateEAT lock across reloads — uses in-memory key reset when schedule time changes)
  useEffect(() => {
    if (!isIdbHydrated) return;

    const checkSchedule = () => {
      if (isGeneratingRef.current) return;
      if (typeof navigator !== 'undefined' && !navigator.onLine) return;

      const scheduledTime = parseScheduledTimeEAT(
        schedulerSettings.autoRunTimeEAT
      ).normalized;
      const clock = getEatClockParts(new Date(), scheduledTime);

      const shouldStartOnLaunch = schedulerSettings.autoStartOnLaunch !== false;
      const shouldStartOnSchedule =
        schedulerSettings.autoRunEnabled && clock.isAfterScheduledEAT;

      if (!shouldStartOnLaunch && !shouldStartOnSchedule) return;

      const currentTodayCard = ledger[clock.dateEAT];
      const alreadyHasSlips = Boolean(
        currentTodayCard &&
          getCardRuns(currentTodayCard).some((r) =>
            r.slips.some((s) => s.legs.length > 0)
          )
      );
      if (alreadyHasSlips) return;

      const attemptKey = `${clock.dateEAT}|${scheduledTime}|${
        shouldStartOnSchedule ? 'sched' : 'launch'
      }`;
      if (autoAttemptedKeyRef.current === attemptKey) return;

      autoAttemptedKeyRef.current = attemptKey;
      void runSharkCardScan({
        targetDate: clock.dateEAT,
        isAutoRun: true,
        overrideConfig:
          schedulerSettings.autoDeepSearch !== false
            ? { searchMode: 'deep' }
            : undefined,
      });
    };

    checkSchedule();
    const interval = window.setInterval(checkSchedule, 5000);
    return () => window.clearInterval(interval);
  }, [
    isIdbHydrated,
    isOnline,
    ledger,
    runSharkCardScan,
    schedulerSettings.autoDeepSearch,
    schedulerSettings.autoRunEnabled,
    schedulerSettings.autoRunTimeEAT,
    schedulerSettings.autoStartOnLaunch,
  ]);

  async function handleEnableNotifications() {
    const result = await requestNotificationPermission();
    setNotificationPermission(result);
    const scheduledTime = parseScheduledTimeEAT(
      schedulerSettings.autoRunTimeEAT
    ).normalized;
    if (result === 'granted') {
      triggerSlipsReadyNotification(
        "Shark's Daily Slips Notifications Active",
        `Daily ${scheduledTime} EAT slip alerts are enabled for Charles.`
      );
    } else {
      playAlertChime();
    }
  }

  function handleTestChime() {
    triggerSlipsReadyNotification(
      "Shark's Daily Slips · Alert Test",
      'Charles, your 5 daily slips and wager amounts are ready.'
    );
    setAutoReadyBanner('Charles, your 5 daily slips and wager amounts are ready.');
  }

  function handleSaveScheduleTime(timeEAT: string) {
    const clean = parseScheduledTimeEAT(timeEAT).normalized;
    autoAttemptedKeyRef.current = null;
    setSchedulerSettings((prev) => ({
      ...prev,
      autoRunTimeEAT: clean,
      autoRunEnabled: true,
      lastAutoAttemptDateEAT: null,
    }));
  }

  function handleToggleAutoRun() {
    autoAttemptedKeyRef.current = null;
    setSchedulerSettings((prev) => ({
      ...prev,
      autoRunEnabled: !prev.autoRunEnabled,
      lastAutoAttemptDateEAT: null,
    }));
  }

  function handleToggleAutoDeepSearch() {
    setSchedulerSettings((prev) => ({
      ...prev,
      autoDeepSearch: prev.autoDeepSearch === false,
    }));
  }

  function handleToggleAutoStartOnLaunch() {
    autoAttemptedKeyRef.current = null;
    setSchedulerSettings((prev) => ({
      ...prev,
      autoStartOnLaunch: prev.autoStartOnLaunch === false,
      lastAutoAttemptDateEAT: null,
    }));
  }

  function handleToggleLockFirstPrediction() {
    setSchedulerSettings((prev) => ({
      ...prev,
      lockFirstPredictionOfDay: prev.lockFirstPredictionOfDay === false,
    }));
  }

  function handleTestAutoRunNow() {
    autoAttemptedKeyRef.current = null;
    setErrorMessage(null);
    setActivePanel('slips');
    void runSharkCardScan({
      targetDate: todayEAT,
      isAutoRun: true,
      overrideConfig:
        schedulerSettings.autoDeepSearch !== false
          ? { searchMode: 'deep' }
          : undefined,
    });
  }

  function handleForceRegenerateFresh(
    dateToRegen: string = selectedDate,
    runNumber: 1 | 2 = 1
  ) {
    autoAttemptedKeyRef.current = null;
    setDailyLockNotice(null);
    setActivePanel('slips');
    void runSharkCardScan({
      targetDate: dateToRegen,
      runNumber,
      isAutoRun: false,
      forceRegenerate: true,
    });
  }

  function handleRunSecondSet(targetDate: string = selectedDate) {
    autoAttemptedKeyRef.current = null;
    setDailyLockNotice(null);
    setActivePanel('slips');
    void runSharkCardScan({
      targetDate,
      runNumber: 2,
      isAutoRun: false,
      forceRegenerate: true,
    });
  }

  function handleAddFavoriteTeam(team: string, bestMarket?: string) {
    const trimmed = team.trim();
    if (!trimmed) return;

    // If team was previously Red-Flagged, allow clean 1-click swap into Favorites
    const wasBlacklisted = redFlagBlacklist.some((b) =>
      matchesBlacklistedTeam(trimmed, b.teamName)
    );
    if (wasBlacklisted) {
      setRedFlagBlacklist((prev) =>
        prev.filter((b) => !matchesBlacklistedTeam(trimmed, b.teamName))
      );
    }

    setFavoriteTeams((prev) => {
      if (prev.some((existing) => existing.toLowerCase() === trimmed.toLowerCase())) {
        return prev;
      }
      return [...prev, trimmed];
    });

    if (typeof bestMarket === 'string' && bestMarket.trim()) {
      const cleanMarket = bestMarket.trim();
      setFavoriteMarkets((prev) => ({
        ...prev,
        [trimmed.toLowerCase()]: cleanMarket,
      }));
    }
  }

  function handleRemoveFavoriteTeam(team: string) {
    const key = team.trim().toLowerCase();
    setFavoriteTeams((prev) =>
      prev.filter((item) => item.toLowerCase() !== key)
    );
    setFavoriteMarkets((prev) => {
      if (!(key in prev)) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });
  }

  function handleToggleFavoriteTeam(team: string) {
    const trimmed = team.trim();
    if (!trimmed) return;
    const exists = favoriteTeams.some(
      (existing) => existing.toLowerCase() === trimmed.toLowerCase()
    );
    if (exists) {
      handleRemoveFavoriteTeam(trimmed);
    } else {
      handleAddFavoriteTeam(trimmed);
    }
  }

  function handleChangeFavoriteMarket(team: string, market: string) {
    const key = team.trim().toLowerCase();
    if (!key) return;
    setFavoriteMarkets((prev) => {
      const next = { ...prev };
      if (!market.trim()) {
        delete next[key];
      } else {
        next[key] = market;
      }
      return next;
    });
  }

  function handleChangeCustomMatchesToday(rawValue: string) {
    const { cleanedInput, blockedTeams } = sanitizeCustomMatchesAgainstBlacklist(
      rawValue,
      redFlagBlacklist
    );

    if (blockedTeams.length > 0) {
      setCustomMatchesToday(cleanedInput);
      setBlockedAlerts((prev) => Array.from(new Set([...prev, ...blockedTeams])));
    } else {
      setCustomMatchesToday(rawValue);
    }
  }

  function handleAddRedFlag(teamName: string, note: string) {
    const cleanTeam = teamName.trim();
    if (!cleanTeam) return;

    const newEntry: RedFlagEntry = {
      id: `rf-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      teamName: cleanTeam,
      note: note.trim(),
      addedAtEAT: `${getTodayDateEAT()} ${formatTimeEAT()}`,
    };

    const nextBlacklist = [
      newEntry,
      ...redFlagBlacklist.filter(
        (item) => item.teamName.toLowerCase() !== cleanTeam.toLowerCase()
      ),
    ];
    setRedFlagBlacklist(nextBlacklist);

    const hadFavorite = favoriteTeams.some((fav) =>
      matchesBlacklistedTeam(fav, cleanTeam)
    );
    if (hadFavorite) {
      setFavoriteTeams((prev) =>
        prev.filter((fav) => !matchesBlacklistedTeam(fav, cleanTeam))
      );
      setFavoriteMarkets((prev) => {
        const next: FavoriteMarketsMap = {};
        for (const [k, v] of Object.entries(prev)) {
          if (!matchesBlacklistedTeam(k, cleanTeam)) {
            next[k] = v;
          }
        }
        return next;
      });
    }

    const { cleanedInput, blockedTeams } = sanitizeCustomMatchesAgainstBlacklist(
      customMatchesToday,
      nextBlacklist
    );
    if (blockedTeams.length > 0) {
      setCustomMatchesToday(cleanedInput);
    }

    if (hadFavorite || blockedTeams.length > 0) {
      setBlockedAlerts((prev) => Array.from(new Set([...prev, cleanTeam])));
    }
  }

  function handleRemoveRedFlag(id: string) {
    setRedFlagBlacklist((prev) => prev.filter((item) => item.id !== id));
  }

  function handleToggleRedFlagTeam(teamName: string) {
    const clean = teamName.trim();
    if (!clean) return;
    const existing = redFlagBlacklist.find((b) =>
      matchesBlacklistedTeam(clean, b.teamName)
    );
    if (existing) {
      handleRemoveRedFlag(existing.id);
    } else {
      handleAddRedFlag(clean, '');
    }
  }

  function handleAddWebsite(label: string, url: string, note: string) {
    const newSite: ReferenceWebsite = {
      id: `ref-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      label,
      url,
      enabled: true,
      note: note || undefined,
    };
    setReferenceWebsites((prev) => {
      const filtered = prev.filter(
        (site) => site.url.toLowerCase() !== url.toLowerCase()
      );
      return [newSite, ...filtered];
    });
  }

  function handleToggleWebsite(id: string) {
    setReferenceWebsites((prev) =>
      prev.map((site) =>
        site.id === id ? { ...site, enabled: !site.enabled } : site
      )
    );
  }

  function handleRemoveWebsite(id: string) {
    setReferenceWebsites((prev) => prev.filter((site) => site.id !== id));
  }

  function handleResetDefaultWebsites() {
    setReferenceWebsites(DEFAULT_REFERENCE_WEBSITES);
  }

  function handleSetSlipStatus(
    date: string,
    slipNumber: SlipNumber,
    status: SlipStatus,
    runNumber: 1 | 2 = 1
  ) {
    setLedger((prev) => {
      const existing = prev[date];
      if (!existing) return prev;
      const runs = getCardRuns(existing).map((run) =>
        run.runNumber === runNumber
          ? {
              ...run,
              slips: run.slips.map((slip) =>
                slip.slipNumber === slipNumber ? { ...slip, status } : slip
              ),
            }
          : run
      );
      const primaryRun = runs.find((r) => r.runNumber === 1) ?? runs[0];
      return {
        ...prev,
        [date]: {
          ...existing,
          runs,
          slips: primaryRun ? primaryRun.slips : existing.slips,
        },
      };
    });
  }

  function handleUpdateSlipField(
    date: string,
    slipNumber: SlipNumber,
    field: 'stakeKES' | 'totalSlipOdds',
    value: number,
    runNumber: 1 | 2 = 1
  ) {
    setLedger((prev) => {
      const existing = prev[date];
      if (!existing) return prev;
      const runs = getCardRuns(existing).map((run) =>
        run.runNumber === runNumber
          ? {
              ...run,
              slips: run.slips.map((slip) =>
                slip.slipNumber === slipNumber ? { ...slip, [field]: value } : slip
              ),
            }
          : run
      );
      const primaryRun = runs.find((r) => r.runNumber === 1) ?? runs[0];
      return {
        ...prev,
        [date]: {
          ...existing,
          runs,
          slips: primaryRun ? primaryRun.slips : existing.slips,
        },
      };
    });
  }

  function handleInitManualDay(date: string) {
    setLedger((prev) => {
      if (prev[date]) return prev;
      return {
        ...prev,
        [date]: createBlankCard(date),
      };
    });
  }

  function handleExportCsv() {
    if (!activeCard) return;
    exportCardToCsv(activeCard);
  }

  function handleExportLocalBackup() {
    const bundle: LocalBackupBundle = {
      version: 1,
      exportedAt: new Date().toISOString(),
      ledger,
      favoriteTeams,
      favoriteMarkets,
      redFlagBlacklist,
      referenceWebsites,
      customMatchesToday,
      schedulerSettings,
      aiConfig,
    };
    downloadLocalBackupJson(bundle);
    setBackupMessage('Local backup file downloaded to your machine.');
    window.setTimeout(() => setBackupMessage(null), 4000);
  }

  function handleImportLocalBackup(file: File) {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result ?? ''));
        if (!isValidBackupBundle(parsed)) {
          setBackupMessage('Invalid backup file format.');
          return;
        }
        setLedger(parsed.ledger);
        setFavoriteTeams(parsed.favoriteTeams);
        setFavoriteMarkets(parsed.favoriteMarkets ?? {});
        setRedFlagBlacklist(parsed.redFlagBlacklist);
        if (parsed.referenceWebsites && parsed.referenceWebsites.length > 0) {
          setReferenceWebsites(parsed.referenceWebsites);
        }
        setCustomMatchesToday(parsed.customMatchesToday ?? '');
        if (parsed.schedulerSettings) {
          setSchedulerSettings(parsed.schedulerSettings);
        }
        if (parsed.aiConfig) {
          setAiConfig(parsed.aiConfig);
        }
        setBackupMessage('Local backup restored successfully.');
        window.setTimeout(() => setBackupMessage(null), 4000);
      } catch {
        setBackupMessage('Could not parse backup JSON file.');
      }
    };
    reader.readAsText(file);
  }

  return (
    <div className="min-h-screen bg-gradient-to-b from-[#0A1336] via-[#17327A] to-[#114B29] text-white">
      <HeaderBar
        activePanel={activePanel}
        onSelectPanel={setActivePanel}
        hasExportableCard={Boolean(
          activeCard &&
            getCardRuns(activeCard).some((r) =>
              r.slips.some((s) => s.legs.length > 0)
            )
        )}
        onExportCsv={handleExportCsv}
        isOnline={isOnline}
      />

      <main className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-8">
        {/* Global Auto-Ready Banner */}
        {autoReadyBanner && activePanel !== 'scheduler' && (
          <div
            role="status"
            className="mt-4 flex items-center justify-between gap-4 rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-3 text-sm text-emerald-950"
          >
            <div className="flex items-center gap-2.5">
              <BellRing className="h-4 w-4 text-emerald-700 shrink-0" aria-hidden="true" />
              <span className="font-semibold">{autoReadyBanner}</span>
            </div>
            <button
              type="button"
              onClick={() => setAutoReadyBanner(null)}
              aria-label="Dismiss notification banner"
              className="rounded p-1 text-emerald-700 hover:bg-emerald-100 hover:text-emerald-950"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        )}

        {/* PANEL 1: Clean Slips-Only Dashboard */}
        {activePanel === 'slips' && (
          <SlipsDashboard
            activeCard={activeCard}
            teamCatalog={teamCatalog}
            selectedDate={selectedDate}
            onChangeDate={setSelectedDate}
            selectedProvider={selectedProvider}
            onChangeProvider={setSelectedProvider}
            aiConfig={aiConfig}
            onChangeAiConfig={setAiConfig}
            providerAvailability={providerAvailability}
            redFlagFixtures={redFlagFixtures}
            lockFirstPredictionOfDay={schedulerSettings.lockFirstPredictionOfDay !== false}
            isGenerating={isGenerating}
            isOnline={isOnline}
            errorMessage={errorMessage}
            dailyLockNotice={dailyLockNotice}
            onGenerate={() =>
              void runSharkCardScan({ targetDate: selectedDate, runNumber: 1 })
            }
            onRunSecondSet={() => handleRunSecondSet(selectedDate)}
            onForceRegenerate={() => handleForceRegenerateFresh(selectedDate, 1)}
            onRegenerateRun={(runNum) =>
              handleForceRegenerateFresh(selectedDate, runNum)
            }
            onExportCsv={handleExportCsv}
            onSetSlipStatus={(slipNumber, status, runNum = 1) =>
              handleSetSlipStatus(selectedDate, slipNumber, status, runNum)
            }
            onOpenPanel={setActivePanel}
          />
        )}

        {/* PANEL 1B: My Analysis & Brutal Slip Critique Lab */}
        {activePanel === 'analysis' && (
          <MyAnalysisPanel
            selectedDate={selectedDate}
            onChangeDate={setSelectedDate}
            selectedProvider={selectedProvider}
            aiConfig={aiConfig}
            teamCatalog={teamCatalog}
            favoriteTeams={favoriteTeams}
            favoriteMarkets={favoriteMarkets}
            redFlagBlacklist={redFlagBlacklist}
            referenceWebsites={referenceWebsites}
            isOnline={isOnline}
            onOpenPanel={setActivePanel}
          />
        )}

        {/* PANEL 2: Favorites, Red-Flag Caveats, Reference Websites & Global Teams */}
        {activePanel === 'teams' && (
          <div className="pb-12">
            <TeamsAndBlacklistPanel
              teamCatalog={teamCatalog}
              isOnline={isOnline}
              isSyncingCatalog={isSyncingCatalog}
              onSyncCatalog={(force) => void syncTeamCatalog(force)}
              favoriteTeams={favoriteTeams}
              favoriteMarkets={favoriteMarkets}
              onAddFavoriteTeam={handleAddFavoriteTeam}
              onRemoveFavoriteTeam={handleRemoveFavoriteTeam}
              onToggleFavoriteTeam={handleToggleFavoriteTeam}
              onChangeFavoriteMarket={handleChangeFavoriteMarket}
              customMatchesToday={customMatchesToday}
              onChangeCustomMatchesToday={handleChangeCustomMatchesToday}
              redFlagBlacklist={redFlagBlacklist}
              redFlagFixtures={redFlagFixtures}
              isCheckingRedFlagFixtures={isCheckingRedFlagFixtures}
              onRefreshRedFlagFixtures={() => void refreshRedFlagFixtures()}
              onAddRedFlag={handleAddRedFlag}
              onRemoveRedFlag={handleRemoveRedFlag}
              onToggleRedFlagTeam={handleToggleRedFlagTeam}
              referenceWebsites={referenceWebsites}
              onAddWebsite={handleAddWebsite}
              onToggleWebsite={handleToggleWebsite}
              onRemoveWebsite={handleRemoveWebsite}
              onResetDefaultWebsites={handleResetDefaultWebsites}
              blockedAlerts={blockedAlerts}
              onDismissBlockedAlerts={() => setBlockedAlerts([])}
            />
          </div>
        )}

        {/* PANEL 3: Dedicated Auto-Run Time & Daily Lock Tab */}
        {activePanel === 'autorun' && (
          <AutoRunTimePanel
            schedulerSettings={schedulerSettings}
            aiConfig={aiConfig}
            isGenerating={isGenerating}
            isOnline={isOnline}
            hasTodaySlips={hasTodaySlips}
            todayLockedAtEAT={
              todayCard?.lockedFirstPredictionAtEAT || todayCard?.generatedAtEAT
            }
            onSaveScheduleTime={handleSaveScheduleTime}
            onToggleAutoRun={handleToggleAutoRun}
            onToggleAutoStartOnLaunch={handleToggleAutoStartOnLaunch}
            onToggleAutoDeepSearch={handleToggleAutoDeepSearch}
            onToggleLockFirstPrediction={handleToggleLockFirstPrediction}
            onTestAutoRunNow={handleTestAutoRunNow}
            onForceRegenerateFresh={() => handleForceRegenerateFresh(todayEAT)}
            onOpenITPanel={() => setActivePanel('it')}
          />
        )}

        {/* PANEL 4: Bankroll KPIs, Dual Comparison Calendars, Ledger & Portfolio Table */}
        {activePanel === 'bankroll' && (
          <div>
            <KpiBar
              summary={daySummary}
              onExportBackup={handleExportLocalBackup}
              onImportBackup={handleImportLocalBackup}
              backupMessage={backupMessage}
            />

            <BankrollCalendarLedger
              ledger={ledger}
              selectedDate={selectedDate}
              onSelectDate={setSelectedDate}
              onOpenSlipsForDate={(dateToOpen) => {
                setSelectedDate(dateToOpen);
                setActivePanel('slips');
              }}
              onSetSlipStatus={handleSetSlipStatus}
              onUpdateSlipField={handleUpdateSlipField}
              onInitManualDay={handleInitManualDay}
            />

            <PortfolioSection
              activeCard={activeCard}
              selectedDate={selectedDate}
              isGenerating={isGenerating}
              onGenerate={() =>
                void runSharkCardScan({ targetDate: selectedDate, runNumber: 1 })
              }
              onExportCsv={handleExportCsv}
              onSetSlipStatus={(slipNumber, status, runNum = 1) =>
                handleSetSlipStatus(selectedDate, slipNumber, status, runNum)
              }
            />
          </div>
        )}

        {/* PANEL 5: Auto-Scheduler, Notifications & Execution Briefing */}
        {activePanel === 'scheduler' && (
          <div className="pb-12">
            <AutoSchedulerPanel
              selectedDate={selectedDate}
              onChangeDate={setSelectedDate}
              selectedProvider={selectedProvider}
              onChangeProvider={setSelectedProvider}
              providerAvailability={providerAvailability}
              autoRunEnabled={schedulerSettings.autoRunEnabled}
              autoRunTimeEAT={schedulerSettings.autoRunTimeEAT}
              onToggleAutoRun={handleToggleAutoRun}
              autoDeepSearch={schedulerSettings.autoDeepSearch !== false}
              onToggleAutoDeepSearch={handleToggleAutoDeepSearch}
              autoStartOnLaunch={schedulerSettings.autoStartOnLaunch !== false}
              onToggleAutoStartOnLaunch={handleToggleAutoStartOnLaunch}
              aiConfig={aiConfig}
              onOpenITPanel={() => setActivePanel('it')}
              onOpenAutoRunTimeTab={() => setActivePanel('autorun')}
              onTestAutoRunNow={handleTestAutoRunNow}
              notificationPermission={notificationPermission}
              onEnableNotifications={handleEnableNotifications}
              onTestChime={handleTestChime}
              isGenerating={isGenerating}
              isOnline={isOnline}
              queuedOfflineDate={queuedOfflineDate}
              hasTodaySlips={hasTodaySlips}
              lastAutoRunDateEAT={schedulerSettings.lastAutoRunDateEAT}
              autoReadyBanner={autoReadyBanner}
              onDismissAutoReadyBanner={() => setAutoReadyBanner(null)}
              errorMessage={errorMessage}
              onGenerate={() =>
                void runSharkCardScan({
                  targetDate: selectedDate,
                  overrideConfig:
                    schedulerSettings.autoDeepSearch !== false
                      ? { searchMode: 'deep' }
                      : undefined,
                })
              }
            />

            <BriefingBanner activeCard={activeCard} />
          </div>
        )}

        {/* PANEL 6: IT & AI API Integration Console */}
        {activePanel === 'it' && (
          <ITIntegrationPanel
            selectedProvider={selectedProvider}
            onChangeProvider={setSelectedProvider}
            aiConfig={aiConfig}
            onChangeAiConfig={setAiConfig}
            providerAvailability={providerAvailability}
            isOnline={isOnline}
            isRefreshingProviders={isRefreshingProviders}
            onRefreshProviders={() => void refreshProviders()}
            isTestingConnection={isTestingConnection}
            connectionTestResult={connectionTestResult}
            onRunConnectionTest={() => void handleRunConnectionTest()}
            referenceWebsitesCount={
              referenceWebsites.filter((w) => w.enabled).length
            }
            onOpenReferenceWebsites={() => setActivePanel('teams')}
            onSaveAndRunDeepSearch={(savedConfig) => {
              setActivePanel('slips');
              void runSharkCardScan({
                targetDate: selectedDate,
                overrideConfig: {
                  searchMode: 'deep',
                  customPrompt: savedConfig.customPrompt,
                  useExclusiveCustomPrompt: savedConfig.useExclusiveCustomPrompt,
                },
              });
            }}
            lastScanLatencyMs={activeCard?.latencyMs}
            lastProviderUsed={activeCard?.providerUsed}
          />
        )}
      </main>
    </div>
  );
}
