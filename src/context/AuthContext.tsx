import { onAuthStateChanged, type User } from 'firebase/auth';
import { doc, onSnapshot, Timestamp, type DocumentData } from 'firebase/firestore';
import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { auth, db } from '../lib/firebase';
import { errorMessage } from '../lib/errors';
import { normalizeGoal } from '../lib/stats';
import type { UserProfile } from '../types';

/**
 * - loading:     waiting for Firebase Auth or the user's profile doc
 * - signedOut:   no Firebase user
 * - needsHandle: signed in, but no `users/{uid}` doc yet (must link a CF handle)
 * - ready:       signed in with a profile
 * - error:       the profile doc could not be read
 */
export type AuthStatus = 'loading' | 'signedOut' | 'needsHandle' | 'ready' | 'error';

interface AuthContextValue {
  status: AuthStatus;
  user: User | null;
  profile: UserProfile | null;
  error: string | null;
  /** While true, status stays 'loading' (used during account deletion to avoid redirects). */
  setSuspended: (suspended: boolean) => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function toProfile(d: DocumentData): UserProfile {
  return {
    handle: String(d.handle ?? ''),
    handleLower: String(d.handleLower ?? ''),
    cfRating: typeof d.cfRating === 'number' ? d.cfRating : null,
    cfRank: typeof d.cfRank === 'string' ? d.cfRank : null,
    cfAvatar: typeof d.cfAvatar === 'string' ? d.cfAvatar : null,
    verified: d.verified === true,
    theme: d.theme === 'dark' ? 'dark' : 'light',
    createdAt: d.createdAt instanceof Timestamp ? d.createdAt : null,
    dailyGoal: normalizeGoal(d.dailyGoal),
    isPublic: d.isPublic !== false,
  };
}

interface ProfileState {
  uid: string;
  profile: UserProfile | null;
  error: string | null;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [profileState, setProfileState] = useState<ProfileState | null>(null);
  const [suspended, setSuspended] = useState(false);

  useEffect(
    () =>
      onAuthStateChanged(auth, (u) => {
        setUser(u);
        if (!u) setSuspended(false);
        setAuthReady(true);
      }),
    [],
  );

  const uid = user?.uid;
  useEffect(() => {
    if (!uid) return;
    return onSnapshot(
      doc(db, 'users', uid),
      (snap) =>
        setProfileState({
          uid,
          profile: snap.exists() ? toProfile(snap.data()) : null,
          error: null,
        }),
      (err) => setProfileState({ uid, profile: null, error: errorMessage(err) }),
    );
  }, [uid]);

  const value = useMemo<AuthContextValue>(() => {
    const base = { setSuspended };
    if (!authReady) return { ...base, status: 'loading', user: null, profile: null, error: null };
    if (!user) return { ...base, status: 'signedOut', user: null, profile: null, error: null };
    // Profile state may still belong to a previous user until the new snapshot arrives.
    if (suspended || profileState?.uid !== user.uid) {
      return { ...base, status: 'loading', user, profile: null, error: null };
    }
    if (profileState.error) {
      return { ...base, status: 'error', user, profile: null, error: profileState.error };
    }
    if (!profileState.profile) {
      return { ...base, status: 'needsHandle', user, profile: null, error: null };
    }
    return { ...base, status: 'ready', user, profile: profileState.profile, error: null };
  }, [authReady, user, profileState, suspended]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}
