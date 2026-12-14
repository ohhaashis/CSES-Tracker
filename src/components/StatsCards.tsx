import { CalendarDays, Check, CheckCircle2, Trophy } from 'lucide-react';
import { useState } from 'react';
import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { usePalette, useTopicTint } from '../lib/palette';
import { sectionIcon } from '../lib/sectionIcons';
import { DIFFICULTIES, streakHint, type Difficulty, type StreakState } from '../lib/stats';
import { StreakFlame } from './StreakFlame';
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

export type DifficultyCounts = Record<Difficulty, { solved: number; total: number }>;

/* ------------------------------------------------------------------ solved gauge */

const SIZE = 168;
const STROKE = 9;
const R = (SIZE - STROKE) / 2 - 2;
const C = SIZE / 2;
const SWEEP = 270; // degrees; the gap is at the bottom
const START = 135; // bottom-left, measured clockwise from 3 o'clock
const GAP = 10; // degrees between difficulty tracks (room for round caps)
const VIEW_H = Math.ceil(C + R * Math.sin(Math.PI / 4) + STROKE / 2 + 2);

function point(deg: number) {
  const a = (deg * Math.PI) / 180;
  return `${(C + R * Math.cos(a)).toFixed(2)} ${(C + R * Math.sin(a)).toFixed(2)}`;
}

function arcPath(from: number, to: number) {
  return `M ${point(from)} A ${R} ${R} 0 ${to - from > 180 ? 1 : 0} 1 ${point(to)}`;
}

const SHORT: Record<Difficulty, string> = { Easy: 'Easy', Medium: 'Med.', Hard: 'Hard' };

/**
 * LeetCode-style 270° gauge. Each difficulty gets a track sized by its share of
 * all problems, filled by how many of them are solved. Hovering a legend box
 * (or an arc) highlights that difficulty.
 */
export function SolvedGauge({
  solved,
  total,
  difficulty,
}: {
  solved: number;
  total: number;
  difficulty: DifficultyCounts;
}) {
  const p = usePalette();
  const [active, setActive] = useState<Difficulty | null>(null);
  const usable = SWEEP - GAP * (DIFFICULTIES.length - 1);

  let cursor = START;
  const tracks = DIFFICULTIES.map((d) => {
    const share = total ? difficulty[d].total / total : 1 / DIFFICULTIES.length;
    const from = cursor;
    const to = from + usable * share;
    cursor = to + GAP;
    const frac = difficulty[d].total ? difficulty[d].solved / difficulty[d].total : 0;
    return { d, from, to, fillTo: from + (to - from) * frac };
  });

  const shown = active ? difficulty[active] : null;

  return (
    <Card title="Solved problems" className="h-full">
      <div className="flex flex-wrap items-center justify-center gap-5 sm:flex-nowrap">
        <div className="relative shrink-0" style={{ width: SIZE, height: VIEW_H }}>
          <svg
            width={SIZE}
            height={VIEW_H}
            viewBox={`0 0 ${SIZE} ${VIEW_H}`}
            role="img"
            aria-label={`${solved} of ${total} solved: ${DIFFICULTIES.map((d) => `${d} ${difficulty[d].solved} of ${difficulty[d].total}`).join(', ')}`}
          >
            {tracks.map(({ d, from, to, fillTo }) => {
              const dim = active !== null && active !== d;
              const w = active === d ? STROKE + 3 : STROKE;
              return (
                <g
                  key={d}
                  opacity={dim ? 0.3 : 1}
                  className="transition-opacity duration-150"
                  onMouseEnter={() => setActive(d)}
                  onMouseLeave={() => setActive(null)}
                >
                  <path
                    d={arcPath(from, to)}
                    fill="none"
                    stroke={p.track}
                    strokeWidth={w}
                    strokeLinecap="round"
                  />
                  {fillTo > from && (
                    <path
                      d={arcPath(from, Math.max(fillTo, from + 0.01))}
                      fill="none"
                      stroke={p.difficulty[d].graphic}
                      strokeWidth={w}
                      strokeLinecap="round"
                    />
                  )}
                  <title>
                    {d}: {difficulty[d].solved} / {difficulty[d].total}
                  </title>
                </g>
              );
            })}
          </svg>
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center pt-2 text-center">
            {active && shown ? (
              <>
                <span className="text-3xl font-semibold tabular-nums">
                  {shown.solved}
                  <span className="text-base font-medium text-muted">/{shown.total}</span>
                </span>
                <span className="text-sm font-medium" style={{ color: p.difficulty[active].text }}>
                  {active}
                </span>
              </>
            ) : (
              <>
                <span className="text-4xl font-semibold tracking-tight tabular-nums">
                  {solved}
                  <span className="text-base font-medium text-muted">/{total}</span>
                </span>
                <span className="mt-0.5 inline-flex items-center gap-1 text-sm text-muted">
                  <Check className="h-4 w-4" style={{ color: p.success }} aria-hidden />
                  Solved
                </span>
              </>
            )}
          </div>
        </div>

        <ul className="grid w-full grid-cols-3 gap-2 sm:flex sm:max-w-[9.5rem] sm:flex-col">
          {DIFFICULTIES.map((d) => (
            <li
              key={d}
              tabIndex={0}
              onMouseEnter={() => setActive(d)}
              onMouseLeave={() => setActive(null)}
              onFocus={() => setActive(d)}
              onBlur={() => setActive(null)}
              className="cursor-default rounded-lg px-3 py-1.5 text-center outline-offset-1"
              style={{
                backgroundColor: p.difficulty[d].tint,
                boxShadow:
                  active === d ? `inset 0 0 0 1.5px ${p.difficulty[d].graphic}` : undefined,
              }}
            >
              <div className="text-xs font-semibold" style={{ color: p.difficulty[d].text }}>
                {SHORT[d]}
              </div>
              <div className="text-sm font-semibold tabular-nums">
                {difficulty[d].solved}
                <span className="font-normal text-muted">/{difficulty[d].total}</span>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </Card>
  );
}

/* ------------------------------------------------------------------ streak card */

/** Big flame, "N day streak", then longest streak and total active days. */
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
  const p = usePalette();
  return (
    <Card className="h-full">
      <div className="flex items-center gap-4">
        <span
          className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-surface-2"
          style={state === 'active' ? { backgroundColor: p.flame.tint } : undefined}
        >
          <StreakFlame state={state} className="h-9 w-9" />
        </span>
        <div className="min-w-0">
          <p className="text-2xl font-semibold tabular-nums">
            <span style={state === 'active' ? { color: p.flame.text } : undefined}>{current}</span>{' '}
            <span className="text-base font-medium">day streak</span>
          </p>
          {showHint && <p className="mt-0.5 text-sm text-muted">{streakHint(state)}</p>}
        </div>
      </div>
      <dl className="mt-4 grid grid-cols-2 gap-3 border-t border-line-soft pt-4 text-sm">
        <div>
          <dt className="flex items-center gap-1.5 text-muted">
            <Trophy className="h-4 w-4" aria-hidden />
            Longest streak
          </dt>
          <dd className="mt-0.5 font-semibold tabular-nums">
            {longest} day{longest === 1 ? '' : 's'}
          </dd>
        </div>
        <div>
          <dt className="flex items-center gap-1.5 text-muted">
            <CalendarDays className="h-4 w-4" aria-hidden />
            Total active days
          </dt>
          <dd className="mt-0.5 font-semibold tabular-nums">{activeDays}</dd>
        </div>
      </dl>
    </Card>
  );
}

/* ------------------------------------------------------------------ topics */

export interface TopicRow {
  section: string;
  slug: string;
  solved: number;
  total: number;
}

/** Topic-wise progress. With `linkToSheet`, each row opens that section on the Sheet. */
export function TopicList({
  rows,
  linkToSheet,
  startIndex = 0,
}: {
  rows: TopicRow[];
  linkToSheet?: boolean;
  /** Offset for the icon tint when a list is split into columns. */
  startIndex?: number;
}) {
  const p = usePalette();
  const tint = useTopicTint();
  return (
    <ul className="-mx-2 divide-y divide-line-soft">
      {rows.map((s, i) => {
        const Icon = sectionIcon(s.slug);
        const done = s.total > 0 && s.solved >= s.total;
        const pct = s.total ? Math.round((s.solved / s.total) * 100) : 0;
        const body = (
          <div className="flex items-center gap-3">
            <span
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg"
              style={tint(startIndex + i)}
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
                  <span
                    className="inline-flex items-center gap-1 font-medium"
                    style={{ color: p.successText }}
                  >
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
