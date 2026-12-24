import { useRef, useState } from 'react';
import type { ChangeEvent, DragEvent } from 'react';
import {
  AlertCircle,
  ArrowRight,
  FileText,
  Image as ImageIcon,
  Loader2,
  Type,
  Upload,
  X,
} from 'lucide-react';
import type {
  Difficulty,
  InputMethod,
  QuestionFormat,
  QuizConfig,
  UploadedFilePayload,
} from '../types';
import {
  ClientApiError,
  MAX_UPLOAD_BYTES,
  SUPPORTED_DOC_TYPES,
  SUPPORTED_IMAGE_TYPES,
  extractTextFromUploadedFile,
  readFileAsBase64,
  readTextFile,
} from '../utils/api';
import { countWords } from '../utils/quizLogic';
import { SAMPLE_NOTE_OPTIONS } from '../utils/sampleContent';

interface QuizComposerProps {
  initialMethod?: InputMethod;
  showMethodTabs?: boolean;
  compactHeader?: boolean;
  onGenerate: (params: {
    sourceText: string;
    file: UploadedFilePayload | null;
    sourceType: InputMethod;
    sourceName?: string;
    config: QuizConfig;
  }) => void;
  isGenerating?: boolean;
  externalError?: string | null;
  onClearExternalError?: () => void;
}

const QUESTION_COUNTS = [5, 8, 12, 16];

export function QuizComposer({
  initialMethod = 'text',
  showMethodTabs = true,
  onGenerate,
  isGenerating = false,
  externalError = null,
  onClearExternalError,
}: QuizComposerProps) {
  const [method, setMethod] = useState<InputMethod>(initialMethod);
  const [sourceText, setSourceText] = useState('');
  const [uploadedFile, setUploadedFile] = useState<UploadedFilePayload | null>(null);
  const [imagePreviewUrl, setImagePreviewUrl] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isExtracting, setIsExtracting] = useState(false);
  const [extractedPreviewActive, setExtractedPreviewActive] = useState(false);
  const [extractedTitleHint, setExtractedTitleHint] = useState('');
  const [localError, setLocalError] = useState<string | null>(null);

  const [config, setConfig] = useState<QuizConfig>({
    questionCount: 8,
    difficulty: 'mixed',
    format: 'multiple_choice',
    subject: '',
  });

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const activeError = localError || externalError;

  const clearErrors = () => {
    if (localError) setLocalError(null);
    if (externalError && onClearExternalError) onClearExternalError();
  };

  const resetUploadedFile = () => {
    if (imagePreviewUrl) {
      URL.revokeObjectURL(imagePreviewUrl);
    }
    setUploadedFile(null);
    setImagePreviewUrl(null);
    setExtractedPreviewActive(false);
    setExtractedTitleHint('');
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleFileSelection = async (file: File) => {
    clearErrors();

    if (file.size > MAX_UPLOAD_BYTES) {
      setLocalError('This file exceeds 10 MB. Please choose a smaller image or PDF.');
      return;
    }

    const isImage = SUPPORTED_IMAGE_TYPES.has(file.type);
    const isPdf = file.type === 'application/pdf';
    const isTextDoc =
      SUPPORTED_DOC_TYPES.has(file.type) || /\.(txt|md)$/i.test(file.name);

    if (!isImage && !isPdf && !isTextDoc) {
      setLocalError(
        'Unsupported file format. Upload a PNG, JPEG, or WebP photo, a PDF, or a .txt / .md file.',
      );
      return;
    }

    try {
      if (isTextDoc && !isPdf) {
        const text = await readTextFile(file);
        if (!text.trim()) {
          setLocalError('That text file appears to be empty.');
          return;
        }
        resetUploadedFile();
        setMethod('document');
        setSourceText(text.trim());
        setExtractedPreviewActive(true);
        setExtractedTitleHint(file.name);
        return;
      }

      const payload = await readFileAsBase64(file);
      if (imagePreviewUrl) {
        URL.revokeObjectURL(imagePreviewUrl);
      }
      setUploadedFile(payload);
      setExtractedPreviewActive(false);
      setExtractedTitleHint('');
      if (isImage) {
        setMethod('image');
        setImagePreviewUrl(URL.createObjectURL(file));
      } else {
        setMethod('document');
        setImagePreviewUrl(null);
      }
    } catch (err) {
      setLocalError(
        err instanceof Error ? err.message : 'Unable to read that file. Please try again.',
      );
    }
  };

  const handleInputChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      void handleFileSelection(file);
    }
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      void handleFileSelection(file);
    }
  };

  const handleExtractPreview = async () => {
    if (!uploadedFile) return;
    clearErrors();
    setIsExtracting(true);
    try {
      const result = await extractTextFromUploadedFile(uploadedFile);
      setSourceText(result.extractedText);
      setExtractedTitleHint(result.summaryTitle || uploadedFile.name);
      setExtractedPreviewActive(true);
    } catch (err) {
      if (err instanceof ClientApiError) {
        setLocalError(err.message);
      } else {
        setLocalError('Could not read text from this file right now. Please try again.');
      }
    } finally {
      setIsExtracting(false);
    }
  };

  const handleLoadSample = (sampleId: string) => {
    const sample = SAMPLE_NOTE_OPTIONS.find((item) => item.id === sampleId);
    if (!sample) return;
    clearErrors();
    resetUploadedFile();
    setMethod('text');
    setSourceText(sample.content);
    setConfig((prev) => ({
      ...prev,
      subject: sample.subject,
    }));
  };

  const handleSubmit = () => {
    clearErrors();

    const trimmedText = sourceText.trim();
    if (!trimmedText && !uploadedFile) {
      setLocalError(
        'Paste your notes or upload a photo or PDF before generating a quiz.',
      );
      return;
    }

    if (trimmedText && !uploadedFile && trimmedText.length < 40) {
      setLocalError(
        'Add a bit more context (at least a few sentences) so the quiz stays grounded in your notes.',
      );
      return;
    }

    onGenerate({
      sourceText: trimmedText,
      file: extractedPreviewActive ? null : uploadedFile,
      sourceType: uploadedFile ? method : extractedPreviewActive ? method : 'text',
      sourceName: uploadedFile?.name || extractedTitleHint || undefined,
      config,
    });
  };

  const wordCount = countWords(sourceText);
  const acceptAttr =
    method === 'image'
      ? 'image/png,image/jpeg,image/webp'
      : method === 'document'
        ? 'application/pdf,.txt,.md,text/plain,text/markdown'
        : 'image/png,image/jpeg,image/webp,application/pdf,.txt,.md';

  const formatFileSize = (bytes: number) => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  return (
    <div
      className={`surface-card rounded-[3px] overflow-hidden transition-colors ${
        isDragging ? 'bg-accent-soft/40 shadow-[6px_6px_0_#E83B78]' : ''
      }`}
      onDragOver={(e) => {
        e.preventDefault();
        setIsDragging(true);
      }}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node)) {
          setIsDragging(false);
        }
      }}
      onDrop={handleDrop}
    >
      {/* Input method selector */}
      {showMethodTabs && (
        <div className="flex items-center justify-between gap-2 px-3 sm:px-5 pt-3.5 pb-3 border-b-2 border-ink bg-surface-subtle">
          <div
            role="tablist"
            aria-label="Study material input method"
            className="flex items-center gap-1.5 min-w-0 w-full sm:w-auto"
          >
            {[
              { id: 'text' as const, label: 'Paste notes', shortLabel: 'Notes', icon: Type },
              { id: 'image' as const, label: 'Upload image', shortLabel: 'Image', icon: ImageIcon },
              { id: 'document' as const, label: 'PDF / document', shortLabel: 'PDF / doc', icon: FileText },
            ].map((tab) => {
              const Icon = tab.icon;
              const selected = method === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  onClick={() => {
                    clearErrors();
                    setMethod(tab.id);
                  }}
                  className={`flex-1 sm:flex-none inline-flex items-center justify-center gap-1 sm:gap-1.5 min-h-[42px] sm:min-h-[38px] px-1.5 sm:px-3.5 py-1.5 rounded-[3px] text-[12.5px] sm:text-[13px] font-bold transition-all whitespace-nowrap shrink-0 border-2 ${
                    selected
                      ? 'bg-poster-yellow text-ink border-ink shadow-[2px_2px_0_#161616]'
                      : 'bg-surface/70 text-ink-secondary border-transparent hover:border-ink hover:text-ink'
                  }`}
                >
                  <Icon size={14} strokeWidth={2.2} aria-hidden="true" className="shrink-0" />
                  <span className="sm:hidden">{tab.shortLabel}</span>
                  <span className="hidden sm:inline">{tab.label}</span>
                </button>
              );
            })}
          </div>

          {method === 'text' && (
            <span className="hidden sm:inline text-[12px] font-bold text-ink font-mono tabular-nums whitespace-nowrap shrink-0">
              {wordCount} {wordCount === 1 ? 'word' : 'words'}
            </span>
          )}
        </div>
      )}

      {/* Main input zone */}
      <div className="p-4 sm:p-5 bg-surface">
        {method === 'text' ? (
          <div>
            <label htmlFor="quiz-notes-input" className="sr-only">
              Paste your study notes
            </label>
            <textarea
              id="quiz-notes-input"
              value={sourceText}
              onChange={(e) => {
                clearErrors();
                setSourceText(e.target.value);
              }}
              placeholder="Paste lecture notes, textbook excerpts, or bullet points here. Or drag and drop a photo or PDF onto this box."
              rows={7}
              className="w-full resize-y bg-transparent text-[16px] sm:text-[15px] font-medium leading-[1.65] text-ink placeholder:text-ink-muted/75 focus:outline-none min-h-[160px] sm:min-h-[175px]"
            />

            <div className="mt-3 pt-3 border-t-2 border-ink/15 flex items-center justify-between gap-3 flex-wrap">
              <div className="flex items-center gap-2.5 flex-wrap">
                <span className="text-[12px] font-bold text-ink-muted">Try a sample:</span>
                {SAMPLE_NOTE_OPTIONS.map((sample) => (
                  <button
                    key={sample.id}
                    type="button"
                    onClick={() => handleLoadSample(sample.id)}
                    className="text-[12px] font-bold text-accent hover:text-poster-magenta underline underline-offset-4 decoration-2 transition-colors whitespace-nowrap shrink-0"
                  >
                    {sample.label}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-3 w-full sm:w-auto justify-between sm:justify-end">
                <span className="sm:hidden text-[12px] text-ink-muted font-mono font-semibold tabular-nums whitespace-nowrap">
                  {wordCount} {wordCount === 1 ? 'word' : 'words'}
                </span>
                <div className="flex items-center gap-3">
                  {sourceText && (
                    <button
                      type="button"
                      onClick={() => {
                        clearErrors();
                        setSourceText('');
                      }}
                      className="text-[12px] font-bold text-ink-muted hover:text-error transition-colors whitespace-nowrap shrink-0"
                    >
                      Clear
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 min-h-[36px] sm:min-h-0 text-[13px] sm:text-[12px] font-bold text-ink hover:text-accent transition-colors whitespace-nowrap shrink-0"
                  >
                    <Upload size={13} strokeWidth={2.4} aria-hidden="true" />
                    Attach file
                  </button>
                </div>
              </div>
            </div>
          </div>
        ) : (
          <div>
            {!uploadedFile && !extractedPreviewActive ? (
              <div
                onClick={() => fileInputRef.current?.click()}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    fileInputRef.current?.click();
                  }
                }}
                aria-label={
                  method === 'image'
                    ? 'Upload a photo of textbook pages or handwritten notes'
                    : 'Upload a PDF or text document'
                }
                className="flex flex-col items-center justify-center text-center min-h-[205px] rounded-[3px] border-2 border-dashed border-ink hover:bg-surface-subtle/60 transition-colors p-6 cursor-pointer"
              >
                <div className="w-11 h-11 rounded-[3px] bg-poster-yellow border-2 border-ink shadow-[2px_2px_0_#161616] flex items-center justify-center text-ink mb-3.5">
                  {method === 'image' ? (
                    <ImageIcon size={20} strokeWidth={2.2} aria-hidden="true" />
                  ) : (
                    <FileText size={20} strokeWidth={2.2} aria-hidden="true" />
                  )}
                </div>
                <p className="text-[15px] font-bold text-ink">
                  {isDragging
                    ? 'Drop your file here'
                    : method === 'image'
                      ? 'Drop a photo of your notes or click to browse'
                      : 'Drop a PDF, TXT, or Markdown file or click to browse'}
                </p>
                <p className="mt-1.5 text-[13px] font-medium text-ink-muted">
                  {method === 'image'
                    ? 'PNG, JPEG, or WebP up to 10 MB · Works with printed or clear handwritten pages'
                    : 'PDF, TXT, or MD up to 10 MB · Preview extracted text before generating'}
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                {uploadedFile && (
                  <div className="flex items-start justify-between gap-4 p-4 rounded-[3px] bg-surface-subtle border-2 border-ink">
                    <div className="flex items-start gap-3.5 min-w-0">
                      {imagePreviewUrl ? (
                        <img
                          src={imagePreviewUrl}
                          alt={`Preview of ${uploadedFile.name}`}
                          className="w-16 h-16 rounded-[2px] object-cover border-2 border-ink shrink-0"
                        />
                      ) : (
                        <div className="w-12 h-12 rounded-[2px] bg-poster-yellow border-2 border-ink flex items-center justify-center text-ink shrink-0">
                          <FileText size={20} strokeWidth={2.2} aria-hidden="true" />
                        </div>
                      )}
                      <div className="min-w-0">
                        <p className="text-[14px] font-bold text-ink truncate">
                          {uploadedFile.name}
                        </p>
                        <p className="text-[12px] font-mono font-medium text-ink-muted mt-0.5 tabular-nums">
                          {uploadedFile.mimeType.replace('application/', '').replace('image/', '').toUpperCase()} · {formatFileSize(uploadedFile.sizeBytes)}
                        </p>
                        <div className="mt-2.5 flex items-center gap-3 flex-wrap">
                          <button
                            type="button"
                            onClick={() => void handleExtractPreview()}
                            disabled={isExtracting || isGenerating}
                            className="inline-flex items-center gap-1.5 text-[13px] font-bold text-accent hover:text-poster-magenta disabled:opacity-50 transition-colors whitespace-nowrap shrink-0 underline underline-offset-4 decoration-2"
                          >
                            {isExtracting ? (
                              <>
                                <Loader2 size={14} className="animate-spin" aria-hidden="true" />
                                Extracting text…
                              </>
                            ) : extractedPreviewActive ? (
                              'Re-extract text'
                            ) : (
                              'Preview extracted text'
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() => fileInputRef.current?.click()}
                            className="text-[13px] font-semibold text-ink-secondary hover:text-ink transition-colors whitespace-nowrap shrink-0"
                          >
                            Replace file
                          </button>
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        resetUploadedFile();
                        setSourceText('');
                      }}
                      aria-label={`Remove ${uploadedFile.name}`}
                      className="p-1.5 rounded-[2px] border border-transparent text-ink hover:bg-poster-yellow hover:border-ink transition-colors shrink-0"
                    >
                      <X size={16} strokeWidth={2.5} aria-hidden="true" />
                    </button>
                  </div>
                )}

                {extractedPreviewActive && (
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-1.5">
                      <label
                        htmlFor="extracted-notes-preview"
                        className="text-[13px] font-bold text-ink"
                      >
                        Extracted text preview {extractedTitleHint ? `· ${extractedTitleHint}` : ''}
                      </label>
                      <span className="text-[12px] font-mono font-semibold tabular-nums text-ink-muted">
                        {wordCount} words
                      </span>
                    </div>
                    <textarea
                      id="extracted-notes-preview"
                      value={sourceText}
                      onChange={(e) => {
                        clearErrors();
                        setSourceText(e.target.value);
                      }}
                      rows={7}
                      className="w-full rounded-[3px] border-2 border-ink bg-canvas/40 p-3.5 text-[16px] sm:text-[14px] font-medium leading-[1.6] text-ink focus:outline-none focus:bg-surface"
                    />
                    <p className="mt-1.5 text-[12px] font-medium text-ink-muted">
                      Edit any wording before generating so your quiz matches your notes exactly.
                    </p>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        <input
          ref={fileInputRef}
          type="file"
          accept={acceptAttr}
          onChange={handleInputChange}
          className="hidden"
          aria-hidden="true"
        />
      </div>

      {/* Inline error notice */}
      {activeError && (
        <div
          role="alert"
          className="mx-4 sm:mx-5 mb-4 flex items-start gap-2.5 p-3.5 rounded-[3px] bg-error-soft border-2 border-ink shadow-[3px_3px_0_#D6402B] text-[13px] font-semibold leading-relaxed text-error animate-answer-shake"
        >
          <AlertCircle size={16} strokeWidth={2.4} className="shrink-0 mt-0.5" aria-hidden="true" />
          <span>{activeError}</span>
        </div>
      )}

      {/* Configuration & Generate bar */}
      <div className="px-4 sm:px-5 py-4 bg-surface-subtle border-t-2 border-ink flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 flex-1 min-w-0">
          <label className="flex flex-col gap-1 min-w-0">
            <span className="text-[12px] font-bold text-ink">Questions</span>
            <select
              value={config.questionCount}
              onChange={(e) =>
                setConfig((prev) => ({ ...prev, questionCount: Number(e.target.value) }))
              }
              className="w-full min-w-0 min-h-[44px] sm:min-h-[40px] px-2.5 rounded-[3px] border-2 border-ink bg-surface text-[16px] sm:text-[13px] font-bold text-ink focus:outline-none"
            >
              {QUESTION_COUNTS.map((count) => (
                <option key={count} value={count}>
                  {count} questions
                </option>
              ))}
            </select>
          </label>

          <label className="flex flex-col gap-1 min-w-0">
            <span className="text-[12px] font-bold text-ink">Difficulty</span>
            <select
              value={config.difficulty}
              onChange={(e) =>
                setConfig((prev) => ({
                  ...prev,
                  difficulty: e.target.value as Difficulty,
                }))
              }
              className="w-full min-w-0 min-h-[44px] sm:min-h-[40px] px-2.5 rounded-[3px] border-2 border-ink bg-surface text-[16px] sm:text-[13px] font-bold text-ink focus:outline-none"
            >
              <option value="easy">Easy</option>
              <option value="medium">Medium</option>
              <option value="hard">Hard</option>
              <option value="mixed">Mixed</option>
            </select>
          </label>

          <label className="col-span-2 sm:col-span-1 flex flex-col gap-1 min-w-0">
            <span className="text-[12px] font-bold text-ink">Format</span>
            <select
              value={config.format}
              onChange={(e) =>
                setConfig((prev) => ({
                  ...prev,
                  format: e.target.value as QuestionFormat,
                }))
              }
              className="w-full min-w-0 min-h-[44px] sm:min-h-[40px] px-2.5 rounded-[3px] border-2 border-ink bg-surface text-[16px] sm:text-[13px] font-bold text-ink focus:outline-none"
            >
              <option value="multiple_choice">Multiple choice</option>
              <option value="true_false">True / False</option>
              <option value="fill_in_blank">Fill in the blank</option>
              <option value="mixed">Mixed</option>
            </select>
          </label>

          <label className="col-span-2 sm:col-span-1 flex flex-col gap-1 min-w-0">
            <span className="text-[12px] font-bold text-ink">
              Subject <span className="font-medium text-ink-muted">(optional)</span>
            </span>
            <input
              type="text"
              value={config.subject}
              onChange={(e) => setConfig((prev) => ({ ...prev, subject: e.target.value }))}
              placeholder="e.g. Biology"
              maxLength={80}
              className="w-full min-w-0 min-h-[44px] sm:min-h-[40px] px-2.5 rounded-[3px] border-2 border-ink bg-surface text-[16px] sm:text-[13px] font-medium text-ink placeholder:text-ink-muted/75 focus:outline-none"
            />
          </label>
        </div>

        <button
          type="button"
          onClick={handleSubmit}
          disabled={isGenerating || isExtracting}
          className="poster-btn-primary w-full lg:w-auto inline-flex items-center justify-center gap-2 min-h-[48px] sm:min-h-[44px] px-5 py-2.5 rounded-[3px] text-[15px] sm:text-[14px] disabled:opacity-60 whitespace-nowrap shrink-0"
        >
          {isGenerating ? (
            <>
              <Loader2 size={16} className="animate-spin" aria-hidden="true" />
              Generating…
            </>
          ) : (
            <>
              Generate quiz
              <ArrowRight size={16} strokeWidth={2.5} aria-hidden="true" />
            </>
          )}
        </button>
      </div>
    </div>
  );
}
