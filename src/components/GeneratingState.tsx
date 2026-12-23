import { useEffect, useState } from 'react';
import { Check } from 'lucide-react';

interface GeneratingStateProps {
  sourceLabel: string;
  questionCount: number;
}

const STAGES = [
  'Reading your source material',
  'Identifying key concepts and definitions',
  'Drafting grounded questions and distractors',
  'Writing explanations and flashcards',
];

export function GeneratingState({ sourceLabel, questionCount }: GeneratingStateProps) {
  const [stageIndex, setStageIndex] = useState(0);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setStageIndex((current) => (current < STAGES.length - 1 ? current + 1 : current));
    }, 1800);
    return () => window.clearInterval(timer);
  }, []);

  return (
    <section
      aria-live="polite"
      className="max-w-[680px] mx-auto py-8 md:py-14 animate-card-in"
    >
      <div className="mb-8">
        <p className="text-[13px] font-mono font-semibold text-ink-muted mb-2 truncate">
          {sourceLabel} · {questionCount} questions
        </p>
        <h1 className="font-display font-black text-[46px] sm:text-[56px] leading-[0.95] uppercase poster-title-shadow">
          Building your quiz
        </h1>
        <p className="mt-3 text-[15px] font-medium text-ink-secondary">
          Every question is checked against the material you provided.
        </p>
      </div>

      {/* Stage checklist */}
      <div className="surface-card rounded-[3px] p-6 mb-6">
        <ul className="space-y-3.5">
          {STAGES.map((stage, idx) => {
            const done = idx < stageIndex;
            const active = idx === stageIndex;
            return (
              <li
                key={stage}
                className={`flex items-center gap-3 text-[14px] transition-opacity ${
                  idx > stageIndex ? 'opacity-45' : 'opacity-100'
                }`}
              >
                <span
                  className={`w-6 h-6 rounded-[2px] flex items-center justify-center shrink-0 border-2 border-ink transition-all duration-300 ${
                    done
                      ? 'bg-success text-white animate-stamp'
                      : active
                        ? 'bg-poster-yellow text-ink shadow-[2px_2px_0_#E83B78] animate-stage-pulse'
                        : 'bg-surface-subtle text-ink-muted'
                  }`}
                  aria-hidden="true"
                >
                  {done ? (
                    <Check size={13} strokeWidth={3} />
                  ) : (
                    <span className="text-[11px] font-mono font-bold tabular-nums">{idx + 1}</span>
                  )}
                </span>
                <span className={active ? 'font-bold text-ink' : 'font-medium text-ink-secondary'}>
                  {stage}
                </span>
              </li>
            );
          })}
        </ul>
      </div>

      {/* Screenprint skeleton card */}
      <div className="surface-card rounded-[3px] p-6 md:p-8" aria-hidden="true">
        <div className="h-3.5 w-28 bg-surface-muted border border-ink/20 animate-soft-pulse mb-5" />
        <div className="h-7 w-4/5 bg-surface-muted border border-ink/20 animate-soft-pulse mb-2.5" />
        <div className="h-7 w-2/3 bg-surface-muted border border-ink/20 animate-soft-pulse mb-8" />
        <div className="space-y-3">
          {[0, 1, 2, 3].map((row) => (
            <div
              key={row}
              className="h-12 w-full rounded-[3px] bg-surface-subtle border-2 border-ink/20 animate-soft-pulse"
            />
          ))}
        </div>
      </div>
    </section>
  );
}
