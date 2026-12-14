import raw from '../data/problems.json';
import type { Difficulty, Problem, Section } from './stats';

/** All CSES sections in their original order (from the committed JSON). */
export const SECTIONS: readonly Section[] = raw.map((s) => ({
  section: s.section,
  slug: s.slug,
  problems: s.problems.map((p) => ({ ...p, difficulty: p.difficulty as Difficulty })),
}));

export const PROBLEM_BY_ID: ReadonlyMap<string, Problem> = new Map(
  SECTIONS.flatMap((s) => s.problems.map((p) => [p.id, p] as const)),
);

export const TOTAL_PROBLEMS = PROBLEM_BY_ID.size;
