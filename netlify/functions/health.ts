export default async (): Promise<Response> => {
  return new Response(
    JSON.stringify({ ok: true, timezone: 'Africa/Nairobi', runtime: 'netlify' }),
    {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    }
  );
};
