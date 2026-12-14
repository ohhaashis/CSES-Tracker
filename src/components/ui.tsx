import { AlertTriangle, BadgeCheck, Loader2, type LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import type { Difficulty } from '../lib/stats';
import { rankColorClass } from '../lib/cf';
import { usePalette } from '../lib/palette';

export function Spinner({ className = 'h-5 w-5' }: { className?: string }) {
  return <Loader2 className={`animate-spin ${className}`} aria-hidden />;
}

export function FullPageSpinner({ label = 'Loading…' }: { label?: string }) {
  return (
    <div className="flex min-h-[60vh] items-center justify-center" role="status">
      <Spinner className="h-6 w-6 text-accent" />
      <span className="sr-only">{label}</span>
    </div>
  );
}

export function Skeleton({ className = '' }: { className?: string }) {
  return <div className={`animate-pulse rounded-md bg-line ${className}`} aria-hidden />;
}

export function ProgressBar({
  value,
  max,
  className = 'h-2',
  label,
}: {
  value: number;
  max: number;
  className?: string;
  label?: string;
}) {
  const p = usePalette();
  const pct = max > 0 ? Math.round((value / max) * 100) : 0;
  const done = max > 0 && value >= max;
  return (
    <div
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={max}
      aria-valuenow={value}
      aria-label={label}
      className={`w-full overflow-hidden rounded-full bg-line ${className}`}
    >
      <div
        className="h-full rounded-full transition-[width] duration-200"
        style={{
          width: `${pct}%`,
          minWidth: value > 0 ? 6 : 0,
          backgroundColor: done ? p.success : p.accent,
        }}
      />
    </div>
  );
}

export interface BarSegment {
  value: number;
  /** Fill color (hex). */
  color: string;
  label: string;
}

/** One bar split into colored segments (e.g. Easy / Medium / Hard solved). */
export function SegmentedBar({
  segments,
  max,
  className = 'h-2.5',
  label,
}: {
  segments: BarSegment[];
  max: number;
  className?: string;
  label: string;
}) {
  const total = segments.reduce((n, s) => n + s.value, 0);
  return (
    <div
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={max}
      aria-valuenow={total}
      aria-label={label}
      className={`flex w-full gap-0.5 overflow-hidden rounded-full bg-line ${className}`}
    >
      {segments.map((s) =>
        s.value > 0 ? (
          <div
            key={s.label}
            title={`${s.label}: ${s.value}`}
            className="h-full shrink-0 transition-[width] duration-200 first:rounded-l-full last:rounded-r-full"
            style={{
              width: `${(s.value / Math.max(1, max)) * 100}%`,
              minWidth: 6,
              backgroundColor: s.color,
            }}
          />
        ) : null,
      )}
    </div>
  );
}

/**
 * Hover/focus tooltip. Purely visual (aria-hidden): the trigger must carry its
 * own accessible name, e.g. aria-label.
 */
export function Tooltip({
  label,
  children,
  side = 'top',
  align = 'center',
  className = '',
}: {
  label: ReactNode;
  children: ReactNode;
  side?: 'top' | 'bottom';
  align?: 'center' | 'start' | 'end';
  className?: string;
}) {
  const pos = side === 'top' ? 'bottom-full mb-1.5' : 'top-full mt-1.5';
  const x =
    align === 'center' ? 'left-1/2 -translate-x-1/2' : align === 'start' ? 'left-0' : 'right-0';
  return (
    <span className={`group/tt relative inline-flex ${className}`}>
      {children}
      <span
        aria-hidden
        className={`pointer-events-none absolute z-40 whitespace-nowrap rounded-md bg-fg px-2 py-1 text-xs font-medium text-surface opacity-0 shadow-md transition-opacity duration-150 group-hover/tt:opacity-100 group-has-[:focus-visible]/tt:opacity-100 ${pos} ${x}`}
      >
        {label}
      </span>
    </span>
  );
}

export function IconButton({
  label,
  icon: Icon,
  onClick,
  pressed,
  side = 'top',
  align = 'center',
  className = '',
}: {
  label: string;
  icon: LucideIcon;
  onClick: () => void;
  pressed?: boolean;
  side?: 'top' | 'bottom';
  align?: 'center' | 'start' | 'end';
  className?: string;
}) {
  return (
    <Tooltip label={label} side={side} align={align}>
      <button
        type="button"
        onClick={onClick}
        aria-label={label}
        aria-pressed={pressed}
        className={`icon-btn ${pressed ? 'bg-surface-2 text-fg' : ''} ${className}`}
      >
        <Icon className="h-[18px] w-[18px]" aria-hidden />
      </button>
    </Tooltip>
  );
}

const DIFFICULTY_STYLES: Record<Difficulty, string> = {
  Easy: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20 dark:bg-emerald-500/10 dark:text-emerald-400 dark:ring-emerald-400/20',
  Medium:
    'bg-amber-50 text-amber-800 ring-amber-600/20 dark:bg-amber-500/10 dark:text-amber-300 dark:ring-amber-400/20',
  Hard: 'bg-red-50 text-red-700 ring-red-600/20 dark:bg-red-500/10 dark:text-red-400 dark:ring-red-400/20',
};

export function DifficultyPill({ difficulty }: { difficulty: Difficulty }) {
  return (
    <span
      className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset ${DIFFICULTY_STYLES[difficulty]}`}
    >
      {difficulty}
    </span>
  );
}

export function VerifiedBadge({ className = 'h-4 w-4' }: { className?: string }) {
  return (
    <BadgeCheck
      className={`shrink-0 text-accent ${className}`}
      aria-label="Verified handle"
      role="img"
    />
  );
}

export function CfHandle({
  handle,
  rank,
  verified,
  className = '',
}: {
  handle: string;
  rank: string | null;
  verified?: boolean;
  className?: string;
}) {
  return (
    <span className={`inline-flex items-center gap-1 font-semibold ${className}`}>
      <span className={rankColorClass(rank)}>{handle}</span>
      {verified && <VerifiedBadge />}
    </span>
  );
}

export function Avatar({
  src,
  name,
  size = 32,
}: {
  src: string | null;
  name: string;
  size?: number;
}) {
  const initial = name.charAt(0).toUpperCase() || '?';
  return src ? (
    <img
      src={src}
      alt=""
      width={size}
      height={size}
      referrerPolicy="no-referrer"
      className="shrink-0 rounded-full bg-line object-cover"
      style={{ width: size, height: size }}
    />
  ) : (
    <span
      aria-hidden
      className="inline-flex shrink-0 items-center justify-center rounded-full bg-accent-soft font-semibold text-accent"
      style={{ width: size, height: size, fontSize: size * 0.45 }}
    >
      {initial}
    </span>
  );
}

export function ErrorState({
  title = 'Something went wrong',
  message,
  action,
}: {
  title?: string;
  message: string;
  action?: ReactNode;
}) {
  return (
    <div className="card flex flex-col items-center gap-3 px-6 py-10 text-center" role="alert">
      <AlertTriangle className="h-8 w-8 text-red-500" aria-hidden />
      <div>
        <p className="font-semibold">{title}</p>
        <p className="muted mt-1 text-sm">{message}</p>
      </div>
      {action}
    </div>
  );
}

export function EmptyState({
  icon,
  title,
  message,
  action,
}: {
  icon: ReactNode;
  title: string;
  message?: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center gap-3 px-6 py-10 text-center">
      <div className="text-muted">{icon}</div>
      <div>
        <p className="font-semibold">{title}</p>
        {message && <p className="muted mt-1 text-sm">{message}</p>}
      </div>
      {action}
    </div>
  );
}
