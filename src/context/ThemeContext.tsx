import { doc, updateDoc } from 'firebase/firestore';
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { db } from '../lib/firebase';
import type { Theme } from '../types';
import { useAuth } from './AuthContext';

interface ThemeContextValue {
  theme: Theme;
  toggleTheme: () => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

function applyTheme(theme: Theme) {
  document.documentElement.classList.toggle('dark', theme === 'dark');
  try {
    localStorage.setItem('theme', theme);
  } catch {
    /* storage unavailable: the theme still applies for this session */
  }
}

/**
 * The theme is saved per user in `users/{uid}.theme` and mirrored to
 * localStorage so the right theme is applied before React loads.
 */
export function ThemeProvider({ children }: { children: ReactNode }) {
  const { user, profile } = useAuth();
  const [theme, setTheme] = useState<Theme>(() =>
    document.documentElement.classList.contains('dark') ? 'dark' : 'light',
  );

  // Adopt the theme stored on the user's profile when it loads or changes.
  const savedTheme = profile?.theme;
  useEffect(() => {
    if (savedTheme) setTheme(savedTheme);
  }, [savedTheme]);

  useEffect(() => applyTheme(theme), [theme]);

  const uid = user?.uid;
  const hasProfile = profile !== null;
  const toggleTheme = useCallback(() => {
    const next: Theme = theme === 'dark' ? 'light' : 'dark';
    setTheme(next);
    if (uid && hasProfile) {
      updateDoc(doc(db, 'users', uid), { theme: next }).catch(() => {
        /* non-critical: the theme is still applied locally */
      });
    }
  }, [theme, uid, hasProfile]);

  const value = useMemo(() => ({ theme, toggleTheme }), [theme, toggleTheme]);
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useTheme must be used inside <ThemeProvider>');
  return ctx;
}
