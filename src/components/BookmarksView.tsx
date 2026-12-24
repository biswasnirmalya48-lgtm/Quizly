import { useMemo, useState } from 'react';
import { Bookmark, Play } from 'lucide-react';
import type { QuizQuestion, StudySet } from '../types';
import { formatDifficultyLabel } from '../utils/quizLogic';

interface BookmarksViewProps {
  studySets: StudySet[];
  onToggleBookmark: (studySetId: string, questionId: string) => void;
  onPracticeBookmarked: (studySet: StudySet, questions: QuizQuestion[]) => void;
  onGoToLibrary: () => void;
}

export function BookmarksView({
  studySets,
  onToggleBookmark,
  onPracticeBookmarked,
  onGoToLibrary,
}: BookmarksViewProps) {
  const [selectedSetId, setSelectedSetId] = useState<string>('all');

  const groups = useMemo(() => {
    return studySets
      .map((set) => ({
        studySet: set,
        questions: set.questions.filter((q) => set.bookmarkedQuestionIds.includes(q.id)),
      }))
      .filter((group) => group.questions.length > 0);
  }, [studySets]);

  const totalBookmarks = useMemo(
    () => groups.reduce((sum, g) => sum + g.questions.length, 0),
    [groups],
  );

  const visibleGroups =
    selectedSetId === 'all'
      ? groups
      : groups.filter((group) => group.studySet.id === selectedSetId);

  return (
    <div className="max-w-[880px] mx-auto animate-card-in">
      <div className="mb-7">
        <h1 className="font-display font-black text-[46px] sm:text-[58px] leading-[0.95] uppercase poster-title-shadow animate-poster-slam">
          Bookmarked questions
        </h1>
        <p className="mt-2.5 text-[15px] font-medium text-ink-secondary tabular-nums">
          {totalBookmarks === 0
            ? 'Save tricky questions during any quiz to revisit them here.'
            : `${totalBookmarks} saved ${totalBookmarks === 1 ? 'question' : 'questions'} across ${groups.length} ${groups.length === 1 ? 'study set' : 'study sets'}.`}
        </p>
      </div>

      {groups.length === 0 ? (
        <div className="surface-card rounded-[3px] p-10 text-center">
          <div className="w-11 h-11 rounded-[3px] bg-poster-yellow border-2 border-ink shadow-[2px_2px_0_#161616] text-ink flex items-center justify-center mx-auto mb-3.5">
            <Bookmark size={18} strokeWidth={2.3} aria-hidden="true" />
          </div>
          <p className="font-display font-black text-[32px] uppercase text-ink">
            Nothing bookmarked yet
          </p>
          <p className="mt-2 text-[14px] font-medium text-ink-muted max-w-[44ch] mx-auto">
            Click the bookmark icon on any question while practicing to build a focused review list.
          </p>
          <button
            type="button"
            onClick={onGoToLibrary}
            className="poster-btn-primary mt-5 min-h-[42px] px-5 py-2 rounded-[3px] text-[14px] whitespace-nowrap shrink-0"
          >
            Open library
          </button>
        </div>
      ) : (
        <div className="space-y-6">
          {groups.length > 1 && (
            <div className="flex items-center gap-2 overflow-x-auto no-scrollbar sm:overflow-visible sm:flex-wrap pb-1 sm:pb-0 max-w-full">
              <button
                type="button"
                onClick={() => setSelectedSetId('all')}
                className={`min-h-[36px] px-3.5 py-1 rounded-[3px] text-[13px] font-bold border-2 border-ink transition-colors whitespace-nowrap shrink-0 ${
                  selectedSetId === 'all'
                    ? 'bg-poster-yellow text-ink shadow-[2px_2px_0_#E83B78]'
                    : 'bg-surface text-ink-secondary hover:text-ink'
                }`}
              >
                All sets ({totalBookmarks})
              </button>
              {groups.map((group) => (
                <button
                  key={group.studySet.id}
                  type="button"
                  onClick={() => setSelectedSetId(group.studySet.id)}
                  className={`min-h-[36px] px-3.5 py-1 rounded-[3px] text-[13px] font-bold border-2 border-ink transition-colors whitespace-nowrap shrink-0 ${
                    selectedSetId === group.studySet.id
                      ? 'bg-poster-yellow text-ink shadow-[2px_2px_0_#E83B78]'
                      : 'bg-surface text-ink-secondary hover:text-ink'
                  }`}
                >
                  {group.studySet.title} ({group.questions.length})
                </button>
              ))}
            </div>
          )}

          {visibleGroups.map(({ studySet, questions }, idx) => (
            <section
              key={studySet.id}
              style={{ '--stagger-i': idx } as React.CSSProperties}
              className="surface-card-interactive rounded-[3px] overflow-hidden animate-stagger"
            >
              <div className="px-5 py-3.5 halftone-teal border-b-2 border-ink flex items-center justify-between gap-4 flex-wrap">
                <div className="min-w-0">
                  <h2 className="text-[17px] font-bold text-ink truncate">
                    {studySet.title}
                  </h2>
                  <p className="text-[12px] font-mono font-semibold text-ink-secondary tabular-nums">
                    {studySet.subject} · {questions.length} saved
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onPracticeBookmarked(studySet, questions)}
                  className="poster-btn-primary inline-flex items-center gap-1.5 min-h-[36px] px-3.5 py-1.5 rounded-[3px] text-[13px] whitespace-nowrap shrink-0"
                >
                  <Play size={13} fill="currentColor" aria-hidden="true" />
                  Quiz saved
                </button>
              </div>

              <ul className="divide-y-2 divide-ink/15 bg-surface">
                {questions.map((question) => (
                  <li key={question.id} className="p-5">
                    <div className="flex items-start justify-between gap-4">
                      <div className="min-w-0 flex-1">
                        <p className="text-[12px] font-mono font-semibold text-ink-muted mb-1">
                          {formatDifficultyLabel(question.difficulty)}
                          <span aria-hidden="true"> · </span>
                          {question.sourceReference}
                        </p>
                        <p className="text-[16px] font-bold leading-snug text-ink break-words">
                          {question.prompt}
                        </p>
                        <p className="mt-2.5 text-[14px] text-success font-bold break-words">
                          Answer: {question.correctAnswer}
                        </p>
                        <p className="mt-1 text-[13px] font-medium leading-relaxed text-ink-secondary break-words">
                          {question.explanation}
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={() => onToggleBookmark(studySet.id, question.id)}
                        aria-label={`Remove bookmark for "${question.prompt}"`}
                        title="Remove bookmark"
                        className="min-h-[42px] min-w-[42px] sm:min-h-[38px] sm:min-w-[38px] inline-flex items-center justify-center rounded-[3px] text-ink bg-poster-yellow border-2 border-ink shadow-[2px_2px_0_#E83B78] hover:bg-surface-subtle transition-colors shrink-0"
                      >
                        <Bookmark size={16} fill="currentColor" strokeWidth={2.2} aria-hidden="true" />
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
