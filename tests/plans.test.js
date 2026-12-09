const test = require('node:test');
const assert = require('node:assert/strict');
const {
  effectivePlan,
  limitsFor,
  limitsForUser,
  limitEnforcementEnabled,
} = require('../src/config/plans');

function setEnv(t, values) {
  for (const [key, value] of Object.entries(values)) {
    const previous = process.env[key];
    t.after(() => {
      if (previous === undefined) delete process.env[key];
      else process.env[key] = previous;
    });
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
}

test('paid entitlements require a known paid plan and a live subscription', () => {
  assert.equal(effectivePlan(null), 'free');
  assert.equal(effectivePlan({ plan: 'enterprise', subscriptionStatus: 'active' }), 'free');
  assert.equal(effectivePlan({ plan: 'pro', subscriptionStatus: 'incomplete' }), 'free');
  assert.equal(effectivePlan({ plan: 'starter', subscriptionStatus: 'past_due' }), 'free');
  assert.equal(effectivePlan({ plan: 'pro', subscriptionStatus: 'canceled' }), 'free');
  assert.equal(effectivePlan({ plan: 'pro', subscriptionStatus: 'active' }), 'pro');
  assert.equal(effectivePlan({ plan: 'starter', subscriptionStatus: 'trialing' }), 'starter');
});

test('the paid plan expires immediately after the 24-hour grace window', (t) => {
  const end = Date.UTC(2026, 0, 1);
  const graceEnds = end + 24 * 60 * 60 * 1000;
  const account = {
    plan: 'starter',
    subscriptionStatus: 'active',
    currentPeriodEnd: new Date(end).toISOString(),
  };
  let now = graceEnds;
  t.mock.method(Date, 'now', () => now);

  assert.equal(effectivePlan(account), 'starter');
  now += 1;
  assert.equal(effectivePlan(account), 'free');
});

test('plan caps use numeric overrides, allow zero, and fall back for invalid values', (t) => {
  setEnv(t, {
    PLAN_FREE_MAX_CONTACTS: '0',
    PLAN_FREE_MAX_DEALS: '-1',
    PLAN_STARTER_MAX_CONTACTS: '80',
    PLAN_STARTER_MAX_DEALS: 'not-a-number',
    PLAN_PRO_MAX_CONTACTS: '',
    PLAN_PRO_MAX_DEALS: 'Infinity',
  });

  assert.deepEqual(limitsFor('free'), { maxContacts: 0, maxDeals: 25 });
  assert.deepEqual(limitsFor('starter'), { maxContacts: 80, maxDeals: 500 });
  assert.deepEqual(limitsFor('pro'), { maxContacts: Infinity, maxDeals: Infinity });
  assert.deepEqual(limitsForUser({ plan: 'starter', subscriptionStatus: 'past_due' }), {
    maxContacts: 0,
    maxDeals: 25,
  });
});

test('even a finite Pro override cannot cap an admin', (t) => {
  setEnv(t, { PLAN_PRO_MAX_CONTACTS: '12', PLAN_PRO_MAX_DEALS: '6' });
  assert.deepEqual(limitsForUser({ role: 'user', plan: 'pro', subscriptionStatus: 'active' }), {
    maxContacts: 12,
    maxDeals: 6,
  });
  const admin = { role: 'admin', plan: 'free', subscriptionStatus: 'none' };
  assert.equal(effectivePlan(admin), 'pro');
  assert.deepEqual(limitsForUser(admin), { maxContacts: Infinity, maxDeals: Infinity });
});

test('plan enforcement requires the explicit opt-in', (t) => {
  setEnv(t, { ENABLE_PLAN_LIMITS: undefined });
  assert.equal(limitEnforcementEnabled(), false);
  process.env.ENABLE_PLAN_LIMITS = 'false';
  assert.equal(limitEnforcementEnabled(), false);
  process.env.ENABLE_PLAN_LIMITS = 'true';
  assert.equal(limitEnforcementEnabled(), true);
});
