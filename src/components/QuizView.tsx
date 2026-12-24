import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  CheckCircle2,
  Lightbulb,
  XCircle,
} from 'lucide-react';
import type { AnswerRecord, QuizQuestion, StudySet } from '../types';
import {
  checkAnswer,
  formatDifficultyLabel,
  formatTypeLabel,
  normalizeAnswerText,
} from '../utils/quizLogic';
import { CelebrationBurst } from './CelebrationBurst';

interface QuizViewProps {
  studySet: StudySet;
  questions: QuizQuestion[];
  mode: 'full' | 'mistakes' | 'bookmarks';
  onToggleBookmark: (studySetId: string, questionId: string) => void;
  onComplete: (answers: AnswerRecord[], durationSeconds: number) => void;
  onExit: () => void;
  onSwitchToFlashcards: () => void;
}

const OPTION_KEYS = ['A', 'B', 'C', 'D'];

export function QuizView({
  studySet,
  questions,
  mode,
  onToggleBookmark,
  onComplete,
  onExit,
  onSwitchToFlashcards,
}: QuizViewProps) {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [slideDir, setSlideDir] = useState<'next' | 'prev'>('next');
  const [answersById, setAnswersById] = useState<Record<string, AnswerRecord>>({});
  const [fillInput, setFillInput] = useState('');
  const [hintOpen, setHintOpen] = useState(false);
  const [bookmarkBump, setBookmarkBump] = useState(0);
  const [burstKey, setBurstKey] = useState<string | null>(null);
  const startedAtRef = useRef<number>(Date.now());

  const currentQuestion = questions[currentIndex];
  const currentRecord = currentQuestion ? answersById[currentQuestion.id] : undefined;
  const answeredCount = useMemo(() => Object.keys(answersById).length, [answersById]);
  const isLastQuestion = currentIndex === questions.length - 1;
  const isBookmarked = currentQuestion
    ? studySet.bookmarkedQuestionIds.includes(currentQuestion.id)
    : false;

  useEffect(() => {
    setHintOpen(false);
    setFillInput(currentRecord?.userAnswer ?? '');
  }, [currentIndex, currentRecord?.userAnswer]);

  const recordAnswer = (rawAnswer: string) => {
    if (!currentQuestion || currentRecord) return;
    const trimmed = rawAnswer.trim();
    if (!trimmed) return;
    const isCorrect = checkAnswer(currentQuestion, trimmed);
    if (isCorrect) {
      setBurstKey(`${currentQuestion.id}-${Date.now()}`);
    }
    setAnswersById((prev) => ({
      ...prev,
      [currentQuestion.id]: {
        questionId: currentQuestion.id,
        userAnswer: trimmed,
        isCorrect,
      },
    }));
  };

  const handleNext = () => {
    if (isLastQuestion) {
      const durationSeconds = Math.max(1, Math.round((Date.now() - startedAtRef.current) / 1000));
      const finalAnswers = questions
        .map((q) => answersById[q.id])
        .filter((entry): entry is AnswerRecord => Boolean(entry));
      onComplete(finalAnswers, durationSeconds);
      return;
    }
    setSlideDir('next');
    setCurrentIndex((prev) => Math.min(questions.length - 1, prev + 1));
  };

  const handlePrev = () => {
    setSlideDir('prev');
    setCurrentIndex((prev) => Math.max(0, prev - 1));
  };

  useEffect(() => {
    if (!currentQuestion) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const isTyping =
        target?.tagName === 'INPUT' ||
        target?.tagName === 'TEXTAREA' ||
        target?.tagName === 'SELECT';

      if (isTyping) {
        if (event.key === 'Enter' && currentRecord) {
          event.preventDefault();
          handleNext();
        }
        return;
      }

      if (event.key === 'ArrowRight' && currentRecord) {
        event.preventDefault();
        handleNext();
        return;
      }

      if (event.key === 'ArrowLeft' && currentIndex > 0) {
        event.preventDefault();
        handlePrev();
        return;
      }

      if (event.key === 'Enter' && currentRecord) {
        event.preventDefault();
        handleNext();
        return;
      }

      if (event.key.toLowerCase() === 'h' && currentQuestion.hint) {
        event.preventDefault();
        setHintOpen((prev) => !prev);
        return;
      }

      if (event.key.toLowerCase() === 'b') {
        event.preventDefault();
        onToggleBookmark(studySet.id, currentQuestion.id);
        return;
      }

      if (!currentRecord && currentQuestion.type !== 'fill_in_blank') {
        const lower = event.key.toLowerCase();
        const optionMap: Record<string, number> = {
          '1': 0,
          a: 0,
          '2': 1,
          b: 1,
          '3': 2,
          c: 2,
          '4': 3,
          d: 3,
        };
        if (lower in optionMap) {
          const idx = optionMap[lower];
          const option = currentQuestion.options[idx];
          if (option) {
            event.preventDefault();
            recordAnswer(option);
          }
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  });

  if (!currentQuestion) {
    return (
      <div className="max-w-[640px] mx-auto surface-card rounded-[3px] p-10 text-center">
        <p className="font-display font-black text-[32px] uppercase text-ink">
          No questions in this session
        </p>
        <button
          type="button"
          onClick={onExit}
          className="poster-btn-primary mt-5 min-h-[42px] px-5 py-2 rounded-[3px] text-[14px]"
        >
          Back to library
        </button>
      </div>
    );
  }

  const progressPercent = Math.round(((currentIndex + (currentRecord ? 1 : 0)) / questions.length) * 100);
  const modeLabel =
    mode === 'mistakes'
      ? 'Reviewing mistakes'
      : mode === 'bookmarks'
        ? 'Bookmarked review'
        : studySet.isSample
          ? 'Sample quiz'
          : 'Practice quiz';

  return (
    <div className="max-w-[760px] mx-auto">
      {/* Top session bar */}
      <div className="flex items-center justify-between gap-4 mb-2 sm:mb-5">
        <button
          type="button"
          onClick={onExit}
          className="inline-flex items-center gap-1.5 min-h-[44px] sm:min-h-[38px] text-[13px] font-bold text-ink hover:text-poster-magenta transition-colors whitespace-nowrap shrink-0"
        >
          <ArrowLeft size={15} strokeWidth={2.5} aria-hidden="true" />
          Exit quiz
        </button>

        <div className="min-w-0 text-center hidden sm:block">
          <p className="text-[14px] font-bold text-ink truncate">{studySet.title}</p>
          <p className="text-[12px] font-mono text-ink-muted">{modeLabel}</p>
        </div>

        <button
          type="button"
          onClick={onSwitchToFlashcards}
          className="inline-flex items-center min-h-[44px] sm:min-h-0 text-[13px] font-bold text-accent hover:text-poster-magenta transition-colors whitespace-nowrap shrink-0 underline underline-offset-4 decoration-2"
        >
          Flashcards
        </button>
      </div>

      {/* Compact mobile quiz context strip */}
      <div className="sm:hidden mb-4 flex items-center justify-between gap-2 min-w-0">
        <p className="text-[13px] font-bold text-ink truncate">{studySet.title}</p>
        <span className="text-[11px] font-mono font-semibold text-ink-muted whitespace-nowrap shrink-0">
          {modeLabel}
        </span>
      </div>

      {/* Bold ink progress bar */}
      <div className="mb-6">
        <div className="flex items-center justify-between text-[12px] text-ink font-mono font-semibold tabular-nums mb-2">
          <span>
            Question {currentIndex + 1} of {questions.length}
          </span>
          <span>
            {answeredCount}/{questions.length} answered
          </span>
        </div>
        <div
          className="w-full h-3 rounded-[2px] bg-surface border-2 border-ink overflow-hidden"
          role="progressbar"
          aria-valuenow={progressPercent}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label="Quiz progress"
        >
          <div
            className="h-full bg-poster-yellow border-r-2 border-ink progress-fill-animated"
            style={{ width: `${progressPercent}%` }}
          />
        </div>
      </div>

      {/* Question poster card with directional slide + celebration burst */}
      <div className="relative">
        {burstKey && currentRecord?.isCorrect && (
          <CelebrationBurst triggerKey={burstKey} count={18} />
        )}
        <article
          key={currentQuestion.id}
          className={`surface-card rounded-[3px] overflow-hidden ${
            slideDir === 'next' ? 'animate-slide-next' : 'animate-slide-prev'
          }`}
        >
        <div className="px-4 sm:px-7 py-3 bg-surface-subtle border-b-2 border-ink flex items-center justify-between gap-3">
          <p className="text-[11.5px] sm:text-[12px] font-mono font-semibold text-ink min-w-0 break-words">
            {formatDifficultyLabel(currentQuestion.difficulty)}
            <span aria-hidden="true"> · </span>
            {formatTypeLabel(currentQuestion.type)}
            {currentQuestion.concept ? (
              <>
                <span aria-hidden="true"> · </span>
                {currentQuestion.concept}
              </>
            ) : null}
          </p>

          <button
            key={bookmarkBump}
            type="button"
            onClick={() => {
              setBookmarkBump((n) => n + 1);
              onToggleBookmark(studySet.id, currentQuestion.id);
            }}
            aria-label={isBookmarked ? 'Remove bookmark from this question' : 'Bookmark this question'}
            aria-pressed={isBookmarked}
            className={`min-h-[42px] min-w-[42px] sm:min-h-[36px] sm:min-w-[36px] inline-flex items-center justify-center rounded-[2px] border-2 transition-all shrink-0 ${
              bookmarkBump > 0 ? 'animate-stamp' : ''
            } ${
              isBookmarked
                ? 'bg-poster-yellow border-ink text-ink shadow-[2px_2px_0_#E83B78]'
                : 'bg-surface border-ink text-ink hover:bg-poster-yellow'
            }`}
          >
            <Bookmark size={16} strokeWidth={2.2} fill={isBookmarked ? 'currentColor' : 'none'} aria-hidden="true" />
          </button>
        </div>

        <div className="p-4 sm:p-8 bg-surface">
          <h1 className="font-display font-black text-[32px] sm:text-[42px] leading-[1.04] text-ink break-words">
            {currentQuestion.prompt}
          </h1>

          {/* Optional Hint disclosure */}
          {currentQuestion.hint && !currentRecord && (
            <div className="mt-4">
              <button
                type="button"
                onClick={() => setHintOpen((prev) => !prev)}
                aria-expanded={hintOpen}
                className="inline-flex items-center gap-1.5 text-[13px] font-bold text-warning hover:text-poster-magenta transition-colors"
              >
                <Lightbulb size={15} strokeWidth={2.3} aria-hidden="true" />
                {hintOpen ? 'Hide hint' : 'Show hint'}
              </button>
              {hintOpen && (
                <p className="mt-2.5 px-4 py-3 rounded-[3px] bg-warning-soft border-2 border-ink shadow-[3px_3px_0_#161616] text-[13px] font-semibold leading-relaxed text-ink animate-hint-in">
                  {currentQuestion.hint}
                </p>
              )}
            </div>
          )}

          {/* Answer interaction */}
          <div className="mt-7">
            {currentQuestion.type === 'fill_in_blank' ? (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!currentRecord) {
                    recordAnswer(fillInput);
                  } else {
                    handleNext();
                  }
                }}
                className="space-y-3"
              >
                <label htmlFor="fill-blank-answer" className="block text-[13px] font-bold text-ink">
                  Type your answer
                </label>
                <div className="flex flex-col sm:flex-row gap-2.5">
                  <input
                    id="fill-blank-answer"
                    type="text"
                    value={fillInput}
                    onChange={(e) => setFillInput(e.target.value)}
                    disabled={Boolean(currentRecord)}
                    placeholder="Enter missing word or phrase"
                    autoComplete="off"
                    className="flex-1 min-h-[48px] px-4 rounded-[3px] border-2 border-ink bg-surface text-[16px] sm:text-[15px] font-semibold text-ink placeholder:text-ink-muted/75 focus:outline-none disabled:bg-surface-subtle"
                  />
                  {!currentRecord && (
                    <button
                      type="submit"
                      disabled={!fillInput.trim()}
                      className="poster-btn-primary min-h-[48px] px-5 rounded-[3px] text-[14px] disabled:opacity-45 whitespace-nowrap shrink-0"
                    >
                      Check answer
                    </button>
                  )}
                </div>
                {currentRecord && (
                  <div
                    className={`flex items-center gap-2 text-[14px] font-bold mt-2 ${
                      currentRecord.isCorrect ? 'text-success' : 'text-error'
                    }`}
                  >
                    {currentRecord.isCorrect ? (
                      <>
                        <CheckCircle2 size={17} strokeWidth={2.5} aria-hidden="true" />
                        <span>Correct</span>
                      </>
                    ) : (
                      <>
                        <XCircle size={17} strokeWidth={2.5} aria-hidden="true" />
                        <span>Expected answer: {currentQuestion.correctAnswer}</span>
                      </>
                    )}
                  </div>
                )}
              </form>
            ) : (
              <div
                className={
                  currentQuestion.type === 'true_false'
                    ? 'grid grid-cols-1 sm:grid-cols-2 gap-3'
                    : 'space-y-3'
                }
              >
                {currentQuestion.options.map((option, idx) => {
                  const isSelected =
                    currentRecord &&
                    normalizeAnswerText(currentRecord.userAnswer) === normalizeAnswerText(option);
                  const isCorrectOption =
                    normalizeAnswerText(currentQuestion.correctAnswer) ===
                    normalizeAnswerText(option);

                  let styleClasses =
                    'bg-surface border-ink text-ink shadow-[3px_3px_0_#161616] hover:bg-poster-yellow/35 hover:-translate-x-[1px] hover:-translate-y-[1px] hover:shadow-[4px_4px_0_#161616]';
                  let statusGlyph: 'correct' | 'incorrect' | null = null;

                  if (currentRecord) {
                    if (isCorrectOption) {
                      styleClasses = `bg-success-soft border-ink text-ink shadow-[3px_3px_0_#166A45] ${
                        isSelected ? 'animate-answer-pop' : ''
                      }`;
                      statusGlyph = 'correct';
                    } else if (isSelected && !currentRecord.isCorrect) {
                      styleClasses = 'bg-error-soft border-ink text-ink shadow-[3px_3px_0_#D6402B] animate-answer-shake';
                      statusGlyph = 'incorrect';
                    } else {
                      styleClasses = 'bg-surface border-ink/35 text-ink-muted opacity-65';
                    }
                  }

                  return (
                    <button
                      key={option}
                      type="button"
                      disabled={Boolean(currentRecord)}
                      onClick={() => recordAnswer(option)}
                      className={`w-full min-h-[54px] px-4 py-3 rounded-[3px] border-2 text-left flex items-center justify-between gap-3 transition-all disabled:cursor-default ${styleClasses}`}
                    >
                      <span className="flex items-center gap-3 min-w-0">
                        <span
                          className={`w-7 h-7 rounded-[2px] text-[12px] font-mono font-bold flex items-center justify-center shrink-0 border-2 border-ink ${
                            statusGlyph === 'correct'
                              ? 'bg-success text-white'
                              : statusGlyph === 'incorrect'
                                ? 'bg-poster-red text-white'
                                : 'bg-poster-yellow text-ink'
                          }`}
                          aria-hidden="true"
                        >
                          {OPTION_KEYS[idx] ?? idx + 1}
                        </span>
                        <span className="text-[14.5px] sm:text-[15px] font-semibold leading-snug break-words min-w-0">
                          {option}
                        </span>
                      </span>

                      {statusGlyph === 'correct' && (
                        <span className="inline-flex items-center gap-1 text-[12px] font-bold text-success whitespace-nowrap shrink-0">
                          <CheckCircle2 size={16} strokeWidth={2.5} aria-hidden="true" />
                          Correct
                        </span>
                      )}
                      {statusGlyph === 'incorrect' && (
                        <span className="inline-flex items-center gap-1 text-[12px] font-bold text-error whitespace-nowrap shrink-0">
                          <XCircle size={16} strokeWidth={2.5} aria-hidden="true" />
                          Incorrect
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Explanation box */}
          {currentRecord && (
            <div
              role="status"
              aria-live="polite"
              className={`mt-6 p-4 rounded-[3px] border-2 border-ink animate-card-in ${
                currentRecord.isCorrect
                  ? 'bg-success-soft shadow-[4px_4px_0_#166A45]'
                  : 'bg-error-soft shadow-[4px_4px_0_#D6402B]'
              }`}
            >
              <div className="flex items-center gap-2 text-[14px] font-bold mb-1.5">
                {currentRecord.isCorrect ? (
                  <>
                    <CheckCircle2 size={17} strokeWidth={2.5} className="text-success shrink-0" aria-hidden="true" />
                    <span className="text-success">Correct answer</span>
                  </>
                ) : (
                  <>
                    <XCircle size={17} strokeWidth={2.5} className="text-error shrink-0" aria-hidden="true" />
                    <span className="text-error">Not quite — review this concept</span>
                  </>
                )}
              </div>
              <p className="text-[14px] font-medium leading-relaxed text-ink">
                {currentQuestion.explanation}
              </p>
              {currentQuestion.sourceReference && (
                <p className="mt-2 text-[12px] font-mono font-semibold text-ink-muted">
                  Source: {currentQuestion.sourceReference}
                </p>
              )}
            </div>
          )}
        </div>
      </article>
      </div>

      {/* Bottom navigation bar */}
      <div className="mt-6 flex items-center justify-between gap-3 sm:gap-4">
        <button
          type="button"
          onClick={handlePrev}
          disabled={currentIndex === 0}
          className="poster-btn-secondary flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 min-h-[48px] sm:min-h-[44px] px-4 py-2 rounded-[3px] text-[14px] disabled:opacity-40 whitespace-nowrap shrink-0"
        >
          <ArrowLeft size={15} strokeWidth={2.4} aria-hidden="true" />
          Previous
        </button>

        <span className="hidden sm:inline text-[12px] text-ink-muted font-mono font-semibold">
          Keys: A–D answer · Enter next · H hint · B bookmark
        </span>

        <button
          type="button"
          onClick={handleNext}
          disabled={!currentRecord}
          className="poster-btn-primary flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 min-h-[48px] sm:min-h-[44px] px-5 py-2 rounded-[3px] text-[14px] disabled:opacity-40 whitespace-nowrap shrink-0"
        >
          {isLastQuestion ? 'Finish quiz' : 'Next question'}
          <ArrowRight size={15} strokeWidth={2.5} aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
