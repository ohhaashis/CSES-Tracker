import { signOut } from 'firebase/auth';
import { LayoutDashboard, ListChecks, LogOut, Moon, Sun, User } from 'lucide-react';
import { Link, NavLink } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { auth } from '../lib/firebase';
import { Avatar, CfHandle } from './ui';

const LINKS = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/sheet', label: 'Sheet', icon: ListChecks, end: false },
  { to: '/profile', label: 'Profile', icon: User, end: false },
];

export function Logo() {
  return (
    <span className="flex items-center gap-2 font-semibold tracking-tight">
      <img src="/favicon.svg" alt="" className="h-7 w-7" />
      <span>CSES Tracker</span>
    </span>
  );
}

export function ThemeToggle() {
  const { theme, toggleTheme } = useTheme();
  const dark = theme === 'dark';
  return (
    <button
      type="button"
      onClick={toggleTheme}
      className="icon-btn"
      aria-label={dark ? 'Switch to light theme' : 'Switch to dark theme'}
      title={dark ? 'Light theme' : 'Dark theme'}
    >
      {dark ? <Sun className="h-[18px] w-[18px]" /> : <Moon className="h-[18px] w-[18px]" />}
    </button>
  );
}

export function Navbar() {
  const { profile } = useAuth();

  return (
    <header className="sticky top-0 z-30 border-b border-gray-200 bg-white/90 backdrop-blur dark:border-gray-800 dark:bg-gray-950/90">
      <div className="mx-auto flex h-14 max-w-6xl items-center gap-2 px-4 sm:gap-4">
        <Link to="/" className="mr-1 rounded-lg" aria-label="CSES Tracker home">
          <span className="hidden sm:inline">
            <Logo />
          </span>
          <img src="/favicon.svg" alt="" className="h-7 w-7 sm:hidden" />
        </Link>

        <nav aria-label="Main" className="flex items-center gap-0.5">
          {LINKS.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                `flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-sm font-medium transition-colors duration-150 ${
                  isActive
                    ? 'bg-gray-100 text-gray-900 dark:bg-gray-800 dark:text-gray-100'
                    : 'text-gray-600 hover:bg-gray-100 hover:text-gray-900 dark:text-gray-400 dark:hover:bg-gray-800 dark:hover:text-gray-100'
                }`
              }
            >
              <Icon className="h-4 w-4 md:hidden" aria-hidden />
              <span className="sr-only md:not-sr-only">{label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="ml-auto flex items-center gap-1 sm:gap-2">
          {profile && (
            <Link
              to="/profile"
              className="flex items-center gap-2 rounded-lg px-1.5 py-1 hover:bg-gray-100 dark:hover:bg-gray-800"
              title={`${profile.handle} on Codeforces`}
            >
              <Avatar src={profile.cfAvatar} name={profile.handle} size={28} />
              <CfHandle
                handle={profile.handle}
                rank={profile.cfRank}
                verified={profile.verified}
                className="hidden text-sm sm:inline-flex"
              />
            </Link>
          )}
          <ThemeToggle />
          <button
            type="button"
            onClick={() => void signOut(auth)}
            className="icon-btn"
            aria-label="Log out"
            title="Log out"
          >
            <LogOut className="h-[18px] w-[18px]" />
          </button>
        </div>
      </div>
    </header>
  );
}
