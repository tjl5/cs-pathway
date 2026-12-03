import { useState } from 'react';
import { useApp, usePageTitle } from '../lib/app';
import { store, StoreError } from '../lib/store';
import { demoInit } from '../lib/demo';
import { Brand, useSpecular } from '../components/AppShell';
import { Button } from '../components/ui/primitives';
import { Icon } from '../components/ui/Icon';
import { useToast } from '../components/ui/Toast';

export function AuthPage() {
  const { setSession } = useApp();
  const toast = useToast();
  const [mode, setMode] = useState<'signup' | 'login'>('signup');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  usePageTitle(mode === 'signup' ? 'Sign up' : 'Log in');
  useSpecular();

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!username.trim() || !password) return setError('Username and password can’t be empty.');
    setBusy(true);
    try {
      const u = mode === 'signup' ? await store.signUp(username, password) : await store.logIn(username, password);
      setSession(u);
      if (mode === 'login') toast(`Welcome back${u.displayName ? ', ' + u.displayName : ''}`, 'ok');
    } catch (err) {
      setError(err instanceof StoreError ? err.message : 'Something went wrong. Try again.');
    } finally {
      setBusy(false);
    }
  };

  const demo = async () => {
    setBusy(true);
    try {
      let u;
      try {
        u = await store.logIn('demo', 'demo');
      } catch {
        const name = (await store.isUsernameTaken('demo')) ? 'demo-' + Math.random().toString(36).slice(2, 6) : 'demo';
        u = await store.signUp(name, 'demo', demoInit());
      }
      setSession(u);
      toast('Demo account ready', 'ok', `Log back in any time with ${u.username} / demo.`);
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="auth" id="main">
      <div className="auth-intro">
        <Brand sub="University of Bahrain" />
        <h1>
          Plan your degree <span className="grad-text">without the spreadsheet.</span>
        </h1>
        <p className="muted">
          Tick off what you’ve passed, drag courses into the terms ahead and see your timetable and finals at a glance. Made for busy
          students, by busy students.
        </p>
        <ul className="auth-points">
          <li>
            <Icon name="check" /> Prerequisites and credit caps checked as you plan
          </li>
          <li>
            <Icon name="check" /> Your weekly timetable and finals as a downloadable SVG
          </li>
          <li>
            <Icon name="check" /> Six themes, light and dark
          </li>
        </ul>
      </div>

      <div className="glass auth-card">
        <div className="seg" role="group" aria-label="Account">
          <button type="button" aria-pressed={mode === 'signup'} onClick={() => (setMode('signup'), setError(''))}>
            Sign up
          </button>
          <button type="button" aria-pressed={mode === 'login'} onClick={() => (setMode('login'), setError(''))}>
            Log in
          </button>
        </div>
        <form onSubmit={submit} className="auth-form" noValidate>
          <label className="field">
            <span>Username</span>
            <input className="input" value={username} onChange={(e) => setUsername(e.target.value)} autoComplete="username" autoFocus maxLength={40} />
          </label>
          <label className="field">
            <span>Password</span>
            <input
              className="input"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
            />
          </label>
          {error && (
            <p className="form-error" role="alert">
              {error}
            </p>
          )}
          <Button type="submit" variant="solid" size="lg" block disabled={busy}>
            {mode === 'signup' ? 'Create account' : 'Log in'}
          </Button>
        </form>
        <p className="auth-note">
          <Icon name="info" size={14} /> v0.1 keeps your account in this browser only. It won’t appear on other devices yet.
        </p>
        <div className="auth-or">
          <span>or</span>
        </div>
        <Button block icon="sparkle" onClick={demo} disabled={busy}>
          Try the demo
        </Button>
        <p className="faint" style={{ fontSize: 12, textAlign: 'center' }}>
          A Year 3 student with two years done and a full plan ahead.
        </p>
      </div>
    </main>
  );
}
