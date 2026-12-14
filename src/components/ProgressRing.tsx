import { useState } from 'react';
import type { ReactNode } from 'react';

export interface RingSegment {
  label: string;
  value: number;
  /** Total for this segment, shown on hover ("56 / 139"). */
  of?: number;
  /** Tailwind stroke class, e.g. "stroke-easy". */
  className: string;
}

/**
 * LeetCode-style donut: consecutive arcs for each segment over a track.
 * Hovering (or focusing) an arc shows its label and count in the center.
 */
export function ProgressRing({
  segments,
  max,
  size = 148,
  stroke = 10,
  center,
  label,
}: {
  segments: RingSegment[];
  max: number;
  size?: number;
  stroke?: number;
  center: ReactNode;
  label: string;
}) {
  const [hovered, setHovered] = useState<RingSegment | null>(null);
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const gap = segments.filter((s) => s.value > 0).length > 1 ? 3 : 0;

  let offset = 0;
  const arcs = segments.map((s) => {
    const len = max > 0 ? (s.value / max) * c : 0;
    const arc = { s, start: offset, len: Math.max(0, len - gap) };
    offset += len;
    return arc;
  });

  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        role="img"
        aria-label={label}
        className="-rotate-90"
      >
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          strokeWidth={stroke}
          className="stroke-line"
        />
        {arcs.map(({ s, start, len }) =>
          len > 0 ? (
            <circle
              key={s.label}
              cx={size / 2}
              cy={size / 2}
              r={r}
              fill="none"
              strokeWidth={hovered === s ? stroke + 3 : stroke}
              strokeLinecap="butt"
              strokeDasharray={`${len} ${c - len}`}
              strokeDashoffset={-start}
              className={`cursor-default transition-[stroke-width] duration-150 ${s.className}`}
              onMouseEnter={() => setHovered(s)}
              onMouseLeave={() => setHovered(null)}
            >
              <title>
                {s.label}: {s.value}
                {s.of !== undefined ? ` / ${s.of}` : ''}
              </title>
            </circle>
          ) : null,
        )}
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
        {hovered ? (
          <>
            <span className="text-2xl font-semibold tabular-nums">
              {hovered.value}
              {hovered.of !== undefined && (
                <span className="text-sm font-normal text-muted">/{hovered.of}</span>
              )}
            </span>
            <span className="text-xs text-muted">{hovered.label}</span>
          </>
        ) : (
          center
        )}
      </div>
    </div>
  );
}
