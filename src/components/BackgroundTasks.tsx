import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { useEffect, useRef } from 'react';
import { useAuth } from '../context/AuthContext';
import { useProgress, useStats } from '../context/ProgressContext';
import { useToast } from '../context/ToastContext';
import { celebrate } from '../lib/confetti';
import { db } from '../lib/firebase';
import { SECTIONS } from '../lib/problems';
import { buildPublicSummary, dayKey, parseDayKey } from '../lib/stats';

const SYNC_DEBOUNCE_MS = 3000;

/**
 * Keeps `publicProfiles/{handleLower}` in sync with the user's progress:
 * - writes at most once per few seconds (trailing debounce),
 * - creates the doc on first load if it's missing (backfill),
 * - never runs while the profile is private.
 */
function PublicProfileSync() {
  const { user, profile } = useAuth();
  const { status, progress } = useProgress();
  const lastWritten = useRef<string | null>(null);
  const todayKey = dayKey(new Date());

  useEffect(() => {
    if (!user || !profile || status !== 'ready') return;
    if (!profile.isPublic) {
      lastWritten.current = null; // so turning it back on republishes immediately
      return;
    }
    const payload = {
      handle: profile.handle,
      cfRating: profile.cfRating,
      cfRank: profile.cfRank,
      cfAvatar: profile.cfAvatar,
      verified: profile.verified,
      ...buildPublicSummary(SECTIONS, progress, parseDayKey(todayKey)),
    };
    const key = JSON.stringify(payload);
    if (key === lastWritten.current) return;

    const timer = window.setTimeout(
      () => {
        setDoc(doc(db, 'publicProfiles', profile.handleLower), {
          ...payload,
          updatedAt: serverTimestamp(),
        })
          .then(() => {
            lastWritten.current = key;
          })
          .catch((err: unknown) => console.warn('Could not update the public profile:', err));
      },
      lastWritten.current === null ? 1000 : SYNC_DEBOUNCE_MS,
    );
    return () => window.clearTimeout(timer);
  }, [user, profile, status, progress, todayKey]);

  return null;
}

/** Celebrates (toast + small confetti) the moment today's goal is reached, once per day. */
function GoalWatcher() {
  const { user, profile } = useAuth();
  const { status } = useProgress();
  const { solvedToday } = useStats();
  const toast = useToast();
  const previous = useRef<number | null>(null);
  const goal = profile?.dailyGoal ?? 2;
  const uid = user?.uid;

  useEffect(() => {
    if (status !== 'ready' || !uid) return;
    const before = previous.current;
    previous.current = solvedToday;
    if (before === null || before >= goal || solvedToday < goal) return; // no transition

    const key = `goal-celebrated:${uid}:${dayKey(new Date())}`;
    let alreadyCelebrated = false;
    try {
      alreadyCelebrated = localStorage.getItem(key) === '1';
      localStorage.setItem(key, '1');
    } catch {
      /* storage unavailable: celebrate anyway */
    }
    if (alreadyCelebrated) return;
    toast.show(`Daily goal reached: ${goal} problem${goal === 1 ? '' : 's'} today!`, 'success');
    void celebrate();
  }, [solvedToday, goal, status, uid, toast]);

  return null;
}

export function BackgroundTasks() {
  return (
    <>
      <PublicProfileSync />
      <GoalWatcher />
    </>
  );
}
