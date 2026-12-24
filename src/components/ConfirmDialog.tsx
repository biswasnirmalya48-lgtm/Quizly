import { useEffect, useRef } from 'react';
import { X } from 'lucide-react';

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  description: string;
  confirmLabel: string;
  cancelLabel?: string;
  destructive?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel,
  cancelLabel = 'Cancel',
  destructive = false,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  const cancelBtnRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!open) return;
    cancelBtnRef.current?.focus();
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onCancel();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onCancel]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-ink/50 animate-backdrop-in"
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget) onCancel();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="confirm-dialog-title"
        aria-describedby="confirm-dialog-description"
        className="w-full max-w-[420px] max-h-[calc(100dvh-2rem)] overflow-y-auto surface-card rounded-[3px] p-5 sm:p-6 animate-modal-in"
      >
        <div className="flex items-start justify-between gap-4">
          <h2 id="confirm-dialog-title" className="font-display font-black text-[32px] leading-none uppercase text-ink">
            {title}
          </h2>
          <button
            type="button"
            onClick={onCancel}
            aria-label="Close dialog"
            className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center -mt-1 -mr-1 rounded-[2px] border border-transparent text-ink hover:bg-poster-yellow hover:border-ink transition-colors shrink-0"
          >
            <X size={18} strokeWidth={2.5} aria-hidden="true" />
          </button>
        </div>

        <p
          id="confirm-dialog-description"
          className="mt-3 text-[14px] font-medium leading-relaxed text-ink-secondary"
        >
          {description}
        </p>

        <div className="mt-6 flex items-center justify-end gap-2.5">
          <button
            ref={cancelBtnRef}
            type="button"
            onClick={onCancel}
            className="poster-btn-secondary min-h-[44px] sm:min-h-[40px] px-4 py-2 rounded-[3px] text-[14px] whitespace-nowrap shrink-0"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className={`min-h-[44px] sm:min-h-[40px] px-4 py-2 rounded-[3px] text-[14px] font-bold border-2 border-ink shadow-[3px_3px_0_#161616] transition-transform active:translate-x-[1px] active:translate-y-[1px] whitespace-nowrap shrink-0 ${
              destructive
                ? 'bg-poster-red text-white hover:opacity-95'
                : 'bg-poster-yellow text-ink hover:bg-poster-yellow-hover'
            }`}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
