import { useEffect, useId, useRef, useState } from 'react';
import { usePalette } from '../lib/palette';
import type { StreakState } from '../lib/stats';

const FLAME_PATH =
  'M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z';

/**
 * LeetCode-style streak flame.
 * - active (solved today): filled orange -> yellow gradient with a soft glow
 * - pending (streak alive, nothing today): filled grey
 * - none: grey outline
 * It pops once when the state turns active during the session (first solve of the day).
 */
export function StreakFlame({
  state,
  className = 'h-5 w-5',
}: {
  state: StreakState;
  className?: string;
}) {
  const p = usePalette();
  const gradientId = `flame-${useId().replace(/:/g, '')}`;
  const prev = useRef(state);
  const [pop, setPop] = useState(false);

  useEffect(() => {
    if (prev.current !== 'active' && state === 'active') setPop(true);
    prev.current = state;
  }, [state]);

  const active = state === 'active';
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden
      className={`${className} shrink-0 ${pop ? 'motion-safe:animate-flame-pop' : ''}`}
      style={active ? { filter: `drop-shadow(0 0 3px ${p.flame.glow})` } : undefined}
      onAnimationEnd={() => setPop(false)}
    >
      {active && (
        <defs>
          <linearGradient id={gradientId} x1="0" y1="1" x2="0" y2="0">
            <stop offset="0%" stopColor={p.flame.from} />
            <stop offset="100%" stopColor={p.flame.to} />
          </linearGradient>
        </defs>
      )}
      <path
        d={FLAME_PATH}
        fill={active ? `url(#${gradientId})` : state === 'pending' ? p.flame.idle : 'none'}
        stroke={active ? p.flame.from : p.flame.idle}
        strokeWidth={state === 'none' ? 2 : 1}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
