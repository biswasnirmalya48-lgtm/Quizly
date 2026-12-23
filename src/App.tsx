import { useCallback, useEffect, useMemo, useState } from 'react';
import { Check, X } from 'lucide-react';
import type {
  AnswerRecord,
  AppView,
  InputMethod,
  QuizConfig,
  QuizQuestion,
  QuizSession,
  StudySet,
  UploadedFilePayload,
} from './types';
import { ClientApiError, requestQuizGeneration } from './utils/api';
import { buildQuizSession } from './utils/quizLogic';
import { loadSessions, loadStudySets, saveSessions, saveStudySets } from './utils/storage';
import { BookmarksView } from './components/BookmarksView';
import { CreateQuizView } from './components/CreateQuizView';
import { FlashcardView } from './components/FlashcardView';
import { GeneratingState } from './components/GeneratingState';
import { HomeView } from './components/HomeView';
import { LibraryView } from './components/LibraryView';
import { QuizView } from './components/QuizView';
import { ResultsView } from './components/ResultsView';
import { Sidebar } from './components/Sidebar';

interface ActiveQuizContext {
  studySetId: string;
  questions: QuizQuestion[];
  mode: 'full' | 'mistakes' | 'bookmarks';
  runId: number;
}

export default function App() {
  const [view, setView] = useState<AppView>('home');
  const [studySets, setStudySets] = useState<StudySet[]>(() => loadStudySets());
  const [sessions, setSessions] = useState<QuizSession[]>(() => loadSessions());

  const [activeSetId, setActiveSetId] = useState<string | null>(null);
  const [activeQuiz, setActiveQuiz] = useState<ActiveQuizContext | null>(null);
  const [lastSession, setLastSession] = useState<QuizSession | null>(null);

  const [isGenerating, setIsGenerating] = useState(false);
  const [generationMeta, setGenerationMeta] = useState({ label: 'Notes', count: 8 });
  const [generationError, setGenerationError] = useState<string | null>(null);
  const [returnViewOnError, setReturnViewOnError] = useState<'home' | 'create'>('home');

  const [toastMessage, setToastMessage] = useState<string | null>(null);

  useEffect(() => {
    saveStudySets(studySets);
  }, [studySets]);

  useEffect(() => {
    saveSessions(sessions);
  }, [sessions]);

  useEffect(() => {
    if (!toastMessage) return;
    const timer = window.setTimeout(() => setToastMessage(null), 3200);
    return () => window.clearTimeout(timer);
  }, [toastMessage]);

  const totalBookmarks = useMemo(
    () => studySets.reduce((sum, set) => sum + set.bookmarkedQuestionIds.length, 0),
    [studySets],
  );

  const activeStudySet = useMemo(() => {
    const id = activeQuiz?.studySetId ?? activeSetId;
    return studySets.find((s) => s.id === id) ?? null;
  }, [studySets, activeQuiz, activeSetId]);

  const navigate = useCallback((nextView: AppView) => {
    setGenerationError(null);
    setView(nextView);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleGenerate = useCallback(
    async (params: {
      sourceText: string;
      file: UploadedFilePayload | null;
      sourceType: InputMethod;
      sourceName?: string;
      config: QuizConfig;
    }) => {
      const originView: 'home' | 'create' = view === 'create' ? 'create' : 'home';
      setReturnViewOnError(originView);
      setGenerationError(null);
      setGenerationMeta({
        label: params.sourceName || params.config.subject || 'Your notes',
        count: params.config.questionCount,
      });
      setIsGenerating(true);
      setView('generating');
      window.scrollTo({ top: 0 });

      try {
        const createdSet = await requestQuizGeneration(
          {
            sourceText: params.sourceText || undefined,
            file: params.file ?? undefined,
            config: params.config,
          },
          params.sourceType,
          params.sourceName,
        );

        setStudySets((prev) => [createdSet, ...prev]);
        setActiveSetId(createdSet.id);
        setActiveQuiz({
          studySetId: createdSet.id,
          questions: createdSet.questions,
          mode: 'full',
          runId: Date.now(),
        });
        setLastSession(null);
        setView('quiz');
        setToastMessage(`Saved "${createdSet.title}" to your library.`);
      } catch (err) {
        const message =
          err instanceof ClientApiError
            ? err.message
            : 'Could not generate a quiz right now. Please try again.';
        setGenerationError(message);
        setView(originView);
      } finally {
        setIsGenerating(false);
      }
    },
    [view],
  );

  const handleStartQuiz = useCallback(
    (
      studySet: StudySet,
      options?: { questions?: QuizQuestion[]; mode?: 'full' | 'mistakes' | 'bookmarks' },
    ) => {
      const questionList = options?.questions ?? studySet.questions;
      if (questionList.length === 0) {
        setToastMessage('This study set has no questions to practice.');
        return;
      }
      setActiveSetId(studySet.id);
      setActiveQuiz({
        studySetId: studySet.id,
        questions: questionList,
        mode: options?.mode ?? 'full',
        runId: Date.now(),
      });
      setView('quiz');
      window.scrollTo({ top: 0 });
    },
    [],
  );

  const handleStartFlashcards = useCallback((studySet: StudySet) => {
    if (studySet.flashcards.length === 0) {
      setToastMessage('No flashcards available for this study set yet.');
      return;
    }
    setActiveSetId(studySet.id);
    setView('flashcards');
    window.scrollTo({ top: 0 });
  }, []);

  const handleQuizComplete = useCallback(
    (answers: AnswerRecord[], durationSeconds: number) => {
      if (!activeQuiz || !activeStudySet) return;

      const completed = buildQuizSession({
        id: `session-${Date.now()}`,
        studySet: activeStudySet,
        mode: activeQuiz.mode,
        questions: activeQuiz.questions,
        answers,
        durationSeconds,
      });

      setLastSession(completed);
      setSessions((prev) => [completed, ...prev]);

      setStudySets((prev) =>
        prev.map((set) =>
          set.id === activeStudySet.id
            ? {
                ...set,
                updatedAt: completed.completedAt,
                lastAttempt: {
                  accuracy: completed.accuracy,
                  correct: completed.correctCount,
                  total: completed.totalQuestions,
                  completedAt: completed.completedAt,
                  durationSeconds: completed.durationSeconds,
                },
              }
            : set,
        ),
      );

      setView('results');
      window.scrollTo({ top: 0 });
    },
    [activeQuiz, activeStudySet],
  );

  const handleToggleBookmark = useCallback((studySetId: string, questionId: string) => {
    setStudySets((prev) =>
      prev.map((set) => {
        if (set.id !== studySetId) return set;
        const exists = set.bookmarkedQuestionIds.includes(questionId);
        return {
          ...set,
          bookmarkedQuestionIds: exists
            ? set.bookmarkedQuestionIds.filter((id) => id !== questionId)
            : [...set.bookmarkedQuestionIds, questionId],
        };
      }),
    );
  }, []);

  const handleToggleRevisionFlashcard = useCallback(
    (studySetId: string, flashcardId: string) => {
      setStudySets((prev) =>
        prev.map((set) => {
          if (set.id !== studySetId) return set;
          const exists = set.revisionFlashcardIds.includes(flashcardId);
          return {
            ...set,
            revisionFlashcardIds: exists
              ? set.revisionFlashcardIds.filter((id) => id !== flashcardId)
              : [...set.revisionFlashcardIds, flashcardId],
          };
        }),
      );
    },
    [],
  );

  const handleRenameStudySet = useCallback((id: string, nextTitle: string) => {
    setStudySets((prev) =>
      prev.map((set) =>
        set.id === id
          ? { ...set, title: nextTitle, updatedAt: new Date().toISOString() }
          : set,
      ),
    );
    setToastMessage('Study set renamed.');
  }, []);

  const handleDeleteStudySet = useCallback((id: string) => {
    setStudySets((prev) => prev.filter((set) => set.id !== id));
    setSessions((prev) => prev.filter((session) => session.studySetId !== id));
    setActiveSetId((current) => (current === id ? null : current));
    setActiveQuiz((current) => (current?.studySetId === id ? null : current));
    setToastMessage('Study set deleted.');
  }, []);

  const renderMainContent = () => {
    if (view === 'generating') {
      return (
        <GeneratingState
          sourceLabel={generationMeta.label}
          questionCount={generationMeta.count}
        />
      );
    }

    if (view === 'create') {
      return (
        <CreateQuizView
          onGenerate={handleGenerate}
          isGenerating={isGenerating}
          generationError={generationError}
          onClearError={() => setGenerationError(null)}
        />
      );
    }

    if (view === 'quiz' && activeStudySet && activeQuiz) {
      return (
        <QuizView
          key={activeQuiz.runId}
          studySet={activeStudySet}
          questions={activeQuiz.questions}
          mode={activeQuiz.mode}
          onToggleBookmark={handleToggleBookmark}
          onComplete={handleQuizComplete}
          onExit={() => navigate('library')}
          onSwitchToFlashcards={() => handleStartFlashcards(activeStudySet)}
        />
      );
    }

    if (view === 'results' && activeStudySet && lastSession && activeQuiz) {
      return (
        <ResultsView
          studySet={activeStudySet}
          session={lastSession}
          questions={activeQuiz.questions}
          onToggleBookmark={handleToggleBookmark}
          onReviewMistakes={(mistakes) =>
            handleStartQuiz(activeStudySet, { questions: mistakes, mode: 'mistakes' })
          }
          onTryAgain={() => handleStartQuiz(activeStudySet, { mode: 'full' })}
          onOpenFlashcards={() => handleStartFlashcards(activeStudySet)}
          onBackToLibrary={() => navigate('library')}
        />
      );
    }

    if (view === 'flashcards' && activeStudySet) {
      return (
        <FlashcardView
          studySet={activeStudySet}
          onToggleRevision={handleToggleRevisionFlashcard}
          onStartQuiz={() => handleStartQuiz(activeStudySet, { mode: 'full' })}
          onBackToLibrary={() => navigate('library')}
        />
      );
    }

    if (view === 'library') {
      return (
        <LibraryView
          studySets={studySets}
          onStartQuiz={(set) => handleStartQuiz(set)}
          onStartFlashcards={handleStartFlashcards}
          onRenameStudySet={handleRenameStudySet}
          onDeleteStudySet={handleDeleteStudySet}
          onCreateNew={() => navigate('create')}
        />
      );
    }

    if (view === 'bookmarks') {
      return (
        <BookmarksView
          studySets={studySets}
          onToggleBookmark={handleToggleBookmark}
          onPracticeBookmarked={(set, questions) =>
            handleStartQuiz(set, { questions, mode: 'bookmarks' })
          }
          onGoToLibrary={() => navigate('library')}
        />
      );
    }

    return (
      <HomeView
        studySets={studySets}
        sessions={sessions}
        onGenerate={handleGenerate}
        isGenerating={isGenerating}
        generationError={returnViewOnError === 'home' ? generationError : null}
        onClearError={() => setGenerationError(null)}
        onStartQuiz={(set) => handleStartQuiz(set)}
        onStartFlashcards={handleStartFlashcards}
        onViewLibrary={() => navigate('library')}
      />
    );
  };

  return (
    <div className="min-h-screen flex flex-col md:flex-row bg-canvas text-ink">
      <Sidebar
        activeView={view}
        studySetCount={studySets.length}
        bookmarkCount={totalBookmarks}
        onNavigate={navigate}
      />

      <main className="flex-1 min-w-0 px-4 sm:px-8 lg:px-12 pt-7 sm:pt-10 md:pt-12 pb-24 md:pb-16">
        {renderMainContent()}
      </main>

      {/* Subtle transient feedback toast */}
      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-[72px] md:bottom-6 right-4 sm:right-6 z-40 max-w-[360px] flex items-center gap-2.5 px-4 py-2.5 rounded-[3px] bg-poster-yellow text-ink border-2 border-ink shadow-[4px_4px_0_#E83B78] text-[13px] font-bold animate-toast-in"
        >
          <Check size={15} strokeWidth={2.8} className="text-ink shrink-0" aria-hidden="true" />
          <span className="truncate">{toastMessage}</span>
          <button
            type="button"
            onClick={() => setToastMessage(null)}
            aria-label="Dismiss notification"
            className="ml-1 p-0.5 text-ink/75 hover:text-ink"
          >
            <X size={14} strokeWidth={2.6} aria-hidden="true" />
          </button>
        </div>
      )}
    </div>
  );
}
