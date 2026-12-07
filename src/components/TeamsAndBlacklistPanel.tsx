import { FormEvent, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Globe,
  Heart,
  Plus,
  RefreshCw,
  ShieldBan,
  Trash2,
  X,
} from 'lucide-react';
import {
  CatalogTeam,
  RedFlagEntry,
  RedFlagFixtureAlert,
  ReferenceWebsite,
  TeamCatalogPayload,
} from '../types/shark';
import { GlobalTeamDirectory, TeamCrest } from './GlobalTeamDirectory';
import { ReferenceWebsitesCard } from './ReferenceWebsitesCard';

const BEST_MARKET_PRESETS = [
  'Win & Over 1.5',
  'Team Win (1X2)',
  '1X / Double Chance & Over 1.5',
  'X2 / Double Chance & Over 1.5',
  'Over 1.5 Goals',
  'Over 2.5 Goals',
  'BTTS Yes',
  'Win Either Half',
  'Draw No Bet',
  'Over 1.5 Team Goals',
  'Over 8.5 Corners',
];

type TeamsSubTab = 'favorites' | 'redflag' | 'websites';

interface TeamsAndBlacklistPanelProps {
  teamCatalog: TeamCatalogPayload;
  isOnline: boolean;
  isSyncingCatalog: boolean;
  onSyncCatalog: (forceRefresh?: boolean) => void;
  favoriteTeams: string[];
  favoriteMarkets: Record<string, string>;
  onAddFavoriteTeam: (team: string, bestMarket?: string) => void;
  onRemoveFavoriteTeam: (team: string) => void;
  onToggleFavoriteTeam: (team: string) => void;
  onChangeFavoriteMarket: (team: string, market: string) => void;
  customMatchesToday: string;
  onChangeCustomMatchesToday: (value: string) => void;
  redFlagBlacklist: RedFlagEntry[];
  redFlagFixtures: RedFlagFixtureAlert[];
  isCheckingRedFlagFixtures: boolean;
  onRefreshRedFlagFixtures: () => void;
  onAddRedFlag: (teamName: string, note: string) => void;
  onRemoveRedFlag: (id: string) => void;
  onToggleRedFlagTeam: (teamName: string) => void;
  referenceWebsites: ReferenceWebsite[];
  onAddWebsite: (label: string, url: string, note: string) => void;
  onToggleWebsite: (id: string) => void;
  onRemoveWebsite: (id: string) => void;
  onResetDefaultWebsites: () => void;
  blockedAlerts: string[];
  onDismissBlockedAlerts: () => void;
}

export function TeamsAndBlacklistPanel({
  teamCatalog,
  isOnline,
  isSyncingCatalog,
  onSyncCatalog,
  favoriteTeams,
  favoriteMarkets,
  onAddFavoriteTeam,
  onRemoveFavoriteTeam,
  onToggleFavoriteTeam,
  onChangeFavoriteMarket,
  customMatchesToday,
  onChangeCustomMatchesToday,
  redFlagBlacklist,
  redFlagFixtures,
  isCheckingRedFlagFixtures,
  onRefreshRedFlagFixtures,
  onAddRedFlag,
  onRemoveRedFlag,
  onToggleRedFlagTeam,
  referenceWebsites,
  onAddWebsite,
  onToggleWebsite,
  onRemoveWebsite,
  onResetDefaultWebsites,
  blockedAlerts,
  onDismissBlockedAlerts,
}: TeamsAndBlacklistPanelProps) {
  const [subTab, setSubTab] = useState<TeamsSubTab>('favorites');
  const [newFavoriteInput, setNewFavoriteInput] = useState('');
  const [newFavoriteMarketInput, setNewFavoriteMarketInput] = useState('');
  const [blacklistTeamInput, setBlacklistTeamInput] = useState('');
  const [blacklistNoteInput, setBlacklistNoteInput] = useState('');

  const [showFavSuggestions, setShowFavSuggestions] = useState(false);
  const [showRedFlagSuggestions, setShowRedFlagSuggestions] = useState(false);

  const catalogByName = useMemo(() => {
    const map = new Map<string, CatalogTeam>();
    for (const team of teamCatalog.teams) {
      map.set(team.name.toLowerCase(), team);
    }
    return map;
  }, [teamCatalog.teams]);

  const favPrefixMatches = useMemo(() => {
    const q = newFavoriteInput
      .trim()
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '');
    if (q.length < 3) return [];
    return teamCatalog.teams
      .filter((t) =>
        t.name
          .toLowerCase()
          .normalize('NFD')
          .replace(/[\u0300-\u036f]/g, '')
          .startsWith(q)
      )
      .slice(0, 8);
  }, [newFavoriteInput, teamCatalog.teams]);

  const redFlagPrefixMatches = useMemo(() => {
    const q = blacklistTeamInput
      .trim()
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '');
    if (q.length < 3) return [];
    return teamCatalog.teams
      .filter((t) =>
        t.name
          .toLowerCase()
          .normalize('NFD')
          .replace(/[\u0300-\u036f]/g, '')
          .startsWith(q)
      )
      .slice(0, 8);
  }, [blacklistTeamInput, teamCatalog.teams]);

  function handleSubmitFavorite(e: FormEvent) {
    e.preventDefault();
    const trimmed = newFavoriteInput.trim();
    if (!trimmed) return;
    onAddFavoriteTeam(trimmed, newFavoriteMarketInput.trim());
    setNewFavoriteInput('');
    setNewFavoriteMarketInput('');
    setShowFavSuggestions(false);
  }

  function handleSubmitBlacklist(e: FormEvent) {
    e.preventDefault();
    const trimmedTeam = blacklistTeamInput.trim();
    if (!trimmedTeam) return;
    onAddRedFlag(trimmedTeam, blacklistNoteInput.trim());
    setBlacklistTeamInput('');
    setBlacklistNoteInput('');
    setShowRedFlagSuggestions(false);
  }

  const customMatchCount = customMatchesToday
    .split(/[\n,;]+/)
    .map((s) => s.trim())
    .filter(Boolean).length;

  const enabledWebsitesCount = referenceWebsites.filter((w) => w.enabled).length;

  return (
    <section
      id="teams-blacklist"
      aria-label="My Favorites, Red-Flag Caveats, Reference Websites, and Global Football Teams Database"
      className="mt-6 space-y-6"
    >
      <datalist id="best-market-presets">
        {BEST_MARKET_PRESETS.map((preset) => (
          <option key={preset} value={preset} />
        ))}
      </datalist>

      {/* Sub-Tabs Navigation: Choose Favorite vs Red-Flag vs Reference Websites */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-blue-400/30 bg-[#0B163B]/90 px-4 py-3 text-white shadow-md">
        <div
          role="tablist"
          aria-label="Team management sections"
          className="flex flex-wrap items-center gap-2"
        >
          <button
            type="button"
            role="tab"
            aria-selected={subTab === 'favorites'}
            onClick={() => setSubTab('favorites')}
            className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-bold transition-colors whitespace-nowrap shrink-0 ${
              subTab === 'favorites'
                ? 'bg-green-500 text-slate-950'
                : 'bg-[#172B66] text-blue-100 hover:bg-[#1E3A8A] hover:text-white'
            }`}
          >
            <Heart className="h-3.5 w-3.5" aria-hidden="true" />
            <span>My Favorites ({favoriteTeams.length})</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={subTab === 'redflag'}
            onClick={() => setSubTab('redflag')}
            className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-bold transition-colors whitespace-nowrap shrink-0 ${
              subTab === 'redflag'
                ? 'bg-red-600 text-white'
                : 'bg-[#172B66] text-blue-100 hover:bg-red-900/60 hover:text-white'
            }`}
          >
            <ShieldBan className="h-3.5 w-3.5" aria-hidden="true" />
            <span>
              Red-Flag Teams ({redFlagBlacklist.length})
              {redFlagFixtures.length > 0 ? ` · ${redFlagFixtures.length} Playing Today!` : ''}
            </span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={subTab === 'websites'}
            onClick={() => setSubTab('websites')}
            className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-bold transition-colors whitespace-nowrap shrink-0 ${
              subTab === 'websites'
                ? 'bg-blue-500 text-white'
                : 'bg-[#172B66] text-blue-100 hover:bg-[#1E3A8A] hover:text-white'
            }`}
          >
            <Globe className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Reference Websites ({enabledWebsitesCount})</span>
          </button>
        </div>

        <p className="text-[11px] text-blue-100/85">
          Pick <strong>Favorite</strong> or <strong>Red-Flag</strong> on any team in the Global Database below.
        </p>
      </div>

      {/* Hard-Block Alert Banner */}
      {blockedAlerts.length > 0 && (
        <div
          role="alert"
          className="flex items-start justify-between gap-4 rounded-xl border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-950 shadow-md"
        >
          <div className="flex items-start gap-2.5">
            <AlertTriangle
              className="mt-0.5 h-4 w-4 text-red-700 shrink-0"
              aria-hidden="true"
            />
            <div className="space-y-1">
              {blockedAlerts.map((team) => (
                <p key={team} className="font-bold text-red-950">
                  RED-FLAGGED: {team}
                </p>
              ))}
              <p className="text-xs text-red-800">
                Moved to your Red-Flag Blacklist and stripped from automated slips to protect your 10,000 KES bankroll.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onDismissBlockedAlerts}
            aria-label="Dismiss blacklist alert"
            className="rounded p-1 text-red-700 hover:bg-red-100 hover:text-red-950 shrink-0"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      )}

      {/* SUB-TAB 1: MY FAVORITES & TODAY'S CUSTOM MATCHES */}
      {subTab === 'favorites' && (
        <div className="space-y-6">
          <div className="rounded-xl border border-blue-200 bg-white p-5 text-slate-900 shadow-md">
            <div className="flex flex-col gap-3 border-b border-blue-100 pb-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h1 className="flex items-center gap-2 font-display text-lg font-bold text-slate-900">
                  <Heart className="h-4 w-4 fill-green-600 text-green-600" aria-hidden="true" />
                  <span>My Favorites</span>
                </h1>
                <p className="mt-0.5 text-xs text-slate-600">
                  Set the best market for each favorite team (e.g. &ldquo;Win &amp; Over 1.5&rdquo;). Phase 1 of Deep Search integrates these playing teams first.
                </p>
              </div>

              <span className="font-mono text-xs font-semibold text-green-800 tabular-nums">
                {favoriteTeams.length} Favorite{favoriteTeams.length === 1 ? '' : 's'} Saved
              </span>
            </div>

            <form
              onSubmit={handleSubmitFavorite}
              className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-12"
            >
              <div className="relative sm:col-span-6">
                <label htmlFor="add-favorite-team" className="sr-only">
                  Add custom favorite club or national team
                </label>
                <input
                  id="add-favorite-team"
                  type="text"
                  value={newFavoriteInput}
                  onChange={(e) => {
                    setNewFavoriteInput(e.target.value);
                    setShowFavSuggestions(e.target.value.trim().length >= 3);
                  }}
                  onFocus={() => {
                    if (newFavoriteInput.trim().length >= 3) {
                      setShowFavSuggestions(true);
                    }
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Escape') setShowFavSuggestions(false);
                  }}
                  placeholder="Type 3 letters to auto-populate (e.g. Ars, Bar, Gor)…"
                  className="w-full rounded-lg border border-blue-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:bg-white focus:outline-none"
                />
                {showFavSuggestions && favPrefixMatches.length > 0 && (
                  <ul className="absolute left-0 right-0 top-full z-20 mt-1 max-h-52 overflow-y-auto rounded-lg border border-blue-200 bg-white shadow-lg divide-y divide-slate-100">
                    {favPrefixMatches.map((team) => (
                      <li key={`fav-ac-${team.id}`}>
                        <button
                          type="button"
                          onClick={() => {
                            setNewFavoriteInput(team.name);
                            setShowFavSuggestions(false);
                          }}
                          className="flex w-full items-center gap-2 px-3 py-2 text-left text-xs hover:bg-green-50"
                        >
                          <TeamCrest
                            name={team.name}
                            crestUrl={team.crestUrl}
                            size="sm"
                          />
                          <div className="min-w-0">
                            <p className="truncate font-bold text-slate-900">
                              {team.name}
                            </p>
                            <p className="truncate text-[10px] text-slate-500">
                              {team.league} · {team.country}
                            </p>
                          </div>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div className="sm:col-span-4">
                <label htmlFor="add-favorite-market" className="sr-only">
                  Best market for this team
                </label>
                <input
                  id="add-favorite-market"
                  type="text"
                  list="best-market-presets"
                  value={newFavoriteMarketInput}
                  onChange={(e) => setNewFavoriteMarketInput(e.target.value)}
                  placeholder="Best market (e.g. Win & Over 1.5)"
                  className="w-full rounded-lg border border-blue-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-green-600 focus:bg-white focus:outline-none"
                />
              </div>

              <div className="sm:col-span-2">
                <button
                  type="submit"
                  className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-green-700 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-green-600 whitespace-nowrap"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Add Favorite</span>
                </button>
              </div>
            </form>

            {favoriteTeams.length === 0 ? (
              <p className="mt-3 text-xs text-slate-500">
                No favorite teams saved yet. Pick Favorite on any team in the Global Football Teams Database below, then indicate its best market.
              </p>
            ) : (
              <ul className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {favoriteTeams.map((teamName) => {
                  const meta = catalogByName.get(teamName.toLowerCase());
                  const currentMarket = favoriteMarkets[teamName.toLowerCase()] ?? '';
                  const inputId = `fav-market-${teamName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;

                  return (
                    <li
                      key={teamName}
                      className="flex flex-col justify-between gap-2.5 rounded-xl border border-green-200 bg-green-50/70 p-3 text-xs text-slate-900"
                    >
                      <div className="flex items-center justify-between gap-2.5">
                        <div className="flex min-w-0 items-center gap-2.5">
                          <TeamCrest
                            name={meta?.name || teamName}
                            crestUrl={meta?.crestUrl ?? null}
                            size="sm"
                          />
                          <div className="min-w-0">
                            <p className="truncate font-bold text-slate-900">
                              {meta?.name || teamName}
                            </p>
                            <p className="truncate text-[11px] text-slate-600">
                              {meta
                                ? `${meta.league} · ${meta.country}`
                                : 'Custom Saved Team'}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => onToggleRedFlagTeam(teamName)}
                            title={`Move ${teamName} to Red-Flag Blacklist`}
                            aria-label={`Move ${teamName} to Red-Flag`}
                            className="rounded p-1.5 text-red-700 transition-colors hover:bg-red-100"
                          >
                            <ShieldBan className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>

                          <button
                            type="button"
                            onClick={() => onRemoveFavoriteTeam(teamName)}
                            aria-label={`Remove ${teamName} from My Favorites`}
                            className="rounded p-1.5 text-slate-500 transition-colors hover:bg-red-50 hover:text-red-700"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      </div>

                      <div>
                        <label
                          htmlFor={inputId}
                          className="block text-[10px] font-bold uppercase tracking-wide text-green-900"
                        >
                          Best Market Preference
                        </label>
                        <input
                          id={inputId}
                          type="text"
                          list="best-market-presets"
                          value={currentMarket}
                          onChange={(e) =>
                            onChangeFavoriteMarket(teamName, e.target.value)
                          }
                          placeholder={`e.g. ${meta?.name || teamName} Win & Over 1.5`}
                          className="mt-1 w-full rounded-lg border border-green-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-900 placeholder:font-normal placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
                        />
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          <div className="rounded-xl border border-blue-200 bg-white p-5 text-slate-900 shadow-md">
            <div className="flex items-baseline justify-between gap-2">
              <label
                htmlFor="todays-custom-matches"
                className="block font-display text-base font-bold text-slate-900"
              >
                Today&apos;s Custom Matches
              </label>
              <span className="font-mono text-xs text-slate-500 tabular-nums">
                {customMatchCount} Custom Today
              </span>
            </div>
            <p className="mt-1 text-xs text-slate-600">
              Comma or line separated · Merged with My Favorites and auto-checked against your Red-Flag Blacklist.
            </p>
            <textarea
              id="todays-custom-matches"
              rows={3}
              value={customMatchesToday}
              onChange={(e) => onChangeCustomMatchesToday(e.target.value)}
              placeholder="Enter specific teams or matchups playing today (e.g. Liverpool, Bayern Munich, Leverkusen vs Frankfurt)"
              className="mt-3 w-full rounded-lg border border-blue-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:bg-white focus:outline-none"
            />
          </div>
        </div>
      )}

      {/* SUB-TAB 2: RED-FLAG TEAMS, LIVE FIXTURE SCHEDULE & RISK CAVEATS */}
      {subTab === 'redflag' && (
        <div className="space-y-6">
          {/* Live Match Watch & Risk Caveat Panel */}
          <div className="rounded-xl border border-amber-300 bg-amber-50 p-5 text-amber-950 shadow-md">
            <div className="flex flex-col gap-3 border-b border-amber-200 pb-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="flex items-center gap-2 font-display text-base font-bold text-amber-950">
                  <AlertTriangle className="h-4 w-4 text-red-700" aria-hidden="true" />
                  <span>Red-Flagged Teams Playing Today — Risk Caveats</span>
                </h2>
                <p className="mt-0.5 text-xs text-amber-900">
                  Shows when your red-flagged clubs are playing today so you never bet on them by mistake, or see the exact risk warning if you decide to back them manually.
                </p>
              </div>

              <button
                type="button"
                onClick={onRefreshRedFlagFixtures}
                disabled={!isOnline || isCheckingRedFlagFixtures || redFlagBlacklist.length === 0}
                className="inline-flex items-center gap-1.5 rounded-lg border border-amber-400 bg-white px-3 py-1.5 text-xs font-semibold text-amber-950 transition-colors hover:bg-amber-100 disabled:cursor-not-allowed disabled:opacity-50 whitespace-nowrap shrink-0"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${isCheckingRedFlagFixtures ? 'animate-spin' : ''}`}
                  aria-hidden="true"
                />
                <span>
                  {isCheckingRedFlagFixtures ? 'Checking Schedule…' : "Check Today's Schedule"}
                </span>
              </button>
            </div>

            {redFlagBlacklist.length === 0 ? (
              <p className="mt-3 text-xs text-amber-900/80">
                Add teams to your Red-Flag Blacklist below (or click Red-Flag on any team in the Global Database) to track when they play and get automatic risk caveats.
              </p>
            ) : redFlagFixtures.length === 0 ? (
              <p className="mt-3 text-xs font-medium text-amber-900">
                No scheduled matches found today across checked leagues for your {redFlagBlacklist.length} red-flagged team{redFlagBlacklist.length === 1 ? '' : 's'}.
              </p>
            ) : (
              <ul className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2">
                {redFlagFixtures.map((fix, idx) => (
                  <li
                    key={`${fix.teamName}-${fix.match}-${idx}`}
                    className="rounded-xl border border-red-300 bg-white p-3.5 text-xs text-slate-900 shadow-sm"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 font-bold text-red-800">
                        <ShieldBan className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>RED-FLAG: {fix.teamName}</span>
                      </span>
                      <span className="font-mono text-[11px] font-bold text-slate-700 tabular-nums">
                        {fix.kickoffEAT} · {fix.dateEAT}
                      </span>
                    </div>
                    <p className="mt-1 text-sm font-bold text-slate-900">
                      {fix.match}
                    </p>
                    <p className="text-[11px] font-semibold text-blue-900">
                      {fix.competition}
                    </p>
                    <p className="mt-2 rounded-lg border border-red-200 bg-red-50 px-2.5 py-2 text-[11px] font-medium leading-relaxed text-red-950">
                      {fix.caveat}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* Red-Flag Management List */}
          <div className="rounded-xl border border-red-300 bg-red-50 p-5 text-red-950 shadow-md">
            <div className="flex items-baseline justify-between gap-2">
              <h2 className="flex items-center gap-2 font-display text-base font-bold text-red-950">
                <ShieldBan className="h-4 w-4 text-red-700" aria-hidden="true" />
                <span>Red-Flag Team Blacklist</span>
              </h2>
              <span className="font-mono text-xs font-semibold text-red-800 tabular-nums">
                {redFlagBlacklist.length} Blocked
              </span>
            </div>

            <p className="mt-1 text-xs text-red-900/85">
              Hard-Block Rule: Every team here is permanently excluded from generated slips, flagged with live match caveats, and stripped from Today&apos;s Custom Matches.
            </p>

            <form onSubmit={handleSubmitBlacklist} className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-12">
              <div className="relative sm:col-span-5">
                <label htmlFor="blacklist-team-name" className="sr-only">
                  Blacklisted team name
                </label>
                <input
                  id="blacklist-team-name"
                  type="text"
                  value={blacklistTeamInput}
                  onChange={(e) => {
                    setBlacklistTeamInput(e.target.value);
                    setShowRedFlagSuggestions(e.target.value.trim().length >= 3);
                  }}
                  onFocus={() => {
                    if (blacklistTeamInput.trim().length >= 3) {
                      setShowRedFlagSuggestions(true);
                    }
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Escape') setShowRedFlagSuggestions(false);
                  }}
                  placeholder="Type 3 letters to auto-populate (e.g. Che, Nap)…"
                  className="w-full rounded-lg border border-red-300 bg-white px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-red-600 focus:outline-none"
                />
                {showRedFlagSuggestions && redFlagPrefixMatches.length > 0 && (
                  <ul className="absolute left-0 right-0 top-full z-20 mt-1 max-h-52 overflow-y-auto rounded-lg border border-red-200 bg-white shadow-lg divide-y divide-slate-100">
                    {redFlagPrefixMatches.map((team) => (
                      <li key={`rf-ac-${team.id}`}>
                        <button
                          type="button"
                          onClick={() => {
                            setBlacklistTeamInput(team.name);
                            setShowRedFlagSuggestions(false);
                          }}
                          className="flex w-full items-center gap-2 px-3 py-2 text-left text-xs hover:bg-red-50"
                        >
                          <TeamCrest
                            name={team.name}
                            crestUrl={team.crestUrl}
                            size="sm"
                          />
                          <div className="min-w-0">
                            <p className="truncate font-bold text-slate-900">
                              {team.name}
                            </p>
                            <p className="truncate text-[10px] text-slate-500">
                              {team.league} · {team.country}
                            </p>
                          </div>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div className="sm:col-span-5">
                <label htmlFor="blacklist-team-note" className="sr-only">
                  Risk note
                </label>
                <input
                  id="blacklist-team-note"
                  type="text"
                  value={blacklistNoteInput}
                  onChange={(e) => setBlacklistNoteInput(e.target.value)}
                  placeholder="Risk caveat note (e.g. Unreliable away / lost as home fav)"
                  className="w-full rounded-lg border border-red-300 bg-white px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-red-600 focus:outline-none"
                />
              </div>

              <div className="sm:col-span-2">
                <button
                  type="submit"
                  className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-red-700 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-red-600 whitespace-nowrap"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Red-Flag</span>
                </button>
              </div>
            </form>

            {redFlagBlacklist.length === 0 ? (
              <p className="mt-3 text-xs text-red-800/75">
                No clubs on your Red-Flag Blacklist yet.
              </p>
            ) : (
              <ul className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {redFlagBlacklist.map((entry) => (
                  <li
                    key={entry.id}
                    className="flex items-start justify-between gap-2.5 rounded-lg border border-red-200 bg-white px-3 py-2.5 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="font-bold text-red-950">{entry.teamName}</p>
                      {entry.note && (
                        <p className="mt-0.5 text-[11px] text-red-800">{entry.note}</p>
                      )}
                      <p className="mt-0.5 font-mono text-[10px] text-slate-500">
                        Flagged: {entry.addedAtEAT}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onRemoveRedFlag(entry.id)}
                      aria-label={`Remove ${entry.teamName} from Red-Flag Blacklist`}
                      className="rounded p-1 text-red-700 transition-colors hover:bg-red-50 hover:text-red-950 shrink-0"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}

      {/* SUB-TAB 3: REFERENCE SPORTS WEBSITES */}
      {subTab === 'websites' && (
        <ReferenceWebsitesCard
          websites={referenceWebsites}
          onAddWebsite={onAddWebsite}
          onToggleWebsite={onToggleWebsite}
          onRemoveWebsite={onRemoveWebsite}
          onResetDefaults={onResetDefaultWebsites}
        />
      )}

      {/* Searchable Global Football Teams Database (Choose Favorite OR Red-Flag on any team) */}
      {subTab !== 'websites' && (
        <GlobalTeamDirectory
          catalog={teamCatalog}
          favoriteTeams={favoriteTeams}
          favoriteMarkets={favoriteMarkets}
          redFlagBlacklist={redFlagBlacklist}
          isOnline={isOnline}
          isSyncing={isSyncingCatalog}
          onSyncCatalog={onSyncCatalog}
          onToggleFavoriteTeam={onToggleFavoriteTeam}
          onToggleRedFlagTeam={onToggleRedFlagTeam}
        />
      )}
    </section>
  );
}
