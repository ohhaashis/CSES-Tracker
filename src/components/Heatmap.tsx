import { useEffect, useMemo, useRef, useState } from 'react';
import { usePalette } from '../lib/palette';
import {
  activityYears,
  dayKey,
  groupByMonth,
  selectHeatmap,
  type HeatLevel,
  type HeatmapCell,
} from '../lib/stats';

const CELL = 11;
const GAP = 3;
const STEP = CELL + GAP;
const MONTH_GAP = 7; // extra space between month blocks (LeetCode style)
const LEFT = 28; // room for weekday labels
const GRID_H = 7 * STEP - GAP;
const LABEL_H = 18; // month labels below the grid
const PAD_TOP = 34; // headroom so the tooltip above the first row isn't clipped

const LEVELS: HeatLevel[] = [0, 1, 2, 3, 4];

const WEEKDAY_LABELS = [
  { row: 1, label: 'Mon' },
  { row: 3, label: 'Wed' },
  { row: 5, label: 'Fri' },
];

const fmt = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric' });

interface Tip {
  cell: HeatmapCell;
  /** Position of the cell's top-center, in the scroll container's content coordinates. */
  x: number;
  y: number;
  align: 'start' | 'center' | 'end';
}

/**
 * LeetCode/Codeforces-style activity heatmap (plain SVG): the past year or a
 * calendar year, drawn as month blocks, with solves / active days / max streak.
 * Cell colors are hex attributes from the palette (no CSS variables), so they
 * render the same in every browser.
 */
export function Heatmap({ counts }: { counts: ReadonlyMap<string, number> }) {
  const p = usePalette();
  const [year, setYear] = useState<number | null>(null);
  const todayKey = dayKey(new Date());
  const thisYear = new Date().getFullYear();
  const years = useMemo(() => {
    const list = activityYears(counts);
    return list.includes(thisYear) ? list : [thisYear, ...list];
  }, [counts, thisYear]);
  const { weeks, total, activeDays, maxStreak } = selectHeatmap(counts, todayKey, year);
  const blocks = useMemo(() => groupByMonth(weeks), [weeks]);
  const [tip, setTip] = useState<Tip | null>(null);
  const scroller = useRef<HTMLDivElement>(null);

  // On narrow screens, start scrolled to the most recent weeks.
  useEffect(() => {
    const el = scroller.current;
    if (el) el.scrollLeft = year === null ? el.scrollWidth : 0;
  }, [year]);

  const offsets: number[] = [];
  let x = LEFT;
  for (const b of blocks) {
    offsets.push(x);
    x += b.cols * STEP - GAP + MONTH_GAP;
  }
  const width = Math.max(LEFT, x - MONTH_GAP);
  const height = GRID_H + LABEL_H;
  const rangeLabel = year === null ? 'the past one year' : String(year);

  function showTip(cell: HeatmapCell, target: SVGRectElement) {
    const el = scroller.current;
    if (!el) return;
    const r = target.getBoundingClientRect();
    const box = el.getBoundingClientRect();
    const visibleX = r.left - box.left + r.width / 2;
    setTip({
      cell,
      x: visibleX + el.scrollLeft,
      y: r.top - box.top + el.scrollTop,
      // Keep the tooltip inside the card near the left/right edges.
      align: visibleX < 110 ? 'start' : visibleX > el.clientWidth - 110 ? 'end' : 'center',
    });
  }

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <p className="text-sm sm:text-base">
          <span className="font-semibold tabular-nums">{total}</span>{' '}
          <span className="text-muted">
            {total === 1 ? 'solve' : 'solves'} in {rangeLabel}
          </span>
        </p>
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-muted">
          <span>
            Total active days:{' '}
            <span className="font-semibold tabular-nums text-fg">{activeDays}</span>
          </span>
          <span>
            Max streak: <span className="font-semibold tabular-nums text-fg">{maxStreak}</span>
          </span>
          <label htmlFor="heatmap-range" className="sr-only">
            Heatmap range
          </label>
          <select
            id="heatmap-range"
            value={year ?? 'current'}
            onChange={(e) => setYear(e.target.value === 'current' ? null : Number(e.target.value))}
            className="input w-auto py-1 text-sm"
          >
            <option value="current">Current</option>
            {years.map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div
        ref={scroller}
        className="relative overflow-x-auto pb-1"
        style={{ paddingTop: PAD_TOP - 18 }}
        onMouseLeave={() => setTip(null)}
      >
        {/* Scales to the card width; on narrow screens it keeps its natural size and scrolls. */}
        <svg
          viewBox={`0 0 ${width} ${height}`}
          style={{ minWidth: width }}
          role="img"
          aria-label={`${total} problem${total === 1 ? '' : 's'} solved in ${rangeLabel}, ${activeDays} active days, max streak ${maxStreak}`}
          className="block h-auto w-full"
        >
          {WEEKDAY_LABELS.map((d) => (
            <text
              key={d.label}
              x={0}
              y={d.row * STEP + CELL - 1.5}
              fontSize={10}
              className="fill-muted"
            >
              {d.label}
            </text>
          ))}
          {blocks.map((b, i) => (
            <g key={b.key}>
              {b.cells.map(({ cell, col, row }) => {
                const isToday = cell.key === todayKey;
                return (
                  <rect
                    key={cell.key}
                    x={offsets[i]! + col * STEP + (isToday ? 0.5 : 0)}
                    y={row * STEP + (isToday ? 0.5 : 0)}
                    width={isToday ? CELL - 1 : CELL}
                    height={isToday ? CELL - 1 : CELL}
                    rx={2.5}
                    fill={p.heat[cell.level]}
                    stroke={isToday ? p.todayOutline : undefined}
                    strokeOpacity={isToday ? 0.7 : undefined}
                    strokeWidth={isToday ? 1 : 0}
                    onMouseEnter={(e) => showTip(cell, e.currentTarget)}
                  />
                );
              })}
              {b.cols >= 2 && (
                <text
                  x={offsets[i]! + (b.cols * STEP - GAP) / 2}
                  y={GRID_H + 13}
                  textAnchor="middle"
                  fontSize={10}
                  className="fill-muted"
                >
                  {b.label}
                </text>
              )}
            </g>
          ))}
        </svg>

        {tip && (
          <div
            role="tooltip"
            className={`pointer-events-none absolute z-10 -translate-y-full whitespace-nowrap ${
              tip.align === 'start'
                ? ''
                : tip.align === 'end'
                  ? '-translate-x-full'
                  : '-translate-x-1/2'
            } rounded-md bg-fg px-2 py-1 text-xs text-surface shadow`}
            style={{
              left: tip.x + (tip.align === 'start' ? -12 : tip.align === 'end' ? 12 : 0),
              top: tip.y - 6,
            }}
          >
            <span className="font-semibold">
              {tip.cell.count === 0
                ? 'No problems'
                : `${tip.cell.count} problem${tip.cell.count === 1 ? '' : 's'}`}
            </span>{' '}
            on {fmt.format(tip.cell.date)}
          </div>
        )}
      </div>

      <div className="mt-1 flex items-center justify-end gap-1 text-xs text-muted" aria-hidden>
        Less
        {LEVELS.map((l) => (
          <svg key={l} width={CELL} height={CELL}>
            <rect width={CELL} height={CELL} rx={2.5} fill={p.heat[l]} />
          </svg>
        ))}
        More
      </div>
    </div>
  );
}
