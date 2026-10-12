'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';

export default function DashboardPage() {
  const [user, setUser] = useState(null);

  useEffect(() => {
    const token = sessionStorage.getItem('nova_session_token');
    const savedUser = sessionStorage.getItem('nova_session_user');
    if (!token) {
      window.location.replace('/login');
      return;
    }
    try { setUser(savedUser ? JSON.parse(savedUser) : null); } catch { setUser(null); }
  }, []);

  function signOut() {
    sessionStorage.removeItem('nova_session_token');
    sessionStorage.removeItem('nova_session_user');
    window.location.assign('/');
  }

  return (
    <main className="auth-shell dashboard-shell">
      <section className="dashboard-card">
        <div className="dashboard-top">
          <Link href="/" className="auth-brand"><span className="brand-mark">N</span> Nova-CRM</Link>
          <button className="btn btn-secondary" onClick={signOut}>Sign out</button>
        </div>
        <p className="auth-eyebrow">Your workspace</p>
        <h1>Welcome{user?.email ? `, ${user.email}` : ' to Nova'}.</h1>
        <p className="auth-copy">Your account session is active. The next step is connecting your live CRM data and sales pipeline.</p>
        <div className="dashboard-notice">
          <strong>Workspace setup in progress</strong>
          <p>This starter dashboard confirms the sign-in flow. Leads and deals are not yet loaded into this page.</p>
        </div>
        <button className="btn btn-primary" onClick={() => window.location.assign('/')}>Return to Nova home</button>
      </section>
    </main>
  );
}
