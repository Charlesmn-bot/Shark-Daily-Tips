import { FormEvent, useMemo, useState } from 'react';
import { AlertTriangle, Heart, Plus, ShieldBan, Trash2, X } from 'lucide-react';
import {
  CatalogTeam,
  RedFlagEntry,
  TeamCatalogPayload,
} from '../types/shark';
import { GlobalTeamDirectory, TeamCrest } from './GlobalTeamDirectory';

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
  onAddRedFlag: (teamName: string, note: string) => void;
  onRemoveRedFlag: (id: string) => void;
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
  onAddRedFlag,
  onRemoveRedFlag,
  blockedAlerts,
  onDismissBlockedAlerts,
}: TeamsAndBlacklistPanelProps) {
  const [newFavoriteInput, setNewFavoriteInput] = useState('');
  const [newFavoriteMarketInput, setNewFavoriteMarketInput] = useState('');
  const [blacklistTeamInput, setBlacklistTeamInput] = useState('');
  const [blacklistNoteInput, setBlacklistNoteInput] = useState('');

  const catalogByName = useMemo(() => {
    const map = new Map<string, CatalogTeam>();
    for (const team of teamCatalog.teams) {
      map.set(team.name.toLowerCase(), team);
    }
    return map;
  }, [teamCatalog.teams]);

  function handleSubmitFavorite(e: FormEvent) {
    e.preventDefault();
    const trimmed = newFavoriteInput.trim();
    if (!trimmed) return;
    onAddFavoriteTeam(trimmed, newFavoriteMarketInput.trim());
    setNewFavoriteInput('');
    setNewFavoriteMarketInput('');
  }

  function handleSubmitBlacklist(e: FormEvent) {
    e.preventDefault();
    const trimmedTeam = blacklistTeamInput.trim();
    if (!trimmedTeam) return;
    onAddRedFlag(trimmedTeam, blacklistNoteInput.trim());
    setBlacklistTeamInput('');
    setBlacklistNoteInput('');
  }

  const customMatchCount = customMatchesToday
    .split(/[\n,;]+/)
    .map((s) => s.trim())
    .filter(Boolean).length;

  return (
    <section
      id="teams-blacklist"
      aria-label="My Favorites, Global Football Teams Database, and Red-Flag Blacklist"
      className="mt-6 space-y-6"
    >
      <datalist id="best-market-presets">
        {BEST_MARKET_PRESETS.map((preset) => (
          <option key={preset} value={preset} />
        ))}
      </datalist>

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
                  BLOCKED: {team} is on your Red-Flag Blacklist
                </p>
              ))}
              <p className="text-xs text-red-800">
                Automatically removed by the Hard-Block Rule to protect your 10,000 KES bankroll.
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

      {/* Top Section: Dedicated My Favorites Quick-Access Panel with Per-Team Best Market */}
      <div className="rounded-xl border border-blue-200 bg-white p-5 text-slate-900 shadow-md">
        <div className="flex flex-col gap-3 border-b border-blue-100 pb-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="flex items-center gap-2 font-display text-lg font-bold text-slate-900">
              <Heart className="h-4 w-4 fill-green-600 text-green-600" aria-hidden="true" />
              <span>My Favorites</span>
            </h1>
            <p className="mt-0.5 text-xs text-slate-600">
              Set the best market for each favorite team (e.g. &ldquo;Arsenal Win &amp; Over 1.5&rdquo;). Saved locally and prioritized automatically during Deep Search &amp; daily slip generation.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-xs font-semibold text-green-800 tabular-nums">
              {favoriteTeams.length} Favorite{favoriteTeams.length === 1 ? '' : 's'} Saved
            </span>
          </div>
        </div>

        <form
          onSubmit={handleSubmitFavorite}
          className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-12"
        >
          <div className="sm:col-span-6">
            <label htmlFor="add-favorite-team" className="sr-only">
              Add custom favorite club or national team
            </label>
            <input
              id="add-favorite-team"
              type="text"
              value={newFavoriteInput}
              onChange={(e) => setNewFavoriteInput(e.target.value)}
              placeholder="Team name (e.g. Arsenal, Harambee Stars, Gor Mahia)"
              className="w-full rounded-lg border border-blue-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:bg-white focus:outline-none"
            />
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
              <span>Add Team</span>
            </button>
          </div>
        </form>

        {favoriteTeams.length === 0 ? (
          <p className="mt-3 text-xs text-slate-500">
            No favorite teams saved yet. Browse the Global Football Teams Database below and click Favorite on any club or national team, then indicate its best market.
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

                    <button
                      type="button"
                      onClick={() => onRemoveFavoriteTeam(teamName)}
                      aria-label={`Remove ${teamName} from My Favorites`}
                      className="rounded p-1.5 text-slate-500 transition-colors hover:bg-red-50 hover:text-red-700 shrink-0"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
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

      {/* Main Searchable Global Football Teams Database */}
      <GlobalTeamDirectory
        catalog={teamCatalog}
        favoriteTeams={favoriteTeams}
        favoriteMarkets={favoriteMarkets}
        redFlagBlacklist={redFlagBlacklist}
        isOnline={isOnline}
        isSyncing={isSyncingCatalog}
        onSyncCatalog={onSyncCatalog}
        onToggleFavoriteTeam={onToggleFavoriteTeam}
      />

      {/* Bottom Grid: Today's Custom Matches & Personal Red-Flag Blacklist */}
      <div className="grid grid-cols-1 items-stretch gap-6 lg:grid-cols-12">
        <div className="rounded-xl border border-blue-200 bg-white p-5 text-slate-900 shadow-md lg:col-span-6">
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
            rows={4}
            value={customMatchesToday}
            onChange={(e) => onChangeCustomMatchesToday(e.target.value)}
            placeholder="Enter specific teams or matchups playing today (e.g. Liverpool, Bayern Munich, Leverkusen vs Frankfurt)"
            className="mt-3 w-full rounded-lg border border-blue-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:bg-white focus:outline-none"
          />
        </div>

        {/* Personal Red-Flag Team Blacklist (Warning Styled) */}
        <div className="flex flex-col justify-between rounded-xl border border-red-300 bg-red-50 p-5 text-red-950 shadow-md lg:col-span-6">
          <div>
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
              Hard-Block Rule: Every team here is permanently banned from all generated slips and automatically stripped from Today&apos;s Custom Matches.
            </p>

            <form onSubmit={handleSubmitBlacklist} className="mt-3 space-y-2.5">
              <div>
                <label htmlFor="blacklist-team-name" className="sr-only">
                  Blacklisted team name
                </label>
                <input
                  id="blacklist-team-name"
                  type="text"
                  value={blacklistTeamInput}
                  onChange={(e) => setBlacklistTeamInput(e.target.value)}
                  placeholder="Team name (e.g. Chelsea, Napoli)"
                  className="w-full rounded-lg border border-red-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-red-600 focus:outline-none"
                />
              </div>

              <div className="flex gap-2">
                <label htmlFor="blacklist-team-note" className="sr-only">
                  Loss note
                </label>
                <input
                  id="blacklist-team-note"
                  type="text"
                  value={blacklistNoteInput}
                  onChange={(e) => setBlacklistNoteInput(e.target.value)}
                  placeholder="Short note (e.g. Lost as heavy home favorite)"
                  className="flex-1 rounded-lg border border-red-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-red-600 focus:outline-none"
                />
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 rounded-lg bg-red-700 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-red-600 whitespace-nowrap shrink-0"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Block Team</span>
                </button>
              </div>
            </form>

            {redFlagBlacklist.length === 0 ? (
              <p className="mt-3 text-xs text-red-800/75">
                No clubs on your personal Red-Flag Blacklist yet.
              </p>
            ) : (
              <ul className="mt-3 max-h-40 space-y-2 overflow-y-auto pr-1">
                {redFlagBlacklist.map((entry) => (
                  <li
                    key={entry.id}
                    className="flex items-start justify-between gap-3 rounded-lg border border-red-200 bg-white px-3 py-2 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="font-semibold text-red-950">
                        {entry.teamName}
                        {entry.note ? (
                          <span className="font-normal text-red-800">
                            {' '}
                            — {entry.note}
                          </span>
                        ) : null}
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
      </div>
    </section>
  );
}
