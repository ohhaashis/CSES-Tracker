import { describe, expect, it } from 'vitest';
import {
  activityYears,
  buildHeatmapRange,
  groupByMonth,
  addDays,
  buildPublicSummary,
  buildYearHeatmap,
  countActiveDays,
  goalProgress,
  nextUnsolved,
  normalizeGoal,
  randomUnsolved,
  relativeTime,
  streakState,
  buildHeatmap,
  computeStats,
  computeStreaks,
  countSolvedByDay,
  dayKey,
  difficultyProgress,
  heatLevel,
  memoizeOne,
  parseDayKey,
  recentlySolved,
  sectionProgress,
  type ProgressEntry,
  type ProgressMap,
  type Section,
} from './stats';

// vite.config.ts runs tests with TZ=America/New_York (UTC-5 / UTC-4 with DST),
// so "local day" and "UTC day" differ and bucketing bugs show up.

const solved = (at: Date | string): ProgressEntry => ({
  solved: true,
  solvedAt: typeof at === 'string' ? new Date(at) : at,
  starred: false,
  note: '',
});

const countsOf = (...keys: string[]) => {
  const m = new Map<string, number>();
  for (const k of keys) m.set(k, (m.get(k) ?? 0) + 1);
  return m;
};

const SECTIONS: Section[] = [
  {
    section: 'Intro',
    slug: 'intro',
    problems: [
      { id: '1', name: 'A', url: 'u1', difficulty: 'Easy' },
      { id: '2', name: 'B', url: 'u2', difficulty: 'Medium' },
      { id: '3', name: 'C', url: 'u3', difficulty: 'Hard' },
    ],
  },
  {
    section: 'Graphs',
    slug: 'graphs',
    problems: [
      { id: '10', name: 'D', url: 'u10', difficulty: 'Easy' },
      { id: '11', name: 'E', url: 'u11', difficulty: 'Hard' },
    ],
  },
];

describe('test environment', () => {
  it('runs in a non-UTC timezone', () => {
    expect(new Date(2024, 0, 15).getTimezoneOffset()).toBe(300);
  });
});

describe('dayKey / addDays', () => {
  it('formats local calendar days', () => {
    expect(dayKey(new Date(2024, 2, 9, 23, 59))).toBe('2024-03-09');
    expect(dayKey(parseDayKey('2024-12-31'))).toBe('2024-12-31');
  });

  it('adds days across DST changes without drifting', () => {
    // DST starts in New York on 2024-03-10.
    expect(dayKey(addDays(parseDayKey('2024-03-09'), 1))).toBe('2024-03-10');
    expect(dayKey(addDays(parseDayKey('2024-03-10'), 1))).toBe('2024-03-11');
    expect(dayKey(addDays(parseDayKey('2024-11-03'), -1))).toBe('2024-11-02');
  });
});

describe('countSolvedByDay (local timezone bucketing)', () => {
  it('buckets by the local day, not the UTC day', () => {
    const progress: ProgressMap = {
      // 03:30 UTC on Mar 10 is 22:30 on Mar 9 in New York.
      '1': solved('2024-03-10T03:30:00Z'),
      // 05:30 UTC on Mar 10 is 00:30 on Mar 10 in New York (EST, before DST switch).
      '2': solved('2024-03-10T05:30:00Z'),
      '3': solved('2024-03-10T20:00:00Z'),
    };
    const counts = countSolvedByDay(progress);
    expect(counts.get('2024-03-09')).toBe(1);
    expect(counts.get('2024-03-10')).toBe(2);
  });

  it('ignores unsolved entries and entries without a date', () => {
    const progress: ProgressMap = {
      '1': { solved: false, solvedAt: new Date(), starred: true, note: '' },
      '2': { solved: true, solvedAt: null, starred: false, note: '' },
    };
    expect(countSolvedByDay(progress).size).toBe(0);
  });
});

describe('computeStreaks', () => {
  const today = parseDayKey('2024-06-15');

  it('is zero with no activity', () => {
    expect(computeStreaks(new Map(), today)).toEqual({ current: 0, longest: 0 });
  });

  it('counts consecutive days ending today', () => {
    const c = countsOf('2024-06-13', '2024-06-14', '2024-06-15', '2024-06-15');
    expect(computeStreaks(c, today)).toEqual({ current: 3, longest: 3 });
  });

  it('keeps the streak alive if nothing is ticked yet today', () => {
    const c = countsOf('2024-06-13', '2024-06-14');
    expect(computeStreaks(c, today).current).toBe(2);
  });

  it('breaks the current streak after a missed day', () => {
    const c = countsOf('2024-06-10', '2024-06-11', '2024-06-12', '2024-06-13');
    expect(computeStreaks(c, today)).toEqual({ current: 0, longest: 4 });
  });

  it('finds the longest run across months and DST changes', () => {
    const c = countsOf(
      '2024-02-28',
      '2024-02-29',
      '2024-03-01', // leap day crossing
      '2024-03-09',
      '2024-03-10',
      '2024-03-11',
      '2024-03-12', // DST crossing
      '2024-06-15',
    );
    expect(computeStreaks(c, today)).toEqual({ current: 1, longest: 4 });
  });
});

describe('buildHeatmap', () => {
  const today = parseDayKey('2024-06-15'); // a Saturday

  it('covers exactly the last 365 days in Sunday-first columns', () => {
    const { weeks } = buildHeatmap(new Map(), today);
    const cells = weeks.flat().filter((c) => c !== null);
    expect(cells).toHaveLength(365);
    expect(cells[0]!.key).toBe('2023-06-17');
    expect(cells[cells.length - 1]!.key).toBe('2024-06-15');
    for (const week of weeks) expect(week).toHaveLength(7);
    // Row index equals weekday.
    weeks.forEach((week) => week.forEach((c, row) => c && expect(c.date.getDay()).toBe(row)));
  });

  it('places counts on the right day and totals only the visible range', () => {
    const counts = countsOf('2024-06-15', '2024-06-15', '2024-01-01', '2022-01-01');
    const hm = buildHeatmap(counts, today);
    const byKey = new Map(hm.weeks.flat().flatMap((c) => (c ? [[c.key, c] as const] : [])));
    expect(byKey.get('2024-06-15')?.count).toBe(2);
    expect(byKey.get('2024-06-15')?.level).toBe(2);
    expect(byKey.get('2024-01-01')?.count).toBe(1);
    expect(hm.total).toBe(3);
  });

  it('labels months without overlaps', () => {
    const { months } = buildHeatmap(new Map(), today);
    expect(months.map((m) => m.label)).toContain('Jan');
    for (let i = 1; i < months.length; i++) {
      expect(months[i]!.week - months[i - 1]!.week).toBeGreaterThanOrEqual(3);
    }
  });

  it('maps counts to 5 intensity levels', () => {
    expect([0, 1, 2, 3, 4, 5, 6, 40].map(heatLevel)).toEqual([0, 1, 2, 2, 3, 3, 4, 4]);
  });
});

describe('per-section and difficulty counts', () => {
  const progress: ProgressMap = {
    '1': solved('2024-06-01T12:00:00Z'),
    '3': solved('2024-06-03T12:00:00Z'),
    '11': solved('2024-06-02T12:00:00Z'),
    '2': { solved: false, solvedAt: null, starred: true, note: 'revisit' },
    '999': solved('2024-06-04T12:00:00Z'), // unknown id: ignored
  };

  it('counts solved per section', () => {
    expect(sectionProgress(SECTIONS, progress)).toEqual([
      { section: 'Intro', slug: 'intro', solved: 2, total: 3 },
      { section: 'Graphs', slug: 'graphs', solved: 1, total: 2 },
    ]);
  });

  it('counts solved per difficulty', () => {
    expect(difficultyProgress(SECTIONS, progress)).toEqual({
      Easy: { solved: 1, total: 2 },
      Medium: { solved: 0, total: 1 },
      Hard: { solved: 2, total: 2 },
    });
  });

  it('lists recent solves newest first', () => {
    const recent = recentlySolved(SECTIONS, progress, 2);
    expect(recent.map((r) => r.problem.id)).toEqual(['3', '11']);
    expect(recent[1]!.section).toBe('Graphs');
  });

  it('aggregates dashboard stats', () => {
    const stats = computeStats(SECTIONS, progress, parseDayKey('2024-06-03'));
    expect(stats.total).toBe(5);
    expect(stats.solved).toBe(3);
    expect(stats.solvedToday).toBe(1);
    expect(stats.streaks).toEqual({ current: 3, longest: 3 });
  });
});

describe('memoizeOne', () => {
  it('reuses the result while arguments are identical', () => {
    let calls = 0;
    const f = memoizeOne((a: object, b: string) => {
      calls++;
      return { a, b };
    });
    const obj = {};
    const r1 = f(obj, 'x');
    expect(f(obj, 'x')).toBe(r1);
    expect(calls).toBe(1);
    f(obj, 'y');
    f({}, 'y');
    expect(calls).toBe(3);
  });
});

describe('streakState (flame color)', () => {
  const today = parseDayKey('2024-06-15');

  it('is active (lit flame) when something was solved today', () => {
    expect(streakState(countsOf('2024-06-14', '2024-06-15'), today)).toBe('active');
    expect(streakState(countsOf('2024-06-15'), today)).toBe('active');
  });

  it('is pending (grey flame + hint) when only yesterday has activity', () => {
    expect(streakState(countsOf('2024-06-13', '2024-06-14'), today)).toBe('pending');
  });

  it('is none when the streak is broken or never started', () => {
    expect(streakState(new Map(), today)).toBe('none');
    expect(streakState(countsOf('2024-06-13'), today)).toBe('none');
  });

  it('handles the day boundary in local time', () => {
    // 23:30 local on Jun 14 counts for "yesterday", not "today".
    const c = countSolvedByDay({ '1': solved(new Date(2024, 5, 14, 23, 30)) });
    expect(streakState(c, today)).toBe('pending');
    expect(streakState(c, parseDayKey('2024-06-14'))).toBe('active');
  });
});

describe('active days and max streak', () => {
  it('counts distinct active days', () => {
    expect(countActiveDays(countsOf('2024-01-01', '2024-01-01', '2024-01-03'))).toBe(2);
    expect(countActiveDays(new Map([['2024-01-01', 0]]))).toBe(0);
  });

  it('reports active days and max streak for the visible heatmap range', () => {
    const counts = countsOf(
      '2023-12-30',
      '2023-12-31',
      '2024-01-01',
      '2024-01-02', // run crosses the year boundary
      '2024-03-01',
    );
    const y2024 = buildYearHeatmap(counts, 2024, parseDayKey('2024-06-15'));
    expect(y2024.activeDays).toBe(3);
    expect(y2024.maxStreak).toBe(2); // only Jan 1-2 are inside 2024
    expect(y2024.total).toBe(3);
    const y2023 = buildYearHeatmap(counts, 2023, parseDayKey('2024-06-15'));
    expect(y2023.activeDays).toBe(2);
  });

  it('leaves future days of the current year empty', () => {
    const hm = buildYearHeatmap(new Map(), 2024, parseDayKey('2024-06-15'));
    const cells = hm.weeks.flat().filter((c) => c !== null);
    expect(cells[0]!.key).toBe('2024-01-01');
    expect(cells[cells.length - 1]!.key).toBe('2024-06-15');
  });

  it('lists years with activity, newest first', () => {
    expect(activityYears(countsOf('2022-05-01', '2024-01-01', '2024-02-01'))).toEqual([2024, 2022]);
  });
});

describe('daily goal', () => {
  it('normalizes stored goals to 1..10 with a default of 2', () => {
    expect(normalizeGoal(undefined)).toBe(2);
    expect(normalizeGoal('3')).toBe(2);
    expect(normalizeGoal(2.5)).toBe(2);
    expect(normalizeGoal(0)).toBe(1);
    expect(normalizeGoal(99)).toBe(10);
    expect(normalizeGoal(4)).toBe(4);
  });

  it('tracks progress toward the goal', () => {
    expect(goalProgress(1, 2)).toEqual({ solved: 1, goal: 2, reached: false, fraction: 0.5 });
    expect(goalProgress(2, 2).reached).toBe(true);
    expect(goalProgress(5, 2)).toMatchObject({ reached: true, fraction: 1 });
  });
});

describe('up next / random unsolved', () => {
  it('picks the first unsolved problem in sheet order', () => {
    expect(nextUnsolved(SECTIONS, {})?.problem.id).toBe('1');
    const p: Record<string, ProgressEntry> = {
      '1': solved('2024-01-01T12:00:00Z'),
      '2': solved('2024-01-01T12:00:00Z'),
    };
    expect(nextUnsolved(SECTIONS, p)?.problem.id).toBe('3');
    p['3'] = solved('2024-01-01T12:00:00Z');
    const next = nextUnsolved(SECTIONS, p);
    expect(next?.problem.id).toBe('10');
    expect(next?.section.slug).toBe('graphs');
  });

  it('returns null when everything is solved', () => {
    const all: Record<string, ProgressEntry> = {};
    for (const id of ['1', '2', '3', '10', '11']) all[id] = solved('2024-01-01T12:00:00Z');
    expect(nextUnsolved(SECTIONS, all)).toBeNull();
    expect(randomUnsolved(SECTIONS, all)).toBeNull();
  });

  it('picks only unsolved problems, optionally within one section', () => {
    const p: ProgressMap = {
      '1': solved('2024-01-01T12:00:00Z'),
      '10': solved('2024-01-01T12:00:00Z'),
    };
    // pool (sheet order): 2, 3, 11
    expect(randomUnsolved(SECTIONS, p, null, () => 0)?.problem.id).toBe('2');
    expect(randomUnsolved(SECTIONS, p, null, () => 0.99)?.problem.id).toBe('11');
    expect(randomUnsolved(SECTIONS, p, 'graphs', () => 0)?.problem.id).toBe('11');
    expect(randomUnsolved(SECTIONS, p, 'intro', () => 0.999999)?.problem.id).toBe('3');
  });
});

describe('relativeTime', () => {
  const now = new Date(2024, 5, 15, 18, 0);
  it('formats recent times', () => {
    expect(relativeTime(new Date(2024, 5, 15, 17, 59, 30), now)).toBe('just now');
    expect(relativeTime(new Date(2024, 5, 15, 17, 15), now)).toBe('45m ago');
    expect(relativeTime(new Date(2024, 5, 15, 8, 0), now)).toBe('10h ago');
  });
  it('uses calendar days for older times', () => {
    expect(relativeTime(new Date(2024, 5, 14, 23, 0), now)).toBe('Yesterday');
    expect(relativeTime(new Date(2024, 5, 12, 9, 0), now)).toBe('3d ago');
    expect(relativeTime(new Date(2024, 4, 1), now)).toBe('May 1');
    expect(relativeTime(new Date(2023, 4, 1), now)).toBe('May 1, 2023');
  });
});

describe('buildPublicSummary', () => {
  it('publishes only counts, never notes, and only the last 365 days of activity', () => {
    const progress: ProgressMap = {
      '1': { ...solved(new Date(2024, 5, 15, 9)), note: 'secret idea' },
      '11': solved(new Date(2024, 5, 14, 9)),
      '2': solved(new Date(2022, 0, 1, 9)), // older than a year
      '3': { solved: false, solvedAt: null, starred: true, note: 'private' },
    };
    const s = buildPublicSummary(SECTIONS, progress, parseDayKey('2024-06-15'));
    expect(s).toEqual({
      totalSolved: 3,
      sectionCounts: { intro: 2, graphs: 1 },
      difficultyCounts: { Easy: 1, Medium: 1, Hard: 1 },
      currentStreak: 2,
      longestStreak: 2,
      dailyCounts: { '2024-06-14': 1, '2024-06-15': 1 },
    });
    expect(JSON.stringify(s)).not.toMatch(/secret|private/);
  });
});

describe('groupByMonth', () => {
  it('splits days into Sunday-first week columns per month', () => {
    const counts = new Map([['2026-03-02', 2]]);
    const { weeks } = buildHeatmapRange(counts, new Date(2026, 1, 25), new Date(2026, 2, 10));
    const blocks = groupByMonth(weeks);
    expect(blocks.map((b) => b.label)).toEqual(['Feb', 'Mar']);
    // Feb 25 2026 is a Wednesday: Feb 25..28 fit in one column.
    expect(blocks[0]!.cols).toBe(1);
    expect(blocks[0]!.cells[0]).toMatchObject({ col: 0, row: 3 });
    // Mar 1 2026 is a Sunday: Mar 1..7 in column 0, Mar 8..10 in column 1.
    expect(blocks[1]!.cols).toBe(2);
    const mar2 = blocks[1]!.cells.find((c) => c.cell.key === '2026-03-02')!;
    expect(mar2).toMatchObject({ col: 0, row: 1 });
    expect(mar2.cell.count).toBe(2);
    expect(blocks[1]!.cells.at(-1)).toMatchObject({ col: 1, row: 2 });
  });
});
