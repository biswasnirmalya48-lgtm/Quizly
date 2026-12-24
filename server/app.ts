import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { getHealthResult, runExtractRequest, runGenerateRequest } from './handlers.ts';

// Load .env for local runs. On Vercel env vars come from project settings.
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
try {
  if (typeof process.loadEnvFile === 'function') {
    process.loadEnvFile(path.join(rootDir, '.env'));
  }
} catch (err) {
  if ((err as { code?: string })?.code !== 'ENOENT') {
    console.warn('[env] Could not load .env:', (err as Error)?.message || err);
  }
}

export function createApp() {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '20mb' }));

  app.get('/api/health', (_req, res) => {
    const result = getHealthResult();
    res.status(result.status).json(result.body);
  });

  app.post('/api/quiz/extract', async (req, res) => {
    const body = req.body && typeof req.body === 'object' ? (req.body as Record<string, unknown>) : {};
    const result = await runExtractRequest(body);
    res.status(result.status).json(result.body);
  });

  app.post('/api/quiz/generate', async (req, res) => {
    const body = req.body && typeof req.body === 'object' ? (req.body as Record<string, unknown>) : {};
    const result = await runGenerateRequest(body);
    res.status(result.status).json(result.body);
  });

  // Handle malformed JSON payloads gracefully
  app.use(
    (
      err: { status?: number; type?: string },
      _req: express.Request,
      res: express.Response,
      next: express.NextFunction,
    ) => {
      if (err?.type === 'entity.too.large') {
        res.status(413).json({
          error: 'Uploaded content is too large. Please keep files under 10 MB.',
          code: 'INVALID_INPUT',
        });
        return;
      }
      if (err instanceof SyntaxError && err.status === 400) {
        res.status(400).json({
          error: 'Invalid request payload.',
          code: 'INVALID_INPUT',
        });
        return;
      }
      next(err);
    },
  );

  return app;
}