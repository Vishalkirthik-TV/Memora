import { useEffect, useState } from 'react';
import { ApiError, authApi } from '../api';
import BrandLogo from '../components/BrandLogo';
import AuthScreen from '../features/auth/AuthScreen';
import Dashboard from '../features/dashboard/Dashboard';
import LandingPage from '../pages/LandingPage';
import type { User } from '../types';

type Theme = 'light' | 'dark';
type AuthMode = 'login' | 'register';
type Screen = 'landing' | 'auth';

function readTheme(): Theme {
  return localStorage.getItem('neomemory-theme') === 'dark' ? 'dark' : 'light';
}

export default function App() {
  const [theme, setTheme] = useState<Theme>(readTheme);
  const [user, setUser] = useState<User | null>(null);
  const [screen, setScreen] = useState<Screen>('landing');
  const [authMode, setAuthMode] = useState<AuthMode>('login');
  const [checkingSession, setCheckingSession] = useState(true);
  const [sessionError, setSessionError] = useState('');

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem('neomemory-theme', theme);
  }, [theme]);

  useEffect(() => {
    let active = true;
    authApi.me()
      .then(({ user: currentUser }) => {
        if (active) setUser(currentUser);
      })
      .catch((error: unknown) => {
        if (error instanceof ApiError && error.status !== 401 && active) {
          setSessionError(error.message);
          console.error('Could not restore the account session', error);
        }
      })
      .finally(() => {
        if (active) setCheckingSession(false);
      });
    return () => {
      active = false;
    };
  }, []);

  function openAuth(mode: AuthMode) {
    setAuthMode(mode);
    setScreen('auth');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function updateTheme() {
    setTheme((current) => current === 'light' ? 'dark' : 'light');
  }

  async function signOut() {
    await authApi.logout();
    setUser(null);
    setScreen('landing');
  }

  if (checkingSession) {
    return (
      <div className="splash">
        <BrandLogo className="splash-brand" />
        <span className="spinner" />
        <p>Opening your space…</p>
      </div>
    );
  }

  if (user) {
    return <Dashboard user={user} onSignOut={signOut} theme={theme} onToggleTheme={updateTheme} />;
  }

  if (screen === 'auth') {
    return (
      <AuthScreen
        onAuthenticated={setUser}
        initialError={sessionError}
        initialMode={authMode}
        theme={theme}
        onToggleTheme={updateTheme}
      />
    );
  }

  return <LandingPage theme={theme} onToggleTheme={updateTheme} onOpenAuth={openAuth} />;
}
