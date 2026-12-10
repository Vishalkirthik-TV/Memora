import { useEffect, useState, type FormEvent } from 'react';
import { authApi } from '../../api';
import BrandLogo from '../../components/BrandLogo';
import Icon from '../../components/Icon';
import { getErrorMessage } from '../../lib/errors';
import type { User } from '../../types';

type AuthMode = 'login' | 'register';
type Theme = 'light' | 'dark';

interface AuthScreenProps {
  onAuthenticated: (user: User) => void;
  onOpenLanding: () => void;
  initialError: string;
  initialMode: AuthMode;
  theme: Theme;
  onToggleTheme: () => void;
}

export default function AuthScreen({
  onAuthenticated,
  onOpenLanding,
  initialError,
  initialMode,
  theme,
  onToggleTheme,
}: AuthScreenProps) {
  const [mode, setMode] = useState<AuthMode>(initialMode);
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [consent, setConsent] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (initialError) setError(initialError);
  }, [initialError]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    if (mode === 'register' && !consent) {
      setError('Please confirm you understand how your saved details are stored.');
      return;
    }

    setBusy(true);
    try {
      const result = mode === 'login'
        ? await authApi.login(email, password)
        : await authApi.register(displayName, email, password);
      onAuthenticated(result.user);
    } catch (submitError) {
      setError(getErrorMessage(submitError));
    } finally {
      setBusy(false);
    }
  }

  function changeMode(nextMode: AuthMode) {
    setMode(nextMode);
    setError('');
  }

  return (
    <main className="auth-page">
      <header className="auth-topbar">
        <BrandLogo onClick={onOpenLanding} />
        <div className="auth-top-actions">
          <span className="auth-top-note">A little more peace of mind</span>
          <button
            className="auth-theme-toggle"
            onClick={onToggleTheme}
            aria-label={`Switch to ${theme === 'light' ? 'dark' : 'light'} mode`}
          >
            <Icon name={theme === 'light' ? 'moon' : 'sun'} size={17} />
            <span>{theme === 'light' ? 'Evening mode' : 'Daylight mode'}</span>
          </button>
        </div>
      </header>

      <div className="auth-layout">
        <section className="auth-story">
          <span className="eyebrow"><span className="eyebrow-dot" /> MADE FOR THE MOMENTS THAT MATTER</span>
          <h1>Keep the people<br />you love <em>close.</em></h1>
          <p>A gentle space for the names, stories, and little details that make someone feel familiar.</p>
          <div className="story-note">
            <span className="story-note-icon"><Icon name="heart" size={18} /></span>
            <span><strong>Made for remembering, together.</strong><small>Thoughtfully organized. Always yours.</small></span>
          </div>
          <div className="story-orbit orbit-one" />
          <div className="story-orbit orbit-two" />
        </section>

        <section className="auth-card" aria-labelledby="auth-heading">
          <div className="auth-card-heading">
            <span className="small-kicker">{mode === 'login' ? 'WELCOME BACK' : 'A NEW CHAPTER'}</span>
            <h2 id="auth-heading">{mode === 'login' ? 'Sign in to your space' : 'Create your account'}</h2>
            <p>{mode === 'login' ? 'Your memories are right where you left them.' : 'Start a private space for the details you want to keep.'}</p>
          </div>
          <div className="auth-tabs" role="tablist" aria-label="Account options">
            <button type="button" role="tab" aria-selected={mode === 'login'} className={mode === 'login' ? 'active' : ''} onClick={() => changeMode('login')}>
              Sign in
            </button>
            <button type="button" role="tab" aria-selected={mode === 'register'} className={mode === 'register' ? 'active' : ''} onClick={() => changeMode('register')}>
              Create account
            </button>
          </div>
          <form onSubmit={submit} className="auth-form">
            {mode === 'register' && (
              <label>
                Your name
                <input autoComplete="name" value={displayName} onChange={(event) => setDisplayName(event.target.value)} placeholder="How should we address you?" required maxLength={80} />
              </label>
            )}
            <label>
              Email address
              <input type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@example.com" required maxLength={254} />
            </label>
            <label>
              Password
              <input type="password" autoComplete={mode === 'login' ? 'current-password' : 'new-password'} value={password} onChange={(event) => setPassword(event.target.value)} placeholder={mode === 'login' ? 'Your password' : 'At least 12 characters'} required minLength={mode === 'register' ? 12 : 1} maxLength={72} />
            </label>
            {mode === 'register' && (
              <label className="consent-row">
                <input type="checkbox" checked={consent} onChange={(event) => setConsent(event.target.checked)} />
                <span>I understand that people and memory details I save here are stored in my account’s cloud database, not only on this device. NeoMemory does not accept call recordings or video.</span>
              </label>
            )}
            {error && <p className="form-error" role="alert">{error}</p>}
            <button type="submit" className="button button-primary auth-submit" disabled={busy}>
              {busy ? 'Please wait…' : mode === 'login' ? 'Sign in securely' : 'Create my space'}
              <Icon name="arrow" size={17} />
            </button>
          </form>
          <p className="auth-footnote"><span className="privacy-dot" /> Your details are private to your account.</p>
        </section>
      </div>
      <footer className="auth-footer"><span>NEOMEMORY</span><span>Small details. Deeper connection.</span></footer>
    </main>
  );
}
