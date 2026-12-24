import type {
  ApiErrorPayload,
  GenerateQuizRequest,
  QuizQuestion,
  StudySet,
  UploadedFilePayload,
} from '../types';
import { deduplicateQuestions, deriveFlashcardsFromQuestions } from './quizLogic';

export class ClientApiError extends Error {
  readonly code: ApiErrorPayload['code'];

  constructor(message: string, code: ApiErrorPayload['code']) {
    super(message);
    this.name = 'ClientApiError';
    this.code = code;
  }
}

export interface ExtractResponse {
  status: 'ok';
  extractedText: string;
  summaryTitle: string;
}

interface RawGenerateResponse {
  status: 'ok';
  title: string;
  subject: string;
  sourceExcerpt: string;
  questions: Array<{
    type: QuizQuestion['type'];
    prompt: string;
    options: string[];
    correctAnswer: string;
    explanation: string;
    hint: string;
    sourceReference: string;
    difficulty: QuizQuestion['difficulty'];
    concept: string;
  }>;
  flashcards: Array<{
    front: string;
    back: string;
    explanation: string;
    sourceReference: string;
  }>;
}

export const SUPPORTED_IMAGE_TYPES = new Set(['image/png', 'image/jpeg', 'image/webp']);
export const SUPPORTED_DOC_TYPES = new Set([
  'application/pdf',
  'text/plain',
  'text/markdown',
]);
export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024; // 10 MB

async function compressImageIfNeeded(file: File): Promise<{
  base64Data: string;
  mimeType: string;
  sizeBytes: number;
} | null> {
  if (!SUPPORTED_IMAGE_TYPES.has(file.type)) return null;
  if (file.size <= 450 * 1024) return null;

  return new Promise((resolve) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      try {
        const maxEdge = 1600;
        const largest = Math.max(img.naturalWidth, img.naturalHeight);
        const scale = largest > maxEdge ? maxEdge / largest : 1;
        const targetW = Math.max(1, Math.round(img.naturalWidth * scale));
        const targetH = Math.max(1, Math.round(img.naturalHeight * scale));

        const canvas = document.createElement('canvas');
        canvas.width = targetW;
        canvas.height = targetH;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(null);
          return;
        }
        ctx.drawImage(img, 0, 0, targetW, targetH);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.82);
        const commaIndex = dataUrl.indexOf(',');
        const base64Data = commaIndex >= 0 ? dataUrl.slice(commaIndex + 1) : '';
        if (!base64Data) {
          resolve(null);
          return;
        }
        const approxBytes = Math.round((base64Data.length * 3) / 4);
        if (approxBytes >= file.size) {
          resolve(null);
          return;
        }
        resolve({
          base64Data,
          mimeType: 'image/jpeg',
          sizeBytes: approxBytes,
        });
      } catch {
        resolve(null);
      } finally {
        URL.revokeObjectURL(objectUrl);
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(null);
    };
    img.src = objectUrl;
  });
}

export async function readFileAsBase64(file: File): Promise<UploadedFilePayload> {
  const compressed = await compressImageIfNeeded(file);
  if (compressed) {
    return {
      name: file.name,
      mimeType: compressed.mimeType,
      base64Data: compressed.base64Data,
      sizeBytes: compressed.sizeBytes,
    };
  }

  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const commaIndex = result.indexOf(',');
      const base64Data = commaIndex >= 0 ? result.slice(commaIndex + 1) : result;
      if (!base64Data) {
        reject(new Error('Could not read the selected file.'));
        return;
      }
      resolve({
        name: file.name,
        mimeType: file.type || 'application/octet-stream',
        base64Data,
        sizeBytes: file.size,
      });
    };
    reader.onerror = () => reject(new Error('Failed to read the selected file.'));
    reader.readAsDataURL(file);
  });
}

export function readTextFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      resolve(typeof reader.result === 'string' ? reader.result : '');
    };
    reader.onerror = () => reject(new Error('Failed to read text document.'));
    reader.readAsText(file);
  });
}

function getFallbackErrorMessage(status: number, action: 'extract' | 'generate'): string {
  if (status === 413) {
    return 'This file is too large to upload (limit is ~4 MB on serverless hosting). Try a smaller photo or shorter PDF.';
  }
  if (status === 504) {
    return 'The request timed out on the server. Try fewer questions or shorter notes.';
  }
  if (status === 404) {
    return 'The quiz API endpoint was not found on this deployment. Redeploy after ensuring the api/ routes are included.';
  }
  return action === 'extract'
    ? 'Could not extract readable text from this file.'
    : 'Could not generate quiz right now. Please try again.';
}

export async function extractTextFromUploadedFile(
  file: UploadedFilePayload,
): Promise<ExtractResponse> {
  let response: Response;
  try {
    response = await fetch('/api/quiz/extract', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ file }),
    });
  } catch {
    throw new ClientApiError(
      'Network error while reading your file. Check your connection and try again.',
      'PROVIDER_ERROR',
    );
  }

  const payload = (await response.json().catch(() => null)) as
    | ExtractResponse
    | ApiErrorPayload
    | null;

  if (!response.ok || !payload || 'error' in payload) {
    const err = payload as ApiErrorPayload | null;
    throw new ClientApiError(
      err?.error || getFallbackErrorMessage(response.status, 'extract'),
      err?.code || 'PROVIDER_ERROR',
    );
  }

  return payload;
}

export async function requestQuizGeneration(
  request: GenerateQuizRequest,
  sourceType: StudySet['sourceType'],
  sourceName?: string,
): Promise<StudySet> {
  let response: Response;
  try {
    response = await fetch('/api/quiz/generate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(request),
    });
  } catch {
    throw new ClientApiError(
      'Could not reach the quiz server. Check your connection and try again.',
      'PROVIDER_ERROR',
    );
  }

  const payload = (await response.json().catch(() => null)) as
    | RawGenerateResponse
    | ApiErrorPayload
    | null;

  if (!response.ok || !payload || 'error' in payload) {
    const err = payload as ApiErrorPayload | null;
    throw new ClientApiError(
      err?.error || getFallbackErrorMessage(response.status, 'generate'),
      err?.code || 'PROVIDER_ERROR',
    );
  }

  const now = new Date().toISOString();
  const setId = `set-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

  const questionsWithIds: QuizQuestion[] = deduplicateQuestions(
    payload.questions.map((q, index) => ({
      ...q,
      id: `${setId}-q${index + 1}`,
    })),
  );

  const flashcards =
    payload.flashcards && payload.flashcards.length > 0
      ? payload.flashcards.map((fc, index) => ({
          id: `${setId}-fc${index + 1}`,
          front: fc.front,
          back: fc.back,
          explanation: fc.explanation,
          sourceReference: fc.sourceReference,
          needsRevision: false,
        }))
      : deriveFlashcardsFromQuestions(questionsWithIds);

  return {
    id: setId,
    title: payload.title || 'Untitled Study Set',
    subject: request.config.subject.trim() || payload.subject || 'General Studies',
    createdAt: now,
    updatedAt: now,
    sourceType,
    sourceName,
    sourceExcerpt: payload.sourceExcerpt,
    difficulty: request.config.difficulty,
    format: request.config.format,
    questions: questionsWithIds,
    flashcards,
    bookmarkedQuestionIds: [],
    revisionFlashcardIds: [],
    isSample: false,
  };
}
