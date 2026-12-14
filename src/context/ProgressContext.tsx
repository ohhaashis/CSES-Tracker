import {
  collection,
  doc,
  onSnapshot,
  serverTimestamp,
  setDoc,
  Timestamp,
  writeBatch,
  type DocumentData,
} from 'firebase/firestore';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import type { ReactNode } from 'react';
import { db } from '../lib/firebase';
import { errorMessage } from '../lib/errors';
import { PROBLEM_BY_ID, SECTIONS } from '../lib/problems';
import {
  dayKey,
  EMPTY_ENTRY,
  selectStats,
  type DashboardStats,
  type ProgressEntry,
  type ProgressMap,
} from '../lib/stats';
import { useAuth } from './AuthContext';
import { useToast } from './ToastContext';

interface ProgressContextValue {
  status: 'loading' | 'ready' | 'error';
  error: string | null;
  progress: ProgressMap;
  toggleSolved: (id: string) => Promise<void>;
  toggleStar: (id: string) => Promise<void>;
  saveNote: (id: string, note: string) => Promise<void>;
  resetAll: () => Promise<void>;
}

const ProgressContext = createContext<ProgressContextValue | null>(null);

export const NOTE_MAX = 499; // Firestore rules require note.size() < 500

function toEntry(d: DocumentData): ProgressEntry {
  return {
    solved: d.solved === true,
    solvedAt: d.solvedAt instanceof Timestamp ? d.solvedAt.toDate() : null,
    starred: d.starred === true,
    note: typeof d.note === 'string' ? d.note : '',
  };
}

function sameEntry(a: ProgressEntry, b: ProgressEntry) {
  return (
    a.solved === b.solved &&
    a.starred === b.starred &&
    a.note === b.note &&
    a.solvedAt?.getTime() === b.solvedAt?.getTime()
  );
}

const nameOf = (id: string) => PROBLEM_BY_ID.get(id)?.name ?? `#${id}`;

interface SnapshotState {
  uid: string;
  map: ProgressMap;
  error: string | null;
}

/**
 * Subscribes once to `users/{uid}/progress` (≤ ~400 docs) and exposes it to the app.
 * Writes are optimistic: the change is shown immediately via `overrides`, and
 * rolled back (with a toast) if Firestore rejects it.
 */
export function ProgressProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const toast = useToast();
  const uid = user?.uid ?? null;

  const [snap, setSnap] = useState<SnapshotState | null>(null);
  const [overrides, setOverrides] = useState<Record<string, ProgressEntry>>({});

  useEffect(() => {
    if (!uid) return;
    return onSnapshot(
      collection(db, 'users', uid, 'progress'),
      (qs) => {
        setSnap((prev) => {
          // Reuse unchanged entry objects so memoized rows don't re-render.
          const prevMap = prev?.uid === uid ? prev.map : {};
          const map: Record<string, ProgressEntry> = {};
          qs.forEach((d) => {
            const next = toEntry(d.data());
            const old = prevMap[d.id];
            map[d.id] = old && sameEntry(old, next) ? old : next;
          });
          return { uid, map, error: null };
        });
      },
      (err) => setSnap({ uid, map: {}, error: errorMessage(err) }),
    );
  }, [uid]);

  const current = snap && snap.uid === uid ? snap : null;
  const base = current?.map;
  const progress = useMemo<ProgressMap>(
    () => (Object.keys(overrides).length ? { ...base, ...overrides } : (base ?? {})),
    [base, overrides],
  );

  const progressRef = useRef(progress);
  useEffect(() => {
    progressRef.current = progress;
  }, [progress]);

  const write = useCallback(
    async (id: string, next: ProgressEntry, failMsg: string) => {
      if (!uid) return;
      setOverrides((o) => ({ ...o, [id]: next }));
      try {
        await setDoc(doc(db, 'users', uid, 'progress', id), {
          solved: next.solved,
          solvedAt: next.solvedAt ? Timestamp.fromDate(next.solvedAt) : null,
          starred: next.starred,
          note: next.note,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        toast.show(`${failMsg} ${errorMessage(err)}`, 'error');
        throw err;
      } finally {
        // Drop the override (success: snapshot now has it; failure: rollback),
        // unless a newer change for this problem has replaced it meanwhile.
        setOverrides((o) => {
          if (o[id] !== next) return o;
          const rest = { ...o };
          delete rest[id];
          return rest;
        });
      }
    },
    [uid, toast],
  );

  const toggleSolved = useCallback(
    (id: string) => {
      const e = progressRef.current[id] ?? EMPTY_ENTRY;
      const solved = !e.solved;
      return write(
        id,
        { ...e, solved, solvedAt: solved ? new Date() : null },
        `Couldn't update "${nameOf(id)}".`,
      ).catch(() => undefined);
    },
    [write],
  );

  const toggleStar = useCallback(
    (id: string) => {
      const e = progressRef.current[id] ?? EMPTY_ENTRY;
      return write(id, { ...e, starred: !e.starred }, `Couldn't star "${nameOf(id)}".`).catch(
        () => undefined,
      );
    },
    [write],
  );

  /** Rejects on failure so the note dialog can stay open. */
  const saveNote = useCallback(
    (id: string, note: string) =>
      write(
        id,
        { ...(progressRef.current[id] ?? EMPTY_ENTRY), note: note.slice(0, NOTE_MAX) },
        `Couldn't save the note for "${nameOf(id)}".`,
      ),
    [write],
  );

  const resetAll = useCallback(async () => {
    if (!uid) return;
    const ids = Object.keys(base ?? {});
    for (let i = 0; i < ids.length; i += 450) {
      const batch = writeBatch(db);
      for (const id of ids.slice(i, i + 450)) batch.delete(doc(db, 'users', uid, 'progress', id));
      await batch.commit();
    }
  }, [uid, base]);

  const value = useMemo<ProgressContextValue>(
    () => ({
      status: !current ? 'loading' : current.error ? 'error' : 'ready',
      error: current?.error ?? null,
      progress,
      toggleSolved,
      toggleStar,
      saveNote,
      resetAll,
    }),
    [current, progress, toggleSolved, toggleStar, saveNote, resetAll],
  );

  return <ProgressContext.Provider value={value}>{children}</ProgressContext.Provider>;
}

export function useProgress(): ProgressContextValue {
  const ctx = useContext(ProgressContext);
  if (!ctx) throw new Error('useProgress must be used inside <ProgressProvider>');
  return ctx;
}

/** Memoized dashboard statistics for the current user. */
export function useStats(): DashboardStats {
  const { progress } = useProgress();
  return selectStats(SECTIONS, progress, dayKey(new Date()));
}
