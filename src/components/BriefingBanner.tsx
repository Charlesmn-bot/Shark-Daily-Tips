import { useState } from 'react';
import { ChevronDown, ChevronUp, ExternalLink, ShieldAlert } from 'lucide-react';
import { DailySharkCard } from '../types/shark';

interface BriefingBannerProps {
  activeCard: DailySharkCard | undefined;
}

export function BriefingBanner({ activeCard }: BriefingBannerProps) {
  const [briefingOpen, setBriefingOpen] = useState(true);

  const hasBriefing =
    Boolean(activeCard?.briefing.slipOfTheDay) ||
    Boolean(activeCard?.briefing.earlyKickoffSequencing) ||
    (activeCard?.briefing.blacklistedTraps?.length ?? 0) > 0;

  if (!hasBriefing || !activeCard) {
    return null;
  }

  return (
    <section aria-label="Shark Execution Briefing and Blacklist" className="mt-6">
      <div className="rounded-xl border border-blue-200 bg-white text-slate-900 shadow-md">
        <button
          type="button"
          onClick={() => setBriefingOpen((prev) => !prev)}
          aria-expanded={briefingOpen}
          className="flex w-full items-center justify-between gap-4 px-5 py-3.5 text-left transition-colors hover:bg-blue-50/50"
        >
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-display text-sm font-bold text-slate-900">
              Shark Execution Briefing &amp; Blacklist
            </span>
            <span aria-hidden="true" className="text-slate-300">
              ·
            </span>
            <span className="text-xs text-slate-600">
              {activeCard.briefing.blacklistedTraps.length} excluded traps
            </span>
            {activeCard.generatedAtEAT && (
              <>
                <span aria-hidden="true" className="text-slate-300">
                  ·
                </span>
                <span className="font-mono text-xs text-slate-600 tabular-nums">
                  Scanned {activeCard.generatedAtEAT}
                  {activeCard.providerUsed ? ` via ${activeCard.providerUsed}` : ''}
                </span>
              </>
            )}
          </div>

          {briefingOpen ? (
            <ChevronUp className="h-4 w-4 text-slate-500 shrink-0" aria-hidden="true" />
          ) : (
            <ChevronDown className="h-4 w-4 text-slate-500 shrink-0" aria-hidden="true" />
          )}
        </button>

        {briefingOpen && (
          <div className="border-t border-blue-100 px-5 py-4">
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
              <div>
                <h3 className="text-xs font-bold text-green-700">
                  Slip of the Day
                </h3>
                <p className="mt-1.5 text-sm leading-relaxed text-slate-700">
                  {activeCard.briefing.slipOfTheDay || 'No briefing note recorded.'}
                </p>
              </div>

              <div>
                <h3 className="text-xs font-bold text-amber-700">
                  Early Kick-Off Sequencing (EAT)
                </h3>
                <p className="mt-1.5 text-sm leading-relaxed text-slate-700">
                  {activeCard.briefing.earlyKickoffSequencing ||
                    'Prioritize early kick-off anchor settlement before evening exposure.'}
                </p>
              </div>

              <div>
                <h3 className="flex items-center gap-1.5 text-xs font-bold text-red-700">
                  <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Blacklisted Traps &amp; Red-Flag Exclusions</span>
                </h3>
                {activeCard.briefing.blacklistedTraps.length === 0 ? (
                  <p className="mt-1.5 text-sm text-slate-600">
                    No high-risk traps flagged on this scan.
                  </p>
                ) : (
                  <ul className="mt-1.5 space-y-2">
                    {activeCard.briefing.blacklistedTraps.map((trap, index) => (
                      <li
                        key={`${trap.matchOrTeam}-${index}`}
                        className="text-xs leading-relaxed text-slate-700"
                      >
                        <span className="font-bold text-red-800">
                          EXCLUDED — {trap.matchOrTeam}:
                        </span>{' '}
                        <span>{trap.reason}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>

            {((activeCard.briefing.favoritesPlayingToday?.length ?? 0) > 0 ||
              Boolean(activeCard.briefing.crossReferenceConsensus)) && (
              <div className="mt-4 grid grid-cols-1 gap-4 border-t border-blue-100 pt-3.5 lg:grid-cols-2">
                {activeCard.briefing.favoritesPlayingToday &&
                  activeCard.briefing.favoritesPlayingToday.length > 0 && (
                    <div>
                      <h3 className="text-xs font-bold text-blue-800">
                        Priority 2 · Favorite Teams Playing Today
                      </h3>
                      <ul className="mt-1.5 space-y-1">
                        {activeCard.briefing.favoritesPlayingToday.map((favItem, idx) => (
                          <li
                            key={`${favItem}-${idx}`}
                            className="text-xs leading-snug text-slate-700"
                          >
                            • {favItem}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                {activeCard.briefing.crossReferenceConsensus && (
                  <div>
                    <h3 className="text-xs font-bold text-purple-800">
                      Priority 3 · Websites, Influencers &amp; Social Cross-Reference
                    </h3>
                    <p className="mt-1.5 text-xs leading-relaxed text-slate-700">
                      {activeCard.briefing.crossReferenceConsensus}
                    </p>
                  </div>
                )}
              </div>
            )}

            {activeCard.sources && activeCard.sources.length > 0 && (
              <div className="mt-4 border-t border-blue-100 pt-3">
                <p className="text-xs font-semibold text-slate-600">
                  Cross-Referenced Websites, Influencers &amp; Social Media Sources
                </p>
                <div className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1.5">
                  {activeCard.sources
                    .filter((src) => {
                      try {
                        const u = new URL(src.uri);
                        return u.protocol === 'https:' || u.protocol === 'http:';
                      } catch {
                        return false;
                      }
                    })
                    .slice(0, 10)
                    .map((src) => (
                      <a
                        key={src.uri}
                        href={src.uri}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-xs font-medium text-blue-800 underline decoration-blue-500/40 underline-offset-2 hover:text-blue-950"
                      >
                        <span className="max-w-[220px] truncate">{src.title}</span>
                        <ExternalLink className="h-3 w-3 shrink-0" aria-hidden="true" />
                      </a>
                    ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
