import { useCallback, useEffect, useState } from 'react';
import { ApiError, authApi } from '../api';
import BrandLogo from '../components/BrandLogo';
import AuthScreen from '../features/auth/AuthScreen';
import CircleHub, { captureInvite } from '../features/circle/CircleHub';

import LandingPage from '../pages/LandingPage';
import type { User } from '../types';

captureInvite();

type Theme = 'light' | 'dark';
type AuthMode = 'login' | 'register';
type Screen = 'landing' | 'auth' | 'dashboard';

function readScreen(): Screen {
  const path = window.location.pathname.replace(/\/+$/, '') || '/';
  if (path === '/dashboard') return 'dashboard';
  if (path === '/auth') return 'auth';
  return 'landing';
}

function pathForScreen(screen: Screen): string {
  if (screen === 'dashboard') return '/dashboard';
  if (screen === 'auth') return '/auth';
  return '/';
}

function readTheme(): Theme {
  return localStorage.getItem('neomemory-theme') === 'dark' ? 'dark' : 'light';
}

export default function App() {
  const [theme, setTheme] = useState<Theme>(readTheme);
  const [user, setUser] = useState<User | null>(null);
  const [screen, setScreen] = useState<Screen>(readScreen);
  const [authMode, setAuthMode] = useState<AuthMode>('login');
  const [checkingSession, setCheckingSession] = useState(true);
  const [sessionError, setSessionError] = useState('');

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem('neomemory-theme', theme);
  }, [theme]);

  const navigate = useCallback((next: Screen, replace = false) => {
    const path = pathForScreen(next);
    if (window.location.pathname !== path) {
      if (replace) window.history.replaceState(null, '', path);
      else window.history.pushState(null, '', path);
    }
    setScreen(next);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  useEffect(() => {
    const handleInvite = () => {
      if (!location.hash.startsWith('#invite=')) return;
      captureInvite();
      location.reload();
    };
    window.addEventListener('hashchange', handleInvite);
    return () => window.removeEventListener('hashchange', handleInvite);
  }, []);

  useEffect(() => {
    const restoreRoute = () => setScreen(readScreen());
    window.addEventListener('popstate', restoreRoute);
    return () => window.removeEventListener('popstate', restoreRoute);
  }, []);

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

  useEffect(() => {
    if (checkingSession) return;
    if (screen === 'dashboard' && !user) navigate('auth', true);
    else if (screen === 'auth' && user) navigate('dashboard', true);
  }, [checkingSession, navigate, screen, user]);

  function openAuth(mode: AuthMode) {
    setAuthMode(mode);
    navigate('auth');
  }

  function updateTheme() {
    setTheme((current) => current === 'light' ? 'dark' : 'light');
  }

  function authenticate(currentUser: User) {
    setUser(currentUser);
    navigate('dashboard');
  }

  function openLanding() {
    navigate('landing');
  }

  async function signOut() {
    await authApi.logout();
    setUser(null);
    navigate('landing');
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

  if (user && screen === 'dashboard') {
    return <CircleHub key={user.id} user={user} onSignOut={signOut} onOpenLanding={openLanding} theme={theme} onToggleTheme={updateTheme} />;
  }

  if (screen === 'auth') {
    return (
      <AuthScreen
        onAuthenticated={authenticate}
        onOpenLanding={openLanding}
        initialError={sessionError}
        initialMode={authMode}
        theme={theme}
        onToggleTheme={updateTheme}
      />
    );
  }

  return <LandingPage
    theme={theme}
    onToggleTheme={updateTheme}
    onOpenAuth={openAuth}
    isAuthenticated={Boolean(user)}
    onOpenDashboard={() => navigate('dashboard')}
  />;
}
