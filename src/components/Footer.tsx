import { formatCount, useLiveStats } from '../lib/liveStats';

/** "● 7 online · 128 coders tracking CSES". Hidden if either source fails. */
function LiveCounter() {
  const { online, users, failed } = useLiveStats();
  if (failed) return null;
  const loading = online === null || users === null;
  return (
    <p
      className="mb-2 inline-flex items-center gap-2 rounded-full border border-line px-3 py-1 text-xs text-muted"
      aria-live="polite"
      aria-busy={loading}
    >
      <span className="relative flex h-2 w-2" aria-hidden>
        <span
          className="absolute inline-flex h-full w-full rounded-full opacity-60 motion-safe:animate-ping-soft"
          style={{ backgroundColor: '#22c55e' }}
        />
        <span
          className="relative inline-flex h-2 w-2 rounded-full"
          style={{ backgroundColor: '#22c55e' }}
        />
      </span>
      <span>
        <span className="font-semibold tabular-nums text-fg">
          {online === null ? '—' : formatCount(online)}
        </span>{' '}
        online
      </span>
      <span aria-hidden>·</span>
      <span>
        <span className="font-semibold tabular-nums text-fg">
          {users === null ? '—' : formatCount(users)}
        </span>{' '}
        {users === 1 ? 'coder' : 'coders'} tracking CSES
      </span>
    </p>
  );
}

export function Footer() {
  return (
    <footer className="border-t border-line">
      <div className="muted mx-auto max-w-6xl px-4 py-6 text-center text-xs leading-relaxed">
        <LiveCounter />
        <br />
        Problems from the{' '}
        <a
          href="https://cses.fi/problemset"
          target="_blank"
          rel="noopener noreferrer"
          className="link"
        >
          CSES Problem Set
        </a>{' '}
        by Antti Laaksonen, licensed{' '}
        <a
          href="https://creativecommons.org/licenses/by-nc-sa/4.0/"
          target="_blank"
          rel="noopener noreferrer"
          className="link"
        >
          CC BY-NC-SA 4.0
        </a>
        . This site is non-commercial and not affiliated with CSES.
      </div>
    </footer>
  );
}
