import type { CSSProperties } from 'react';

interface CelebrationBurstProps {
  triggerKey: string | number;
  count?: number;
  origin?: 'center' | 'top';
}

const COLORS = ['#F2D22E', '#E83B78', '#2BA8A2', '#166A45', '#161616'];

export function CelebrationBurst({
  triggerKey,
  count = 20,
  origin = 'center',
}: CelebrationBurstProps) {
  const particles = Array.from({ length: count }, (_, idx) => {
    const angle = (idx / count) * Math.PI * 2 + (idx % 2 === 0 ? 0.14 : -0.14);
    const radius = origin === 'top' ? 95 + ((idx * 31) % 130) : 65 + ((idx * 29) % 90);
    const tx = Math.cos(angle) * radius;
    const ty = Math.sin(angle) * radius - (origin === 'top' ? 20 : 12);
    const rot = (idx % 2 === 0 ? 1 : -1) * (120 + ((idx * 47) % 240));
    const dur = 580 + ((idx * 63) % 360);
    const size = idx % 3 === 0 ? 9 : idx % 3 === 1 ? 7 : 6;
    const color = COLORS[idx % COLORS.length];
    const isCircle = idx % 2 === 0;

    const style = {
      width: `${size}px`,
      height: `${size}px`,
      backgroundColor: color,
      border: '1.5px solid #161616',
      borderRadius: isCircle ? '9999px' : '1px',
      '--tx': `${tx.toFixed(1)}px`,
      '--ty': `${ty.toFixed(1)}px`,
      '--rot': `${rot}deg`,
      '--dur': `${dur}ms`,
    } as CSSProperties;

    return (
      <span
        key={`${triggerKey}-${idx}`}
        style={style}
        className="absolute animate-burst-particle pointer-events-none"
      />
    );
  });

  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none absolute inset-x-0 flex items-center justify-center overflow-visible z-20 ${
        origin === 'top' ? 'top-14' : 'top-1/2'
      }`}
    >
      <div className="relative w-0 h-0">{particles}</div>
    </div>
  );
}
