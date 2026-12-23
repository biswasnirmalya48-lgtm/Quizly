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

export function readFileAsBase64(file: File): Promise<UploadedFilePayload> {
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

export async function extractTextFromUploadedFile(
  file: UploadedFilePayload,
): Promise<ExtractResponse> {
  const response = await fetch('/api/quiz/extract', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ file }),
  });

  const payload = (await response.json().catch(() => null)) as
    | ExtractResponse
    | ApiErrorPayload
    | null;

  if (!response.ok || !payload || 'error' in payload) {
    const err = payload as ApiErrorPayload | null;
    throw new ClientApiError(
      err?.error || 'Could not extract readable text from this file.',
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
  const response = await fetch('/api/quiz/generate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(request),
  });

  const payload = (await response.json().catch(() => null)) as
    | RawGenerateResponse
    | ApiErrorPayload
    | null;

  if (!response.ok || !payload || 'error' in payload) {
    const err = payload as ApiErrorPayload | null;
    throw new ClientApiError(
      err?.error || 'Could not generate quiz right now. Please try again.',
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
