import { sendPasswordResetEmail, signInWithEmailAndPassword } from 'firebase/auth';
import { useState } from 'react';
import type { FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { Divider, Field, FormError, GoogleButton } from '../components/AuthForm';
import { AuthLayout } from '../components/Layouts';
import { Spinner } from '../components/ui';
import { useToast } from '../context/ToastContext';
import { auth } from '../lib/firebase';
import { errorMessage } from '../lib/errors';
import { useDocumentTitle } from '../lib/useDocumentTitle';

export function LoginPage() {
  useDocumentTitle('Log in');
  const toast = useToast();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      await signInWithEmailAndPassword(auth, email.trim(), password);
      // The route guard redirects once auth state updates.
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
    }
  }

  async function onForgot() {
    setError(null);
    if (!email.trim()) {
      setError('Enter your email above first, then click "Forgot password?".');
      return;
    }
    try {
      await sendPasswordResetEmail(auth, email.trim());
      toast.show('If an account exists for that email, a reset link is on its way.', 'success');
    } catch (err) {
      setError(errorMessage(err));
    }
  }

  return (
    <AuthLayout>
      <div className="card p-6 sm:p-8">
        <h1 className="text-xl font-semibold">Welcome back</h1>
        <p className="muted mt-1 text-sm">Log in to continue tracking your CSES progress.</p>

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
          <div>
            <Field
              id="password"
              label="Password"
              type="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
            <button type="button" onClick={onForgot} className="link mt-1.5 text-xs">
              Forgot password?
            </button>
          </div>
          <FormError message={error} />
          <button type="submit" className="btn-primary w-full" disabled={busy}>
            {busy && <Spinner className="h-4 w-4" />}
            Log in
          </button>
        </form>
      </div>
      <p className="muted mt-6 text-center text-sm">
        New here?{' '}
        <Link to="/signup" className="link">
          Create an account
        </Link>
      </p>
    </AuthLayout>
  );
}
