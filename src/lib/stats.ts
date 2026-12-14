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
  /** Columns of 7 rows (Sunday..Saturday); `null` = outside the range. */
  weeks: (HeatmapCell | null)[][];
  months: { week: number; label: string }[];
  total: number;
}

/** GitHub-style grid of the last `days` days ending on `today` (inclusive). */
export function buildHeatmap(
  counts: ReadonlyMap<string, number>,
  today: Date,
  days = 365,
): HeatmapData {
  const end = addDays(today, 0);
  const start = addDays(end, -(days - 1));
  const gridStart = addDays(start, -start.getDay());

  const weeks: (HeatmapCell | null)[][] = [];
  let total = 0;
  for (let i = 0; ; i++) {
    const date = addDays(gridStart, i);
    if (date > end && i % 7 === 0) break;
    if (i % 7 === 0) weeks.push([]);
    const week = weeks[weeks.length - 1]!;
    if (date < start || date > end) {
      week.push(null);
      continue;
    }
    const key = dayKey(date);
    const count = counts.get(key) ?? 0;
    total += count;
    week.push({ key, date, count, level: heatLevel(count) });
  }

  const months: { week: number; label: string }[] = [];
  weeks.forEach((week, w) => {
    const firstOfMonth = week.find((c) => c && (c.date.getDate() === 1 || w === 0));
    if (!firstOfMonth) return;
    const label = firstOfMonth.date.toLocaleString('en-US', { month: 'short' });
    const last = months[months.length - 1];
    // Avoid overlapping labels: a partial first month yields to the next one.
    if (last && w - last.week < 3) months.pop();
    months.push({ week: w, label });
  });

  return { weeks, months, total };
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

export const selectHeatmap = memoizeOne((counts: ReadonlyMap<string, number>, todayKey: string) =>
  buildHeatmap(counts, parseDayKey(todayKey)),
);
