import { AlertTriangle, BadgeCheck, Loader2 } from 'lucide-react';
import type { ReactNode } from 'react';
import type { Difficulty } from '../lib/stats';
import { rankColorClass } from '../lib/cf';

export function Spinner({ className = 'h-5 w-5' }: { className?: string }) {
  return <Loader2 className={`animate-spin ${className}`} aria-hidden />;
}

export function FullPageSpinner({ label = 'Loading…' }: { label?: string }) {
  return (
    <div className="flex min-h-[60vh] items-center justify-center" role="status">
      <Spinner className="h-6 w-6 text-indigo-600 dark:text-indigo-400" />
      <span className="sr-only">{label}</span>
    </div>
  );
}

export function Skeleton({ className = '' }: { className?: string }) {
  return (
    <div
      className={`animate-pulse rounded-md bg-gray-200 dark:bg-gray-800 ${className}`}
      aria-hidden
    />
  );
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
  const pct = max > 0 ? Math.round((value / max) * 100) : 0;
  return (
    <div
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={max}
      aria-valuenow={value}
      aria-label={label}
      className={`w-full overflow-hidden rounded-full bg-gray-200 dark:bg-gray-800 ${className}`}
    >
      <div
        className="h-full rounded-full bg-indigo-600 transition-[width] duration-150 dark:bg-indigo-400"
        style={{ width: `${pct}%` }}
      />
    </div>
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
      className={`shrink-0 text-indigo-600 dark:text-indigo-400 ${className}`}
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
      className="shrink-0 rounded-full bg-gray-200 object-cover dark:bg-gray-800"
      style={{ width: size, height: size }}
    />
  ) : (
    <span
      aria-hidden
      className="inline-flex shrink-0 items-center justify-center rounded-full bg-indigo-100 font-semibold text-indigo-700 dark:bg-indigo-500/20 dark:text-indigo-300"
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
      <div className="text-gray-400 dark:text-gray-500">{icon}</div>
      <div>
        <p className="font-semibold">{title}</p>
        {message && <p className="muted mt-1 text-sm">{message}</p>}
      </div>
      {action}
    </div>
  );
}
