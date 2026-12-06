import { useEffect, useMemo, useState } from 'react';
import {
  Globe,
  Heart,
  RefreshCw,
  Search,
  Shield,
  ShieldAlert,
  X,
} from 'lucide-react';
import {
  CatalogTeam,
  ContinentName,
  RedFlagEntry,
  TeamCatalogPayload,
  TeamType,
  matchesBlacklistedTeam,
} from '../types/shark';

interface GlobalTeamDirectoryProps {
  catalog: TeamCatalogPayload;
  favoriteTeams: string[];
  favoriteMarkets: Record<string, string>;
  redFlagBlacklist: RedFlagEntry[];
  isOnline: boolean;
  isSyncing: boolean;
  onSyncCatalog: (forceRefresh?: boolean) => void;
  onToggleFavoriteTeam: (teamName: string) => void;
}

const CONTINENT_OPTIONS: Array<{ label: string; value: ContinentName | 'ALL' }> = [
  { label: 'All Continents', value: 'ALL' },
  { label: 'Africa (CAF)', value: 'Africa' },
  { label: 'Europe (UEFA)', value: 'Europe' },
  { label: 'South America (CONMEBOL)', value: 'South America' },
  { label: 'North America (CONCACAF)', value: 'North America' },
  { label: 'Asia (AFC)', value: 'Asia' },
  { label: 'Oceania (OFC)', value: 'Oceania' },
];

export function TeamCrest({
  name,
  crestUrl,
  size = 'md',
}: {
  name: string;
  crestUrl: string | null;
  size?: 'sm' | 'md';
}) {
  const [imgFailed, setImgFailed] = useState(false);

  const safeUrl =
    crestUrl && crestUrl.startsWith('https://') && !imgFailed ? crestUrl : null;

  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('')
    .slice(0, 2);

  const boxClass = size === 'sm' ? 'h-8 w-8' : 'h-10 w-10';

  if (safeUrl) {
    return (
      <div
        className={`flex ${boxClass} shrink-0 items-center justify-center rounded-lg border border-blue-100 bg-white p-1`}
      >
        <img
          src={safeUrl}
          alt={`${name} crest`}
          loading="lazy"
          onError={() => setImgFailed(true)}
          className="h-full w-full object-contain"
        />
      </div>
    );
  }

  return (
    <div
      className={`flex ${boxClass} shrink-0 items-center justify-center rounded-lg border border-blue-200 bg-[#132968] font-mono text-[11px] font-bold text-white`}
      aria-hidden="true"
    >
      {initials || <Shield className="h-4 w-4 text-green-300" />}
    </div>
  );
}

export function GlobalTeamDirectory({
  catalog,
  favoriteTeams,
  favoriteMarkets,
  redFlagBlacklist,
  isOnline,
  isSyncing,
  onSyncCatalog,
  onToggleFavoriteTeam,
}: GlobalTeamDirectoryProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [continentFilter, setContinentFilter] = useState<ContinentName | 'ALL'>('ALL');
  const [countryFilter, setCountryFilter] = useState<string>('ALL');
  const [leagueFilter, setLeagueFilter] = useState<string>('ALL');
  const [teamTypeFilter, setTeamTypeFilter] = useState<TeamType | 'ALL'>('ALL');
  const [visibleLimit, setVisibleLimit] = useState<number>(60);

  const favoriteSet = useMemo(
    () => new Set(favoriteTeams.map((t) => t.trim().toLowerCase())),
    [favoriteTeams]
  );

  // Reset pagination whenever filters change
  useEffect(() => {
    setVisibleLimit(60);
  }, [searchQuery, continentFilter, countryFilter, leagueFilter, teamTypeFilter]);

  const countryOptions = useMemo(() => {
    const set = new Set<string>();
    for (const team of catalog.teams) {
      if (continentFilter !== 'ALL' && team.continent !== continentFilter) continue;
      if (teamTypeFilter !== 'ALL' && team.teamType !== teamTypeFilter) continue;
      if (team.country) set.add(team.country);
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [catalog.teams, continentFilter, teamTypeFilter]);

  const leagueOptions = useMemo(() => {
    const set = new Set<string>();
    for (const team of catalog.teams) {
      if (continentFilter !== 'ALL' && team.continent !== continentFilter) continue;
      if (countryFilter !== 'ALL' && team.country !== countryFilter) continue;
      if (teamTypeFilter !== 'ALL' && team.teamType !== teamTypeFilter) continue;
      for (const l of team.leagues) {
        if (l) set.add(l);
      }
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [catalog.teams, continentFilter, countryFilter, teamTypeFilter]);

  const filteredTeams = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    return catalog.teams.filter((team: CatalogTeam) => {
      if (continentFilter !== 'ALL' && team.continent !== continentFilter) {
        return false;
      }
      if (countryFilter !== 'ALL' && team.country !== countryFilter) {
        return false;
      }
      if (
        leagueFilter !== 'ALL' &&
        team.league !== leagueFilter &&
        !team.leagues.includes(leagueFilter)
      ) {
        return false;
      }
      if (teamTypeFilter !== 'ALL' && team.teamType !== teamTypeFilter) {
        return false;
      }

      if (!q) return true;

      const haystack = [
        team.name,
        team.city,
        team.country,
        team.confederation,
        team.continent,
        team.league,
        ...team.leagues,
        ...team.nicknames,
      ]
        .join(' ')
        .toLowerCase();

      return haystack.includes(q);
    });
  }, [
    catalog.teams,
    continentFilter,
    countryFilter,
    leagueFilter,
    searchQuery,
    teamTypeFilter,
  ]);

  const visibleTeams = useMemo(
    () => filteredTeams.slice(0, visibleLimit),
    [filteredTeams, visibleLimit]
  );

  const hasActiveFilters =
    searchQuery.trim().length > 0 ||
    continentFilter !== 'ALL' ||
    countryFilter !== 'ALL' ||
    leagueFilter !== 'ALL' ||
    teamTypeFilter !== 'ALL';

  function handleResetFilters() {
    setSearchQuery('');
    setContinentFilter('ALL');
    setCountryFilter('ALL');
    setLeagueFilter('ALL');
    setTeamTypeFilter('ALL');
  }

  const syncedLabel = catalog.syncedAt
    ? new Date(catalog.syncedAt).toLocaleDateString('en-GB', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      })
    : 'Offline Starter';

  return (
    <div className="rounded-xl border border-blue-200 bg-white p-5 text-slate-900 shadow-md">
      {/* Header Row */}
      <div className="flex flex-col gap-3 border-b border-blue-100 pb-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="flex items-center gap-2 font-display text-lg font-bold text-slate-900">
            <Globe className="h-4 w-4 text-blue-700" aria-hidden="true" />
            <span>Global Football Teams Database</span>
          </h2>
          <p className="mt-0.5 text-xs text-slate-600">
            Auto-populated clubs &amp; national teams across Premier League, La Liga, Serie A, Bundesliga, Ligue 1, Kenyan Premier League, MLS, CAF Champions League &amp; FIFA confederations.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <span className="font-mono text-xs text-slate-500 tabular-nums">
            {catalog.teams.length.toLocaleString()} Teams · Synced {syncedLabel}
          </span>

          <button
            type="button"
            onClick={() => onSyncCatalog(true)}
            disabled={!isOnline || isSyncing}
            className="inline-flex items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-900 transition-colors hover:border-blue-400 hover:bg-blue-100 disabled:cursor-not-allowed disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${isSyncing ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
            <span>{isSyncing ? 'Syncing API…' : 'Sync Latest Teams'}</span>
          </button>
        </div>
      </div>

      {/* Real-Time Search & Multi-Attribute Filter Controls */}
      <div className="mt-4 space-y-3">
        <div className="grid grid-cols-1 gap-2.5 lg:grid-cols-12">
          {/* Search Bar */}
          <div className="relative lg:col-span-5">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <label htmlFor="global-team-search" className="sr-only">
              Search teams by name, nickname, city, country, or league
            </label>
            <input
              id="global-team-search"
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search team name, nickname, city, country, or league…"
              className="w-full rounded-lg border border-blue-200 bg-slate-50 py-2 pl-9 pr-8 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:bg-white focus:outline-none"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Clear team search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-0.5 text-slate-400 hover:text-slate-700"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )}
          </div>

          {/* Continent / Confederation Filter */}
          <div className="lg:col-span-2">
            <label htmlFor="filter-continent" className="sr-only">
              Filter by Continent
            </label>
            <select
              id="filter-continent"
              value={continentFilter}
              onChange={(e) => {
                setContinentFilter(e.target.value as ContinentName | 'ALL');
                setCountryFilter('ALL');
                setLeagueFilter('ALL');
              }}
              className="w-full rounded-lg border border-blue-200 bg-white px-2.5 py-2 text-xs font-medium text-slate-800 focus:border-blue-600 focus:outline-none"
            >
              {CONTINENT_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          {/* Country Filter */}
          <div className="lg:col-span-2">
            <label htmlFor="filter-country" className="sr-only">
              Filter by Country
            </label>
            <select
              id="filter-country"
              value={countryFilter}
              onChange={(e) => {
                setCountryFilter(e.target.value);
                setLeagueFilter('ALL');
              }}
              className="w-full rounded-lg border border-blue-200 bg-white px-2.5 py-2 text-xs font-medium text-slate-800 focus:border-blue-600 focus:outline-none"
            >
              <option value="ALL">All Countries</option>
              {countryOptions.map((country) => (
                <option key={country} value={country}>
                  {country}
                </option>
              ))}
            </select>
          </div>

          {/* League Filter */}
          <div className="lg:col-span-3">
            <label htmlFor="filter-league" className="sr-only">
              Filter by League
            </label>
            <select
              id="filter-league"
              value={leagueFilter}
              onChange={(e) => setLeagueFilter(e.target.value)}
              className="w-full rounded-lg border border-blue-200 bg-white px-2.5 py-2 text-xs font-medium text-slate-800 focus:border-blue-600 focus:outline-none"
            >
              <option value="ALL">All Leagues &amp; Competitions</option>
              {leagueOptions.map((league) => (
                <option key={league} value={league}>
                  {league}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Team Type Tabs + Result Count */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div
            role="group"
            aria-label="Filter by Team Type"
            className="inline-flex items-center rounded-lg border border-blue-200 bg-slate-50 p-0.5 text-xs font-semibold"
          >
            {(['ALL', 'Club', 'National Team'] as Array<TeamType | 'ALL'>).map(
              (typeOpt) => {
                const active = teamTypeFilter === typeOpt;
                return (
                  <button
                    key={typeOpt}
                    type="button"
                    onClick={() => setTeamTypeFilter(typeOpt)}
                    className={`rounded-md px-3 py-1 transition-colors whitespace-nowrap shrink-0 ${
                      active
                        ? 'bg-[#132968] text-white'
                        : 'text-slate-600 hover:text-slate-950'
                    }`}
                  >
                    {typeOpt === 'ALL' ? 'All Teams' : `${typeOpt}s`}
                  </button>
                );
              }
            )}
          </div>

          <div className="flex items-center gap-3 text-xs">
            <span className="font-mono text-slate-600 tabular-nums">
              {filteredTeams.length.toLocaleString()} matching teams
            </span>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={handleResetFilters}
                className="font-semibold text-blue-800 underline decoration-blue-300 underline-offset-2 hover:text-blue-950"
              >
                Reset Filters
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Scrollable Team Cards Grid */}
      {filteredTeams.length === 0 ? (
        <div className="mt-4 rounded-xl border border-blue-100 bg-slate-50 px-6 py-10 text-center">
          <p className="text-sm font-semibold text-slate-800">
            No teams matched your current search or filters
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Try clearing your filters or add a custom club directly in My Favorites above.
          </p>
        </div>
      ) : (
        <div className="mt-4 max-h-[540px] overflow-y-auto pr-1">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {visibleTeams.map((team) => {
              const isFav = favoriteSet.has(team.name.toLowerCase());
              const isBlacklisted = redFlagBlacklist.some((b) =>
                matchesBlacklistedTeam(team.name, b.teamName)
              );

              return (
                <div
                  key={team.id}
                  className={`flex items-center justify-between gap-3 rounded-xl border p-3 transition-colors ${
                    isFav
                      ? 'border-green-400 bg-green-50/70'
                      : isBlacklisted
                        ? 'border-red-200 bg-red-50/40'
                        : 'border-blue-100 bg-slate-50/60 hover:border-blue-300 hover:bg-white'
                  }`}
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <TeamCrest name={team.name} crestUrl={team.crestUrl} />

                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <h3 className="truncate text-sm font-bold text-slate-900">
                          {team.name}
                        </h3>
                        <span className="shrink-0 rounded border border-blue-200 bg-white px-1.5 py-0.5 text-[10px] font-semibold text-blue-900">
                          {team.teamType === 'National Team' ? 'National' : 'Club'}
                        </span>
                      </div>

                      {team.nicknames.length > 0 && (
                        <p className="truncate text-[11px] font-medium text-slate-600">
                          {team.nicknames.slice(0, 2).join(' · ')}
                          {team.city ? ` · ${team.city}` : ''}
                        </p>
                      )}

                      <p className="mt-0.5 truncate text-[11px] text-slate-500">
                        <span className="font-semibold text-green-800">
                          {team.league}
                        </span>
                        {' · '}
                        <span>
                          {team.country} ({team.confederation})
                        </span>
                      </p>
                      {isFav && favoriteMarkets[team.name.toLowerCase()] && (
                        <p className="mt-0.5 truncate text-[11px] font-semibold text-blue-900">
                          Best Market: {favoriteMarkets[team.name.toLowerCase()]}
                        </p>
                      )}
                    </div>
                  </div>

                  {isBlacklisted ? (
                    <span
                      title="Blocked by your Red-Flag Blacklist"
                      className="inline-flex items-center gap-1 rounded-lg border border-red-300 bg-red-100 px-2.5 py-1.5 text-[11px] font-bold text-red-900 shrink-0"
                    >
                      <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Blocked</span>
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => onToggleFavoriteTeam(team.name)}
                      aria-pressed={isFav}
                      aria-label={
                        isFav
                          ? `Remove ${team.name} from My Favorites`
                          : `Add ${team.name} to My Favorites`
                      }
                      className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                        isFav
                          ? 'border-green-700 bg-green-700 text-white hover:bg-green-600'
                          : 'border-blue-200 bg-white text-slate-800 hover:border-green-500 hover:bg-green-50 hover:text-green-900'
                      }`}
                    >
                      <Heart
                        className={`h-3.5 w-3.5 ${
                          isFav ? 'fill-white text-white' : 'text-slate-500'
                        }`}
                        aria-hidden="true"
                      />
                      <span>{isFav ? 'Saved' : 'Favorite'}</span>
                    </button>
                  )}
                </div>
              );
            })}
          </div>

          {visibleLimit < filteredTeams.length && (
            <div className="mt-4 flex justify-center">
              <button
                type="button"
                onClick={() => setVisibleLimit((prev) => prev + 60)}
                className="rounded-lg border border-blue-200 bg-blue-50 px-4 py-2 text-xs font-semibold text-blue-900 transition-colors hover:border-blue-400 hover:bg-blue-100"
              >
                Load More Teams ({filteredTeams.length - visibleLimit} remaining)
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
