import { CalendarCheck, CheckCircle2, ExternalLink, Flame, ListChecks, Trophy } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Heatmap } from '../components/Heatmap';
import { DifficultyPill, EmptyState, ErrorState, ProgressBar, Skeleton } from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { useProgress, useStats } from '../context/ProgressContext';
import { addDays, dayKey, DIFFICULTIES } from '../lib/stats';

function StatCard({
  icon,
  label,
  value,
  sub,
}: {
  icon: ReactNode;
  label: string;
  value: ReactNode;
  sub?: ReactNode;
}) {
  return (
    <div className="card p-4 sm:p-5">
      <div className="muted flex items-center gap-2 text-sm">
        {icon}
        {label}
      </div>
      <div className="mt-2 text-2xl font-semibold tabular-nums sm:text-3xl">{value}</div>
      {sub && <div className="muted mt-1 text-xs">{sub}</div>}
    </div>
  );
}

function Card({
  title,
  action,
  children,
}: {
  title: string;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="card p-4 sm:p-5" aria-label={title}>
      <div className="mb-4 flex items-center justify-between gap-2">
        <h2 className="font-semibold">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

function relativeDay(d: Date): string {
  const key = dayKey(d);
  const today = new Date();
  if (key === dayKey(today)) return 'Today';
  if (key === dayKey(addDays(today, -1))) return 'Yesterday';
  return d.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: d.getFullYear() === today.getFullYear() ? undefined : 'numeric',
  });
}

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

function DashboardSkeleton() {
  return (
    <div className="space-y-6" aria-busy="true" aria-label="Loading dashboard">
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="card space-y-3 p-5">
            <Skeleton className="h-4 w-24" />
            <Skeleton className="h-8 w-16" />
          </div>
        ))}
      </div>
      <div className="card p-5">
        <Skeleton className="h-32 w-full" />
      </div>
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="card space-y-4 p-5 lg:col-span-2">
          {[0, 1, 2, 3, 4].map((i) => (
            <Skeleton key={i} className="h-8 w-full" />
          ))}
        </div>
        <div className="card space-y-4 p-5">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-8 w-full" />
          ))}
        </div>
      </div>
    </div>
  );
}

export function DashboardPage() {
  const { profile } = useAuth();
  const { status, error } = useProgress();
  const stats = useStats();

  const header = (
    <div className="mb-6">
      <h1 className="text-2xl font-semibold tracking-tight">Dashboard</h1>
      <p className="muted mt-1 text-sm">
        Welcome back{profile ? `, ${profile.handle}` : ''}. Here’s your CSES progress.
      </p>
    </div>
  );

  if (status === 'loading') {
    return (
      <>
        {header}
        <DashboardSkeleton />
      </>
    );
  }
  if (status === 'error') {
    return (
      <>
        {header}
        <ErrorState title="Couldn't load your progress" message={error ?? 'Unknown error'} />
      </>
    );
  }

  const pct = stats.total ? Math.round((stats.solved / stats.total) * 100) : 0;

  return (
    <>
      {header}

      {stats.solved === 0 && (
        <div className="card mb-6">
          <EmptyState
            icon={<ListChecks className="h-10 w-10" />}
            title="Tick your first problem!"
            message="Open the sheet, solve a problem on CSES, and tick it off here. Your stats will appear on this page."
            action={
              <Link to="/sheet" className="btn-primary">
                Go to the sheet
              </Link>
            }
          />
        </div>
      )}

      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <StatCard
          icon={<CheckCircle2 className="h-4 w-4" aria-hidden />}
          label="Total solved"
          value={
            <>
              {stats.solved}
              <span className="muted text-base font-normal"> / {stats.total}</span>
            </>
          }
          sub={`${pct}% complete`}
        />
        <StatCard
          icon={<CalendarCheck className="h-4 w-4" aria-hidden />}
          label="Solved today"
          value={stats.solvedToday}
        />
        <StatCard
          icon={<Flame className="h-4 w-4" aria-hidden />}
          label="Current streak"
          value={plural(stats.streaks.current, 'day')}
        />
        <StatCard
          icon={<Trophy className="h-4 w-4" aria-hidden />}
          label="Longest streak"
          value={plural(stats.streaks.longest, 'day')}
        />
      </div>

      <div className="mt-6">
        <Card title="Activity">
          <Heatmap counts={stats.dayCounts} />
        </Card>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <Card
            title="Topics"
            action={
              <Link to="/sheet" className="link text-sm">
                Open sheet
              </Link>
            }
          >
            <ul className="-mx-2 divide-y divide-gray-100 dark:divide-gray-800">
              {stats.sections.map((s) => {
                const remaining = s.total - s.solved;
                return (
                  <li key={s.slug}>
                    <Link
                      to={`/sheet#${s.slug}`}
                      className="block rounded-lg px-2 py-3 transition-colors duration-150 hover:bg-gray-50 dark:hover:bg-gray-800/60"
                    >
                      <div className="flex items-baseline justify-between gap-3 text-sm">
                        <span className="font-medium">{s.section}</span>
                        <span className="muted shrink-0 tabular-nums">
                          {s.solved} / {s.total}
                        </span>
                      </div>
                      <ProgressBar
                        value={s.solved}
                        max={s.total}
                        className="mt-2 h-1.5"
                        label={`${s.section} progress`}
                      />
                      <p className="muted mt-1.5 text-xs">
                        {remaining === 0 ? 'Complete' : `${remaining} remaining`}
                      </p>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </Card>
        </div>

        <div className="space-y-6">
          <Card title="By difficulty">
            <ul className="space-y-4">
              {DIFFICULTIES.map((d) => {
                const { solved, total } = stats.difficulty[d];
                return (
                  <li key={d}>
                    <div className="flex items-center justify-between text-sm">
                      <DifficultyPill difficulty={d} />
                      <span className="muted tabular-nums">
                        {solved} / {total}
                      </span>
                    </div>
                    <ProgressBar
                      value={solved}
                      max={total}
                      className="mt-2 h-1.5"
                      label={`${d} progress`}
                    />
                  </li>
                );
              })}
            </ul>
            <p className="muted mt-4 text-xs">
              Difficulty is estimated from each problem’s position in its CSES section.
            </p>
          </Card>

          <Card title="Recently solved">
            {stats.recent.length === 0 ? (
              <p className="muted text-sm">Nothing yet — your latest solves will show up here.</p>
            ) : (
              <ul className="space-y-3">
                {stats.recent.map((r) => (
                  <li key={r.problem.id} className="flex items-start justify-between gap-3 text-sm">
                    <div className="min-w-0">
                      <a
                        href={r.problem.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 font-medium hover:text-indigo-600 hover:underline dark:hover:text-indigo-400"
                      >
                        <span className="truncate">{r.problem.name}</span>
                        <ExternalLink className="h-3 w-3 shrink-0 opacity-60" aria-hidden />
                      </a>
                      <p className="muted truncate text-xs">{r.section}</p>
                    </div>
                    <time dateTime={r.solvedAt.toISOString()} className="muted shrink-0 text-xs">
                      {relativeDay(r.solvedAt)}
                    </time>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      </div>
    </>
  );
}
