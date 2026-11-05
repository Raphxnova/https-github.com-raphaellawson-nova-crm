'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';

const COMMANDS = ['help', 'status', 'leads', 'tasks', 'briefing', 'revenue', 'refresh'];
const STAGE_LABELS = { prospect: 'Prospect', qualified: 'Qualified', proposal: 'Proposal', negotiation: 'Negotiation', won: 'Won', lost: 'Lost' };

function money(value) {
  return new Intl.NumberFormat(undefined, { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(Number(value) || 0);
}

export default function DashboardPage() {
  const [user, setUser] = useState(null);
  const [contacts, setContacts] = useState([]);
  const [deals, setDeals] = useState([]);
  const [apiState, setApiState] = useState('loading');
  const [command, setCommand] = useState('');
  const [messages, setMessages] = useState([]);
  const [history, setHistory] = useState([]);
  const [historyIndex, setHistoryIndex] = useState(-1);
  const [busy, setBusy] = useState(false);
  const inputRef = useRef(null);
  const endRef = useRef(null);

  const apiBase = process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, '');

  const loadWorkspace = useCallback(async () => {
    const token = window.sessionStorage.getItem('nova_session_token');
    if (!token) {
      window.location.replace('/login');
      return;
    }
    if (!apiBase) {
      setApiState('unconfigured');
      setContacts([]);
      setDeals([]);
      return;
    }
    setApiState('loading');
    try {
      const headers = { Authorization: `Bearer ${token}` };
      const [contactResponse, dealResponse] = await Promise.all([
        fetch(`${apiBase}/api/contacts`, { headers }),
        fetch(`${apiBase}/api/deals`, { headers }),
      ]);
      if (contactResponse.status === 401 || dealResponse.status === 401) {
        window.sessionStorage.removeItem('nova_session_token');
        window.sessionStorage.removeItem('nova_session_user');
        window.location.replace('/login');
        return;
      }
      if (!contactResponse.ok || !dealResponse.ok) throw new Error('CRM API returned an error.');
      const [contactData, dealData] = await Promise.all([contactResponse.json(), dealResponse.json()]);
      setContacts(Array.isArray(contactData.contacts) ? contactData.contacts : []);
      setDeals(Array.isArray(dealData.deals) ? dealData.deals : []);
      setApiState('connected');
    } catch {
      setApiState('error');
    }
  }, [apiBase]);

  useEffect(() => {
    const savedUser = window.sessionStorage.getItem('nova_session_user');
    try { setUser(savedUser ? JSON.parse(savedUser) : null); } catch { setUser(null); }
    try {
      const savedHistory = JSON.parse(window.localStorage.getItem('nova_command_history') || '[]');
      if (Array.isArray(savedHistory)) setHistory(savedHistory.slice(0, 12));
    } catch { setHistory([]); }
    setMessages([{ kind: 'system', text: 'NOVA command center ready. Choose a command or type help to see what I can do.' }]);
    loadWorkspace();
  }, [loadWorkspace]);

  useEffect(() => { endRef.current?.scrollIntoView({ behavior: 'smooth' }); }, [messages]);

  const stats = useMemo(() => {
    const won = deals.filter((deal) => deal.stage === 'won');
    const open = deals.filter((deal) => !['won', 'lost'].includes(deal.stage));
    return {
      contacts: contacts.length,
      openDeals: open.length,
      wonRevenue: won.reduce((total, deal) => total + Number(deal.value || 0), 0),
      pipeline: open.reduce((total, deal) => total + Number(deal.value || 0), 0),
    };
  }, [contacts, deals]);

  function signOut() {
    window.sessionStorage.removeItem('nova_session_token');
    window.sessionStorage.removeItem('nova_session_user');
    window.location.assign('/');
  }

  function recordCommand(value) {
    const next = [value, ...history.filter((item) => item !== value)].slice(0, 12);
    setHistory(next);
    window.localStorage.setItem('nova_command_history', JSON.stringify(next));
  }

  function runCommand(rawCommand) {
    const text = rawCommand.trim();
    if (!text || busy) return;
    const normalized = text.toLowerCase().replace(/^\//, '').trim();
    setMessages((items) => [...items, { kind: 'user', text }]);
    setCommand('');
    setHistoryIndex(-1);
    recordCommand(normalized);

    if (normalized === 'help') {
      setMessages((items) => [...items, { kind: 'assistant', text: 'Available commands: status (API and workspace connection), leads (recent CRM contacts), tasks (task integration status), briefing (a snapshot of live pipeline), revenue (won deals vs open pipeline), refresh (reload CRM data). These commands read your connected CRM; they do not send messages or change records.' }]);
      return;
    }
    if (normalized === 'status') {
      const state = apiState === 'connected' ? 'Connected to the configured Nova CRM API.' : apiState === 'loading' ? 'Checking the API connection now.' : apiState === 'unconfigured' ? 'No API URL is configured; live CRM data is unavailable.' : 'The API could not be reached. Check the API URL, server, database, and CORS settings.';
      setMessages((items) => [...items, { kind: 'assistant', text: `${state} ${contacts.length} contacts and ${deals.length} deals loaded.` }]);
      return;
    }
    if (normalized === 'leads') {
      if (apiState !== 'connected') {
        setMessages((items) => [...items, { kind: 'assistant', text: 'I can’t show leads until the live CRM API is connected. No demo records are shown as real leads.' }]);
        return;
      }
      const rows = contacts.slice(0, 8).map((contact) => `${contact.firstName || ''} ${contact.lastName || ''} — ${contact.company || 'No company'} — ${contact.email || 'No email'}`.trim());
      setMessages((items) => [...items, { kind: 'assistant', text: rows.length ? `Live CRM contacts (${contacts.length} total):\n${rows.join('\n')}` : 'Your live CRM has no contacts yet. Add opted-in prospects through an authorized workflow.' }]);
      return;
    }
    if (normalized === 'tasks') {
      setMessages((items) => [...items, { kind: 'assistant', text: 'Task tracking is not connected yet: this API currently has no tasks endpoint or task records. I won’t claim reminders are running. Add a task service and due-date workflow to enable this command.' }]);
      return;
    }
    if (normalized === 'briefing') {
      const activeDeals = deals.filter((deal) => !['won', 'lost'].includes(deal.stage));
      const topDeal = [...activeDeals].sort((a, b) => Number(b.value || 0) - Number(a.value || 0))[0];
      const result = apiState !== 'connected'
        ? 'Briefing unavailable: connect the live API to get an accurate business snapshot.'
        : `Live briefing: ${contacts.length} contacts; ${activeDeals.length} open deals worth ${money(stats.pipeline)}; won deals total ${money(stats.wonRevenue)}. ${topDeal ? `Largest open deal: ${topDeal.title} (${money(topDeal.value)}), currently ${STAGE_LABELS[topDeal.stage] || topDeal.stage}.` : 'No open deals are recorded.'} Metrics summarize records in Nova CRM; they are not bank or payment-processor totals.`;
      setMessages((items) => [...items, { kind: 'assistant', text: result }]);
      return;
    }
    if (normalized === 'revenue') {
      const result = apiState !== 'connected'
        ? 'Revenue view unavailable: connect the live API first. No revenue is estimated or invented.'
        : `CRM-recorded won deal value: ${money(stats.wonRevenue)}. Open pipeline value: ${money(stats.pipeline)}. Open pipeline is not earned revenue or cash collected; this dashboard does not connect to accounting or payment systems.`;
      setMessages((items) => [...items, { kind: 'assistant', text: result }]);
      return;
    }
    if (normalized === 'refresh') {
      setBusy(true);
      setMessages((items) => [...items, { kind: 'assistant', text: 'Refreshing contacts and deals from the configured CRM API…' }]);
      loadWorkspace().finally(() => {
        setBusy(false);
        setMessages((items) => [...items, { kind: 'system', text: 'Refresh finished. Use status to check the connection.' }]);
      });
      return;
    }
    setMessages((items) => [...items, { kind: 'assistant', text: 'I don’t recognize that command. Type help to see the available command set.' }]);
  }

  function handleSubmit(event) {
    event.preventDefault();
    runCommand(command);
  }

  function handleHistory(event) {
    if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return;
    if (!history.length) return;
    event.preventDefault();
    const nextIndex = event.key === 'ArrowUp'
      ? Math.min(historyIndex + 1, history.length - 1)
      : Math.max(historyIndex - 1, -1);
    setHistoryIndex(nextIndex);
    setCommand(nextIndex === -1 ? '' : history[nextIndex]);
  }

  return (
    <main className="command-shell">
      <aside className="command-sidebar">
        <Link href="/" className="command-brand"><span className="brand-mark">N</span><span>NOVA<span className="command-brand-sub">CRM SYSTEM</span></span></Link>
        <div className="command-nav-label">WORKSPACE</div>
        <nav className="command-nav" aria-label="Command center navigation">
          <a className="command-nav-item active" href="#overview">◈ <span>Command center</span></a>
          <a className="command-nav-item" href="#leads" onClick={() => runCommand('leads')}>◎ <span>Leads</span><b>{contacts.length}</b></a>
          <a className="command-nav-item" href="#tasks" onClick={(event) => { event.preventDefault(); runCommand('tasks'); }}>☷ <span>Tasks</span></a>
          <a className="command-nav-item" href="#revenue" onClick={(event) => { event.preventDefault(); runCommand('revenue'); }}>↗ <span>Revenue</span></a>
          <a className="command-nav-item" href="/#pricing">◇ <span>Marketing & pricing</span></a>
        </nav>
        <div className="command-sidebar-bottom">
          <div className="command-connection"><span className={`connection-dot ${apiState}`} />{apiState === 'connected' ? 'API connected' : apiState === 'loading' ? 'Checking API…' : 'API not connected'}</div>
          <button className="command-nav-item command-signout" onClick={signOut}>⇥ <span>Sign out</span></button>
        </div>
      </aside>

      <section className="command-main" id="overview">
        <header className="command-header">
          <div><div className="command-kicker">NOVA / WORKSPACE / COMMAND</div><h1>JARVIS COMMAND CENTER</h1></div>
          <div className="command-user"><span className={`connection-dot ${apiState}`} />{user?.email || 'Workspace'}<button className="command-refresh" onClick={() => runCommand('refresh')} aria-label="Refresh workspace">↻</button></div>
        </header>

        <div className="command-page-title"><div><span className="ready-pill"><span className="ready-dot" />COMMAND CENTER</span><h2>Control your live Nova CRM from here.</h2><p>Run a command to inspect your connected business data. Results are based on CRM records, not external accounts.</p></div></div>

        <div className="command-metrics">
          <article className="command-metric"><span>CONTACTS</span><strong>{apiState === 'connected' ? stats.contacts : '—'}</strong><small>{apiState === 'connected' ? 'Live CRM records' : 'Waiting for API'}</small></article>
          <article className="command-metric"><span>OPEN DEALS</span><strong>{apiState === 'connected' ? deals.filter((deal) => !['won', 'lost'].includes(deal.stage)).length : '—'}</strong><small>Active pipeline records</small></article>
          <article className="command-metric"><span>WON DEAL VALUE</span><strong>{apiState === 'connected' ? money(stats.wonRevenue) : '—'}</strong><small>CRM value, not verified cash</small></article>
          <article className="command-metric"><span>AI CORE</span><strong className="metric-status">COMMANDS READY</strong><small>Local command router · no LLM configured</small></article>
        </div>

        {apiState === 'unconfigured' && <div className="command-alert"><strong>Live CRM connection not configured.</strong> Set <code>NEXT_PUBLIC_API_URL</code> to the deployed Nova API, then redeploy the frontend.</div>}
        {apiState === 'error' && <div className="command-alert"><strong>Couldn’t load live CRM data.</strong> Check the API deployment, database connection, CORS origin, and network access. The command center will not substitute demo revenue.</div>}

        <div className="command-workspace">
          <section className="command-terminal" aria-label="Jarvis command terminal">
            <div className="terminal-top"><div><span className="terminal-led" /> NOVA CORE <span className="terminal-dim">/ COMMAND INTERFACE</span></div><span className="terminal-dim">{apiState === 'connected' ? 'LIVE DATA' : 'SAFE MODE'}</span></div>
            <div className="terminal-output" aria-live="polite">
              {messages.map((message, index) => <div className={`terminal-message ${message.kind}`} key={`${index}-${message.text.slice(0, 12)}`}><span className="terminal-prompt">{message.kind === 'user' ? '›' : message.kind === 'system' ? '●' : 'N>'}</span><p>{message.text}</p></div>)}
              <div ref={endRef} />
            </div>
            <form className="command-input-row" onSubmit={handleSubmit}>
              <label className="command-prompt-label" htmlFor="jarvis-command">›</label>
              <input ref={inputRef} id="jarvis-command" value={command} onChange={(event) => setCommand(event.target.value)} onKeyDown={handleHistory} placeholder="Enter a command… (try help)" autoComplete="off" />
              <button type="submit" disabled={busy || !command.trim()}>Run <span>↵</span></button>
            </form>
            <div className="terminal-footnote">↑ / ↓ command history <span>READ-ONLY COMMANDS</span></div>
          </section>

          <aside className="command-quick-panel">
            <div className="quick-panel-title"><span>COMMANDS</span><small>SELECT TO RUN</small></div>
            <div className="quick-commands">{COMMANDS.map((item) => <button key={item} onClick={() => runCommand(item)} disabled={busy}><span>›</span>{item}<kbd>↵</kbd></button>)}</div>
            <div className="quick-panel-title history-title"><span>RECENT COMMANDS</span><small>LOCAL HISTORY</small></div>
            <div className="recent-commands">{history.length ? history.slice(0, 5).map((item, index) => <button key={`${item}-${index}`} onClick={() => runCommand(item)}>{item}</button>) : <p>No commands run yet.</p>}</div>
            <div className="ai-boundary"><strong>AI CORE STATUS</strong><p>Command routing is active. Generative AI, task execution, marketing integrations, and payment/accounting connections are not configured in this repository yet.</p></div>
          </aside>
        </div>

        <div className="command-footer"><span>Nova CRM · Command operations</span><span>Revenue is never guaranteed. Won-deal CRM values are not proof of cash received.</span></div>
      </section>
    </main>
  );
}
