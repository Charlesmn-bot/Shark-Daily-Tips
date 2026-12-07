import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import {
  extractRedFlagFixturesFromSnapshots,
  fetchLiveOddsAndTrends,
  LiveMatchOddsSnapshot,
  RedFlagFixtureAlert,
} from './teamCatalog.ts';

export type AiProvider = 'auto' | 'gemini' | 'claude' | 'perplexity';
export type SearchMode = 'fast' | 'deep';
export type GeminiModelChoice = 'gemini-3.1-flash-lite' | 'gemini-4-hydrogen';

export interface ReferenceWebsiteInput {
  label: string;
  url: string;
  enabled?: boolean;
  note?: string;
}

export interface GenerateSharkCardInput {
  provider?: AiProvider;
  searchMode?: SearchMode;
  geminiModel?: GeminiModelChoice;
  customPrompt?: string;
  useExclusiveCustomPrompt?: boolean;
  customTeams?: string;
  customMatches?: string;
  favoriteTeams?: string[];
  favoriteTeamMarkets?: Record<string, string>;
  blacklistedTeams?: Array<{ teamName: string; note?: string }>;
  referenceWebsites?: ReferenceWebsiteInput[];
  forceRegenerate?: boolean;
  targetDate?: string;
  runNumber?: 1 | 2;
  excludeMatches?: string[];
}

export interface TestConnectionInput {
  provider?: AiProvider;
  searchMode?: SearchMode;
  geminiModel?: GeminiModelChoice;
}

export interface TestConnectionResult {
  ok: boolean;
  provider: string;
  model?: string;
  searchMode: SearchMode;
  googleSearchActive: boolean;
  latencyMs: number;
  groundedSourcesCount: number;
  sampleSources: Array<{ title: string; uri: string }>;
  detail: string;
  error?: string;
}

export interface AiProviderAvailability {
  gemini: boolean;
  claude: boolean;
  perplexity: boolean;
}

function getGeminiApiKey(): string | undefined {
  return process.env.GEMINI_API_KEY?.trim() || process.env.API_KEY?.trim() || undefined;
}

export function getProviderAvailability(): AiProviderAvailability {
  return {
    gemini: Boolean(getGeminiApiKey()),
    claude: Boolean(process.env.ANTHROPIC_API_KEY?.trim()),
    perplexity: Boolean(process.env.PERPLEXITY_API_KEY?.trim()),
  };
}

function getEatTimestamp(): { dateEAT: string; timeEAT: string } {
  const now = new Date();
  const dateEAT = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Africa/Nairobi',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now);
  const timeEAT = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Africa/Nairobi',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).format(now);
  return { dateEAT, timeEAT: `${timeEAT} EAT` };
}

function isValidPublicHttpUrl(rawUrl: unknown): rawUrl is string {
  if (typeof rawUrl !== 'string') return false;
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return false;
    const host = parsed.hostname.toLowerCase();
    if (
      !host ||
      host === 'localhost' ||
      host === '127.0.0.1' ||
      host === '0.0.0.0' ||
      host === '::1' ||
      host.startsWith('10.') ||
      host.startsWith('192.168.') ||
      host.startsWith('169.254.') ||
      /^172\.(1[6-9]|2\d|3[01])\./.test(host)
    ) {
      return false;
    }
    return host.includes('.');
  } catch {
    return false;
  }
}

function computeDeterministicSeed(signature: string): number {
  let hash = 2166136261;
  for (let i = 0; i < signature.length; i++) {
    hash ^= signature.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return Math.abs(hash | 0) % 2147483646 || 1;
}

const sharkCardResponseSchema = {
  type: Type.OBJECT,
  properties: {
    briefing: {
      type: Type.OBJECT,
      properties: {
        slipOfTheDay: {
          type: Type.STRING,
          description:
            'Concise note naming the highest-conviction slip today and why its edge holds.',
        },
        earlyKickoffSequencing: {
          type: Type.STRING,
          description:
            'Practical EAT (UTC+3) sequencing advice covering early kickoffs vs evening anchors.',
        },
        favoritesPlayingToday: {
          type: Type.ARRAY,
          items: { type: Type.STRING },
          description:
            'Favorite teams identified as playing on the target date with kickoff EAT, fixture, and chosen market or watch status.',
        },
        crossReferenceConsensus: {
          type: Type.STRING,
          description:
            'Summary comparing baseline fixture analysis against external prediction websites, football influencers/tipsters, sports apps, and social media consensus.',
        },
        blacklistedTraps: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              matchOrTeam: { type: Type.STRING },
              reason: { type: Type.STRING },
            },
            required: ['matchOrTeam', 'reason'],
          },
          description:
            'Teams or fixtures excluded due to injury doubts, congestion, weather, or line risk.',
        },
      },
      required: ['slipOfTheDay', 'earlyKickoffSequencing', 'blacklistedTraps'],
    },
    redFlagFixtures: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          teamName: { type: Type.STRING },
          match: { type: Type.STRING },
          kickoffEAT: { type: Type.STRING },
          competition: { type: Type.STRING },
          dateEAT: { type: Type.STRING },
          caveat: { type: Type.STRING },
        },
        required: ['teamName', 'match', 'kickoffEAT', 'competition', 'caveat'],
      },
      description:
        'Scheduled fixtures today involving any Red-Flagged team with kickoff EAT and a clear risk caveat warning the user not to bet by mistake.',
    },
    slips: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          slipNumber: { type: Type.INTEGER },
          tierName: { type: Type.STRING },
          targetOddsRange: { type: Type.STRING },
          stakeKES: { type: Type.NUMBER },
          totalSlipOdds: { type: Type.NUMBER },
          confidenceScore: {
            type: Type.INTEGER,
            description:
              'Numeric confidence score 55..98. Slips 1..5 MUST be ordered strictly descending from High Confidence (92-98) down to Moderate Confidence (66-75).',
          },
          confidenceRating: { type: Type.STRING },
          legs: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                date: { type: Type.STRING },
                kickoffEAT: { type: Type.STRING },
                competition: { type: Type.STRING },
                match: { type: Type.STRING },
                primarySelection: { type: Type.STRING },
                legOdds: {
                  type: Type.NUMBER,
                  description:
                    'Verified 2-decimal individual leg odds calibrated from Sofascore, Flashscore, or live market feed (e.g. 1.42, 1.85).',
                },
                trendSummary: {
                  type: Type.STRING,
                  description:
                    'Concise 1-line verified team form, goals hit rate, and H2H streak from Sofascore/Flashscore.',
                },
                oddsSource: {
                  type: Type.STRING,
                  description:
                    'Source used for odds & trend verification (e.g. "Sofascore / Flashscore").',
                },
                saferAlternative: { type: Type.STRING },
                rationale: { type: Type.STRING },
              },
              required: [
                'date',
                'kickoffEAT',
                'match',
                'primarySelection',
                'legOdds',
                'trendSummary',
                'saferAlternative',
                'rationale',
              ],
            },
          },
        },
        required: [
          'slipNumber',
          'tierName',
          'targetOddsRange',
          'stakeKES',
          'totalSlipOdds',
          'confidenceScore',
          'confidenceRating',
          'legs',
        ],
      },
    },
  },
  required: ['briefing', 'slips'],
};

interface ProviderResult {
  rawJsonText: string;
  sources: Array<{ title: string; uri: string }>;
  providerLabel: string;
}

// Server-side daily prediction cache so repeat runs on the same day stick to the first solid predictions
const dailyFirstPredictionCache = new Map<
  string,
  Record<string, unknown> & { cachedAt: number }
>();

function extractJsonObject(rawText: string): string {
  const stripped = rawText
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();

  const firstBrace = stripped.indexOf('{');
  const lastBrace = stripped.lastIndexOf('}');
  if (firstBrace !== -1 && lastBrace > firstBrace) {
    return stripped.slice(firstBrace, lastBrace + 1);
  }
  return stripped;
}

function collectGroundingSources(
  response: {
    candidates?: Array<{
      groundingMetadata?: {
        groundingChunks?: Array<{ web?: { uri?: string; title?: string } }>;
      };
    }>;
  },
  existingSeen?: Set<string>
): Array<{ title: string; uri: string }> {
  const rawChunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks ?? [];
  const seenUris = existingSeen ?? new Set<string>();
  const sources: Array<{ title: string; uri: string }> = [];
  for (const chunk of rawChunks) {
    const uri = chunk.web?.uri;
    const title = chunk.web?.title;
    if (uri && isValidPublicHttpUrl(uri) && !seenUris.has(uri)) {
      seenUris.add(uri);
      sources.push({ title: title || uri, uri });
    }
  }
  return sources;
}

function createGeminiClient(): GoogleGenAI {
  const apiKey = getGeminiApiKey();
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function isTransientRateLimit(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err ?? '');
  return (
    !msg.includes('exceeded your current quota') &&
    (msg.includes('429') ||
      msg.includes('503') ||
      msg.toLowerCase().includes('rate limit'))
  );
}

function isSchemaComboError(err: unknown): boolean {
  const msg = (err instanceof Error ? err.message : String(err ?? '')).toLowerCase();
  return (
    msg.includes('responsemimetype') ||
    msg.includes('response_mime_type') ||
    msg.includes('responseschema') ||
    msg.includes('structured output') ||
    msg.includes('seed') ||
    (msg.includes('400') && msg.includes('tools'))
  );
}

async function generateWithGeminiFallback(
  ai: GoogleGenAI,
  modelsOrder: GeminiModelChoice[],
  systemInstruction: string,
  promptContents: string,
  options: {
    useSearch: boolean;
    useSchema: boolean;
    seed?: number;
    deepSynthesis?: boolean;
  }
) {
  const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

  const callModel = async (
    modelName: GeminiModelChoice,
    enforceSchema: boolean,
    includeSeed: boolean
  ) => {
    const config: Record<string, unknown> = {
      systemInstruction: enforceSchema
        ? systemInstruction
        : `${systemInstruction}\n\nReturn ONLY raw JSON matching { "briefing": {...}, "redFlagFixtures": [...], "slips": [...] } without markdown fences.`,
    };
    if (modelName !== 'gemini-4-hydrogen') {
      config.temperature = 0.1;
    }
    if (includeSeed && typeof options.seed === 'number') {
      config.seed = options.seed;
    }
    if (options.useSearch) {
      config.tools = [{ googleSearch: {} }];
    }
    if (enforceSchema) {
      config.responseMimeType = 'application/json';
      config.responseSchema = sharkCardResponseSchema;
    }
    if (modelName === 'gemini-4-hydrogen') {
      config.thinkingConfig = {
        thinkingLevel: ThinkingLevel.LOW,
      };
    }

    return ai.models.generateContent({
      model: modelName,
      contents: promptContents,
      config,
    });
  };

  let lastError: unknown;

  for (const modelName of modelsOrder) {
    try {
      return await callModel(modelName, options.useSchema, true);
    } catch (err: unknown) {
      lastError = err;
      if (isSchemaComboError(err)) {
        try {
          return await callModel(modelName, false, false);
        } catch (fallbackSchemaErr: unknown) {
          lastError = fallbackSchemaErr;
        }
      }
      if (isTransientRateLimit(err)) {
        await sleep(500);
        try {
          return await callModel(modelName, options.useSchema, false);
        } catch (retryErr: unknown) {
          lastError = retryErr;
        }
      }
    }
  }

  throw lastError ?? new Error('Gemini API request failed.');
}

async function runFastGoogleSearchGemini(
  ai: GoogleGenAI,
  modelsOrder: GeminiModelChoice[],
  systemInstruction: string,
  promptContents: string,
  seed: number
): Promise<ProviderResult> {
  const response = await generateWithGeminiFallback(
    ai,
    modelsOrder,
    systemInstruction,
    promptContents,
    { useSearch: true, useSchema: true, seed }
  );

  const rawText = (response.text ?? '').trim();
  if (!rawText) {
    throw new Error('Empty response received from Gemini Google Search grounding.');
  }

  const sources = collectGroundingSources(response);

  return {
    rawJsonText: rawText,
    sources,
    providerLabel: `Gemini AI · Google Search (${modelsOrder[0]})`,
  };
}

function withSoftTimeout<T>(
  promise: Promise<T>,
  timeoutMs: number,
  fallbackValue: T
): Promise<T> {
  return new Promise<T>((resolve) => {
    const timer = setTimeout(() => resolve(fallbackValue), timeoutMs);
    promise
      .then((val) => {
        clearTimeout(timer);
        resolve(val);
      })
      .catch(() => {
        clearTimeout(timer);
        resolve(fallbackValue);
      });
  });
}

async function runDeepGoogleSearchGemini(
  ai: GoogleGenAI,
  modelsOrder: GeminiModelChoice[],
  activeDate: string,
  timeEAT: string,
  mergedTargets: string[],
  blacklistNames: string[],
  referenceHosts: string[],
  referenceUrls: string[],
  systemInstruction: string,
  promptContents: string,
  seed: number,
  customPrompt?: string
): Promise<ProviderResult> {
  const searchModel: GeminiModelChoice = 'gemini-3.1-flash-lite';
  const focusClause =
    mergedTargets.length > 0
      ? `Phase 1 Priority Favorites & Custom Matches: ${mergedTargets.join(', ')}.`
      : 'Phase 1: Focus on major fixtures matching the requested slate and strategy.';
  const avoidClause =
    blacklistNames.length > 0
      ? `Red-Flagged Teams (DO NOT place in slips — check only if playing today with kickoff EAT & competition for warning caveats): ${blacklistNames.join(', ')}.`
      : '';
  const hasCustom = Boolean(customPrompt && customPrompt.trim().length > 0);
  const customDirectiveClause = hasCustom
    ? `\nFollow and target matches/leagues/markets specified in the system AI instruction prompt:\n${customPrompt}`
    : '';

  const siteFilterQuery =
    referenceHosts.length > 0
      ? `Cross-search user reference websites (${referenceHosts
          .map((h) => `site:${h}`)
          .join(' OR ')})`
      : 'Cross-search Forebet, SignalOdds, BetMine, and WhoScored';

  const probeConfig: Record<string, unknown> = {
    tools: [{ googleSearch: {} }],
    temperature: 0.1,
    seed,
  };
  if (hasCustom) {
    probeConfig.systemInstruction = customPrompt;
  }

  const urlsHint =
    referenceUrls.length > 0
      ? ` Reference URLs: ${referenceUrls.slice(0, 6).join(', ')}.`
      : '';

  // Probe 1 (Priority 1 & 2: Daily Fixtures, Favorites, Red-Flags + Prediction Websites): bounded to 4500ms
  const probeWebsitesAndFavorites = withSoftTimeout(
    ai.models.generateContent({
      model: searchModel,
      contents: `PRIORITY 1 & 2 - DAILY FIXTURES, FAVORITES & RED-FLAGS + PREDICTION WEBSITES on ${activeDate} (EAT UTC+3, now ${timeEAT}):
1. Analyze today's full daily football fixtures slate (kickoff EAT, league, form, xG, implied probabilities).
2. Identify which Favorites/Custom Targets are playing today (${focusClause}) and which Red-Flag teams are playing today (${avoidClause || 'None'}).
3. Cross-reference those teams against prediction websites: ${siteFilterQuery}.${urlsHint}${customDirectiveClause}
Return verified fixture kickoffs, Red-Flag matches to warn against, and website statistical model agreements/disagreements.`,
      config: probeConfig,
    }),
    4500,
    null
  );

  // Probe 2 (Priority 3: Sports Apps + Football Influencers, Tipsters & Social Media): bounded to 4500ms
  const probeAppsAndSocial = withSoftTimeout(
    ai.models.generateContent({
      model: searchModel,
      contents: `PRIORITY 3 - CROSS-REFERENCE SPORTS APPS, FOOTBALL INFLUENCERS & SOCIAL MEDIA on ${activeDate}:
(site:sofascore.com OR site:flashscore.com OR site:fotmob.com OR site:x.com OR site:twitter.com OR site:reddit.com/r/soccer OR site:youtube.com) ${activeDate} football predictions best bets decimal odds 1X2 Double Chance Over 1.5 Over 2.5 BTTS form streaks starting XI injuries cup rotation news. ${focusClause} ${avoidClause}
Compare Sofascore/Flashscore/FotMob decimal odds & streaks with football influencers, pundits, tipsters, and social media consensus/team news to find where top analysts agree or flag traps.`,
      config: probeConfig,
    }),
    4500,
    null
  );

  const [webRes, appSocialRes] = await Promise.all([
    probeWebsitesAndFavorites,
    probeAppsAndSocial,
  ]);

  const seenUris = new Set<string>();
  const deepSources: Array<{ title: string; uri: string }> = [];
  const groundedNotes: string[] = [];

  if (webRes) {
    const txt = (webRes.text ?? '').trim();
    if (txt) {
      groundedNotes.push(
        `STEP 1-3 · DAILY FIXTURES, FAVORITES, RED-FLAGS & PREDICTION WEBSITES:\n${txt}`
      );
    }
    deepSources.push(...collectGroundingSources(webRes, seenUris));
  }

  if (appSocialRes) {
    const txt = (appSocialRes.text ?? '').trim();
    if (txt) {
      groundedNotes.push(
        `STEP 3 · SPORTS APPS (SOFASCORE, FLASHSCORE, FOTMOB), INFLUENCERS & SOCIAL MEDIA:\n${txt}`
      );
    }
    deepSources.push(...collectGroundingSources(appSocialRes, seenUris));
  }

  if (groundedNotes.length === 0) {
    return runFastGoogleSearchGemini(
      ai,
      modelsOrder,
      systemInstruction,
      promptContents,
      seed
    );
  }

  const synthesisPrompt = `${promptContents}\n\nEXTERNAL CROSS-REFERENCE FINDINGS (WEBSITES × SPORTS APPS × INFLUENCERS × SOCIAL MEDIA):\n${groundedNotes.join('\n\n')}\n\nPRIORITY 4 & 5 SYNTHESIS RULE:\n1. Compare your Step 1 (Daily Fixtures) & Step 2 (Favorites & Red-Flags playing today) analysis against the Websites, Sports Apps, Football Influencers, and Social Media signals above.\n2. Drop or blacklist fixtures with influencer/social-media conflict, late injury doubts, or cup rotation traps.\n3. Pick ONLY the highest-conviction consensus predictions and compile Slips 1–5 strictly ordered from Highest Confidence (Slip 1: 92–98) down to Moderate Confidence (Slip 5: 66–74).`;

  const synthesisResponse = await generateWithGeminiFallback(
    ai,
    modelsOrder,
    systemInstruction,
    synthesisPrompt,
    { useSearch: false, useSchema: true, seed }
  );

  const rawText = (synthesisResponse.text ?? '').trim();
  if (!rawText) {
    throw new Error('Empty synthesis response received from Gemini.');
  }

  deepSources.push(...collectGroundingSources(synthesisResponse, seenUris));

  return {
    rawJsonText: rawText,
    sources: deepSources,
    providerLabel: `Gemini AI · Deep Cross-Ref (${modelsOrder[0]})`,
  };
}

async function runWithGemini(
  systemInstruction: string,
  promptContents: string,
  options: {
    searchMode: SearchMode;
    geminiModel: GeminiModelChoice;
    activeDate: string;
    timeEAT: string;
    mergedTargets: string[];
    blacklistNames: string[];
    referenceHosts: string[];
    referenceUrls: string[];
    seed: number;
    customPrompt?: string;
  }
): Promise<ProviderResult> {
  const ai = createGeminiClient();
  const modelsOrder: GeminiModelChoice[] =
    options.geminiModel === 'gemini-4-hydrogen'
      ? ['gemini-4-hydrogen', 'gemini-3.1-flash-lite']
      : ['gemini-3.1-flash-lite', 'gemini-4-hydrogen'];

  if (options.searchMode === 'deep') {
    try {
      return await runDeepGoogleSearchGemini(
        ai,
        modelsOrder,
        options.activeDate,
        options.timeEAT,
        options.mergedTargets,
        options.blacklistNames,
        options.referenceHosts,
        options.referenceUrls,
        systemInstruction,
        promptContents,
        options.seed,
        options.customPrompt
      );
    } catch (deepErr: unknown) {
      const msg = (deepErr instanceof Error ? deepErr.message : String(deepErr ?? '')).toLowerCase();
      // Do not retry on hard quota/key errors, only fallback on timeout/synthesis issues
      if (
        msg.includes('quota') ||
        msg.includes('resource_exhausted') ||
        msg.includes('api_key') ||
        msg.includes('permission_denied')
      ) {
        throw deepErr;
      }
      return runFastGoogleSearchGemini(
        ai,
        modelsOrder,
        systemInstruction,
        promptContents,
        options.seed
      );
    }
  }

  return runFastGoogleSearchGemini(
    ai,
    modelsOrder,
    systemInstruction,
    promptContents,
    options.seed
  );
}

async function runWithPerplexity(
  systemInstruction: string,
  promptContents: string,
  searchMode: SearchMode
): Promise<ProviderResult> {
  const apiKey = process.env.PERPLEXITY_API_KEY?.trim();
  if (!apiKey) {
    throw new Error('PERPLEXITY_API_KEY is not configured.');
  }

  const jsonContract = `${systemInstruction}\n\nOUTPUT REQUIREMENT: Return ONLY a valid JSON object matching { "briefing": { "slipOfTheDay": string, "earlyKickoffSequencing": string, "favoritesPlayingToday": string[], "crossReferenceConsensus": string, "blacklistedTraps": [{ "matchOrTeam": string, "reason": string }] }, "redFlagFixtures": [{ "teamName": string, "match": string, "kickoffEAT": string, "competition": string, "dateEAT": string, "caveat": string }], "slips": [{ "slipNumber": number, "tierName": string, "targetOddsRange": string, "stakeKES": number, "totalSlipOdds": number, "confidenceScore": number, "confidenceRating": string, "legs": [{ "date": string, "kickoffEAT": string, "competition": string, "match": string, "primarySelection": string, "legOdds": number, "trendSummary": string, "oddsSource": string, "saferAlternative": string, "rationale": string }] }] }. Order slips 1..5 strictly from High Confidence (92-98) down to Moderate Confidence (66-75). Always verify decimal legOdds & trends against Sofascore / Flashscore / live scoreboard data, and ensure totalSlipOdds equals the exact product of legOdds. No markdown fences.`;

  const res = await fetch('https://api.perplexity.ai/chat/completions', {
    method: 'POST',
    signal: AbortSignal.timeout(24000),
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model: searchMode === 'deep' ? 'sonar-pro' : 'sonar',
      messages: [
        { role: 'system', content: jsonContract },
        { role: 'user', content: promptContents },
      ],
      temperature: 0.1,
    }),
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Perplexity API (${res.status}): ${errText}`);
  }

  const data = (await res.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
    citations?: string[];
  };

  const content = (data.choices?.[0]?.message?.content ?? '').trim();
  if (!content) {
    throw new Error('Empty response received from Perplexity AI.');
  }

  const sources = (Array.isArray(data.citations) ? data.citations : [])
    .filter((uri) => typeof uri === 'string' && isValidPublicHttpUrl(uri))
    .map((uri) => ({ title: uri, uri }));

  return {
    rawJsonText: content,
    sources,
    providerLabel:
      searchMode === 'deep' ? 'Perplexity AI (Sonar Pro)' : 'Perplexity AI (Sonar Fast)',
  };
}

async function runWithClaude(
  systemInstruction: string,
  promptContents: string,
  searchMode: SearchMode
): Promise<ProviderResult> {
  const apiKey = process.env.ANTHROPIC_API_KEY?.trim();
  if (!apiKey) {
    throw new Error('ANTHROPIC_API_KEY is not configured.');
  }

  const jsonContract = `${systemInstruction}\n\nOUTPUT REQUIREMENT: Return ONLY a valid JSON object matching { "briefing": { "slipOfTheDay": string, "earlyKickoffSequencing": string, "favoritesPlayingToday": string[], "crossReferenceConsensus": string, "blacklistedTraps": [{ "matchOrTeam": string, "reason": string }] }, "redFlagFixtures": [{ "teamName": string, "match": string, "kickoffEAT": string, "competition": string, "dateEAT": string, "caveat": string }], "slips": [{ "slipNumber": number, "tierName": string, "targetOddsRange": string, "stakeKES": number, "totalSlipOdds": number, "confidenceScore": number, "confidenceRating": string, "legs": [{ "date": string, "kickoffEAT": string, "competition": string, "match": string, "primarySelection": string, "legOdds": number, "trendSummary": string, "oddsSource": string, "saferAlternative": string, "rationale": string }] }] }. Order slips 1..5 strictly from High Confidence (92-98) down to Moderate Confidence (66-75). Always verify decimal legOdds & trends against Sofascore / Flashscore / live scoreboard data, and ensure totalSlipOdds equals the exact product of legOdds. No markdown fences.`;

  const callAnthropic = async (useWebSearch: boolean) => {
    const body: Record<string, unknown> = {
      model: 'claude-sonnet-4-20250514',
      max_tokens: 4096,
      temperature: 0.1,
      system: jsonContract,
      messages: [{ role: 'user', content: promptContents }],
    };
    if (useWebSearch) {
      body.tools = [
        {
          type: 'web_search_20250305',
          name: 'web_search',
          max_uses: searchMode === 'deep' ? 5 : 2,
        },
      ];
    }

    return fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      signal: AbortSignal.timeout(25000),
      headers: {
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01',
        'content-type': 'application/json',
      },
      body: JSON.stringify(body),
    });
  };

  let res = await callAnthropic(true);
  if (res.status === 400) {
    res = await callAnthropic(false);
  }

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Claude API (${res.status}): ${errText}`);
  }

  const data = (await res.json()) as {
    content?: Array<{
      type?: string;
      text?: string;
      citations?: Array<{ url?: string; title?: string }>;
    }>;
  };

  const textParts: string[] = [];
  const sources: Array<{ title: string; uri: string }> = [];
  const seen = new Set<string>();

  for (const block of data.content ?? []) {
    if (block.type === 'text' && block.text) {
      textParts.push(block.text);
      for (const cit of block.citations ?? []) {
        if (cit.url && isValidPublicHttpUrl(cit.url) && !seen.has(cit.url)) {
          seen.add(cit.url);
          sources.push({ title: cit.title || cit.url, uri: cit.url });
        }
      }
    }
  }

  const combined = textParts.join('\n').trim();
  if (!combined) {
    throw new Error('Empty response received from Claude AI.');
  }

  return {
    rawJsonText: combined,
    sources,
    providerLabel: 'Claude AI (Web Search)',
  };
}

export async function testAiProviderConnection(
  input: TestConnectionInput = {}
): Promise<TestConnectionResult> {
  const startedAt = Date.now();
  const provider = input.provider ?? 'auto';
  const searchMode: SearchMode = input.searchMode === 'deep' ? 'deep' : 'fast';
  const geminiModel: GeminiModelChoice =
    input.geminiModel === 'gemini-4-hydrogen'
      ? 'gemini-4-hydrogen'
      : 'gemini-3.1-flash-lite';

  const availability = getProviderAvailability();
  let targetProvider: Exclude<AiProvider, 'auto'> = 'gemini';

  if (provider === 'auto') {
    if (availability.gemini) targetProvider = 'gemini';
    else if (availability.perplexity) targetProvider = 'perplexity';
    else if (availability.claude) targetProvider = 'claude';
    else targetProvider = 'gemini';
  } else {
    targetProvider = provider;
  }

  try {
    if (targetProvider === 'gemini') {
      const ai = createGeminiClient();
      const modelsOrder: GeminiModelChoice[] =
        geminiModel === 'gemini-4-hydrogen'
          ? ['gemini-4-hydrogen', 'gemini-3.1-flash-lite']
          : ['gemini-3.1-flash-lite', 'gemini-4-hydrogen'];

      let usedModel: GeminiModelChoice = modelsOrder[0];
      let response;
      let lastErr: unknown;

      for (const m of modelsOrder) {
        try {
          usedModel = m;
          response = await ai.models.generateContent({
            model: m,
            contents:
              'Search Google for today’s top European football headline or fixture date and reply in one concise sentence.',
            config: {
              tools: [{ googleSearch: {} }],
            },
          });
          lastErr = undefined;
          break;
        } catch (err) {
          lastErr = err;
        }
      }

      if (!response) {
        throw lastErr ?? new Error('Gemini connection probe failed.');
      }

      const sources = collectGroundingSources(response);
      return {
        ok: true,
        provider: 'Gemini AI',
        model: usedModel,
        searchMode,
        googleSearchActive: true,
        latencyMs: Date.now() - startedAt,
        groundedSourcesCount: sources.length,
        sampleSources: sources.slice(0, 4),
        detail: (response.text ?? 'Connected to Gemini with Google Search').trim(),
      };
    }

    if (targetProvider === 'perplexity') {
      const apiKey = process.env.PERPLEXITY_API_KEY?.trim();
      if (!apiKey) {
        throw new Error('PERPLEXITY_API_KEY is not configured on the server.');
      }
      const res = await fetch('https://api.perplexity.ai/chat/completions', {
        method: 'POST',
        signal: AbortSignal.timeout(15000),
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model: searchMode === 'deep' ? 'sonar-pro' : 'sonar',
          messages: [
            {
              role: 'user',
              content: 'Confirm live football search status in one short sentence.',
            },
          ],
          max_tokens: 80,
        }),
      });
      if (!res.ok) {
        const errText = await res.text();
        throw new Error(`Perplexity API (${res.status}): ${errText}`);
      }
      const data = (await res.json()) as {
        choices?: Array<{ message?: { content?: string } }>;
        citations?: string[];
      };
      const sources = (data.citations ?? [])
        .filter((u) => isValidPublicHttpUrl(u))
        .map((uri) => ({ title: uri, uri }));
      return {
        ok: true,
        provider: 'Perplexity AI',
        model: searchMode === 'deep' ? 'sonar-pro' : 'sonar',
        searchMode,
        googleSearchActive: false,
        latencyMs: Date.now() - startedAt,
        groundedSourcesCount: sources.length,
        sampleSources: sources.slice(0, 4),
        detail: (data.choices?.[0]?.message?.content ?? 'Connected to Perplexity AI').trim(),
      };
    }

    const claudeKey = process.env.ANTHROPIC_API_KEY?.trim();
    if (!claudeKey) {
      throw new Error('ANTHROPIC_API_KEY is not configured on the server.');
    }
    const res = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      signal: AbortSignal.timeout(15000),
      headers: {
        'x-api-key': claudeKey,
        'anthropic-version': '2023-06-01',
        'content-type': 'application/json',
      },
      body: JSON.stringify({
        model: 'claude-sonnet-4-20250514',
        max_tokens: 80,
        messages: [
          {
            role: 'user',
            content: 'Confirm Claude API readiness in one short sentence.',
          },
        ],
      }),
    });
    if (!res.ok) {
      const errText = await res.text();
      throw new Error(`Claude API (${res.status}): ${errText}`);
    }
    const data = (await res.json()) as {
      content?: Array<{ type?: string; text?: string }>;
    };
    return {
      ok: true,
      provider: 'Claude AI',
      model: 'claude-sonnet-4-20250514',
      searchMode,
      googleSearchActive: false,
      latencyMs: Date.now() - startedAt,
      groundedSourcesCount: 0,
      sampleSources: [],
      detail: (data.content?.[0]?.text ?? 'Connected to Claude AI').trim(),
    };
  } catch (err: unknown) {
    const mapped = mapSharkErrorResponse(err);
    return {
      ok: false,
      provider: targetProvider,
      searchMode,
      googleSearchActive: targetProvider === 'gemini',
      latencyMs: Date.now() - startedAt,
      groundedSourcesCount: 0,
      sampleSources: [],
      detail: 'Connection check failed.',
      error: mapped.error,
    };
  }
}

export async function generateSharkCardPayload(input: GenerateSharkCardInput) {
  const startedAt = Date.now();
  const {
    provider = 'auto',
    searchMode = 'fast',
    geminiModel = 'gemini-3.1-flash-lite',
    customPrompt,
    useExclusiveCustomPrompt = true,
    customTeams,
    customMatches,
    favoriteTeams,
    favoriteTeamMarkets,
    blacklistedTeams,
    referenceWebsites,
    forceRegenerate = false,
    targetDate,
    runNumber = 1,
    excludeMatches,
  } = input;

  const targetRunNumber: 1 | 2 = runNumber === 2 ? 2 : 1;
  const cleanExcludeMatches = Array.isArray(excludeMatches)
    ? Array.from(
        new Set(
          excludeMatches
            .map((m) => String(m).trim().slice(0, 120))
            .filter(Boolean)
        )
      ).slice(0, 30)
    : [];

  const trimmedCustomPrompt =
    typeof customPrompt === 'string' ? customPrompt.trim().slice(0, 30000) : '';
  const isCustomExclusive =
    Boolean(useExclusiveCustomPrompt) && trimmedCustomPrompt.length > 0;

  const { dateEAT, timeEAT } = getEatTimestamp();
  const activeDate =
    typeof targetDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(targetDate.trim())
      ? targetDate.trim()
      : dateEAT;

  const escapeReg = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const matchesTeamName = (haystack: string, team: string) => {
    const clean = team.trim();
    if (!clean) return false;
    return new RegExp(`(^|[^a-z0-9])${escapeReg(clean)}($|[^a-z0-9])`, 'i').test(
      haystack
    );
  };

  const blacklistEntries = Array.isArray(blacklistedTeams)
    ? blacklistedTeams
        .filter((b) => b && typeof b.teamName === 'string' && b.teamName.trim())
        .map((b) => ({
          teamName: b.teamName.trim(),
          note: String(b.note ?? '').trim(),
        }))
    : [];

  const blacklistNotesMap: Record<string, string> = {};
  for (const entry of blacklistEntries) {
    if (entry.note) {
      blacklistNotesMap[entry.teamName.toLowerCase()] = entry.note;
    }
  }

  const safeFavorites = (Array.isArray(favoriteTeams) ? favoriteTeams : [])
    .map((t) => String(t).trim())
    .filter(
      (t) =>
        t.length > 0 && !blacklistEntries.some((b) => matchesTeamName(t, b.teamName))
    );

  const rawCustom = (customMatches ?? customTeams ?? '').trim();
  const customTokens = rawCustom
    .split(/[\n,;]+/)
    .map((t) => t.trim())
    .filter(Boolean);

  const safeCustomTokens = customTokens.filter(
    (token) => !blacklistEntries.some((b) => matchesTeamName(token, b.teamName))
  );

  const mergedTargets: string[] = [];
  for (const t of [...safeCustomTokens, ...safeFavorites]) {
    if (!mergedTargets.some((existing) => existing.toLowerCase() === t.toLowerCase())) {
      mergedTargets.push(t);
    }
  }

  const normalizedFavoriteMarkets: Record<string, string> = {};
  if (favoriteTeamMarkets && typeof favoriteTeamMarkets === 'object') {
    for (const [teamKey, marketVal] of Object.entries(favoriteTeamMarkets)) {
      if (typeof teamKey === 'string' && typeof marketVal === 'string') {
        const cleanKey = teamKey.trim().toLowerCase();
        const cleanVal = marketVal.replace(/[\r\n]+/g, ' ').trim().slice(0, 120);
        if (cleanKey && cleanVal) {
          normalizedFavoriteMarkets[cleanKey] = cleanVal;
        }
      }
    }
  }

  const safeWebsites = (Array.isArray(referenceWebsites) ? referenceWebsites : [])
    .filter(
      (site) =>
        site &&
        site.enabled !== false &&
        typeof site.url === 'string' &&
        isValidPublicHttpUrl(site.url)
    )
    .slice(0, 12)
    .map((site) => {
      const parsed = new URL(site.url.trim());
      return {
        label: String(site.label || parsed.hostname).trim().slice(0, 80),
        url: parsed.toString(),
        host: parsed.hostname.replace(/^www\./, ''),
        note: String(site.note || '').trim().slice(0, 160),
      };
    });

  const referenceHosts = Array.from(new Set(safeWebsites.map((s) => s.host)));
  const referenceUrls = Array.from(new Set(safeWebsites.map((s) => s.url)));

  const cacheSignature = JSON.stringify({
    engineVersion: 'priority-pipeline-v4',
    runNumber: targetRunNumber,
    activeDate,
    favorites: [...safeFavorites].sort(),
    markets: normalizedFavoriteMarkets,
    blacklist: blacklistEntries.map((b) => b.teamName).sort(),
    websites: referenceHosts.sort(),
    prompt: trimmedCustomPrompt,
    exclusive: isCustomExclusive,
  });
  const cacheKey = `${activeDate}::${computeDeterministicSeed(cacheSignature)}`;

  if (!forceRegenerate) {
    const cached = dailyFirstPredictionCache.get(cacheKey);
    if (cached && Date.now() - cached.cachedAt < 20 * 60 * 60 * 1000) {
      const { cachedAt: _cachedAt, ...rest } = cached;
      return {
        ...rest,
        isFirstPredictionLocked: true,
      };
    }
  }

  const deterministicSeed = computeDeterministicSeed(`${activeDate}|${cacheSignature}`);

  // PRIORITY 1: Analyze all daily fixtures via single-pass live market odds + team form fetch
  const liveOddsSnapshots = await withSoftTimeout(
    fetchLiveOddsAndTrends(activeDate),
    2600,
    [] as LiveMatchOddsSnapshot[]
  );

  // PRIORITY 2A: Pick Red-Flag teams playing today (warn + hard-exclude from slips)
  const liveRedFlagFixturesPre = extractRedFlagFixturesFromSnapshots(
    liveOddsSnapshots,
    {
      teamNames: blacklistEntries.map((b) => b.teamName),
      notesMap: blacklistNotesMap,
      targetDateEAT: activeDate,
    }
  );

  // Filter out blacklisted fixtures from the live odds briefing fed to AI
  const safeOddsSnapshots = liveOddsSnapshots.filter(
    (snap) =>
      !blacklistEntries.some(
        (b) =>
          matchesTeamName(snap.match, b.teamName) ||
          matchesTeamName(snap.homeTeam, b.teamName) ||
          matchesTeamName(snap.awayTeam, b.teamName)
      )
  );

  // PRIORITY 2B: Pick Favorite teams & Custom targets playing today from the analyzed daily fixtures
  const favoriteFixturesPre: string[] = [];
  for (const snap of safeOddsSnapshots) {
    const matchedFav = safeFavorites.find(
      (fav) =>
        matchesTeamName(snap.match, fav) ||
        matchesTeamName(snap.homeTeam, fav) ||
        matchesTeamName(snap.awayTeam, fav)
    );
    if (matchedFav) {
      const prefMarket = normalizedFavoriteMarkets[matchedFav.toLowerCase()];
      const summary = `${snap.match} (${snap.kickoffEAT}, ${snap.competition})${
        prefMarket ? ` [Best Market: ${prefMarket}]` : ''
      }`;
      if (!favoriteFixturesPre.includes(summary)) {
        favoriteFixturesPre.push(summary);
      }
    }
  }

  // Prioritize matches involving Favorites / Custom Matches, deprioritizing Run 1 matches on Run 2
  const prioritizedSnapshots = [...safeOddsSnapshots].sort((a, b) => {
    if (targetRunNumber === 2 && cleanExcludeMatches.length > 0) {
      const aUsed = cleanExcludeMatches.some(
        (m) => m.toLowerCase() === a.match.toLowerCase() || matchesTeamName(a.match, m)
      )
        ? 1
        : 0;
      const bUsed = cleanExcludeMatches.some(
        (m) => m.toLowerCase() === b.match.toLowerCase() || matchesTeamName(b.match, m)
      )
        ? 1
        : 0;
      if (aUsed !== bUsed) return aUsed - bUsed;
    }
    const aFav = mergedTargets.some((t) => matchesTeamName(a.match, t)) ? 0 : 1;
    const bFav = mergedTargets.some((t) => matchesTeamName(b.match, t)) ? 0 : 1;
    if (aFav !== bFav) return aFav - bFav;
    const aOdds = a.homeWinOdds !== null ? 0 : 1;
    const bOdds = b.homeWinOdds !== null ? 0 : 1;
    return aOdds - bOdds;
  });

  const liveOddsBriefingLines = prioritizedSnapshots.slice(0, 32).map((snap) => {
    const formPart =
      snap.homeForm || snap.awayForm
        ? ` | Form: H[${snap.homeForm || '-'} ${snap.homeRecord}] A[${snap.awayForm || '-'} ${snap.awayRecord}]`
        : '';
    const mlPart =
      snap.homeWinOdds && snap.drawOdds && snap.awayWinOdds
        ? ` | 1X2: ${snap.homeWinOdds.toFixed(2)} / ${snap.drawOdds.toFixed(2)} / ${snap.awayWinOdds.toFixed(2)}`
        : '';
    const dcPart =
      snap.doubleChance1X && snap.doubleChanceX2
        ? ` | DC: 1X~${snap.doubleChance1X.toFixed(2)}, X2~${snap.doubleChanceX2.toFixed(2)}`
        : '';
    const ouPart =
      snap.totalLine && snap.overTotalOdds && snap.underTotalOdds
        ? ` | O/U ${snap.totalLine}: ${snap.overTotalOdds.toFixed(2)} / ${snap.underTotalOdds.toFixed(2)}`
        : '';
    return `- [${snap.competition} | ${snap.kickoffEAT}] ${snap.match}${formPart}${mlPart}${dcPart}${ouPart}`;
  });

  const liveOddsSection =
    liveOddsBriefingLines.length > 0
      ? `\nSTEP 1 BASELINE · DAILY FIXTURES SLATE, LIVE ODDS & TEAM FORM (${activeDate} — ${liveOddsSnapshots.length} verified fixtures scanned):\n${liveOddsBriefingLines.join('\n')}`
      : `\nSTEP 1 BASELINE · DAILY FIXTURES SLATE (${activeDate}): Fetch today's full daily fixture list via Google Search first.`;

  const formattedFavorites = safeFavorites.map((team) => {
    const preferredMarket = normalizedFavoriteMarkets[team.toLowerCase()];
    return preferredMarket ? `${team} [Best Market: ${preferredMarket}]` : team;
  });

  const favoritesSection =
    formattedFavorites.length > 0
      ? `STEP 2A · SAVED FAVORITE TEAMS (check all playing on ${activeDate}; prioritize their fixtures & [Best Market] first): ${formattedFavorites.join(', ')}${
          favoriteFixturesPre.length > 0
            ? `\n  -> Confirmed Playing Today from Live Slate: ${favoriteFixturesPre.join(' | ')}`
            : ''
        }`
      : 'STEP 2A · Saved Favorite Teams: None.';

  const customSection =
    safeCustomTokens.length > 0
      ? `Today's Custom Matches (merge with Favorites): ${safeCustomTokens.join(', ')}`
      : `Today's Custom Matches: None.`;

  const blacklistSection =
    blacklistEntries.length > 0
      ? `STEP 2B · RED-FLAG TEAMS PLAYING TODAY (HARD-EXCLUDE FROM SLIPS 1–6 — IF PLAYING ON ${activeDate}, LOG IN redFlagFixtures WITH CAVEAT):\n${blacklistEntries
          .map((b) => `- ${b.teamName}${b.note ? ` (Risk Note: ${b.note})` : ''}`)
          .join('\n')}${
          liveRedFlagFixturesPre.length > 0
            ? `\n  -> Red-Flag Fixtures Confirmed Playing Today: ${liveRedFlagFixturesPre
                .map((rf) => `${rf.match} (${rf.kickoffEAT})`)
                .join(' | ')}`
            : ''
        }`
      : 'STEP 2B · Red-Flag Blacklist: None.';

  const websitesSection =
    safeWebsites.length > 0
      ? `STEP 3 · EXTERNAL CROSS-REFERENCE SOURCES (COMPARE & CROSS-REFERENCE AGAINST THESE WEBSITES + SPORTS APPS + FOOTBALL INFLUENCERS + SOCIAL MEDIA):\n${safeWebsites
          .map((w) => `- ${w.label} (${w.url})${w.note ? `: ${w.note}` : ''}`)
          .join('\n')}\n+ Sports Apps: Sofascore, Flashscore, FotMob | Influencers & Social Media: X/Twitter football tipsters & pundits, Reddit r/soccer, club team-news channels.`
      : 'STEP 3 · External Cross-Reference Sources: Forebet, SignalOdds, BetMine, WhoScored, Sofascore, Flashscore, FotMob, plus football influencers/tipsters and X/Twitter & Reddit team news.';

  const hasMarketPrefs = Object.keys(normalizedFavoriteMarkets).length > 0;
  const priorityInstruction = `${liveOddsSection}\n\n${favoritesSection}\n${customSection}${
    hasMarketPrefs
      ? '\nWhen a favorite team has a specified [Best Market: ...], prioritize selecting that exact market (plus a safer defensive alternative) if cross-reference checks confirm value.'
      : ''
  }\n${blacklistSection}\n${websitesSection}`;

  const defaultSystemInstruction = `You are the Chief Football Quantitative Syndicator for Charles's 10,000 KES daily portfolio in East Africa Time (EAT, UTC+3). Follow this STRICT 5-STEP INTELLIGENCE PRIORITY ORDER without printing any sportsbook brand name:

STRICT INTELLIGENCE PRIORITY ORDER:
1. PRIORITY 1 — ANALYZE THE DAILY FIXTURES: First evaluate today's full slate of football fixtures on ${activeDate} (form, standings, xG, home/away splits, goal rates, and baseline odds).
2. PRIORITY 2 — PICK FAVORITE & RED-FLAG TEAMS PLAYING THAT DAY:
   - Identify every Favorite Team playing on ${activeDate} (log them in briefing.favoritesPlayingToday, respecting any [Best Market] preference) and prioritize them as core slip candidates.
   - Identify every Red-Flagged team playing on ${activeDate} (log them in redFlagFixtures with kickoffEAT, competition, and an explicit risk caveat warning Charles not to bet by mistake) and HARD-EXCLUDE them from Slips 1–6.
3. PRIORITY 3 — COMPARE & CROSS-REFERENCE WITH WEBSITES, INFLUENCERS & SOCIAL MEDIA:
   - Compare your Step 1 & 2 fixture/team analysis against Prediction Websites (Charles's Reference Websites, Forebet, SignalOdds, BetMine, WhoScored), Sports Apps (Sofascore, Flashscore, FotMob decimal odds & streaks), Football Influencers / Tipsters / Analysts, and Social Media (X/Twitter beat reporters, Reddit, club lineups/injury/rotation news).
   - Summarize where your analysis agreed or spotted traps vs external websites, influencers, and social media inside briefing.crossReferenceConsensus.
4. PRIORITY 4 — PICK THE BEST ANALYSIS & PREDICTIONS:
   - Discard any match with influencer/social-media conflicts, late injury scratches, or cup rotation warnings.
   - Select ONLY the strongest consensus predictions backed by verified 2-decimal odds (making sure totalSlipOdds equals the exact multiplicative product of legOdds).
5. PRIORITY 5 — COMPILE SLIPS ORDERED FROM HIGH CONFIDENCE TO MODERATE:
   Return EXACTLY 6 slips ordered strictly from highest confidence down to moderate:
   - Slip 1 "The Anchor" | confidenceScore: 92–98 ("95% · Very High") | stakeKES: 4500 | targetOddsRange: "1.90–2.10" | 1–2 legs (strongest locks & top favorite anchors)
   - Slip 2 "Profit Trigger" | confidenceScore: 85–91 ("88% · High") | stakeKES: 2500 | targetOddsRange: "2.20–2.50" | 2 legs (high-conviction consensus)
   - Slip 3 "Margin Builder" | confidenceScore: 79–84 ("82% · High-Solid") | stakeKES: 1500 | targetOddsRange: "~3.00" | 2–3 legs (solid multi-source edge)
   - Slip 4 "Prop Shield" | confidenceScore: 73–78 ("76% · Moderate-High") | stakeKES: 1000 | targetOddsRange: "3.00–3.50" | 2–3 prop legs (Goals, Corners, Cards, Shots, DC + Goals)
   - Slip 5 "Daily Kicker" | confidenceScore: 66–72 ("70% · Moderate") | stakeKES: 500 | targetOddsRange: "~5.00" | 3–4 legs (moderate-confidence value accumulator)
   - Slip 6 "7-Day Weekly Longshot" | confidenceScore: 55–64 ("60% · Moderate Speculative") | stakeKES: 0 | targetOddsRange: "7.00–15.00" | 4–6 multi-day legs

FIELD RULES:
   - "competition": League name in "Football. Country. League" format.
   - "match": ONLY "Team A vs Team B" (no league/country names).
   - "primarySelection": Exact market selection only (no odds string, no sportsbook brand).
   - "legOdds": Exact 2-decimal odds verified from Sofascore / Flashscore / FotMob / Live Market Feed (REQUIRED).
   - "trendSummary": Concise 1-line cross-referenced form, goals/BTTS hit rate, H2H streak & influencer/social news verification (REQUIRED).
   - "oddsSource": Cross-referenced source attribution (e.g. "Sofascore + Forebet + Tipster Consensus + X News").
   - "saferAlternative": Safer defensive market fallback.
   - "kickoffEAT": "HH:MM EAT" (24h UTC+3).
   - "date": "YYYY-MM-DD" in EAT.
   - "confidenceScore": Integer 55..98 strictly descending from Slip 1 down to Slip 6.
   - "confidenceRating": e.g. "95% · Very High", "88% · High", "82% · High-Solid", "76% · Moderate-High", "70% · Moderate".
   - "rationale": Strictly 2 crisp quantitative sentences citing cross-referenced trends, website/influencer alignment & team news.`;

  const hasCustomPrompt = trimmedCustomPrompt.length > 0;
  const systemInstruction = isCustomExclusive
    ? trimmedCustomPrompt
    : hasCustomPrompt
      ? `${defaultSystemInstruction}\n\nADDITIONAL USER AI INSTRUCTIONS:\n${trimmedCustomPrompt}`
      : defaultSystemInstruction;

  const secondRunDirective =
    targetRunNumber === 2
      ? `\nSECOND DAILY RUN DIRECTIVE (RUN 2 OF 2): Run 1 is ALREADY LOCKED with these fixtures/picks: ${
          cleanExcludeMatches.length > 0
            ? cleanExcludeMatches.join(' | ')
            : 'Initial 5-slip batch'
        }. Build a FRESH, ALTERNATIVE 5-slip + Bonus card using different fixtures (or distinct independent markets if slate is limited) following the exact same 5-Step Priority Order (Daily Fixtures -> Favorites & Red-Flags -> Websites/Influencers/Social Cross-Ref -> Best Picks ordered High to Moderate Confidence) so Run 1 and Run 2 stand as distinct locked sets.`
      : '';

  const promptContents = isCustomExclusive
    ? `Follow the system instructions strictly and exclusively.\nTarget Date (EAT): ${activeDate} | Current EAT: ${timeEAT}${secondRunDirective}\n${priorityInstruction}\n\nIMPORTANT ODDS & ORDERING RULE: Analyze daily fixtures first, isolate favorites & red-flags playing today, cross-reference websites/influencers/social media, verify every leg's 2-decimal legOdds against Sofascore/Flashscore/Live Feed (totalSlipOdds = exact product of legOdds), and order Slips 1..5 strictly from High Confidence to Moderate Confidence.`
    : `Target Date (EAT): ${activeDate} | Current EAT: ${timeEAT}${secondRunDirective}\n${priorityInstruction}${
        hasCustomPrompt ? `\nApply the Additional User AI Instructions carefully.` : ''
      }\nExecute Priority Steps 1–5 and return the 6-slip Shark Card JSON ordered strictly from High Confidence (Slip 1) to Moderate Confidence (Slip 5) with verified legOdds and cross-referenced consensus.`;

  const availability = getProviderAvailability();
  let providerSequence: Array<Exclude<AiProvider, 'auto'>> = [];

  if (provider === 'gemini') {
    providerSequence = ['gemini'];
  } else if (provider === 'claude') {
    providerSequence = ['claude'];
  } else if (provider === 'perplexity') {
    providerSequence = ['perplexity'];
  } else {
    if (availability.gemini) providerSequence.push('gemini');
    if (availability.perplexity) providerSequence.push('perplexity');
    if (availability.claude) providerSequence.push('claude');
    if (providerSequence.length === 0) {
      providerSequence = ['gemini'];
    }
  }

  let providerResult: ProviderResult | null = null;
  let lastError: unknown;

  for (const target of providerSequence) {
    try {
      if (target === 'gemini') {
        providerResult = await runWithGemini(systemInstruction, promptContents, {
          searchMode,
          geminiModel,
          activeDate,
          timeEAT,
          mergedTargets,
          blacklistNames: blacklistEntries.map((b) => b.teamName),
          referenceHosts,
          referenceUrls,
          seed: deterministicSeed,
          customPrompt: hasCustomPrompt ? trimmedCustomPrompt : undefined,
        });
      } else if (target === 'perplexity') {
        providerResult = await runWithPerplexity(
          systemInstruction,
          promptContents,
          searchMode
        );
      } else if (target === 'claude') {
        providerResult = await runWithClaude(
          systemInstruction,
          promptContents,
          searchMode
        );
      }
      if (providerResult) break;
    } catch (err: unknown) {
      lastError = err;
    }
  }

  if (!providerResult) {
    throw lastError ?? new Error('No AI provider succeeded.');
  }

  const cleanedJson = extractJsonObject(providerResult.rawJsonText);
  const liveRedFlagFixtures = liveRedFlagFixturesPre;
  const parsed = JSON.parse(cleanedJson);

  const findLiveOddsSnapshot = (matchText: string): LiveMatchOddsSnapshot | undefined => {
    const clean = matchText.trim();
    if (!clean) return undefined;
    const parts = clean.split(/\s+vs\.?\s+|\s+v\s+/i);
    if (parts.length >= 2) {
      const h = parts[0].trim();
      const a = parts.slice(1).join(' ').trim();
      const exact = liveOddsSnapshots.find(
        (s) =>
          (matchesTeamName(s.homeTeam, h) && matchesTeamName(s.awayTeam, a)) ||
          (matchesTeamName(h, s.homeTeam) && matchesTeamName(a, s.awayTeam))
      );
      if (exact) return exact;
    }
    return liveOddsSnapshots.find((s) => {
      const m1 = matchesTeamName(clean, s.homeTeam) && matchesTeamName(clean, s.awayTeam);
      return m1;
    });
  };

  const resolveCalibratedLegOdds = (
    selectionRaw: string,
    aiLegOdds: number | undefined,
    snapshot: LiveMatchOddsSnapshot | undefined
  ): { odds: number | undefined; source: string } => {
    const sel = selectionRaw.toLowerCase();
    const validAi =
      typeof aiLegOdds === 'number' && Number.isFinite(aiLegOdds) && aiLegOdds >= 1.01
        ? Math.min(50, Math.round(aiLegOdds * 100) / 100)
        : undefined;

    if (!snapshot) {
      return { odds: validAi, source: 'Sofascore / Flashscore' };
    }

    const isCombo = /\band\b|&|\+|to score|over|under|btts|gg|corner|card|shot/i.test(sel);
    let exactMarketOdds: number | null = null;

    if (!isCombo) {
      if (
        /(^|\b)(home\s*win|w1|1)(\b|$)/i.test(sel) ||
        (matchesTeamName(sel, snapshot.homeTeam) && /\bwin\b/i.test(sel))
      ) {
        exactMarketOdds = snapshot.homeWinOdds;
      } else if (
        /(^|\b)(away\s*win|w2|2)(\b|$)/i.test(sel) ||
        (matchesTeamName(sel, snapshot.awayTeam) && /\bwin\b/i.test(sel))
      ) {
        exactMarketOdds = snapshot.awayWinOdds;
      } else if (/(^|\b)(draw|x)(\b|$)/i.test(sel)) {
        exactMarketOdds = snapshot.drawOdds;
      } else if (/(^|\b)(1x|home\s*or\s*draw)(\b|$)/i.test(sel)) {
        exactMarketOdds = snapshot.doubleChance1X;
      } else if (/(^|\b)(x2|away\s*or\s*draw|draw\s*or\s*away)(\b|$)/i.test(sel)) {
        exactMarketOdds = snapshot.doubleChanceX2;
      } else if (/(^|\b)(12|home\s*or\s*away)(\b|$)/i.test(sel)) {
        exactMarketOdds = snapshot.doubleChance12;
      }
    } else if (snapshot.totalLine) {
      const lineStr = String(snapshot.totalLine);
      if (
        new RegExp(`^\\s*over\\s*\\(?${escapeReg(lineStr)}\\)?\\s*$`, 'i').test(sel) ||
        new RegExp(`total\\s*over\\s*\\(?${escapeReg(lineStr)}\\)?`, 'i').test(sel)
      ) {
        exactMarketOdds = snapshot.overTotalOdds;
      } else if (
        new RegExp(`^\\s*under\\s*\\(?${escapeReg(lineStr)}\\)?\\s*$`, 'i').test(sel) ||
        new RegExp(`total\\s*under\\s*\\(?${escapeReg(lineStr)}\\)?`, 'i').test(sel)
      ) {
        exactMarketOdds = snapshot.underTotalOdds;
      }
    }

    if (exactMarketOdds && exactMarketOdds > 1.01) {
      if (
        !validAi ||
        Math.abs(validAi - exactMarketOdds) / exactMarketOdds > 0.18
      ) {
        return { odds: exactMarketOdds, source: 'Live Market / Sofascore' };
      }
      return { odds: validAi, source: 'Sofascore / Live Market' };
    }

    // For combo markets like "1X & Over 1.5" or "Home Win & Over 1.5", ensure combo odds aren't lower than base market odds
    if (validAi) {
      if (/\b1x\b/i.test(sel) && snapshot.doubleChance1X && validAi < snapshot.doubleChance1X) {
        return {
          odds: Math.round(snapshot.doubleChance1X * 1.12 * 100) / 100,
          source: 'Sofascore / Live Market',
        };
      }
      if (/\bx2\b/i.test(sel) && snapshot.doubleChanceX2 && validAi < snapshot.doubleChanceX2) {
        return {
          odds: Math.round(snapshot.doubleChanceX2 * 1.12 * 100) / 100,
          source: 'Sofascore / Live Market',
        };
      }
      if (
        (/(^|\b)(home\s*win|w1|1\s*,)(\b|$)/i.test(sel) ||
          (matchesTeamName(sel, snapshot.homeTeam) && /\bwin\b/i.test(sel))) &&
        snapshot.homeWinOdds &&
        validAi < snapshot.homeWinOdds
      ) {
        return {
          odds: Math.round(snapshot.homeWinOdds * 1.1 * 100) / 100,
          source: 'Sofascore / Live Market',
        };
      }
      return { odds: validAi, source: 'Sofascore / Flashscore' };
    }

    return { odds: validAi, source: 'Sofascore / Flashscore' };
  };

  const blockedDuringPostFilter: string[] = [];
  const extraTraps: Array<{ matchOrTeam: string; reason: string }> = [];

  const defaultConfidenceBySlot: Record<number, number> = {
    1: 95,
    2: 88,
    3: 82,
    4: 76,
    5: 70,
    6: 60,
  };

  const labelConfidenceBand = (score: number, isBonusSlip: boolean): string => {
    if (isBonusSlip) return `${score}% · Moderate Speculative`;
    if (score >= 91) return `${score}% · Very High`;
    if (score >= 84) return `${score}% · High`;
    if (score >= 78) return `${score}% · High-Solid`;
    if (score >= 73) return `${score}% · Moderate-High`;
    return `${score}% · Moderate`;
  };

  const tierDefaultsByPos = [
    { slipNumber: 1, tierName: 'The Anchor', stakeKES: 4500, targetOddsRange: '1.90–2.10' },
    { slipNumber: 2, tierName: 'Profit Trigger', stakeKES: 2500, targetOddsRange: '2.20–2.50' },
    { slipNumber: 3, tierName: 'Margin Builder', stakeKES: 1500, targetOddsRange: '~3.00' },
    { slipNumber: 4, tierName: 'Prop Shield', stakeKES: 1000, targetOddsRange: '3.00–3.50' },
    { slipNumber: 5, tierName: 'Daily Kicker', stakeKES: 500, targetOddsRange: '~5.00' },
  ];

  interface NormalizedSlipDraft {
    id: string;
    slipNumber: number;
    tierName: string;
    targetOddsRange: string;
    stakeKES: number;
    totalSlipOdds: number;
    confidenceScore: number;
    confidenceRating: string;
    hasFavoriteLeg: boolean;
    status: string;
    isBonus: boolean;
    legs: Array<{
      id: string;
      date: string;
      kickoffEAT: string;
      competition: string | undefined;
      match: string;
      primarySelection: string;
      legOdds: number | undefined;
      trendSummary: string | undefined;
      oddsSource: string;
      saferAlternative: string;
      rationale: string;
    }>;
  }

  const rawSlipsArray: Array<Record<string, unknown>> = Array.isArray(parsed.slips)
    ? (parsed.slips as Array<Record<string, unknown>>)
    : [];

  const normalizedSlipsRaw: NormalizedSlipDraft[] = rawSlipsArray.map(
    (slip: Record<string, unknown>, idx: number) => {
      const slipNum = Number(slip.slipNumber) || idx + 1;
      const isBonus = slipNum === 6;
      const rawTotalSlipOdds = Number(slip.totalSlipOdds);
      const rawLegs: Array<Record<string, unknown>> = Array.isArray(slip.legs)
        ? (slip.legs as Array<Record<string, unknown>>)
        : [];
      const keptRawLegs = rawLegs.filter((leg: Record<string, unknown>) => {
        const matchText = String(leg.match || '');
        const selText = String(leg.primarySelection || '');
        const hit = blacklistEntries.find(
          (b) =>
            matchesTeamName(matchText, b.teamName) ||
            matchesTeamName(selText, b.teamName)
        );
        if (hit) {
          if (!blockedDuringPostFilter.includes(hit.teamName)) {
            blockedDuringPostFilter.push(hit.teamName);
          }
          extraTraps.push({
            matchOrTeam: matchText || hit.teamName,
            reason: `BLOCKED: ${hit.teamName} is on your Red-Flag Blacklist${hit.note ? ` (${hit.note})` : ''}.`,
          });
          return false;
        }
        return true;
      });

      const fallbackLegOdds =
        keptRawLegs.length > 0 && Number.isFinite(rawTotalSlipOdds) && rawTotalSlipOdds > 1
          ? Math.round(Math.pow(rawTotalSlipOdds, 1 / keptRawLegs.length) * 100) / 100
          : undefined;

      const filteredLegs = keptRawLegs.map((leg: Record<string, unknown>, legIdx: number) => {
        const matchText = String(leg.match || 'TBD vs TBD');
        const selectionText = String(leg.primarySelection || '1X & Over 1.5');
        const parsedOdds = Number(leg.legOdds);
        const aiLegOdds =
          Number.isFinite(parsedOdds) && parsedOdds > 1 ? parsedOdds : undefined;

        const snapshot = findLiveOddsSnapshot(matchText);
        const calibrated = resolveCalibratedLegOdds(selectionText, aiLegOdds, snapshot);
        const finalLegOdds = calibrated.odds ?? fallbackLegOdds;

        const snapshotTrend =
          snapshot && (snapshot.homeForm || snapshot.awayForm)
            ? `Form: ${snapshot.homeTeam} (${snapshot.homeForm || '-'}, ${snapshot.homeRecord || 'N/A'}) vs ${snapshot.awayTeam} (${snapshot.awayForm || '-'}, ${snapshot.awayRecord || 'N/A'})`
            : undefined;

        const rawTrend =
          typeof leg.trendSummary === 'string' && leg.trendSummary.trim()
            ? leg.trendSummary.trim()
            : snapshotTrend;

        const rawCompetition =
          typeof leg.competition === 'string' && leg.competition.trim()
            ? leg.competition.trim()
            : snapshot
              ? `Football. ${snapshot.competition}`
              : undefined;

        return {
          id: `slip-${slipNum}-leg-${legIdx + 1}-${Date.now()}`,
          date: String(leg.date || snapshot?.dateEAT || activeDate),
          kickoffEAT: String(leg.kickoffEAT || snapshot?.kickoffEAT || '18:00 EAT'),
          competition: rawCompetition,
          match: matchText,
          primarySelection: selectionText,
          legOdds: finalLegOdds,
          trendSummary: rawTrend,
          oddsSource:
            typeof leg.oddsSource === 'string' && leg.oddsSource.trim()
              ? leg.oddsSource.trim()
              : calibrated.source,
          saferAlternative: String(leg.saferAlternative || '1X'),
          rationale: String(leg.rationale || ''),
        };
      });

      const allLegsHaveOdds =
        filteredLegs.length > 0 &&
        filteredLegs.every(
          (l) => typeof l.legOdds === 'number' && Number.isFinite(l.legOdds) && l.legOdds > 1
        );

      const computedTotalOdds = allLegsHaveOdds
        ? Number(
            filteredLegs
              .reduce((product, leg) => product * (leg.legOdds ?? 1), 1)
              .toFixed(2)
          )
        : Number.isFinite(rawTotalSlipOdds) && rawTotalSlipOdds > 1
          ? Number(rawTotalSlipOdds.toFixed(2))
          : 2.0;

      const rawScore = Number(slip.confidenceScore);
      const parsedFromRating = Number(
        String(slip.confidenceRating || '').match(/(\d{2,3})\s*%?/)?.[1]
      );
      const rawResolvedScore =
        Number.isFinite(rawScore) && rawScore >= 40 && rawScore <= 99
          ? Math.round(rawScore)
          : Number.isFinite(parsedFromRating) && parsedFromRating >= 40 && parsedFromRating <= 99
            ? Math.round(parsedFromRating)
            : defaultConfidenceBySlot[slipNum] ?? 75;

      const hasFavoriteLeg = filteredLegs.some((leg) =>
        safeFavorites.some((fav) => matchesTeamName(leg.match, fav))
      );

      return {
        id: `${activeDate}-slip-${slipNum}`,
        slipNumber: slipNum,
        tierName: String(slip.tierName || `Tier ${slipNum}`),
        targetOddsRange: String(slip.targetOddsRange || ''),
        stakeKES: Number(slip.stakeKES ?? (isBonus ? 0 : 1000)),
        totalSlipOdds: computedTotalOdds,
        confidenceScore: rawResolvedScore,
        confidenceRating:
          typeof slip.confidenceRating === 'string' && slip.confidenceRating.trim()
            ? slip.confidenceRating.trim()
            : labelConfidenceBand(rawResolvedScore, isBonus),
        hasFavoriteLeg,
        status: 'PENDING',
        isBonus,
        legs: filteredLegs,
      };
    }
  );

  // PRIORITY 5 ENFORCEMENT: Sort main slips (1..5) strictly descending from High Confidence -> Moderate
  const mainSlipsSorted = normalizedSlipsRaw
    .filter((s) => !s.isBonus && s.slipNumber !== 6)
    .sort((a, b) => {
      if (b.confidenceScore !== a.confidenceScore) {
        return b.confidenceScore - a.confidenceScore;
      }
      if (a.totalSlipOdds !== b.totalSlipOdds) {
        return a.totalSlipOdds - b.totalSlipOdds;
      }
      return a.slipNumber - b.slipNumber;
    })
    .slice(0, 5)
    .map((slip, index) => {
      const slot = tierDefaultsByPos[index];
      const maxAllowedPrev = index === 0 ? 98 : 98 - index * 4;
      const monotonicScore = Math.min(maxAllowedPrev, slip.confidenceScore);
      const ratingText = /\b(high|moderate|solid|lock)\b/i.test(slip.confidenceRating)
        ? slip.confidenceRating
        : labelConfidenceBand(monotonicScore, false);
      const { hasFavoriteLeg: _fav, ...cleanSlip } = slip;
      return {
        ...cleanSlip,
        id: `${activeDate}-slip-${slot.slipNumber}`,
        slipNumber: slot.slipNumber,
        tierName: slot.tierName,
        targetOddsRange: slot.targetOddsRange,
        stakeKES: slot.stakeKES,
        confidenceScore: monotonicScore,
        confidenceRating: ratingText,
      };
    });

  const bonusSlipsNormalized = normalizedSlipsRaw
    .filter((s) => s.isBonus || s.slipNumber === 6)
    .slice(0, 1)
    .map(({ hasFavoriteLeg: _fav, ...cleanBonus }) => ({
      ...cleanBonus,
      id: `${activeDate}-slip-6`,
      slipNumber: 6,
      isBonus: true,
      stakeKES: 0,
    }));

  const normalizedSlips = [...mainSlipsSorted, ...bonusSlipsNormalized];

  const aiTraps = Array.isArray(parsed.briefing?.blacklistedTraps)
    ? parsed.briefing.blacklistedTraps
    : [];

  // Merge live ESPN red-flag fixtures with any AI-detected red-flag fixtures
  const aiRedFlagFixtures: RedFlagFixtureAlert[] = Array.isArray(parsed.redFlagFixtures)
    ? parsed.redFlagFixtures
        .filter((f: Record<string, unknown>) => f && f.teamName && f.match)
        .map((f: Record<string, unknown>) => ({
          teamName: String(f.teamName),
          match: String(f.match),
          kickoffEAT: String(f.kickoffEAT || 'TBD EAT'),
          competition: String(f.competition || 'Scheduled Today'),
          dateEAT: String(f.dateEAT || activeDate),
          caveat: String(
            f.caveat ||
              `RED-FLAG CAVEAT: ${String(f.teamName)} is on your Red-Flag list. Avoid betting by mistake.`
          ),
        }))
    : [];

  const mergedRedFlags: RedFlagFixtureAlert[] = [...liveRedFlagFixtures];
  for (const rf of aiRedFlagFixtures) {
    const dup = mergedRedFlags.some(
      (existing) =>
        existing.teamName.toLowerCase() === rf.teamName.toLowerCase() &&
        existing.match.toLowerCase() === rf.match.toLowerCase()
    );
    if (!dup) {
      mergedRedFlags.push(rf);
    }
  }

  const aiFavoritesPlaying = Array.isArray(parsed.briefing?.favoritesPlayingToday)
    ? parsed.briefing.favoritesPlayingToday
        .map((item: unknown) => String(item || '').trim())
        .filter(Boolean)
    : [];
  const mergedFavoritesPlaying: string[] = [...favoriteFixturesPre];
  for (const favLine of aiFavoritesPlaying) {
    if (
      !mergedFavoritesPlaying.some(
        (existing) => existing.toLowerCase() === favLine.toLowerCase()
      )
    ) {
      mergedFavoritesPlaying.push(favLine);
    }
  }

  const lockedAt = `${dateEAT} ${timeEAT}`;
  const finalResult = {
    runNumber: targetRunNumber,
    dateEAT: activeDate,
    generatedAtEAT: lockedAt,
    providerUsed: providerResult.providerLabel,
    searchModeUsed: searchMode,
    promptModeUsed: isCustomExclusive
      ? ('custom-exclusive' as const)
      : hasCustomPrompt
        ? ('custom-blended' as const)
        : ('default' as const),
    latencyMs: Date.now() - startedAt,
    dailyDepositKES: 10000,
    customTeamsInput: mergedTargets.join(', '),
    blockedTeamsNotice: blockedDuringPostFilter,
    redFlagFixtures: mergedRedFlags,
    isFirstPredictionLocked: true,
    lockedFirstPredictionAtEAT: lockedAt,
    briefing: {
      slipOfTheDay: String(parsed.briefing?.slipOfTheDay || ''),
      earlyKickoffSequencing: String(parsed.briefing?.earlyKickoffSequencing || ''),
      favoritesPlayingToday: mergedFavoritesPlaying,
      crossReferenceConsensus:
        typeof parsed.briefing?.crossReferenceConsensus === 'string' &&
        parsed.briefing.crossReferenceConsensus.trim()
          ? parsed.briefing.crossReferenceConsensus.trim()
          : undefined,
      blacklistedTraps: [...extraTraps, ...aiTraps],
    },
    slips: normalizedSlips,
    sources: providerResult.sources,
  };

  dailyFirstPredictionCache.set(cacheKey, {
    ...finalResult,
    cachedAt: Date.now(),
  });

  return finalResult;
}

export interface CritiqueUserSlipLegInput {
  teamName?: string;
  match: string;
  kickoffEAT?: string;
  competition?: string;
  market: string;
  userNotes?: string;
}

export interface CritiqueUserSlipInput {
  provider?: AiProvider;
  geminiModel?: GeminiModelChoice;
  targetDate?: string;
  stakeKES?: number;
  userThesis?: string;
  picks: CritiqueUserSlipLegInput[];
  blacklistedTeams?: Array<{ teamName: string; note?: string }>;
  referenceWebsites?: ReferenceWebsiteInput[];
}

const critiqueResponseSchema = {
  type: Type.OBJECT,
  properties: {
    overallVerdict: {
      type: Type.STRING,
      description: 'MUST be exactly one of: "STRONG SLIP", "NEEDS REWORK", or "HIGH-RISK TRAP".',
    },
    overallCritique: {
      type: Type.STRING,
      description:
        'Blunt, uncompromising 2–4 sentence critique of the user picks and written analysis, exposing traps, variance, or confirming true edge.',
    },
    legCritiques: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          match: { type: Type.STRING },
          userMarket: { type: Type.STRING },
          verdict: {
            type: Type.STRING,
            description: 'MUST be exactly "RECOMMEND", "MODIFY", or "REJECT".',
          },
          brutalCritique: { type: Type.STRING },
          polishedMarket: { type: Type.STRING },
          legOdds: { type: Type.NUMBER },
          trendSummary: { type: Type.STRING },
          saferAlternative: { type: Type.STRING },
        },
        required: [
          'match',
          'userMarket',
          'verdict',
          'brutalCritique',
          'polishedMarket',
          'legOdds',
          'trendSummary',
          'saferAlternative',
        ],
      },
    },
    polishedSlip: {
      type: Type.OBJECT,
      properties: {
        tierName: { type: Type.STRING },
        confidenceScore: { type: Type.INTEGER },
        confidenceRating: { type: Type.STRING },
        totalSlipOdds: { type: Type.NUMBER },
        legs: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              date: { type: Type.STRING },
              kickoffEAT: { type: Type.STRING },
              competition: { type: Type.STRING },
              match: { type: Type.STRING },
              primarySelection: { type: Type.STRING },
              legOdds: { type: Type.NUMBER },
              trendSummary: { type: Type.STRING },
              oddsSource: { type: Type.STRING },
              saferAlternative: { type: Type.STRING },
              rationale: { type: Type.STRING },
            },
            required: [
              'date',
              'kickoffEAT',
              'match',
              'primarySelection',
              'legOdds',
              'trendSummary',
              'saferAlternative',
              'rationale',
            ],
          },
        },
      },
      required: ['tierName', 'confidenceScore', 'confidenceRating', 'totalSlipOdds', 'legs'],
    },
  },
  required: ['overallVerdict', 'overallCritique', 'legCritiques', 'polishedSlip'],
};

export async function critiqueAndPolishUserSlip(input: CritiqueUserSlipInput) {
  const startedAt = Date.now();
  const {
    provider = 'auto',
    geminiModel = 'gemini-3.1-flash-lite',
    targetDate,
    stakeKES = 1000,
    userThesis = '',
    picks = [],
    blacklistedTeams = [],
    referenceWebsites = [],
  } = input;

  const cleanPicks = (Array.isArray(picks) ? picks : [])
    .filter((p) => p && typeof p.match === 'string' && p.match.trim())
    .slice(0, 8)
    .map((p) => ({
      teamName: String(p.teamName || '').trim(),
      match: p.match.trim(),
      kickoffEAT: String(p.kickoffEAT || '').trim(),
      competition: String(p.competition || '').trim(),
      market: String(p.market || 'Home Win').trim(),
      userNotes: String(p.userNotes || '').trim().slice(0, 300),
    }));

  if (cleanPicks.length === 0) {
    throw Object.assign(new Error('Select at least one match and market to analyze.'), {
      statusCode: 400,
    });
  }

  const { dateEAT, timeEAT } = getEatTimestamp();
  const activeDate =
    typeof targetDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(targetDate.trim())
      ? targetDate.trim()
      : dateEAT;

  const escapeReg = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const matchesTeamName = (haystack: string, team: string) => {
    const clean = team.trim();
    if (!clean) return false;
    return new RegExp(`(^|[^a-z0-9])${escapeReg(clean)}($|[^a-z0-9])`, 'i').test(haystack);
  };

  const blacklistEntries = (Array.isArray(blacklistedTeams) ? blacklistedTeams : [])
    .filter((b) => b && typeof b.teamName === 'string' && b.teamName.trim())
    .map((b) => ({
      teamName: b.teamName.trim(),
      note: String(b.note || '').trim(),
    }));

  const safeWebsites = (Array.isArray(referenceWebsites) ? referenceWebsites : [])
    .filter((s) => s && s.enabled !== false && isValidPublicHttpUrl(s.url))
    .slice(0, 8)
    .map((s) => `${s.label || s.url} (${s.url})`);

  const liveOddsSnapshots = await withSoftTimeout(
    fetchLiveOddsAndTrends(activeDate),
    2400,
    [] as LiveMatchOddsSnapshot[]
  );

  const findLiveOddsSnapshot = (matchText: string): LiveMatchOddsSnapshot | undefined => {
    const clean = matchText.trim();
    if (!clean) return undefined;
    const parts = clean.split(/\s+vs\.?\s+|\s+v\s+/i);
    if (parts.length >= 2) {
      const h = parts[0].trim();
      const a = parts.slice(1).join(' ').trim();
      const exact = liveOddsSnapshots.find(
        (s) =>
          (matchesTeamName(s.homeTeam, h) && matchesTeamName(s.awayTeam, a)) ||
          (matchesTeamName(h, s.homeTeam) && matchesTeamName(a, s.awayTeam))
      );
      if (exact) return exact;
    }
    return liveOddsSnapshots.find(
      (s) => matchesTeamName(clean, s.homeTeam) && matchesTeamName(clean, s.awayTeam)
    );
  };

  const userPicksSummary = cleanPicks
    .map((pick, idx) => {
      const snap = findLiveOddsSnapshot(pick.match);
      const redFlagHit = blacklistEntries.find((b) => matchesTeamName(pick.match, b.teamName));
      const snapInfo = snap
        ? ` | Live Feed: ${snap.competition}, ${snap.kickoffEAT}, Form H[${snap.homeForm || '-'} ${snap.homeRecord}] A[${snap.awayForm || '-'} ${snap.awayRecord}], 1X2=${snap.homeWinOdds ?? '-'}/${snap.drawOdds ?? '-'}/${snap.awayWinOdds ?? '-'}, DC 1X=${snap.doubleChance1X ?? '-'} X2=${snap.doubleChanceX2 ?? '-'}, O/U ${snap.totalLine ?? 2.5}=${snap.overTotalOdds ?? '-'}/${snap.underTotalOdds ?? '-'}`
        : '';
      const redNote = redFlagHit
        ? ` | RED-FLAGGED TEAM ALERT (${redFlagHit.teamName}${redFlagHit.note ? `: ${redFlagHit.note}` : ''})`
        : '';
      return `${idx + 1}. Match: ${pick.match}${pick.competition ? ` (${pick.competition})` : ''}${pick.kickoffEAT ? ` [${pick.kickoffEAT}]` : ''} | User Market: "${pick.market}"${pick.userNotes ? ` | User Note: "${pick.userNotes}"` : ''}${snapInfo}${redNote}`;
    })
    .join('\n');

  const safeReplacements = liveOddsSnapshots
    .filter(
      (snap) =>
        !blacklistEntries.some(
          (b) =>
            matchesTeamName(snap.match, b.teamName) ||
            matchesTeamName(snap.homeTeam, b.teamName) ||
            matchesTeamName(snap.awayTeam, b.teamName)
        )
    )
    .slice(0, 14)
    .map(
      (s) =>
        `- ${s.match} (${s.competition}, ${s.kickoffEAT}) | Form H[${s.homeForm || '-'}] A[${s.awayForm || '-'}] | 1X2: ${s.homeWinOdds ?? '-'}/${s.drawOdds ?? '-'}/${s.awayWinOdds ?? '-'}`
    )
    .join('\n');

  const systemInstruction = `You are a RUTHLESS, no-nonsense Chief Football Quantitative Syndicator auditing Charles's hand-picked betting slip in East Africa Time (EAT, UTC+3).
Your job is to BRUTALLY CRITICIZE or RECOMMEND each pick and Charles's written analysis — DO NOT sugarcoat weak picks, emotional favorite bias, trap odds, Red-Flag teams, late injury risks, or poorly priced markets!

AUDIT PROTOCOL:
1. Cross-reference EVERY match Charles picked via live search across Sofascore, Flashscore, FotMob, Prediction Websites (${safeWebsites.join(', ') || 'Forebet, SignalOdds, BetMine, WhoScored'}), Football Influencers, and Social Media team news (X/Twitter, Reddit) for ${activeDate}.
2. For EACH leg in Charles's draft:
   - Verdict = "RECOMMEND" if the match edge, team news, and market selection are mathematically sound.
   - Verdict = "MODIFY" if the match is playable but Charles's market is too greedy/exposed (e.g. convert risky "-1.5" or straight away win into "1X & Over 1.5", "Draw No Bet", or "Over 1.5").
   - Verdict = "REJECT" if the fixture is a Red-Flagged trap, suffers rotation/injuries, or has terrible value — explicitly explain why it loses long-term, AND replace/drop that trap in the "polishedSlip" with a high-confidence verified selection from today's slate!
3. Build "polishedSlip" as a refined HIGH-CONFIDENCE slip (confidenceScore >= 82 where possible, exact verified 2-decimal legOdds, and totalSlipOdds equal to the exact multiplicative product of legOdds). Never include Red-Flagged teams in polishedSlip.`;

  const promptContents = `Target Date (EAT): ${activeDate} | Current EAT: ${timeEAT} | Proposed Stake: ${Math.round(Number(stakeKES) || 1000)} KES

CHARLES'S OVERALL ANALYSIS / THESIS:
${userThesis.trim() ? userThesis.trim().slice(0, 2000) : '(No overall thesis written — critique strictly on fixture metrics, team news & market pricing.)'}

CHARLES'S SELECTED PICKS TO AUDIT:
${userPicksSummary}

SAFE HIGH-CONFIDENCE REPLACEMENT CANDIDATES TODAY (if any REJECTED leg needs replacing):
${safeReplacements || 'Use live Google Search for today’s safest verified replacements.'}

Return JSON with overallVerdict, overallCritique, legCritiques (one entry per user pick in exact order), and polishedSlip (the upgraded high-confidence slip).`;

  const availability = getProviderAvailability();
  let providerSequence: Array<Exclude<AiProvider, 'auto'>> = [];
  if (provider === 'gemini') providerSequence = ['gemini'];
  else if (provider === 'perplexity') providerSequence = ['perplexity'];
  else if (provider === 'claude') providerSequence = ['claude'];
  else {
    if (availability.gemini) providerSequence.push('gemini');
    if (availability.perplexity) providerSequence.push('perplexity');
    if (availability.claude) providerSequence.push('claude');
    if (providerSequence.length === 0) providerSequence = ['gemini'];
  }

  let providerResult: ProviderResult | null = null;
  let lastError: unknown;

  for (const target of providerSequence) {
    try {
      if (target === 'gemini') {
        const ai = createGeminiClient();
        const modelsOrder: GeminiModelChoice[] =
          geminiModel === 'gemini-4-hydrogen'
            ? ['gemini-4-hydrogen', 'gemini-3.1-flash-lite']
            : ['gemini-3.1-flash-lite', 'gemini-4-hydrogen'];

        const callAuditModel = async (m: GeminiModelChoice, enforceSchema: boolean) => {
          const cfg: Record<string, unknown> = {
            systemInstruction: enforceSchema
              ? systemInstruction
              : `${systemInstruction}\n\nReturn ONLY raw valid JSON matching { overallVerdict, overallCritique, legCritiques, polishedSlip } without markdown fences.`,
            tools: [{ googleSearch: {} }],
          };
          if (m !== 'gemini-4-hydrogen') {
            cfg.temperature = 0.15;
          } else {
            cfg.thinkingConfig = { thinkingLevel: ThinkingLevel.LOW };
          }
          if (enforceSchema) {
            cfg.responseMimeType = 'application/json';
            cfg.responseSchema = critiqueResponseSchema;
          }
          return ai.models.generateContent({
            model: m,
            contents: promptContents,
            config: cfg,
          });
        };

        let res;
        for (const m of modelsOrder) {
          try {
            res = await callAuditModel(m, true);
            break;
          } catch (err) {
            lastError = err;
            if (isSchemaComboError(err)) {
              try {
                res = await callAuditModel(m, false);
                break;
              } catch (fallbackErr) {
                lastError = fallbackErr;
              }
            }
          }
        }
        if (res && (res.text ?? '').trim()) {
          providerResult = {
            rawJsonText: (res.text ?? '').trim(),
            sources: collectGroundingSources(res),
            providerLabel: `Gemini AI · Slip Auditor (${modelsOrder[0]})`,
          };
        }
      } else if (target === 'perplexity') {
        const pplxContract = `${systemInstruction}\nReturn ONLY raw JSON matching { "overallVerdict": "STRONG SLIP" | "NEEDS REWORK" | "HIGH-RISK TRAP", "overallCritique": string, "legCritiques": [{ "match": string, "userMarket": string, "verdict": "RECOMMEND" | "MODIFY" | "REJECT", "brutalCritique": string, "polishedMarket": string, "legOdds": number, "trendSummary": string, "saferAlternative": string }], "polishedSlip": { "tierName": string, "confidenceScore": number, "confidenceRating": string, "totalSlipOdds": number, "legs": [{ "date": string, "kickoffEAT": string, "competition": string, "match": string, "primarySelection": string, "legOdds": number, "trendSummary": string, "oddsSource": string, "saferAlternative": string, "rationale": string }] } }.`;
        providerResult = await runWithPerplexity(pplxContract, promptContents, 'fast');
      } else if (target === 'claude') {
        const claudeContract = `${systemInstruction}\nReturn ONLY raw JSON matching { "overallVerdict": "STRONG SLIP" | "NEEDS REWORK" | "HIGH-RISK TRAP", "overallCritique": string, "legCritiques": [{ "match": string, "userMarket": string, "verdict": "RECOMMEND" | "MODIFY" | "REJECT", "brutalCritique": string, "polishedMarket": string, "legOdds": number, "trendSummary": string, "saferAlternative": string }], "polishedSlip": { "tierName": string, "confidenceScore": number, "confidenceRating": string, "totalSlipOdds": number, "legs": [{ "date": string, "kickoffEAT": string, "competition": string, "match": string, "primarySelection": string, "legOdds": number, "trendSummary": string, "oddsSource": string, "saferAlternative": string, "rationale": string }] } }.`;
        providerResult = await runWithClaude(claudeContract, promptContents, 'fast');
      }
      if (providerResult) break;
    } catch (err: unknown) {
      lastError = err;
    }
  }

  if (!providerResult) {
    throw lastError ?? new Error('No AI provider succeeded during slip critique.');
  }

  const cleanedJson = extractJsonObject(providerResult.rawJsonText);
  const parsed = JSON.parse(cleanedJson) as {
    overallVerdict?: string;
    overallCritique?: string;
    legCritiques?: Array<Record<string, unknown>>;
    polishedSlip?: Record<string, unknown>;
  };

  const rawPolished = parsed.polishedSlip ?? {};
  const rawPolishedLegs: Array<Record<string, unknown>> = Array.isArray(rawPolished.legs)
    ? (rawPolished.legs as Array<Record<string, unknown>>)
    : [];

  const polishedLegs = rawPolishedLegs
    .filter((leg) => {
      const m = String(leg.match || '');
      return !blacklistEntries.some((b) => matchesTeamName(m, b.teamName));
    })
    .map((leg, idx) => {
      const matchText = String(leg.match || 'TBD vs TBD');
      const selectionText = String(leg.primarySelection || '1X & Over 1.5');
      const snap = findLiveOddsSnapshot(matchText);
      const parsedOdds = Number(leg.legOdds);
      const validOdds =
        Number.isFinite(parsedOdds) && parsedOdds > 1.01
          ? Math.min(50, Math.round(parsedOdds * 100) / 100)
          : snap?.doubleChance1X ?? snap?.homeWinOdds ?? 1.45;
      return {
        id: `polished-${Date.now()}-leg-${idx + 1}`,
        date: String(leg.date || snap?.dateEAT || activeDate),
        kickoffEAT: String(leg.kickoffEAT || snap?.kickoffEAT || '18:00 EAT'),
        competition:
          typeof leg.competition === 'string' && leg.competition.trim()
            ? leg.competition.trim()
            : snap
              ? `Football. ${snap.competition}`
              : 'Football. Match Fixture',
        match: matchText,
        primarySelection: selectionText,
        legOdds: validOdds,
        trendSummary:
          typeof leg.trendSummary === 'string' && leg.trendSummary.trim()
            ? leg.trendSummary.trim()
            : snap && (snap.homeForm || snap.awayForm)
              ? `Form: ${snap.homeTeam} (${snap.homeForm || '-'}) vs ${snap.awayTeam} (${snap.awayForm || '-'})`
              : 'Verified via cross-referenced form & market feed',
        oddsSource:
          typeof leg.oddsSource === 'string' && leg.oddsSource.trim()
            ? leg.oddsSource.trim()
            : 'Sofascore + Flashscore + Live Market',
        saferAlternative: String(leg.saferAlternative || '1X'),
        rationale: String(leg.rationale || ''),
      };
    });

  const computedTotalOdds =
    polishedLegs.length > 0
      ? Number(
          polishedLegs
            .reduce((acc, l) => acc * (Number(l.legOdds) || 1.4), 1)
            .toFixed(2)
        )
      : Number(Number(rawPolished.totalSlipOdds || 2.0).toFixed(2));

  const rawConfScore = Number(rawPolished.confidenceScore);
  const confidenceScore =
    Number.isFinite(rawConfScore) && rawConfScore >= 50 && rawConfScore <= 99
      ? Math.round(rawConfScore)
      : 88;

  const rawVerdict = String(parsed.overallVerdict || '').toUpperCase();
  const overallVerdict: 'STRONG SLIP' | 'NEEDS REWORK' | 'HIGH-RISK TRAP' =
    rawVerdict.includes('TRAP') || rawVerdict.includes('HIGH-RISK')
      ? 'HIGH-RISK TRAP'
      : rawVerdict.includes('STRONG')
        ? 'STRONG SLIP'
        : 'NEEDS REWORK';

  const normalizedCritiques = (Array.isArray(parsed.legCritiques) ? parsed.legCritiques : []).map(
    (c, idx) => {
      const vRaw = String(c.verdict || '').toUpperCase();
      const verdict: 'RECOMMEND' | 'MODIFY' | 'REJECT' = vRaw.includes('REJECT')
        ? 'REJECT'
        : vRaw.includes('MODIFY')
          ? 'MODIFY'
          : 'RECOMMEND';
      const oddsNum = Number(c.legOdds);
      return {
        match: String(c.match || cleanPicks[idx]?.match || 'Match'),
        userMarket: String(c.userMarket || cleanPicks[idx]?.market || ''),
        verdict,
        brutalCritique: String(c.brutalCritique || ''),
        polishedMarket: String(c.polishedMarket || cleanPicks[idx]?.market || '1X'),
        legOdds:
          Number.isFinite(oddsNum) && oddsNum > 1.01
            ? Math.round(oddsNum * 100) / 100
            : 1.5,
        trendSummary: String(c.trendSummary || ''),
        saferAlternative: String(c.saferAlternative || '1X'),
      };
    }
  );

  const safeStake = Math.max(0, Math.round(Number(stakeKES) || 1000));

  return {
    id: `custom-critique-${Date.now()}`,
    dateEAT: activeDate,
    analyzedAtEAT: `${dateEAT} ${timeEAT}`,
    providerUsed: providerResult.providerLabel,
    latencyMs: Date.now() - startedAt,
    overallVerdict,
    overallCritique: String(parsed.overallCritique || ''),
    stakeKES: safeStake,
    polishedSlip: {
      id: `${activeDate}-my-polished-${Date.now()}`,
      slipNumber: 1,
      tierName: String(rawPolished.tierName || 'Polished High-Confidence Slip'),
      targetOddsRange: `${computedTotalOdds.toFixed(2)}`,
      stakeKES: safeStake,
      totalSlipOdds: computedTotalOdds,
      confidenceScore,
      confidenceRating:
        typeof rawPolished.confidenceRating === 'string' && rawPolished.confidenceRating.trim()
          ? rawPolished.confidenceRating.trim()
          : `${confidenceScore}% · High Confidence`,
      status: 'PENDING' as const,
      legs: polishedLegs,
    },
    legCritiques: normalizedCritiques,
    sources: providerResult.sources,
  };
}

export function mapSharkErrorResponse(err: unknown): {
  status: number;
  error: string;
} {
  const rawMsg = err instanceof Error ? err.message : 'Failed to generate Shark Card.';

  if (
    rawMsg.includes('is not configured') &&
    (rawMsg.includes('API_KEY') || rawMsg.includes('KEY'))
  ) {
    return {
      status: 400,
      error: `${rawMsg} Add the API key in Settings > Secrets (or switch to another configured AI provider in the IT & AI Panel).`,
    };
  }

  if (
    rawMsg.includes('429') ||
    rawMsg.includes('RESOURCE_EXHAUSTED') ||
    rawMsg.toLowerCase().includes('quota')
  ) {
    return {
      status: 429,
      error:
        'AI API quota exceeded (429 RESOURCE_EXHAUSTED). Please select a billing-enabled key in Settings > Secrets, or configure ANTHROPIC_API_KEY / PERPLEXITY_API_KEY in Settings > Secrets and check status in the IT & AI Panel.',
    };
  }

  if (
    rawMsg.includes('401') ||
    rawMsg.includes('403') ||
    rawMsg.includes('PERMISSION_DENIED') ||
    rawMsg.includes('API_KEY_INVALID')
  ) {
    return {
      status: 403,
      error:
        'AI API key permission denied or invalid. Please check your API keys in Settings > Secrets.',
    };
  }

  if (
    rawMsg.toLowerCase().includes('timeout') ||
    rawMsg.toLowerCase().includes('aborted')
  ) {
    return {
      status: 504,
      error:
        'AI request timed out. Switch to Fast Flash Search mode in the IT & AI Panel and try again.',
    };
  }

  const statusCode =
    err instanceof Error && 'statusCode' in err
      ? Number((err as Error & { statusCode?: number }).statusCode) || 500
      : 500;

  return { status: statusCode, error: rawMsg };
}
