'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import '../billing.css';

const CHECKOUT_LINKS = {
  starter: 'https://buy.stripe.com/bJeaEY8B63YB1B1fnE1kA02',
  pro: 'https://buy.stripe.com/7sY9AU04AeDfcfFb7o1kA03',
};

const PLAN_NAMES = {
  free: 'Free',
  starter: 'Starter',
  pro: 'Pro',
};

const STATUS_NAMES = {
  active: 'Active',
  trialing: 'Trialing',
  past_due: 'Payment failed',
  canceled: 'Canceled',
  incomplete: 'Incomplete',
  none: 'No subscription',
};

// Stripe echoes client_reference_id from the payment link back on the checkout
// session, which is how the webhook knows which account paid.
function checkoutUrl(plan, userId) {
  const link = CHECKOUT_LINKS[plan];
  if (!link) return '#';
  if (!userId) return link;
  const separator = link.includes('?') ? '&' : '?';
  return `${link}${separator}client_reference_id=${encodeURIComponent(userId)}`;
}

function limitLabel(value, limitsEnabled) {
  if (typeof value !== 'number') return 'Unlimited';
  return limitsEnabled === false ? `${value} (not enforced)` : String(value);
}

function dateLabel(value) {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return date.toLocaleDateString(undefined, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export default function DashboardPage() {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(null);
  const [billing, setBilling] = useState(null);
  const [billingError, setBillingError] = useState('');
  const [loadingBilling, setLoadingBilling] = useState(true);

  useEffect(() => {
    const savedToken = sessionStorage.getItem('nova_session_token');
    const savedUser = sessionStorage.getItem('nova_session_user');
    if (!savedToken) {
      window.location.replace('/login');
      return;
    }
    setToken(savedToken);
    try {
      setUser(savedUser ? JSON.parse(savedUser) : null);
    } catch {
      setUser(null);
    }
  }, []);

  useEffect(() => {
    if (!token) return undefined;

    const apiBase = process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, '');
    if (!apiBase) {
      setBillingError('Billing is not connected yet.');
      setLoadingBilling(false);
      return undefined;
    }

    let cancelled = false;
    setLoadingBilling(true);

    fetch(`${apiBase}/api/billing/status`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then(async (response) => ({
        response,
        data: await response.json().catch(() => ({})),
      }))
      .then(({ response, data }) => {
        if (cancelled) return;
        if (!response.ok) {
          setBillingError(data.error || 'We could not load your plan.');
          return;
        }
        setBilling(data);
        setBillingError('');
      })
      .catch(() => {
        if (!cancelled) setBillingError('We could not reach the API to load your plan.');
      })
      .finally(() => {
        if (!cancelled) setLoadingBilling(false);
      });

    return () => {
      cancelled = true;
    };
  }, [token]);

  function signOut() {
    sessionStorage.removeItem('nova_session_token');
    sessionStorage.removeItem('nova_session_user');
    window.location.assign('/');
  }

  const planName = billing ? PLAN_NAMES[billing.plan] || billing.plan : null;
  const statusName = billing
    ? STATUS_NAMES[billing.subscriptionStatus] || billing.subscriptionStatus
    : null;
  const renewal = dateLabel(billing?.currentPeriodEnd);

  return (
    <main className="auth-shell dashboard-shell">
      <section className="dashboard-card">
        <div className="dashboard-top">
          <Link href="/" className="auth-brand">
            <span className="brand-mark">N</span> Nova-CRM
          </Link>
          <button className="btn btn-secondary" onClick={signOut}>
            Sign out
          </button>
        </div>

        <p className="auth-eyebrow">Your workspace</p>
        <h1>Welcome{user?.email ? `, ${user.email}` : ' to Nova'}.</h1>
        <p className="auth-copy">
          Your account session is active. The next step is connecting your live CRM data and sales
          pipeline.
        </p>

        <section className="billing-panel" aria-label="Your plan and usage">
          <p className="auth-eyebrow">Your plan</p>
          <div className="billing-headline">
            <h2>{planName || (loadingBilling ? 'Loading…' : 'Unavailable')}</h2>
            {statusName && <span className="status">{statusName}</span>}
          </div>

          {billing && (
            <div className="billing-usage">
              <div className="mini">
                <small>Contacts</small>
                <b>
                  {billing.usage.contacts} /{' '}
                  {limitLabel(billing.limits.contacts, billing.limitsEnabled)}
                </b>
              </div>
              <div className="mini">
                <small>Deals</small>
                <b>
                  {billing.usage.deals} /{' '}
                  {limitLabel(billing.limits.deals, billing.limitsEnabled)}
                </b>
              </div>
            </div>
          )}

          {billing?.subscriptionStatus === 'past_due' ? (
            <p className="auth-copy">
              Your last payment did not go through. Email{' '}
              <a href="mailto:support@nova-crm.com">support@nova-crm.com</a> for help updating your
              payment details.
            </p>
          ) : billing?.isPaid ? (
            <p className="auth-copy">
              {`Your plan is active${renewal ? ` and renews on ${renewal}` : ''}. Email support@nova-crm.com to change or cancel it.`}
            </p>
          ) : !loadingBilling && !billingError && billing?.isPaid === false ? (
            <div className="billing-actions">
              <a className="btn btn-secondary" href={checkoutUrl('starter', user?.id)}>
                Upgrade to Starter · €29/mo
              </a>
              <a className="btn btn-primary" href={checkoutUrl('pro', user?.id)}>
                Upgrade to Pro · €79/mo
              </a>
            </div>
          ) : null}

          {billingError && (
            <p className="auth-message" role="alert">
              {billingError}
            </p>
          )}
        </section>

        <div className="dashboard-notice">
          <strong>Workspace setup in progress</strong>
          <p>
            This starter dashboard confirms the sign-in flow. Leads and deals are not yet loaded
            into this page.
          </p>
        </div>

        <button className="btn btn-primary" onClick={() => window.location.assign('/')}>
          Return to Nova home
        </button>
      </section>
    </main>
  );
}
