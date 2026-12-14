import { useEffect, useRef, useState } from 'react';
import { dayKey, selectHeatmap, type HeatLevel, type HeatmapCell } from '../lib/stats';

const CELL = 11;
const GAP = 3;
const STEP = CELL + GAP;
const LEFT = 28; // room for weekday labels
const TOP = 18; // room for month labels
const PAD_TOP = 32; // headroom so the tooltip above the first row isn't clipped

const LEVEL_CLASSES: Record<HeatLevel, string> = {
  0: 'fill-surface-2',
  1: 'fill-indigo-200 dark:fill-indigo-900',
  2: 'fill-indigo-400 dark:fill-indigo-700',
  3: 'fill-indigo-600 dark:fill-indigo-500',
  4: 'fill-indigo-800 dark:fill-indigo-300',
};

const WEEKDAY_LABELS = [
  { row: 1, label: 'Mon' },
  { row: 3, label: 'Wed' },
  { row: 5, label: 'Fri' },
];

const fmt = new Intl.DateTimeFormat(undefined, {
  weekday: 'short',
  month: 'short',
  day: 'numeric',
  year: 'numeric',
});

interface Tip {
  cell: HeatmapCell;
  /** Position of the cell's top-center, in the scroll container's content coordinates. */
  x: number;
  y: number;
  align: 'start' | 'center' | 'end';
}

/** GitHub-style activity heatmap of the last 365 days, as a plain SVG. */
export function Heatmap({ counts }: { counts: ReadonlyMap<string, number> }) {
  const { weeks, months, total } = selectHeatmap(counts, dayKey(new Date()));
  const [tip, setTip] = useState<Tip | null>(null);
  const scroller = useRef<HTMLDivElement>(null);

  // On narrow screens, start scrolled to the most recent weeks.
  useEffect(() => {
    const el = scroller.current;
    if (el) el.scrollLeft = el.scrollWidth;
  }, []);

  const width = LEFT + weeks.length * STEP;
  const height = TOP + 7 * STEP;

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
      <div
        ref={scroller}
        className="relative -mt-6 overflow-x-auto pb-2"
        style={{ paddingTop: PAD_TOP }}
        onMouseLeave={() => setTip(null)}
      >
        {/* Scales to the card width; on narrow screens it keeps its natural size and scrolls. */}
        <svg
          viewBox={`0 0 ${width} ${height}`}
          style={{ minWidth: width }}
          role="img"
          aria-label={`${total} problem${total === 1 ? '' : 's'} solved in the last year`}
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
            week.map((cell, row) =>
              cell ? (
                <rect
                  key={cell.key}
                  x={LEFT + w * STEP}
                  y={TOP + row * STEP}
                  width={CELL}
                  height={CELL}
                  rx={2}
                  className={LEVEL_CLASSES[cell.level]}
                  onMouseEnter={(e) => showTip(cell, e.currentTarget)}
                />
              ) : null,
            ),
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
          </div>
        )}
      </div>

      <div className="muted mt-2 flex flex-wrap items-center justify-between gap-2 text-xs">
        <span>{total} solved in the last year</span>
        <span className="flex items-center gap-1" aria-hidden>
          Less
          {([0, 1, 2, 3, 4] as const).map((l) => (
            <svg key={l} width={CELL} height={CELL}>
              <rect width={CELL} height={CELL} rx={2} className={LEVEL_CLASSES[l]} />
            </svg>
          ))}
          More
        </span>
      </div>
    </div>
  );
}
