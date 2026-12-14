import type { Difficulty } from './stats';

/** Background classes for difficulty dots and bar segments (semantic tokens). */
export const DIFF_BG: Record<Difficulty, string> = {
  Easy: 'bg-easy',
  Medium: 'bg-medium',
  Hard: 'bg-hard',
};
