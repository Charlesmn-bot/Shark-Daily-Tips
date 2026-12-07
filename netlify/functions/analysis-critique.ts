import {
  critiqueAndPolishUserSlip,
  CritiqueUserSlipInput,
  mapSharkErrorResponse,
} from '../../lib/sharkGenerator';

export default async (req: Request): Promise<Response> => {
  if (req.method !== 'POST') {
    return new Response(JSON.stringify({ error: 'Method not allowed' }), {
      status: 405,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  try {
    const body = (await req.json()) as CritiqueUserSlipInput;
    const payload = await critiqueAndPolishUserSlip(body);
    return new Response(JSON.stringify(payload), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  } catch (err: unknown) {
    console.error('Netlify function error critiquing user slip:', err);
    const { status, error } = mapSharkErrorResponse(err);
    return new Response(JSON.stringify({ error }), {
      status,
      headers: { 'Content-Type': 'application/json' },
    });
  }
};
