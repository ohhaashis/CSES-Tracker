import { useEffect, useMemo, useRef, useState } from 'react';
import {
  activityYears,
  dayKey,
  selectHeatmap,
  type HeatLevel,
  type HeatmapCell,
} from '../lib/stats';

const CELL = 11;
const GAP = 3;
const STEP = CELL + GAP;
const LEFT = 28; // room for weekday labels
const TOP = 18; // room for month labels
const PAD_TOP = 32; // headroom so the tooltip above the first row isn't clipped

const LEVEL_CLASSES: Record<HeatLevel, string> = {
  0: 'fill-heat-0',
  1: 'fill-heat-1',
  2: 'fill-heat-2',
  3: 'fill-heat-3',
  4: 'fill-heat-4',
};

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
 * LeetCode/GitHub-style activity heatmap (plain SVG): the past 365 days or a
 * calendar year, with solves / active days / max streak for the visible range.
 */
export function Heatmap({ counts }: { counts: ReadonlyMap<string, number> }) {
  const [year, setYear] = useState<number | null>(null);
  const todayKey = dayKey(new Date());
  const years = useMemo(() => activityYears(counts), [counts]);
  const { weeks, months, total, activeDays, maxStreak } = selectHeatmap(counts, todayKey, year);
  const [tip, setTip] = useState<Tip | null>(null);
  const scroller = useRef<HTMLDivElement>(null);

  // On narrow screens, start scrolled to the most recent weeks.
  useEffect(() => {
    const el = scroller.current;
    if (el) el.scrollLeft = year === null ? el.scrollWidth : 0;
  }, [year]);

  const width = LEFT + weeks.length * STEP;
  const height = TOP + 7 * STEP;
  const rangeLabel = year === null ? 'the past year' : String(year);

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
        <p className="text-sm">
          <span className="text-base font-semibold tabular-nums">{total}</span>{' '}
          <span className="text-muted">
            {total === 1 ? 'solve' : 'solves'} in {rangeLabel}
          </span>
        </p>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-muted">
          <span>
            Total active days:{' '}
            <span className="font-medium tabular-nums text-fg">{activeDays}</span>
          </span>
          <span>
            Max streak: <span className="font-medium tabular-nums text-fg">{maxStreak}</span>
          </span>
          <label htmlFor="heatmap-range" className="sr-only">
            Heatmap range
          </label>
          <select
            id="heatmap-range"
            value={year ?? 'past'}
            onChange={(e) => setYear(e.target.value === 'past' ? null : Number(e.target.value))}
            className="input w-auto py-1 text-sm"
          >
            <option value="past">Past year</option>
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
        className="relative overflow-x-auto pb-2"
        style={{ paddingTop: PAD_TOP - 16 }}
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
          {months.map((m) => (
            <text
              key={`${m.week}-${m.label}`}
              x={LEFT + m.week * STEP}
              y={11}
              className="fill-muted text-[10px]"
            >
              {m.label}
            </text>
          ))}
          {WEEKDAY_LABELS.map((d) => (
            <text
              key={d.label}
              x={0}
              y={TOP + d.row * STEP + CELL - 1.5}
              className="fill-muted text-[10px]"
            >
              {d.label}
            </text>
          ))}
          {weeks.map((week, w) =>
            week.map((cell, row) => {
              if (!cell) return null;
              const isToday = cell.key === todayKey;
              // Inset today's cell by half a stroke so its outline stays inside the grid.
              return (
                <rect
                  key={cell.key}
                  x={LEFT + w * STEP + (isToday ? 0.5 : 0)}
                  y={TOP + row * STEP + (isToday ? 0.5 : 0)}
                  width={isToday ? CELL - 1 : CELL}
                  height={isToday ? CELL - 1 : CELL}
                  rx={2}
                  strokeWidth={isToday ? 1 : 0}
                  className={`${LEVEL_CLASSES[cell.level]} ${isToday ? 'stroke-fg/60' : ''}`}
                  onMouseEnter={(e) => showTip(cell, e.currentTarget)}
                />
              );
            }),
          )}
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
            {tip.cell.key === todayKey ? ' (today)' : ''}
          </div>
        )}
      </div>

      <div className="mt-1 flex items-center justify-end gap-1 text-xs text-muted" aria-hidden>
        Less
        {([0, 1, 2, 3, 4] as const).map((l) => (
          <svg key={l} width={CELL} height={CELL}>
            <rect width={CELL} height={CELL} rx={2} className={LEVEL_CLASSES[l]} />
          </svg>
        ))}
        More
      </div>
    </div>
  );
}
