import { BookOpen, Bookmark, Home, Plus } from 'lucide-react';
import type { AppView } from '../types';
import { Logo } from './Logo';

interface SidebarProps {
  activeView: AppView;
  studySetCount: number;
  bookmarkCount: number;
  onNavigate: (view: AppView) => void;
}

const NAV_ITEMS: Array<{
  id: 'home' | 'create' | 'library' | 'bookmarks';
  label: string;
  icon: typeof Home;
}> = [
  { id: 'home', label: 'Home', icon: Home },
  { id: 'create', label: 'Create quiz', icon: Plus },
  { id: 'library', label: 'Library', icon: BookOpen },
  { id: 'bookmarks', label: 'Bookmarks', icon: Bookmark },
];

export function Sidebar({
  activeView,
  studySetCount,
  bookmarkCount,
  onNavigate,
}: SidebarProps) {
  const isNavActive = (itemId: string) => {
    if (activeView === itemId) return true;
    if (itemId === 'create' && activeView === 'generating') return true;
    return false;
  };

  return (
    <>
      {/* Desktop comic-poster sidebar */}
      <aside className="hidden md:flex md:flex-col md:w-[238px] md:shrink-0 md:border-r-2 md:border-ink md:bg-surface md:min-h-screen md:sticky md:top-0 md:h-screen">
        {/* Bold taxi-stripe top band */}
        <div className="h-2.5 w-full halftone-stripe border-b-2 border-ink shrink-0" aria-hidden="true" />

        <div className="flex flex-col flex-1 px-4 py-6">
          <div className="px-2 mb-7">
            <button
              type="button"
              onClick={() => onNavigate('home')}
              className="inline-flex items-center text-left focus-visible:rounded-sm"
              aria-label="Go to QUIZLY home"
            >
              <Logo />
            </button>
          </div>

          <nav aria-label="Primary navigation" className="flex flex-col gap-2 flex-1">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = isNavActive(item.id);
              const count =
                item.id === 'library'
                  ? studySetCount
                  : item.id === 'bookmarks'
                    ? bookmarkCount
                    : null;

              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onNavigate(item.id)}
                  aria-current={active ? 'page' : undefined}
                  className={`group flex items-center justify-between gap-2.5 w-full min-h-[42px] px-3.5 py-2 rounded-[3px] text-[14px] font-bold transition-all duration-200 whitespace-nowrap shrink-0 border-2 ${
                    active
                      ? 'bg-poster-yellow text-ink border-ink shadow-[3px_3px_0_#E83B78] -translate-x-[1px] -translate-y-[1px]'
                      : 'bg-transparent text-ink-secondary border-transparent hover:bg-surface-subtle hover:text-ink hover:border-ink hover:-translate-x-[1px] hover:-translate-y-[1px] hover:shadow-[2px_2px_0_#161616]'
                  }`}
                >
                  <span className="inline-flex items-center gap-2.5 min-w-0">
                    <Icon
                      size={17}
                      strokeWidth={2.2}
                      className={`transition-transform duration-200 group-hover:scale-110 group-hover:-rotate-6 ${
                        active ? 'text-ink' : 'text-ink-muted group-hover:text-ink'
                      }`}
                      aria-hidden="true"
                    />
                    <span className="truncate">{item.label}</span>
                  </span>
                  {count !== null && count > 0 && (
                    <span
                      className={`text-[12px] font-mono font-semibold tabular-nums ${
                        active ? 'text-ink' : 'text-ink-muted'
                      }`}
                    >
                      {count}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          {/* Compact poster edition footer accent */}
          <div className="mt-4 border-2 border-ink bg-surface-subtle overflow-hidden group shadow-[3px_3px_0_#161616] transition-transform duration-200 hover:-translate-y-0.5">
            <div className="relative h-20 w-full overflow-hidden border-b-2 border-ink">
              <img
                src="/assets/aistudio/image_b870abfd.png"
                alt="Retro-futuristic Mumbai illustration"
                className="w-full h-full object-cover object-center transition-transform duration-500 group-hover:scale-110"
                referrerPolicy="no-referrer"
              />
              <div className="absolute inset-0 halftone-overlay opacity-40 pointer-events-none" />
            </div>
            <p className="px-3 py-2.5 text-[12px] font-semibold leading-snug text-ink">
              Study less randomly.
              <br />
              Remember more.
            </p>
          </div>
        </div>
      </aside>

      {/* Mobile compact header */}
      <header className="md:hidden sticky top-0 z-30 flex items-center justify-between px-4 h-[54px] bg-surface border-b-2 border-ink">
        <button
          type="button"
          onClick={() => onNavigate('home')}
          className="inline-flex items-center focus-visible:rounded-sm"
          aria-label="Go to QUIZLY home"
        >
          <Logo />
        </button>
        <button
          type="button"
          onClick={() => onNavigate('create')}
          className="poster-btn-primary inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1.5 rounded-[3px] text-[13px] whitespace-nowrap shrink-0"
        >
          <Plus size={15} strokeWidth={2.6} aria-hidden="true" />
          New quiz
        </button>
      </header>

      {/* Mobile bottom navigation bar */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-0 inset-x-0 z-30 h-[58px] bg-surface border-t-2 border-ink grid grid-cols-4 px-1"
      >
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = isNavActive(item.id);
          const shortLabel = item.id === 'create' ? 'Create' : item.label;

          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onNavigate(item.id)}
              aria-current={active ? 'page' : undefined}
              className={`flex flex-col items-center justify-center gap-0.5 min-h-[44px] text-[11px] font-bold transition-colors whitespace-nowrap shrink-0 ${
                active ? 'text-ink bg-poster-yellow/65 border-x border-ink/20' : 'text-ink-muted'
              }`}
            >
              <Icon size={18} strokeWidth={active ? 2.4 : 1.9} aria-hidden="true" />
              <span>{shortLabel}</span>
            </button>
          );
        })}
      </nav>
    </>
  );
}
