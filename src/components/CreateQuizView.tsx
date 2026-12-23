import type { InputMethod, QuizConfig, UploadedFilePayload } from '../types';
import { QuizComposer } from './QuizComposer';

interface CreateQuizViewProps {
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
}

export function CreateQuizView({
  onGenerate,
  isGenerating,
  generationError,
  onClearError,
}: CreateQuizViewProps) {
  return (
    <div className="max-w-[840px] mx-auto animate-card-in">
      <div className="mb-7">
        <h1 className="font-display font-black text-[46px] sm:text-[58px] leading-[0.95] uppercase poster-title-shadow animate-poster-slam">
          Create a quiz
        </h1>
        <p className="mt-3 text-[15px] font-medium leading-relaxed text-ink-secondary max-w-[60ch]">
          Choose an input method below. Questions and flashcards are strictly grounded in your material, with source references and explanations for every answer.
        </p>
      </div>

      <div className="animate-stagger" style={{ '--stagger-i': 1 } as React.CSSProperties}>
        <QuizComposer
          onGenerate={onGenerate}
          isGenerating={isGenerating}
          externalError={generationError}
          onClearExternalError={onClearError}
        />
      </div>

      <div className="mt-8 grid grid-cols-1 sm:grid-cols-3 gap-4 text-[13px] leading-relaxed">
        <div
          className="surface-card-sm rounded-[3px] p-4 halftone-teal animate-stagger"
          style={{ '--stagger-i': 2 } as React.CSSProperties}
        >
          <p className="font-display font-black text-[22px] leading-none uppercase text-ink mb-1.5">
            01. Grounded extraction
          </p>
          <p className="font-medium text-ink-secondary">
            We focus on definitions, core concepts, and relationships directly present in your text, photos, or PDFs.
          </p>
        </div>
        <div
          className="surface-card-sm rounded-[3px] p-4 halftone-yellow animate-stagger"
          style={{ '--stagger-i': 3 } as React.CSSProperties}
        >
          <p className="font-display font-black text-[22px] leading-none uppercase text-ink mb-1.5">
            02. Preview first
          </p>
          <p className="font-medium text-ink-secondary">
            For photos and PDFs, you can extract and edit the transcribed text before generating questions.
          </p>
        </div>
        <div
          className="surface-card-sm rounded-[3px] p-4 bg-surface animate-stagger"
          style={{ '--stagger-i': 4 } as React.CSSProperties}
        >
          <p className="font-display font-black text-[22px] leading-none uppercase text-ink mb-1.5">
            03. Honest checks
          </p>
          <p className="font-medium text-ink-secondary">
            If a page is blurry or too brief to write solid questions, you get a clear notice instead of invented facts.
          </p>
        </div>
      </div>
    </div>
  );
}
