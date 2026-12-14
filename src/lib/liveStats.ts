import { useSyncExternalStore } from 'react';
import { app } from './firebase';

/**
 * Live footer stats: visitors online now (Realtime Database presence) and the
 * number of coders tracking (GET /api/stats).
 *
 * Presence: every open tab adds /presence/{sid} = { online: true, ts }. `sid` is
 * random and anonymous (no uid, email or handle). A second random secret goes
 * to /presenceOwners/{sid}/{secret}, which nobody can read. Ending a session
 * requires that secret, so tabs can't end each other's sessions:
 * - on disconnect, the server replaces the node with { closed: secret } (an
 *   onDisconnect write is checked against the rules on its own, so it has to
 *   carry its proof in the value), and any tab then deletes the closed marker;
 * - on rotation, the tab deletes its node and secret in one multi-path write.
 *
 * Counting: tabs listen to /presence and count live nodes. That's one small
 * child per open tab, cheap at this site's scale and always exact; a
 * client-maintained /presenceCount could drift (crashes, double counting) and
 * can't be validated well by rules. Sessions rotate hourly and only sessions
 * younger than FRESH_MS are counted, so a node left behind by a client that
 * skipped onDisconnect drops out of the count (and anyone may delete it after 2h).
 */

export interface LiveStats {
  online: number | null;
  users: number | null;
  /** Either source failed: the counter hides itself. */
  failed: boolean;
}

const FRESH_MS = 75 * 60_000;
const ROTATE_MS = 60 * 60_000;
const FIRST_VALUE_TIMEOUT_MS = 15_000;

let state: LiveStats = { online: null, users: null, failed: false };
const listeners = new Set<() => void>();
let started = false;

/** Hide the counter; log why (the UI stays quiet). */
function fail(source: string, err?: unknown) {
  console.warn(
    `Live stats: ${source} unavailable.`,
    err instanceof Error ? err.message : (err ?? ''),
  );
  set({ failed: true });
}

function set(patch: Partial<LiveStats>) {
  state = { ...state, ...patch };
  listeners.forEach((l) => l());
}

function randomId(bytes: number): string {
  const buf = crypto.getRandomValues(new Uint8Array(bytes));
  return btoa(String.fromCharCode(...buf))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
}

async function startPresence() {
  if (!app.options.databaseURL) throw new Error('No databaseURL configured');
  const { getDatabase, ref, onValue, onDisconnect, update, serverTimestamp } =
    await import('firebase/database');
  const db = getDatabase(app);
  const root = ref(db);
  let session: { sid: string; secret: string } | null = null;
  let offset = 0;
  let sessions: Record<string, { ts?: unknown; closed?: unknown }> = {};

  async function openSession() {
    const old = session;
    session = { sid: randomId(15), secret: randomId(24) };
    if (old) {
      await onDisconnect(ref(db, `presence/${old.sid}`)).cancel();
      await update(root, {
        [`presence/${old.sid}`]: null,
        [`presenceOwners/${old.sid}/${old.secret}`]: null,
      }).catch(() => {});
    }
    const { sid, secret } = session;
    await update(root, {
      [`presence/${sid}`]: { online: true, ts: serverTimestamp() },
      [`presenceOwners/${sid}/${secret}`]: true,
    });
    // When this tab goes away the server closes the session, proving ownership with the secret.
    await onDisconnect(ref(db, `presence/${sid}`)).set({ closed: secret });
  }

  /** Delete closed markers (and their now-public secrets) and sessions older than 2h. */
  function prune() {
    const now = Date.now() + offset;
    for (const [sid, v] of Object.entries(sessions)) {
      if (sid === session?.sid) continue;
      if (typeof v.closed === 'string') {
        void update(root, {
          [`presence/${sid}`]: null,
          [`presenceOwners/${sid}/${v.closed}`]: null,
        }).catch(() => {});
      } else if (typeof v.ts === 'number' && now - v.ts > 2 * 60 * 60_000) {
        void update(root, { [`presence/${sid}`]: null }).catch(() => {});
      }
    }
  }

  function recount() {
    const now = Date.now() + offset;
    const online = Object.values(sessions).filter(
      (v) => typeof v.ts === 'number' && v.closed === undefined && now - v.ts < FRESH_MS,
    ).length;
    set({ online: Math.max(1, online) });
  }

  onValue(ref(db, '.info/serverTimeOffset'), (snap) => {
    offset = Number(snap.val()) || 0;
  });

  // Re-create the session every time the connection (re)opens: the server ran
  // onDisconnect while we were away.
  onValue(ref(db, '.info/connected'), (snap) => {
    if (snap.val() === true) openSession().catch((e: unknown) => fail('presence session', e));
  });

  const timeout = setTimeout(() => {
    if (state.online === null) fail('presence (timeout)');
  }, FIRST_VALUE_TIMEOUT_MS);

  onValue(
    ref(db, 'presence'),
    (snap) => {
      clearTimeout(timeout);
      sessions = (snap.val() as typeof sessions | null) ?? {};
      recount();
      prune();
    },
    (e) => fail('presence count', e),
  );

  setInterval(recount, 60_000);
  setInterval(() => void openSession().catch(() => {}), ROTATE_MS);
}

async function loadUsers() {
  const res = await fetch('/api/stats');
  const body = (await res.json().catch(() => null)) as { users?: unknown } | null;
  if (!res.ok || typeof body?.users !== 'number') throw new Error('stats unavailable');
  set({ users: body.users });
}

/** Starts presence and the user count once per page load (idempotent). */
export function startLiveStats() {
  if (started || typeof window === 'undefined') return;
  started = true;
  startPresence().catch((e: unknown) => fail('presence', e));
  loadUsers().catch((e: unknown) => fail('user count', e));
}

export function useLiveStats(): LiveStats {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => state,
  );
}

/** Rounds down so a count is never overstated: 7 -> "7", 1299 -> "1.2k", 12345 -> "12k", 1290000 -> "1.2M". */
export function formatCount(n: number): string {
  if (n < 1000) return String(n);
  if (n < 1_000_000) {
    const k = n / 1000;
    return `${k < 10 ? Math.floor(k * 10) / 10 : Math.floor(k)}k`.replace('.0k', 'k');
  }
  const m = n / 1_000_000;
  return `${m < 10 ? Math.floor(m * 10) / 10 : Math.floor(m)}M`.replace('.0M', 'M');
}
