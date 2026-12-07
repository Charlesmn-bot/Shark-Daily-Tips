import { FormEvent, useState } from 'react';
import {
  ExternalLink,
  Globe,
  Plus,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import { ReferenceWebsite } from '../types/shark';
import {
  DEFAULT_REFERENCE_WEBSITES,
  isValidPublicHttpUrl,
} from '../utils/storage';

interface ReferenceWebsitesCardProps {
  websites: ReferenceWebsite[];
  onAddWebsite: (label: string, url: string, note: string) => void;
  onToggleWebsite: (id: string) => void;
  onRemoveWebsite: (id: string) => void;
  onResetDefaults: () => void;
}

export function ReferenceWebsitesCard({
  websites,
  onAddWebsite,
  onToggleWebsite,
  onRemoveWebsite,
  onResetDefaults,
}: ReferenceWebsitesCardProps) {
  const [labelInput, setLabelInput] = useState('');
  const [urlInput, setUrlInput] = useState('');
  const [noteInput, setNoteInput] = useState('');
  const [urlError, setUrlError] = useState<string | null>(null);

  const enabledCount = websites.filter((w) => w.enabled).length;

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    let candidateUrl = urlInput.trim();
    if (!candidateUrl) {
      setUrlError('Please enter a website URL.');
      return;
    }
    if (!/^https?:\/\//i.test(candidateUrl)) {
      candidateUrl = `https://${candidateUrl}`;
    }
    if (!isValidPublicHttpUrl(candidateUrl)) {
      setUrlError('Enter a valid public https:// website domain (no private or local IPs).');
      return;
    }

    const parsed = new URL(candidateUrl);
    const cleanLabel =
      labelInput.trim() || parsed.hostname.replace(/^www\./, '');

    onAddWebsite(cleanLabel, parsed.origin + (parsed.pathname === '/' ? '' : parsed.pathname), noteInput.trim());
    setLabelInput('');
    setUrlInput('');
    setNoteInput('');
    setUrlError(null);
  }

  return (
    <div className="rounded-xl border border-blue-200 bg-white p-5 text-slate-900 shadow-md">
      <div className="flex flex-col gap-3 border-b border-blue-100 pb-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="flex items-center gap-2 font-display text-base font-bold text-slate-900">
            <Globe className="h-4 w-4 text-blue-700" aria-hidden="true" />
            <span>Reference Sports Websites &amp; Apps (Deep Cross-Ref)</span>
          </h2>
          <p className="mt-0.5 text-xs text-slate-600">
            Store your trusted prediction sites &amp; sports apps. During each scan, the algorithm inspects these URLs, sports apps (Sofascore, Flashscore, FotMob), and social media team news (X/Twitter, Reddit), then cross-references trends before locking predictions.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <span className="font-mono text-xs font-semibold text-blue-900 tabular-nums">
            {enabledCount} of {websites.length} Active
          </span>

          <button
            type="button"
            onClick={onResetDefaults}
            title={`Restore ${DEFAULT_REFERENCE_WEBSITES.length} default sports sites`}
            className="inline-flex items-center gap-1 rounded-lg border border-blue-200 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:border-blue-400 hover:bg-blue-50 whitespace-nowrap shrink-0"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Defaults</span>
          </button>
        </div>
      </div>

      <form
        onSubmit={handleSubmit}
        className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-12"
      >
        <div className="sm:col-span-3">
          <label htmlFor="ref-site-label" className="sr-only">
            Website name
          </label>
          <input
            id="ref-site-label"
            type="text"
            value={labelInput}
            onChange={(e) => setLabelInput(e.target.value)}
            placeholder="Site Name (e.g. SoccerVista)"
            className="w-full rounded-lg border border-blue-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:bg-white focus:outline-none"
          />
        </div>

        <div className="sm:col-span-4">
          <label htmlFor="ref-site-url" className="sr-only">
            Website URL
          </label>
          <input
            id="ref-site-url"
            type="text"
            value={urlInput}
            onChange={(e) => {
              setUrlInput(e.target.value);
              setUrlError(null);
            }}
            placeholder="https://www.soccervista.com"
            className="w-full rounded-lg border border-blue-200 bg-slate-50 px-3 py-2 font-mono text-xs text-slate-900 placeholder:font-sans placeholder:text-slate-400 focus:border-blue-600 focus:bg-white focus:outline-none"
          />
        </div>

        <div className="sm:col-span-3">
          <label htmlFor="ref-site-note" className="sr-only">
            Focus note
          </label>
          <input
            id="ref-site-note"
            type="text"
            value={noteInput}
            onChange={(e) => setNoteInput(e.target.value)}
            placeholder="Note (e.g. Over 1.5 stats & xG)"
            className="w-full rounded-lg border border-blue-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:bg-white focus:outline-none"
          />
        </div>

        <div className="sm:col-span-2">
          <button
            type="submit"
            className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#132968] px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-blue-800 whitespace-nowrap"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Add Site</span>
          </button>
        </div>
      </form>

      {urlError && (
        <p role="alert" className="mt-2 text-xs font-semibold text-red-700">
          {urlError}
        </p>
      )}

      <ul className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
        {websites.map((site) => (
          <li
            key={site.id}
            className={`flex items-start justify-between gap-2.5 rounded-xl border p-3 text-xs transition-colors ${
              site.enabled
                ? 'border-blue-200 bg-blue-50/50 text-slate-900'
                : 'border-slate-200 bg-slate-50 text-slate-500 opacity-75'
            }`}
          >
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={site.enabled}
                  onChange={() => onToggleWebsite(site.id)}
                  aria-label={`Include ${site.label} in deep search`}
                  className="h-3.5 w-3.5 rounded border-blue-300 text-green-700 focus:ring-green-600"
                />
                <span className="truncate font-bold text-slate-900">
                  {site.label}
                </span>
              </div>

              <a
                href={site.url}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-1 inline-flex max-w-full items-center gap-1 font-mono text-[11px] text-blue-800 underline decoration-blue-300 underline-offset-2 hover:text-blue-950"
              >
                <span className="truncate">{site.url}</span>
                <ExternalLink className="h-3 w-3 shrink-0" aria-hidden="true" />
              </a>

              {site.note && (
                <p className="mt-1 line-clamp-2 text-[11px] text-slate-600">
                  {site.note}
                </p>
              )}
            </div>

            <button
              type="button"
              onClick={() => onRemoveWebsite(site.id)}
              aria-label={`Remove ${site.label}`}
              className="rounded p-1 text-slate-400 transition-colors hover:bg-red-50 hover:text-red-700 shrink-0"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
