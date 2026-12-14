/**
 * Pure, framework-free statistics derived from a user's progress.
 * All day bucketing uses the *local* timezone of the running browser.
 */

export type Difficulty = 'Easy' | 'Medium' | 'Hard';
export const DIFFICULTIES: readonly Difficulty[] = ['Easy', 'Medium', 'Hard'];

export interface Problem {
  id: string;
  name: string;
  url: string;
  difficulty: Difficulty;
}

export interface Section {
  section: string;
  slug: string;
  problems: Problem[];
}

export interface ProgressEntry {
  solved: boolean;
  solvedAt: Date | null;
  starred: boolean;
  note: string;
}

export type ProgressMap = Readonly<Record<string, ProgressEntry>>;

export const EMPTY_ENTRY: ProgressEntry = Object.freeze({
  solved: false,
  solvedAt: null,
  starred: false,
  note: '',
});

// ---------------------------------------------------------------- dates

/** Local-time calendar day key, e.g. "2024-03-09". */
export function dayKey(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

/** Inverse of {@link dayKey}: local midnight of that day. */
export function parseDayKey(key: string): Date {
  const [y = 1970, m = 1, d = 1] = key.split('-').map(Number);
  return new Date(y, m - 1, d);
}

/** Adds calendar days in local time (DST-safe, unlike adding 86_400_000 ms). */
export function addDays(d: Date, n: number): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
}

// ---------------------------------------------------------------- counting

/** Number of problems ticked solved on each local calendar day. */
export function countSolvedByDay(progress: ProgressMap): Map<string, number> {
  const counts = new Map<string, number>();
  for (const entry of Object.values(progress)) {
    if (!entry.solved || !entry.solvedAt) continue;
    const key = dayKey(entry.solvedAt);
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  return counts;
}

export interface Streaks {
  current: number;
  longest: number;
}

/**
 * Streak = consecutive local days with at least one tick.
 * The current streak stays alive through today: if nothing is ticked yet today,
 * it counts back from yesterday.
 */
export function computeStreaks(counts: ReadonlyMap<string, number>, today: Date): Streaks {
  const active = [...counts.entries()]
    .filter(([, n]) => n > 0)
    .map(([k]) => k)
    .sort();

  let longest = 0;
  let run = 0;
  let prev: string | null = null;
  for (const key of active) {
    run = prev !== null && dayKey(addDays(parseDayKey(prev), 1)) === key ? run + 1 : 1;
    longest = Math.max(longest, run);
    prev = key;
  }

  let current = 0;
  let cursor = (counts.get(dayKey(today)) ?? 0) > 0 ? today : addDays(today, -1);
  while ((counts.get(dayKey(cursor)) ?? 0) > 0) {
    current++;
    cursor = addDays(cursor, -1);
  }

  return { current, longest };
}

// ---------------------------------------------------------------- heatmap

export type HeatLevel = 0 | 1 | 2 | 3 | 4;

export function heatLevel(count: number): HeatLevel {
  if (count <= 0) return 0;
  if (count === 1) return 1;
  if (count <= 3) return 2;
  if (count <= 5) return 3;
  return 4;
}

export interface HeatmapCell {
  key: string;
  date: Date;
  count: number;
  level: HeatLevel;
}

export interface HeatmapData {
  /** Columns of 7 rows (Sunday..Saturday); `null` = outside the range (or in the future). */
  weeks: (HeatmapCell | null)[][];
  months: { week: number; label: string }[];
  /** Totals over the visible range. */
  total: number;
  activeDays: number;
  maxStreak: number;
}

/**
 * GitHub/LeetCode-style grid for the calendar days `start..end` (inclusive).
 * Days after `today` are left empty.
 */
export function buildHeatmapRange(
  counts: ReadonlyMap<string, number>,
  start: Date,
  end: Date,
  today: Date = end,
): HeatmapData {
  const first = addDays(start, 0);
  const last = addDays(end < today ? end : today, 0);
  const gridEnd = addDays(end, 0);
  const gridStart = addDays(first, -first.getDay());

  const weeks: (HeatmapCell | null)[][] = [];
  let total = 0;
  let activeDays = 0;
  let run = 0;
  let maxStreak = 0;
  for (let i = 0; ; i++) {
    const date = addDays(gridStart, i);
    if (date > gridEnd && i % 7 === 0) break;
    if (i % 7 === 0) weeks.push([]);
    const week = weeks[weeks.length - 1]!;
    if (date < first || date > last) {
      week.push(null);
      continue;
    }
    const key = dayKey(date);
    const count = counts.get(key) ?? 0;
    total += count;
    if (count > 0) {
      activeDays++;
      run++;
      maxStreak = Math.max(maxStreak, run);
    } else {
      run = 0;
    }
    week.push({ key, date, count, level: heatLevel(count) });
  }

  const months: { week: number; label: string }[] = [];
  weeks.forEach((week, w) => {
    const firstOfMonth = week.find((c) => c && (c.date.getDate() === 1 || w === 0));
    if (!firstOfMonth) return;
    const label = firstOfMonth.date.toLocaleString('en-US', { month: 'short' });
    const prev = months[months.length - 1];
    // Avoid overlapping labels: a partial first month yields to the next one.
    if (prev && w - prev.week < 3) months.pop();
    months.push({ week: w, label });
  });

  return { weeks, months, total, activeDays, maxStreak };
}

/** The last `days` days ending on `today` (inclusive). */
export function buildHeatmap(
  counts: ReadonlyMap<string, number>,
  today: Date,
  days = 365,
): HeatmapData {
  return buildHeatmapRange(counts, addDays(today, -(days - 1)), today, today);
}

/** A full calendar year (Jan 1 – Dec 31); days after `today` stay empty. */
export function buildYearHeatmap(
  counts: ReadonlyMap<string, number>,
  year: number,
  today: Date,
): HeatmapData {
  return buildHeatmapRange(counts, new Date(year, 0, 1), new Date(year, 11, 31), today);
}

/** Calendar years that have at least one solve, newest first. */
export interface MonthCell {
  cell: HeatmapCell;
  col: number;
  row: number;
}
export interface MonthBlock {
  key: string;
  label: string;
  cols: number;
  cells: MonthCell[];
}

/**
 * Splits heatmap days into per-month blocks (LeetCode style): each month gets
 * its own week columns (Sunday-first rows), so blocks can be drawn with a gap
 * between months. Days outside the range (null cells) are skipped.
 */
export function groupByMonth(weeks: readonly (HeatmapCell | null)[][]): MonthBlock[] {
  const blocks: MonthBlock[] = [];
  let current: MonthBlock | null = null;
  let firstDate: Date | null = null;
  for (const week of weeks) {
    for (const cell of week) {
      if (!cell) continue;
      const d = cell.date;
      const key = `${d.getFullYear()}-${d.getMonth()}`;
      if (!current || current.key !== key) {
        current = {
          key,
          label: d.toLocaleString('en-US', { month: 'short' }),
          cols: 0,
          cells: [],
        };
        blocks.push(current);
        firstDate = d;
      }
      // Columns count Sunday-started weeks from the block's first day.
      const offset = Math.round((d.getTime() - firstDate!.getTime()) / 86_400_000);
      const col = Math.floor((offset + firstDate!.getDay()) / 7);
      current.cells.push({ cell, col, row: d.getDay() });
      current.cols = Math.max(current.cols, col + 1);
    }
  }
  return blocks;
}

export function activityYears(counts: ReadonlyMap<string, number>): number[] {
  const years = new Set<number>();
  for (const [key, n] of counts) if (n > 0) years.add(parseDayKey(key).getFullYear());
  return [...years].sort((a, b) => b - a);
}

// ---------------------------------------------------------------- streak state & goals

/**
 * - active:  solved something today (lit flame)
 * - pending: streak alive from yesterday, nothing yet today (grey flame + hint)
 * - none:    no current streak
 */
export type StreakState = 'active' | 'pending' | 'none';

export function streakState(counts: ReadonlyMap<string, number>, today: Date): StreakState {
  if ((counts.get(dayKey(today)) ?? 0) > 0) return 'active';
  if ((counts.get(dayKey(addDays(today, -1))) ?? 0) > 0) return 'pending';
  return 'none';
}

/** Number of distinct days with at least one solve. */
export function countActiveDays(counts: ReadonlyMap<string, number>): number {
  let n = 0;
  for (const c of counts.values()) if (c > 0) n++;
  return n;
}

export const DAILY_GOAL_MIN = 1;
export const DAILY_GOAL_MAX = 10;
export const DAILY_GOAL_DEFAULT = 2;

/** Coerces any stored value into a valid daily goal (1–10, default 2). */
export function normalizeGoal(value: unknown): number {
  if (typeof value !== 'number' || !Number.isInteger(value)) return DAILY_GOAL_DEFAULT;
  return Math.min(DAILY_GOAL_MAX, Math.max(DAILY_GOAL_MIN, value));
}

export interface GoalProgress {
  solved: number;
  goal: number;
  reached: boolean;
  /** 0..1, capped at 1. */
  fraction: number;
}

export function goalProgress(solvedToday: number, goal: number): GoalProgress {
  const g = normalizeGoal(goal);
  return {
    solved: solvedToday,
    goal: g,
    reached: solvedToday >= g,
    fraction: Math.min(1, solvedToday / g),
  };
}

// ---------------------------------------------------------------- picking problems

export interface PickedProblem {
  problem: Problem;
  section: Section;
}

/** First unsolved problem in sheet order ("Up next"), or null if all are solved. */
export function nextUnsolved(
  sections: readonly Section[],
  progress: ProgressMap,
): PickedProblem | null {
  for (const section of sections) {
    for (const problem of section.problems) {
      if (!progress[problem.id]?.solved) return { problem, section };
    }
  }
  return null;
}

/** A uniformly random unsolved problem, optionally limited to one section. */
export function randomUnsolved(
  sections: readonly Section[],
  progress: ProgressMap,
  sectionSlug: string | null = null,
  random: () => number = Math.random,
): PickedProblem | null {
  const pool: PickedProblem[] = [];
  for (const section of sections) {
    if (sectionSlug && section.slug !== sectionSlug) continue;
    for (const problem of section.problems) {
      if (!progress[problem.id]?.solved) pool.push({ problem, section });
    }
  }
  if (pool.length === 0) return null;
  return pool[Math.min(pool.length - 1, Math.floor(random() * pool.length))]!;
}

// ---------------------------------------------------------------- formatting

/** "just now", "5m ago", "2h ago", "Yesterday", "3d ago", "Dec 3", "Dec 3, 2024". */
export function relativeTime(date: Date, now: Date = new Date()): string {
  const diffMs = now.getTime() - date.getTime();
  const days = Math.round(
    (parseDayKey(dayKey(now)).getTime() - parseDayKey(dayKey(date)).getTime()) / 864e5,
  );
  if (days <= 0) {
    if (diffMs < 60_000) return 'just now';
    if (diffMs < 3_600_000) return `${Math.floor(diffMs / 60_000)}m ago`;
    return `${Math.floor(diffMs / 3_600_000)}h ago`;
  }
  if (days === 1) return 'Yesterday';
  if (days < 7) return `${days}d ago`;
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: date.getFullYear() === now.getFullYear() ? undefined : 'numeric',
  });
}

// ---------------------------------------------------------------- per section

export interface SectionProgress {
  section: string;
  slug: string;
  solved: number;
  total: number;
}

export function sectionProgress(sections: readonly Section[], progress: ProgressMap) {
  return sections.map<SectionProgress>((s) => ({
    section: s.section,
    slug: s.slug,
    solved: s.problems.filter((p) => progress[p.id]?.solved).length,
    total: s.problems.length,
  }));
}

export function difficultyProgress(sections: readonly Section[], progress: ProgressMap) {
  const out = {} as Record<Difficulty, { solved: number; total: number }>;
  for (const d of DIFFICULTIES) out[d] = { solved: 0, total: 0 };
  for (const s of sections) {
    for (const p of s.problems) {
      out[p.difficulty].total++;
      if (progress[p.id]?.solved) out[p.difficulty].solved++;
    }
  }
  return out;
}

export interface RecentSolve {
  problem: Problem;
  section: string;
  solvedAt: Date;
}

export function recentlySolved(
  sections: readonly Section[],
  progress: ProgressMap,
  limit = 5,
): RecentSolve[] {
  const all: RecentSolve[] = [];
  for (const s of sections) {
    for (const p of s.problems) {
      const e = progress[p.id];
      if (e?.solved && e.solvedAt)
        all.push({ problem: p, section: s.section, solvedAt: e.solvedAt });
    }
  }
  return all.sort((a, b) => b.solvedAt.getTime() - a.solvedAt.getTime()).slice(0, limit);
}

// ---------------------------------------------------------------- aggregate

export interface DashboardStats {
  total: number;
  solved: number;
  solvedToday: number;
  streaks: Streaks;
  streakState: StreakState;
  activeDays: number;
  dayCounts: Map<string, number>;
  sections: SectionProgress[];
  difficulty: Record<Difficulty, { solved: number; total: number }>;
  recent: RecentSolve[];
}

export function computeStats(
  sections: readonly Section[],
  progress: ProgressMap,
  today: Date,
): DashboardStats {
  // Ignore entries for problems that are not in the sheet (e.g. removed from CSES),
  // so streaks/heatmap stay consistent with the solved totals.
  const known: Record<string, ProgressEntry> = {};
  for (const s of sections) {
    for (const p of s.problems) {
      const e = progress[p.id];
      if (e) known[p.id] = e;
    }
  }
  const dayCounts = countSolvedByDay(known);
  const perSection = sectionProgress(sections, progress);
  return {
    total: perSection.reduce((n, s) => n + s.total, 0),
    solved: perSection.reduce((n, s) => n + s.solved, 0),
    solvedToday: dayCounts.get(dayKey(today)) ?? 0,
    streaks: computeStreaks(dayCounts, today),
    streakState: streakState(dayCounts, today),
    activeDays: countActiveDays(dayCounts),
    dayCounts,
    sections: perSection,
    difficulty: difficultyProgress(sections, progress),
    recent: recentlySolved(sections, progress),
  };
}

/** Caches the last result; recomputes only when an argument changes (by ===). */
export function memoizeOne<A extends readonly unknown[], R>(fn: (...args: A) => R) {
  let lastArgs: A | null = null;
  let lastResult: R;
  return (...args: A): R => {
    if (lastArgs && args.length === lastArgs.length && args.every((a, i) => a === lastArgs![i])) {
      return lastResult;
    }
    lastResult = fn(...args);
    lastArgs = args;
    return lastResult;
  };
}

/** Memoized selector: pass a stable `progress` object and today's day key. */
export const selectStats = memoizeOne(
  (sections: readonly Section[], progress: ProgressMap, todayKey: string) =>
    computeStats(sections, progress, parseDayKey(todayKey)),
);

/** Heatmap for the past 365 days (`year === null`) or a calendar year. */
export const selectHeatmap = memoizeOne(
  (counts: ReadonlyMap<string, number>, todayKey: string, year: number | null) => {
    const today = parseDayKey(todayKey);
    return year === null ? buildHeatmap(counts, today) : buildYearHeatmap(counts, year, today);
  },
);

// ---------------------------------------------------------------- public profile

/** Non-sensitive summary published to `publicProfiles/{handleLower}`. */
export interface PublicSummary {
  totalSolved: number;
  sectionCounts: Record<string, number>;
  difficultyCounts: Record<Difficulty, number>;
  currentStreak: number;
  longestStreak: number;
  /** "YYYY-MM-DD" -> count, only days with activity in the last 365 days. */
  dailyCounts: Record<string, number>;
}

export function buildPublicSummary(
  sections: readonly Section[],
  progress: ProgressMap,
  today: Date,
): PublicSummary {
  const stats = computeStats(sections, progress, today);
  const since = dayKey(addDays(today, -364));
  const todayKey = dayKey(today);
  const dailyCounts: Record<string, number> = {};
  for (const [key, n] of [...stats.dayCounts].sort(([a], [b]) => a.localeCompare(b))) {
    if (n > 0 && key >= since && key <= todayKey) dailyCounts[key] = n;
  }
  const sectionCounts: Record<string, number> = {};
  for (const sec of stats.sections) sectionCounts[sec.slug] = sec.solved;
  return {
    totalSolved: stats.solved,
    sectionCounts,
    difficultyCounts: {
      Easy: stats.difficulty.Easy.solved,
      Medium: stats.difficulty.Medium.solved,
      Hard: stats.difficulty.Hard.solved,
    },
    currentStreak: stats.streaks.current,
    longestStreak: stats.streaks.longest,
    dailyCounts,
  };
}

/** One-line hint under the streak count. */
export function streakHint(state: StreakState): string {
  return state === 'active'
    ? 'You solved something today. Nice!'
    : state === 'pending'
      ? 'Solve one today to keep your streak'
      : 'Start a streak today';
}
