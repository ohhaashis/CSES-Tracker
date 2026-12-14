import { useTheme } from '../context/ThemeContext';
import type { Difficulty, HeatLevel } from './stats';

/**
 * Colors that carry meaning (difficulty, activity, streak, rank) as plain hex
 * values per theme. They're applied as SVG attributes or inline styles rather
 * than through CSS variables, so they render even when a browser extension
 * (e.g. Dark Reader) or an older engine mangles `rgb(var(--x) / a)` values.
 *
 * `*Graphic` colors are used for arcs, bars and cells (the LeetCode palette).
 * `text` colors are AA-contrast (>= 4.5:1) shades of the same hue for labels.
 */
export interface Palette {
  difficulty: Record<Difficulty, { graphic: string; text: string; tint: string }>;
  track: string;
  heat: Record<HeatLevel, string>;
  todayOutline: string;
  flame: { from: string; to: string; glow: string; text: string; idle: string; tint: string };
  accent: string;
  success: string;
  successText: string;
  goal: string;
  /** Rating graph line and the ring drawn around its dots (= card surface). */
  chartLine: string;
  surface: string;
}

const LIGHT: Palette = {
  difficulty: {
    Easy: { graphic: '#00b8a3', text: '#00796b', tint: '#00b8a314' },
    Medium: { graphic: '#ffc01e', text: '#9a5b00', tint: '#ffc01e1f' },
    Hard: { graphic: '#ef4743', text: '#c62a22', tint: '#ef474314' },
  },
  track: '#e5e7eb',
  heat: { 0: '#ebedf0', 1: '#9be9a8', 2: '#40c463', 3: '#30a14e', 4: '#216e39' },
  todayOutline: '#1f2937',
  flame: {
    from: '#ff6b00',
    to: '#ffc300',
    glow: 'rgba(255, 107, 0, 0.45)',
    text: '#c2410c',
    idle: '#9ca3af',
    tint: '#fff1e6',
  },
  accent: '#4f46e5',
  success: '#16a34a',
  successText: '#047857',
  goal: '#16a34a',
  chartLine: '#6b7280',
  surface: '#ffffff',
};

const DARK: Palette = {
  difficulty: {
    Easy: { graphic: '#00b8a3', text: '#00b8a3', tint: '#00b8a31f' },
    Medium: { graphic: '#ffc01e', text: '#ffc01e', tint: '#ffc01e1a' },
    Hard: { graphic: '#ef4743', text: '#ff6b66', tint: '#ef47431f' },
  },
  track: '#374151',
  heat: { 0: '#2d333b', 1: '#0e4429', 2: '#006d32', 3: '#26a641', 4: '#39d353' },
  todayOutline: '#e5e7eb',
  flame: {
    from: '#ff6b00',
    to: '#ffc300',
    glow: 'rgba(255, 140, 0, 0.5)',
    text: '#ff9f43',
    idle: '#6b7280',
    tint: '#ff6b001f',
  },
  accent: '#818cf8',
  success: '#22c55e',
  successText: '#34d399',
  goal: '#22c55e',
  chartLine: '#9ca3af',
  surface: '#111827',
};

export function paletteFor(theme: 'light' | 'dark'): Palette {
  return theme === 'dark' ? DARK : LIGHT;
}

export function usePalette(): Palette {
  return paletteFor(useTheme().theme);
}

/* ---------------------------------------------------------------- Codeforces ranks */

export type RankKey =
  'newbie' | 'pupil' | 'specialist' | 'expert' | 'candidate master' | 'master' | 'grandmaster';

/** Rating bands as Codeforces draws them (master includes IM; grandmaster includes IGM/LGM). */
export const RATING_BANDS: { key: RankKey; min: number; max: number }[] = [
  { key: 'newbie', min: -Infinity, max: 1200 },
  { key: 'pupil', min: 1200, max: 1400 },
  { key: 'specialist', min: 1400, max: 1600 },
  { key: 'expert', min: 1600, max: 1900 },
  { key: 'candidate master', min: 1900, max: 2100 },
  { key: 'master', min: 2100, max: 2400 },
  { key: 'grandmaster', min: 2400, max: Infinity },
];

export function rankKeyForRating(rating: number): RankKey {
  return RATING_BANDS.find((b) => rating >= b.min && rating < b.max)?.key ?? 'newbie';
}

/** Codeforces rank names ("international master", "legendary grandmaster"...) -> band. */
export function rankKeyForName(rank: string | null | undefined): RankKey | null {
  if (!rank) return null;
  const r = rank.toLowerCase();
  if (r.includes('grandmaster')) return 'grandmaster';
  if (r.includes('candidate')) return 'candidate master';
  if (r.includes('master')) return 'master';
  if (r === 'newbie' || r === 'pupil' || r === 'specialist' || r === 'expert') return r;
  return null;
}

/** Official Codeforces rank colors, nudged per theme so text meets WCAG AA. */
const RANK_TEXT: Record<'light' | 'dark', Record<RankKey, string>> = {
  light: {
    newbie: '#6b6b6b',
    pupil: '#008000',
    specialist: '#03807a',
    expert: '#0000ff',
    'candidate master': '#aa00aa',
    master: '#b35900',
    grandmaster: '#e00000',
  },
  dark: {
    newbie: '#a3a3a3',
    pupil: '#3fbf3f',
    specialist: '#2ad1c6',
    expert: '#7b96ff',
    'candidate master': '#d870d8',
    master: '#ffa033',
    grandmaster: '#ff6363',
  },
};

/** Background bands of the rating graph (Codeforces' pastel scheme). */
const RANK_BAND: Record<RankKey, string> = {
  newbie: '#cccccc',
  pupil: '#77ff77',
  specialist: '#77ddbb',
  expert: '#aaaaff',
  'candidate master': '#ff88ff',
  master: '#ffcc88',
  grandmaster: '#ff7777',
};

export function useRankColors() {
  const { theme } = useTheme();
  return {
    text: (key: RankKey | null) => (key ? RANK_TEXT[theme][key] : undefined),
    band: (key: RankKey) => RANK_BAND[key],
    bandOpacity: theme === 'dark' ? 0.22 : 0.5,
  };
}

/** Soft per-section tints for topic icons (index = section order). */
const TOPIC_TINTS: Record<'light' | 'dark', [string, string][]> = {
  light: [
    ['#e0f2fe', '#0369a1'],
    ['#ede9fe', '#6d28d9'],
    ['#fce7f3', '#be185d'],
    ['#dcfce7', '#15803d'],
    ['#ffedd5', '#c2410c'],
    ['#e0e7ff', '#4338ca'],
    ['#fef9c3', '#a16207'],
    ['#ccfbf1', '#0f766e'],
    ['#fee2e2', '#b91c1c'],
  ],
  dark: [
    ['#0c4a6e66', '#7dd3fc'],
    ['#4c1d9566', '#c4b5fd'],
    ['#83184366', '#f9a8d4'],
    ['#14532d66', '#86efac'],
    ['#7c2d1266', '#fdba74'],
    ['#312e8166', '#a5b4fc'],
    ['#713f1266', '#fde047'],
    ['#134e4a66', '#5eead4'],
    ['#7f1d1d66', '#fca5a5'],
  ],
};

export function useTopicTint() {
  const { theme } = useTheme();
  const list = TOPIC_TINTS[theme];
  return (index: number) => {
    const [bg, fg] = list[index % list.length]!;
    return { backgroundColor: bg, color: fg };
  };
}
