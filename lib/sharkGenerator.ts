import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import {
  fetchLiveOddsAndTrends,
  fetchRedFlagFixturesToday,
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
        thinkingLevel: options.deepSynthesis
          ? ThinkingLevel.MEDIUM
          : ThinkingLevel.LOW,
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
      ? `Cross-search across user reference sports websites (${referenceHosts
          .map((h) => `site:${h}`)
          .join(' OR ')})`
      : 'Cross-search Forebet, Sofascore, Flashscore, FotMob, SignalOdds, BetMine, and WhoScored';

  const probeConfig: Record<string, unknown> = {
    tools: [{ googleSearch: {} }],
    temperature: 0.1,
    seed,
  };
  if (hasCustom) {
    probeConfig.systemInstruction = customPrompt;
  }

  const probeWithUrlContextConfig: Record<string, unknown> = {
    ...probeConfig,
    tools: [{ googleSearch: {} }, { urlContext: {} }],
  };

  // Probe 1: Favorites, Custom Matches & Red-Flag Fixtures
  const probeFavoritesAndRedFlags = ai.models.generateContent({
    model: searchModel,
    contents: `Search Google for real football matches scheduled on ${activeDate} (EAT UTC+3, current time ${timeEAT}). ${focusClause} ${avoidClause}${customDirectiveClause}\nReturn verified fixtures with exact kickoff EAT, competition, recent 5-match form, injuries, and whether any Red-Flagged team plays today.`,
    config: probeConfig,
  });

  // Probe 2: Reference Sports Websites Deep Inspection (Google Search + URL Context fallback)
  const urlsListText =
    referenceUrls.length > 0
      ? ` Inspect and cross-check these reference site URLs directly where relevant: ${referenceUrls.slice(0, 8).join(', ')}.`
      : '';
  const probeReferenceSitesPrompt = `${siteFilterQuery} for ${activeDate} football predictions, mathematical probabilities, expected goals (xG), weather, tactical previews, and high-value markets outside the favorites list (${avoidClause}).${urlsListText}${customDirectiveClause}\nCross-reference agreements and disagreements across sites. Return concise verified picks with kickoff EAT, probability %, and key supporting trend data.`;

  const probeReferenceSites = ai.models
    .generateContent({
      model: searchModel,
      contents: probeReferenceSitesPrompt,
      config: probeWithUrlContextConfig,
    })
    .catch(() =>
      ai.models.generateContent({
        model: searchModel,
        contents: probeReferenceSitesPrompt,
        config: probeConfig,
      })
    );

  // Probe 3: Sports Apps Deep Search (Sofascore, Flashscore, FotMob Live Decimal Odds & Trends)
  const probeSportsApps = ai.models.generateContent({
    model: searchModel,
    contents: `(site:sofascore.com OR site:flashscore.com OR site:fotmob.com) ${activeDate} football matches decimal odds 1X2 Double Chance Over 1.5 Over 2.5 BTTS winning streaks goal trends H2H stats. ${focusClause} ${avoidClause}\nCross-reference Sofascore, Flashscore, and FotMob app trends: return verified decimal odds per selection, recent 5–10 match hit rates (e.g. Over 1.5 %, BTTS %, unbeaten streak), and starting lineup certainty.`,
    config: probeConfig,
  });

  // Probe 4: Social Media, Official Club Updates & Beat Reporter Sentiment (X/Twitter, Reddit, Team Pressers)
  const probeSocialMedia = ai.models.generateContent({
    model: searchModel,
    contents: `(site:x.com OR site:twitter.com OR site:reddit.com/r/soccer OR "team news" OR "starting XI" OR "injury update" OR "press conference") ${activeDate} football matches ${focusClause} ${avoidClause}\nCheck late-breaking social media team news, beat reporter lineup leaks, key striker/goalkeeper injuries or suspensions, squad rotation ahead of midweek cups, dressing-room morale, and sharp vs public sentiment traps.`,
    config: probeConfig,
  });

  const [favSettled, refSettled, appsSettled, socialSettled] =
    await Promise.allSettled([
      probeFavoritesAndRedFlags,
      probeReferenceSites,
      probeSportsApps,
      probeSocialMedia,
    ]);

  const seenUris = new Set<string>();
  const deepSources: Array<{ title: string; uri: string }> = [];
  const groundedNotes: string[] = [];

  if (favSettled.status === 'fulfilled') {
    const txt = (favSettled.value.text ?? '').trim();
    if (txt) {
      groundedNotes.push(
        `CHANNEL 1 · FAVORITES, CUSTOM MATCHES & RED-FLAG FIXTURES:\n${txt}`
      );
    }
    deepSources.push(...collectGroundingSources(favSettled.value, seenUris));
  }
  if (refSettled.status === 'fulfilled') {
    const txt = (refSettled.value.text ?? '').trim();
    if (txt) {
      groundedNotes.push(
        `CHANNEL 2 · PREDICTION WEBSITES DEEP CHECK (xG & PROBABILITIES):\n${txt}`
      );
    }
    deepSources.push(...collectGroundingSources(refSettled.value, seenUris));
  }
  if (appsSettled.status === 'fulfilled') {
    const txt = (appsSettled.value.text ?? '').trim();
    if (txt) {
      groundedNotes.push(
        `CHANNEL 3 · SPORTS APPS (SOFASCORE, FLASHSCORE & FOTMOB ODDS + STREAKS):\n${txt}`
      );
    }
    deepSources.push(...collectGroundingSources(appsSettled.value, seenUris));
  }
  if (socialSettled.status === 'fulfilled') {
    const txt = (socialSettled.value.text ?? '').trim();
    if (txt) {
      groundedNotes.push(
        `CHANNEL 4 · SOCIAL MEDIA, TEAM NEWS & LINEUP/ROTATION SENTIMENT:\n${txt}`
      );
    }
    deepSources.push(...collectGroundingSources(socialSettled.value, seenUris));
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

  const synthesisPrompt = `${promptContents}\n\nMULTI-CHANNEL CROSS-REFERENCE INTELLIGENCE (WEBSITES × SPORTS APPS × SOCIAL MEDIA × LIVE ODDS):\n${groundedNotes.join('\n\n')}\n\nCROSS-REFERENCE DECISION RULE:\n- Compare agreements and conflicts across Channel 1 (Favorites/Red-Flags), Channel 2 (Websites & xG), Channel 3 (Sofascore/Flashscore/FotMob App Trends & Odds), Channel 4 (Social Media Team News/Injuries/Rotation), and the Live Market Feed.\n- Reject or flag any fixture where Social Media / beat reporters reveal late key absences or heavy cup rotation.\n- Promote ONLY selections backed by 3+ converging trend signals across websites, apps, social team news, and live decimal odds, and cite the cross-referenced sources in oddsSource & trendSummary.`;

  const synthesisResponse = await generateWithGeminiFallback(
    ai,
    modelsOrder,
    systemInstruction,
    synthesisPrompt,
    { useSearch: false, useSchema: true, seed, deepSynthesis: true }
  );

  const rawText = (synthesisResponse.text ?? '').trim();
  if (!rawText) {
    throw new Error('Empty synthesis response received from Gemini.');
  }

  deepSources.push(...collectGroundingSources(synthesisResponse, seenUris));

  return {
    rawJsonText: rawText,
    sources: deepSources,
    providerLabel: `Gemini AI · 4-Channel Deep Cross-Ref (${modelsOrder[0]})`,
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
    return runDeepGoogleSearchGemini(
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

  const jsonContract = `${systemInstruction}\n\nOUTPUT REQUIREMENT: Return ONLY a valid JSON object matching { "briefing": { "slipOfTheDay": string, "earlyKickoffSequencing": string, "blacklistedTraps": [{ "matchOrTeam": string, "reason": string }] }, "redFlagFixtures": [{ "teamName": string, "match": string, "kickoffEAT": string, "competition": string, "dateEAT": string, "caveat": string }], "slips": [{ "slipNumber": number, "tierName": string, "targetOddsRange": string, "stakeKES": number, "totalSlipOdds": number, "confidenceRating": string, "legs": [{ "date": string, "kickoffEAT": string, "competition": string, "match": string, "primarySelection": string, "legOdds": number, "trendSummary": string, "oddsSource": string, "saferAlternative": string, "rationale": string }] }] }. Always verify decimal legOdds & trends against Sofascore / Flashscore / live scoreboard data, and ensure totalSlipOdds equals the exact product of legOdds. No markdown fences.`;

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

  const jsonContract = `${systemInstruction}\n\nOUTPUT REQUIREMENT: Return ONLY a valid JSON object matching { "briefing": { "slipOfTheDay": string, "earlyKickoffSequencing": string, "blacklistedTraps": [{ "matchOrTeam": string, "reason": string }] }, "redFlagFixtures": [{ "teamName": string, "match": string, "kickoffEAT": string, "competition": string, "dateEAT": string, "caveat": string }], "slips": [{ "slipNumber": number, "tierName": string, "targetOddsRange": string, "stakeKES": number, "totalSlipOdds": number, "confidenceRating": string, "legs": [{ "date": string, "kickoffEAT": string, "competition": string, "match": string, "primarySelection": string, "legOdds": number, "trendSummary": string, "oddsSource": string, "saferAlternative": string, "rationale": string }] }] }. Always verify decimal legOdds & trends against Sofascore / Flashscore / live scoreboard data, and ensure totalSlipOdds equals the exact product of legOdds. No markdown fences.`;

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
    engineVersion: 'deep-crossref-v3',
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

  // Run live Red-Flag fixture check & Live Market Odds + Team Form feed concurrently
  const [liveRedFlagFixturesPre, liveOddsSnapshots] = await Promise.all([
    fetchRedFlagFixturesToday({
      teamNames: blacklistEntries.map((b) => b.teamName),
      notesMap: blacklistNotesMap,
      targetDateEAT: activeDate,
    }).catch(() => [] as RedFlagFixtureAlert[]),
    fetchLiveOddsAndTrends(activeDate).catch(() => [] as LiveMatchOddsSnapshot[]),
  ]);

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
      ? `\nVERIFIED LIVE MARKET ODDS & TEAM FORM FEED (${activeDate} — cross-verify with Sofascore & Flashscore decimal odds & streaks):\n${liveOddsBriefingLines.join('\n')}`
      : '';

  const formattedFavorites = safeFavorites.map((team) => {
    const preferredMarket = normalizedFavoriteMarkets[team.toLowerCase()];
    return preferredMarket ? `${team} [Best Market: ${preferredMarket}]` : team;
  });

  const favoritesSection =
    formattedFavorites.length > 0
      ? `Phase 1 - Saved Favorite Teams (check if playing on ${activeDate} and integrate first; use specified Best Market): ${formattedFavorites.join(', ')}`
      : 'Phase 1 - Saved Favorite Teams: None.';

  const customSection =
    safeCustomTokens.length > 0
      ? `Today's Custom Matches (merge & prioritize): ${safeCustomTokens.join(', ')}`
      : `Today's Custom Matches: None.`;

  const blacklistSection =
    blacklistEntries.length > 0
      ? `Phase 2 - RED-FLAG TEAMS (HARD-BLOCK FROM SLIPS — NEVER INCLUDE IN SLIPS 1-6, BUT CHECK IF THEY PLAY TODAY & LOG CAVEAT IN redFlagFixtures):\n${blacklistEntries
          .map((b) => `- ${b.teamName}${b.note ? ` (Risk Note: ${b.note})` : ''}`)
          .join('\n')}`
      : 'Phase 2 - Red-Flag Blacklist: None.';

  const websitesSection =
    safeWebsites.length > 0
      ? `Phase 3 - SELECTED REFERENCE WEBSITES, APPS & SOCIAL CHANNELS (cross-reference across these sites + Sofascore, Flashscore, FotMob apps + X/Twitter/Reddit club team news):\n${safeWebsites
          .map((w) => `- ${w.label} (${w.url})${w.note ? `: ${w.note}` : ''}`)
          .join('\n')}`
      : 'Phase 3 - Reference Websites, Apps & Social Media: Sofascore, Flashscore, FotMob, Forebet, SignalOdds, BetMine, WhoScored, plus X/Twitter & Reddit team news.';

  const hasMarketPrefs = Object.keys(normalizedFavoriteMarkets).length > 0;
  const priorityInstruction = `${favoritesSection}\n${customSection}${
    hasMarketPrefs
      ? '\nWhen a favorite team has a specified [Best Market: ...], prioritize selecting that exact market (plus a safer defensive alternative) if verified playable.'
      : ''
  }\n${blacklistSection}\n${websitesSection}${liveOddsSection}`;

  const defaultSystemInstruction = `You are the Chief Football Quantitative Syndicator for Charles's 10,000 KES daily portfolio in East Africa Time (EAT, UTC+3). Calibrate EVERY selection's decimal odds and trends strictly by cross-referencing Websites, Sports Apps (Sofascore, Flashscore, FotMob), Social Media (X/Twitter, Reddit, official club team news), and the Verified Live Market Odds Feed without printing any sportsbook brand name in your output.

MULTI-CHANNEL DEEP CROSS-REFERENCE WORKFLOW:
1. PHASE 1 (FAVORITE TEAMS & CUSTOM MATCHES): Primarily integrate Charles's Favorite Teams playing on ${activeDate} (respecting any [Best Market] preference) alongside Today's Custom Matches.
2. PHASE 2 (RED-FLAG TEAMS & CAVEATS): NEVER include any Red-Flagged team in Slips 1–6. If any Red-Flagged team has a match scheduled on ${activeDate}, report it inside "redFlagFixtures" with kickoffEAT, competition, and an explicit risk caveat warning Charles not to bet on it by mistake (or clarifying the exact risk if backed manually). Also log traps in briefing.blacklistedTraps.
3. PHASE 3 (WEBSITES × APPS × SOCIAL MEDIA CROSS-REFERENCE):
   - Websites: Cross-check statistical probabilities, xG, and previews across Charles's Reference Websites (e.g., Forebet, SignalOdds, BetMine, WhoScored).
   - Sports Apps: Cross-check Sofascore, Flashscore, and FotMob for verified 2-decimal odds, recent 5–10 match form streaks, Over/Under/BTTS hit rates, and H2H dominance.
   - Social Media & Team News: Check X/Twitter beat reporters, official club channels, and Reddit for late injuries, suspensions, goalkeeper/striker absences, and midweek cup rotation traps.
   - Consensus Rule: Promote picks where Websites + Sports Apps + Social Team News + Live Odds converge. NEVER invent unrealistic odds. Make sure totalSlipOdds equals the exact mathematical product of the slip's legOdds values.

SLIP RULES:
Return EXACTLY 6 slips (1..6):
   - Slip 1 "The Anchor" | stakeKES: 4500 | targetOddsRange: "1.90–2.10" | 1–2 legs
   - Slip 2 "Profit Trigger" | stakeKES: 2500 | targetOddsRange: "2.20–2.50" | 2 legs
   - Slip 3 "Margin Builder" | stakeKES: 1500 | targetOddsRange: "~3.00" | 2–3 legs
   - Slip 4 "Prop Shield" | stakeKES: 1000 | targetOddsRange: "3.00–3.50" | 2–3 prop legs (Goals, Corners, Cards, Shots, Double Chance + Goals)
   - Slip 5 "Daily Kicker" | stakeKES: 500 | targetOddsRange: "~5.00" | 3–4 legs
   - Slip 6 "7-Day Weekly Longshot" | stakeKES: 0 | targetOddsRange: "7.00–15.00" | 4–6 multi-day legs
Field rules:
   - "competition": League name in "Football. Country. League" format.
   - "match": ONLY "Team A vs Team B" (no league/country names).
   - "primarySelection": Exact market selection only (no odds string, no sportsbook brand).
   - "legOdds": Exact 2-decimal odds verified from Sofascore / Flashscore / FotMob / Live Market Feed (REQUIRED).
   - "trendSummary": Concise 1-line cross-referenced form, goals/BTTS hit rate, H2H streak & team-news verification (REQUIRED).
   - "oddsSource": Cross-referenced source attribution (e.g. "Sofascore + Flashscore + Forebet + X Team News").
   - "saferAlternative": Safer defensive market fallback.
   - "kickoffEAT": "HH:MM EAT" (24h UTC+3).
   - "date": "YYYY-MM-DD" in EAT.
   - "confidenceRating": e.g. "95% · Lock", "90% · High", "86% · Solid".
   - "rationale": Strictly 2 crisp quantitative sentences citing cross-referenced trends & team news.`;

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
        }. Build a FRESH, ALTERNATIVE 5-slip + Bonus card using different fixtures (or distinct independent markets if slate is limited) across Sofascore, Flashscore, and your Reference Websites so both Run 1 and Run 2 stand as distinct locked sets.`
      : '';

  const promptContents = isCustomExclusive
    ? `Follow the system instructions strictly and exclusively.\nTarget Date (EAT): ${activeDate} | Current EAT: ${timeEAT}${secondRunDirective}\n${priorityInstruction}\n\nIMPORTANT ODDS RULE: Verify every leg's 2-decimal legOdds and trendSummary against Sofascore, Flashscore, and the Verified Live Market Odds Feed above, and make sure totalSlipOdds equals the exact multiplicative product of legOdds.\nFormat the output strictly according to the JSON schema (slipNumber 1..5 for main slips, optional 6 for weekly bonus, stakeKES, totalSlipOdds, redFlagFixtures for any red-flagged team playing today with caveat, and legs).`
    : `Target Date (EAT): ${activeDate} | Current EAT: ${timeEAT}${secondRunDirective}\n${priorityInstruction}${
        hasCustomPrompt ? `\nApply the Additional User AI Instructions carefully.` : ''
      }\nReturn the 6-slip Shark Card JSON with Sofascore/Flashscore-calibrated legOdds, trendSummary, and exact multiplicative totalSlipOdds.`;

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

  const normalizedSlips = (Array.isArray(parsed.slips) ? parsed.slips : []).map(
    (slip: Record<string, unknown>, idx: number) => {
      const slipNum = Number(slip.slipNumber) || idx + 1;
      const isBonus = slipNum === 6;
      const rawTotalSlipOdds = Number(slip.totalSlipOdds);
      const rawLegs = Array.isArray(slip.legs) ? slip.legs : [];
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

      return {
        id: `${activeDate}-slip-${slipNum}`,
        slipNumber: slipNum,
        tierName: String(slip.tierName || `Tier ${slipNum}`),
        targetOddsRange: String(slip.targetOddsRange || ''),
        stakeKES: Number(slip.stakeKES ?? (isBonus ? 0 : 1000)),
        totalSlipOdds: computedTotalOdds,
        confidenceRating: String(slip.confidenceRating || '90% · High'),
        status: 'PENDING',
        isBonus,
        legs: filteredLegs,
      };
    }
  );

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
