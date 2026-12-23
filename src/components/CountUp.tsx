import { useEffect, useState } from 'react';

interface CountUpProps {
  value: number;
  durationMs?: number;
  suffix?: string;
}

export function CountUp({ value, durationMs = 750, suffix = '' }: CountUpProps) {
  const [displayValue, setDisplayValue] = useState(0);

  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    if (prefersReduced || value === 0) {
      setDisplayValue(value);
      return;
    }

    let rafId = 0;
    const start = performance.now();

    const tick = (now: number) => {
      const elapsed = now - start;
      const progress = Math.min(1, elapsed / durationMs);
      // Ease-out cubic for silky final settle
      const eased = 1 - (1 - progress) ** 3;
      setDisplayValue(Math.round(eased * value));

      if (progress < 1) {
        rafId = window.requestAnimationFrame(tick);
      } else {
        setDisplayValue(value);
      }
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [value, durationMs]);

  return (
    <>
      {displayValue}
      {suffix}
    </>
  );
}
