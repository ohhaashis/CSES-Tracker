import { Link, Navigate, Outlet, useLocation, useOutletContext } from 'react-router-dom';
import { useEffect, useState } from 'react';
import type { Dispatch, ReactNode, SetStateAction } from 'react';
import { useAuth } from '../context/AuthContext';
import { Footer } from './Footer';
import { Logo, Navbar, ThemeToggle } from './Navbar';
import { BackgroundTasks } from './BackgroundTasks';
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

interface LayoutContext {
  /** Zen mode (Sheet page): hides the navbar, footer and stats. */
  zen: boolean;
  setZen: Dispatch<SetStateAction<boolean>>;
}

export function useZen(): LayoutContext {
  return useOutletContext<LayoutContext | undefined>() ?? { zen: false, setZen: () => {} };
}

const SKIP_LINK =
  'sr-only z-50 rounded-lg bg-accent-solid px-3 py-2 text-white focus:not-sr-only focus:fixed focus:left-4 focus:top-3';

/** Main signed-in layout: navbar, page content, footer. */
export function AppLayout() {
  const { pathname } = useLocation();
  const [zen, setZen] = useState(false);

  // Zen mode only exists on the Sheet; leaving the page turns it off.
  useEffect(() => {
    if (pathname !== '/sheet') setZen(false);
  }, [pathname]);

  // Esc leaves zen mode (unless a dialog is open and should handle Esc itself).
  useEffect(() => {
    if (!zen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !document.querySelector('dialog[open]')) setZen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [zen]);

  return (
    <div className="flex min-h-screen flex-col bg-canvas">
      <ScrollToTop />
      <BackgroundTasks />
      <a href="#main" className={SKIP_LINK}>
        Skip to content
      </a>
      {!zen && <Navbar />}
      <main
        id="main"
        className={`mx-auto w-full flex-1 px-4 ${zen ? 'max-w-4xl py-4' : 'max-w-6xl py-6 sm:py-8'}`}
      >
        <Outlet context={{ zen, setZen } satisfies LayoutContext} />
      </main>
      {!zen && <Footer />}
    </div>
  );
}

/** Minimal layout for signed-out visitors of public pages. */
function GuestLayout() {
  return (
    <div className="flex min-h-screen flex-col bg-canvas">
      <a href="#main" className={SKIP_LINK}>
        Skip to content
      </a>
      <header className="sticky top-0 z-30 border-b border-line bg-surface/90 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-6xl items-center gap-2 px-4">
          <Link to="/login" className="rounded-lg" aria-label="CSES Tracker home">
            <Logo />
          </Link>
          <div className="ml-auto flex items-center gap-1 sm:gap-2">
            <ThemeToggle />
            <Link to="/login" className="btn-ghost">
              Log in
            </Link>
            <Link to="/signup" className="btn-primary">
              Sign up
            </Link>
          </div>
        </div>
      </header>
      <main id="main" className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:py-8">
        <Outlet />
      </main>
      <Footer />
    </div>
  );
}

/** Public pages: full app chrome when signed in, a guest header otherwise. */
export function PublicShell() {
  const { status } = useAuth();
  if (status === 'loading') return <FullPageSpinner />;
  return status === 'ready' ? <AppLayout /> : <GuestLayout />;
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
