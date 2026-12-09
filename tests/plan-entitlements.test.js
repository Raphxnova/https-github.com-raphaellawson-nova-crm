const test = require('node:test');
const assert = require('node:assert/strict');
const { effectivePlan, limitsFor, limitsForUser } = require('../src/config/plans');
const { User, Contact, Deal } = require('../src/models');
const { enforcePlanLimit } = require('../src/middleware/plan');

const user = { id: 42, plan: 'free', subscriptionStatus: 'none' };

function setEnv(t, values) {
  for (const [name, value] of Object.entries(values)) {
    const original = process.env[name];
    t.after(() => {
      if (original === undefined) delete process.env[name];
      else process.env[name] = original;
    });
    if (value === undefined) delete process.env[name];
    else process.env[name] = value;
  }
}

function response() {
  return {
    statusCode: 200,
    status(code) { this.statusCode = code; return this; },
    json(body) { this.body = body; return this; },
  };
}

test('active and trialing subscriptions keep their plan through the exact grace deadline', (t) => {
  const periodEnd = Date.parse('2026-06-01T00:00:00Z');
  const deadline = periodEnd + 24 * 60 * 60 * 1000;
  const now = t.mock.method(Date, 'now', () => deadline);
  const account = { ...user, plan: 'starter', currentPeriodEnd: new Date(periodEnd) };

  assert.equal(effectivePlan({ ...account, subscriptionStatus: 'active' }), 'starter');
  assert.equal(effectivePlan({ ...account, subscriptionStatus: 'trialing' }), 'starter');
  assert.equal(effectivePlan({ ...account, subscriptionStatus: 'past_due' }), 'free');

  now.mock.mockImplementation(() => deadline + 1);
  assert.equal(effectivePlan({ ...account, subscriptionStatus: 'active' }), 'free');
});

test('zero overrides a plan cap while invalid or empty overrides preserve defaults', (t) => {
  setEnv(t, {
    PLAN_FREE_MAX_CONTACTS: '0',
    PLAN_FREE_MAX_DEALS: '-1',
    PLAN_STARTER_MAX_CONTACTS: 'NaN',
    PLAN_STARTER_MAX_DEALS: '',
    PLAN_PRO_MAX_CONTACTS: 'Infinity',
    PLAN_PRO_MAX_DEALS: '5',
  });

  assert.deepEqual(limitsFor('free'), { maxContacts: 0, maxDeals: 25 });
  assert.deepEqual(limitsFor('starter'), { maxContacts: 1000, maxDeals: 500 });
  assert.deepEqual(limitsFor('pro'), { maxContacts: Infinity, maxDeals: 5 });
  assert.deepEqual(limitsForUser({ ...user, role: 'admin' }), {
    maxContacts: Infinity,
    maxDeals: Infinity,
  });
});

test('deal limits use the effective plan and count only the current account at the cap', async (t) => {
  setEnv(t, { ENABLE_PLAN_LIMITS: 'true', PLAN_FREE_MAX_DEALS: '2' });
  const account = { ...user, plan: 'pro', subscriptionStatus: 'past_due' };
  const findUser = t.mock.method(User, 'findByPk', async () => account);
  const countDeals = t.mock.method(Deal, 'count', async () => 1);
  const countContacts = t.mock.method(Contact, 'count', async () => 0);
  const enforce = enforcePlanLimit('deals');

  const next = t.mock.fn();
  await enforce({ user: { id: user.id } }, response(), next);
  assert.equal(next.mock.callCount(), 1);
  assert.deepEqual(findUser.mock.calls[0].arguments, [user.id]);

  countDeals.mock.mockImplementationOnce(async () => 2);
  const blocked = response();
  await enforce({ user: { id: user.id } }, blocked, next);
  assert.equal(next.mock.callCount(), 1);
  assert.equal(blocked.statusCode, 402);
  assert.deepEqual(blocked.body, {
    error: 'Your plan allows 2 deals. Upgrade to add more.',
    code: 'plan_limit_reached',
    resource: 'deals',
    limit: 2,
  });
  assert.deepEqual(countDeals.mock.calls.map(({ arguments: args }) => args), [
    [{ where: { userId: user.id } }],
    [{ where: { userId: user.id } }],
  ]);
  assert.equal(countContacts.mock.callCount(), 0);
});

test('middleware skips usage counts when caps are disabled or the account is exempt', async (t) => {
  setEnv(t, { ENABLE_PLAN_LIMITS: 'false', PLAN_PRO_MAX_CONTACTS: '0' });
  const findUser = t.mock.method(User, 'findByPk', async () => ({ ...user, role: 'admin' }));
  const count = t.mock.method(Contact, 'count', async () => 99);
  const next = t.mock.fn();
  const enforce = enforcePlanLimit('contacts');

  await enforce({ user }, response(), next);
  assert.equal(findUser.mock.callCount(), 0);

  process.env.ENABLE_PLAN_LIMITS = 'true';
  await enforce({ user }, response(), next);
  assert.equal(findUser.mock.callCount(), 1);
  assert.equal(count.mock.callCount(), 0);
  assert.equal(next.mock.callCount(), 2);
});

test('middleware rejects a missing account but lets a failed count pass', async (t) => {
  setEnv(t, { ENABLE_PLAN_LIMITS: 'true', PLAN_FREE_MAX_CONTACTS: '1' });
  const findUser = t.mock.method(User, 'findByPk', async () => null);
  const count = t.mock.method(Contact, 'count', async () => { throw new Error('count failed'); });
  t.mock.method(console, 'error', () => {});
  const next = t.mock.fn();
  const enforce = enforcePlanLimit('contacts');

  const missing = response();
  await enforce({ user }, missing, next);
  assert.equal(missing.statusCode, 401);
  assert.equal(count.mock.callCount(), 0);
  assert.equal(next.mock.callCount(), 0);

  findUser.mock.mockImplementation(async () => user);
  await enforce({ user }, response(), next);
  assert.equal(count.mock.callCount(), 1);
  assert.equal(next.mock.callCount(), 1);
});
