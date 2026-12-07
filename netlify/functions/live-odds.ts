import { fetchLiveOddsAndTrends } from '../../lib/teamCatalog';

export default async (req: Request): Promise<Response> => {
  if (req.method !== 'GET') {
    return new Response(JSON.stringify({ error: 'Method not allowed' }), {
      status: 405,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  try {
    const url = new URL(req.url);
    const rawDate = (url.searchParams.get('date') || '').trim();
    const validDate = /^\d{4}-\d{2}-\d{2}$/.test(rawDate) ? rawDate : undefined;
    const matches = await fetchLiveOddsAndTrends(validDate);

    return new Response(
      JSON.stringify({
        dateEAT: validDate || matches[0]?.dateEAT || null,
        count: matches.length,
        syncedAt: new Date().toISOString(),
        matches,
      }),
      {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }
    );
  } catch (err: unknown) {
    const msg =
      err instanceof Error ? err.message : 'Failed to fetch live odds & trends.';
    return new Response(JSON.stringify({ error: msg, matches: [], count: 0 }), {
      status: 502,
      headers: { 'Content-Type': 'application/json' },
    });
  }
};
