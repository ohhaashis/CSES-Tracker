import { doc, updateDoc } from 'firebase/firestore';
import { ExternalLink, ShieldCheck, Timer } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { checkCfVerification } from '../lib/cf';
import { db } from '../lib/firebase';
import { errorMessage } from '../lib/errors';
import { Spinner } from './ui';

const WINDOW_SECONDS = 5 * 60;
const POLL_MS = 15_000;
/** Allow for the user's clock being slightly ahead of Codeforces' clock. */
const CLOCK_SKEW_SECONDS = 60;

type Phase =
  { kind: 'idle' } | { kind: 'waiting'; since: number; deadline: number } | { kind: 'expired' };

function formatClock(totalSeconds: number) {
  const s = Math.max(0, totalSeconds);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

/**
 * Proves handle ownership: the user submits a compile error to Codeforces 4A
 * within 5 minutes, and we poll /api/cf-verify every 15 s until it shows up.
 */
export function VerifyHandle() {
  const { user, profile } = useAuth();
  const toast = useToast();
  const [phase, setPhase] = useState<Phase>({ kind: 'idle' });
  const [now, setNow] = useState(() => Date.now());
  const [checking, setChecking] = useState(false);
  const [lastError, setLastError] = useState<string | null>(null);
  const inFlight = useRef(false);

  const handle = profile?.handle ?? '';
  const uid = user?.uid;

  const check = useCallback(
    async (since: number) => {
      if (inFlight.current || !uid) return;
      inFlight.current = true;
      setChecking(true);
      try {
        if (await checkCfVerification(handle, since)) {
          await updateDoc(doc(db, 'users', uid), { verified: true });
          setPhase({ kind: 'idle' });
          toast.show('Handle verified! You now have a verified badge.', 'success');
        }
        setLastError(null);
      } catch (err) {
        setLastError(errorMessage(err));
      } finally {
        inFlight.current = false;
        setChecking(false);
      }
    },
    [handle, uid, toast],
  );

  useEffect(() => {
    if (phase.kind !== 'waiting') return;
    const tick = window.setInterval(() => {
      const t = Date.now();
      setNow(t);
      if (t >= phase.deadline) setPhase({ kind: 'expired' });
    }, 1000);
    const poll = window.setInterval(() => void check(phase.since), POLL_MS);
    return () => {
      window.clearInterval(tick);
      window.clearInterval(poll);
    };
  }, [phase, check]);

  if (!profile || profile.verified) return null;

  function start() {
    const t = Date.now();
    setNow(t);
    setLastError(null);
    setPhase({
      kind: 'waiting',
      since: Math.floor(t / 1000) - CLOCK_SKEW_SECONDS,
      deadline: t + WINDOW_SECONDS * 1000,
    });
  }

  if (phase.kind === 'idle') {
    return (
      <button type="button" className="btn-secondary" onClick={start}>
        <ShieldCheck className="h-4 w-4" aria-hidden />
        Verify handle
      </button>
    );
  }

  return (
    <div className="w-full rounded-xl border border-indigo-200 bg-indigo-50/60 p-4 text-sm dark:border-indigo-500/30 dark:bg-indigo-500/10">
      {phase.kind === 'waiting' ? (
        <>
          <div className="flex items-center justify-between gap-3">
            <p className="font-semibold">Verify that you own “{handle}”</p>
            <span
              className="inline-flex items-center gap-1 font-mono tabular-nums text-indigo-700 dark:text-indigo-300"
              aria-label="Time remaining"
            >
              <Timer className="h-4 w-4" aria-hidden />
              {formatClock(Math.ceil((phase.deadline - now) / 1000))}
            </span>
          </div>
          <ol className="mt-3 list-decimal space-y-1 pl-5 text-gray-700 dark:text-gray-300">
            <li>
              Submit any code that gives a <strong>Compilation Error</strong> to{' '}
              <a
                href="https://codeforces.com/problemset/problem/4/A"
                target="_blank"
                rel="noopener noreferrer"
                className="link inline-flex items-center gap-0.5"
              >
                Codeforces problem 4A
                <ExternalLink className="h-3 w-3" aria-hidden />
              </a>{' '}
              within 5 minutes, while logged in as <strong>{handle}</strong>.
            </li>
            <li>Keep this page open. We check automatically every 15 seconds.</li>
          </ol>
          <p className="mt-2 text-xs text-gray-600 dark:text-gray-400">
            Tip: submitting just the text <code>x</code> in C++ is enough.
          </p>
          {lastError && (
            <p className="mt-2 text-xs text-red-700 dark:text-red-400" role="alert">
              Last check failed: {lastError}
            </p>
          )}
          <div className="mt-4 flex flex-wrap gap-2">
            <button
              type="button"
              className="btn-primary"
              onClick={() => void check(phase.since)}
              disabled={checking}
            >
              {checking && <Spinner className="h-4 w-4" />}
              Check now
            </button>
            <button type="button" className="btn-ghost" onClick={() => setPhase({ kind: 'idle' })}>
              Cancel
            </button>
          </div>
          <p className="sr-only" aria-live="polite">
            {checking ? 'Checking Codeforces…' : ''}
          </p>
        </>
      ) : (
        <>
          <p className="font-semibold">Time’s up</p>
          <p className="mt-1 text-gray-700 dark:text-gray-300">
            We didn’t see a compilation error on 4A from {handle} in time. You can try again.
          </p>
          <div className="mt-3 flex gap-2">
            <button type="button" className="btn-primary" onClick={start}>
              Try again
            </button>
            <button type="button" className="btn-ghost" onClick={() => setPhase({ kind: 'idle' })}>
              Close
            </button>
          </div>
        </>
      )}
    </div>
  );
}
