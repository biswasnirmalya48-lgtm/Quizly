import { useEffect, useMemo, useRef, useState } from 'react';
import type { TouchEvent } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Flag,
  Play,
  RotateCw,
  Shuffle,
} from 'lucide-react';
import type { Flashcard, StudySet } from '../types';
import { shuffleItems } from '../utils/quizLogic';

interface FlashcardViewProps {
  studySet: StudySet;
  onToggleRevision: (studySetId: string, flashcardId: string) => void;
  onStartQuiz: () => void;
  onBackToLibrary: () => void;
}

export function FlashcardView({
  studySet,
  onToggleRevision,
  onStartQuiz,
  onBackToLibrary,
}: FlashcardViewProps) {
  const [deck, setDeck] = useState<Flashcard[]>(studySet.flashcards);
  const [onlyRevision, setOnlyRevision] = useState(false);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [slideDir, setSlideDir] = useState<'next' | 'prev'>('next');
  const [isFlipped, setIsFlipped] = useState(false);
  const [revisionBump, setRevisionBump] = useState(0);
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);
  const swipedRef = useRef(false);

  useEffect(() => {
    setDeck(studySet.flashcards);
    setCurrentIndex(0);
    setIsFlipped(false);
    setOnlyRevision(false);
  }, [studySet.id, studySet.flashcards]);

  const revisionSet = useMemo(
    () => new Set(studySet.revisionFlashcardIds),
    [studySet.revisionFlashcardIds],
  );

  const visibleCards = useMemo(
    () => (onlyRevision ? deck.filter((card) => revisionSet.has(card.id)) : deck),
    [deck, onlyRevision, revisionSet],
  );

  const safeIndex = visibleCards.length > 0 ? Math.min(currentIndex, visibleCards.length - 1) : 0;
  const currentCard = visibleCards[safeIndex];
  const isMarkedForRevision = currentCard ? revisionSet.has(currentCard.id) : false;

  const handleNext = () => {
    if (visibleCards.length === 0) return;
    setIsFlipped(false);
    setSlideDir('next');
    setCurrentIndex((prev) => (prev + 1 < visibleCards.length ? prev + 1 : 0));
  };

  const handlePrev = () => {
    if (visibleCards.length === 0) return;
    setIsFlipped(false);
    setSlideDir('prev');
    setCurrentIndex((prev) => (prev - 1 >= 0 ? prev - 1 : visibleCards.length - 1));
  };

  const handleShuffle = () => {
    setDeck((prev) => shuffleItems(prev));
    setSlideDir('next');
    setCurrentIndex(0);
    setIsFlipped(false);
  };

  const handleTouchStart = (e: TouchEvent<HTMLDivElement>) => {
    const touch = e.touches[0];
    if (!touch) return;
    touchStartRef.current = { x: touch.clientX, y: touch.clientY };
    swipedRef.current = false;
  };

  const handleTouchEnd = (e: TouchEvent<HTMLDivElement>) => {
    const start = touchStartRef.current;
    touchStartRef.current = null;
    if (!start) return;
    const touch = e.changedTouches[0];
    if (!touch) return;
    const dx = touch.clientX - start.x;
    const dy = touch.clientY - start.y;
    if (Math.abs(dx) > 55 && Math.abs(dy) < 48) {
      swipedRef.current = true;
      if (dx < 0) {
        handleNext();
      } else {
        handlePrev();
      }
    }
  };

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === ' ' || e.key === 'Enter') {
        e.preventDefault();
        setIsFlipped((prev) => !prev);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        handleNext();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        handlePrev();
      } else if (e.key.toLowerCase() === 'r' && currentCard) {
        e.preventDefault();
        onToggleRevision(studySet.id, currentCard.id);
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  });

  const progressPercent =
    visibleCards.length > 0 ? Math.round(((safeIndex + 1) / visibleCards.length) * 100) : 0;

  return (
    <div className="max-w-[740px] mx-auto animate-card-in">
      {/* Top bar */}
      <div className="flex items-center justify-between gap-4 mb-2 sm:mb-5">
        <button
          type="button"
          onClick={onBackToLibrary}
          className="inline-flex items-center gap-1.5 min-h-[44px] sm:min-h-[38px] text-[13px] font-bold text-ink hover:text-poster-magenta transition-colors whitespace-nowrap shrink-0"
        >
          <ArrowLeft size={15} strokeWidth={2.5} aria-hidden="true" />
          Back to library
        </button>

        <div className="min-w-0 text-center hidden sm:block">
          <p className="text-[14px] font-bold text-ink truncate">{studySet.title}</p>
          <p className="text-[12px] font-mono text-ink-muted">Flashcards</p>
        </div>

        <button
          type="button"
          onClick={onStartQuiz}
          className="inline-flex items-center gap-1.5 min-h-[44px] sm:min-h-0 text-[13px] font-bold text-accent hover:text-poster-magenta transition-colors whitespace-nowrap shrink-0 underline underline-offset-4 decoration-2"
        >
          <Play size={13} fill="currentColor" aria-hidden="true" />
          Take quiz
        </button>
      </div>

      {/* Compact mobile deck context strip */}
      <div className="sm:hidden mb-4 flex items-center justify-between gap-2 min-w-0">
        <p className="text-[13px] font-bold text-ink truncate">{studySet.title}</p>
        <span className="text-[11px] font-mono font-semibold text-ink-muted whitespace-nowrap shrink-0">
          Flashcards
        </span>
      </div>

      {/* Controls & filter */}
      <div className="flex items-center justify-between gap-2.5 sm:gap-3 flex-wrap mb-4">
        <div className="inline-flex items-center gap-1 p-1 rounded-[3px] bg-surface-subtle border-2 border-ink shadow-[3px_3px_0_#161616]">
          <button
            type="button"
            onClick={() => {
              setOnlyRevision(false);
              setCurrentIndex(0);
              setIsFlipped(false);
            }}
            className={`min-h-[38px] sm:min-h-[32px] px-2.5 sm:px-3 py-1 rounded-[2px] text-[12.5px] sm:text-[13px] font-bold transition-colors whitespace-nowrap shrink-0 border-2 ${
              !onlyRevision
                ? 'bg-poster-yellow text-ink border-ink'
                : 'text-ink-secondary hover:text-ink border-transparent'
            }`}
          >
            All ({deck.length})
          </button>
          <button
            type="button"
            onClick={() => {
              setOnlyRevision(true);
              setCurrentIndex(0);
              setIsFlipped(false);
            }}
            className={`min-h-[38px] sm:min-h-[32px] px-2.5 sm:px-3 py-1 rounded-[2px] text-[12.5px] sm:text-[13px] font-bold transition-colors whitespace-nowrap shrink-0 border-2 ${
              onlyRevision
                ? 'bg-poster-yellow text-ink border-ink'
                : 'text-ink-secondary hover:text-ink border-transparent'
            }`}
          >
            For revision ({studySet.revisionFlashcardIds.length})
          </button>
        </div>

        <button
          type="button"
          onClick={handleShuffle}
          disabled={visibleCards.length < 2}
          className="poster-btn-secondary inline-flex items-center gap-1.5 min-h-[42px] sm:min-h-[38px] px-3.5 py-1.5 rounded-[3px] text-[13px] disabled:opacity-45 whitespace-nowrap shrink-0"
        >
          <Shuffle size={14} strokeWidth={2.3} aria-hidden="true" />
          Shuffle
        </button>
      </div>

      {/* Session progress */}
      <div className="mb-6">
        <div className="flex items-center justify-between text-[12px] text-ink font-mono font-semibold tabular-nums mb-2">
          <span>
            {visibleCards.length > 0 ? `Card ${safeIndex + 1} of ${visibleCards.length}` : '0 cards'}
          </span>
          <span>{studySet.revisionFlashcardIds.length} marked for revision</span>
        </div>
        <div className="w-full h-3 rounded-[2px] bg-surface border-2 border-ink overflow-hidden">
          <div
            className="h-full bg-poster-teal border-r-2 border-ink progress-fill-animated"
            style={{ width: `${progressPercent}%` }}
          />
        </div>
      </div>

      {/* Flashcard stage */}
      {!currentCard ? (
        <div className="surface-card rounded-[3px] p-12 text-center animate-card-in">
          <p className="font-display font-black text-[34px] uppercase text-ink">
            No cards marked for revision
          </p>
          <p className="mt-2 text-[14px] font-medium text-ink-muted">
            Switch back to all cards and flag concepts you want to drill again.
          </p>
          <button
            type="button"
            onClick={() => setOnlyRevision(false)}
            className="poster-btn-primary mt-5 min-h-[42px] px-5 py-2 rounded-[3px] text-[14px]"
          >
            Show all cards
          </button>
        </div>
      ) : (
        <>
          <div
            key={currentCard.id}
            onTouchStart={handleTouchStart}
            onTouchEnd={handleTouchEnd}
            className={`perspective-1200 flashcard-stage touch-pan-y ${
              slideDir === 'next' ? 'animate-slide-next' : 'animate-slide-prev'
            }`}
          >
            <button
              type="button"
              onClick={() => {
                if (swipedRef.current) {
                  swipedRef.current = false;
                  return;
                }
                setIsFlipped((prev) => !prev);
              }}
              aria-label={isFlipped ? 'Show card front' : 'Flip card to reveal answer'}
              className="w-full min-h-[300px] sm:min-h-[360px] text-left focus-visible:rounded-[3px] relative block"
            >
              <div
                className={`relative w-full min-h-[300px] sm:min-h-[360px] flashcard-inner transform-style-3d ${
                  isFlipped ? 'rotate-y-180' : ''
                }`}
              >
                {/* Front face */}
                <div className="surface-card rounded-[3px] overflow-hidden absolute inset-0 flex flex-col justify-between backface-hidden">
                  <div className="px-4 sm:px-6 py-3 halftone-yellow border-b-2 border-ink flex items-center justify-between gap-2 text-[11.5px] sm:text-[12px] font-mono font-bold text-ink">
                    <span className="shrink-0">Prompt</span>
                    <span className="truncate text-right">{currentCard.sourceReference}</span>
                  </div>

                  <div className="px-5 sm:px-10 py-5 sm:py-6 text-center max-w-[46ch] mx-auto overflow-y-auto">
                    <p className="font-display font-black text-[32px] sm:text-[44px] leading-[1.06] text-ink break-words">
                      {currentCard.front}
                    </p>
                  </div>

                  <div className="px-4 sm:px-6 py-3.5 sm:py-4 flex items-center justify-center gap-1.5 text-[11.5px] sm:text-[12px] font-mono font-semibold text-ink-muted">
                    <RotateCw size={13} strokeWidth={2.4} aria-hidden="true" className="shrink-0" />
                    <span className="sm:hidden">Tap to flip · Swipe left / right</span>
                    <span className="hidden sm:inline">Click or press Space to reveal answer</span>
                  </div>
                </div>

                {/* Back face */}
                <div className="bg-surface border-2 border-ink shadow-[5px_5px_0_#E83B78] rounded-[3px] overflow-hidden absolute inset-0 flex flex-col justify-between backface-hidden rotate-y-180">
                  <div className="px-4 sm:px-6 py-3 halftone-teal border-b-2 border-ink flex items-center justify-between gap-2 text-[11.5px] sm:text-[12px] font-mono font-bold text-ink">
                    <span className="shrink-0">Answer</span>
                    <span className="truncate text-right">{currentCard.sourceReference}</span>
                  </div>

                  <div className="px-5 sm:px-10 py-4 sm:py-6 text-center max-w-[48ch] mx-auto overflow-y-auto flex-1 flex flex-col justify-center">
                    <p className="font-display font-black text-[30px] sm:text-[42px] leading-[1.08] text-ink break-words">
                      {currentCard.back}
                    </p>
                    {currentCard.explanation && (
                      <p className="mt-3 sm:mt-4 text-[13.5px] sm:text-[14px] font-medium leading-relaxed text-ink-secondary">
                        {currentCard.explanation}
                      </p>
                    )}
                  </div>

                  <div className="px-4 sm:px-6 py-3.5 sm:py-4 flex items-center justify-center gap-1.5 text-[11.5px] sm:text-[12px] font-mono font-semibold text-ink-muted">
                    <RotateCw size={13} strokeWidth={2.4} aria-hidden="true" className="shrink-0" />
                    <span className="sm:hidden">Tap to flip back</span>
                    <span className="hidden sm:inline">Click to flip back</span>
                  </div>
                </div>
              </div>
            </button>
          </div>

          {/* Bottom actions */}
          <div className="mt-6 grid grid-cols-2 gap-3 sm:flex sm:items-center sm:justify-between">
            <button
              type="button"
              onClick={handlePrev}
              className="poster-btn-secondary order-1 sm:order-none inline-flex items-center justify-center gap-1.5 min-h-[48px] sm:min-h-[44px] px-4 py-2 rounded-[3px] text-[14px] whitespace-nowrap shrink-0"
            >
              <ArrowLeft size={15} strokeWidth={2.4} aria-hidden="true" />
              Previous
            </button>

            <button
              key={revisionBump}
              type="button"
              onClick={() => {
                setRevisionBump((n) => n + 1);
                onToggleRevision(studySet.id, currentCard.id);
              }}
              aria-pressed={isMarkedForRevision}
              className={`col-span-2 order-3 sm:order-none inline-flex items-center justify-center gap-1.5 min-h-[46px] sm:min-h-[44px] px-4 py-2 rounded-[3px] text-[14px] font-bold border-2 border-ink transition-all whitespace-nowrap shrink-0 ${
                revisionBump > 0 ? 'animate-stamp' : ''
              } ${
                isMarkedForRevision
                  ? 'bg-poster-yellow text-ink shadow-[3px_3px_0_#E83B78]'
                  : 'bg-surface text-ink shadow-[2px_2px_0_#161616] hover:bg-surface-subtle'
              }`}
            >
              <Flag
                size={14}
                strokeWidth={2.4}
                fill={isMarkedForRevision ? 'currentColor' : 'none'}
                aria-hidden="true"
              />
              {isMarkedForRevision ? 'Marked for revision' : 'Mark for revision'}
            </button>

            <button
              type="button"
              onClick={handleNext}
              className="poster-btn-primary order-2 sm:order-none inline-flex items-center justify-center gap-1.5 min-h-[48px] sm:min-h-[44px] px-5 py-2 rounded-[3px] text-[14px] whitespace-nowrap shrink-0"
            >
              Next
              <ArrowRight size={15} strokeWidth={2.5} aria-hidden="true" />
            </button>
          </div>

          <p className="mt-4 text-center text-[12px] text-ink-muted font-mono font-semibold hidden sm:block">
            Keys: Space flip · Arrows navigate · R mark for revision
          </p>
        </>
      )}
    </div>
  );
}
