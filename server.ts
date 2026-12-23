import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { AIProviderError, createQuizProvider } from './server/aiProvider.ts';
import type { ProviderFileInput, ProviderQuizConfig } from './server/aiProvider.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const ALLOWED_MIME_TYPES = new Set([
  'image/png',
  'image/jpeg',
  'image/webp',
  'application/pdf',
]);
const ALLOWED_DIFFICULTIES = new Set(['easy', 'medium', 'hard', 'mixed']);
const ALLOWED_FORMATS = new Set([
  'multiple_choice',
  'true_false',
  'fill_in_blank',
  'mixed',
]);
const MAX_BASE64_LENGTH = 16 * 1024 * 1024; // ~12MB decoded binary limit
const MAX_TEXT_LENGTH = 100_000;

const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '20mb' }));

const provider = createQuizProvider();

function validateFilePayload(raw: unknown): ProviderFileInput | null {
  if (!raw || typeof raw !== 'object') return null;
  const candidate = raw as Record<string, unknown>;
  const name = typeof candidate.name === 'string' ? candidate.name.trim().slice(0, 180) : '';
  const mimeType = typeof candidate.mimeType === 'string' ? candidate.mimeType.trim() : '';
  const base64Data =
    typeof candidate.base64Data === 'string' ? candidate.base64Data.trim() : '';

  if (!name || !ALLOWED_MIME_TYPES.has(mimeType) || !base64Data) {
    return null;
  }
  if (base64Data.length > MAX_BASE64_LENGTH) {
    throw new AIProviderError(
      'Uploaded file is too large. Please keep images and PDFs under 10 MB.',
      'INVALID_INPUT',
      413,
    );
  }
  // Reject non-base64 characters to avoid unexpected payloads
  if (!/^[A-Za-z0-9+/=\r\n]+$/.test(base64Data)) {
    return null;
  }

  return {
    name,
    mimeType,
    base64Data: base64Data.replace(/\s+/g, ''),
  };
}

function validateConfig(raw: unknown): ProviderQuizConfig {
  const obj = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const rawCount = Number(obj.questionCount);
  const questionCount = Number.isFinite(rawCount)
    ? Math.max(3, Math.min(20, Math.round(rawCount)))
    : 6;

  const rawDiff = typeof obj.difficulty === 'string' ? obj.difficulty : 'medium';
  const difficulty = (
    ALLOWED_DIFFICULTIES.has(rawDiff) ? rawDiff : 'medium'
  ) as ProviderQuizConfig['difficulty'];

  const rawFormat = typeof obj.format === 'string' ? obj.format : 'multiple_choice';
  const format = (
    ALLOWED_FORMATS.has(rawFormat) ? rawFormat : 'multiple_choice'
  ) as ProviderQuizConfig['format'];

  const subject =
    typeof obj.subject === 'string' ? obj.subject.trim().slice(0, 80) : undefined;

  return {
    questionCount,
    difficulty,
    format,
    subject,
  };
}

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    provider: provider.name,
    configured: Boolean(process.env.GEMINI_API_KEY?.trim()),
  });
});

app.post('/api/quiz/extract', async (req, res) => {
  try {
    const file = validateFilePayload(req.body?.file);
    if (!file) {
      res.status(400).json({
        error: 'Please upload a valid PNG, JPEG, WebP image, or PDF document.',
        code: 'INVALID_INPUT',
      });
      return;
    }

    const result = await provider.extractTextFromFile(file);
    if (result.status === 'unreadable') {
      res.status(422).json({
        error:
          result.statusMessage ||
          'We could not read text reliably from this file. Try a sharper photo or a text-based PDF.',
        code: 'UNREADABLE_FILE',
      });
      return;
    }

    res.json(result);
  } catch (error) {
    if (error instanceof AIProviderError) {
      res.status(error.status).json({ error: error.message, code: error.code });
      return;
    }
    res.status(500).json({
      error: 'An unexpected error occurred while reading the file.',
      code: 'PROVIDER_ERROR',
    });
  }
});

app.post('/api/quiz/generate', async (req, res) => {
  try {
    const rawText = typeof req.body?.sourceText === 'string' ? req.body.sourceText.trim() : '';
    if (rawText.length > MAX_TEXT_LENGTH) {
      res.status(413).json({
        error: 'Notes are too long for a single session. Please trim to under 100,000 characters.',
        code: 'INVALID_INPUT',
      });
      return;
    }

    const file = req.body?.file ? validateFilePayload(req.body.file) : null;
    if (req.body?.file && !file) {
      res.status(400).json({
        error: 'Unsupported file format. Please upload a PNG, JPEG, WebP image, PDF, TXT, or Markdown file.',
        code: 'INVALID_INPUT',
      });
      return;
    }

    if (!rawText && !file) {
      res.status(400).json({
        error: 'Paste your study notes or upload a photo/PDF before generating a quiz.',
        code: 'INVALID_INPUT',
      });
      return;
    }

    if (rawText && !file && rawText.length < 40) {
      res.status(422).json({
        error:
          'Please provide a bit more study material (at least a few sentences or ~40 characters) so questions stay grounded in your notes.',
        code: 'INSUFFICIENT_SOURCE',
      });
      return;
    }

    const config = validateConfig(req.body?.config);
    const result = await provider.generateQuiz({
      sourceText: rawText || undefined,
      file: file ?? undefined,
      config,
    });

    if (result.status === 'insufficient_source') {
      res.status(422).json({
        error:
          result.statusMessage ||
          'The provided material does not contain enough clear information to generate grounded questions.',
        code: 'INSUFFICIENT_SOURCE',
      });
      return;
    }

    res.json(result);
  } catch (error) {
    if (error instanceof AIProviderError) {
      res.status(error.status).json({ error: error.message, code: error.code });
      return;
    }
    res.status(500).json({
      error: 'An unexpected error occurred while generating your quiz.',
      code: 'PROVIDER_ERROR',
    });
  }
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

async function startServer() {
  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`QUIZLY server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start QUIZLY server:', err);
  process.exit(1);
});
