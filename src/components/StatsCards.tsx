import { CalendarDays, CheckCircle2, Flame, Trophy } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { DIFF_BG } from '../lib/difficultyColors';
import { sectionIcon } from '../lib/sectionIcons';
import { DIFFICULTIES, type Difficulty, type StreakState } from '../lib/stats';
import { ProgressRing } from './ProgressRing';
import { ProgressBar } from './ui';

export function Card({
  title,
  action,
  children,
  className = '',
}: {
  title?: ReactNode;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={`card p-4 sm:p-5 ${className}`}>
      {(title || action) && (
        <div className="mb-4 flex items-center justify-between gap-2">
          {title && <h2 className="font-semibold">{title}</h2>}
          {action}
        </div>
      )}
      {children}
    </section>
  );
}

const DIFF_STROKE: Record<Difficulty, string> = {
  Easy: 'stroke-easy',
  Medium: 'stroke-medium',
  Hard: 'stroke-hard',
};

export type DifficultyCounts = Record<Difficulty, { solved: number; total: number }>;

/** LeetCode-style donut of solved problems split by difficulty, with a legend. */
export function RingCard({
  solved,
  total,
  difficulty,
}: {
  solved: number;
  total: number;
  difficulty: DifficultyCounts;
}) {
  const pct = total ? Math.round((solved / total) * 100) : 0;
  return (
    <Card title="Solved problems" className="h-full">
      <div className="flex flex-wrap items-center justify-center gap-5 sm:flex-nowrap sm:justify-start">
        <ProgressRing
          size={136}
          max={total}
          label={`${solved} of ${total} solved: ${DIFFICULTIES.map((d) => `${d} ${difficulty[d].solved}`).join(', ')}`}
          segments={DIFFICULTIES.map((d) => ({
            label: d,
            value: difficulty[d].solved,
            of: difficulty[d].total,
            className: DIFF_STROKE[d],
          }))}
          center={
            <>
              <span className="text-3xl font-semibold tabular-nums">
                {pct}
                <span className="text-lg">%</span>
              </span>
              <span className="text-xs text-muted">{solved} solved</span>
            </>
          }
        />
        <ul className="w-full min-w-0 max-w-[14rem] space-y-2">
          {DIFFICULTIES.map((d) => (
            <li
              key={d}
              className="flex items-center justify-between gap-2 rounded-lg bg-surface-2 px-2.5 py-2 text-sm"
            >
              <span className="flex items-center gap-2 font-medium">
                <span className={`h-2.5 w-2.5 rounded-full ${DIFF_BG[d]}`} aria-hidden />
                {d}
              </span>
              <span className="whitespace-nowrap tabular-nums">
                <span className="font-semibold">{difficulty[d].solved}</span>
                <span className="text-muted"> / {difficulty[d].total}</span>
              </span>
            </li>
          ))}
        </ul>
      </div>
    </Card>
  );
}

export function StreakFlame({
  state,
  className = 'h-5 w-5',
}: {
  state: StreakState;
  className?: string;
}) {
  return (
    <Flame
      aria-hidden
      className={`${className} ${state === 'active' ? 'fill-flame text-flame' : 'text-muted'}`}
    />
  );
}

/** Current streak with a flame that is lit only when something was solved today. */
export function StreakCard({
  current,
  longest,
  activeDays,
  state,
  showHint = true,
}: {
  current: number;
  longest: number;
  activeDays: number;
  state: StreakState;
  showHint?: boolean;
}) {
  const hint =
    state === 'active'
      ? 'You solved something today. Nice!'
      : state === 'pending'
        ? 'Solve one today to keep your streak'
        : 'Start a streak today';
  return (
    <Card className="h-full">
      <div className="flex items-start gap-3">
        <span
          className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${
            state === 'active' ? 'bg-flame/10' : 'bg-surface-2'
          }`}
        >
          <StreakFlame state={state} className="h-6 w-6" />
        </span>
        <div className="min-w-0">
          <p className="text-sm text-muted">Current streak</p>
          <p className="text-2xl font-semibold tabular-nums">
            {current} <span className="text-base font-medium">day{current === 1 ? '' : 's'}</span>
          </p>
          {showHint && <p className="mt-0.5 text-xs text-muted">{hint}</p>}
        </div>
      </div>
      <dl className="mt-4 grid grid-cols-2 gap-3 border-t border-line-soft pt-4 text-sm">
        <div>
          <dt className="flex items-center gap-1.5 text-muted">
            <Trophy className="h-4 w-4" aria-hidden />
            Longest
          </dt>
          <dd className="mt-0.5 font-semibold tabular-nums">
            {longest} day{longest === 1 ? '' : 's'}
          </dd>
        </div>
        <div>
          <dt className="flex items-center gap-1.5 text-muted">
            <CalendarDays className="h-4 w-4" aria-hidden />
            Active days
          </dt>
          <dd className="mt-0.5 font-semibold tabular-nums">{activeDays}</dd>
        </div>
      </dl>
    </Card>
  );
}

export interface TopicRow {
  section: string;
  slug: string;
  solved: number;
  total: number;
}

/** Topic-wise progress. With `linkToSheet`, each row opens that section on the Sheet. */
export function TopicList({ rows, linkToSheet }: { rows: TopicRow[]; linkToSheet?: boolean }) {
  return (
    <ul className="-mx-2 divide-y divide-line-soft">
      {rows.map((s) => {
        const Icon = sectionIcon(s.slug);
        const done = s.total > 0 && s.solved >= s.total;
        const pct = s.total ? Math.round((s.solved / s.total) * 100) : 0;
        const body = (
          <div className="flex items-center gap-3">
            <span
              className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
                done ? 'bg-success-soft text-success' : 'bg-surface-2 text-fg-soft'
              }`}
            >
              <Icon className="h-4 w-4" aria-hidden />
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex items-baseline justify-between gap-3 text-sm">
                <span className="truncate font-medium">{s.section}</span>
                <span className="shrink-0 tabular-nums text-muted">
                  <span className="font-medium text-fg">{pct}%</span>
                  <span className="hidden sm:inline"> · </span>
                  <span className="hidden sm:inline">
                    {s.solved}/{s.total}
                  </span>
                </span>
              </div>
              <ProgressBar
                value={s.solved}
                max={s.total}
                className="mt-1.5 h-1.5"
                label={`${s.section}: ${s.solved} of ${s.total}`}
              />
              <p className="mt-1 text-xs text-muted">
                {done ? (
                  <span className="inline-flex items-center gap-1 font-medium text-success">
                    <CheckCircle2 className="h-3.5 w-3.5" aria-hidden />
                    Complete
                  </span>
                ) : (
                  `${s.total - s.solved} remaining`
                )}
              </p>
            </div>
          </div>
        );
        return (
          <li key={s.slug}>
            {linkToSheet ? (
              <Link
                to={`/sheet#${s.slug}`}
                className="block rounded-lg px-2 py-3 transition-colors duration-150 hover:bg-surface-2"
              >
                {body}
              </Link>
            ) : (
              <div className="px-2 py-3">{body}</div>
            )}
          </li>
        );
      })}
    </ul>
  );
}
