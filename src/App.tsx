import { BrowserRouter, Route, Routes } from 'react-router-dom';
import {
  AppLayout,
  PublicShell,
  RequireNeedsHandle,
  RequireReady,
  RequireSignedOut,
} from './components/Layouts';
import { AuthProvider } from './context/AuthContext';
import { ProgressProvider } from './context/ProgressContext';
import { ThemeProvider } from './context/ThemeContext';
import { ToastProvider } from './context/ToastContext';
import { useEffect } from 'react';
import { isFirebaseConfigured } from './lib/firebase';
import { startLiveStats } from './lib/liveStats';
import { DashboardPage } from './pages/DashboardPage';
import { LinkHandlePage } from './pages/LinkHandlePage';
import { LoginPage } from './pages/LoginPage';
import { NotFoundPage } from './pages/NotFoundPage';
import { ProfilePage } from './pages/ProfilePage';
import { PublicProfilePage } from './pages/PublicProfilePage';
import { SheetPage } from './pages/SheetPage';
import { SignupPage } from './pages/SignupPage';

function ConfigMissing() {
  return (
    <div className="mx-auto max-w-lg px-4 py-20">
      <div className="card p-6">
        <h1 className="text-lg font-semibold">Firebase is not configured</h1>
        <p className="muted mt-2 text-sm">
          Copy <code>.env.example</code> to <code>.env</code>, fill in your Firebase web app config,
          and restart <code>npm run dev</code>. On Vercel, add the same <code>VITE_FIREBASE_*</code>{' '}
          variables in Project Settings → Environment Variables and redeploy.
        </p>
      </div>
    </div>
  );
}

export default function App() {
  // Presence + user count run once per page load, for every visitor and route.
  useEffect(() => {
    if (isFirebaseConfigured) startLiveStats();
  }, []);
  if (!isFirebaseConfigured) return <ConfigMissing />;

  return (
    <BrowserRouter>
      <ToastProvider>
        <AuthProvider>
          <ThemeProvider>
            <ProgressProvider>
              <Routes>
                <Route element={<RequireSignedOut />}>
                  <Route path="/login" element={<LoginPage />} />
                  <Route path="/signup" element={<SignupPage />} />
                </Route>
                <Route element={<RequireNeedsHandle />}>
                  <Route path="/link-handle" element={<LinkHandlePage />} />
                </Route>
                <Route element={<RequireReady />}>
                  <Route element={<AppLayout />}>
                    <Route index element={<DashboardPage />} />
                    <Route path="/sheet" element={<SheetPage />} />
                    <Route path="/profile" element={<ProfilePage />} />
                  </Route>
                </Route>
                <Route element={<PublicShell />}>
                  <Route path="/u/:handle" element={<PublicProfilePage />} />
                </Route>
                <Route path="*" element={<NotFoundPage />} />
              </Routes>
            </ProgressProvider>
          </ThemeProvider>
        </AuthProvider>
      </ToastProvider>
    </BrowserRouter>
  );
}
