import { getProviderAvailability } from '../../lib/sharkGenerator';

export default async (): Promise<Response> => {
  return new Response(
    JSON.stringify({
      ...getProviderAvailability(),
      runtime: 'netlify',
      googleSearchEnabled: true,
    }),
    {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    }
  );
};
