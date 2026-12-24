import { ArrowLeft, Bookmark, Layers, RotateCcw } from 'lucide-react';
import type { QuizQuestion, QuizSession, StudySet } from '../types';
import { formatDuration } from '../utils/quizLogic';
import { CelebrationBurst } from './CelebrationBurst';
import { CountUp } from './CountUp';

interface ResultsViewProps {
  studySet: StudySet;
  session: QuizSession;
  questions: QuizQuestion[];
  onToggleBookmark: (studySetId: string, questionId: string) => void;
  onReviewMistakes: (mistakeQuestions: QuizQuestion[]) => void;
  onTryAgain: () => void;
  onOpenFlashcards: () => void;
  onBackToLibrary: () => void;
}

export function ResultsView({
  studySet,
  session,
  questions,
  onToggleBookmark,
  onReviewMistakes,
  onTryAgain,
  onOpenFlashcards,
  onBackToLibrary,
}: ResultsViewProps) {
  const answerMap = new Map(session.answers.map((a) => [a.questionId, a]));
  const mistakeQuestions = questions.filter((q) => {
    const rec = answerMap.get(q.id);
    return rec && !rec.isCorrect;
  });

  const headline =
    session.accuracy === 100
      ? 'Clean sweep.'
      : session.accuracy >= 80
        ? 'Strong recall.'
        : session.accuracy >= 50
          ? 'Solid progress.'
          : 'Review the gaps.';

  return (
    <div className="max-w-[800px] mx-auto animate-card-in space-y-8">
      <div>
        <button
          type="button"
          onClick={onBackToLibrary}
          className="inline-flex items-center gap-1.5 min-h-[36px] text-[13px] font-bold text-ink hover:text-poster-magenta transition-colors mb-3"
        >
          <ArrowLeft size={14} strokeWidth={2.5} aria-hidden="true" />
          Back to library
        </button>

        <p className="text-[13px] font-mono font-semibold text-ink-muted">
          {studySet.title} · {studySet.subject}
        </p>
        <h1 className="mt-1 font-display font-black text-[50px] sm:text-[64px] leading-[0.94] uppercase poster-title-shadow animate-poster-slam">
          {headline}
        </h1>
      </div>

      {/* Exact session summary card */}
      <section aria-label="Quiz results summary" className="relative surface-card rounded-[3px] overflow-hidden animate-stagger">
        {session.accuracy >= 80 && (
          <CelebrationBurst triggerKey={session.id} count={28} origin="top" />
        )}
        <div className="p-6 sm:p-8 halftone-teal border-b-2 border-ink flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <p className="text-[12px] font-mono font-bold uppercase text-ink mb-1">Accuracy</p>
            <p className="font-display font-black text-[68px] leading-[0.9] tabular-nums poster-title-shadow">
              <CountUp value={session.accuracy} durationMs={850} suffix="%" />
            </p>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 w-full sm:w-auto">
            {mistakeQuestions.length > 0 && (
              <button
                type="button"
                onClick={() => onReviewMistakes(mistakeQuestions)}
                className="poster-btn-primary w-full sm:w-auto inline-flex items-center justify-center gap-2 min-h-[46px] sm:min-h-[44px] px-5 py-2 rounded-[3px] text-[14px] whitespace-nowrap shrink-0"
              >
                Review mistakes ({mistakeQuestions.length})
              </button>
            )}
            <button
              type="button"
              onClick={onTryAgain}
              className={`${
                mistakeQuestions.length === 0 ? 'poster-btn-primary' : 'poster-btn-secondary'
              } w-full sm:w-auto inline-flex items-center justify-center gap-1.5 min-h-[46px] sm:min-h-[44px] px-4 py-2 rounded-[3px] text-[14px] whitespace-nowrap shrink-0`}
            >
              <RotateCcw size={15} strokeWidth={2.4} aria-hidden="true" />
              Try again
            </button>
          </div>
        </div>

        {/* Crisp tabular metric strip */}
        <div className="p-6 sm:p-8 bg-surface grid grid-cols-2 sm:grid-cols-4 gap-5">
          <div>
            <p className="text-[12px] font-bold text-ink-muted">Total questions</p>
            <p className="mt-1 font-display font-black text-[34px] leading-none tabular-nums text-ink">
              <CountUp value={session.totalQuestions} durationMs={520} />
            </p>
          </div>
          <div>
            <p className="text-[12px] font-bold text-ink-muted">Correct</p>
            <p className="mt-1 font-display font-black text-[34px] leading-none tabular-nums text-success">
              <CountUp value={session.correctCount} durationMs={640} />
            </p>
          </div>
          <div>
            <p className="text-[12px] font-bold text-ink-muted">Incorrect</p>
            <p className="mt-1 font-display font-black text-[34px] leading-none tabular-nums text-error">
              <CountUp value={session.incorrectCount} durationMs={640} />
            </p>
          </div>
          <div>
            <p className="text-[12px] font-bold text-ink-muted">Time taken</p>
            <p className="mt-1 font-display font-black text-[34px] leading-none tabular-nums text-ink">
              {formatDuration(session.durationSeconds)}
            </p>
          </div>
        </div>

        <div className="px-6 sm:px-8 py-4 bg-surface-subtle border-t-2 border-ink flex items-center justify-between gap-4 flex-wrap">
          <p className="text-[13px] font-semibold text-ink-secondary">
            Reinforce these concepts with active recall flashcards.
          </p>
          <button
            type="button"
            onClick={onOpenFlashcards}
            className="inline-flex items-center gap-1.5 text-[13px] font-bold text-ink hover:text-poster-magenta transition-colors whitespace-nowrap shrink-0 underline underline-offset-4 decoration-2"
          >
            <Layers size={14} strokeWidth={2.3} aria-hidden="true" />
            Study flashcards
          </button>
        </div>
      </section>

      {/* Questions needing revision */}
      <section aria-labelledby="revision-list-heading">
        <div className="pb-2.5 border-b-2 border-ink mb-4">
          <h2 id="revision-list-heading" className="font-display font-black text-[32px] uppercase text-ink">
            {mistakeQuestions.length > 0
              ? `Questions to revise (${mistakeQuestions.length})`
              : 'All questions answered correctly'}
          </h2>
        </div>

        {mistakeQuestions.length === 0 ? (
          <p className="text-[14px] font-medium text-ink-secondary">
            You answered every question in this session accurately. Try flashcards or create another quiz from your next chapter.
          </p>
        ) : (
          <div className="surface-card rounded-[3px] divide-y-2 divide-ink/20 overflow-hidden">
            {mistakeQuestions.map((question) => {
              const rec = answerMap.get(question.id);
              const isBookmarked = studySet.bookmarkedQuestionIds.includes(question.id);

              return (
                <article key={question.id} className="p-5 sm:p-6 bg-surface">
                  <div className="flex items-start justify-between gap-4">
                    <div className="min-w-0 flex-1">
                      <p className="text-[12px] font-mono font-semibold text-ink-muted mb-1">
                        {question.concept}
                        {question.sourceReference ? (
                          <>
                            <span aria-hidden="true"> · </span>
                            {question.sourceReference}
                          </>
                        ) : null}
                      </p>
                      <h3 className="text-[16px] font-bold leading-snug text-ink break-words">
                        {question.prompt}
                      </h3>

                      <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-3 text-[13px]">
                        <div className="px-3.5 py-2.5 rounded-[3px] bg-error-soft border-2 border-ink min-w-0">
                          <span className="block text-[11px] font-mono font-bold uppercase text-error mb-0.5">
                            Your answer
                          </span>
                          <span className="font-semibold text-ink break-words">{rec?.userAnswer || 'No answer'}</span>
                        </div>
                        <div className="px-3.5 py-2.5 rounded-[3px] bg-success-soft border-2 border-ink min-w-0">
                          <span className="block text-[11px] font-mono font-bold uppercase text-success mb-0.5">
                            Correct answer
                          </span>
                          <span className="font-semibold text-ink break-words">{question.correctAnswer}</span>
                        </div>
                      </div>

                      <p className="mt-3 text-[14px] font-medium leading-relaxed text-ink-secondary break-words">
                        {question.explanation}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => onToggleBookmark(studySet.id, question.id)}
                      aria-label={isBookmarked ? 'Remove bookmark' : 'Bookmark question for review'}
                      aria-pressed={isBookmarked}
                      className={`min-h-[42px] min-w-[42px] sm:min-h-[38px] sm:min-w-[38px] inline-flex items-center justify-center rounded-[3px] border-2 border-ink transition-colors shrink-0 ${
                        isBookmarked
                          ? 'bg-poster-yellow text-ink shadow-[2px_2px_0_#E83B78]'
                          : 'bg-surface text-ink hover:bg-poster-yellow'
                      }`}
                    >
                      <Bookmark
                        size={16}
                        strokeWidth={2.2}
                        fill={isBookmarked ? 'currentColor' : 'none'}
                        aria-hidden="true"
                      />
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
