import { Link } from 'react-router-dom';
import { AuthLayout } from '../components/Layouts';
import { useDocumentTitle } from '../lib/useDocumentTitle';

export function NotFoundPage() {
  useDocumentTitle('Page not found');
  return (
    <AuthLayout>
      <div className="card p-8 text-center">
        <p className="text-sm font-medium text-accent">404</p>
        <h1 className="mt-1 text-xl font-semibold">Page not found</h1>
        <p className="muted mt-2 text-sm">That page doesn’t exist or has moved.</p>
        <Link to="/" className="btn-primary mt-6">
          Back to dashboard
        </Link>
      </div>
    </AuthLayout>
  );
}
