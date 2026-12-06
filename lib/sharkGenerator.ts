import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';

export type AiProvider = 'auto' | 'gemini' | 'claude' | 'perplexity';
export type SearchMode = 'fast' | 'deep';
export type GeminiModelChoice = 'gemini-3.1-flash-lite' | 'gemini-4-hydrogen';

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
  targetDate?: string;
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
                match: { type: Type.STRING },
                primarySelection: { type: Type.STRING },
                saferAlternative: { type: Type.STRING },
                rationale: { type: Type.STRING },
              },
              required: [
                'date',
                'kickoffEAT',
                'match',
                'primarySelection',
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

function isSafeHttpUrl(rawUri: string): boolean {
  try {
    const parsed = new URL(rawUri);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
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
    if (uri && isSafeHttpUrl(uri) && !seenUris.has(uri)) {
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
    (msg.includes('400') && msg.includes('tools'))
  );
}

async function generateWithGeminiFallback(
  ai: GoogleGenAI,
  modelsOrder: GeminiModelChoice[],
  systemInstruction: string,
  promptContents: string,
  options: { useSearch: boolean; useSchema: boolean }
) {
  const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

  const callModel = async (modelName: GeminiModelChoice, enforceSchema: boolean) => {
    const config: Record<string, unknown> = {
      systemInstruction: enforceSchema
        ? systemInstruction
        : `${systemInstruction}\n\nReturn ONLY raw JSON matching { "briefing": {...}, "slips": [...] } without markdown fences.`,
    };
    if (options.useSearch) {
      config.tools = [{ googleSearch: {} }];
    }
    if (enforceSchema) {
      config.responseMimeType = 'application/json';
      config.responseSchema = sharkCardResponseSchema;
    }
    if (modelName === 'gemini-4-hydrogen') {
      config.thinkingConfig = { thinkingLevel: ThinkingLevel.LOW };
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
      return await callModel(modelName, options.useSchema);
    } catch (err: unknown) {
      lastError = err;
      if (options.useSchema && isSchemaComboError(err)) {
        try {
          return await callModel(modelName, false);
        } catch (fallbackSchemaErr: unknown) {
          lastError = fallbackSchemaErr;
        }
      }
      if (isTransientRateLimit(err)) {
        await sleep(500);
        try {
          return await callModel(modelName, options.useSchema);
        } catch (retryErr: unknown) {
          lastError = retryErr;
        }
      }
      // Continue loop to try the next Gemini model even if this model returned 429/quota
    }
  }

  throw lastError ?? new Error('Gemini API request failed.');
}

async function runFastGoogleSearchGemini(
  ai: GoogleGenAI,
  modelsOrder: GeminiModelChoice[],
  systemInstruction: string,
  promptContents: string
): Promise<ProviderResult> {
  const response = await generateWithGeminiFallback(
    ai,
    modelsOrder,
    systemInstruction,
    promptContents,
    { useSearch: true, useSchema: true }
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
  systemInstruction: string,
  promptContents: string,
  customPrompt?: string
): Promise<ProviderResult> {
  const searchModel: GeminiModelChoice = 'gemini-3.1-flash-lite';
  const focusClause =
    mergedTargets.length > 0
      ? `Prioritize checking matches and news for: ${mergedTargets.join(', ')}.`
      : 'Focus on football fixtures matching the requested slate and strategy.';
  const avoidClause =
    blacklistNames.length > 0
      ? `Exclude or flag as risky if scheduled: ${blacklistNames.join(', ')}.`
      : '';
  const hasCustom = Boolean(customPrompt && customPrompt.trim().length > 0);
  const customDirectiveClause = hasCustom
    ? `\nFollow and target matches/leagues/markets specified in the system AI instruction prompt:\n${customPrompt}`
    : '';

  const probeConfig: Record<string, unknown> = {
    tools: [{ googleSearch: {} }],
  };
  if (hasCustom) {
    probeConfig.systemInstruction = customPrompt;
  }

  const probeFixtures = ai.models.generateContent({
    model: searchModel,
    contents: `Search Google for real football / soccer matches scheduled on ${activeDate} (UTC+3 East Africa Time, current time ${timeEAT}) and upcoming fixtures needed for slips. ${focusClause} ${avoidClause}${customDirectiveClause}\nReturn concise bullet points listing Team A vs Team B, exact kickoff time in EAT (UTC+3), current form, and live odds consensus.`,
    config: probeConfig,
  });

  const probeIntelligence = ai.models.generateContent({
    model: searchModel,
    contents: `Search Google for today's (${activeDate}) football injury updates, suspensions, lineup rotation risk, weather warnings, and live market/odds data for ${mergedTargets.join(', ') || 'fixtures matching the AI instruction prompt'}.${customDirectiveClause}\nReturn concise verified bullets.`,
    config: probeConfig,
  });

  const [fixturesSettled, intelSettled] = await Promise.allSettled([
    probeFixtures,
    probeIntelligence,
  ]);

  const seenUris = new Set<string>();
  const deepSources: Array<{ title: string; uri: string }> = [];
  const groundedNotes: string[] = [];

  if (fixturesSettled.status === 'fulfilled') {
    const txt = (fixturesSettled.value.text ?? '').trim();
    if (txt) groundedNotes.push(`LIVE FIXTURES & SCHEDULE GROUNDING:\n${txt}`);
    deepSources.push(...collectGroundingSources(fixturesSettled.value, seenUris));
  }
  if (intelSettled.status === 'fulfilled') {
    const txt = (intelSettled.value.text ?? '').trim();
    if (txt) groundedNotes.push(`INJURIES, LINEUPS & CONSENSUS GROUNDING:\n${txt}`);
    deepSources.push(...collectGroundingSources(intelSettled.value, seenUris));
  }

  // If parallel probes failed completely (e.g. quota on flash-lite), fall back to single-pass grounded call
  if (groundedNotes.length === 0) {
    return runFastGoogleSearchGemini(ai, modelsOrder, systemInstruction, promptContents);
  }

  const synthesisPrompt = `${promptContents}\n\nVERIFIED GOOGLE SEARCH GROUNDING INTELLIGENCE:\n${groundedNotes.join('\n\n')}`;

  const synthesisResponse = await generateWithGeminiFallback(
    ai,
    modelsOrder,
    systemInstruction,
    synthesisPrompt,
    { useSearch: false, useSchema: true }
  );

  const rawText = (synthesisResponse.text ?? '').trim();
  if (!rawText) {
    throw new Error('Empty synthesis response received from Gemini.');
  }

  deepSources.push(...collectGroundingSources(synthesisResponse, seenUris));

  return {
    rawJsonText: rawText,
    sources: deepSources,
    providerLabel: `Gemini AI · Deep Google Search (${modelsOrder[0]})`,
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
      systemInstruction,
      promptContents,
      options.customPrompt
    );
  }

  return runFastGoogleSearchGemini(
    ai,
    modelsOrder,
    systemInstruction,
    promptContents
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

  const jsonContract = `${systemInstruction}\n\nOUTPUT REQUIREMENT: Return ONLY a valid JSON object matching { "briefing": { "slipOfTheDay": string, "earlyKickoffSequencing": string, "blacklistedTraps": [{ "matchOrTeam": string, "reason": string }] }, "slips": [{ "slipNumber": number, "tierName": string, "targetOddsRange": string, "stakeKES": number, "totalSlipOdds": number, "confidenceRating": string, "legs": [{ "date": string, "kickoffEAT": string, "match": string, "primarySelection": string, "saferAlternative": string, "rationale": string }] }] }. No markdown fences.`;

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
      temperature: 0.2,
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
    .filter((uri) => typeof uri === 'string' && isSafeHttpUrl(uri))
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

  const jsonContract = `${systemInstruction}\n\nOUTPUT REQUIREMENT: Return ONLY a valid JSON object matching { "briefing": { "slipOfTheDay": string, "earlyKickoffSequencing": string, "blacklistedTraps": [{ "matchOrTeam": string, "reason": string }] }, "slips": [{ "slipNumber": number, "tierName": string, "targetOddsRange": string, "stakeKES": number, "totalSlipOdds": number, "confidenceRating": string, "legs": [{ "date": string, "kickoffEAT": string, "match": string, "primarySelection": string, "saferAlternative": string, "rationale": string }] }] }. No markdown fences.`;

  const callAnthropic = async (useWebSearch: boolean) => {
    const body: Record<string, unknown> = {
      model: 'claude-sonnet-4-20250514',
      max_tokens: 4096,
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
        if (cit.url && isSafeHttpUrl(cit.url) && !seen.has(cit.url)) {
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
        .filter((u) => isSafeHttpUrl(u))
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
    targetDate,
  } = input;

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

  const formattedFavorites = safeFavorites.map((team) => {
    const preferredMarket = normalizedFavoriteMarkets[team.toLowerCase()];
    return preferredMarket ? `${team} [Best Market: ${preferredMarket}]` : team;
  });

  const favoritesSection =
    formattedFavorites.length > 0
      ? `Saved Favorite Teams (check if playing on ${activeDate} and prioritize; use any specified Best Market): ${formattedFavorites.join(', ')}`
      : 'Saved Favorite Teams: None.';

  const customSection =
    safeCustomTokens.length > 0
      ? `Today's Custom Matches (merge & prioritize): ${safeCustomTokens.join(', ')}`
      : `Today's Custom Matches: None.`;

  const blacklistSection =
    blacklistEntries.length > 0
      ? `RED-FLAG BLACKLIST (HARD-BLOCK — NEVER INCLUDE IN SLIPS):\n${blacklistEntries
          .map((b) => `- ${b.teamName}${b.note ? ` (${b.note})` : ''}`)
          .join('\n')}`
      : '';

  const hasMarketPrefs = Object.keys(normalizedFavoriteMarkets).length > 0;
  const priorityInstruction =
    mergedTargets.length > 0
      ? `${favoritesSection}\n${customSection}\nMerge valid playing favorites with custom matches and prioritize them.${
          hasMarketPrefs
            ? ' When a favorite team has a specified [Best Market: ...], prioritize selecting that exact market (plus a safer defensive alternative) if verified playable.'
            : ''
        }`
      : `${favoritesSection}\n${customSection}`;

  // Background odds & market calibration quietly matches Helabet lines while keeping output clean
  const defaultSystemInstruction = `You are the Chief Football Quantitative Syndicator for Charles's 10,000 KES daily portfolio in East Africa Time (EAT, UTC+3). Silently calibrate all market types and slip total odds to match live Helabet sportsbook lines in the background without printing any sportsbook brand name in your output.

MANDATORY RULES:
1. Verify real fixtures on ${activeDate} (EAT, UTC+3) and next 7 days (${activeDate} + 6d) for Bonus Slip 6 via web search. Cross-check SignalOdds, Forebet, SemPredict, BetMine, LeagueLane, injuries, fatigue, and weather. Exclude traps in briefing.blacklistedTraps.
2. NEVER include any Red-Flag Blacklisted team in Slips 1–6.
3. Return EXACTLY 6 slips (1..6):
   - Slip 1 "The Anchor" | stakeKES: 4500 | targetOddsRange: "1.90–2.10" | 1–2 legs
   - Slip 2 "Profit Trigger" | stakeKES: 2500 | targetOddsRange: "2.20–2.50" | 2 legs
   - Slip 3 "Margin Builder" | stakeKES: 1500 | targetOddsRange: "~3.00" | 2–3 legs
   - Slip 4 "Prop Shield" | stakeKES: 1000 | targetOddsRange: "3.00–3.50" | 2–3 prop legs (Goals, Corners, Cards, Shots, Double Chance + Goals)
   - Slip 5 "Daily Kicker" | stakeKES: 500 | targetOddsRange: "~5.00" | 3–4 legs
   - Slip 6 "7-Day Weekly Longshot" | stakeKES: 0 | targetOddsRange: "7.00–15.00" | 4–6 multi-day legs
4. Field rules:
   - "match": ONLY "Team A vs Team B" (no league/country names).
   - "primarySelection": Market selection only (no individual leg odds, no sportsbook name).
   - "saferAlternative": Safer defensive market fallback.
   - "kickoffEAT": "HH:MM EAT" (24h UTC+3).
   - "date": "YYYY-MM-DD" in EAT.
   - "confidenceRating": e.g. "95% · Lock", "90% · High", "86% · Solid".
   - "rationale": Strictly 2 crisp quantitative sentences.`;

  const hasCustomPrompt = trimmedCustomPrompt.length > 0;
  const systemInstruction = isCustomExclusive
    ? trimmedCustomPrompt
    : hasCustomPrompt
      ? `${defaultSystemInstruction}\n\nADDITIONAL USER AI INSTRUCTIONS:\n${trimmedCustomPrompt}`
      : defaultSystemInstruction;

  const promptContents = isCustomExclusive
    ? `Follow the system instructions strictly and exclusively.\nTarget Date (EAT): ${activeDate} | Current EAT: ${timeEAT}${
        mergedTargets.length > 0 ? `\n${priorityInstruction}` : ''
      }${blacklistSection ? `\n${blacklistSection}` : ''}\n\nFormat the output strictly according to the JSON schema (slipNumber 1..5 for the main dashboard slips, optional 6 for weekly bonus, stakeKES, totalSlipOdds, and legs).`
    : `Target Date (EAT): ${activeDate} | Current EAT: ${timeEAT}\n${priorityInstruction}\n${blacklistSection || 'Red-Flag Blacklist: None.'}${
        hasCustomPrompt ? `\nApply the Additional User AI Instructions carefully.` : ''
      }\nReturn the 6-slip Shark Card JSON.`;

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
  const parsed = JSON.parse(cleanedJson);

  const blockedDuringPostFilter: string[] = [];
  const extraTraps: Array<{ matchOrTeam: string; reason: string }> = [];

  const normalizedSlips = (Array.isArray(parsed.slips) ? parsed.slips : []).map(
    (slip: Record<string, unknown>, idx: number) => {
      const slipNum = Number(slip.slipNumber) || idx + 1;
      const isBonus = slipNum === 6;
      const rawLegs = Array.isArray(slip.legs) ? slip.legs : [];
      const filteredLegs = rawLegs
        .filter((leg: Record<string, unknown>) => {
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
        })
        .map((leg: Record<string, unknown>, legIdx: number) => ({
          id: `slip-${slipNum}-leg-${legIdx + 1}-${Date.now()}`,
          date: String(leg.date || activeDate),
          kickoffEAT: String(leg.kickoffEAT || '18:00 EAT'),
          match: String(leg.match || 'TBD vs TBD'),
          primarySelection: String(leg.primarySelection || '1X & Over 1.5'),
          saferAlternative: String(leg.saferAlternative || '1X'),
          rationale: String(leg.rationale || ''),
        }));

      return {
        id: `${activeDate}-slip-${slipNum}`,
        slipNumber: slipNum,
        tierName: String(slip.tierName || `Tier ${slipNum}`),
        targetOddsRange: String(slip.targetOddsRange || ''),
        stakeKES: Number(slip.stakeKES ?? (isBonus ? 0 : 1000)),
        totalSlipOdds: Number(slip.totalSlipOdds ?? 2.0),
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

  return {
    dateEAT: activeDate,
    generatedAtEAT: `${dateEAT} ${timeEAT}`,
    providerUsed: providerResult.providerLabel,
    searchModeUsed: searchMode,
    promptModeUsed: isCustomExclusive
      ? 'custom-exclusive'
      : hasCustomPrompt
        ? 'custom-blended'
        : 'default',
    latencyMs: Date.now() - startedAt,
    dailyDepositKES: 10000,
    customTeamsInput: mergedTargets.join(', '),
    blockedTeamsNotice: blockedDuringPostFilter,
    briefing: {
      slipOfTheDay: String(parsed.briefing?.slipOfTheDay || ''),
      earlyKickoffSequencing: String(parsed.briefing?.earlyKickoffSequencing || ''),
      blacklistedTraps: [...extraTraps, ...aiTraps],
    },
    slips: normalizedSlips,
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
