import {
  ArrowUpDown,
  BarChart3,
  Binary,
  Calculator,
  GitBranch,
  Grid3x3,
  Hammer,
  Lightbulb,
  MessagesSquare,
  Network,
  Puzzle,
  Shapes,
  Sigma,
  SlidersHorizontal,
  Triangle,
  Type,
  Wand2,
  Waypoints,
  type LucideIcon,
} from 'lucide-react';

const ICONS: Record<string, LucideIcon> = {
  'introductory-problems': Lightbulb,
  'sorting-and-searching': ArrowUpDown,
  'dynamic-programming': Grid3x3,
  'graph-algorithms': Network,
  'range-queries': BarChart3,
  'tree-algorithms': GitBranch,
  mathematics: Sigma,
  'string-algorithms': Type,
  geometry: Triangle,
  'advanced-techniques': Wand2,
  'sliding-window-problems': SlidersHorizontal,
  'interactive-problems': MessagesSquare,
  'bitwise-operations': Binary,
  'construction-problems': Hammer,
  'advanced-graph-problems': Waypoints,
  'counting-problems': Calculator,
  'additional-problems-i': Puzzle,
  'additional-problems-ii': Shapes,
};

/** A lucide icon for a CSES section (falls back to a generic shape). */
export function sectionIcon(slug: string): LucideIcon {
  return ICONS[slug] ?? Shapes;
}
