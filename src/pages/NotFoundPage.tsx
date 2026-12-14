import { Link } from 'react-router-dom';
import { AuthLayout } from '../components/Layouts';

export function NotFoundPage() {
  return (
    <AuthLayout>
      <div className="card p-8 text-center">
        <p className="text-sm font-medium text-indigo-600 dark:text-indigo-400">404</p>
        <h1 className="mt-1 text-xl font-semibold">Page not found</h1>
        <p className="muted mt-2 text-sm">That page doesn’t exist or has moved.</p>
        <Link to="/" className="btn-primary mt-6">
          Back to dashboard
        </Link>
      </div>
    </AuthLayout>
  );
}
