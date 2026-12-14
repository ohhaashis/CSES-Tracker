import { describe, expect, it } from 'vitest';
import {
  addDays,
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
