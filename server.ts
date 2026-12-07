import dotenv from 'dotenv';
dotenv.config();

import express from 'express';
import fs from 'fs';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import {
  critiqueAndPolishUserSlip,
  CritiqueUserSlipInput,
  generateSharkCardPayload,
  GenerateSharkCardInput,
  getProviderAvailability,
  mapSharkErrorResponse,
  testAiProviderConnection,
  TestConnectionInput,
} from './lib/sharkGenerator.ts';
import {
  fetchLiveOddsAndTrends,
  fetchRedFlagFixturesToday,
  getGlobalTeamCatalog,
} from './lib/teamCatalog.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = 3000;

const NOOP_VITE_CLIENT_JS = `
const sheetsMap = new Map();
export function updateStyle(id, content) {
  let style = sheetsMap.get(id);
  if (!style) {
    style = document.createElement('style');
    style.setAttribute('type', 'text/css');
    style.setAttribute('data-vite-dev-id', id);
    style.textContent = content;
    document.head.appendChild(style);
  } else if (style.textContent !== content) {
    style.textContent = content;
  }
  sheetsMap.set(id, style);
}
export function removeStyle(id) {
  const style = sheetsMap.get(id);
  if (style) {
    document.head.removeChild(style);
    sheetsMap.delete(id);
  }
}
export function createHotContext() {
  const noop = () => {};
  return {
    data: {},
    accept: noop,
    acceptExports: noop,
    dispose: noop,
    prune: noop,
    decline: noop,
    invalidate: noop,
    on: noop,
    off: noop,
    send: noop,
  };
}
export function injectQuery(url, queryToInject) {
  if (!url || (url[0] !== '.' && url[0] !== '/')) return url;
  const pathname = url.replace(/[?#].*$/, '');
  const parsed = new URL(url, 'http://vite.dev');
  return pathname + '?' + queryToInject + (parsed.search ? '&' + parsed.search.slice(1) : '') + (parsed.hash || '');
}
export class ErrorOverlay extends HTMLElement {}
`;

async function startServer() {
  const app = express();
  const httpServer = http.createServer(app);
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, timezone: 'Africa/Nairobi', runtime: 'express' });
  });

  app.get('/api/providers', (_req, res) => {
    res.json({
      ...getProviderAvailability(),
      runtime: 'express',
      googleSearchEnabled: true,
    });
  });

  app.get('/api/teams/catalog', async (req, res) => {
    try {
      const forceRefresh = req.query.refresh === '1' || req.query.refresh === 'true';
      const payload = await getGlobalTeamCatalog({ forceRefresh });
      res.json(payload);
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : 'Failed to load team catalog.';
      res.status(502).json({ error: msg });
    }
  });

  app.post('/api/teams/red-flag-fixtures', async (req, res) => {
    try {
      const body = (req.body ?? {}) as {
        teams?: Array<string | { teamName?: string; note?: string }>;
        targetDate?: string;
      };
      const teamNames: string[] = [];
      const notesMap: Record<string, string> = {};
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
      const fixtures = await fetchRedFlagFixturesToday({
        teamNames,
        notesMap,
        targetDateEAT:
          typeof body.targetDate === 'string' ? body.targetDate : undefined,
      });
      res.json({ fixtures });
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : 'Failed to check Red-Flag fixtures.';
      res.status(502).json({ error: msg, fixtures: [] });
    }
  });

  app.get('/api/teams/red-flag-fixtures', async (req, res) => {
    try {
      const teamsParam = String(req.query.teams ?? '');
      const teamNames = teamsParam
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      const targetDateEAT =
        typeof req.query.date === 'string' ? req.query.date : undefined;
      const fixtures = await fetchRedFlagFixturesToday({
        teamNames,
        targetDateEAT,
      });
      res.json({ fixtures });
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : 'Failed to check Red-Flag fixtures.';
      res.status(502).json({ error: msg, fixtures: [] });
    }
  });

  app.get('/api/odds/live', async (req, res) => {
    try {
      const rawDate = typeof req.query.date === 'string' ? req.query.date.trim() : '';
      const validDate = /^\d{4}-\d{2}-\d{2}$/.test(rawDate) ? rawDate : undefined;
      const matches = await fetchLiveOddsAndTrends(validDate);
      res.json({
        dateEAT: validDate || matches[0]?.dateEAT || null,
        count: matches.length,
        syncedAt: new Date().toISOString(),
        matches,
      });
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : 'Failed to fetch live odds & trends.';
      res.status(502).json({ error: msg, matches: [], count: 0 });
    }
  });

  app.post('/api/ai/test', async (req, res) => {
    try {
      const result = await testAiProviderConnection(
        (req.body ?? {}) as TestConnectionInput
      );
      res.status(result.ok ? 200 : 502).json(result);
    } catch (err: unknown) {
      const { status, error } = mapSharkErrorResponse(err);
      res.status(status).json({
        ok: false,
        provider: 'unknown',
        searchMode: 'fast',
        googleSearchActive: false,
        latencyMs: 0,
        groundedSourcesCount: 0,
        sampleSources: [],
        detail: 'Connection test failed.',
        error,
      });
    }
  });

  app.post('/api/shark-card/generate', async (req, res) => {
    try {
      const payload = await generateSharkCardPayload(
        req.body as GenerateSharkCardInput
      );
      res.json(payload);
    } catch (err: unknown) {
      const { status, error } = mapSharkErrorResponse(err);
      if (status === 429) {
        console.warn('AI API quota limit reached (429):', error);
      } else {
        console.error('Error generating Shark Card:', error);
      }
      res.status(status).json({ error });
    }
  });

  app.post('/api/analysis/critique', async (req, res) => {
    try {
      const payload = await critiqueAndPolishUserSlip(
        req.body as CritiqueUserSlipInput
      );
      res.json(payload);
    } catch (err: unknown) {
      const { status, error } = mapSharkErrorResponse(err);
      res.status(status).json({ error });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const hmrDisabled =
      process.env.DISABLE_HMR === 'true' || Boolean(process.env.APP_URL);

    if (hmrDisabled) {
      app.get('/@vite/client', (_req, res) => {
        res.type('application/javascript').send(NOOP_VITE_CLIENT_JS);
      });
    }

    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: hmrDisabled ? false : { server: httpServer },
        ws: hmrDisabled ? false : { server: httpServer },
        watch: hmrDisabled ? null : undefined,
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distPath, 'index.html'));
      });
    }
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Shark's Daily Slips server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
