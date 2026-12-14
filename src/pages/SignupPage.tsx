import { createUserWithEmailAndPassword } from 'firebase/auth';
import { useState } from 'react';
import type { FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { Divider, Field, FormError, GoogleButton } from '../components/AuthForm';
import { AuthLayout } from '../components/Layouts';
import { Spinner } from '../components/ui';
import { auth } from '../lib/firebase';
import { errorMessage } from '../lib/errors';
import { useDocumentTitle } from '../lib/useDocumentTitle';

export function SignupPage() {
  useDocumentTitle('Sign up');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    if (password.length < 6) return setError('Password must be at least 6 characters.');
    if (password !== confirm) return setError('Passwords do not match.');
    setBusy(true);
    try {
      await createUserWithEmailAndPassword(auth, email.trim(), password);
      // The route guards send new users to /link-handle.
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
    }
  }

  return (
    <AuthLayout>
      <div className="card p-6 sm:p-8">
        <p className="text-xs font-medium uppercase tracking-wide text-accent">Step 1 of 2</p>
        <h1 className="mt-1 text-xl font-semibold">Create your account</h1>
        <p className="muted mt-1 text-sm">
          Track every CSES problem you solve, topic by topic. Free and non-commercial.
        </p>

        <div className="mt-6">
          <GoogleButton onError={setError} />
        </div>
        <Divider />

        <form onSubmit={onSubmit} className="space-y-4" noValidate>
          <Field
            id="email"
            label="Email"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
          <Field
            id="password"
            label="Password"
            type="password"
            autoComplete="new-password"
            required
            minLength={6}
            hint="At least 6 characters."
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
          <Field
            id="confirm"
            label="Confirm password"
            type="password"
            autoComplete="new-password"
            required
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
          />
          <FormError message={error} />
          <button type="submit" className="btn-primary w-full" disabled={busy}>
            {busy && <Spinner className="h-4 w-4" />}
            Create account
          </button>
        </form>
      </div>
      <p className="muted mt-6 text-center text-sm">
        Already have an account?{' '}
        <Link to="/login" className="link">
          Log in
        </Link>
      </p>
    </AuthLayout>
  );
}
