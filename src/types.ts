export type Difficulty = 'easy' | 'medium' | 'hard' | 'mixed';

export type QuestionFormat = 'multiple_choice' | 'true_false' | 'fill_in_blank' | 'mixed';

export type InputMethod = 'text' | 'image' | 'document';

export type AppView =
  | 'home'
  | 'create'
  | 'generating'
  | 'quiz'
  | 'results'
  | 'flashcards'
  | 'library'
  | 'bookmarks';

export interface QuizQuestion {
  id: string;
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

export interface Flashcard {
  id: string;
  front: string;
  back: string;
  explanation: string;
  sourceReference: string;
  needsRevision: boolean;
}

export interface QuizConfig {
  questionCount: number;
  difficulty: Difficulty;
  format: QuestionFormat;
  subject: string;
}

export interface StudySet {
  id: string;
  title: string;
  subject: string;
  createdAt: string;
  updatedAt: string;
  sourceType: InputMethod;
  sourceName?: string;
  sourceExcerpt: string;
  difficulty: Difficulty;
  format: QuestionFormat;
  questions: QuizQuestion[];
  flashcards: Flashcard[];
  bookmarkedQuestionIds: string[];
  revisionFlashcardIds: string[];
  isSample?: boolean;
  lastAttempt?: {
    accuracy: number;
    correct: number;
    total: number;
    completedAt: string;
    durationSeconds: number;
  };
}

export interface AnswerRecord {
  questionId: string;
  userAnswer: string;
  isCorrect: boolean;
}

export interface QuizSession {
  id: string;
  studySetId: string;
  studySetTitle: string;
  subject: string;
  mode: 'full' | 'mistakes' | 'bookmarks';
  questionIds: string[];
  answers: AnswerRecord[];
  totalQuestions: number;
  correctCount: number;
  incorrectCount: number;
  accuracy: number;
  durationSeconds: number;
  completedAt: string;
}

export interface UploadedFilePayload {
  name: string;
  mimeType: string;
  base64Data: string;
  sizeBytes: number;
}

export interface GenerateQuizRequest {
  sourceText?: string;
  file?: UploadedFilePayload;
  config: QuizConfig;
}

export interface ApiErrorPayload {
  error: string;
  code:
    | 'INVALID_INPUT'
    | 'INSUFFICIENT_SOURCE'
    | 'UNREADABLE_FILE'
    | 'API_KEY_MISSING'
    | 'RATE_LIMITED'
    | 'PROVIDER_ERROR';
  details?: string;
}
