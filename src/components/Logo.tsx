interface LogoProps {
  compact?: boolean;
}

export function Logo({ compact = false }: LogoProps) {
  return (
    <span className="inline-flex items-center gap-2.5 select-none whitespace-nowrap shrink-0">
      <svg
        width="30"
        height="30"
        viewBox="0 0 32 32"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0"
      >
        <rect x="4" y="4" width="26" height="26" rx="2" fill="#E83B78" />
        <rect
          x="1.5"
          y="1.5"
          width="26"
          height="26"
          rx="2"
          fill="#F2D22E"
          stroke="#161616"
          strokeWidth="2.5"
        />
        <circle
          cx="14"
          cy="14"
          r="5.8"
          fill="#FFFDF5"
          stroke="#161616"
          strokeWidth="2.6"
        />
        <path
          d="M18.2 18.2L22 22"
          stroke="#161616"
          strokeWidth="3"
          strokeLinecap="square"
        />
      </svg>
      {!compact && (
        <span className="font-display font-black tracking-[0.04em] text-[28px] leading-none poster-wordmark-shadow">
          QUIZLY
        </span>
      )}
    </span>
  );
}
