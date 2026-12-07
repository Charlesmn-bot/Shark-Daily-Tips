import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  Flame,
  Layers,
  Loader2,
  Plus,
  RefreshCw,
  Search,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Star,
  Trash2,
  TrendingUp,
  XCircle,
} from 'lucide-react';
import {
  AiConfigSettings,
  AiProvider,
  CatalogTeam,
  CustomAnalysisCritiqueResult,
  LiveMatchOddsSnapshot,
  RedFlagEntry,
  ReferenceWebsite,
  SharkSlip,
  SlipStatus,
  TeamCatalogPayload,
  UserSlipLegDraft,
  matchesBlacklistedTeam,
} from '../types/shark';
import { FavoriteMarketsMap } from '../utils/storage';
import { TeamCrest } from './GlobalTeamDirectory';
import { ActivePanel } from './HeaderBar';

interface MyAnalysisPanelProps {
  selectedDate: string;
  onChangeDate: (date: string) => void;
  selectedProvider: AiProvider;
  aiConfig: AiConfigSettings;
  teamCatalog: TeamCatalogPayload;
  favoriteTeams: string[];
  favoriteMarkets: FavoriteMarketsMap;
  redFlagBlacklist: RedFlagEntry[];
  referenceWebsites: ReferenceWebsite[];
  isOnline: boolean;
  onOpenPanel: (panel: ActivePanel) => void;
}

const CUSTOM_CRITIQUES_STORAGE_KEY = 'shark_syndicator_custom_critiques_v1';

const QUICK_MARKETS = [
  '1X',
  'X2',
  'Home Win',
  'Away Win',
  '1X & Over 1.5',
  'X2 & Over 1.5',
  'Over 1.5',
  'Over 2.5',
  'Under 2.5',
  'BTTS Yes',
  'Home Win & Over 1.5',
  'Draw No Bet (1)',
];

function normalizeKey(name: string): string {
  return name
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function escapeReg(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function matchesTeamWhole(haystack: string, teamName: string): boolean {
  const clean = teamName.trim();
  if (!clean) return false;
  return new RegExp(`(^|[^a-z0-9])${escapeReg(clean)}($|[^a-z0-9])`, 'i').test(haystack);
}

function splitMatchTeams(matchText: string): { home: string; away: string } {
  const parts = matchText.split(/\s+vs\.?\s+|\s+v\s+/i);
  if (parts.length >= 2) {
    return {
      home: parts[0].trim(),
      away: parts.slice(1).join(' vs ').trim(),
    };
  }
  return { home: matchText.trim() || 'Home', away: 'Away' };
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

function loadSavedCritiques(): CustomAnalysisCritiqueResult[] {
  try {
    const raw = window.localStorage.getItem(CUSTOM_CRITIQUES_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as CustomAnalysisCritiqueResult[]) : [];
  } catch {
    return [];
  }
}

function saveCritiquesToStorage(items: CustomAnalysisCritiqueResult[]) {
  try {
    window.localStorage.setItem(
      CUSTOM_CRITIQUES_STORAGE_KEY,
      JSON.stringify(items.slice(0, 20))
    );
  } catch {
    // Ignore quota limits cleanly
  }
}

export function MyAnalysisPanel({
  selectedDate,
  onChangeDate,
  selectedProvider,
  aiConfig,
  teamCatalog,
  favoriteTeams,
  favoriteMarkets,
  redFlagBlacklist,
  referenceWebsites,
  isOnline,
  onOpenPanel,
}: MyAnalysisPanelProps) {
  const [liveMatches, setLiveMatches] = useState<LiveMatchOddsSnapshot[]>([]);
  const [isLoadingSlate, setIsLoadingSlate] = useState(false);
  const [slateError, setSlateError] = useState<string | null>(null);
  const [slateSearch, setSlateSearch] = useState('');
  const [showOtherFixtures, setShowOtherFixtures] = useState(false);

  const [draftLegs, setDraftLegs] = useState<UserSlipLegDraft[]>([]);
  const [customMatchInput, setCustomMatchInput] = useState('');
  const [customMarketInput, setCustomMarketInput] = useState('1X & Over 1.5');
  const [stakeKES, setStakeKES] = useState(1000);
  const [userThesis, setUserThesis] = useState('');

  const [isCritiquing, setIsCritiquing] = useState(false);
  const [critiqueError, setCritiqueError] = useState<string | null>(null);
  const [savedCritiques, setSavedCritiques] = useState<CustomAnalysisCritiqueResult[]>(() =>
    loadSavedCritiques()
  );
  const [activeCritique, setActiveCritique] = useState<CustomAnalysisCritiqueResult | null>(() => {
    const existing = loadSavedCritiques();
    return existing[0] ?? null;
  });
  const [copiedSlipId, setCopiedSlipId] = useState<string | null>(null);

  const teamLookup = useMemo(() => {
    const map = new Map<string, CatalogTeam>();
    for (const t of teamCatalog.teams) {
      map.set(normalizeKey(t.name), t);
      for (const nick of t.nicknames) {
        const k = normalizeKey(nick);
        if (k && !map.has(k)) map.set(k, t);
      }
    }
    return map;
  }, [teamCatalog.teams]);

  const findCrest = useCallback(
    (name: string): CatalogTeam | undefined => {
      const k = normalizeKey(name);
      if (!k) return undefined;
      return (
        teamLookup.get(k) ||
        teamLookup.get(k.replace(/\b(fc|cf|sc|ac|afc)\b/g, '').replace(/\s+/g, ' ').trim())
      );
    },
    [teamLookup]
  );

  const fetchTodaySlate = useCallback(async () => {
    if (!isOnline) return;
    setIsLoadingSlate(true);
    setSlateError(null);
    try {
      const res = await fetch(`/api/odds/live?date=${encodeURIComponent(selectedDate)}`);
      const data = (await res.json()) as {
        matches?: LiveMatchOddsSnapshot[];
        error?: string;
      };
      if (!res.ok) {
        throw new Error(data.error || `Failed to load fixtures (HTTP ${res.status})`);
      }
      setLiveMatches(Array.isArray(data.matches) ? data.matches : []);
    } catch (err: unknown) {
      setSlateError(
        err instanceof Error ? err.message : 'Unable to fetch live fixtures.'
      );
    } finally {
      setIsLoadingSlate(false);
    }
  }, [isOnline, selectedDate]);

  useEffect(() => {
    void fetchTodaySlate();
  }, [fetchTodaySlate]);

  const { favoriteFixturesToday, unmatchedFavorites, otherDailyFixtures } = useMemo(() => {
    const matchedFavMatches: Array<{
      snapshot: LiveMatchOddsSnapshot;
      matchedFav: string;
      preferredMarket?: string;
      isRedFlag: boolean;
    }> = [];
    const matchedFavSet = new Set<string>();
    const otherMatches: LiveMatchOddsSnapshot[] = [];

    for (const snap of liveMatches) {
      const hitFav = favoriteTeams.find(
        (fav) =>
          matchesTeamWhole(snap.match, fav) ||
          matchesTeamWhole(snap.homeTeam, fav) ||
          matchesTeamWhole(snap.awayTeam, fav)
      );
      const isRed = redFlagBlacklist.some((r) =>
        matchesBlacklistedTeam(snap.match, r.teamName)
      );
      if (hitFav) {
        matchedFavSet.add(hitFav.toLowerCase());
        matchedFavMatches.push({
          snapshot: snap,
          matchedFav: hitFav,
          preferredMarket: favoriteMarkets[hitFav.toLowerCase()],
          isRedFlag: isRed,
        });
      } else {
        otherMatches.push(snap);
      }
    }

    const unmatched = favoriteTeams.filter(
      (fav) => !matchedFavSet.has(fav.toLowerCase())
    );

    return {
      favoriteFixturesToday: matchedFavMatches,
      unmatchedFavorites: unmatched,
      otherDailyFixtures: otherMatches,
    };
  }, [favoriteMarkets, favoriteTeams, liveMatches, redFlagBlacklist]);

  const filteredOtherFixtures = useMemo(() => {
    const q = slateSearch.trim().toLowerCase();
    if (!q) return otherDailyFixtures.slice(0, 18);
    return otherDailyFixtures
      .filter(
        (m) =>
          m.match.toLowerCase().includes(q) ||
          m.competition.toLowerCase().includes(q)
      )
      .slice(0, 24);
  }, [otherDailyFixtures, slateSearch]);

  function handleAddFixtureToDraft(
    snap: LiveMatchOddsSnapshot,
    teamLabel: string,
    defaultMarket?: string
  ) {
    const exists = draftLegs.some(
      (l) => l.match.toLowerCase() === snap.match.toLowerCase()
    );
    if (exists) return;

    const isRed = redFlagBlacklist.some((r) =>
      matchesBlacklistedTeam(snap.match, r.teamName)
    );
    const preferred =
      defaultMarket ||
      favoriteMarkets[teamLabel.toLowerCase()] ||
      (snap.homeWinOdds && snap.awayWinOdds
        ? snap.homeWinOdds <= snap.awayWinOdds
          ? '1X & Over 1.5'
          : 'X2 & Over 1.5'
        : '1X & Over 1.5');

    setDraftLegs((prev) => [
      ...prev,
      {
        id: `draft-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        teamName: teamLabel,
        match: snap.match,
        kickoffEAT: snap.kickoffEAT,
        competition: snap.competition,
        market: preferred,
        userNotes: '',
        isFavorite: favoriteTeams.some(
          (f) => f.toLowerCase() === teamLabel.toLowerCase()
        ),
        isRedFlagWarning: isRed,
      },
    ]);
  }

  function handleAddCustomFixture() {
    const cleanMatch = customMatchInput.trim();
    if (!cleanMatch) return;
    const isRed = redFlagBlacklist.some((r) =>
      matchesBlacklistedTeam(cleanMatch, r.teamName)
    );
    setDraftLegs((prev) => [
      ...prev,
      {
        id: `draft-custom-${Date.now()}`,
        teamName: cleanMatch.split(/\s+vs\.?\s+/i)[0]?.trim() || cleanMatch,
        match: cleanMatch,
        kickoffEAT: 'TBD EAT',
        competition: 'Custom Fixture',
        market: customMarketInput.trim() || '1X & Over 1.5',
        userNotes: '',
        isFavorite: favoriteTeams.some((f) => matchesTeamWhole(cleanMatch, f)),
        isRedFlagWarning: isRed,
      },
    ]);
    setCustomMatchInput('');
  }

  function handlePrefillFavoriteCustom(teamName: string) {
    setCustomMatchInput(`${teamName} vs `);
    const favMarket = favoriteMarkets[teamName.toLowerCase()];
    if (favMarket) {
      setCustomMarketInput(favMarket);
    }
  }

  function handleUpdateLegMarket(id: string, market: string) {
    setDraftLegs((prev) =>
      prev.map((leg) => (leg.id === id ? { ...leg, market } : leg))
    );
  }

  function handleUpdateLegNote(id: string, userNotes: string) {
    setDraftLegs((prev) =>
      prev.map((leg) => (leg.id === id ? { ...leg, userNotes } : leg))
    );
  }

  function handleRemoveDraftLeg(id: string) {
    setDraftLegs((prev) => prev.filter((leg) => leg.id !== id));
  }

  async function handleRunBrutalCritique() {
    if (draftLegs.length === 0 || isCritiquing) return;
    if (!isOnline) {
      setCritiqueError('You are offline. Reconnect to critique and polish your slip.');
      return;
    }

    setIsCritiquing(true);
    setCritiqueError(null);

    try {
      const res = await fetch('/api/analysis/critique', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          provider: selectedProvider,
          geminiModel: aiConfig.geminiModel,
          targetDate: selectedDate,
          stakeKES,
          userThesis,
          picks: draftLegs.map((l) => ({
            teamName: l.teamName,
            match: l.match,
            kickoffEAT: l.kickoffEAT,
            competition: l.competition,
            market: l.market,
            userNotes: l.userNotes,
          })),
          blacklistedTeams: redFlagBlacklist.map((r) => ({
            teamName: r.teamName,
            note: r.note,
          })),
          referenceWebsites: referenceWebsites
            .filter((w) => w.enabled)
            .map((w) => ({
              label: w.label,
              url: w.url,
              enabled: w.enabled,
              note: w.note,
            })),
        }),
      });

      const rawText = await res.text();
      let json: Record<string, unknown> | null = null;
      try {
        json = JSON.parse(rawText) as Record<string, unknown>;
      } catch {
        json = null;
      }

      if (!res.ok || !json) {
        const msg =
          (json && typeof json.error === 'string' && json.error) ||
          (json && typeof json.errorMessage === 'string' && json.errorMessage) ||
          `Server error (${res.status})`;
        throw new Error(msg);
      }

      const result = json as unknown as CustomAnalysisCritiqueResult;
      setActiveCritique(result);
      setSavedCritiques((prev) => {
        const next = [result, ...prev.filter((x) => x.id !== result.id)].slice(0, 20);
        saveCritiquesToStorage(next);
        return next;
      });
    } catch (err: unknown) {
      setCritiqueError(
        err instanceof Error ? err.message : 'Failed to critique slip.'
      );
    } finally {
      setIsCritiquing(false);
    }
  }

  function handleSetPolishedSlipStatus(critiqueId: string, status: SlipStatus) {
    setSavedCritiques((prev) => {
      const next = prev.map((c) =>
        c.id === critiqueId
          ? { ...c, polishedSlip: { ...c.polishedSlip, status } }
          : c
      );
      saveCritiquesToStorage(next);
      return next;
    });
    if (activeCritique && activeCritique.id === critiqueId) {
      setActiveCritique({
        ...activeCritique,
        polishedSlip: { ...activeCritique.polishedSlip, status },
      });
    }
  }

  function handleCopyPolishedSlip(slip: SharkSlip) {
    const payout = Number((slip.stakeKES * slip.totalSlipOdds).toFixed(2));
    const lines = [
      `My Polished High-Confidence Slip — ${slip.tierName} (${slip.confidenceRating})`,
      `Stake: ${slip.stakeKES.toLocaleString('en-KE')} KSh | Total Odds: ${slip.totalSlipOdds.toFixed(2)} | Payout: ${payout.toLocaleString('en-KE')} KSh`,
      ...slip.legs.map(
        (leg, i) =>
          `${i + 1}. ${leg.match} (${formatReceiptDate(leg.date)} ${formatReceiptTime(leg.kickoffEAT)}) -> ${leg.primarySelection} [${typeof leg.legOdds === 'number' ? leg.legOdds.toFixed(2) : '—'}]`
      ),
    ];
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      void navigator.clipboard.writeText(lines.join('\n')).catch(() => {});
    }
    setCopiedSlipId(slip.id);
    window.setTimeout(() => setCopiedSlipId(null), 2000);
  }

  return (
    <section aria-label="My Analysis and Custom Slip Builder" className="py-5 pb-12 space-y-6">
      {/* Header Bar */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-white">
            My Analysis &amp; Slip Critique Lab
          </h1>
          <p className="mt-0.5 text-xs text-blue-100/90">
            1. See your Favorite Teams playing today → 2. Pick teams, markets &amp; write your thesis → 3. Get a brutal AI critique &amp; polished high-confidence slip.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <input
            type="date"
            aria-label="Slate Date (EAT)"
            value={selectedDate}
            onChange={(e) => onChangeDate(e.target.value)}
            className="rounded-lg border border-blue-400/40 bg-[#0B163B] px-3 py-2 font-mono text-xs font-medium text-white focus:border-green-400 focus:outline-none tabular-nums"
          />

          <button
            type="button"
            onClick={() => void fetchTodaySlate()}
            disabled={isLoadingSlate || !isOnline}
            className="inline-flex items-center gap-1.5 rounded-lg border border-blue-300/40 bg-[#172B66] px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:border-green-400 hover:bg-[#1E3A8A] disabled:opacity-50"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${isLoadingSlate ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
            <span>Refresh Today&apos;s Fixtures</span>
          </button>

          <button
            type="button"
            onClick={() => onOpenPanel('teams')}
            className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300/40 bg-[#0B163B] px-3.5 py-2 text-xs font-semibold text-amber-200 hover:border-amber-300 hover:text-white"
          >
            <Star className="h-3.5 w-3.5 text-amber-400" aria-hidden="true" />
            <span>Manage Favorites ({favoriteTeams.length})</span>
          </button>
        </div>
      </div>

      {/* Step 1: Favorite Teams Playing Today */}
      <div className="rounded-xl border border-blue-200 bg-white p-5 text-slate-900 shadow-md">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
          <div>
            <h2 className="font-display text-base font-bold text-slate-900 flex items-center gap-2">
              <Star className="h-4 w-4 fill-amber-400 text-amber-500" aria-hidden="true" />
              <span>Your Favorite Teams Playing on {selectedDate}</span>
            </h2>
            <p className="mt-0.5 text-xs text-slate-600">
              {favoriteFixturesToday.length > 0
                ? `${favoriteFixturesToday.length} of your saved favorites have verified fixtures today. Click "Add to Slip" to pick your market.`
                : isLoadingSlate
                  ? 'Scanning live global scoreboards for your favorite teams…'
                  : favoriteTeams.length === 0
                    ? 'No favorite teams saved yet. Add favorites in the Favorites & Red-Flags tab or type a custom fixture below.'
                    : `0 of your ${favoriteTeams.length} saved favorites matched the major ESPN feed for ${selectedDate}. You can add a niche league fixture below or pick from today's global slate.`}
            </p>
          </div>
          <span className="rounded-md bg-blue-50 px-2.5 py-1 font-mono text-xs font-semibold text-blue-900">
            {liveMatches.length} Live Fixtures Synced
          </span>
        </div>

        {slateError && (
          <div className="mt-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-900">
            {slateError}
          </div>
        )}

        {favoriteFixturesToday.length > 0 && (
          <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
            {favoriteFixturesToday.map(({ snapshot, matchedFav, preferredMarket, isRedFlag }) => {
              const homeCrest = findCrest(snapshot.homeTeam);
              const awayCrest = findCrest(snapshot.awayTeam);
              const alreadyAdded = draftLegs.some(
                (l) => l.match.toLowerCase() === snapshot.match.toLowerCase()
              );

              return (
                <div
                  key={snapshot.id}
                  className={`flex flex-col justify-between rounded-xl border p-3.5 transition-colors ${
                    alreadyAdded
                      ? 'border-green-400 bg-green-50/60'
                      : isRedFlag
                        ? 'border-red-300 bg-red-50/40'
                        : 'border-slate-200 bg-slate-50/70 hover:border-blue-300'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500">
                      <span className="truncate font-semibold text-blue-900">
                        {snapshot.competition}
                      </span>
                      <span className="font-mono font-bold text-slate-700 shrink-0">
                        {snapshot.kickoffEAT}
                      </span>
                    </div>

                    <div className="my-2.5 flex items-center justify-between gap-2">
                      <div className="flex min-w-0 items-center gap-1.5">
                        <TeamCrest
                          name={homeCrest?.name || snapshot.homeTeam}
                          crestUrl={homeCrest?.crestUrl ?? null}
                          size="sm"
                        />
                        <span className="truncate text-xs font-bold text-slate-900">
                          {snapshot.homeTeam}
                        </span>
                      </div>
                      <span className="text-[10px] font-extrabold text-slate-400">VS</span>
                      <div className="flex min-w-0 items-center justify-end gap-1.5">
                        <span className="truncate text-right text-xs font-bold text-slate-900">
                          {snapshot.awayTeam}
                        </span>
                        <TeamCrest
                          name={awayCrest?.name || snapshot.awayTeam}
                          crestUrl={awayCrest?.crestUrl ?? null}
                          size="sm"
                        />
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-600">
                      {(snapshot.homeForm || snapshot.awayForm) && (
                        <span className="font-mono">
                          Form: {snapshot.homeForm || '-'} vs {snapshot.awayForm || '-'}
                        </span>
                      )}
                      {snapshot.homeWinOdds && snapshot.drawOdds && snapshot.awayWinOdds && (
                        <span className="font-mono font-semibold text-slate-800">
                          1X2: {snapshot.homeWinOdds.toFixed(2)} / {snapshot.drawOdds.toFixed(2)} /{' '}
                          {snapshot.awayWinOdds.toFixed(2)}
                        </span>
                      )}
                    </div>

                    {preferredMarket && (
                      <p className="mt-1.5 text-[11px] font-semibold text-green-800">
                        Saved Best Market ({matchedFav}): {preferredMarket}
                      </p>
                    )}

                    {isRedFlag && (
                      <p className="mt-1.5 flex items-center gap-1 text-[11px] font-bold text-red-700">
                        <AlertTriangle className="h-3 w-3 shrink-0" aria-hidden="true" />
                        <span>Contains a Red-Flagged team — AI will critique risk</span>
                      </p>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      handleAddFixtureToDraft(snapshot, matchedFav, preferredMarket)
                    }
                    disabled={alreadyAdded}
                    className={`mt-3 inline-flex w-full items-center justify-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition-colors ${
                      alreadyAdded
                        ? 'bg-green-600 text-white cursor-default'
                        : 'bg-[#172B66] text-white hover:bg-blue-700'
                    }`}
                  >
                    {alreadyAdded ? (
                      <>
                        <Check className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Added to Draft Slip</span>
                      </>
                    ) : (
                      <>
                        <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Add to My Slip</span>
                      </>
                    )}
                  </button>
                </div>
              );
            })}
          </div>
        )}

        {/* Saved Favorites not on today's ESPN slate (quick manual fixture prefill) */}
        {unmatchedFavorites.length > 0 && (
          <div className="mt-4 border-t border-slate-200 pt-3">
            <p className="text-[11px] font-semibold text-slate-600">
              Other Saved Favorites (click to prefill custom opponent if playing in another league today):
            </p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {unmatchedFavorites.map((fav) => (
                <button
                  key={fav}
                  type="button"
                  onClick={() => handlePrefillFavoriteCustom(fav)}
                  className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-800 hover:border-blue-400 hover:bg-blue-50"
                >
                  <Plus className="h-3 w-3 text-blue-700" aria-hidden="true" />
                  <span>{fav}</span>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Quick Custom Match + Browse Today's Other Live Fixtures */}
        <div className="mt-4 grid grid-cols-1 gap-3 border-t border-slate-200 pt-4 lg:grid-cols-[1fr_auto]">
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              value={customMatchInput}
              onChange={(e) => setCustomMatchInput(e.target.value)}
              placeholder="Custom fixture (e.g. Gor Mahia vs AFC Leopards)"
              className="min-w-[220px] flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none"
            />
            <input
              type="text"
              value={customMarketInput}
              onChange={(e) => setCustomMarketInput(e.target.value)}
              placeholder="Market (e.g. Home Win & Over 1.5)"
              className="w-52 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none"
            />
            <button
              type="button"
              onClick={handleAddCustomFixture}
              disabled={!customMatchInput.trim()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-bold text-white hover:bg-slate-700 disabled:opacity-40"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Add Custom Pick</span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => setShowOtherFixtures((prev) => !prev)}
            className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 px-3.5 py-2 text-xs font-semibold text-blue-900 hover:bg-blue-100"
          >
            <Search className="h-3.5 w-3.5" aria-hidden="true" />
            <span>
              {showOtherFixtures
                ? 'Hide Other Daily Fixtures'
                : `Browse Other Today Fixtures (${otherDailyFixtures.length})`}
            </span>
          </button>
        </div>

        {showOtherFixtures && (
          <div className="mt-3 rounded-lg border border-slate-200 bg-slate-50 p-3">
            <input
              type="text"
              value={slateSearch}
              onChange={(e) => setSlateSearch(e.target.value)}
              placeholder="Filter today's other fixtures by team or league…"
              className="mb-2.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-900 focus:border-blue-500 focus:outline-none"
            />
            <div className="grid max-h-60 grid-cols-1 gap-2 overflow-y-auto md:grid-cols-2 lg:grid-cols-3">
              {filteredOtherFixtures.map((snap) => {
                const added = draftLegs.some(
                  (l) => l.match.toLowerCase() === snap.match.toLowerCase()
                );
                return (
                  <button
                    key={snap.id}
                    type="button"
                    disabled={added}
                    onClick={() => handleAddFixtureToDraft(snap, snap.homeTeam)}
                    className={`flex items-center justify-between gap-2 rounded-lg border px-2.5 py-2 text-left text-xs transition-colors ${
                      added
                        ? 'border-green-300 bg-green-50 text-green-900'
                        : 'border-slate-200 bg-white text-slate-800 hover:border-blue-400'
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="truncate font-bold">{snap.match}</p>
                      <p className="truncate text-[10px] text-slate-500">
                        {snap.competition} · {snap.kickoffEAT}
                      </p>
                    </div>
                    <span className="shrink-0 font-bold text-blue-700">
                      {added ? 'Added' : '+ Add'}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Step 2: Build Your Draft Slip & Write Analysis */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="rounded-xl border border-blue-200 bg-white p-5 text-slate-900 shadow-md lg:col-span-6">
          <div className="flex items-center justify-between gap-2 border-b border-slate-200 pb-3">
            <h2 className="font-display text-base font-bold text-slate-900">
              2. My Draft Slip &amp; Analysis ({draftLegs.length} {draftLegs.length === 1 ? 'Pick' : 'Picks'})
            </h2>
            {draftLegs.length > 0 && (
              <button
                type="button"
                onClick={() => setDraftLegs([])}
                className="text-xs font-semibold text-red-700 hover:underline"
              >
                Clear All
              </button>
            )}
          </div>

          {draftLegs.length === 0 ? (
            <div className="my-6 rounded-lg border border-dashed border-slate-300 bg-slate-50 px-4 py-8 text-center text-xs text-slate-500">
              Add your favorite teams playing today (or any custom fixture) above to select your markets and get a brutal AI audit.
            </div>
          ) : (
            <div className="mt-4 space-y-3">
              {draftLegs.map((leg, idx) => (
                <div
                  key={leg.id}
                  className={`rounded-xl border p-3.5 ${
                    leg.isRedFlagWarning
                      ? 'border-red-300 bg-red-50/40'
                      : 'border-slate-200 bg-slate-50/70'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-xs font-bold text-slate-900">
                        {idx + 1}. {leg.match}
                      </p>
                      <p className="text-[11px] text-slate-500">
                        {leg.competition} · {leg.kickoffEAT}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleRemoveDraftLeg(leg.id)}
                      aria-label={`Remove ${leg.match}`}
                      className="rounded p-1 text-slate-400 hover:bg-red-100 hover:text-red-700"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>

                  {leg.isRedFlagWarning && (
                    <p className="mt-1.5 flex items-center gap-1 text-[11px] font-bold text-red-700">
                      <ShieldAlert className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span>Red-Flag Warning: this team is blacklisted!</span>
                    </p>
                  )}

                  <div className="mt-2.5">
                    <label className="block text-[11px] font-semibold text-slate-700">
                      Your Selected Market
                    </label>
                    <input
                      type="text"
                      value={leg.market}
                      onChange={(e) => handleUpdateLegMarket(leg.id, e.target.value)}
                      className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-bold text-slate-900 focus:border-blue-500 focus:outline-none"
                    />
                    <div className="mt-1.5 flex flex-wrap gap-1">
                      {QUICK_MARKETS.map((qm) => (
                        <button
                          key={qm}
                          type="button"
                          onClick={() => handleUpdateLegMarket(leg.id, qm)}
                          className={`rounded px-2 py-0.5 text-[10px] font-semibold transition-colors ${
                            leg.market === qm
                              ? 'bg-[#172B66] text-white'
                              : 'border border-slate-200 bg-white text-slate-600 hover:border-blue-400 hover:text-slate-900'
                          }`}
                        >
                          {qm}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="mt-2">
                    <input
                      type="text"
                      value={leg.userNotes || ''}
                      onChange={(e) => handleUpdateLegNote(leg.id, e.target.value)}
                      placeholder="Optional note: why you picked this market (e.g. strong home form, key striker back)…"
                      className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] text-slate-700 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none"
                    />
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Stake & Overall Written Analysis */}
          <div className="mt-4 space-y-3 border-t border-slate-200 pt-4">
            <div className="flex items-center gap-3">
              <label className="text-xs font-bold text-slate-800 whitespace-nowrap">
                Proposed Stake (KSh):
              </label>
              <input
                type="number"
                min={50}
                step={50}
                value={stakeKES}
                onChange={(e) => setStakeKES(Math.max(0, Number(e.target.value) || 0))}
                className="w-32 rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-mono text-xs font-bold text-slate-900 focus:border-blue-500 focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="user-overall-thesis"
                className="block text-xs font-bold text-slate-800"
              >
                My Overall Analysis / Thesis (the AI will brutally stress-test your logic)
              </label>
              <textarea
                id="user-overall-thesis"
                rows={3}
                value={userThesis}
                onChange={(e) => setUserThesis(e.target.value)}
                placeholder="Write your reasoning here (e.g., 'Arsenal have won 5 straight at home and opponent rotated midweek; backing Arsenal + Over 1.5 as anchor...')"
                className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs leading-relaxed text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none"
              />
            </div>

            {critiqueError && (
              <div
                role="alert"
                className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-900"
              >
                <strong>Audit Error: </strong>
                {critiqueError}
              </div>
            )}

            <button
              type="button"
              onClick={() => void handleRunBrutalCritique()}
              disabled={draftLegs.length === 0 || isCritiquing || !isOnline}
              className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-green-600 px-4 py-2.5 text-xs font-bold text-white transition-colors hover:bg-green-500 disabled:cursor-not-allowed disabled:bg-slate-300 disabled:text-slate-600"
            >
              {isCritiquing ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  <span>Auditing Picks &amp; Polishing High-Confidence Slip…</span>
                </>
              ) : (
                <>
                  <Flame className="h-4 w-4" aria-hidden="true" />
                  <span>Brutally Critique &amp; Generate Polished Slip</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Step 3: Brutal Critique & Polished High-Confidence Slip Output */}
        <div className="space-y-5 lg:col-span-6">
          {!activeCritique && !isCritiquing ? (
            <div className="rounded-xl border border-blue-300/40 bg-white/95 px-6 py-12 text-center text-slate-900 shadow-md">
              <ShieldCheck className="mx-auto h-8 w-8 text-blue-700" aria-hidden="true" />
              <p className="mt-2 font-display text-base font-bold text-slate-900">
                Awaiting Your Slip &amp; Analysis
              </p>
              <p className="mx-auto mt-1 max-w-sm text-xs leading-relaxed text-slate-600">
                Select your favorite teams playing today, pick your markets, add your reasoning, and click Critique. The Shark auditor will tear apart weak picks, validate sharp edges, and compile a polished high-confidence slip.
              </p>
            </div>
          ) : isCritiquing ? (
            <div className="rounded-xl border border-blue-200 bg-white px-6 py-14 text-center text-slate-900 shadow-md">
              <Loader2 className="mx-auto h-7 w-7 animate-spin text-green-600" aria-hidden="true" />
              <p className="mt-3 font-display text-sm font-bold text-slate-900">
                Cross-Checking Your Picks Against Live Odds, Sofascore, Flashscore &amp; Team News…
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Inspecting rotation traps, line pricing, and market alternatives.
              </p>
            </div>
          ) : activeCritique ? (
            <>
              {/* Brutal Critique Verdict Card */}
              <div className="rounded-xl border border-blue-200 bg-white p-5 text-slate-900 shadow-md">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
                  <div className="flex items-center gap-2">
                    <span
                      className={`rounded-md px-2.5 py-1 text-xs font-extrabold ${
                        activeCritique.overallVerdict === 'STRONG SLIP'
                          ? 'bg-green-100 text-green-800'
                          : activeCritique.overallVerdict === 'HIGH-RISK TRAP'
                            ? 'bg-red-100 text-red-800'
                            : 'bg-amber-100 text-amber-900'
                      }`}
                    >
                      {activeCritique.overallVerdict}
                    </span>
                    <span className="font-mono text-[11px] text-slate-500">
                      {activeCritique.analyzedAtEAT} · {(activeCritique.latencyMs / 1000).toFixed(1)}s
                    </span>
                  </div>
                  <span className="text-[11px] font-semibold text-blue-800">
                    {activeCritique.providerUsed}
                  </span>
                </div>

                <p className="mt-3 text-xs leading-relaxed text-slate-800">
                  {activeCritique.overallCritique}
                </p>

                {/* Leg-by-Leg Brutal Feedback */}
                <div className="mt-4 space-y-2.5">
                  {activeCritique.legCritiques.map((item, idx) => {
                    const badgeCls =
                      item.verdict === 'RECOMMEND'
                        ? 'bg-green-100 text-green-800 border-green-300'
                        : item.verdict === 'REJECT'
                          ? 'bg-red-100 text-red-800 border-red-300'
                          : 'bg-amber-100 text-amber-900 border-amber-300';

                    return (
                      <div
                        key={`${item.match}-${idx}`}
                        className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-bold text-slate-900">{item.match}</span>
                          <span className={`rounded border px-2 py-0.5 text-[10px] font-extrabold ${badgeCls}`}>
                            {item.verdict}
                          </span>
                        </div>

                        <p className="mt-1 text-[11px] text-slate-600">
                          <strong>Your Pick:</strong> {item.userMarket}{' '}
                          <span className="mx-1 text-slate-400">→</span>
                          <strong className="text-blue-900">Polished:</strong>{' '}
                          <span className="font-bold text-slate-900">
                            {item.polishedMarket} ({item.legOdds.toFixed(2)})
                          </span>
                        </p>

                        <p className="mt-1.5 leading-snug text-slate-800">
                          {item.brutalCritique}
                        </p>

                        {item.trendSummary && (
                          <p className="mt-1 flex items-center gap-1 text-[11px] text-slate-600">
                            <TrendingUp className="h-3 w-3 text-blue-700 shrink-0" aria-hidden="true" />
                            <span>{item.trendSummary}</span>
                          </p>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Polished High-Confidence Receipt Card */}
              <article className="overflow-hidden rounded-xl border border-slate-200 bg-white text-slate-900 shadow-md">
                <div className="flex items-center justify-between gap-2 border-b border-slate-200 bg-slate-50 px-4 py-2.5">
                  <div className="flex items-center gap-2">
                    <Sparkles className="h-4 w-4 text-green-700 shrink-0" aria-hidden="true" />
                    <p className="text-xs font-bold text-slate-900">
                      {activeCritique.polishedSlip.tierName}
                    </p>
                  </div>

                  <div className="flex items-center gap-0.5 rounded-md border border-slate-200 bg-white p-0.5">
                    {(['WIN', 'LOSS', 'PENDING'] as SlipStatus[]).map((st) => {
                      const active = activeCritique.polishedSlip.status === st;
                      const cls = active
                        ? st === 'WIN'
                          ? 'bg-green-600 text-white'
                          : st === 'LOSS'
                            ? 'bg-red-600 text-white'
                            : 'bg-[#5B21B6] text-white'
                        : 'text-slate-500 hover:text-slate-900';
                      return (
                        <button
                          key={st}
                          type="button"
                          onClick={() => handleSetPolishedSlipStatus(activeCritique.id, st)}
                          className={`rounded px-2 py-0.5 text-[10px] font-bold transition-colors ${cls}`}
                        >
                          {st}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="space-y-1.5 border-b border-slate-200 px-4 py-3 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 font-bold text-slate-900">
                      <Layers className="h-3.5 w-3.5 text-slate-700" aria-hidden="true" />
                      <span>Number of events: {activeCritique.polishedSlip.legs.length}</span>
                    </span>
                    <span className="font-bold text-green-700">
                      {activeCritique.polishedSlip.confidenceRating}
                    </span>
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <span className="text-slate-500">Stake:</span>
                    <span className="font-bold text-slate-900 tabular-nums">
                      {activeCritique.polishedSlip.stakeKES.toLocaleString('en-KE')} KSh
                    </span>
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <span className="text-slate-500">Minimum payout:</span>
                    <span className="font-bold text-slate-900 tabular-nums">
                      {Number(
                        (
                          activeCritique.polishedSlip.stakeKES *
                          activeCritique.polishedSlip.totalSlipOdds
                        ).toFixed(2)
                      ).toLocaleString('en-KE')}{' '}
                      KSh
                      <span className="ml-1.5 font-mono text-[11px] font-semibold text-slate-500">
                        ({activeCritique.polishedSlip.totalSlipOdds.toFixed(2)})
                      </span>
                    </span>
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <span className="text-slate-500">Status:</span>
                    <span
                      className={`inline-flex items-center gap-1 font-bold ${
                        activeCritique.polishedSlip.status === 'WIN'
                          ? 'text-green-700'
                          : activeCritique.polishedSlip.status === 'LOSS'
                            ? 'text-red-700'
                            : 'text-[#5B21B6]'
                      }`}
                    >
                      {activeCritique.polishedSlip.status === 'LOSS' ? (
                        <XCircle className="h-3.5 w-3.5 fill-red-600 text-white" aria-hidden="true" />
                      ) : (
                        <CheckCircle2
                          className={`h-3.5 w-3.5 ${
                            activeCritique.polishedSlip.status === 'WIN'
                              ? 'fill-green-600 text-white'
                              : 'fill-[#5B21B6] text-white'
                          }`}
                          aria-hidden="true"
                        />
                      )}
                      <span>
                        {activeCritique.polishedSlip.status === 'WIN'
                          ? 'Won'
                          : activeCritique.polishedSlip.status === 'LOSS'
                            ? 'Lost'
                            : 'Accepted'}
                      </span>
                    </span>
                  </div>
                </div>

                <div className="divide-y divide-slate-200">
                  {activeCritique.polishedSlip.legs.map((leg) => {
                    const { home, away } = splitMatchTeams(leg.match);
                    const homeCrest = findCrest(home);
                    const awayCrest = findCrest(away);
                    return (
                      <div key={leg.id} className="px-4 py-3 text-xs">
                        <div className="flex items-center justify-between text-[11px] text-slate-500">
                          <span className="truncate">{leg.competition}</span>
                          <span className="font-mono shrink-0">
                            {formatReceiptDate(leg.date)} ({formatReceiptTime(leg.kickoffEAT)})
                          </span>
                        </div>

                        <div className="my-2.5 grid grid-cols-[1fr_auto_1fr] items-center gap-2">
                          <div className="flex min-w-0 items-center justify-end gap-1.5">
                            <span className="truncate font-semibold text-slate-900">{home}</span>
                            <TeamCrest
                              name={homeCrest?.name || home}
                              crestUrl={homeCrest?.crestUrl ?? null}
                              size="sm"
                            />
                          </div>
                          <span className="px-1 font-extrabold text-slate-900">VS</span>
                          <div className="flex min-w-0 items-center justify-start gap-1.5">
                            <TeamCrest
                              name={awayCrest?.name || away}
                              crestUrl={awayCrest?.crestUrl ?? null}
                              size="sm"
                            />
                            <span className="truncate font-semibold text-slate-900">{away}</span>
                          </div>
                        </div>

                        <div className="flex items-baseline justify-between gap-2">
                          <span className="font-bold text-slate-900">{leg.primarySelection}</span>
                          <span className="font-mono font-bold text-slate-900">
                            {typeof leg.legOdds === 'number' ? leg.legOdds.toFixed(2) : '—'}
                          </span>
                        </div>

                        {leg.trendSummary && (
                          <p className="mt-1 text-[11px] text-slate-600">{leg.trendSummary}</p>
                        )}
                        {leg.rationale && (
                          <p className="mt-1 text-[11px] leading-snug text-slate-600">
                            {leg.rationale}
                          </p>
                        )}
                      </div>
                    );
                  })}
                </div>

                <div className="border-t border-slate-100 bg-white p-2.5">
                  <button
                    type="button"
                    onClick={() => handleCopyPolishedSlip(activeCritique.polishedSlip)}
                    className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#E9DDFB] px-4 py-2.5 text-xs font-bold tracking-wide text-[#4C1D95] transition-colors hover:bg-[#DDD0F7]"
                  >
                    {copiedSlipId === activeCritique.polishedSlip.id ? (
                      <>
                        <Check className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>COPIED POLISHED SLIP</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>DUPLICATE / COPY POLISHED SLIP</span>
                      </>
                    )}
                  </button>
                </div>
              </article>

              {activeCritique.sources.length > 0 && (
                <div className="rounded-xl border border-blue-400/30 bg-[#0B163B]/75 px-4 py-3 text-xs text-blue-100">
                  <p className="font-semibold text-white">
                    Audit Verification Sources ({activeCritique.sources.length})
                  </p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {activeCritique.sources.slice(0, 8).map((src) => (
                      <a
                        key={src.uri}
                        href={src.uri}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 rounded border border-blue-400/30 bg-[#172B66]/80 px-2 py-0.5 text-[11px] text-blue-100 hover:border-green-400 hover:text-white"
                      >
                        <span className="max-w-[180px] truncate">{src.title}</span>
                        <ExternalLink className="h-2.5 w-2.5 shrink-0" aria-hidden="true" />
                      </a>
                    ))}
                  </div>
                </div>
              )}
            </>
          ) : null}

          {/* Recent Saved Polished Slips History */}
          {savedCritiques.length > 1 && (
            <div className="rounded-xl border border-blue-400/30 bg-[#0B163B]/80 p-4 text-xs text-blue-100">
              <p className="font-bold text-white">Saved Custom Slip Audits ({savedCritiques.length})</p>
              <div className="mt-2 space-y-1.5">
                {savedCritiques.slice(0, 5).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setActiveCritique(item)}
                    className={`flex w-full items-center justify-between gap-2 rounded-lg border px-3 py-2 text-left transition-colors ${
                      activeCritique?.id === item.id
                        ? 'border-green-400 bg-[#172B66] text-white'
                        : 'border-blue-400/20 bg-[#0A1336]/60 text-blue-100 hover:border-blue-300'
                    }`}
                  >
                    <span className="truncate font-semibold">
                      {item.dateEAT} · {item.overallVerdict} ({item.polishedSlip.legs.length} legs @{' '}
                      {item.polishedSlip.totalSlipOdds.toFixed(2)})
                    </span>
                    <span className="font-mono text-[11px] font-bold shrink-0">
                      {item.polishedSlip.status}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
