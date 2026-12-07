import { fetchRedFlagFixturesToday } from '../../lib/teamCatalog';

export default async (req: Request): Promise<Response> => {
  if (req.method !== 'GET' && req.method !== 'POST') {
    return new Response(JSON.stringify({ error: 'Method not allowed' }), {
      status: 405,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  try {
    const url = new URL(req.url);
    let teamNames: string[] = [];
    let notesMap: Record<string, string> = {};
    let targetDateEAT = url.searchParams.get('date') || undefined;

    if (req.method === 'POST') {
      const body = (await req.json().catch(() => ({}))) as {
        teams?: Array<string | { teamName?: string; note?: string }>;
        targetDate?: string;
      };
      if (typeof body.targetDate === 'string') {
        targetDateEAT = body.targetDate;
      }
      for (const item of body.teams ?? []) {
        if (typeof item === 'string' && item.trim()) {
          teamNames.push(item.trim());
        } else if (item && typeof item === 'object' && item.teamName) {
          const name = String(item.teamName).trim();
          if (name) {
            teamNames.push(name);
            if (item.note) {
              notesMap[name.toLowerCase()] = String(item.note).trim();
            }
          }
        }
      }
    } else {
      const teamsParam = url.searchParams.get('teams') || '';
      teamNames = teamsParam
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
    }

    const fixtures = await fetchRedFlagFixturesToday({
      teamNames,
      notesMap,
      targetDateEAT,
    });

    return new Response(JSON.stringify({ fixtures }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  } catch (err: unknown) {
    const msg =
      err instanceof Error ? err.message : 'Failed to check Red-Flag fixtures.';
    return new Response(JSON.stringify({ error: msg, fixtures: [] }), {
      status: 502,
      headers: { 'Content-Type': 'application/json' },
    });
  }
};
