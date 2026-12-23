import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildQuizSession,
  calculateAccuracy,
  checkAnswer,
  chunkSourceText,
  countWords,
  deduplicateQuestions,
  filterStudySets,
  formatDuration,
  getMistakeQuestions,
  shuffleItems,
  validateQuestionShape,
} from './quizLogic';
import type { QuizQuestion, StudySet } from '../types';

const sampleQuestions: QuizQuestion[] = [
  {
    id: 'q1',
    type: 'multiple_choice',
    prompt: 'Where does glycolysis take place?',
    options: ['Cytoplasm', 'Mitochondrial matrix', 'Nucleus', 'Golgi apparatus'],
    correctAnswer: 'Cytoplasm',
    explanation: 'Glycolysis breaks down glucose inside the cytoplasm.',
    hint: 'It does not require mitochondria.',
    sourceReference: 'Section 1',
    difficulty: 'easy',
    concept: 'Glycolysis',
  },
  {
    id: 'q2',
    type: 'true_false',
    prompt: 'Glycolysis requires oxygen to run.',
    options: ['True', 'False'],
    correctAnswer: 'False',
    explanation: 'Glycolysis is an anaerobic pathway.',
    hint: 'Think about fermentation.',
    sourceReference: 'Section 1',
    difficulty: 'easy',
    concept: 'Anaerobic respiration',
  },
  {
    id: 'q3',
    type: 'fill_in_blank',
    prompt: 'The main energy currency produced by cellular respiration is ____.',
    options: [],
    correctAnswer: 'ATP',
    explanation: 'Cells use adenosine triphosphate (ATP) for energy.',
    hint: 'Three-letter acronym.',
    sourceReference: 'Overview',
    difficulty: 'medium',
    concept: 'ATP',
  },
];

test('checkAnswer handles multiple choice, true/false, and fill-in-the-blank normalization', () => {
  assert.equal(checkAnswer(sampleQuestions[0], 'cytoplasm'), true);
  assert.equal(checkAnswer(sampleQuestions[0], 'Nucleus'), false);
  assert.equal(checkAnswer(sampleQuestions[1], 'false'), true);
  assert.equal(checkAnswer(sampleQuestions[1], 'True'), false);
  assert.equal(checkAnswer(sampleQuestions[2], '  atp. '), true);
  assert.equal(checkAnswer(sampleQuestions[2], 'the ATP'), true);
  assert.equal(checkAnswer(sampleQuestions[2], ''), false);
});

test('calculateAccuracy bounds values safely and handles zero totals', () => {
  assert.equal(calculateAccuracy(0, 0), 0);
  assert.equal(calculateAccuracy(3, 4), 75);
  assert.equal(calculateAccuracy(5, 4), 100);
  assert.equal(calculateAccuracy(-1, 4), 0);
});

test('formatDuration formats seconds and minutes cleanly', () => {
  assert.equal(formatDuration(0), '0s');
  assert.equal(formatDuration(45), '45s');
  assert.equal(formatDuration(65), '1m 05s');
  assert.equal(formatDuration(184.7), '3m 05s');
});

test('countWords accurately counts whitespace-separated tokens', () => {
  assert.equal(countWords(''), 0);
  assert.equal(countWords('   \n\t  '), 0);
  assert.equal(countWords('One   two\nthree.'), 3);
});

test('deduplicateQuestions removes duplicate normalized prompts', () => {
  const duped = [
    sampleQuestions[0],
    { ...sampleQuestions[0], id: 'q1-dup', prompt: '  where does glycolysis take place?! ' },
    sampleQuestions[1],
  ];
  const unique = deduplicateQuestions(duped);
  assert.equal(unique.length, 2);
  assert.equal(unique[0].id, 'q1');
  assert.equal(unique[1].id, 'q2');
});

test('getMistakeQuestions and buildQuizSession compute truthful metrics', () => {
  const studySet: StudySet = {
    id: 'set-1',
    title: 'Cellular Respiration',
    subject: 'Biology',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    sourceType: 'text',
    sourceExcerpt: 'Glycolysis happens in the cytoplasm.',
    difficulty: 'mixed',
    format: 'mixed',
    questions: sampleQuestions,
    flashcards: [],
    bookmarkedQuestionIds: ['q2'],
    revisionFlashcardIds: [],
  };
  const answers = [
    { questionId: 'q1', userAnswer: 'Cytoplasm', isCorrect: true },
    { questionId: 'q2', userAnswer: 'True', isCorrect: false },
    { questionId: 'q3', userAnswer: 'ATP', isCorrect: true },
  ];
  const mistakes = getMistakeQuestions(sampleQuestions, answers);
  assert.deepEqual(
    mistakes.map((m) => m.id),
    ['q2'],
  );

  const session = buildQuizSession({
    id: 'sess-1',
    studySet,
    mode: 'full',
    questions: sampleQuestions,
    answers,
    durationSeconds: 92,
    completedAt: '2026-01-02T00:00:00.000Z',
  });
  assert.equal(session.totalQuestions, 3);
  assert.equal(session.correctCount, 2);
  assert.equal(session.incorrectCount, 1);
  assert.equal(session.accuracy, 67);
});

test('filterStudySets filters by search query and category tab', () => {
  const sets: StudySet[] = [
    {
      id: '1',
      title: 'Cell Biology',
      subject: 'Biology',
      createdAt: '',
      updatedAt: '',
      sourceType: 'text',
      sourceExcerpt: '',
      difficulty: 'easy',
      format: 'multiple_choice',
      questions: [sampleQuestions[0]],
      flashcards: [],
      bookmarkedQuestionIds: ['q1'],
      revisionFlashcardIds: [],
      isSample: true,
    },
    {
      id: '2',
      title: 'Macroeconomics',
      subject: 'Economics',
      createdAt: '',
      updatedAt: '',
      sourceType: 'document',
      sourceExcerpt: '',
      difficulty: 'hard',
      format: 'mixed',
      questions: [],
      flashcards: [],
      bookmarkedQuestionIds: [],
      revisionFlashcardIds: [],
      isSample: false,
    },
  ];
  assert.equal(filterStudySets(sets, '', 'all').length, 2);
  assert.equal(filterStudySets(sets, '', 'saved').length, 1);
  assert.equal(filterStudySets(sets, '', 'sample').length, 1);
  assert.equal(filterStudySets(sets, '', 'bookmarked').length, 1);
  assert.equal(filterStudySets(sets, 'glycolysis', 'all').length, 1);
  assert.equal(filterStudySets(sets, 'physics', 'all').length, 0);
});

test('shuffleItems preserves elements without mutating source array', () => {
  const original = [1, 2, 3, 4, 5];
  const shuffled = shuffleItems(original, () => 0.1);
  assert.deepEqual(original, [1, 2, 3, 4, 5]);
  assert.equal(shuffled.length, 5);
  assert.deepEqual([...shuffled].sort(), [1, 2, 3, 4, 5]);
});

test('chunkSourceText splits long documents along paragraph boundaries', () => {
  const longText = ['Paragraph one.', 'Paragraph two.', 'Paragraph three.'].join('\n\n');
  const chunks = chunkSourceText(longText, 24);
  assert.ok(chunks.length >= 2);
  assert.ok(chunks.every((chunk) => chunk.length > 0));
});

test('validateQuestionShape enforces grounded option consistency', () => {
  assert.equal(validateQuestionShape(sampleQuestions[0]), true);
  assert.equal(
    validateQuestionShape({
      ...sampleQuestions[0],
      correctAnswer: 'Not In Options',
    }),
    false,
  );
  assert.equal(validateQuestionShape(sampleQuestions[1]), true);
  assert.equal(
    validateQuestionShape({
      ...sampleQuestions[1],
      correctAnswer: 'Maybe',
    }),
    false,
  );
  assert.equal(validateQuestionShape(sampleQuestions[2]), true);
});
