import { TrendingUp } from 'lucide-react';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { fetchCfRating, formatRank, type RatingChange } from '../lib/cf';
import {
  RATING_BANDS,
  rankKeyForName,
  rankKeyForRating,
  usePalette,
  useRankColors,
} from '../lib/palette';
import { Avatar, Skeleton, VerifiedBadge } from './ui';

type HistoryState =
  { status: 'loading' } | { status: 'error' } | { status: 'ready'; changes: RatingChange[] };

function useRatingHistory(handle: string): HistoryState {
  const [state, setState] = useState<HistoryState>({ status: 'loading' });
  useEffect(() => {
    let alive = true;
    setState({ status: 'loading' });
    fetchCfRating(handle)
      .then((changes) => alive && setState({ status: 'ready', changes }))
      .catch(() => alive && setState({ status: 'error' }));
    return () => {
      alive = false;
    };
  }, [handle]);
  return state;
}

/**
 * Codeforces-style profile header: avatar, rank title and handle in the rank
 * color, "Contest rating: 1359 (max. pupil, 1359)" and a small rating graph.
 */
export function CfProfileCard({
  handle,
  rank,
  rating,
  avatar,
  verified,
  meta,
  actions,
}: {
  handle: string;
  rank: string | null;
  rating: number | null;
  avatar: string | null;
  verified: boolean;
  /** Extra line under the rating (e.g. solved count). */
  meta?: ReactNode;
  /** Buttons on the right of the header (share, Codeforces link...). */
  actions?: ReactNode;
}) {
  const colors = useRankColors();
  const history = useRatingHistory(handle);
  const key = rankKeyForName(rank) ?? (rating !== null ? rankKeyForRating(rating) : null);
  const rankColor = colors.text(key);

  const max =
    history.status === 'ready' && history.changes.length > 0
      ? Math.max(...history.changes.map((c) => c.newRating))
      : null;
  const maxKey = max !== null ? rankKeyForRating(max) : null;

  return (
    <section className="card p-4 sm:p-5" aria-label="Codeforces profile">
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)] lg:items-center">
        <div className="flex min-w-0 items-start gap-4">
          <Avatar src={avatar} name={handle} size={72} />
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold" style={{ color: rankColor }}>
              {formatRank(rank)}
            </p>
            <h2 className="flex min-w-0 items-center gap-1.5 text-2xl font-bold tracking-tight">
              <span className="truncate" style={{ color: rankColor }}>
                {handle}
              </span>
              {verified && <VerifiedBadge className="h-5 w-5" />}
            </h2>
            <p className="mt-1 text-sm text-fg-soft">
              Contest rating:{' '}
              {rating !== null ? (
                <span className="font-semibold tabular-nums" style={{ color: rankColor }}>
                  {rating}
                </span>
              ) : (
                <span className="text-muted">unrated</span>
              )}
              {max !== null && maxKey && (
                <span className="text-muted">
                  {' '}
                  (max.{' '}
                  <span className="font-medium" style={{ color: colors.text(maxKey) }}>
                    {maxKey}, {max}
                  </span>
                  )
                </span>
              )}
            </p>
            {meta && <div className="mt-1 text-sm text-muted">{meta}</div>}
            {actions && <div className="mt-3 flex flex-wrap gap-2">{actions}</div>}
          </div>
        </div>

        <div className="min-w-0">
          {history.status === 'loading' ? (
            <Skeleton className="h-40 w-full" />
          ) : history.status === 'error' ? (
            <GraphMessage>Couldn’t load the rating history from Codeforces.</GraphMessage>
          ) : history.changes.length === 0 ? (
            <GraphMessage>No rated contests yet</GraphMessage>
          ) : (
            <RatingGraph changes={history.changes} />
          )}
        </div>
      </div>
    </section>
  );
}

function GraphMessage({ children }: { children: ReactNode }) {
  return (
    <div className="flex h-40 flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-line text-sm text-muted">
      <TrendingUp className="h-6 w-6" aria-hidden />
      {children}
    </div>
  );
}

/* ------------------------------------------------------------------ rating graph */

const H = 180;
const PAD = { left: 38, right: 10, top: 8, bottom: 20 };
const dateFmt = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  day: 'numeric',
  year: 'numeric',
});

/**
 * Codeforces-style rating graph: the rank bands the user's range touches (with
 * some headroom) as pastel stripes, a line through each contest, and dots with
 * a tooltip (contest, rank, rating change and new rating).
 */
export function RatingGraph({ changes }: { changes: RatingChange[] }) {
  const p = usePalette();
  const colors = useRankColors();
  const [hover, setHover] = useState<number | null>(null);
  const wrap = useRef<HTMLDivElement>(null);
  // Draw at the real pixel width so labels stay legible on phones.
  const [W, setW] = useState(560);
  useLayoutEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const measure = () => setW(Math.max(260, Math.round(el.clientWidth)));
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const geo = useMemo(() => {
    // New ratings only: a first contest reports oldRating 0, which would stretch the axis.
    const ratings = changes.map((c) => c.newRating);
    const lo = Math.max(0, Math.floor((Math.min(...ratings) - 100) / 100) * 100);
    const hi = Math.ceil((Math.max(...ratings) + 150) / 100) * 100;
    const t0 = changes[0]!.time;
    const t1 = changes[changes.length - 1]!.time;
    const innerW = W - PAD.left - PAD.right;
    const innerH = H - PAD.top - PAD.bottom;
    const xOf = (t: number) =>
      PAD.left + (t1 === t0 ? innerW / 2 : ((t - t0) / (t1 - t0)) * innerW);
    const yOf = (r: number) => PAD.top + (1 - (r - lo) / (hi - lo)) * innerH;
    const bands = RATING_BANDS.filter((b) => b.max > lo && b.min < hi).map((b) => ({
      key: b.key,
      y0: yOf(Math.min(b.max, hi)),
      y1: yOf(Math.max(b.min, lo)),
      label: b.min > lo ? b.min : null,
    }));
    const years: { x: number; label: string }[] = [];
    const firstYear = new Date(t0 * 1000).getFullYear();
    const lastYear = new Date(t1 * 1000).getFullYear();
    const step = Math.max(1, Math.ceil((lastYear - firstYear + 1) / 6));
    for (let y = firstYear + 1; y <= lastYear; y += step) {
      const x = xOf(new Date(y, 0, 1).getTime() / 1000);
      if (x > PAD.left + 20 && x < W - PAD.right - 10) years.push({ x, label: String(y) });
    }
    const points = changes.map((c) => ({ x: xOf(c.time), y: yOf(c.newRating) }));
    return { bands, years, points };
  }, [changes, W]);

  const tip = hover !== null ? changes[hover] : null;
  const tipPt = hover !== null ? geo.points[hover] : null;
  const delta = tip ? tip.newRating - tip.oldRating : 0;

  return (
    <div ref={wrap} className="relative" onMouseLeave={() => setHover(null)}>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="block h-auto w-full"
        role="img"
        aria-label={`Codeforces rating over ${changes.length} rated contest${changes.length === 1 ? '' : 's'}, latest ${changes[changes.length - 1]!.newRating}`}
      >
        {geo.bands.map((b) => (
          <g key={b.key}>
            <rect
              x={PAD.left}
              y={b.y0}
              width={W - PAD.left - PAD.right}
              height={Math.max(0, b.y1 - b.y0)}
              fill={colors.band(b.key)}
              opacity={colors.bandOpacity}
            />
            {b.label !== null && (
              <text
                x={PAD.left - 5}
                y={b.y1 + 3.5}
                textAnchor="end"
                fontSize={10}
                className="fill-muted"
              >
                {b.label}
              </text>
            )}
          </g>
        ))}
        {geo.years.map((y) => (
          <text
            key={y.label}
            x={y.x}
            y={H - 5}
            textAnchor="middle"
            fontSize={10}
            className="fill-muted"
          >
            {y.label}
          </text>
        ))}
        <polyline
          points={geo.points.map((pt) => `${pt.x},${pt.y}`).join(' ')}
          fill="none"
          stroke={p.chartLine}
          strokeWidth={1.5}
          strokeLinejoin="round"
        />
        {geo.points.map((pt, i) => (
          <g key={changes[i]!.contestId}>
            <circle
              cx={pt.x}
              cy={pt.y}
              r={hover === i ? 5 : 3.5}
              fill={colors.text(rankKeyForRating(changes[i]!.newRating))}
              stroke={p.surface}
              strokeWidth={1.5}
            />
            {/* Bigger invisible target for the pointer. */}
            <circle cx={pt.x} cy={pt.y} r={9} fill="transparent" onMouseEnter={() => setHover(i)} />
          </g>
        ))}
      </svg>

      {tip && tipPt && (
        <div
          role="tooltip"
          className={`pointer-events-none absolute z-10 max-w-[16rem] -translate-y-full rounded-md bg-fg px-2.5 py-1.5 text-xs text-surface shadow ${
            tipPt.x < W * 0.3 ? '' : tipPt.x > W * 0.7 ? '-translate-x-full' : '-translate-x-1/2'
          }`}
          style={{
            left: `${(tipPt.x / W) * 100}%`,
            top: `calc(${(tipPt.y / H) * 100}% - 8px)`,
          }}
        >
          <p className="truncate font-semibold">{tip.contestName}</p>
          <p className="opacity-80">
            {dateFmt.format(new Date(tip.time * 1000))} · Rank #{tip.rank}
          </p>
          <p className="font-medium tabular-nums">
            {delta >= 0 ? `+${delta}` : delta} → {tip.newRating}
          </p>
        </div>
      )}
    </div>
  );
}
