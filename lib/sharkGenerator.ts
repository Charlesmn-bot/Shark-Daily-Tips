import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';

export type AiProvider = 'auto' | 'gemini' | 'claude' | 'perplexity';

export interface GenerateSharkCardInput {
  provider?: AiProvider;
  customTeams?: string;
  customMatches?: string;
  favoriteTeams?: string[];
  blacklistedTeams?: Array<{ teamName: string; note?: string }>;
  targetDate?: string;
}

export interface AiProviderAvailability {
  gemini: boolean;
  claude: boolean;
  perplexity: boolean;
}

export function getProviderAvailability(): AiProviderAvailability {
  return {
    gemini: Boolean(process.env.GEMINI_API_KEY?.trim()),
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
            'Concise statement naming the highest-conviction slip today and why its edge is bulletproof.',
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
            'Teams or fixtures excluded due to injury doubts, fixture congestion, weather, or suspicious odds movement.',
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

async function runWithGemini(
  systemInstruction: string,
  promptContents: string
): Promise<ProviderResult> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured.');
  }

  const ai = new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });

  const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

  const callModel = async (modelName: string) => {
    const config =
      modelName === 'gemini-3.1-flash-lite'
        ? {
            systemInstruction,
            tools: [{ googleSearch: {} }],
            responseMimeType: 'application/json',
            responseSchema: sharkCardResponseSchema,
          }
        : {
            systemInstruction,
            tools: [{ googleSearch: {} }],
            responseMimeType: 'application/json',
            responseSchema: sharkCardResponseSchema,
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          };

    return ai.models.generateContent({
      model: modelName,
      contents: promptContents,
      config,
    });
  };

  const isHardQuotaExhausted = (err: unknown): boolean => {
    const msg = err instanceof Error ? err.message : String(err ?? '');
    return (
      msg.includes('exceeded your current quota') ||
      (msg.includes('RESOURCE_EXHAUSTED') && msg.toLowerCase().includes('billing'))
    );
  };

  const isTransientRateLimit = (err: unknown): boolean => {
    const msg = err instanceof Error ? err.message : String(err ?? '');
    return (
      !isHardQuotaExhausted(err) &&
      (msg.includes('429') ||
        msg.includes('503') ||
        msg.toLowerCase().includes('rate limit'))
    );
  };

  let response;
  let lastError: unknown;

  for (const modelName of ['gemini-4-hydrogen', 'gemini-3.1-flash-lite']) {
    try {
      response = await callModel(modelName);
      lastError = undefined;
      break;
    } catch (err: unknown) {
      lastError = err;
      if (isHardQuotaExhausted(err)) {
        break;
      }
      if (isTransientRateLimit(err)) {
        await sleep(1000);
        try {
          response = await callModel(modelName);
          lastError = undefined;
          break;
        } catch (retryErr: unknown) {
          lastError = retryErr;
        }
      }
    }
  }

  if (!response) {
    throw lastError ?? new Error('Gemini API request failed.');
  }

  const rawText = (response.text ?? '').trim();
  if (!rawText) {
    throw new Error('Empty response received from Gemini search grounding.');
  }

  const rawChunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks ?? [];
  const seenUris = new Set<string>();
  const sources: Array<{ title: string; uri: string }> = [];
  for (const chunk of rawChunks) {
    const uri = chunk.web?.uri;
    const title = chunk.web?.title;
    if (uri && isSafeHttpUrl(uri) && !seenUris.has(uri)) {
      seenUris.add(uri);
      sources.push({ title: title || uri, uri });
    }
  }

  return {
    rawJsonText: rawText,
    sources,
    providerLabel: 'Gemini AI (Google Search)',
  };
}

async function runWithPerplexity(
  systemInstruction: string,
  promptContents: string
): Promise<ProviderResult> {
  const apiKey = process.env.PERPLEXITY_API_KEY?.trim();
  if (!apiKey) {
    throw new Error('PERPLEXITY_API_KEY is not configured.');
  }

  const jsonContract = `${systemInstruction}\n\nOUTPUT REQUIREMENT: Return ONLY a valid JSON object matching { "briefing": { "slipOfTheDay": string, "earlyKickoffSequencing": string, "blacklistedTraps": [{ "matchOrTeam": string, "reason": string }] }, "slips": [{ "slipNumber": number, "tierName": string, "targetOddsRange": string, "stakeKES": number, "totalSlipOdds": number, "confidenceRating": string, "legs": [{ "date": string, "kickoffEAT": string, "match": string, "primarySelection": string, "saferAlternative": string, "rationale": string }] }] }. Do not include markdown fences or commentary outside JSON.`;

  const res = await fetch('https://api.perplexity.ai/chat/completions', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model: 'sonar-pro',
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
    providerLabel: 'Perplexity AI (Sonar Pro)',
  };
}

async function runWithClaude(
  systemInstruction: string,
  promptContents: string
): Promise<ProviderResult> {
  const apiKey = process.env.ANTHROPIC_API_KEY?.trim();
  if (!apiKey) {
    throw new Error('ANTHROPIC_API_KEY is not configured.');
  }

  const jsonContract = `${systemInstruction}\n\nOUTPUT REQUIREMENT: Return ONLY a valid JSON object matching { "briefing": { "slipOfTheDay": string, "earlyKickoffSequencing": string, "blacklistedTraps": [{ "matchOrTeam": string, "reason": string }] }, "slips": [{ "slipNumber": number, "tierName": string, "targetOddsRange": string, "stakeKES": number, "totalSlipOdds": number, "confidenceRating": string, "legs": [{ "date": string, "kickoffEAT": string, "match": string, "primarySelection": string, "saferAlternative": string, "rationale": string }] }] }. Do not include markdown fences or commentary outside JSON.`;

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
          max_uses: 5,
        },
      ];
    }

    return fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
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
    // Fallback if web_search tool beta is unavailable on account tier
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
    providerLabel: 'Claude AI',
  };
}

export async function generateSharkCardPayload(input: GenerateSharkCardInput) {
  const {
    provider = 'auto',
    customTeams,
    customMatches,
    favoriteTeams,
    blacklistedTeams,
    targetDate,
  } = input;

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

  const favoritesSection =
    safeFavorites.length > 0
      ? `Saved Favorite Teams (scan today's ${activeDate} global schedule via live web search to check which of these clubs play today, and prioritize valid matches): ${safeFavorites.join(', ')}`
      : 'Saved Favorite Teams: None saved.';

  const customSection =
    safeCustomTokens.length > 0
      ? `Today's Custom Matches Entered by Charles (merge with playing Saved Favorites and prioritize): ${safeCustomTokens.join(', ')}`
      : `Today's Custom Matches: None manually entered.`;

  const blacklistSection =
    blacklistEntries.length > 0
      ? `PERSONAL RED-FLAG BLACKLIST (HARD-BLOCK RULE — ABSOLUTELY FORBIDDEN FROM ALL SLIPS):\n${blacklistEntries
          .map((b) => `- ${b.teamName}${b.note ? ` (${b.note})` : ''}`)
          .join('\n')}\nYou MUST NEVER include any match involving these blacklisted teams in Slips 1–6. If any of them play today, list them under briefing.blacklistedTraps with "Red-Flag Blacklist Hard-Block".`
      : 'Personal Red-Flag Blacklist: None currently listed.';

  const priorityInstruction =
    mergedTargets.length > 0
      ? `${favoritesSection}\n${customSection}\n\nPRIORITY RULE: Merge all Saved Favorite Teams playing on ${activeDate} with Today's Custom Matches and prioritize those teams when building the 5 daily slips (if they pass the Zero-Doubt Bulletproof Mandate). Fill remaining slip slots with the safest verified global fixtures on ${activeDate}.`
      : `${favoritesSection}\n${customSection}\n\nAUTONOMOUS GLOBAL SCAN: Perform a full global scan for real football fixtures scheduled on ${activeDate} (and the 7-day window starting ${activeDate} for Bonus Slip 6) across reliable leagues worldwide.`;

  // Background odds & market calibration quietly matches Helabet lines while keeping output clean
  const systemInstruction = `You are the Chief Quantitative Football Syndicator for Charles's 10,000 KES daily portfolio, operating strictly in East Africa Time (EAT, UTC+3). Silently calibrate all market selections and total slip odds to match current Helabet sportsbook lines and market structures in the background, without printing any sportsbook brand name in the output text.

ZERO-DOUBT BULLETPROOF MANDATE:
1. Perform live web search verification for real matches occurring on ${activeDate} (in EAT, UTC+3) and for Bonus Slip 6 across the next 7 days (${activeDate} + 6 days).
2. Cross-check predictive consensus and team intelligence across SignalOdds, Forebet, SemPredict, BetMine, LeagueLane, injury/suspension lists, fixture congestion (European/cup travel), weather/pitch reports, home fortress stats, and match-fixing or suspicious odds movement blacklists.
3. Ruthlessly EXCLUDE any match or team with meaningful doubt of losing, tactical rotation, missing key spine players, or suspicious line drift, and report the excluded traps in briefing.blacklistedTraps.
4. ENFORCE PERSONAL RED-FLAG BLACKLIST: Never place any Red-Flag Blacklisted team into any slip leg under any circumstance.

PORTFOLIO ARCHITECTURE (RETURN EXACTLY 6 SLIPS IN ORDER 1 TO 6):
- Slip 1: "The Anchor" | stakeKES: 4500 | targetOddsRange: "1.90–2.10" | totalSlipOdds between 1.90 and 2.10 | 1–2 highest-conviction fortress legs.
- Slip 2: "Profit Trigger" | stakeKES: 2500 | targetOddsRange: "2.20–2.50" | totalSlipOdds between 2.20 and 2.50 | 2 disciplined legs.
- Slip 3: "Margin Builder" | stakeKES: 1500 | targetOddsRange: "~3.00" | totalSlipOdds around 2.85 to 3.20 | 2–3 high-value legs.
- Slip 4: "Prop Shield" | stakeKES: 1000 | targetOddsRange: "3.00–3.50" | totalSlipOdds between 3.00 and 3.50 | 2–3 low-variance prop markets (Team Goals, Corners, Cards, Shots on Target, Double Chance + Goals).
- Slip 5: "Daily Kicker" | stakeKES: 500 | targetOddsRange: "~5.00" | totalSlipOdds around 4.70 to 5.40 | 3–4 sharp multi-leg edges.
- Slip 6: "7-Day Weekly Longshot" | stakeKES: 0 | targetOddsRange: "7.00–15.00" | totalSlipOdds between 7.00 and 15.00 | 4–6 multi-day high-conviction legs spanning ${activeDate} through the next 6 days.

STRICT FIELD FORMATTING RULES:
- "match": ONLY "Team A vs Team B" — NEVER include league names, country names, or competition prefixes.
- "primarySelection": ONLY the market selection (e.g., "Arsenal Win & Over 1.5 Goals", "Over 8.5 Total Corners", "1X & Under 3.5 Goals") calibrated to Helabet markets — NEVER include individual leg odds inside primarySelection or saferAlternative, and never mention sportsbook names.
- "saferAlternative": Best lower-variance defensive fallback for that match.
- "kickoffEAT": Exact kick-off formatted as "HH:MM EAT" (24-hour UTC+3).
- "date": "YYYY-MM-DD" in EAT.
- "confidenceRating": Concise string such as "95% · Lock", "91% · High", "87% · Solid", "80% · Value".
- "rationale": Strictly 2 crisp, quantitative sentences citing concrete form, injuries, home fortress numbers, or model consensus (SignalOdds/Forebet/SemPredict/BetMine/LeagueLane).`;

  const promptContents = `Target Date (EAT / UTC+3): ${activeDate}\nCurrent Time: ${timeEAT}\n\n${priorityInstruction}\n\n${blacklistSection}\n\nReturn the complete 6-slip Shark Card JSON matching the schema.`;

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
        providerResult = await runWithGemini(systemInstruction, promptContents);
      } else if (target === 'perplexity') {
        providerResult = await runWithPerplexity(systemInstruction, promptContents);
      } else if (target === 'claude') {
        providerResult = await runWithClaude(systemInstruction, promptContents);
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
      error: `${rawMsg} Add the API key in Settings > Secrets (or switch to another configured AI provider).`,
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
        'AI API quota exceeded (429 RESOURCE_EXHAUSTED). Please select a billing-enabled key in Settings > Secrets, or configure ANTHROPIC_API_KEY / PERPLEXITY_API_KEY to use Claude AI or Perplexity AI.',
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

  const statusCode =
    err instanceof Error && 'statusCode' in err
      ? Number((err as Error & { statusCode?: number }).statusCode) || 500
      : 500;

  return { status: statusCode, error: rawMsg };
}
