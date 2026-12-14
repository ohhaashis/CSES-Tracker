import { signOut } from 'firebase/auth';
import { doc, getDoc, serverTimestamp, writeBatch } from 'firebase/firestore';
import { ExternalLink } from 'lucide-react';
import { useState } from 'react';
import type { FormEvent } from 'react';
import { Field, FormError } from '../components/AuthForm';
import { AuthLayout } from '../components/Layouts';
import { Avatar, CfHandle, Spinner } from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { fetchCfUser, formatRank, HANDLE_RE, rankColorClass, type CfUser } from '../lib/cf';
import { auth, db } from '../lib/firebase';
import { errorMessage, isCode } from '../lib/errors';
import { useDocumentTitle } from '../lib/useDocumentTitle';

export function LinkHandlePage() {
  useDocumentTitle('Link your handle');
  const { user } = useAuth();
  const { theme } = useTheme();
  const [input, setInput] = useState('');
  const [found, setFound] = useState<CfUser | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onLookup(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setFound(null);
    const handle = input.trim();
    if (!HANDLE_RE.test(handle)) {
      setError('Handles are 3–24 characters: letters, digits, "_", "." or "-".');
      return;
    }
    setBusy(true);
    try {
      setFound(await fetchCfUser(handle));
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  async function onConfirm() {
    if (!user || !found) return;
    setError(null);
    setBusy(true);
    const handleLower = found.handle.toLowerCase();
    try {
      const handleRef = doc(db, 'handles', handleLower);
      const existing = await getDoc(handleRef);
      if (existing.exists() && existing.data().uid !== user.uid) {
        setError(`"${found.handle}" is already linked to another CSES Tracker account.`);
        setBusy(false);
        return;
      }
      const batch = writeBatch(db);
      if (!existing.exists()) batch.set(handleRef, { uid: user.uid });
      batch.set(doc(db, 'users', user.uid), {
        handle: found.handle,
        handleLower,
        cfRating: found.rating,
        cfRank: found.rank,
        cfAvatar: found.avatar,
        verified: false,
        theme,
        createdAt: serverTimestamp(),
      });
      await batch.commit();
      // AuthContext picks up the new profile and the guard redirects to the dashboard.
    } catch (err) {
      setError(
        isCode(err, 'permission-denied')
          ? `"${found.handle}" was just linked to another account. Try a different handle.`
          : errorMessage(err),
      );
      setBusy(false);
    }
  }

  return (
    <AuthLayout>
      <div className="card p-6 sm:p-8">
        <p className="text-xs font-medium uppercase tracking-wide text-accent">Step 2 of 2</p>
        <h1 className="mt-1 text-xl font-semibold">Link your Codeforces handle</h1>
        <p className="muted mt-1 text-sm">
          Your handle shows up in the navbar with your rank color. Each handle can be linked to one
          account.
        </p>

        <form onSubmit={onLookup} className="mt-6 space-y-4" noValidate>
          <Field
            id="handle"
            label="Codeforces handle"
            placeholder="e.g. tourist"
            autoComplete="off"
            autoCapitalize="off"
            spellCheck={false}
            value={input}
            onChange={(e) => {
              setInput(e.target.value);
              setFound(null);
            }}
          />
          {!found && (
            <button type="submit" className="btn-primary w-full" disabled={busy || !input.trim()}>
              {busy && <Spinner className="h-4 w-4" />}
              Look up handle
            </button>
          )}
        </form>

        {found && (
          <div className="mt-5 rounded-xl border border-line p-4">
            <div className="flex items-center gap-4">
              <Avatar src={found.avatar} name={found.handle} size={56} />
              <div className="min-w-0">
                <CfHandle handle={found.handle} rank={found.rank} className="text-lg" />
                <p className={`text-sm font-medium ${rankColorClass(found.rank)}`}>
                  {formatRank(found.rank)}
                </p>
                <p className="muted text-sm">Rating: {found.rating ?? 'Unrated'}</p>
              </div>
              <a
                href={`https://codeforces.com/profile/${encodeURIComponent(found.handle)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="icon-btn ml-auto"
                aria-label={`Open ${found.handle} on Codeforces`}
              >
                <ExternalLink className="h-4 w-4" />
              </a>
            </div>
            <p className="mt-4 text-sm">Is this you?</p>
            <div className="mt-3 flex flex-col gap-2 sm:flex-row">
              <button
                type="button"
                className="btn-primary flex-1"
                onClick={onConfirm}
                disabled={busy}
              >
                {busy && <Spinner className="h-4 w-4" />}
                Yes, link this handle
              </button>
              <button
                type="button"
                className="btn-secondary"
                onClick={() => setFound(null)}
                disabled={busy}
              >
                No, change it
              </button>
            </div>
          </div>
        )}

        <div className="mt-4">
          <FormError message={error} />
        </div>
      </div>

      <p className="muted mt-6 text-center text-sm">
        Signed in as {user?.email ?? 'your account'} ·{' '}
        <button type="button" className="link" onClick={() => void signOut(auth)}>
          Sign out
        </button>
      </p>
    </AuthLayout>
  );
}
