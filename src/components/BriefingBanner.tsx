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
      <div className="rounded-xl border border-[#136E80] bg-[#094B59]">
        <button
          type="button"
          onClick={() => setBriefingOpen((prev) => !prev)}
          aria-expanded={briefingOpen}
          className="flex w-full items-center justify-between gap-4 px-5 py-3.5 text-left transition-colors hover:bg-[#0D5D6E]"
        >
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-display text-sm font-semibold text-white">
              Shark Execution Briefing &amp; Blacklist
            </span>
            <span aria-hidden="true" className="text-teal-400/50">
              ·
            </span>
            <span className="text-xs text-teal-100/80">
              {activeCard.briefing.blacklistedTraps.length} excluded traps
            </span>
            {activeCard.generatedAtEAT && (
              <>
                <span aria-hidden="true" className="text-teal-400/50">
                  ·
                </span>
                <span className="font-mono text-xs text-teal-200/75 tabular-nums">
                  Scanned {activeCard.generatedAtEAT}
                  {activeCard.providerUsed ? ` via ${activeCard.providerUsed}` : ''}
                </span>
              </>
            )}
          </div>

          {briefingOpen ? (
            <ChevronUp className="h-4 w-4 text-teal-200 shrink-0" aria-hidden="true" />
          ) : (
            <ChevronDown className="h-4 w-4 text-teal-200 shrink-0" aria-hidden="true" />
          )}
        </button>

        {briefingOpen && (
          <div className="border-t border-[#136E80] px-5 py-4">
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
              <div>
                <h3 className="text-xs font-semibold text-emerald-300">
                  Slip of the Day
                </h3>
                <p className="mt-1.5 text-sm leading-relaxed text-teal-50/90">
                  {activeCard.briefing.slipOfTheDay || 'No briefing note recorded.'}
                </p>
              </div>

              <div>
                <h3 className="text-xs font-semibold text-amber-300">
                  Early Kick-Off Sequencing (EAT)
                </h3>
                <p className="mt-1.5 text-sm leading-relaxed text-teal-50/90">
                  {activeCard.briefing.earlyKickoffSequencing ||
                    'Prioritize early kick-off anchor settlement before evening exposure.'}
                </p>
              </div>

              <div>
                <h3 className="flex items-center gap-1.5 text-xs font-semibold text-red-300">
                  <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Blacklisted Traps &amp; Red-Flag Exclusions</span>
                </h3>
                {activeCard.briefing.blacklistedTraps.length === 0 ? (
                  <p className="mt-1.5 text-sm text-teal-100/80">
                    No high-risk traps flagged on this scan.
                  </p>
                ) : (
                  <ul className="mt-1.5 space-y-2">
                    {activeCard.briefing.blacklistedTraps.map((trap, index) => (
                      <li
                        key={`${trap.matchOrTeam}-${index}`}
                        className="text-xs leading-relaxed text-teal-50/90"
                      >
                        <span className="font-semibold text-red-200">
                          EXCLUDED — {trap.matchOrTeam}:
                        </span>{' '}
                        <span className="text-teal-100/80">{trap.reason}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>

            {activeCard.sources && activeCard.sources.length > 0 && (
              <div className="mt-4 border-t border-[#136E80] pt-3">
                <p className="text-xs font-medium text-teal-200/75">
                  Forensic Grounding Sources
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
                    .slice(0, 8)
                    .map((src) => (
                      <a
                        key={src.uri}
                        href={src.uri}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-xs text-teal-100/85 underline decoration-teal-400/50 underline-offset-2 hover:text-white hover:decoration-white"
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
