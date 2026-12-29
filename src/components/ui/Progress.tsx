interface ProgressBarProps {
  value: number;
  target: number | null | undefined;
  color: string;
  className?: string;
}

/** Horizontal bar. Turns rose when the target is exceeded by more than 10%. */
export function ProgressBar({ value, target, color, className = '' }: ProgressBarProps) {
  const pct = target && target > 0 ? Math.min(value / target, 1) * 100 : 0;
  const over = !!target && value > target * 1.1;
  return (
    <div className={`h-2 w-full overflow-hidden rounded-full bg-white/[0.06] ${className}`}>
      <div className="h-full rounded-full transition-[width] duration-500" style={{ width: `${pct}%`, background: over ? '#fb7185' : color }} />
    </div>
  );
}

interface RingProps {
  value: number;
  target: number | null | undefined;
  size?: number;
  stroke?: number;
  children?: React.ReactNode;
}

export function Ring({ value, target, size = 128, stroke = 12, children }: RingProps) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const frac = target && target > 0 ? Math.min(value / target, 1) : 0;
  const over = !!target && value > target * 1.1;
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <defs>
          <linearGradient id="ring-grad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#c6f432" />
            <stop offset="1" stopColor="#2ee6c5" />
          </linearGradient>
        </defs>
        <circle cx={size / 2} cy={size / 2} r={r} stroke="rgba(255,255,255,0.06)" strokeWidth={stroke} fill="none" />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke={over ? '#fb7185' : 'url(#ring-grad)'}
          strokeWidth={stroke}
          strokeLinecap="round"
          fill="none"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - frac)}
          style={{ transition: 'stroke-dashoffset 600ms ease' }}
        />
      </svg>
      <div className="absolute inset-0 grid place-items-center text-center">{children}</div>
    </div>
  );
}
