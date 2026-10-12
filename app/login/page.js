'use client';

import { useState } from 'react';
import Link from 'next/link';

export default function LoginPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    setMessage('');
    const apiBase = process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, '');
    if (!apiBase) {
      setMessage('Login is not connected yet. The Nova API URL must be configured by the app administrator.');
      return;
    }

    setBusy(true);
    try {
      const response = await fetch(`${apiBase}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        setMessage(data.error || 'We could not sign you in. Check your details and try again.');
        return;
      }
      if (!data.token) {
        setMessage('The API signed in without returning a session token. Please contact support.');
        return;
      }
      sessionStorage.setItem('nova_session_token', data.token);
      sessionStorage.setItem('nova_session_user', JSON.stringify(data.user || { email }));
      window.location.assign('/dashboard');
    } catch {
      setMessage('Nova could not reach the API. Please try again later.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="auth-shell">
      <section className="auth-card">
        <Link href="/" className="auth-brand"><span className="brand-mark">N</span> Nova-CRM</Link>
        <p className="auth-eyebrow">Welcome back</p>
        <h1>Sign in to Nova</h1>
        <p className="auth-copy">Pick up where you left off with your leads and deals.</p>
        <form className="auth-form" onSubmit={handleSubmit}>
          <label htmlFor="email">Email address</label>
          <input id="email" name="email" type="email" autoComplete="email" required value={email} onChange={e => setEmail(e.target.value)} />
          <label htmlFor="password">Password</label>
          <input id="password" name="password" type="password" autoComplete="current-password" required value={password} onChange={e => setPassword(e.target.value)} />
          {message && <p className="auth-message" role="alert">{message}</p>}
          <button className="btn btn-primary auth-submit" type="submit" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
        </form>
        <p className="auth-switch">New to Nova? <Link href="/signup">Create an account</Link></p>
        <Link href="/" className="auth-back">← Back to Nova</Link>
      </section>
    </main>
  );
}
