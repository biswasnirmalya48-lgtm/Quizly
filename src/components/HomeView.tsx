import { ArrowRight, Layers, Play } from 'lucide-react';
import type { InputMethod, QuizConfig, QuizSession, StudySet, UploadedFilePayload } from '../types';
import { formatDifficultyLabel, formatDuration, formatRelativeDate } from '../utils/quizLogic';
import { QuizComposer } from './QuizComposer';

interface HomeViewProps {
  studySets: StudySet[];
  sessions: QuizSession[];
  onGenerate: (params: {
    sourceText: string;
    file: UploadedFilePayload | null;
    sourceType: InputMethod;
    sourceName?: string;
    config: QuizConfig;
  }) => void;
  isGenerating: boolean;
  generationError: string | null;
  onClearError: () => void;
  onStartQuiz: (studySet: StudySet) => void;
  onStartFlashcards: (studySet: StudySet) => void;
  onViewLibrary: () => void;
}

export function HomeView({
  studySets,
  sessions,
  onGenerate,
  isGenerating,
  generationError,
  onClearError,
  onStartQuiz,
  onStartFlashcards,
  onViewLibrary,
}: HomeViewProps) {
  const recentSets = studySets.slice(0, 4);
  const recentSessions = sessions.slice(0, 4);

  return (
    <div className="max-w-[960px] mx-auto space-y-10 animate-card-in">
      {/* Iconic 4K Mumbai poster hero band */}
      <section aria-labelledby="home-heading" className="space-y-6">
        <div className="relative overflow-hidden border-2 border-ink shadow-[6px_6px_0_#161616] rounded-[3px] min-h-[196px] sm:min-h-[224px] flex items-end group">
          <img
            src="/assets/aistudio/image_b870abfd.png"
            alt="Vibrant retro-futuristic Mumbai screenprint illustration with Victoria Terminus architecture and classic black-and-yellow taxis"
            className="absolute inset-0 w-full h-full object-cover object-[50%_10%] sm:object-[50%_14%] animate-hero-ken-burns"
            referrerPolicy="no-referrer"
          />
          {/* Measured dark scrim so extruded yellow + white prose hits ultra-crisp contrast */}
          <div
            className="absolute inset-0 bg-gradient-to-t from-[#161616]/95 via-[#161616]/76 to-[#161616]/48 sm:from-[#161616]/92 sm:via-[#161616]/68 sm:to-[#161616]/42"
            aria-hidden="true"
          />
          <div
            className="absolute inset-0 halftone-overlay opacity-25 pointer-events-none"
            aria-hidden="true"
          />
          {/* Periodic diagonal screenprint light sheen */}
          <div
            className="absolute inset-y-0 w-1/3 bg-gradient-to-r from-transparent via-[#F2D22E]/35 to-transparent pointer-events-none animate-poster-sheen"
            aria-hidden="true"
          />

          <div className="relative z-10 w-full p-5 sm:p-7 md:p-8 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="max-w-[580px]">
              <p className="text-[12px] sm:text-[13px] font-mono font-semibold tracking-[0.06em] text-poster-yellow drop-shadow-[0_1px_1px_#161616] mb-1.5 animate-stagger">
                Your notes in. Your knowledge out.
              </p>
              <h1
                id="home-heading"
                className="font-display font-black text-[44px] sm:text-[58px] md:text-[66px] leading-[0.94] uppercase poster-title-shadow animate-poster-slam"
              >
                What are we learning today?
              </h1>
              <p
                className="mt-2.5 text-[14px] sm:text-[15px] font-medium leading-relaxed text-[#FFFDF5] max-w-[52ch] animate-stagger"
                style={{ '--stagger-i': 2 } as React.CSSProperties}
              >
                Paste lecture notes, snap a textbook page, or drop a PDF to generate a sharp, source-grounded quiz and flashcard deck.
              </p>
            </div>
          </div>
        </div>

        <div className="animate-stagger" style={{ '--stagger-i': 2 } as React.CSSProperties}>
          <QuizComposer
            onGenerate={onGenerate}
            isGenerating={isGenerating}
            externalError={generationError}
            onClearExternalError={onClearError}
          />
        </div>
      </section>

      {/* Recent sets & sessions in crisp screenprint cards */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-7">
        <section
          aria-labelledby="recent-sets-heading"
          className="lg:col-span-7 surface-card-interactive rounded-[3px] overflow-hidden animate-stagger"
          style={{ '--stagger-i': 3 } as React.CSSProperties}
        >
          <div className="flex items-center justify-between gap-4 px-5 py-3.5 halftone-teal border-b-2 border-ink">
            <h2
              id="recent-sets-heading"
              className="font-display font-black text-[28px] leading-none uppercase text-ink"
            >
              Recent study sets
            </h2>
            {studySets.length > 0 && (
              <button
                type="button"
                onClick={onViewLibrary}
                className="inline-flex items-center gap-1 text-[13px] font-bold text-ink hover:text-poster-magenta transition-colors whitespace-nowrap shrink-0 underline underline-offset-4 decoration-2"
              >
                View library
                <ArrowRight size={14} strokeWidth={2.5} aria-hidden="true" />
              </button>
            )}
          </div>

          {recentSets.length === 0 ? (
            <div className="p-6 text-[14px] font-medium text-ink-muted">
              Generated study sets will appear here so you can reopen them anytime.
            </div>
          ) : (
            <ul className="divide-y-2 divide-ink/15">
              {recentSets.map((set) => (
                <li
                  key={set.id}
                  className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-surface"
                >
                  <div className="min-w-0">
                    <div className="flex items-baseline gap-2 min-w-0">
                      <button
                        type="button"
                        onClick={() => onStartQuiz(set)}
                        className="text-left text-[16px] font-bold text-ink hover:text-accent transition-colors truncate"
                      >
                        {set.title}
                      </button>
                      {set.isSample && (
                        <span className="text-[12px] font-mono font-medium text-ink-muted whitespace-nowrap shrink-0">
                          (Sample)
                        </span>
                      )}
                    </div>
                    <p className="mt-1 text-[13px] font-medium text-ink-muted tabular-nums">
                      {set.subject}
                      <span aria-hidden="true"> · </span>
                      {set.questions.length} questions
                      <span aria-hidden="true"> · </span>
                      {formatDifficultyLabel(set.difficulty)}
                      {set.lastAttempt && (
                        <>
                          <span aria-hidden="true"> · </span>
                          Last score {set.lastAttempt.accuracy}%
                        </>
                      )}
                    </p>
                  </div>

                  <div className="grid grid-cols-2 sm:flex sm:items-center gap-2 shrink-0 w-full sm:w-auto">
                    <button
                      type="button"
                      onClick={() => onStartFlashcards(set)}
                      aria-label={`Open flashcards for ${set.title}`}
                      className="poster-btn-secondary inline-flex items-center justify-center gap-1.5 min-h-[42px] sm:min-h-[38px] px-3 py-1.5 rounded-[3px] text-[13px] whitespace-nowrap shrink-0"
                    >
                      <Layers size={14} strokeWidth={2.2} aria-hidden="true" />
                      Cards
                    </button>
                    <button
                      type="button"
                      onClick={() => onStartQuiz(set)}
                      aria-label={`Start quiz for ${set.title}`}
                      className="poster-btn-primary inline-flex items-center justify-center gap-1.5 min-h-[42px] sm:min-h-[38px] px-3.5 py-1.5 rounded-[3px] text-[13px] whitespace-nowrap shrink-0"
                    >
                      <Play size={13} fill="currentColor" aria-hidden="true" />
                      Quiz
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section
          aria-labelledby="recent-sessions-heading"
          className="lg:col-span-5 surface-card-interactive rounded-[3px] overflow-hidden animate-stagger"
          style={{ '--stagger-i': 4 } as React.CSSProperties}
        >
          <div className="flex items-center justify-between gap-4 px-5 py-3.5 halftone-yellow border-b-2 border-ink">
            <h2
              id="recent-sessions-heading"
              className="font-display font-black text-[28px] leading-none uppercase text-ink"
            >
              Completed sessions
            </h2>
          </div>

          {recentSessions.length === 0 ? (
            <div className="p-5 bg-surface">
              <p className="text-[14px] font-bold text-ink">
                No completed sessions yet.
              </p>
              <p className="mt-1.5 text-[13px] leading-relaxed text-ink-muted">
                Finish a quiz—or try the sample set—to record your real accuracy, time taken, and questions to revisit.
              </p>
            </div>
          ) : (
            <ul className="divide-y-2 divide-ink/15 bg-surface">
              {recentSessions.map((session) => (
                <li
                  key={session.id}
                  className="p-5 flex items-start justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p className="text-[14px] font-bold text-ink truncate">
                      {session.studySetTitle}
                    </p>
                    <p className="mt-0.5 text-[12px] font-medium text-ink-muted tabular-nums">
                      {session.mode === 'mistakes'
                        ? 'Mistake review'
                        : session.mode === 'bookmarks'
                          ? 'Bookmark review'
                          : session.subject}
                      <span aria-hidden="true"> · </span>
                      {formatDuration(session.durationSeconds)}
                      <span aria-hidden="true"> · </span>
                      {formatRelativeDate(session.completedAt)}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="font-display font-black text-[24px] leading-none tabular-nums text-ink">
                      {session.accuracy}%
                    </p>
                    <p className="text-[12px] font-mono text-ink-muted tabular-nums">
                      {session.correctCount}/{session.totalQuestions}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
