import {
  deleteUser,
  EmailAuthProvider,
  reauthenticateWithCredential,
  reauthenticateWithPopup,
} from 'firebase/auth';
import { collection, doc, getDocs, updateDoc, writeBatch } from 'firebase/firestore';
import { ExternalLink, Globe, RefreshCw, RotateCcw, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Field, FormError } from '../components/AuthForm';
import { ConfirmDialog } from '../components/Modal';
import { ShareButton } from '../components/ShareButton';
import { VerifyHandle } from '../components/VerifyHandle';
import { Avatar, CfHandle, Spinner, VerifiedBadge } from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { useProgress } from '../context/ProgressContext';
import { useToast } from '../context/ToastContext';
import { fetchCfUser, formatRank, rankColorClass } from '../lib/cf';
import { auth, db, googleProvider } from '../lib/firebase';
import { errorMessage } from '../lib/errors';
import { useDocumentTitle } from '../lib/useDocumentTitle';
import { setProfilePublic } from '../lib/userActions';

type Dialog = 'reset' | 'delete' | null;

function PublicProfileSettings() {
  const { user, profile } = useAuth();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  if (!user || !profile) return null;
  const { isPublic, handle, handleLower } = profile;
  const uid = user.uid;
  const path = `/u/${encodeURIComponent(handle)}`;

  async function toggle() {
    setBusy(true);
    try {
      await setProfilePublic(uid, handleLower, !isPublic);
      toast.show(
        isPublic ? 'Your profile is now private.' : 'Your profile is now public.',
        'success',
      );
    } catch (err) {
      toast.show(`Couldn't update visibility. ${errorMessage(err)}`, 'error');
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="card p-5 sm:p-6" aria-labelledby="public-heading">
      <h2 id="public-heading" className="font-semibold">
        Public profile
      </h2>
      <p className="mt-1 text-sm text-muted">
        Shows your handle, rank, solved count, streaks, heatmap and topic progress at{' '}
        <span className="font-medium text-fg">
          {window.location.host}
          {path}
        </span>
        . Your email and notes are never shared.
      </p>
      <div className="mt-4 flex items-center justify-between gap-4 rounded-lg bg-surface-2 px-4 py-3">
        <span id="public-switch-label" className="text-sm font-medium">
          Make my profile public
        </span>
        <button
          type="button"
          role="switch"
          aria-checked={isPublic}
          aria-labelledby="public-switch-label"
          onClick={toggle}
          disabled={busy}
          className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors duration-150 disabled:opacity-60 ${
            isPublic ? 'bg-accent-solid' : 'bg-line-strong'
          }`}
        >
          <span
            aria-hidden
            className={`inline-block h-5 w-5 rounded-full bg-white shadow transition-transform duration-150 ${
              isPublic ? 'translate-x-[22px]' : 'translate-x-0.5'
            }`}
          />
        </button>
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        <ShareButton handle={handle} isPublic={isPublic} label="Copy profile link" />
        {isPublic && (
          <Link to={path} className="btn-ghost">
            <Globe className="h-4 w-4" aria-hidden />
            View public profile
          </Link>
        )}
      </div>
    </section>
  );
}

export function ProfilePage() {
  useDocumentTitle('Profile');
  const { user, profile, setSuspended } = useAuth();
  const { progress, resetAll } = useProgress();
  const toast = useToast();

  const [refreshing, setRefreshing] = useState(false);
  const [dialog, setDialog] = useState<Dialog>(null);
  const [busy, setBusy] = useState(false);
  const [password, setPassword] = useState('');
  const [dialogError, setDialogError] = useState<string | null>(null);

  if (!user || !profile) return null;

  const isPasswordUser = user.providerData.some((p) => p.providerId === 'password');
  const solvedCount = Object.values(progress).filter((e) => e.solved).length;
  const memberSince = profile.createdAt?.toDate().toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });

  async function onRefresh() {
    if (!user || !profile) return;
    setRefreshing(true);
    try {
      const cf = await fetchCfUser(profile.handle);
      if (cf.handle.toLowerCase() !== profile.handleLower) {
        throw new Error(
          `Codeforces now reports this account as "${cf.handle}". Changing the linked handle isn't supported.`,
        );
      }
      await updateDoc(doc(db, 'users', user.uid), {
        handle: cf.handle,
        cfRating: cf.rating,
        cfRank: cf.rank,
        cfAvatar: cf.avatar,
      });
      toast.show('Codeforces data refreshed.', 'success');
    } catch (err) {
      toast.show(errorMessage(err), 'error');
    } finally {
      setRefreshing(false);
    }
  }

  function closeDialog() {
    setDialog(null);
    setPassword('');
    setDialogError(null);
  }

  async function onReset() {
    setBusy(true);
    try {
      await resetAll();
      toast.show('All progress has been reset.', 'success');
      closeDialog();
    } catch (err) {
      setDialogError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  async function onDelete() {
    const current = auth.currentUser;
    if (!current || !profile) return;
    setBusy(true);
    setDialogError(null);
    try {
      // Re-authenticate first so the final deleteUser() can't fail with requires-recent-login.
      if (isPasswordUser) {
        await reauthenticateWithCredential(
          current,
          EmailAuthProvider.credential(current.email ?? '', password),
        );
      } else {
        await reauthenticateWithPopup(current, googleProvider);
      }
    } catch (err) {
      setDialogError(errorMessage(err));
      setBusy(false);
      return;
    }

    setSuspended(true);
    try {
      const progressDocs = await getDocs(collection(db, 'users', current.uid, 'progress'));
      const refs = progressDocs.docs.map((d) => d.ref);
      for (let i = 0; i < refs.length; i += 450) {
        const batch = writeBatch(db);
        refs.slice(i, i + 450).forEach((r) => batch.delete(r));
        await batch.commit();
      }
      const batch = writeBatch(db);
      batch.delete(doc(db, 'publicProfiles', profile.handleLower));
      batch.delete(doc(db, 'handles', profile.handleLower));
      batch.delete(doc(db, 'users', current.uid));
      await batch.commit();
      await deleteUser(current);
      toast.show('Your account has been deleted.', 'success');
    } catch (err) {
      setSuspended(false);
      toast.show(`Couldn't delete your account: ${errorMessage(err)}`, 'error');
    }
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <h1 className="text-2xl font-semibold tracking-tight">Profile</h1>

      <section className="card p-5 sm:p-6" aria-label="Codeforces account">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
          <Avatar src={profile.cfAvatar} name={profile.handle} size={72} />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <CfHandle handle={profile.handle} rank={profile.cfRank} className="text-xl" />
              {profile.verified ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-accent-soft px-2 py-0.5 text-xs font-medium text-accent">
                  <VerifiedBadge className="h-3.5 w-3.5" />
                  Verified
                </span>
              ) : (
                <span className="rounded-full bg-surface-2 px-2 py-0.5 text-xs font-medium text-fg-soft">
                  Unverified
                </span>
              )}
            </div>
            <p className={`mt-0.5 text-sm font-medium ${rankColorClass(profile.cfRank)}`}>
              {formatRank(profile.cfRank)}
            </p>
            <dl className="muted mt-2 grid grid-cols-2 gap-x-6 gap-y-1 text-sm sm:flex sm:flex-wrap">
              <div>
                <dt className="inline">Rating: </dt>
                <dd className="inline font-medium text-fg">{profile.cfRating ?? 'Unrated'}</dd>
              </div>
              <div>
                <dt className="inline">CSES solved: </dt>
                <dd className="inline font-medium text-fg">{solvedCount}</dd>
              </div>
              {memberSince && (
                <div className="col-span-2">
                  <dt className="inline">Member since </dt>
                  <dd className="inline">{memberSince}</dd>
                </div>
              )}
            </dl>
          </div>
        </div>

        <div className="mt-5 flex flex-wrap gap-2 border-t border-line-soft pt-5">
          <button type="button" className="btn-secondary" onClick={onRefresh} disabled={refreshing}>
            {refreshing ? (
              <Spinner className="h-4 w-4" />
            ) : (
              <RefreshCw className="h-4 w-4" aria-hidden />
            )}
            Refresh CF data
          </button>
          <a
            href={`https://codeforces.com/profile/${encodeURIComponent(profile.handle)}`}
            target="_blank"
            rel="noopener noreferrer"
            className="btn-ghost"
          >
            <ExternalLink className="h-4 w-4" aria-hidden />
            View on Codeforces
          </a>
          <VerifyHandle />
        </div>
        {!profile.verified && (
          <p className="muted mt-3 text-xs">
            Verification is optional. It proves the handle is yours and adds a check badge.
          </p>
        )}
      </section>

      <PublicProfileSettings />

      <section className="card p-5 sm:p-6" aria-label="Account">
        <h2 className="font-semibold">Account</h2>
        <p className="muted mt-1 text-sm">
          Signed in as {user.email ?? 'unknown'} via{' '}
          {isPasswordUser ? 'email & password' : 'Google'}.
        </p>
      </section>

      <section
        className="card border-red-200 p-5 sm:p-6 dark:border-red-500/30"
        aria-label="Danger zone"
      >
        <h2 className="font-semibold text-red-700 dark:text-red-400">Danger zone</h2>
        <div className="mt-4 space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-sm font-medium">Reset all progress</p>
              <p className="muted text-sm">Clears every tick, star and note. Your account stays.</p>
            </div>
            <button
              type="button"
              className="btn-secondary shrink-0"
              onClick={() => setDialog('reset')}
            >
              <RotateCcw className="h-4 w-4" aria-hidden />
              Reset progress
            </button>
          </div>
          <div className="flex flex-col gap-3 border-t border-line-soft pt-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-sm font-medium">Delete account</p>
              <p className="muted text-sm">
                Permanently deletes your account, progress and handle link.
              </p>
            </div>
            <button
              type="button"
              className="btn-danger shrink-0"
              onClick={() => setDialog('delete')}
            >
              <Trash2 className="h-4 w-4" aria-hidden />
              Delete account
            </button>
          </div>
        </div>
      </section>

      {dialog === 'reset' && (
        <ConfirmDialog
          title="Reset all progress?"
          confirmLabel="Reset progress"
          danger
          busy={busy}
          onConfirm={onReset}
          onClose={closeDialog}
        >
          <p>
            This removes all {Object.keys(progress).length} saved entries (ticks, stars and notes).
            This can’t be undone.
          </p>
          <FormError message={dialogError} />
        </ConfirmDialog>
      )}

      {dialog === 'delete' && (
        <ConfirmDialog
          title="Delete your account?"
          confirmLabel="Delete account"
          danger
          busy={busy}
          confirmDisabled={isPasswordUser && !password}
          onConfirm={onDelete}
          onClose={closeDialog}
        >
          <p>
            This permanently deletes your progress, unlinks <strong>{profile.handle}</strong> and
            removes your login. This can’t be undone.
          </p>
          {isPasswordUser ? (
            <Field
              id="confirm-password"
              label="Enter your password to confirm"
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          ) : (
            <p>You’ll be asked to sign in with Google once more to confirm.</p>
          )}
          <FormError message={dialogError} />
        </ConfirmDialog>
      )}
    </div>
  );
}
