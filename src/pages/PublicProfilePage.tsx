import { doc, onSnapshot, Timestamp, type DocumentData } from 'firebase/firestore';
import { ExternalLink, Lock } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Heatmap } from '../components/Heatmap';
import { ShareButton } from '../components/ShareButton';
import {
  Card,
  RingCard,
  StreakCard,
  TopicList,
  type DifficultyCounts,
} from '../components/StatsCards';
import {
  Avatar,
  CfHandle,
  EmptyState,
  ErrorState,
  Skeleton,
  VerifiedBadge,
} from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { formatRank, HANDLE_RE, rankColorClass } from '../lib/cf';
import { errorMessage } from '../lib/errors';
import { db } from '../lib/firebase';
import { SECTIONS, TOTAL_PROBLEMS } from '../lib/problems';
import { computeStreaks, DIFFICULTIES, relativeTime, streakState } from '../lib/stats';
import { useDocumentTitle } from '../lib/useDocumentTitle';
import type { PublicProfile } from '../types';

const int = (v: unknown) =>
  typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.floor(v)) : 0;

function countMap(v: unknown): Record<string, number> {
  const out: Record<string, number> = {};
  if (v && typeof v === 'object') {
    for (const [k, n] of Object.entries(v as Record<string, unknown>)) out[k] = int(n);
  }
  return out;
}

/** Defensive parse: the doc is public data, so never trust its shape blindly. */
function toPublicProfile(d: DocumentData): PublicProfile {
  const diff = countMap(d.difficultyCounts);
  return {
    handle: typeof d.handle === 'string' ? d.handle : '',
    cfRating: typeof d.cfRating === 'number' ? d.cfRating : null,
    cfRank: typeof d.cfRank === 'string' ? d.cfRank : null,
    cfAvatar: typeof d.cfAvatar === 'string' ? d.cfAvatar : null,
    verified: d.verified === true,
    totalSolved: int(d.totalSolved),
    sectionCounts: countMap(d.sectionCounts),
    difficultyCounts: { Easy: diff.Easy ?? 0, Medium: diff.Medium ?? 0, Hard: diff.Hard ?? 0 },
    currentStreak: int(d.currentStreak),
    longestStreak: int(d.longestStreak),
    dailyCounts: countMap(d.dailyCounts),
    updatedAt: d.updatedAt instanceof Timestamp ? d.updatedAt : null,
  };
}

type LoadState =
  | { key: string; status: 'loading' }
  | { key: string; status: 'missing' }
  | { key: string; status: 'error'; error: string }
  | { key: string; status: 'ready'; data: PublicProfile };

function ProfileSkeleton() {
  return (
    <div className="space-y-4 sm:space-y-6" aria-busy="true" aria-label="Loading profile">
      <div className="card flex items-center gap-4 p-5">
        <Skeleton className="h-20 w-20 rounded-full" />
        <div className="flex-1 space-y-2">
          <Skeleton className="h-6 w-40" />
          <Skeleton className="h-4 w-28" />
        </div>
      </div>
      <div className="grid gap-4 sm:gap-6 lg:grid-cols-2">
        <div className="card p-5">
          <Skeleton className="h-36 w-full" />
        </div>
        <div className="card p-5">
          <Skeleton className="h-36 w-full" />
        </div>
      </div>
      <div className="card p-5">
        <Skeleton className="h-40 w-full" />
      </div>
    </div>
  );
}

export function PublicProfileView({ data }: { data: PublicProfile }) {
  const counts = useMemo(() => new Map(Object.entries(data.dailyCounts)), [data.dailyCounts]);
  // Recompute streaks from daily counts so a stale summary never shows an outdated streak.
  const computed = useMemo(() => computeStreaks(counts, new Date()), [counts]);
  const state = useMemo(() => streakState(counts, new Date()), [counts]);

  const difficulty = useMemo(() => {
    const out = {} as DifficultyCounts;
    for (const d of DIFFICULTIES) out[d] = { solved: data.difficultyCounts[d], total: 0 };
    for (const s of SECTIONS) for (const p of s.problems) out[p.difficulty].total++;
    return out;
  }, [data.difficultyCounts]);

  const topics = SECTIONS.map((s) => ({
    section: s.section,
    slug: s.slug,
    solved: Math.min(data.sectionCounts[s.slug] ?? 0, s.problems.length),
    total: s.problems.length,
  }));
  const half = Math.ceil(topics.length / 2);
  const solved = Math.min(data.totalSolved, TOTAL_PROBLEMS);

  return (
    <div className="space-y-4 sm:space-y-6">
      <section className="card p-5 sm:p-6" aria-label="Codeforces account">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
          <Avatar src={data.cfAvatar} name={data.handle} size={80} />
          <div className="min-w-0 flex-1">
            <h1 className="flex flex-wrap items-center gap-2 text-2xl">
              <CfHandle handle={data.handle} rank={data.cfRank} />
              {data.verified && (
                <span className="inline-flex items-center gap-1 rounded-full bg-accent-soft px-2 py-0.5 text-xs font-medium text-accent">
                  <VerifiedBadge className="h-3.5 w-3.5" />
                  Verified
                </span>
              )}
            </h1>
            <p className={`mt-0.5 text-sm font-medium ${rankColorClass(data.cfRank)}`}>
              {formatRank(data.cfRank)}
              <span className="font-normal text-muted">
                {' · '}
                {data.cfRating !== null ? `Rating ${data.cfRating}` : 'Unrated'}
              </span>
            </p>
            <p className="mt-2 text-sm text-muted">
              <span className="font-semibold text-fg">{solved}</span> of {TOTAL_PROBLEMS} CSES
              problems solved
              {data.updatedAt && <> · updated {relativeTime(data.updatedAt.toDate())}</>}
            </p>
          </div>
          <div className="flex flex-wrap gap-2 sm:flex-col sm:items-stretch">
            <ShareButton handle={data.handle} isPublic label="Copy link" />
            <a
              href={`https://codeforces.com/profile/${encodeURIComponent(data.handle)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="btn-ghost"
            >
              <ExternalLink className="h-4 w-4" aria-hidden />
              Codeforces
            </a>
          </div>
        </div>
      </section>

      <div className="grid gap-4 sm:gap-6 lg:grid-cols-2">
        <RingCard solved={solved} total={TOTAL_PROBLEMS} difficulty={difficulty} />
        <StreakCard
          current={computed.current}
          longest={Math.max(data.longestStreak, computed.longest)}
          activeDays={counts.size}
          state={state}
          showHint={false}
        />
      </div>

      <section className="card p-4 sm:p-5" aria-label="Activity">
        <Heatmap counts={counts} />
      </section>

      <Card title="Topics">
        <div className="grid gap-x-8 lg:grid-cols-2">
          <TopicList rows={topics.slice(0, half)} />
          <TopicList rows={topics.slice(half)} />
        </div>
      </Card>
    </div>
  );
}

export function PublicProfilePage() {
  const { handle = '' } = useParams();
  const { status: authStatus } = useAuth();
  const key = handle.toLowerCase();
  const valid = HANDLE_RE.test(handle);
  const [state, setState] = useState<LoadState>({ key, status: 'loading' });

  useEffect(() => {
    if (!valid) return;
    return onSnapshot(
      doc(db, 'publicProfiles', key),
      (snap) =>
        setState(
          snap.exists()
            ? { key, status: 'ready', data: toPublicProfile(snap.data()) }
            : { key, status: 'missing' },
        ),
      (err) => setState({ key, status: 'error', error: errorMessage(err) }),
    );
  }, [key, valid]);

  const current: LoadState = !valid
    ? { key, status: 'missing' }
    : state.key === key
      ? state
      : { key, status: 'loading' };

  useDocumentTitle(current.status === 'ready' ? current.data.handle : handle);

  if (current.status === 'loading') return <ProfileSkeleton />;
  if (current.status === 'error') {
    return <ErrorState title="Couldn't load this profile" message={current.error} />;
  }
  if (current.status === 'missing') {
    return (
      <div className="card">
        <EmptyState
          icon={<Lock className="h-10 w-10" />}
          title="This profile is private"
          message={`"${handle}" hasn't shared a public CSES Tracker profile (or hasn't joined yet).`}
          action={
            authStatus === 'ready' ? (
              <Link to="/" className="btn-secondary">
                Back to your dashboard
              </Link>
            ) : (
              <Link to="/signup" className="btn-primary">
                Track your own CSES progress
              </Link>
            )
          }
        />
      </div>
    );
  }
  return <PublicProfileView data={current.data} />;
}
