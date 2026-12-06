import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BellRing, X } from 'lucide-react';
import { AutoSchedulerPanel } from './components/AutoSchedulerPanel';
import { BankrollCalendarLedger } from './components/BankrollCalendarLedger';
import { BriefingBanner } from './components/BriefingBanner';
import { ActivePanel, HeaderBar } from './components/HeaderBar';
import { ITIntegrationPanel } from './components/ITIntegrationPanel';
import { KpiBar } from './components/KpiBar';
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
  SchedulerSettings,
  SlipNumber,
  SlipStatus,
  calculateDaySummary,
  formatTimeEAT,
  getEatClockParts,
  getTodayDateEAT,
  matchesBlacklistedTeam,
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
  readBundleFromIndexedDB,
  savePendingScanQueue,
} from './utils/localDb';
import {
  BrowserNotificationPermission,
  getNotificationPermission,
  playAlertChime,
  requestNotificationPermission,
  triggerSlipsReadyNotification,
} from './utils/notifications';
import {
  LedgerMap,
  createBlankCard,
  loadAiConfig,
  loadCustomMatchesToday,
  loadFavoriteTeams,
  loadLedger,
  loadRedFlagBlacklist,
  loadSchedulerSettings,
  loadSelectedProvider,
  saveAiConfig,
  saveCustomMatchesToday,
  saveFavoriteTeams,
  saveLedger,
  saveRedFlagBlacklist,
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
  const [redFlagBlacklist, setRedFlagBlacklist] = useState<RedFlagEntry[]>(() =>
    loadRedFlagBlacklist()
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
  const [blockedAlerts, setBlockedAlerts] = useState<string[]>([]);
  const [autoReadyBanner, setAutoReadyBanner] = useState<string | null>(null);
  const [backupMessage, setBackupMessage] = useState<string | null>(null);

  const autoAttemptedDateRef = useRef<string | null>(null);
  const isGeneratingRef = useRef<boolean>(false);
  const idbHydratedRef = useRef<boolean>(false);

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

  // Query configured AI providers when online
  useEffect(() => {
    if (!isOnline) return;
    void refreshProviders();
  }, [isOnline, refreshProviders]);

  // Hydrate from IndexedDB on local machine startup if localStorage was cleared
  useEffect(() => {
    let active = true;
    readBundleFromIndexedDB().then((bundle) => {
      if (!active) return;
      idbHydratedRef.current = true;
      if (!bundle) return;

      setLedger((prev) => mergeLedgerMaps(prev, bundle.ledger ?? {}));
      setFavoriteTeams((prev) =>
        prev.length > 0 ? prev : bundle.favoriteTeams ?? []
      );
      setRedFlagBlacklist((prev) =>
        prev.length > 0 ? prev : bundle.redFlagBlacklist ?? []
      );
      setCustomMatchesToday((prev) =>
        prev.trim().length > 0 ? prev : bundle.customMatchesToday ?? ''
      );
      if (bundle.aiConfig && bundle.aiConfig.customPrompt) {
        setAiConfig((prev) =>
          prev.customPrompt.trim().length > 0 ? prev : bundle.aiConfig!
        );
      }
    });
    return () => {
      active = false;
    };
  }, []);

  // Sync every local mutation to localStorage + IndexedDB
  useEffect(() => {
    saveLedger(ledger);
    saveFavoriteTeams(favoriteTeams);
    saveRedFlagBlacklist(redFlagBlacklist);
    saveCustomMatchesToday(customMatchesToday);
    saveSchedulerSettings(schedulerSettings);
    saveSelectedProvider(selectedProvider);
    saveAiConfig(aiConfig);

    if (idbHydratedRef.current || Object.keys(ledger).length > 0 || aiConfig.customPrompt.trim().length > 0) {
      void persistBundleToIndexedDB({
        version: 1,
        exportedAt: new Date().toISOString(),
        ledger,
        favoriteTeams,
        redFlagBlacklist,
        customMatchesToday,
        schedulerSettings,
        aiConfig,
      });
    }
  }, [
    ledger,
    favoriteTeams,
    redFlagBlacklist,
    customMatchesToday,
    schedulerSettings,
    selectedProvider,
    aiConfig,
  ]);

  const activeCard = ledger[selectedDate];
  const todayEAT = getTodayDateEAT();
  const todayCard = ledger[todayEAT];
  const hasTodaySlips = Boolean(
    todayCard && todayCard.slips.some((s) => s.legs.length > 0)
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
    async (options?: { targetDate?: string; isAutoRun?: boolean }) => {
      if (isGeneratingRef.current) return;

      const scanDate = options?.targetDate ?? selectedDate;
      const isAutoRun = Boolean(options?.isAutoRun);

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

      isGeneratingRef.current = true;
      setIsGenerating(true);
      setErrorMessage(null);

      try {
        const response = await fetch('/api/shark-card/generate', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            provider: selectedProvider,
            searchMode: aiConfig.searchMode,
            geminiModel: aiConfig.geminiModel,
            customPrompt: aiConfig.customPrompt,
            useExclusiveCustomPrompt: aiConfig.useExclusiveCustomPrompt,
            customMatches: cleanedInput,
            favoriteTeams: safeFavorites,
            blacklistedTeams: redFlagBlacklist.map((b) => ({
              teamName: b.teamName,
              note: b.note,
            })),
            targetDate: scanDate,
          }),
        });

        const { json, rawText } = await safeParseJsonResponse(response);
        if (!response.ok || !json) {
          const serverError =
            json && typeof json.error === 'string'
              ? json.error
              : json && typeof json.message === 'string'
                ? json.message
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

        setLedger((prev) => ({
          ...prev,
          [generatedCard.dateEAT]: generatedCard,
        }));
        setSelectedDate(generatedCard.dateEAT);
        savePendingScanQueue(null);
        setQueuedOfflineDate(null);

        if (isAutoRun) {
          setSchedulerSettings((prev) => ({
            ...prev,
            lastAutoRunDateEAT: generatedCard.dateEAT,
          }));
          triggerSlipsReadyNotification(
            'Shark Syndicator · 08:00 AM EAT',
            'Charles, your 5 daily slips and wager amounts are ready.'
          );
          setAutoReadyBanner(
            'Charles, your 5 daily slips and wager amounts are ready.'
          );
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
      favoriteTeams,
      redFlagBlacklist,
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

  // Daily 08:00 AM EAT Auto-Scheduler loop
  useEffect(() => {
    const checkSchedule = () => {
      if (!schedulerSettings.autoRunEnabled) return;
      if (isGeneratingRef.current) return;

      const clock = getEatClockParts(new Date());
      if (!clock.isAfter0800EAT) return;

      const currentTodayCard = ledger[clock.dateEAT];
      const alreadyHasSlips = Boolean(
        currentTodayCard && currentTodayCard.slips.some((s) => s.legs.length > 0)
      );

      if (alreadyHasSlips) return;
      if (schedulerSettings.lastAutoRunDateEAT === clock.dateEAT) return;
      if (schedulerSettings.lastAutoAttemptDateEAT === clock.dateEAT) return;
      if (autoAttemptedDateRef.current === clock.dateEAT) return;

      autoAttemptedDateRef.current = clock.dateEAT;
      setSchedulerSettings((prev) => ({
        ...prev,
        lastAutoAttemptDateEAT: clock.dateEAT,
      }));
      void runSharkCardScan({ targetDate: clock.dateEAT, isAutoRun: true });
    };

    checkSchedule();
    const interval = window.setInterval(checkSchedule, 5000);
    return () => window.clearInterval(interval);
  }, [
    ledger,
    runSharkCardScan,
    schedulerSettings.autoRunEnabled,
    schedulerSettings.lastAutoAttemptDateEAT,
    schedulerSettings.lastAutoRunDateEAT,
  ]);

  async function handleEnableNotifications() {
    const result = await requestNotificationPermission();
    setNotificationPermission(result);
    if (result === 'granted') {
      triggerSlipsReadyNotification(
        'Shark Syndicator Notifications Active',
        'Daily 08:00 AM EAT slip alerts are enabled for Charles.'
      );
    } else {
      playAlertChime();
    }
  }

  function handleTestChime() {
    triggerSlipsReadyNotification(
      'Shark Syndicator · Alert Test',
      'Charles, your 5 daily slips and wager amounts are ready.'
    );
    setAutoReadyBanner('Charles, your 5 daily slips and wager amounts are ready.');
  }

  function handleToggleAutoRun() {
    setSchedulerSettings((prev) => ({
      ...prev,
      autoRunEnabled: !prev.autoRunEnabled,
    }));
  }

  function handleAddFavoriteTeam(team: string) {
    const trimmed = team.trim();
    if (!trimmed) return;

    const blockedHit = redFlagBlacklist.find((b) =>
      matchesBlacklistedTeam(trimmed, b.teamName)
    );
    if (blockedHit) {
      setBlockedAlerts((prev) =>
        Array.from(new Set([...prev, blockedHit.teamName]))
      );
      return;
    }

    setFavoriteTeams((prev) => {
      if (prev.some((existing) => existing.toLowerCase() === trimmed.toLowerCase())) {
        return prev;
      }
      return [...prev, trimmed];
    });
  }

  function handleRemoveFavoriteTeam(team: string) {
    setFavoriteTeams((prev) => prev.filter((item) => item !== team));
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

  function handleSetSlipStatus(
    date: string,
    slipNumber: SlipNumber,
    status: SlipStatus
  ) {
    setLedger((prev) => {
      const existing = prev[date];
      if (!existing) return prev;
      return {
        ...prev,
        [date]: {
          ...existing,
          slips: existing.slips.map((slip) =>
            slip.slipNumber === slipNumber ? { ...slip, status } : slip
          ),
        },
      };
    });
  }

  function handleUpdateSlipField(
    date: string,
    slipNumber: SlipNumber,
    field: 'stakeKES' | 'totalSlipOdds',
    value: number
  ) {
    setLedger((prev) => {
      const existing = prev[date];
      if (!existing) return prev;
      return {
        ...prev,
        [date]: {
          ...existing,
          slips: existing.slips.map((slip) =>
            slip.slipNumber === slipNumber ? { ...slip, [field]: value } : slip
          ),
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
      redFlagBlacklist,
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
        setRedFlagBlacklist(parsed.redFlagBlacklist);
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
    <div className="min-h-screen bg-[#E8F8F9] text-slate-900">
      <HeaderBar
        activePanel={activePanel}
        onSelectPanel={setActivePanel}
        hasExportableCard={Boolean(activeCard && activeCard.slips.length > 0)}
        onExportCsv={handleExportCsv}
        isOnline={isOnline}
      />

      <main className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-8">
        {/* Global Auto-Ready Banner (visible across any panel when triggered) */}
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
            selectedDate={selectedDate}
            onChangeDate={setSelectedDate}
            selectedProvider={selectedProvider}
            onChangeProvider={setSelectedProvider}
            aiConfig={aiConfig}
            onChangeAiConfig={setAiConfig}
            providerAvailability={providerAvailability}
            isGenerating={isGenerating}
            isOnline={isOnline}
            errorMessage={errorMessage}
            onGenerate={() => void runSharkCardScan({ targetDate: selectedDate })}
            onExportCsv={handleExportCsv}
            onSetSlipStatus={(slipNumber, status) =>
              handleSetSlipStatus(selectedDate, slipNumber, status)
            }
            onOpenPanel={setActivePanel}
          />
        )}

        {/* PANEL 2: Favorite Teams & Personal Red-Flag Blacklist */}
        {activePanel === 'teams' && (
          <div className="pb-12">
            <TeamsAndBlacklistPanel
              favoriteTeams={favoriteTeams}
              onAddFavoriteTeam={handleAddFavoriteTeam}
              onRemoveFavoriteTeam={handleRemoveFavoriteTeam}
              customMatchesToday={customMatchesToday}
              onChangeCustomMatchesToday={handleChangeCustomMatchesToday}
              redFlagBlacklist={redFlagBlacklist}
              onAddRedFlag={handleAddRedFlag}
              onRemoveRedFlag={handleRemoveRedFlag}
              blockedAlerts={blockedAlerts}
              onDismissBlockedAlerts={() => setBlockedAlerts([])}
            />
          </div>
        )}

        {/* PANEL 3: Bankroll KPIs, Dual Comparison Calendars, Ledger & Portfolio Table */}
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
              onSetSlipStatus={handleSetSlipStatus}
              onUpdateSlipField={handleUpdateSlipField}
              onInitManualDay={handleInitManualDay}
            />

            <PortfolioSection
              activeCard={activeCard}
              selectedDate={selectedDate}
              isGenerating={isGenerating}
              onGenerate={() => void runSharkCardScan({ targetDate: selectedDate })}
              onExportCsv={handleExportCsv}
              onSetSlipStatus={(slipNumber, status) =>
                handleSetSlipStatus(selectedDate, slipNumber, status)
              }
            />
          </div>
        )}

        {/* PANEL 4: 08:00 AM EAT Auto-Scheduler, Notifications & Execution Briefing */}
        {activePanel === 'scheduler' && (
          <div className="pb-12">
            <AutoSchedulerPanel
              selectedDate={selectedDate}
              onChangeDate={setSelectedDate}
              selectedProvider={selectedProvider}
              onChangeProvider={setSelectedProvider}
              providerAvailability={providerAvailability}
              autoRunEnabled={schedulerSettings.autoRunEnabled}
              onToggleAutoRun={handleToggleAutoRun}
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
              onGenerate={() => void runSharkCardScan({ targetDate: selectedDate })}
            />

            <BriefingBanner activeCard={activeCard} />
          </div>
        )}

        {/* PANEL 5: IT & AI API Integration Console */}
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
            lastScanLatencyMs={activeCard?.latencyMs}
            lastProviderUsed={activeCard?.providerUsed}
          />
        )}
      </main>
    </div>
  );
}
