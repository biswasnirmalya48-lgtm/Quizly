import { GoogleGenAI } from '@google/genai';

export interface ProviderFileInput {
  name: string;
  mimeType: string;
  base64Data: string;
}

export interface ProviderQuizConfig {
  questionCount: number;
  difficulty: 'easy' | 'medium' | 'hard' | 'mixed';
  format: 'multiple_choice' | 'true_false' | 'fill_in_blank' | 'mixed';
  subject?: string;
}

export interface GeneratedQuestionDTO {
  type: 'multiple_choice' | 'true_false' | 'fill_in_blank';
  prompt: string;
  options: string[];
  correctAnswer: string;
  explanation: string;
  hint: string;
  sourceReference: string;
  difficulty: 'easy' | 'medium' | 'hard';
  concept: string;
}

export interface GeneratedFlashcardDTO {
  front: string;
  back: string;
  explanation: string;
  sourceReference: string;
}

export interface GeneratedQuizDTO {
  status: 'ok' | 'insufficient_source';
  statusMessage?: string;
  title: string;
  subject: string;
  sourceExcerpt: string;
  questions: GeneratedQuestionDTO[];
  flashcards: GeneratedFlashcardDTO[];
}

export interface ExtractedSourceDTO {
  status: 'ok' | 'unreadable';
  statusMessage?: string;
  extractedText: string;
  summaryTitle: string;
}

export interface QuizLLMProvider {
  readonly name: string;
  extractTextFromFile(file: ProviderFileInput): Promise<ExtractedSourceDTO>;
  generateQuiz(input: {
    sourceText?: string;
    file?: ProviderFileInput;
    config: ProviderQuizConfig;
  }): Promise<GeneratedQuizDTO>;
}

export class AIProviderError extends Error {
  readonly code:
    | 'INVALID_INPUT'
    | 'INSUFFICIENT_SOURCE'
    | 'UNREADABLE_FILE'
    | 'API_KEY_MISSING'
    | 'RATE_LIMITED'
    | 'PROVIDER_ERROR';
  readonly status: number;

  constructor(
    message: string,
    code:
      | 'INVALID_INPUT'
      | 'INSUFFICIENT_SOURCE'
      | 'UNREADABLE_FILE'
      | 'API_KEY_MISSING'
      | 'RATE_LIMITED'
      | 'PROVIDER_ERROR',
    status = 500,
  ) {
    super(message);
    this.name = 'AIProviderError';
    this.code = code;
    this.status = status;
  }
}

const DEFAULT_MODEL = 'gemini-3.5-flash-lite';
const REQUEST_TIMEOUT_MS = 40_000;

function isTransientError(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;
  const status = (error as { status?: number }).status;
  const message = String((error as { message?: string }).message ?? '').toLowerCase();
  return (
    status === 429 ||
    status === 503 ||
    message.includes('rate limit') ||
    message.includes('temporarily unavailable') ||
    message.includes('overloaded')
  );
}

async function withRetry<T>(fn: () => Promise<T>, maxRetries = 1): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt <= maxRetries; attempt += 1) {
    try {
      return await fn();
    } catch (error) {
      lastError = error;
      if (attempt < maxRetries && isTransientError(error)) {
        const delayMs = 300 * 2 ** attempt;
        await new Promise((resolve) => setTimeout(resolve, delayMs));
        continue;
      }
      break;
    }
  }
  throw lastError;
}

function mapProviderError(error: unknown): AIProviderError {
  if (error instanceof AIProviderError) return error;

  const status = typeof (error as { status?: number })?.status === 'number'
    ? (error as { status: number }).status
    : 500;
  const rawMessage = error instanceof Error ? error.message : String(error ?? 'Unknown error');
  const lower = rawMessage.toLowerCase();

  if (status === 429 || lower.includes('resource_exhausted') || lower.includes('quota')) {
    return new AIProviderError(
      'The AI service is temporarily rate-limited or out of quota. Wait a moment and try again, or check the billing tier in Settings > Secrets.',
      'RATE_LIMITED',
      429,
    );
  }

  if (
    status === 403 ||
    lower.includes('api_key_invalid') ||
    lower.includes('permission_denied') ||
    lower.includes('api key not valid')
  ) {
    return new AIProviderError(
      'The Gemini API key appears invalid or lacks permission. Please verify GEMINI_API_KEY in Settings > Secrets.',
      'API_KEY_MISSING',
      401,
    );
  }

  if (
    lower.includes('timeout') ||
    lower.includes('timed out') ||
    lower.includes('aborted') ||
    lower.includes('abort')
  ) {
    return new AIProviderError(
      'The AI service took too long to respond. Try fewer questions or shorter notes and try again.',
      'PROVIDER_ERROR',
      504,
    );
  }

  return new AIProviderError(
    `Could not complete the request with the AI provider: ${rawMessage.slice(0, 220)}`,
    'PROVIDER_ERROR',
    status >= 400 && status < 600 ? status : 502,
  );
}

function normalizeString(value: unknown, fallback = ''): string {
  return typeof value === 'string' ? value.trim() : fallback;
}

function chunkTextForContext(text: string, maxChars = 16000): string {
  const trimmed = text.trim();
  if (trimmed.length <= maxChars) return trimmed;
  // Keep beginning, middle, and ending sections so large documents preserve broad coverage
  const slice = Math.floor(maxChars / 3);
  const midStart = Math.floor((trimmed.length - slice) / 2);
  return [
    trimmed.slice(0, slice),
    '\n\n[...middle section excerpt...]\n\n',
    trimmed.slice(midStart, midStart + slice),
    '\n\n[...final section excerpt...]\n\n',
    trimmed.slice(trimmed.length - slice),
  ].join('');
}

function getFileContentBlock(file: ProviderFileInput) {
  if (file.mimeType === 'application/pdf') {
    return {
      type: 'document' as const,
      mime_type: 'application/pdf',
      data: file.base64Data,
    };
  }
  return {
    type: 'image' as const,
    mime_type: file.mimeType,
    data: file.base64Data,
  };
}

function sanitizeQuestions(rawQuestions: unknown[]): GeneratedQuestionDTO[] {
  const seenPrompts = new Set<string>();
  const questions: GeneratedQuestionDTO[] = [];

  for (const item of rawQuestions) {
    if (!item || typeof item !== 'object') continue;
    const q = item as Record<string, unknown>;
    const rawType = normalizeString(q.type, 'multiple_choice');
    const type: GeneratedQuestionDTO['type'] =
      rawType === 'true_false' || rawType === 'fill_in_blank' ? rawType : 'multiple_choice';

    const prompt = normalizeString(q.prompt);
    const correctAnswer = normalizeString(q.correctAnswer);
    const explanation = normalizeString(q.explanation);
    const hint = normalizeString(q.hint, 'Re-read the referenced section in your source notes.');
    const sourceReference = normalizeString(q.sourceReference, 'Source notes');
    const concept = normalizeString(q.concept, 'Key concept');
    const rawDifficulty = normalizeString(q.difficulty, 'medium');
    const difficulty: GeneratedQuestionDTO['difficulty'] =
      rawDifficulty === 'easy' || rawDifficulty === 'hard' ? rawDifficulty : 'medium';

    if (!prompt || !correctAnswer || !explanation) continue;

    const dedupeKey = prompt.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
    if (!dedupeKey || seenPrompts.has(dedupeKey)) continue;

    let options: string[] = Array.isArray(q.options)
      ? q.options
          .map((opt) => normalizeString(opt))
          .filter(Boolean)
      : [];

    if (type === 'true_false') {
      options = ['True', 'False'];
      const normalized = correctAnswer.toLowerCase();
      if (normalized !== 'true' && normalized !== 'false') {
        continue;
      }
      const canonical = normalized === 'true' ? 'True' : 'False';
      seenPrompts.add(dedupeKey);
      questions.push({
        type,
        prompt,
        options,
        correctAnswer: canonical,
        explanation,
        hint,
        sourceReference,
        difficulty,
        concept,
      });
      continue;
    }

    if (type === 'multiple_choice') {
      const uniqueOptions: string[] = [];
      const optionKeys = new Set<string>();
      for (const opt of options) {
        const key = opt.toLowerCase();
        if (!optionKeys.has(key)) {
          optionKeys.add(key);
          uniqueOptions.push(opt);
        }
      }
      if (!optionKeys.has(correctAnswer.toLowerCase())) {
        uniqueOptions.unshift(correctAnswer);
      }
      if (uniqueOptions.length < 3) {
        continue;
      }
      options = uniqueOptions.slice(0, 4);
    } else {
      options = [];
    }

    seenPrompts.add(dedupeKey);
    questions.push({
      type,
      prompt,
      options,
      correctAnswer,
      explanation,
      hint,
      sourceReference,
      difficulty,
      concept,
    });
  }

  return questions;
}

function sanitizeGeneratedQuiz(raw: unknown): GeneratedQuizDTO {
  if (!raw || typeof raw !== 'object') {
    throw new AIProviderError(
      'The AI provider returned an unreadable response structure. Please try again.',
      'PROVIDER_ERROR',
      502,
    );
  }

  const obj = raw as Record<string, unknown>;
  const status = obj.status === 'insufficient_source' ? 'insufficient_source' : 'ok';
  const statusMessage = normalizeString(obj.statusMessage);
  const title = normalizeString(obj.title, 'Untitled Study Set');
  const subject = normalizeString(obj.subject, 'General Studies');
  const sourceExcerpt = normalizeString(obj.sourceExcerpt);

  if (status === 'insufficient_source') {
    return {
      status,
      statusMessage:
        statusMessage ||
        'The supplied material does not contain enough readable facts to write grounded quiz questions.',
      title,
      subject,
      sourceExcerpt,
      questions: [],
      flashcards: [],
    };
  }

  const rawQuestions = Array.isArray(obj.questions) ? obj.questions : [];
  const questions = sanitizeQuestions(rawQuestions);

  if (questions.length === 0) {
    throw new AIProviderError(
      'No valid grounded questions could be generated from this source. Try adding a bit more detail or using clearer notes.',
      'INSUFFICIENT_SOURCE',
      422,
    );
  }

  const rawFlashcards = Array.isArray(obj.flashcards) ? obj.flashcards : [];
  const flashcards: GeneratedFlashcardDTO[] = rawFlashcards
    .map((item) => {
      if (!item || typeof item !== 'object') return null;
      const fc = item as Record<string, unknown>;
      const front = normalizeString(fc.front);
      const back = normalizeString(fc.back);
      if (!front || !back) return null;
      return {
        front,
        back,
        explanation: normalizeString(fc.explanation, 'Key takeaway from your notes.'),
        sourceReference: normalizeString(fc.sourceReference, 'Source notes'),
      };
    })
    .filter((entry): entry is GeneratedFlashcardDTO => entry !== null);

  return {
    status: 'ok',
    title,
    subject,
    sourceExcerpt: sourceExcerpt || 'Source content processed for quiz generation.',
    questions,
    flashcards,
  };
}

const QUIZ_RESPONSE_SCHEMA = {
  type: 'object',
  properties: {
    status: { type: 'string', enum: ['ok', 'insufficient_source'] },
    statusMessage: { type: 'string' },
    title: { type: 'string' },
    subject: { type: 'string' },
    sourceExcerpt: { type: 'string' },
    questions: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          type: { type: 'string', enum: ['multiple_choice', 'true_false', 'fill_in_blank'] },
          prompt: { type: 'string' },
          options: { type: 'array', items: { type: 'string' } },
          correctAnswer: { type: 'string' },
          explanation: { type: 'string' },
          hint: { type: 'string' },
          sourceReference: { type: 'string' },
          difficulty: { type: 'string', enum: ['easy', 'medium', 'hard'] },
          concept: { type: 'string' },
        },
        required: [
          'type',
          'prompt',
          'options',
          'correctAnswer',
          'explanation',
          'hint',
          'sourceReference',
          'difficulty',
          'concept',
        ],
      },
    },
  },
  required: ['status', 'title', 'subject', 'sourceExcerpt', 'questions'],
} as const;

export class GeminiQuizProvider implements QuizLLMProvider {
  readonly name = 'gemini';
  private cachedClient: GoogleGenAI | null = null;
  private cachedApiKey = '';

  private getClient(): GoogleGenAI {
    const apiKey = process.env.GEMINI_API_KEY?.trim() ?? '';
    if (!apiKey) {
      throw new AIProviderError(
        'Gemini API key is not configured yet. Please set GEMINI_API_KEY in Settings > Secrets to generate quizzes from your notes.',
        'API_KEY_MISSING',
        503,
      );
    }

    if (this.cachedClient && this.cachedApiKey === apiKey) {
      return this.cachedClient;
    }

    this.cachedClient = new GoogleGenAI({
      apiKey,
      httpOptions: {
        timeout: REQUEST_TIMEOUT_MS,
        headers: { 'User-Agent': 'aistudio-build' },
      },
    });
    this.cachedApiKey = apiKey;
    return this.cachedClient;
  }

  async extractTextFromFile(file: ProviderFileInput): Promise<ExtractedSourceDTO> {
    const ai = this.getClient();

    const prompt = [
      'Transcribe all readable study text, headings, definitions, lists, and formulas accurately.',
      'Never invent text or pretend to read blurry/blank content.',
      'If unreadable or blank, set status="unreadable" and explain why in statusMessage.',
    ].join('\n');

    try {
      const interaction = await withRetry(() =>
        ai.interactions.create({
          model: DEFAULT_MODEL,
          store: false,
          generation_config: {
            thinking_level: 'minimal',
          },
          system_instruction:
            'Fast, accurate academic OCR assistant. Never fabricate text not visible in the document.',
          input: [
            getFileContentBlock(file),
            {
              type: 'text',
              text: prompt,
            },
          ],
          response_format: {
            type: 'text',
            mime_type: 'application/json',
            schema: {
              type: 'object',
              properties: {
                status: { type: 'string', enum: ['ok', 'unreadable'] },
                statusMessage: { type: 'string' },
                extractedText: { type: 'string' },
                summaryTitle: { type: 'string' },
              },
              required: ['status', 'extractedText', 'summaryTitle'],
            },
          },
        }),
      );

      const text = interaction.output_text?.trim();
      if (!text) {
        throw new AIProviderError(
          'The AI provider returned an empty response while reading the file.',
          'PROVIDER_ERROR',
          502,
        );
      }

      const parsed = JSON.parse(text) as Record<string, unknown>;
      const status = parsed.status === 'unreadable' ? 'unreadable' : 'ok';
      const extractedText = normalizeString(parsed.extractedText);

      if (status === 'unreadable' || extractedText.length < 15) {
        return {
          status: 'unreadable',
          statusMessage:
            normalizeString(parsed.statusMessage) ||
            'This file could not be read reliably. Try uploading a sharper, well-lit photo or a text-based PDF.',
          extractedText: '',
          summaryTitle: normalizeString(parsed.summaryTitle, file.name),
        };
      }

      return {
        status: 'ok',
        extractedText,
        summaryTitle: normalizeString(parsed.summaryTitle, file.name.replace(/\.[^.]+$/, '')),
      };
    } catch (error) {
      throw mapProviderError(error);
    }
  }

  private async runQuizCall(input: {
    sourceText?: string;
    file?: ProviderFileInput;
    config: ProviderQuizConfig;
    focusHint?: string;
  }): Promise<GeneratedQuizDTO> {
    const ai = this.getClient();
    const { config } = input;
    const preparedText = input.sourceText ? chunkTextForContext(input.sourceText) : '';

    const formatInstruction =
      config.format === 'multiple_choice'
        ? 'All "multiple_choice" with 4 distinct plausible options; correctAnswer matches one verbatim.'
        : config.format === 'true_false'
          ? 'All "true_false" with options ["True", "False"] and correctAnswer "True" or "False".'
          : config.format === 'fill_in_blank'
            ? 'All "fill_in_blank" with "____" in prompt, options [], concise 1-3 word correctAnswer.'
            : 'Mix "multiple_choice" (4 options), "true_false" (["True","False"]), and "fill_in_blank" ("____", options []).';

    const difficultyInstruction =
      config.difficulty === 'mixed'
        ? 'Mix easy, medium, and hard difficulty.'
        : `Calibrate all questions to "${config.difficulty}".`;

    const subjectLine = config.subject?.trim()
      ? `Subject: "${config.subject.trim()}".`
      : 'Infer a concise 1-3 word subject.';

    const prompt = [
      `Write ${config.questionCount} distinct quiz questions STRICTLY from the source below.`,
      subjectLine,
      formatInstruction,
      difficultyInstruction,
      input.focusHint ?? '',
      'Rules: stay 100% grounded (no outside facts), no duplicates, keep explanation/hint crisp (1 short sentence each), include short sourceReference, short 3-7 word title, 1-sentence sourceExcerpt.',
      'If source lacks enough facts or is unreadable, set status="insufficient_source" with a short statusMessage.',
      preparedText ? `\n--- SOURCE ---\n${preparedText}\n--- END ---` : '',
    ]
      .filter(Boolean)
      .join('\n');

    const contentBlocks = input.file
      ? [getFileContentBlock(input.file), { type: 'text' as const, text: prompt }]
      : prompt;

    const thinkingLevel = config.difficulty === 'hard' ? 'low' : 'minimal';

    const interaction = await withRetry(() =>
      ai.interactions.create({
        model: DEFAULT_MODEL,
        store: false,
        generation_config: {
          thinking_level: thinkingLevel,
        },
        system_instruction:
          'Fast, precise educator creating grounded quiz JSON from student notes. Never invent facts. Keep wording concise and crystal clear.',
        input: contentBlocks,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: QUIZ_RESPONSE_SCHEMA,
        },
      }),
    );

    const text = interaction.output_text?.trim();
    if (!text) {
      throw new AIProviderError(
        'The AI provider returned an empty response. Please try again.',
        'PROVIDER_ERROR',
        502,
      );
    }

    const parsed = JSON.parse(text);
    return sanitizeGeneratedQuiz(parsed);
  }

  async generateQuiz(input: {
    sourceText?: string;
    file?: ProviderFileInput;
    config: ProviderQuizConfig;
  }): Promise<GeneratedQuizDTO> {
    try {
      return await this.runQuizCall(input);
    } catch (error) {
      throw mapProviderError(error);
    }
  }
}

export function createQuizProvider(): QuizLLMProvider {
  // Replaceable provider factory; additional providers can be selected via env here.
  return new GeminiQuizProvider();
}
