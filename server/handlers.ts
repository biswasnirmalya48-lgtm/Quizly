import type { IncomingMessage, ServerResponse } from 'http';
import { AIProviderError, createQuizProvider } from './aiProvider.ts';
import type { ProviderFileInput, ProviderQuizConfig } from './aiProvider.ts';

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

export const sharedQuizProvider = createQuizProvider();

export function validateFilePayload(raw: unknown): ProviderFileInput | null {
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
  if (!/^[A-Za-z0-9+/\r\n=]+$/.test(base64Data)) {
    return null;
  }

  return {
    name,
    mimeType,
    base64Data: base64Data.replace(/\s+/g, ''),
  };
}

export function validateConfig(raw: unknown): ProviderQuizConfig {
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

export interface ApiResult {
  status: number;
  body: Record<string, unknown>;
}

export function getHealthResult(): ApiResult {
  return {
    status: 200,
    body: {
      ok: true,
      provider: sharedQuizProvider.name,
      configured: Boolean(process.env.GEMINI_API_KEY?.trim()),
    },
  };
}

export async function runExtractRequest(body: Record<string, unknown>): Promise<ApiResult> {
  try {
    const file = validateFilePayload(body?.file);
    if (!file) {
      return {
        status: 400,
        body: {
          error: 'Please upload a valid PNG, JPEG, WebP image, or PDF document.',
          code: 'INVALID_INPUT',
        },
      };
    }

    const result = await sharedQuizProvider.extractTextFromFile(file);
    if (result.status === 'unreadable') {
      return {
        status: 422,
        body: {
          error:
            result.statusMessage ||
            'We could not read text reliably from this file. Try a sharper photo or a text-based PDF.',
          code: 'UNREADABLE_FILE',
        },
      };
    }

    return {
      status: 200,
      body: result as unknown as Record<string, unknown>,
    };
  } catch (error) {
    if (error instanceof AIProviderError) {
      return {
        status: error.status,
        body: { error: error.message, code: error.code },
      };
    }
    return {
      status: 500,
      body: {
        error: 'An unexpected error occurred while reading the file.',
        code: 'PROVIDER_ERROR',
      },
    };
  }
}

export async function runGenerateRequest(body: Record<string, unknown>): Promise<ApiResult> {
  try {
    const rawText = typeof body?.sourceText === 'string' ? body.sourceText.trim() : '';
    if (rawText.length > MAX_TEXT_LENGTH) {
      return {
        status: 413,
        body: {
          error: 'Notes are too long for a single session. Please trim to under 100,000 characters.',
          code: 'INVALID_INPUT',
        },
      };
    }

    const file = body?.file ? validateFilePayload(body.file) : null;
    if (body?.file && !file) {
      return {
        status: 400,
        body: {
          error:
            'Unsupported file format. Please upload a PNG, JPEG, WebP image, PDF, TXT, or Markdown file.',
          code: 'INVALID_INPUT',
        },
      };
    }

    if (!rawText && !file) {
      return {
        status: 400,
        body: {
          error: 'Paste your study notes or upload a photo/PDF before generating a quiz.',
          code: 'INVALID_INPUT',
        },
      };
    }

    if (rawText && !file && rawText.length < 40) {
      return {
        status: 422,
        body: {
          error:
            'Please provide a bit more study material (at least a few sentences or ~40 characters) so questions stay grounded in your notes.',
          code: 'INSUFFICIENT_SOURCE',
        },
      };
    }

    const config = validateConfig(body?.config);
    const result = await sharedQuizProvider.generateQuiz({
      sourceText: rawText || undefined,
      file: file ?? undefined,
      config,
    });

    if (result.status === 'insufficient_source') {
      return {
        status: 422,
        body: {
          error:
            result.statusMessage ||
            'The provided material does not contain enough clear information to generate grounded questions.',
          code: 'INSUFFICIENT_SOURCE',
        },
      };
    }

    return {
      status: 200,
      body: result as unknown as Record<string, unknown>,
    };
  } catch (error) {
    if (error instanceof AIProviderError) {
      return {
        status: error.status,
        body: { error: error.message, code: error.code },
      };
    }
    return {
      status: 500,
      body: {
        error: 'An unexpected error occurred while generating your quiz.',
        code: 'PROVIDER_ERROR',
      },
    };
  }
}

export async function readJsonBody(
  req: IncomingMessage & { body?: unknown },
): Promise<Record<string, unknown>> {
  if (req.body && typeof req.body === 'object' && !Buffer.isBuffer(req.body)) {
    return req.body as Record<string, unknown>;
  }
  if (typeof req.body === 'string' && req.body.trim()) {
    return JSON.parse(req.body) as Record<string, unknown>;
  }
  if (Buffer.isBuffer(req.body) && req.body.length > 0) {
    return JSON.parse(req.body.toString('utf8')) as Record<string, unknown>;
  }

  const chunks: Buffer[] = [];
  for await (const chunk of req) {
    chunks.push(typeof chunk === 'string' ? Buffer.from(chunk) : chunk);
  }
  const raw = Buffer.concat(chunks).toString('utf8').trim();
  if (!raw) return {};
  return JSON.parse(raw) as Record<string, unknown>;
}

export function sendJson(res: ServerResponse, status: number, body: Record<string, unknown>) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(body));
}
