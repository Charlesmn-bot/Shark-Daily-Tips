import { useState } from 'react';
import {
  Activity,
  Check,
  CheckCircle2,
  ExternalLink,
  FileText,
  Globe,
  Loader2,
  RefreshCw,
  Server,
  ShieldCheck,
  Trash2,
  XCircle,
  Zap,
} from 'lucide-react';
import {
  AiConfigSettings,
  AiConnectionTestResult,
  AiProvider,
  AiProviderAvailability,
  GeminiModelChoice,
  SearchMode,
} from '../types/shark';

interface ITIntegrationPanelProps {
  selectedProvider: AiProvider;
  onChangeProvider: (provider: AiProvider) => void;
  aiConfig: AiConfigSettings;
  onChangeAiConfig: (config: AiConfigSettings) => void;
  providerAvailability: AiProviderAvailability;
  isOnline: boolean;
  isRefreshingProviders: boolean;
  onRefreshProviders: () => void;
  isTestingConnection: boolean;
  connectionTestResult: AiConnectionTestResult | null;
  onRunConnectionTest: () => void;
  onSaveAndRunDeepSearch?: (savedConfig: AiConfigSettings) => void;
  referenceWebsitesCount?: number;
  onOpenReferenceWebsites?: () => void;
  lastScanLatencyMs?: number;
  lastProviderUsed?: string;
}

const PROVIDER_ROWS: Array<{
  id: Exclude<AiProvider, 'auto'>;
  name: string;
  envVar: string;
  capabilities: string;
}> = [
  {
    id: 'gemini',
    name: 'Google Gemini AI',
    envVar: 'GEMINI_API_KEY',
    capabilities: 'Native Google Internet Search Grounding · Flash-Lite & Hydrogen',
  },
  {
    id: 'perplexity',
    name: 'Perplexity AI',
    envVar: 'PERPLEXITY_API_KEY',
    capabilities: 'Live Sonar Pro Web Search & Citations',
  },
  {
    id: 'claude',
    name: 'Anthropic Claude AI',
    envVar: 'ANTHROPIC_API_KEY',
    capabilities: 'Claude Sonnet 4 + Web Search Tool',
  },
];

export function ITIntegrationPanel({
  selectedProvider,
  onChangeProvider,
  aiConfig,
  onChangeAiConfig,
  providerAvailability,
  isOnline,
  isRefreshingProviders,
  onRefreshProviders,
  isTestingConnection,
  connectionTestResult,
  onRunConnectionTest,
  onSaveAndRunDeepSearch,
  referenceWebsitesCount,
  onOpenReferenceWebsites,
  lastScanLatencyMs,
  lastProviderUsed,
}: ITIntegrationPanelProps) {
  const [promptSavedNotice, setPromptSavedNotice] = useState(false);

  const readyCount = [
    providerAvailability.gemini,
    providerAvailability.perplexity,
    providerAvailability.claude,
  ].filter(Boolean).length;

  const trimmedPrompt = aiConfig.customPrompt.trim();
  const isCustomExclusiveActive =
    aiConfig.useExclusiveCustomPrompt && trimmedPrompt.length > 0;

  function setSearchMode(searchMode: SearchMode) {
    onChangeAiConfig({ ...aiConfig, searchMode });
  }

  function setGeminiModel(geminiModel: GeminiModelChoice) {
    onChangeAiConfig({ ...aiConfig, geminiModel });
  }

  function handleCustomPromptChange(value: string) {
    const hadTextBefore = aiConfig.customPrompt.trim().length > 0;
    const hasTextNow = value.trim().length > 0;
    onChangeAiConfig({
      ...aiConfig,
      customPrompt: value,
      useExclusiveCustomPrompt:
        !hadTextBefore && hasTextNow ? true : aiConfig.useExclusiveCustomPrompt,
    });
    setPromptSavedNotice(false);
  }

  function buildSavedConfig(): AiConfigSettings {
    return {
      ...aiConfig,
      customPrompt: aiConfig.customPrompt,
      useExclusiveCustomPrompt:
        aiConfig.customPrompt.trim().length > 0
          ? aiConfig.useExclusiveCustomPrompt
          : false,
    };
  }

  function handleSavePrompt() {
    onChangeAiConfig(buildSavedConfig());
    setPromptSavedNotice(true);
    window.setTimeout(() => setPromptSavedNotice(false), 3000);
  }

  function handleSaveAndRunDeepSearchClick() {
    const nextConfig: AiConfigSettings = {
      ...buildSavedConfig(),
      searchMode: 'deep',
    };
    onChangeAiConfig(nextConfig);
    setPromptSavedNotice(true);
    onSaveAndRunDeepSearch?.(nextConfig);
  }

  function handleClearPrompt() {
    onChangeAiConfig({
      ...aiConfig,
      customPrompt: '',
      useExclusiveCustomPrompt: false,
    });
    setPromptSavedNotice(false);
  }

  return (
    <section
      id="it-integration"
      aria-label="IT and AI API Integration Panel"
      className="py-6 space-y-6"
    >
      {/* Top Overview Row */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-white">
            IT &amp; AI Integration Console
          </h1>
          <p className="mt-0.5 text-xs text-blue-100/90">
            Paste your exact AI instructions prompt, verify server-side AI connections, and configure Google Internet Search depth and speed.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={onRefreshProviders}
            disabled={!isOnline || isRefreshingProviders}
            className="inline-flex items-center gap-1.5 rounded-lg border border-blue-300/40 bg-[#172B66] px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:border-green-400 hover:bg-[#1E3A8A] disabled:cursor-not-allowed disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${isRefreshingProviders ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
            <span>Refresh Status</span>
          </button>

          <button
            type="button"
            onClick={onRunConnectionTest}
            disabled={!isOnline || isTestingConnection}
            className="inline-flex items-center gap-1.5 rounded-lg bg-green-500 px-4 py-2 text-xs font-bold text-slate-950 transition-colors hover:bg-green-400 disabled:cursor-not-allowed disabled:bg-green-900/40 whitespace-nowrap shrink-0"
          >
            {isTestingConnection ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                <span>Testing Google Search &amp; AI…</span>
              </>
            ) : (
              <>
                <Activity className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Run Live Connection Test</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Custom AI Instructions Prompt Slot (Exact & Exclusive Instructions) */}
      <div className="rounded-xl border border-blue-200 bg-white p-5 text-slate-900 shadow-md">
        <div className="flex flex-col gap-3 border-b border-blue-100 pb-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="flex items-center gap-2 font-display text-base font-bold text-slate-900">
              <FileText className="h-4 w-4 text-green-700" aria-hidden="true" />
              <span>AI Instructions Prompt (Exact &amp; Exclusive)</span>
            </h2>
            <p className="mt-0.5 text-xs text-slate-600">
              Paste your exact prompt below. Used automatically on manual scans and Auto-Start Deep Search runs.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              role="switch"
              aria-checked={isCustomExclusiveActive}
              disabled={trimmedPrompt.length === 0}
              onClick={() =>
                onChangeAiConfig({
                  ...aiConfig,
                  useExclusiveCustomPrompt: !aiConfig.useExclusiveCustomPrompt,
                })
              }
              className={`inline-flex items-center gap-2 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50 whitespace-nowrap shrink-0 ${
                isCustomExclusiveActive
                  ? 'border-green-300 bg-green-50 text-green-950'
                  : 'border-blue-200 bg-slate-50 text-slate-700 hover:border-blue-400'
              }`}
            >
              <span
                className={`relative inline-flex h-4 w-7 items-center rounded-full transition-colors ${
                  isCustomExclusiveActive ? 'bg-green-600' : 'bg-slate-300'
                }`}
              >
                <span
                  className={`inline-block h-3 w-3 transform rounded-full bg-white transition-transform ${
                    isCustomExclusiveActive ? 'translate-x-3.5' : 'translate-x-0.5'
                  }`}
                />
              </span>
              <span>Run Exclusively</span>
            </button>

            <span className="font-mono text-xs text-slate-500 tabular-nums">
              {trimmedPrompt.length.toLocaleString()} chars
            </span>
          </div>
        </div>

        <div className="mt-4">
          <label htmlFor="custom-ai-prompt" className="sr-only">
            Paste AI instructions prompt
          </label>
          <textarea
            id="custom-ai-prompt"
            rows={8}
            value={aiConfig.customPrompt}
            onChange={(e) => handleCustomPromptChange(e.target.value)}
            placeholder="Paste your exact AI instructions prompt here (e.g. match selection criteria, target odds, stake rules, markets, leagues, exclusions, and analysis steps). When 'Run Exclusively' is on, these instructions replace the built-in strategy rules completely."
            className="w-full rounded-lg border border-blue-200 bg-slate-50 px-3.5 py-3 font-mono text-xs leading-relaxed text-slate-900 placeholder:font-sans placeholder:text-slate-400 focus:border-blue-600 focus:bg-white focus:outline-none"
          />

          <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs font-medium text-slate-600">
              Active Mode:{' '}
              <strong
                className={
                  isCustomExclusiveActive ? 'text-green-700' : 'text-blue-800'
                }
              >
                {isCustomExclusiveActive
                  ? 'Exact & Exclusive Custom Prompt'
                  : 'Built-in Default Prompt'}
              </strong>
              {' · '}
              <span>Saved locally on your machine</span>
            </p>

            <div className="flex flex-wrap items-center gap-2">
              {promptSavedNotice && (
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-green-700">
                  <Check className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Prompt Saved</span>
                </span>
              )}

              <button
                type="button"
                onClick={handleClearPrompt}
                disabled={aiConfig.customPrompt.length === 0}
                className="inline-flex items-center gap-1.5 rounded-lg border border-blue-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:border-red-300 hover:bg-red-50 hover:text-red-800 disabled:cursor-not-allowed disabled:opacity-45 whitespace-nowrap shrink-0"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Clear Prompt</span>
              </button>

              <button
                type="button"
                onClick={handleSavePrompt}
                className="inline-flex items-center gap-1.5 rounded-lg border border-green-700 bg-white px-3.5 py-1.5 text-xs font-semibold text-green-800 transition-colors hover:bg-green-50 whitespace-nowrap shrink-0"
              >
                <Check className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Save Prompt</span>
              </button>

              {onSaveAndRunDeepSearch && (
                <button
                  type="button"
                  onClick={handleSaveAndRunDeepSearchClick}
                  disabled={!isOnline}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-green-700 px-3.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-green-600 disabled:cursor-not-allowed disabled:opacity-50 whitespace-nowrap shrink-0"
                >
                  <Globe className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Save &amp; Run Deep Search</span>
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Main Grid: Provider Status + Search & Speed Controls */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left: Live Provider Connection Matrix */}
        <div className="rounded-xl border border-blue-200 bg-white p-5 text-slate-900 shadow-md lg:col-span-7">
          <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-blue-100 pb-3">
            <h2 className="flex items-center gap-2 font-display text-base font-bold text-slate-900">
              <Server className="h-4 w-4 text-blue-700" aria-hidden="true" />
              <span>AI API Providers</span>
            </h2>
            <p className="font-mono text-xs text-slate-600 tabular-nums">
              {readyCount} of 3 Connected · Runtime:{' '}
              {providerAvailability.runtime === 'netlify'
                ? 'Netlify Functions'
                : 'Express Local Server'}
            </p>
          </div>

          <div className="mt-3 divide-y divide-blue-100">
            {PROVIDER_ROWS.map((row) => {
              const isReady = providerAvailability[row.id];
              const isSelected = selectedProvider === row.id;
              return (
                <div
                  key={row.id}
                  className="flex flex-col gap-3 py-3.5 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      {isReady ? (
                        <CheckCircle2
                          className="h-4 w-4 text-green-600 shrink-0"
                          aria-hidden="true"
                        />
                      ) : (
                        <XCircle
                          className="h-4 w-4 text-amber-600 shrink-0"
                          aria-hidden="true"
                        />
                      )}
                      <span className="text-sm font-semibold text-slate-900">
                        {row.name}
                      </span>
                      <span className="text-xs font-medium text-slate-500">
                        · {isReady ? 'Connected' : 'Secret Missing'}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-slate-600">
                      {row.capabilities} · Env:{' '}
                      <code className="font-mono text-[11px] font-semibold text-blue-800">
                        {row.envVar}
                      </code>
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => onChangeProvider(row.id)}
                    className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                      isSelected
                        ? 'border-green-700 bg-green-700 text-white'
                        : 'border-blue-200 bg-blue-50/70 text-blue-900 hover:border-blue-400 hover:bg-blue-100'
                    }`}
                  >
                    {isSelected ? 'Active Engine' : 'Use Engine'}
                  </button>
                </div>
              );
            })}
          </div>

          <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-blue-100 pt-3">
            <span className="text-xs text-slate-600">
              Auto Failover tries Gemini first, then Perplexity, then Claude automatically.
            </span>
            <button
              type="button"
              onClick={() => onChangeProvider('auto')}
              className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                selectedProvider === 'auto'
                  ? 'border-green-700 bg-green-700 text-white'
                  : 'border-blue-200 bg-blue-50/70 text-blue-900 hover:border-blue-400'
              }`}
            >
              {selectedProvider === 'auto'
                ? 'Auto Failover Active'
                : 'Enable Auto Failover'}
            </button>
          </div>
        </div>

        {/* Right: Google Deep Search & Speed Tuning */}
        <div className="rounded-xl border border-blue-200 bg-white p-5 text-slate-900 shadow-md lg:col-span-5">
          <div className="flex items-baseline justify-between gap-2 border-b border-blue-100 pb-3">
            <h2 className="flex items-center gap-2 font-display text-base font-bold text-slate-900">
              <Globe className="h-4 w-4 text-blue-700" aria-hidden="true" />
              <span>Google Search &amp; Speed</span>
            </h2>
            {typeof lastScanLatencyMs === 'number' && lastScanLatencyMs > 0 && (
              <span className="font-mono text-xs font-semibold text-green-700 tabular-nums">
                Last scan: {(lastScanLatencyMs / 1000).toFixed(1)}s
              </span>
            )}
          </div>

          <div className="mt-4 space-y-5">
            {/* Google Search Mode */}
            <div>
              <p className="text-xs font-semibold text-slate-800">
                Google Internet Search Depth
              </p>
              <p className="mt-0.5 text-xs text-slate-600">
                Choose between ultra-fast single-pass Google grounding or multi-query deep search.
              </p>

              <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={() => setSearchMode('fast')}
                  className={`rounded-lg border p-3 text-left transition-colors ${
                    aiConfig.searchMode === 'fast'
                      ? 'border-green-600 bg-green-50 text-slate-900'
                      : 'border-blue-200 bg-slate-50 text-slate-700 hover:border-blue-400'
                  }`}
                >
                  <div className="flex items-center gap-1.5 text-xs font-bold">
                    <Zap className="h-3.5 w-3.5 text-green-700" aria-hidden="true" />
                    <span>Fast Flash Search</span>
                  </div>
                  <p className="mt-1 text-[11px] text-slate-600">
                    ~3–6s · Single-pass Google Search grounding optimized for speed.
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => setSearchMode('deep')}
                  className={`rounded-lg border p-3 text-left transition-colors ${
                    aiConfig.searchMode === 'deep'
                      ? 'border-blue-600 bg-blue-50 text-slate-900'
                      : 'border-blue-200 bg-slate-50 text-slate-700 hover:border-blue-400'
                  }`}
                >
                  <div className="flex items-center gap-1.5 text-xs font-bold">
                    <Globe className="h-3.5 w-3.5 text-blue-700" aria-hidden="true" />
                    <span>Deep Google Search</span>
                  </div>
                  <p className="mt-1 text-[11px] text-slate-600">
                    ~7–15s · Parallel Google Search probes for fixtures, injuries &amp; odds.
                  </p>
                </button>
              </div>
            </div>

            {/* Gemini Model Selection */}
            <div className="border-t border-blue-100 pt-4">
              <p className="text-xs font-semibold text-slate-800">
                Primary Gemini Model
              </p>
              <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={() => setGeminiModel('gemini-3.1-flash-lite')}
                  className={`rounded-lg border px-3 py-2 text-left text-xs transition-colors ${
                    aiConfig.geminiModel === 'gemini-3.1-flash-lite'
                      ? 'border-blue-800 bg-[#132968] text-white'
                      : 'border-blue-200 bg-slate-50 text-slate-800 hover:border-blue-400'
                  }`}
                >
                  <p className="font-semibold">Flash-Lite (Fastest)</p>
                  <p
                    className={`mt-0.5 text-[11px] ${
                      aiConfig.geminiModel === 'gemini-3.1-flash-lite'
                        ? 'text-blue-100'
                        : 'text-slate-500'
                    }`}
                  >
                    Low latency + Google Search
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => setGeminiModel('gemini-4-hydrogen')}
                  className={`rounded-lg border px-3 py-2 text-left text-xs transition-colors ${
                    aiConfig.geminiModel === 'gemini-4-hydrogen'
                      ? 'border-blue-800 bg-[#132968] text-white'
                      : 'border-blue-200 bg-slate-50 text-slate-800 hover:border-blue-400'
                  }`}
                >
                  <p className="font-semibold">Hydrogen (Reasoning)</p>
                  <p
                    className={`mt-0.5 text-[11px] ${
                      aiConfig.geminiModel === 'gemini-4-hydrogen'
                        ? 'text-blue-100'
                        : 'text-slate-500'
                    }`}
                  >
                    Deeper multi-slip analysis
                  </p>
                </button>
              </div>

              {lastProviderUsed && (
                <p className="mt-3 text-[11px] text-slate-600">
                  Last active provider:{' '}
                  <strong className="font-semibold text-slate-900">
                    {lastProviderUsed}
                  </strong>
                </p>
              )}

              {typeof referenceWebsitesCount === 'number' && onOpenReferenceWebsites && (
                <div className="mt-3 flex items-center justify-between gap-2 rounded-lg border border-blue-100 bg-blue-50/70 px-3 py-2 text-[11px] text-slate-700">
                  <span>
                    <strong className="text-slate-900">
                      {referenceWebsitesCount} Reference Websites
                    </strong>{' '}
                    active for Phase 3 Deep Search
                  </span>
                  <button
                    type="button"
                    onClick={onOpenReferenceWebsites}
                    className="font-semibold text-blue-800 underline underline-offset-2 hover:text-blue-950"
                  >
                    Manage Sites
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Live Connection Test Result Card */}
      {connectionTestResult && (
        <div
          role="status"
          className={`rounded-xl border p-5 shadow-md ${
            connectionTestResult.ok
              ? 'border-green-300 bg-green-50 text-slate-900'
              : 'border-red-300 bg-red-50 text-red-950'
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              {connectionTestResult.ok ? (
                <CheckCircle2 className="h-4 w-4 text-green-700" aria-hidden="true" />
              ) : (
                <XCircle className="h-4 w-4 text-red-700" aria-hidden="true" />
              )}
              <h3 className="text-sm font-bold">
                {connectionTestResult.ok
                  ? `Connected: ${connectionTestResult.provider}`
                  : `Connection Check Failed (${connectionTestResult.provider})`}
              </h3>
            </div>

            <span className="font-mono text-xs font-semibold tabular-nums">
              {connectionTestResult.latencyMs} ms
              {connectionTestResult.model ? ` · ${connectionTestResult.model}` : ''}
              {connectionTestResult.googleSearchActive
                ? ` · ${connectionTestResult.groundedSourcesCount} Google URLs`
                : ''}
            </span>
          </div>

          <p className="mt-2 text-xs leading-relaxed">
            {connectionTestResult.ok
              ? connectionTestResult.detail
              : connectionTestResult.error || connectionTestResult.detail}
          </p>

          {connectionTestResult.sampleSources.length > 0 && (
            <div className="mt-3 flex flex-wrap gap-3 border-t border-green-200 pt-2.5">
              {connectionTestResult.sampleSources.map((src) => (
                <a
                  key={src.uri}
                  href={src.uri}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-xs font-medium text-green-800 underline underline-offset-2 hover:text-green-950"
                >
                  <span className="max-w-[220px] truncate">{src.title}</span>
                  <ExternalLink className="h-3 w-3 shrink-0" aria-hidden="true" />
                </a>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Secure Server-Side Integration Instructions (No Browser Key Inputs) */}
      <div className="rounded-xl border border-blue-200 bg-white p-5 text-slate-900 shadow-md">
        <div className="flex items-center gap-2 border-b border-blue-100 pb-3">
          <ShieldCheck className="h-4 w-4 text-green-700" aria-hidden="true" />
          <h2 className="font-display text-base font-bold text-slate-900">
            How to Connect API Keys Securely
          </h2>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-5 text-xs text-slate-700 md:grid-cols-3">
          <div>
            <p className="font-bold text-slate-900">1. Google AI Studio</p>
            <p className="mt-1 leading-relaxed">
              Open <strong>Settings &gt; Secrets</strong> in the top-right AI Studio menu and add{' '}
              <code className="font-mono font-semibold text-blue-800">GEMINI_API_KEY</code>,{' '}
              <code className="font-mono font-semibold text-blue-800">PERPLEXITY_API_KEY</code>, or{' '}
              <code className="font-mono font-semibold text-blue-800">ANTHROPIC_API_KEY</code>.
            </p>
          </div>

          <div>
            <p className="font-bold text-slate-900">2. Local Machine</p>
            <p className="mt-1 leading-relaxed">
              Place your server keys in a local <code className="font-mono font-semibold text-blue-800">.env</code> file next to{' '}
              <code className="font-mono font-semibold text-blue-800">.env.example</code> and restart the local server so keys stay private off the browser.
            </p>
          </div>

          <div>
            <p className="font-bold text-slate-900">3. Netlify Cloud Hosting</p>
            <p className="mt-1 leading-relaxed">
              Add those same variable names under{' '}
              <strong>Site Configuration &gt; Environment Variables</strong> in Netlify so the serverless functions connect automatically.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
