import type { AnswerRecord, Flashcard, QuizQuestion, QuizSession, StudySet } from '../types';

export function normalizeAnswerText(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/[.,!?;:"'()\[\]{}]/g, '')
    .replace(/\s+/g, ' ');
}

export function checkAnswer(question: QuizQuestion, userAnswer: string): boolean {
  const normalizedUser = normalizeAnswerText(userAnswer);
  const normalizedCorrect = normalizeAnswerText(question.correctAnswer);

  if (!normalizedUser || !normalizedCorrect) {
    return false;
  }

  if (question.type === 'fill_in_blank') {
    if (normalizedUser === normalizedCorrect) {
      return true;
    }
    // Allow matching with minor article omissions ("the mitochondria" vs "mitochondria")
    const stripArticle = (s: string) => s.replace(/^(a|an|the)\s+/, '');
    return stripArticle(normalizedUser) === stripArticle(normalizedCorrect);
  }

  return normalizedUser === normalizedCorrect;
}

export function calculateAccuracy(correctCount: number, totalCount: number): number {
  if (totalCount <= 0 || correctCount < 0) {
    return 0;
  }
  const boundedCorrect = Math.min(correctCount, totalCount);
  return Math.round((boundedCorrect / totalCount) * 100);
}

export function formatDuration(totalSeconds: number): string {
  const safeSeconds = Math.max(0, Math.round(totalSeconds));
  const minutes = Math.floor(safeSeconds / 60);
  const seconds = safeSeconds % 60;

  if (minutes === 0) {
    return `${seconds}s`;
  }
  return `${minutes}m ${seconds.toString().padStart(2, '0')}s`;
}

export function formatRelativeDate(isoDate: string): string {
  const timestamp = Date.parse(isoDate);
  if (Number.isNaN(timestamp)) {
    return 'Unknown date';
  }
  const diffMs = Date.now() - timestamp;
  const diffMins = Math.floor(diffMs / 60000);
  if (diffMins < 1) return 'Just now';
  if (diffMins < 60) return `${diffMins}m ago`;
  const diffHours = Math.floor(diffMins / 60);
  if (diffHours < 24) return `${diffHours}h ago`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays === 1) return 'Yesterday';
  if (diffDays < 7) return `${diffDays}d ago`;
  return new Date(timestamp).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
  });
}

export function countWords(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).filter(Boolean).length;
}

export function shuffleItems<T>(items: T[], randomFn: () => number = Math.random): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(randomFn() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function getMistakeQuestions(
  questions: QuizQuestion[],
  answers: AnswerRecord[],
): QuizQuestion[] {
  const incorrectIds = new Set(
    answers.filter((entry) => !entry.isCorrect).map((entry) => entry.questionId),
  );
  return questions.filter((q) => incorrectIds.has(q.id));
}

export function buildQuizSession(params: {
  id: string;
  studySet: StudySet;
  mode: QuizSession['mode'];
  questions: QuizQuestion[];
  answers: AnswerRecord[];
  durationSeconds: number;
  completedAt?: string;
}): QuizSession {
  const totalQuestions = params.questions.length;
  const correctCount = params.answers.filter((a) => a.isCorrect).length;
  const incorrectCount = Math.max(0, totalQuestions - correctCount);
  const accuracy = calculateAccuracy(correctCount, totalQuestions);

  return {
    id: params.id,
    studySetId: params.studySet.id,
    studySetTitle: params.studySet.title,
    subject: params.studySet.subject,
    mode: params.mode,
    questionIds: params.questions.map((q) => q.id),
    answers: params.answers,
    totalQuestions,
    correctCount,
    incorrectCount,
    accuracy,
    durationSeconds: Math.max(0, Math.round(params.durationSeconds)),
    completedAt: params.completedAt ?? new Date().toISOString(),
  };
}

export function deduplicateQuestions(questions: QuizQuestion[]): QuizQuestion[] {
  const seenPrompts = new Set<string>();
  const result: QuizQuestion[] = [];

  for (const question of questions) {
    const key = normalizeAnswerText(question.prompt);
    if (!key || seenPrompts.has(key)) {
      continue;
    }
    seenPrompts.add(key);
    result.push(question);
  }

  return result;
}

export function filterStudySets(
  studySets: StudySet[],
  query: string,
  filter: 'all' | 'saved' | 'bookmarked' | 'sample',
): StudySet[] {
  const q = query.trim().toLowerCase();
  return studySets.filter((set) => {
    if (filter === 'saved' && set.isSample) return false;
    if (filter === 'sample' && !set.isSample) return false;
    if (filter === 'bookmarked' && set.bookmarkedQuestionIds.length === 0) return false;

    if (!q) return true;
    return (
      set.title.toLowerCase().includes(q) ||
      set.subject.toLowerCase().includes(q) ||
      set.questions.some((item) => item.prompt.toLowerCase().includes(q))
    );
  });
}

export function deriveFlashcardsFromQuestions(questions: QuizQuestion[]): Flashcard[] {
  return questions.map((question) => ({
    id: `fc-${question.id}`,
    front: question.concept ? `${question.concept}: ${question.prompt}` : question.prompt,
    back: question.correctAnswer,
    explanation: question.explanation,
    sourceReference: question.sourceReference,
    needsRevision: false,
  }));
}

export function chunkSourceText(text: string, maxChunkChars = 12000): string[] {
  const cleaned = text.trim();
  if (cleaned.length <= maxChunkChars) {
    return cleaned ? [cleaned] : [];
  }

  const paragraphs = cleaned.split(/\n{2,}/);
  const chunks: string[] = [];
  let current = '';

  for (const paragraph of paragraphs) {
    if (current && current.length + paragraph.length + 2 > maxChunkChars) {
      chunks.push(current.trim());
      current = paragraph;
    } else {
      current = current ? `${current}\n\n${paragraph}` : paragraph;
    }
  }

  if (current.trim()) {
    chunks.push(current.trim());
  }

  return chunks;
}

export function validateQuestionShape(candidate: unknown): candidate is QuizQuestion {
  if (!candidate || typeof candidate !== 'object') return false;
  const q = candidate as Partial<QuizQuestion>;
  if (!q.id || typeof q.prompt !== 'string' || !q.prompt.trim()) return false;
  if (typeof q.correctAnswer !== 'string' || !q.correctAnswer.trim()) return false;
  if (typeof q.explanation !== 'string' || !q.explanation.trim()) return false;
  if (!['multiple_choice', 'true_false', 'fill_in_blank'].includes(q.type ?? '')) return false;

  if (q.type === 'multiple_choice') {
    if (!Array.isArray(q.options) || q.options.length < 2) return false;
    const normalizedCorrect = normalizeAnswerText(q.correctAnswer);
    const hasMatch = q.options.some((opt) => normalizeAnswerText(opt) === normalizedCorrect);
    if (!hasMatch) return false;
  }

  if (q.type === 'true_false') {
    const normalizedCorrect = normalizeAnswerText(q.correctAnswer);
    if (normalizedCorrect !== 'true' && normalizedCorrect !== 'false') return false;
  }

  return true;
}

export function formatDifficultyLabel(difficulty: string): string {
  switch (difficulty) {
    case 'easy':
      return 'Easy';
    case 'medium':
      return 'Medium';
    case 'hard':
      return 'Hard';
    case 'mixed':
      return 'Mixed';
    default:
      return difficulty;
  }
}

export function formatTypeLabel(format: string): string {
  switch (format) {
    case 'multiple_choice':
      return 'Multiple choice';
    case 'true_false':
      return 'True / False';
    case 'fill_in_blank':
      return 'Fill in the blank';
    case 'mixed':
      return 'Mixed formats';
    default:
      return format;
  }
}
