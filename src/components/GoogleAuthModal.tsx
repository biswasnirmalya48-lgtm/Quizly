import { useEffect, useRef, type CSSProperties } from 'react';
import { AlertCircle, Cloud, Loader2, ShieldCheck, Sparkles, X } from 'lucide-react';
import { useAuth } from './AuthContext';

interface GoogleAuthModalProps {
  open: boolean;
  onClose: () => void;
  onSignedIn?: (displayName: string) => void;
}

export function GoogleMark({ size = 18 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      aria-hidden="true"
      className="shrink-0"
    >
      <path
        fill="#4285F4"
        d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.3h6.45a5.52 5.52 0 0 1-2.39 3.62v3h3.87c2.26-2.08 3.56-5.15 3.56-8.65z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.87-3c-1.07.72-2.45 1.15-4.06 1.15-3.13 0-5.78-2.11-6.73-4.96H1.28v3.1A12 12 0 0 0 12 24z"
      />
      <path
        fill="#FBBC05"
        d="M5.27 14.28a7.17 7.17 0 0 1 0-4.56v-3.1H1.28a12 12 0 0 0 0 10.76l3.99-3.1z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.76 0 3.34.61 4.59 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.28 6.62l3.99 3.1c.95-2.85 3.6-4.97 6.73-4.97z"
      />
    </svg>
  );
}

const BENEFITS = [
  {
    icon: Cloud,
    title: 'Sync across every device',
    description: 'Your study sets and flashcards stay backed up automatically.',
  },
  {
    icon: Sparkles,
    title: 'Keep every quiz score',
    description: 'Track real accuracy, bookmarks, and revision cards safely.',
  },
  {
    icon: ShieldCheck,
    title: 'Private by default',
    description: 'Only your verified Google account can access your library.',
  },
];

export function GoogleAuthModal({ open, onClose, onSignedIn }: GoogleAuthModalProps) {
  const { signInWithGoogle, isSigningIn, authError, clearAuthError } = useAuth();
  const buttonRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!open) return;
    buttonRef.current?.focus();
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isSigningIn) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, isSigningIn, onClose]);

  useEffect(() => {
    if (!open && authError) {
      clearAuthError();
    }
  }, [open, authError, clearAuthError]);

  if (!open) return null;

  const handleContinue = async () => {
    const signedInUser = await signInWithGoogle();
    if (signedInUser) {
      const firstName =
        signedInUser.displayName?.trim().split(/\s+/)[0] ||
        signedInUser.email?.split('@')[0] ||
        'there';
      onSignedIn?.(firstName);
      onClose();
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-ink/55 animate-backdrop-in overflow-y-auto"
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget && !isSigningIn) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="google-auth-title"
        aria-describedby="google-auth-desc"
        className="relative w-full max-w-[440px] max-h-[calc(100dvh-2rem)] overflow-y-auto surface-card rounded-[3px] animate-modal-in my-auto"
      >
        {/* Scrolling taxi-hazard top accent band */}
        <div className="h-3 w-full halftone-stripe border-b-2 border-ink" aria-hidden="true" />

        {/* Poster hero header band */}
        <div className="relative overflow-hidden border-b-2 border-ink px-6 pt-5 pb-5 bg-[#161616]">
          <img
            src="/assets/aistudio/image_b870abfd.png"
            alt=""
            aria-hidden="true"
            className="absolute inset-0 w-full h-full object-cover object-[50%_18%] opacity-45 animate-hero-ken-burns"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-[#161616]/90 via-[#161616]/72 to-[#161616]/55" />
          <div
            className="absolute inset-y-0 -left-1/2 w-1/2 bg-gradient-to-r from-transparent via-white/18 to-transparent animate-poster-sheen pointer-events-none"
            aria-hidden="true"
          />

          <div className="relative flex items-start justify-between gap-3">
            <div>
              <p
                className="text-[11px] font-mono uppercase tracking-[0.14em] text-poster-yellow font-semibold drop-shadow-[1px_1px_0_#161616] animate-stagger"
                style={{ '--stagger-i': 0 } as CSSProperties}
              >
                Your account · Cloud sync
              </p>
              <h2
                id="google-auth-title"
                className="mt-1 font-display font-black text-[42px] sm:text-[46px] leading-[0.94] uppercase poster-title-shadow animate-poster-slam"
              >
                Sign in with Google
              </h2>
            </div>

            <button
              type="button"
              onClick={onClose}
              disabled={isSigningIn}
              aria-label="Close sign-in dialog"
              className="p-1.5 -mt-1 -mr-1 rounded-[2px] border-2 border-ink bg-surface text-ink hover:bg-poster-yellow transition-colors disabled:opacity-50"
            >
              <X size={17} strokeWidth={2.6} aria-hidden="true" />
            </button>
          </div>
        </div>

        <div className="px-6 py-5 bg-surface">
          <p
            id="google-auth-desc"
            className="text-[14px] font-medium leading-relaxed text-ink-secondary animate-stagger"
            style={{ '--stagger-i': 1 } as CSSProperties}
          >
            Save your generated quizzes, flashcards, and session history securely to your personal QUIZLY library.
          </p>

          <ul className="mt-4 space-y-2.5">
            {BENEFITS.map((item, idx) => {
              const Icon = item.icon;
              return (
                <li
                  key={item.title}
                  className="flex items-start gap-3 p-2.5 rounded-[3px] border-2 border-ink bg-surface-subtle/65 animate-stagger"
                  style={{ '--stagger-i': idx + 2 } as CSSProperties}
                >
                  <span className="mt-0.5 inline-flex items-center justify-center w-7 h-7 rounded-[2px] border-2 border-ink bg-poster-yellow shrink-0">
                    <Icon size={14} strokeWidth={2.5} className="text-ink" aria-hidden="true" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-[13px] font-bold leading-snug text-ink">{item.title}</p>
                    <p className="text-[12px] font-medium leading-snug text-ink-muted">
                      {item.description}
                    </p>
                  </div>
                </li>
              );
            })}
          </ul>

          {authError && (
            <div
              role="alert"
              className="mt-4 flex items-start gap-2.5 px-3 py-2.5 rounded-[3px] bg-error-soft border-2 border-ink text-[12.5px] font-semibold text-error animate-answer-shake"
            >
              <AlertCircle size={16} strokeWidth={2.4} className="shrink-0 mt-0.5" aria-hidden="true" />
              <span>{authError}</span>
            </div>
          )}

          <div
            className="mt-5 flex flex-col gap-2.5 animate-stagger"
            style={{ '--stagger-i': 5 } as CSSProperties}
          >
            <button
              ref={buttonRef}
              type="button"
              onClick={() => void handleContinue()}
              disabled={isSigningIn}
              className="poster-btn-primary w-full min-h-[46px] px-4 py-2.5 rounded-[3px] text-[15px] inline-flex items-center justify-center gap-2.5 disabled:opacity-70 disabled:cursor-wait"
            >
              {isSigningIn ? (
                <>
                  <Loader2 size={18} strokeWidth={2.6} className="animate-spin" aria-hidden="true" />
                  <span>Connecting to Google...</span>
                </>
              ) : (
                <>
                  <span className="inline-flex items-center justify-center w-7 h-7 rounded-[2px] bg-white border-2 border-ink shadow-[1px_1px_0_#161616]">
                    <GoogleMark size={16} />
                  </span>
                  <span>Continue with Google</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={onClose}
              disabled={isSigningIn}
              className="poster-btn-secondary w-full min-h-[38px] px-4 py-1.5 rounded-[3px] text-[13px] disabled:opacity-50"
            >
              Continue as guest
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
