'use client';

import { useState } from 'react';
import Link from 'next/link';

export default function SignupPage() {
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [created, setCreated] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    setMessage('');
    if (password.length < 10) {
      setMessage('Choose a password with at least 10 characters.');
      return;
    }
    const apiBase = process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, '');
    if (!apiBase) {
      setMessage('Account creation is not connected yet. The Nova API URL must be configured by the app administrator.');
      return;
    }

    setBusy(true);
    try {
      const response = await fetch(`${apiBase}/api/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ firstName, lastName, email, password }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        setMessage(data.error || 'We could not create your account. Please check your details and try again.');
        return;
      }
      setCreated(true);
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
        {created ? (
          <>
            <p className="auth-eyebrow">Account created</p>
            <h1>You’re on your way.</h1>
            <p className="auth-copy">Your Nova account was created for {email}. Sign in to continue.</p>
            <Link href="/login" className="btn btn-primary auth-submit">Go to sign in</Link>
          </>
        ) : (
          <>
            <p className="auth-eyebrow">Get started</p>
            <h1>Create your account</h1>
            <p className="auth-copy">Bring your leads, deals, and follow-ups into one place.</p>
            <form className="auth-form" onSubmit={handleSubmit}>
              <div className="auth-name-row">
                <div><label htmlFor="firstName">First name</label><input id="firstName" name="firstName" autoComplete="given-name" value={firstName} onChange={e => setFirstName(e.target.value)} /></div>
                <div><label htmlFor="lastName">Last name</label><input id="lastName" name="lastName" autoComplete="family-name" value={lastName} onChange={e => setLastName(e.target.value)} /></div>
              </div>
              <label htmlFor="email">Email address</label>
              <input id="email" name="email" type="email" autoComplete="email" required value={email} onChange={e => setEmail(e.target.value)} />
              <label htmlFor="password">Password <span className="auth-hint">(at least 10 characters)</span></label>
              <input id="password" name="password" type="password" autoComplete="new-password" minLength={10} required value={password} onChange={e => setPassword(e.target.value)} />
              {message && <p className="auth-message" role="alert">{message}</p>}
              <button className="btn btn-primary auth-submit" type="submit" disabled={busy}>{busy ? 'Creating account…' : 'Create account'}</button>
            </form>
          </>
        )}
        <p className="auth-switch">Already have an account? <Link href="/login">Sign in</Link></p>
        <Link href="/" className="auth-back">← Back to Nova</Link>
      </section>
    </main>
  );
}
