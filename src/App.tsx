import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Check, Heart, X } from 'lucide-react';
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
import {
  deleteStudySetFromCloud,
  fetchUserSessions,
  fetchUserStudySets,
  saveSessionToCloud,
  saveStudySetToCloud,
  updateStudySetAttemptInCloud,
  updateStudySetFlagsInCloud,
  updateStudySetTitleInCloud,
} from './utils/cloudSync';
import { buildQuizSession } from './utils/quizLogic';
import { INITIAL_SAMPLE_STUDY_SET } from './utils/sampleContent';
import { loadSessions, loadStudySets, saveSessions, saveStudySets } from './utils/storage';
import { useAuth } from './components/AuthContext';
import { BookmarksView } from './components/BookmarksView';
import { CreateQuizView } from './components/CreateQuizView';
import { FlashcardView } from './components/FlashcardView';
import { GeneratingState } from './components/GeneratingState';
import { GoogleAuthModal } from './components/GoogleAuthModal';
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

  const { user, authReady, signOutUser } = useAuth();
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const syncedUidRef = useRef<string | null>(null);
  const studySetsRef = useRef(studySets);
  const sessionsRef = useRef(sessions);

  useEffect(() => {
    studySetsRef.current = studySets;
    saveStudySets(studySets);
  }, [studySets]);

  useEffect(() => {
    sessionsRef.current = sessions;
    saveSessions(sessions);
  }, [sessions]);

  // One-time cloud load when user signs in with Google
  useEffect(() => {
    if (!authReady) return;
    if (!user) {
      syncedUidRef.current = null;
      return;
    }
    if (syncedUidRef.current === user.uid) return;
    syncedUidRef.current = user.uid;

    let cancelled = false;
    (async () => {
      try {
        const [cloudSets, cloudSessions] = await Promise.all([
          fetchUserStudySets(user.uid),
          fetchUserSessions(user.uid),
        ]);
        if (cancelled) return;

        if (cloudSets.length > 0) {
          setStudySets(cloudSets);
          setSessions(cloudSessions);
        } else {
          // If the signed-in account has no cloud sets yet, upload any user-created local sets
          const localCustomSets = studySetsRef.current.filter((s) => !s.isSample);
          if (localCustomSets.length > 0) {
            await Promise.all(
              localCustomSets.slice(0, 10).map((s) => saveStudySetToCloud(user.uid, s)),
            );
          } else if (studySetsRef.current.length === 0) {
            setStudySets([INITIAL_SAMPLE_STUDY_SET]);
          }
          if (cloudSessions.length > 0) {
            setSessions(cloudSessions);
          }
        }
      } catch {
        // Error already logged via handleFirestoreError; keep local state usable
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [authReady, user]);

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
        if (user) {
          void saveStudySetToCloud(user.uid, createdSet).catch(() => {});
        }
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
    [view, user],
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

      const lastAttempt = {
        accuracy: completed.accuracy,
        correct: completed.correctCount,
        total: completed.totalQuestions,
        completedAt: completed.completedAt,
        durationSeconds: completed.durationSeconds,
      };

      setLastSession(completed);
      setSessions((prev) => [completed, ...prev]);

      setStudySets((prev) =>
        prev.map((set) =>
          set.id === activeStudySet.id
            ? {
                ...set,
                updatedAt: completed.completedAt,
                lastAttempt,
              }
            : set,
        ),
      );

      if (user) {
        void saveSessionToCloud(user.uid, completed).catch(() => {});
        if (!activeStudySet.isSample) {
          void updateStudySetAttemptInCloud(
            user.uid,
            activeStudySet.id,
            lastAttempt,
            completed.completedAt,
          ).catch(() => {});
        }
      }

      setView('results');
      window.scrollTo({ top: 0 });
    },
    [activeQuiz, activeStudySet, user],
  );

  const handleToggleBookmark = useCallback(
    (studySetId: string, questionId: string) => {
      const target = studySetsRef.current.find((s) => s.id === studySetId);
      const nextBookmarks = target
        ? target.bookmarkedQuestionIds.includes(questionId)
          ? target.bookmarkedQuestionIds.filter((id) => id !== questionId)
          : [...target.bookmarkedQuestionIds, questionId]
        : null;
      const nowIso = new Date().toISOString();

      setStudySets((prev) =>
        prev.map((set) => {
          if (set.id !== studySetId) return set;
          const exists = set.bookmarkedQuestionIds.includes(questionId);
          return {
            ...set,
            updatedAt: nowIso,
            bookmarkedQuestionIds: exists
              ? set.bookmarkedQuestionIds.filter((id) => id !== questionId)
              : [...set.bookmarkedQuestionIds, questionId],
          };
        }),
      );

      if (user && target && !target.isSample && nextBookmarks) {
        void updateStudySetFlagsInCloud(
          user.uid,
          studySetId,
          nextBookmarks,
          target.revisionFlashcardIds,
          nowIso,
        ).catch(() => {});
      }
    },
    [user],
  );

  const handleToggleRevisionFlashcard = useCallback(
    (studySetId: string, flashcardId: string) => {
      const target = studySetsRef.current.find((s) => s.id === studySetId);
      const nextRevision = target
        ? target.revisionFlashcardIds.includes(flashcardId)
          ? target.revisionFlashcardIds.filter((id) => id !== flashcardId)
          : [...target.revisionFlashcardIds, flashcardId]
        : null;
      const nowIso = new Date().toISOString();

      setStudySets((prev) =>
        prev.map((set) => {
          if (set.id !== studySetId) return set;
          const exists = set.revisionFlashcardIds.includes(flashcardId);
          return {
            ...set,
            updatedAt: nowIso,
            revisionFlashcardIds: exists
              ? set.revisionFlashcardIds.filter((id) => id !== flashcardId)
              : [...set.revisionFlashcardIds, flashcardId],
          };
        }),
      );

      if (user && target && !target.isSample && nextRevision) {
        void updateStudySetFlagsInCloud(
          user.uid,
          studySetId,
          target.bookmarkedQuestionIds,
          nextRevision,
          nowIso,
        ).catch(() => {});
      }
    },
    [user],
  );

  const handleRenameStudySet = useCallback(
    (id: string, nextTitle: string) => {
      const target = studySetsRef.current.find((s) => s.id === id);
      const nowIso = new Date().toISOString();
      setStudySets((prev) =>
        prev.map((set) =>
          set.id === id ? { ...set, title: nextTitle, updatedAt: nowIso } : set,
        ),
      );
      if (user && target && !target.isSample) {
        void updateStudySetTitleInCloud(user.uid, id, nextTitle, nowIso).catch(() => {});
      }
      setToastMessage('Study set renamed.');
    },
    [user],
  );

  const handleDeleteStudySet = useCallback(
    (id: string) => {
      const target = studySetsRef.current.find((s) => s.id === id);
      const relatedSessionIds = sessionsRef.current
        .filter((session) => session.studySetId === id)
        .map((session) => session.id);

      setStudySets((prev) => prev.filter((set) => set.id !== id));
      setSessions((prev) => prev.filter((session) => session.studySetId !== id));
      setActiveSetId((current) => (current === id ? null : current));
      setActiveQuiz((current) => (current?.studySetId === id ? null : current));

      if (user && target && !target.isSample) {
        void deleteStudySetFromCloud(user.uid, id, relatedSessionIds).catch(() => {});
      }
      setToastMessage('Study set deleted.');
    },
    [user],
  );

  const handleSignOut = useCallback(async () => {
    try {
      await signOutUser();
      setToastMessage('Signed out.');
    } catch {
      setToastMessage('Could not sign out right now.');
    }
  }, [signOutUser]);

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
        onOpenAuth={() => setAuthModalOpen(true)}
        onSignOut={() => void handleSignOut()}
      />

      <main className="flex-1 min-w-0 px-3.5 sm:px-8 lg:px-12 pt-5 sm:pt-10 md:pt-12 pb-[calc(5.5rem+env(safe-area-inset-bottom))] md:pb-16">
        {renderMainContent()}

        {/* Mobile-only creator credit so desktop sidebar stays identical */}
        <footer className="md:hidden mt-10 pt-4 border-t-2 border-ink/15 flex items-center justify-center gap-1.5 text-[12px] font-bold text-ink-muted">
          <span>Made by Nirmalya with</span>
          <Heart
            size={12}
            strokeWidth={2.4}
            className="text-poster-magenta fill-poster-magenta shrink-0"
            aria-hidden="true"
          />
          <span>love</span>
        </footer>
      </main>

      <GoogleAuthModal
        open={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
        onSignedIn={(firstName) => setToastMessage(`Signed in as ${firstName}.`)}
      />

      {/* Subtle transient feedback toast */}
      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-[calc(70px+env(safe-area-inset-bottom))] md:bottom-6 left-3.5 right-3.5 sm:left-auto sm:right-6 z-40 sm:max-w-[360px] flex items-center gap-2.5 px-4 py-2.5 rounded-[3px] bg-poster-yellow text-ink border-2 border-ink shadow-[4px_4px_0_#E83B78] text-[13px] font-bold animate-toast-in"
        >
          <Check size={15} strokeWidth={2.8} className="text-ink shrink-0" aria-hidden="true" />
          <span className="truncate flex-1">{toastMessage}</span>
          <button
            type="button"
            onClick={() => setToastMessage(null)}
            aria-label="Dismiss notification"
            className="ml-1 min-h-[32px] min-w-[32px] inline-flex items-center justify-center text-ink/75 hover:text-ink shrink-0"
          >
            <X size={14} strokeWidth={2.6} aria-hidden="true" />
          </button>
        </div>
      )}
    </div>
  );
}
