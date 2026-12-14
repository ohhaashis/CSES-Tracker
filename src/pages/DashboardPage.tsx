import {
  ArrowRight,
  Check,
  ExternalLink,
  ListChecks,
  Minus,
  PartyPopper,
  Plus,
  Shuffle,
} from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Heatmap } from '../components/Heatmap';
import { ShareButton } from '../components/ShareButton';
import { ProgressRing } from '../components/ProgressRing';
import { CfProfileCard } from '../components/CfProfileCard';
import { Card, SolvedGauge, StreakCard, TopicList } from '../components/StatsCards';
import { usePalette } from '../lib/palette';
import { DifficultyPill, EmptyState, ErrorState, SegmentedBar, Skeleton } from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { useProgress, useStats } from '../context/ProgressContext';
import { useToast } from '../context/ToastContext';
import { errorMessage } from '../lib/errors';
import { SECTIONS } from '../lib/problems';
import { sheetLinkFor } from '../lib/share';
import {
  DAILY_GOAL_MAX,
  DAILY_GOAL_MIN,
  DIFFICULTIES,
  goalProgress,
  nextUnsolved,
  randomUnsolved,
  relativeTime,
  type PickedProblem,
} from '../lib/stats';
import { useDocumentTitle } from '../lib/useDocumentTitle';
import { saveDailyGoal } from '../lib/userActions';

function HeroCard() {
  const { profile } = useAuth();
  const { progress } = useProgress();
  const stats = useStats();
  const p = usePalette();
  const next = nextUnsolved(SECTIONS, progress);
  const pct = stats.total ? Math.round((stats.solved / stats.total) * 100) : 0;

  return (
    <Card className="h-full">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-sm text-muted">CSES Problem Set</p>
          <p className="mt-1 text-4xl font-semibold tracking-tight tabular-nums">
            {stats.solved}
            <span className="text-2xl font-medium text-muted"> / {stats.total}</span>
          </p>
        </div>
        <span className="rounded-full bg-accent-soft px-2.5 py-1 text-sm font-semibold text-accent">
          {pct}% done
        </span>
      </div>

      <SegmentedBar
        className="mt-4 h-3"
        max={stats.total}
        label={`${stats.solved} of ${stats.total} solved`}
        segments={DIFFICULTIES.map((d) => ({
          label: d,
          value: stats.difficulty[d].solved,
          color: p.difficulty[d].graphic,
        }))}
      />
      <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-sm">
        {DIFFICULTIES.map((d) => (
          <li key={d} className="flex items-center gap-1.5">
            <span
              className="h-2 w-2 rounded-full"
              style={{ backgroundColor: p.difficulty[d].graphic }}
              aria-hidden
            />
            <span className="text-muted">{d}</span>
            <span className="font-medium tabular-nums">
              {stats.difficulty[d].solved} / {stats.difficulty[d].total}
            </span>
          </li>
        ))}
      </ul>

      <div className="mt-5 flex flex-wrap gap-2">
        {next ? (
          <Link to={sheetLinkFor(next.problem.id)} className="btn-primary min-w-0 max-w-full">
            <span className="truncate">Up next: {next.problem.name}</span>
            <ArrowRight className="h-4 w-4 shrink-0" aria-hidden />
          </Link>
        ) : (
          <span className="btn bg-success-soft text-success">
            <PartyPopper className="h-4 w-4" aria-hidden />
            All {stats.total} solved!
          </span>
        )}
        {profile && <ShareButton handle={profile.handle} isPublic={profile.isPublic} />}
      </div>
    </Card>
  );
}

function DailyGoalCard() {
  const { user, profile } = useAuth();
  const { solvedToday } = useStats();
  const toast = useToast();
  const p = usePalette();
  const [pending, setPending] = useState<number | null>(null);
  const goal = pending ?? profile?.dailyGoal ?? 2;
  const g = goalProgress(solvedToday, goal);

  async function change(delta: number) {
    if (!user) return;
    const next = Math.min(DAILY_GOAL_MAX, Math.max(DAILY_GOAL_MIN, goal + delta));
    if (next === goal) return;
    setPending(next);
    try {
      await saveDailyGoal(user.uid, next);
    } catch (err) {
      toast.show(`Couldn't save your daily goal. ${errorMessage(err)}`, 'error');
    } finally {
      setPending(null);
    }
  }

  return (
    <Card className="h-full">
      <div className="flex items-center gap-4">
        <ProgressRing
          size={84}
          stroke={8}
          max={g.goal}
          label={`${g.solved} of ${g.goal} problems today`}
          segments={[
            {
              label: 'Today',
              value: Math.min(g.solved, g.goal),
              color: p.goal,
            },
          ]}
          center={
            g.reached ? (
              <Check className="h-7 w-7" style={{ color: p.goal }} aria-hidden />
            ) : (
              <span className="text-lg font-semibold tabular-nums">
                {g.solved}
                <span className="text-sm font-normal text-muted">/{g.goal}</span>
              </span>
            )
          }
        />
        <div className="min-w-0">
          <p className="text-sm text-muted">Daily goal</p>
          <p className="text-lg font-semibold tabular-nums">
            {g.solved} / {g.goal} today
          </p>
          <p
            className={`text-xs ${g.reached ? 'font-medium' : 'text-muted'}`}
            style={g.reached ? { color: p.successText } : undefined}
          >
            {g.reached ? 'Goal reached. Great work!' : `${g.goal - g.solved} more to go`}
          </p>
        </div>
      </div>
      <div className="mt-4 flex items-center justify-between gap-3 border-t border-line-soft pt-4 text-sm">
        <span className="text-muted" id="goal-label">
          Problems per day
        </span>
        <div className="flex items-center gap-1" role="group" aria-labelledby="goal-label">
          <button
            type="button"
            className="icon-btn h-8 w-8 border border-line disabled:opacity-40"
            onClick={() => void change(-1)}
            disabled={goal <= DAILY_GOAL_MIN}
            aria-label="Decrease daily goal"
          >
            <Minus className="h-4 w-4" />
          </button>
          <span className="w-7 text-center font-semibold tabular-nums" aria-live="polite">
            {goal}
          </span>
          <button
            type="button"
            className="icon-btn h-8 w-8 border border-line disabled:opacity-40"
            onClick={() => void change(1)}
            disabled={goal >= DAILY_GOAL_MAX}
            aria-label="Increase daily goal"
          >
            <Plus className="h-4 w-4" />
          </button>
        </div>
      </div>
    </Card>
  );
}

function RandomCard() {
  const { progress } = useProgress();
  const [section, setSection] = useState('');
  const [pick, setPick] = useState<PickedProblem | null>(null);
  const [rolled, setRolled] = useState(false);

  function roll() {
    setPick(randomUnsolved(SECTIONS, progress, section || null));
    setRolled(true);
  }

  return (
    <Card title="Random problem" className="h-full">
      <div className="flex gap-2">
        <label htmlFor="random-section" className="sr-only">
          Limit to a topic
        </label>
        <select
          id="random-section"
          value={section}
          onChange={(e) => {
            setSection(e.target.value);
            setRolled(false);
            setPick(null);
          }}
          className="input min-w-0 flex-1 py-1.5"
        >
          <option value="">Any topic</option>
          {SECTIONS.map((s) => (
            <option key={s.slug} value={s.slug}>
              {s.section}
            </option>
          ))}
        </select>
        <button type="button" className="btn-secondary shrink-0" onClick={roll}>
          <Shuffle className="h-4 w-4" aria-hidden />
          {rolled ? 'Again' : 'Pick'}
        </button>
      </div>

      <div className="mt-3 min-h-[4.5rem] rounded-lg bg-surface-2 p-3" aria-live="polite">
        {!rolled ? (
          <p className="text-sm text-muted">
            Get a random unsolved problem to practice, from any topic or just one.
          </p>
        ) : pick ? (
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <a
                href={pick.problem.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex max-w-full items-center gap-1 font-medium hover:text-accent hover:underline"
              >
                <span className="truncate">{pick.problem.name}</span>
                <ExternalLink className="h-3.5 w-3.5 shrink-0 opacity-60" aria-hidden />
              </a>
              <p className="truncate text-xs text-muted">{pick.section.section}</p>
            </div>
            <div className="flex shrink-0 flex-col items-end gap-1.5">
              <DifficultyPill difficulty={pick.problem.difficulty} />
              <Link to={sheetLinkFor(pick.problem.id)} className="link text-xs">
                Show in sheet
              </Link>
            </div>
          </div>
        ) : (
          <p className="text-sm font-medium text-success">
            Nothing left to solve here. Everything is done!
          </p>
        )}
      </div>
    </Card>
  );
}

function RecentCard() {
  const { recent } = useStats();
  return (
    <Card title="Recently solved" className="h-full">
      {recent.length === 0 ? (
        <EmptyState
          icon={<ListChecks className="h-9 w-9" />}
          title="Tick your first problem!"
          message="Solve a problem on CSES, then tick it on the sheet."
          action={
            <Link to="/sheet" className="btn-primary">
              Go to the sheet
            </Link>
          }
        />
      ) : (
        <ul className="space-y-3">
          {recent.map((r) => (
            <li key={r.problem.id} className="flex items-start justify-between gap-3 text-sm">
              <div className="min-w-0">
                <a
                  href={r.problem.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex max-w-full items-center gap-1 font-medium hover:text-accent hover:underline"
                >
                  <span className="truncate">{r.problem.name}</span>
                  <ExternalLink className="h-3 w-3 shrink-0 opacity-60" aria-hidden />
                </a>
                <p className="truncate text-xs text-muted">{r.section}</p>
              </div>
              <time
                dateTime={r.solvedAt.toISOString()}
                title={r.solvedAt.toLocaleString()}
                className="shrink-0 text-xs text-muted"
              >
                {relativeTime(r.solvedAt)}
              </time>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

function SkeletonCard({ h }: { h: string }) {
  return (
    <div className="card h-full p-5">
      <Skeleton className="h-4 w-28" />
      <Skeleton className={`mt-4 w-full ${h}`} />
    </div>
  );
}

function DashboardSkeleton() {
  return (
    <div className="space-y-4 sm:space-y-6" aria-busy="true" aria-label="Loading dashboard">
      <SkeletonCard h="h-40" />
      <div className="grid gap-4 sm:gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <SkeletonCard h="h-36" />
        </div>
        <SkeletonCard h="h-36" />
      </div>
      <div className="grid gap-4 sm:gap-6 md:grid-cols-2 lg:grid-cols-3">
        <SkeletonCard h="h-28" />
        <SkeletonCard h="h-28" />
        <SkeletonCard h="h-28" />
      </div>
      <SkeletonCard h="h-40" />
      <div className="grid gap-4 sm:gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <SkeletonCard h="h-72" />
        </div>
        <SkeletonCard h="h-48" />
      </div>
    </div>
  );
}

export function DashboardPage() {
  useDocumentTitle('Dashboard');
  const { profile } = useAuth();
  const { status, error } = useProgress();
  const stats = useStats();

  const header = (
    <div className="mb-6">
      <h1 className="text-2xl font-semibold tracking-tight">Dashboard</h1>
      <p className="mt-1 text-sm text-muted">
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

  return (
    <>
      {header}
      <div className="space-y-4 sm:space-y-6">
        {profile && (
          <CfProfileCard
            handle={profile.handle}
            rank={profile.cfRank}
            rating={profile.cfRating}
            avatar={profile.cfAvatar}
            verified={profile.verified}
          />
        )}
        <div className="grid gap-4 sm:gap-6 lg:grid-cols-3">
          <div className="lg:col-span-2">
            <HeroCard />
          </div>
          <SolvedGauge solved={stats.solved} total={stats.total} difficulty={stats.difficulty} />
        </div>

        <div className="grid gap-4 sm:gap-6 md:grid-cols-2 lg:grid-cols-3">
          <StreakCard
            current={stats.streaks.current}
            longest={stats.streaks.longest}
            activeDays={stats.activeDays}
            state={stats.streakState}
          />
          <DailyGoalCard />
          <div className="md:col-span-2 lg:col-span-1">
            <RandomCard />
          </div>
        </div>

        <section className="card p-4 sm:p-5" aria-label="Activity">
          <Heatmap counts={stats.dayCounts} />
        </section>

        <div className="grid gap-4 sm:gap-6 lg:grid-cols-3">
          <div className="lg:col-span-2">
            <Card
              title="Topics"
              action={
                <Link to="/sheet" className="link text-sm">
                  Open sheet
                </Link>
              }
            >
              <TopicList rows={stats.sections} linkToSheet />
            </Card>
          </div>
          <RecentCard />
        </div>
      </div>
    </>
  );
}
