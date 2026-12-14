import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useEffect } from 'react';
import type { ReactNode } from 'react';
import { useAuth } from '../context/AuthContext';
import { Footer } from './Footer';
import { Logo, Navbar, ThemeToggle } from './Navbar';
import { ErrorState, FullPageSpinner } from './ui';

/**
 * BrowserRouter keeps the old scroll position on navigation, which left new
 * pages scrolled under the sticky navbar. Reset to the top on route changes;
 * hash links (/sheet#slug) are scrolled to their section by the page itself.
 */
function ScrollToTop() {
  const { pathname, hash } = useLocation();
  useEffect(() => {
    if (!hash) window.scrollTo({ top: 0, left: 0 });
  }, [pathname, hash]);
  return null;
}

/** Main signed-in layout: navbar, page content, footer. */
export function AppLayout() {
  return (
    <div className="flex min-h-screen flex-col bg-canvas">
      <ScrollToTop />
      <a
        href="#main"
        className="sr-only z-50 rounded-lg bg-accent-solid px-3 py-2 text-white focus:not-sr-only focus:fixed focus:left-4 focus:top-3"
      >
        Skip to content
      </a>
      <Navbar />
      <main id="main" className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:py-8">
        <Outlet />
      </main>
      <Footer />
    </div>
  );
}

/** Centered card layout for login / signup / link-handle. */
export function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col bg-canvas">
      <header className="mx-auto flex w-full max-w-6xl items-center justify-between px-4 py-4">
        <Logo />
        <ThemeToggle />
      </header>
      <main className="flex flex-1 items-start justify-center px-4 py-8 sm:items-center">
        <div className="w-full max-w-md">{children}</div>
      </main>
      <Footer />
    </div>
  );
}

/** Signed in + handle linked. */
export function RequireReady() {
  const { status, error } = useAuth();
  const location = useLocation();
  if (status === 'loading') return <FullPageSpinner />;
  if (status === 'signedOut') return <Navigate to="/login" replace state={{ from: location }} />;
  if (status === 'needsHandle') return <Navigate to="/link-handle" replace />;
  if (status === 'error') {
    return (
      <div className="mx-auto max-w-md px-4 py-16">
        <ErrorState
          title="Couldn't load your account"
          message={error ?? 'Unknown error'}
          action={
            <button
              type="button"
              className="btn-secondary"
              onClick={() => window.location.reload()}
            >
              Retry
            </button>
          }
        />
      </div>
    );
  }
  return <Outlet />;
}

/** Signed in, but no handle linked yet. */
export function RequireNeedsHandle() {
  const { status } = useAuth();
  if (status === 'loading') return <FullPageSpinner />;
  if (status === 'signedOut') return <Navigate to="/login" replace />;
  if (status === 'ready') return <Navigate to="/" replace />;
  return <Outlet />;
}

/** Only for signed-out users (login/signup). */
export function RequireSignedOut() {
  const { status } = useAuth();
  const location = useLocation();
  if (status === 'loading') return <FullPageSpinner />;
  if (status === 'signedOut') return <Outlet />;
  const from = (location.state as { from?: { pathname: string; hash?: string } } | null)?.from;
  return <Navigate to={from ? `${from.pathname}${from.hash ?? ''}` : '/'} replace />;
}
