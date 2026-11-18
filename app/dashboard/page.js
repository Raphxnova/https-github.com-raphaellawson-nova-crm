'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';

const API_BASE = (process.env.NEXT_PUBLIC_API_URL || '').replace(/\\/$/, '');
const AGENTS = [
  { id: 'coding', label: 'Coding Agent', description: 'Code review and change proposals; no repository writes or execution.' },
  { id: 'research', label: 'Research Agent', description: 'Analyze source material you provide; no live web search.' },
  { id: 'task', label: 'Task Agent', description: 'Create plans only; no external task mutations.' },
  { id: 'system', label: 'System Agent', description: 'Check API and database health without a model provider.' },
];

async function apiRequest(path, token, options = {}) {
  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers: {
      ...(options.body ? { 'Content-Type': 'application/json' } : {}),
      Authorization: `Bearer ${token}`,
      ...options.headers,
    },
    cache: 'no-store',
  });
  const body = response.status === 204 ? null : await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(body?.error || `Request failed (${response.status})`);
    error.status = response.status;
    error.code = body?.code;
    throw error;
  }
  return body;
}

function formatDate(value) {
  if (!value) return '—';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '—' : date.toLocaleString();
}

export default function DashboardPage() {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState('');
  const [status, setStatus] = useState(null);
  const [agent, setAgent] = useState('coding');
  const [prompt, setPrompt] = useState('');
  const [sources, setSources] = useState('');
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const refreshStatus = useCallback(async (activeToken) => {
    setRefreshing(true);
    try {
      const data = await apiRequest('/api/agents/status', activeToken);
      setStatus(data);
      setError('');
    } catch (requestError) {
      setError(requestError.message || 'Could not load agent status.');
    } finally {
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    const savedToken = sessionStorage.getItem('nova_session_token');
    const savedUser = sessionStorage.getItem('nova_session_user');
    if (!savedToken) {
      window.location.replace('/login');
      return;
    }
    setToken(savedToken);
    try { setUser(savedUser ? JSON.parse(savedUser) : null); } catch { setUser(null); }
    refreshStatus(savedToken);
  }, [refreshStatus]);

  function signOut() {
    sessionStorage.removeItem('nova_session_token');
    sessionStorage.removeItem('nova_session_user');
    window.location.assign('/');
  }

  async function runAgent(event) {
    event.preventDefault();
    if (!prompt.trim() || !token || loading) return;
    setLoading(true);
    setError('');
    setResult(null);
    try {
      const body = { prompt: prompt.trim() };
      if (agent === 'research' && sources.trim()) body.sources = sources.trim();
      const data = await apiRequest(`/api/agents/${agent}/run`, token, {
        method: 'POST',
        body: JSON.stringify(body),
      });
      setResult(data);
      setPrompt('');
      await refreshStatus(token);
    } catch (requestError) {
      setError(`${requestError.message || 'Agent request failed.'}${requestError.code ? ` (${requestError.code})` : ''}`);
      await refreshStatus(token);
    } finally {
      setLoading(false);
    }
  }

  const selectedAgent = AGENTS.find((item) => item.id === agent);
  const dependencies = status?.dependencies;

  return (
    <main className="auth-shell dashboard-shell">
      <section className="dashboard-card dashboard-workspace">
        <div className="dashboard-top">
          <Link href="/" className="auth-brand"><span className="brand-mark">N</span> Nova-CRM</Link>
          <button className="btn btn-secondary" onClick={signOut}>Sign out</button>
        </div>

        <p className="auth-eyebrow">Raph · AI command center</p>
        <h1>Welcome{user?.email ? `, ${user.email}` : ' to Nova'}.</h1>
        <p className="auth-copy">Run an available agent, inspect its response, and review your account-scoped run history. External actions remain disabled.</p>

        <div className="agent-section-heading">
          <div><h2>Runtime status</h2><p>Authenticated live status from the Nova API</p></div>
          <button className="btn btn-secondary" onClick={() => token && refreshStatus(token)} disabled={refreshing || !token}>{refreshing ? 'Refreshing…' : 'Refresh'}</button>
        </div>
        <div className="agent-status-grid">
          <div className="agent-status-card"><span>API</span><strong>{status ? 'Responding' : 'Not verified'}</strong></div>
          <div className="agent-status-card"><span>Database</span><strong>{dependencies?.database || 'Not verified'}</strong></div>
          <div className="agent-status-card"><span>Model provider</span><strong>{dependencies?.modelProvider?.provider || 'Not configured'}</strong><small>{dependencies?.modelProvider?.connectivity || 'Awaiting status'}</small></div>
        </div>
        {dependencies?.liveBrowser && <p className="agent-capability-note">Browser automation: {dependencies.liveBrowser.connected ? 'connected' : 'not connected'} · Web search: {dependencies.liveWebSearch?.connected ? 'connected' : 'not connected'}</p>}

        <div className="agent-section-heading"><div><h2>Talk to Raph</h2><p>Choose an agent and submit a request</p></div></div>
        <form className="agent-run-form" onSubmit={runAgent}>
          <label htmlFor="agent-select">Agent</label>
          <select id="agent-select" value={agent} onChange={(event) => setAgent(event.target.value)}>
            {AGENTS.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}
          </select>
          <p className="agent-capability-note">{selectedAgent?.description}</p>
          <label htmlFor="agent-prompt">Your request</label>
          <textarea id="agent-prompt" rows={4} maxLength={8000} value={prompt} onChange={(event) => setPrompt(event.target.value)} placeholder="Ask Raph to review, analyze, plan, or check system health…" required />
          {agent === 'research' && <>
            <label htmlFor="agent-sources">Source excerpts (optional)</label>
            <textarea id="agent-sources" rows={3} maxLength={12000} value={sources} onChange={(event) => setSources(event.target.value)} placeholder="Paste the source text you want the Research Agent to analyze." />
          </>}
          <button className="btn btn-primary agent-submit" type="submit" disabled={loading || !prompt.trim() || !token}>{loading ? 'Raph is working…' : 'Run agent'}</button>
        </form>

        {error && <div className="agent-error" role="alert"><strong>Request error</strong><p>{error}</p></div>}
        {result && <div className="agent-result" aria-live="polite"><div className="agent-result-heading"><strong>Agent response</strong><span>{result.provider || 'local'} · {result.agent}</span></div><pre>{result.output || JSON.stringify(result.result || result, null, 2)}</pre></div>}

        <div className="agent-section-heading"><div><h2>Recent run history</h2><p>Latest runs for this signed-in account</p></div></div>
        {status?.recentRuns?.length ? (
          <div className="agent-history-list">
            {status.recentRuns.map((run) => <article className="agent-history-item" key={run.id}>
              <div><strong>{run.agent}</strong><span>{formatDate(run.created_at)}</span></div>
              <span className={`agent-run-status ${run.status === 'succeeded' ? 'is-success' : 'is-failed'}`}>{run.status}</span>
              <small>{run.provider || 'local'}{run.error_code ? ` · ${run.error_code}` : ''}</small>
            </article>)}
          </div>
        ) : <div className="dashboard-notice"><strong>{status ? 'No agent runs yet' : 'Run history unavailable'}</strong><p>{status ? 'Your completed and failed agent runs will appear here.' : 'Refresh the runtime status after the API connection is available.'}</p></div>}

        <p className="agent-safety-note">Safety: coding is proposal-only; research uses supplied sources; tasks are planning-only. The dashboard does not send emails, place calls, charge payments, execute code, or modify customer records.</p>
      </section>
    </main>
  );
}
