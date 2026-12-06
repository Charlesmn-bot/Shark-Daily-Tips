import { FormEvent, useState } from 'react';
import { AlertTriangle, Plus, ShieldBan, Star, Trash2, X } from 'lucide-react';
import { RedFlagEntry } from '../types/shark';

interface TeamsAndBlacklistPanelProps {
  favoriteTeams: string[];
  onAddFavoriteTeam: (team: string) => void;
  onRemoveFavoriteTeam: (team: string) => void;
  customMatchesToday: string;
  onChangeCustomMatchesToday: (value: string) => void;
  redFlagBlacklist: RedFlagEntry[];
  onAddRedFlag: (teamName: string, note: string) => void;
  onRemoveRedFlag: (id: string) => void;
  blockedAlerts: string[];
  onDismissBlockedAlerts: () => void;
}

export function TeamsAndBlacklistPanel({
  favoriteTeams,
  onAddFavoriteTeam,
  onRemoveFavoriteTeam,
  customMatchesToday,
  onChangeCustomMatchesToday,
  redFlagBlacklist,
  onAddRedFlag,
  onRemoveRedFlag,
  blockedAlerts,
  onDismissBlockedAlerts,
}: TeamsAndBlacklistPanelProps) {
  const [newFavoriteInput, setNewFavoriteInput] = useState('');
  const [blacklistTeamInput, setBlacklistTeamInput] = useState('');
  const [blacklistNoteInput, setBlacklistNoteInput] = useState('');

  function handleSubmitFavorite(e: FormEvent) {
    e.preventDefault();
    const trimmed = newFavoriteInput.trim();
    if (!trimmed) return;
    onAddFavoriteTeam(trimmed);
    setNewFavoriteInput('');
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
      aria-label="Favorite Teams and Personal Red-Flag Blacklist"
      className="mt-6 space-y-4"
    >
      {/* Hard-Block Alert Banner */}
      {blockedAlerts.length > 0 && (
        <div
          role="alert"
          className="flex items-start justify-between gap-4 rounded-xl border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-950"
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

      <div className="grid grid-cols-1 items-stretch gap-6 lg:grid-cols-12">
        {/* Left: Favorite Teams Memory & Today's Custom Matches */}
        <div className="flex flex-col justify-between rounded-xl border border-cyan-200 bg-white p-5 shadow-xs lg:col-span-7">
          <div>
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="flex items-center gap-2 font-display text-lg font-bold text-slate-900">
                <Star className="h-4 w-4 text-emerald-600" aria-hidden="true" />
                <span>Favorite Teams &amp; Today&apos;s Matches</span>
              </h2>
              <span className="font-mono text-xs text-slate-500 tabular-nums">
                {favoriteTeams.length} Saved · {customMatchCount} Custom Today
              </span>
            </div>

            <p className="mt-1 text-xs text-slate-600">
              Saved Favorite Teams are scanned automatically at 08:00 AM EAT and on manual runs, merged with Today&apos;s Custom Matches, and prioritized across your 5 daily slips.
            </p>

            {/* Saved Favorite Teams Memory */}
            <div className="mt-4">
              <label
                htmlFor="add-favorite-team"
                className="block text-xs font-semibold text-slate-800"
              >
                Saved Favorite Teams (Local Machine Memory)
              </label>

              <form onSubmit={handleSubmitFavorite} className="mt-2 flex gap-2">
                <input
                  id="add-favorite-team"
                  type="text"
                  value={newFavoriteInput}
                  onChange={(e) => setNewFavoriteInput(e.target.value)}
                  placeholder="Add favorite club (e.g. Arsenal, Real Madrid, Inter)"
                  className="flex-1 rounded-lg border border-cyan-300 bg-[#F4FBFB] px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-cyan-600 focus:bg-white focus:outline-none"
                />
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-emerald-600 whitespace-nowrap shrink-0"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Save Team</span>
                </button>
              </form>

              {favoriteTeams.length === 0 ? (
                <p className="mt-2.5 text-xs text-slate-500">
                  No favorite clubs saved yet. Add your trusted teams above for daily automatic fixture checks.
                </p>
              ) : (
                <ul className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {favoriteTeams.map((team) => (
                    <li
                      key={team}
                      className="flex items-center justify-between gap-2 rounded-lg border border-cyan-200 bg-[#F4FBFB] px-3 py-2 text-xs text-slate-900"
                    >
                      <span className="truncate font-semibold">{team}</span>
                      <button
                        type="button"
                        onClick={() => onRemoveFavoriteTeam(team)}
                        aria-label={`Remove ${team} from Saved Favorite Teams`}
                        className="rounded p-1 text-slate-500 transition-colors hover:bg-red-50 hover:text-red-700 shrink-0"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>

          {/* Today's Custom Matches Input */}
          <div className="mt-5 border-t border-cyan-100 pt-4">
            <div className="flex items-baseline justify-between gap-2">
              <label
                htmlFor="todays-custom-matches"
                className="block text-xs font-semibold text-slate-800"
              >
                Today&apos;s Custom Matches
              </label>
              <span className="text-[11px] text-slate-500">
                Comma or line separated · Auto-checked against Blacklist
              </span>
            </div>
            <textarea
              id="todays-custom-matches"
              rows={2}
              value={customMatchesToday}
              onChange={(e) => onChangeCustomMatchesToday(e.target.value)}
              placeholder="Enter specific teams or matchups playing today (e.g. Liverpool, Bayern Munich, Leverkusen vs Frankfurt)"
              className="mt-2 w-full rounded-lg border border-cyan-300 bg-[#F4FBFB] px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-cyan-600 focus:bg-white focus:outline-none"
            />
          </div>
        </div>

        {/* Right: Personal Red-Flag Team Blacklist (Warning Styled) */}
        <div className="flex flex-col justify-between rounded-xl border border-red-300 bg-red-50/90 p-5 shadow-xs lg:col-span-5">
          <div>
            <div className="flex items-baseline justify-between gap-2">
              <h2 className="flex items-center gap-2 font-display text-lg font-bold text-red-950">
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

            <form onSubmit={handleSubmitBlacklist} className="mt-4 space-y-2.5">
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
              <p className="mt-4 text-xs text-red-800/75">
                No clubs on your personal Red-Flag Blacklist yet.
              </p>
            ) : (
              <ul className="mt-4 max-h-56 space-y-2 overflow-y-auto pr-1">
                {redFlagBlacklist.map((entry) => (
                  <li
                    key={entry.id}
                    className="flex items-start justify-between gap-3 rounded-lg border border-red-200 bg-white px-3 py-2.5 text-xs"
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
