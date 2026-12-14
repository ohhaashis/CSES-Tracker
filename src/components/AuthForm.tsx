import { signInWithPopup } from 'firebase/auth';
import { AlertCircle } from 'lucide-react';
import { useState } from 'react';
import type { InputHTMLAttributes, ReactNode } from 'react';
import { auth, googleProvider } from '../lib/firebase';
import { errorMessage } from '../lib/errors';
import { Spinner } from './ui';

export function Field({
  label,
  id,
  hint,
  ...input
}: { label: string; id: string; hint?: ReactNode } & InputHTMLAttributes<HTMLInputElement>) {
  return (
    <div>
      <label htmlFor={id} className="label">
        {label}
      </label>
      <input id={id} className="input" {...input} />
      {hint && <p className="muted mt-1.5 text-xs">{hint}</p>}
    </div>
  );
}

export function FormError({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <p
      role="alert"
      className="flex items-start gap-2 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-500/10 dark:text-red-400"
    >
      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
      {message}
    </p>
  );
}

function GoogleIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4" aria-hidden>
      <path
        fill="#EA4335"
        d="M12 10.2v3.9h5.5c-.24 1.4-1.7 4.1-5.5 4.1-3.3 0-6-2.7-6-6.1s2.7-6.1 6-6.1c1.9 0 3.1.8 3.8 1.5l2.6-2.5C16.8 3.4 14.6 2.4 12 2.4 6.7 2.4 2.4 6.7 2.4 12S6.7 21.6 12 21.6c6.9 0 9.2-4.9 9.2-7.4 0-.5-.05-.9-.12-1.3H12z"
      />
    </svg>
  );
}

export function GoogleButton({ onError }: { onError: (msg: string) => void }) {
  const [busy, setBusy] = useState(false);
  return (
    <button
      type="button"
      className="btn-secondary w-full"
      disabled={busy}
      onClick={async () => {
        setBusy(true);
        try {
          await signInWithPopup(auth, googleProvider);
        } catch (err) {
          onError(errorMessage(err));
          setBusy(false);
        }
      }}
    >
      {busy ? <Spinner className="h-4 w-4" /> : <GoogleIcon />}
      Continue with Google
    </button>
  );
}

export function Divider() {
  return (
    <div className="my-5 flex items-center gap-3 text-xs uppercase tracking-wide text-gray-400 dark:text-gray-500">
      <span className="h-px flex-1 bg-gray-200 dark:bg-gray-800" />
      or
      <span className="h-px flex-1 bg-gray-200 dark:bg-gray-800" />
    </div>
  );
}
