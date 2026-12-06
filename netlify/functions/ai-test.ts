import {
  mapSharkErrorResponse,
  testAiProviderConnection,
  TestConnectionInput,
} from '../../lib/sharkGenerator';

export default async (req: Request): Promise<Response> => {
  if (req.method !== 'POST') {
    return new Response(JSON.stringify({ error: 'Method not allowed' }), {
      status: 405,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  try {
    const body = (await req.json().catch(() => ({}))) as TestConnectionInput;
    const result = await testAiProviderConnection(body);
    return new Response(JSON.stringify(result), {
      status: result.ok ? 200 : 502,
      headers: { 'Content-Type': 'application/json' },
    });
  } catch (err: unknown) {
    const { status, error } = mapSharkErrorResponse(err);
    return new Response(
      JSON.stringify({
        ok: false,
        provider: 'unknown',
        searchMode: 'fast',
        googleSearchActive: false,
        latencyMs: 0,
        groundedSourcesCount: 0,
        sampleSources: [],
        detail: 'Connection test failed.',
        error,
      }),
      {
        status,
        headers: { 'Content-Type': 'application/json' },
      }
    );
  }
};
