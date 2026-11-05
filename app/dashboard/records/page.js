'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';

const API = process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, '');
const emptyLead = { firstName: '', lastName: '', email: '', company: '', phone: '' };
const emptyDeal = { title: '', value: '', stage: 'prospect', probability: '10', contactId: '' };
const shell = { minHeight: '100vh', padding: '28px clamp(16px, 5vw, 64px)', background: '#080d17', color: '#e6edf7' };
const panel = { padding: 20, border: '1px solid rgba(159,184,220,.16)', borderRadius: 14, background: '#0e1624' };
const field = { display: 'grid', gap: 6, color: '#9eabc0', fontSize: 13 };
const input = { width: '100%', padding: '11px 12px', border: '1px solid rgba(159,184,220,.18)', borderRadius: 8, background: '#080d17', color: '#e6edf7', font: 'inherit' };
const button = { padding: '11px 15px', border: '1px solid rgba(73,216,168,.32)', borderRadius: 8, background: 'rgba(73,216,168,.12)', color: '#78e2c0', fontWeight: 750, cursor: 'pointer' };

export default function RecordsPage() {
  const [contacts, setContacts] = useState([]);
  const [deals, setDeals] = useState([]);
  const [lead, setLead] = useState(emptyLead);
  const [deal, setDeal] = useState(emptyDeal);
  const [status, setStatus] = useState('Loading CRM records…');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const token = window.sessionStorage.getItem('nova_session_token');
    if (!token) { window.location.replace('/login'); return; }
    if (!API) { setStatus('API not configured'); return; }
    setStatus('Loading CRM records…');
    try {
      const headers = { Authorization: `Bearer ${token}` };
      const [contactResponse, dealResponse] = await Promise.all([
        fetch(`${API}/api/contacts`, { headers }),
        fetch(`${API}/api/deals`, { headers }),
      ]);
      if (contactResponse.status === 401 || dealResponse.status === 401) {
        window.sessionStorage.removeItem('nova_session_token');
        window.sessionStorage.removeItem('nova_session_user');
        window.location.replace('/login');
        return;
      }
      if (!contactResponse.ok || !dealResponse.ok) throw new Error('The CRM API returned an error while loading records.');
      const [contactData, dealData] = await Promise.all([contactResponse.json(), dealResponse.json()]);
      setContacts(Array.isArray(contactData.contacts) ? contactData.contacts : []);
      setDeals(Array.isArray(dealData.deals) ? dealData.deals : []);
      setStatus('Connected · changes save to your CRM');
      setError('');
    } catch (reason) {
      setStatus('Not connected');
      setError(reason.message || 'Could not load CRM data. Check API, database, and CORS configuration.');
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  async function submitRecord(event, kind) {
    event.preventDefault();
    if (!API) { setError('Set NEXT_PUBLIC_API_URL to the deployed Nova API, then redeploy the frontend.'); return; }
    const token = window.sessionStorage.getItem('nova_session_token');
    setBusy(true);
    setError('');
    try {
      const isLead = kind === 'lead';
      const payload = isLead
        ? lead
        : { ...deal, value: Number(deal.value), probability: Number(deal.probability), contactId: deal.contactId ? Number(deal.contactId) : null };
      const response = await fetch(`${API}/api/${isLead ? 'contacts' : 'deals'}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify(payload),
      });
      const result = await response.json().catch(() => ({}));
      if (response.status === 401) {
        window.sessionStorage.removeItem('nova_session_token');
        window.location.replace('/login');
        return;
      }
      if (!response.ok) throw new Error(result.error || `Could not save ${isLead ? 'lead' : 'deal'}.`);
      if (isLead) setLead(emptyLead); else setDeal(emptyDeal);
      await load();
    } catch (reason) {
      setError(reason.message || 'Save failed. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  const money = (amount) => new Intl.NumberFormat(undefined, { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(Number(amount) || 0);
  const linkStyle = { color: '#74dfbc', textDecoration: 'none', fontWeight: 700 };

  return (
    <main style={shell}>
      <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 16, flexWrap: 'wrap', marginBottom: 26 }}>
        <div><p style={{ color: '#72dfb9', letterSpacing: '.12em', fontSize: 12, fontWeight: 800, marginBottom: 6 }}>NOVA CRM / WORKSPACE</p><h1 style={{ fontSize: 'clamp(28px, 4vw, 42px)', margin: 0 }}>Leads &amp; deals</h1></div>
        <nav style={{ display: 'flex', gap: 16, flexWrap: 'wrap' }}><Link href="/dashboard" style={linkStyle}>← Command center</Link><Link href="/" style={linkStyle}>Public website</Link></nav>
      </header>
      <p style={{ color: '#93a1b5' }}>{status}. Only records saved to the authenticated API appear below; pipeline values are not proof of cash collected.</p>
      {error && <div role="alert" style={{ ...panel, margin: '18px 0', borderColor: 'rgba(250,115,123,.4)', color: '#ffc0c3' }}>{error}</div>}

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 340px), 1fr))', gap: 16, margin: '22px 0' }}>
        <section style={panel}>
          <h2 style={{ marginTop: 0, fontSize: 19 }}>Add a lead</h2>
          <form onSubmit={(event) => submitRecord(event, 'lead')} style={{ display: 'grid', gap: 12 }}>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
              <label style={field}>First name<input style={input} required value={lead.firstName} onChange={(event) => setLead({ ...lead, firstName: event.target.value })} /></label>
              <label style={field}>Last name<input style={input} required value={lead.lastName} onChange={(event) => setLead({ ...lead, lastName: event.target.value })} /></label>
            </div>
            <label style={field}>Email<input style={input} type="email" required value={lead.email} onChange={(event) => setLead({ ...lead, email: event.target.value })} /></label>
            <label style={field}>Company<input style={input} value={lead.company} onChange={(event) => setLead({ ...lead, company: event.target.value })} /></label>
            <label style={field}>Phone<input style={input} type="tel" value={lead.phone} onChange={(event) => setLead({ ...lead, phone: event.target.value })} /></label>
            <button type="submit" style={button} disabled={busy}>{busy ? 'Saving…' : 'Save lead to CRM'}</button>
          </form>
        </section>

        <section style={panel}>
          <h2 style={{ marginTop: 0, fontSize: 19 }}>Add an opportunity</h2>
          <form onSubmit={(event) => submitRecord(event, 'deal')} style={{ display: 'grid', gap: 12 }}>
            <label style={field}>Deal name<input style={input} required value={deal.title} onChange={(event) => setDeal({ ...deal, title: event.target.value })} /></label>
            <label style={field}>Potential deal value (USD)<input style={input} type="number" min="0" step="0.01" required value={deal.value} onChange={(event) => setDeal({ ...deal, value: event.target.value })} /></label>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
              <label style={field}>Stage<select style={input} value={deal.stage} onChange={(event) => setDeal({ ...deal, stage: event.target.value })}>{['prospect', 'qualified', 'proposal', 'negotiation', 'won', 'lost'].map((stage) => <option key={stage} value={stage}>{stage}</option>)}</select></label>
              <label style={field}>Probability %<input style={input} type="number" min="0" max="100" value={deal.probability} onChange={(event) => setDeal({ ...deal, probability: event.target.value })} /></label>
            </div>
            <label style={field}>Link a contact (optional)<select style={input} value={deal.contactId} onChange={(event) => setDeal({ ...deal, contactId: event.target.value })}><option value="">No contact linked</option>{contacts.map((contact) => <option key={contact.id} value={contact.id}>{contact.firstName} {contact.lastName} · {contact.company || contact.email}</option>)}</select></label>
            <button type="submit" style={button} disabled={busy}>{busy ? 'Saving…' : 'Save opportunity to CRM'}</button>
          </form>
        </section>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 360px), 1fr))', gap: 16 }}>
        <section style={panel}><div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}><h2 style={{ fontSize: 18 }}>Live leads</h2><strong>{contacts.length}</strong></div>
          {contacts.length ? contacts.map((contact) => <div key={contact.id} style={{ padding: '12px 0', borderTop: '1px solid rgba(159,184,220,.12)' }}><strong>{contact.firstName} {contact.lastName}</strong><div style={{ color: '#93a1b5', fontSize: 13 }}>{contact.company || 'No company'} · {contact.email}</div></div>) : <p style={{ color: '#8391a7' }}>No live contacts yet. Add a lead above after confirming they have consented to be contacted.</p>}
        </section>
        <section style={panel}><div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}><h2 style={{ fontSize: 18 }}>Live pipeline</h2><strong>{deals.length}</strong></div>
          {deals.length ? deals.map((item) => <div key={item.id} style={{ display: 'flex', justifyContent: 'space-between', gap: 12, padding: '12px 0', borderTop: '1px solid rgba(159,184,220,.12)' }}><span><strong>{item.title}</strong><small style={{ display: 'block', color: '#93a1b5' }}>{item.stage} · {item.probability || 0}% probability</small></span><strong>{money(item.value)}</strong></div>) : <p style={{ color: '#8391a7' }}>No opportunities yet. Add a qualified opportunity above. Pipeline values are estimates, not earned revenue.</p>}
        </section>
      </div>
    </main>
  );
}
