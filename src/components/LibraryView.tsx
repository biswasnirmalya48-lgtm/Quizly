import { useMemo, useState } from 'react';
import {
  Check,
  Download,
  Layers,
  Pencil,
  Play,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import type { StudySet } from '../types';
import {
  filterStudySets,
  formatDifficultyLabel,
  formatRelativeDate,
  formatTypeLabel,
} from '../utils/quizLogic';
import { exportStudySetAsJson } from '../utils/storage';
import { ConfirmDialog } from './ConfirmDialog';

interface LibraryViewProps {
  studySets: StudySet[];
  onStartQuiz: (studySet: StudySet) => void;
  onStartFlashcards: (studySet: StudySet) => void;
  onRenameStudySet: (id: string, nextTitle: string) => void;
  onDeleteStudySet: (id: string) => void;
  onCreateNew: () => void;
}

type LibraryFilter = 'all' | 'saved' | 'bookmarked' | 'sample';

export function LibraryView({
  studySets,
  onStartQuiz,
  onStartFlashcards,
  onRenameStudySet,
  onDeleteStudySet,
  onCreateNew,
}: LibraryViewProps) {
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<LibraryFilter>('all');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftTitle, setDraftTitle] = useState('');
  const [pendingDelete, setPendingDelete] = useState<StudySet | null>(null);

  const filteredSets = useMemo(
    () => filterStudySets(studySets, query, filter),
    [studySets, query, filter],
  );

  const startEditing = (set: StudySet) => {
    setEditingId(set.id);
    setDraftTitle(set.title);
  };

  const commitRename = () => {
    if (!editingId) return;
    const trimmed = draftTitle.trim();
    if (trimmed) {
      onRenameStudySet(editingId, trimmed);
    }
    setEditingId(null);
    setDraftTitle('');
  };

  const cancelRename = () => {
    setEditingId(null);
    setDraftTitle('');
  };

  return (
    <div className="max-w-[940px] mx-auto animate-card-in">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-7">
        <div>
          <h1 className="font-display font-black text-[46px] sm:text-[58px] leading-[0.95] uppercase poster-title-shadow animate-poster-slam">
            Study library
          </h1>
          <p className="mt-2.5 text-[15px] font-medium text-ink-secondary">
            {studySets.length} {studySets.length === 1 ? 'study set' : 'study sets'} saved on this device.
          </p>
        </div>

        <button
          type="button"
          onClick={onCreateNew}
          className="poster-btn-primary inline-flex items-center justify-center gap-1.5 min-h-[42px] px-4 py-2 rounded-[3px] text-[14px] whitespace-nowrap shrink-0"
        >
          <Plus size={16} strokeWidth={2.5} aria-hidden="true" />
          New study set
        </button>
      </div>

      {/* Search & filter controls */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 mb-6">
        <div className="relative flex-1 w-full md:max-w-[400px]">
          <Search
            size={15}
            strokeWidth={2.4}
            className="absolute left-3.5 top-1/2 -translate-y-1/2 text-ink pointer-events-none"
            aria-hidden="true"
          />
          <label htmlFor="library-search" className="sr-only">
            Search study sets
          </label>
          <input
            id="library-search"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search study sets..."
            className="w-full min-h-[44px] sm:min-h-[42px] pl-9 pr-3 rounded-[3px] border-2 border-ink bg-surface shadow-[3px_3px_0_#161616] text-[16px] sm:text-[14px] font-medium text-ink placeholder:text-ink-muted focus:outline-none"
          />
        </div>

        <div
          role="tablist"
          aria-label="Filter study sets"
          className="flex md:inline-flex items-center gap-1 p-1 rounded-[3px] bg-surface-subtle border-2 border-ink shadow-[3px_3px_0_#161616] w-full md:w-auto max-w-full overflow-x-auto no-scrollbar"
        >
          {[
            { id: 'all' as const, label: 'All' },
            { id: 'saved' as const, label: 'Saved' },
            { id: 'bookmarked' as const, label: 'Bookmarked' },
            { id: 'sample' as const, label: 'Sample' },
          ].map((tab) => {
            const active = filter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setFilter(tab.id)}
                className={`flex-1 md:flex-none min-h-[38px] md:min-h-[32px] px-2 sm:px-3 py-1 rounded-[2px] text-[12px] sm:text-[13px] font-bold transition-colors whitespace-nowrap shrink-0 border-2 ${
                  active
                    ? 'bg-poster-yellow text-ink border-ink'
                    : 'text-ink-secondary hover:text-ink border-transparent'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Results list */}
      {filteredSets.length === 0 ? (
        <div className="surface-card rounded-[3px] p-10 text-center">
          <p className="font-display font-black text-[34px] uppercase text-ink">
            No matching study sets
          </p>
          <p className="mt-2 text-[14px] font-medium text-ink-muted max-w-[44ch] mx-auto">
            {query || filter !== 'all'
              ? 'Try clearing your search or switching to another filter tab.'
              : 'Create your first quiz from lecture notes, photos, or PDFs to build your library.'}
          </p>
          <div className="mt-5 flex items-center justify-center gap-3">
            {(query || filter !== 'all') && (
              <button
                type="button"
                onClick={() => {
                  setQuery('');
                  setFilter('all');
                }}
                className="poster-btn-secondary min-h-[40px] px-4 py-2 rounded-[3px] text-[14px] whitespace-nowrap shrink-0"
              >
                Reset filters
              </button>
            )}
            <button
              type="button"
              onClick={onCreateNew}
              className="poster-btn-primary min-h-[40px] px-4 py-2 rounded-[3px] text-[14px] whitespace-nowrap shrink-0"
            >
              Create quiz
            </button>
          </div>
        </div>
      ) : (
        <div className="surface-card rounded-[3px] divide-y-2 divide-ink/20 overflow-hidden">
          {filteredSets.map((set, idx) => {
            const isEditing = editingId === set.id;
            return (
              <article
                key={set.id}
                style={{ '--stagger-i': idx } as React.CSSProperties}
                className="p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 bg-surface transition-colors hover:bg-surface-subtle/35 animate-stagger"
              >
                <div className="min-w-0 flex-1">
                  {isEditing ? (
                    <div className="flex items-center gap-2 max-w-[460px]">
                      <label htmlFor={`rename-${set.id}`} className="sr-only">
                        Rename study set
                      </label>
                      <input
                        id={`rename-${set.id}`}
                        type="text"
                        value={draftTitle}
                        onChange={(e) => setDraftTitle(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') commitRename();
                          if (e.key === 'Escape') cancelRename();
                        }}
                        autoFocus
                        className="flex-1 min-w-0 min-h-[42px] sm:min-h-[38px] px-3 rounded-[3px] border-2 border-ink bg-surface text-[16px] sm:text-[15px] font-bold text-ink focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={commitRename}
                        aria-label="Save new title"
                        className="poster-btn-primary min-h-[42px] min-w-[42px] sm:min-h-[38px] sm:min-w-[38px] inline-flex items-center justify-center rounded-[3px] shrink-0"
                      >
                        <Check size={16} strokeWidth={2.6} aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={cancelRename}
                        aria-label="Cancel rename"
                        className="poster-btn-secondary min-h-[42px] min-w-[42px] sm:min-h-[38px] sm:min-w-[38px] inline-flex items-center justify-center rounded-[3px] shrink-0"
                      >
                        <X size={16} strokeWidth={2.4} aria-hidden="true" />
                      </button>
                    </div>
                  ) : (
                    <div className="flex items-baseline gap-2 min-w-0 flex-wrap">
                      <button
                        type="button"
                        onClick={() => onStartQuiz(set)}
                        className="text-left text-[18px] font-bold text-ink hover:text-accent transition-colors"
                      >
                        {set.title}
                      </button>
                      {set.isSample && (
                        <span className="text-[12px] font-mono text-ink-muted">(Sample)</span>
                      )}
                    </div>
                  )}

                  <p className="mt-1 text-[13px] font-medium text-ink-muted tabular-nums">
                    {set.subject}
                    <span aria-hidden="true"> · </span>
                    {set.questions.length} questions
                    <span aria-hidden="true"> · </span>
                    {formatDifficultyLabel(set.difficulty)}
                    <span aria-hidden="true"> · </span>
                    {formatTypeLabel(set.format)}
                    <span aria-hidden="true"> · </span>
                    {formatRelativeDate(set.updatedAt)}
                  </p>

                  {set.bookmarkedQuestionIds.length > 0 || set.lastAttempt ? (
                    <p className="mt-1.5 text-[12px] font-bold text-accent tabular-nums">
                      {set.lastAttempt && (
                        <span>
                          Last score {set.lastAttempt.accuracy}% ({set.lastAttempt.correct}/{set.lastAttempt.total})
                        </span>
                      )}
                      {set.lastAttempt && set.bookmarkedQuestionIds.length > 0 && (
                        <span aria-hidden="true"> · </span>
                      )}
                      {set.bookmarkedQuestionIds.length > 0 && (
                        <span className="text-poster-magenta">
                          {set.bookmarkedQuestionIds.length} bookmarked
                        </span>
                      )}
                    </p>
                  ) : null}
                </div>

                <div className="flex items-center justify-between md:justify-end gap-2 flex-wrap shrink-0">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onStartQuiz(set)}
                      aria-label={`Start quiz for ${set.title}`}
                      className="poster-btn-primary inline-flex items-center gap-1.5 min-h-[42px] sm:min-h-[38px] px-3.5 py-1.5 rounded-[3px] text-[13px] whitespace-nowrap shrink-0"
                    >
                      <Play size={13} fill="currentColor" aria-hidden="true" />
                      Practice
                    </button>
                    <button
                      type="button"
                      onClick={() => onStartFlashcards(set)}
                      aria-label={`Study flashcards for ${set.title}`}
                      className="poster-btn-secondary inline-flex items-center gap-1.5 min-h-[42px] sm:min-h-[38px] px-3 py-1.5 rounded-[3px] text-[13px] whitespace-nowrap shrink-0"
                    >
                      <Layers size={14} strokeWidth={2.2} aria-hidden="true" />
                      Flashcards
                    </button>
                  </div>

                  <div className="flex items-center gap-1 pl-0 md:pl-1">
                    <button
                      type="button"
                      onClick={() => startEditing(set)}
                      aria-label={`Rename ${set.title}`}
                      title="Rename"
                      className="min-h-[42px] min-w-[42px] sm:min-h-[36px] sm:min-w-[36px] inline-flex items-center justify-center rounded-[2px] border border-transparent text-ink-secondary hover:text-ink hover:bg-surface-subtle hover:border-ink transition-colors"
                    >
                      <Pencil size={15} strokeWidth={2.2} aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => exportStudySetAsJson(set)}
                      aria-label={`Export ${set.title} as JSON`}
                      title="Export JSON"
                      className="min-h-[42px] min-w-[42px] sm:min-h-[36px] sm:min-w-[36px] inline-flex items-center justify-center rounded-[2px] border border-transparent text-ink-secondary hover:text-ink hover:bg-surface-subtle hover:border-ink transition-colors"
                    >
                      <Download size={15} strokeWidth={2.2} aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setPendingDelete(set)}
                      aria-label={`Delete ${set.title}`}
                      title="Delete"
                      className="min-h-[42px] min-w-[42px] sm:min-h-[36px] sm:min-w-[36px] inline-flex items-center justify-center rounded-[2px] border border-transparent text-ink-secondary hover:text-error hover:bg-error-soft hover:border-ink transition-colors"
                    >
                      <Trash2 size={15} strokeWidth={2.2} aria-hidden="true" />
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(pendingDelete)}
        title="Delete study set?"
        description={
          pendingDelete
            ? `"${pendingDelete.title}" and its flashcards and bookmarks will be removed from this device.`
            : ''
        }
        confirmLabel="Delete set"
        destructive
        onCancel={() => setPendingDelete(null)}
        onConfirm={() => {
          if (pendingDelete) {
            onDeleteStudySet(pendingDelete.id);
          }
          setPendingDelete(null);
        }}
      />
    </div>
  );
}
