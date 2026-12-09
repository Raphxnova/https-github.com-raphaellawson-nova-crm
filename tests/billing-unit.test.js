const test = require('node:test');
const assert = require('node:assert/strict');
const { createHmac } = require('node:crypto');
const { User } = require('../src/models');
const {
  verifyWebhookSignature,
  resolvePlan,
  applyEvent,
} = require('../src/controllers/billingController');

const SECRET = 'synthetic-webhook-secret';
const TIMESTAMP = 1767225600;
const RAW_BODY = Buffer.from('{\n  "label": "Renewal €"\n}');

function signatureFor(timestamp) {
  return createHmac('sha256', SECRET)
    .update(`${timestamp}.`)
    .update(RAW_BODY)
    .digest('hex');
}

function event(type, object) {
  return { type, data: { object } };
}

function account(fields = {}) {
  return {
    plan: 'free',
    subscriptionStatus: 'none',
    ...fields,
    async update(patch) {
      Object.assign(this, patch);
    },
  };
}

test('webhook verification accepts a matching v1 among rotated signatures and requires the original bytes', () => {
  const valid = signatureFor(TIMESTAMP);
  const header = `t=${TIMESTAMP},v1=00,v1=${valid}`;
  const now = TIMESTAMP * 1000;

  assert.equal(verifyWebhookSignature(RAW_BODY, header, SECRET, now), true);
  assert.equal(verifyWebhookSignature(RAW_BODY, `t=${TIMESTAMP},v0=${valid}`, SECRET, now), false);
  assert.equal(verifyWebhookSignature(RAW_BODY.toString(), header, SECRET, now), false);
  const reserialized = Buffer.from(JSON.stringify(JSON.parse(RAW_BODY)));
  assert.equal(verifyWebhookSignature(reserialized, header, SECRET, now), false);
});

test('a signed webhook is accepted through five minutes of clock skew in either direction', () => {
  for (const [offset, expected] of [[-301, false], [-300, true], [300, true], [301, false]]) {
    const timestamp = TIMESTAMP + offset;
    const header = `t=${timestamp},v1=${signatureFor(timestamp)}`;
    assert.equal(verifyWebhookSignature(RAW_BODY, header, SECRET, TIMESTAMP * 1000), expected,
      `timestamp offset ${offset} seconds`);
  }
});

test('plan resolution prefers paid metadata, then configured prices, then amounts', (t) => {
  for (const [key, value] of Object.entries({
    STRIPE_PRICE_STARTER: 'price_starter_test',
    STRIPE_PRICE_PRO: 'price_pro_test',
  })) {
    const previous = process.env[key];
    process.env[key] = value;
    t.after(() => {
      if (previous === undefined) delete process.env[key];
      else process.env[key] = previous;
    });
  }

  const items = { data: [{ price: { id: 'price_starter_test', unit_amount: 7900 } }] };
  assert.equal(resolvePlan({ metadata: { plan: 'pro' }, items }), 'pro');
  assert.equal(resolvePlan({ metadata: { plan: 'free' }, items }), 'starter');
  assert.equal(resolvePlan({ items: { data: [{ price: { id: 'price_pro_test' } }] } }), 'pro');
  assert.equal(resolvePlan({ amount_paid: '7900' }), 'pro');
  assert.equal(resolvePlan({ items: { data: [{ price: { unit_amount: 2900 } }] } }), 'starter');
  assert.equal(resolvePlan({ amount_total: 0, amount_paid: 7900 }), null);
  assert.equal(resolvePlan({ amount_total: 'unknown' }), null);
});

test('a checkout with plan metadata alone cannot identify an account', async (t) => {
  const byId = t.mock.method(User, 'findByPk', async () => account());
  const byDetails = t.mock.method(User, 'findOne', async () => account());

  assert.deepEqual(await applyEvent(event('checkout.session.completed', {
    payment_status: 'paid',
    metadata: { plan: 'pro' },
  })), { handled: false, reason: 'no matching user' });
  assert.equal(byId.mock.callCount(), 0);
  assert.equal(byDetails.mock.callCount(), 0);
});

test('checkout prioritizes its account reference over metadata and email', async (t) => {
  const buyer = account();
  const byId = t.mock.method(User, 'findByPk', async (id) => id === 17 ? buyer : null);
  const byDetails = t.mock.method(User, 'findOne', async () => account());

  assert.deepEqual(await applyEvent(event('checkout.session.completed', {
    client_reference_id: '17',
    metadata: { userId: '18', plan: 'pro' },
    customer_email: 'other@example.com',
    payment_status: 'no_payment_required',
    customer: 'cus_buyer',
    subscription: 'sub_buyer',
  })), { handled: true, plan: 'pro' });
  assert.equal(byId.mock.callCount(), 1);
  assert.equal(byDetails.mock.callCount(), 0);
  assert.equal(buyer.plan, 'pro');
  assert.equal(buyer.subscriptionStatus, 'active');
  assert.equal(buyer.stripeCustomerId, 'cus_buyer');
  assert.equal(buyer.stripeSubscriptionId, 'sub_buyer');
});

test('checkout matches a normalized email when the account reference does not resolve', async (t) => {
  const buyer = account();
  t.mock.method(User, 'findByPk', async () => null);
  t.mock.method(User, 'findOne', async ({ where }) =>
    where.email === 'buyer@example.com' ? buyer : null);

  const checkout = {
    client_reference_id: '999',
    customer_details: { email: '  Buyer@Example.COM ' },
    payment_status: 'paid',
  };
  assert.deepEqual(await applyEvent(event('checkout.session.completed', checkout)), {
    handled: false, reason: 'no plan could be resolved',
  });
  assert.equal(buyer.plan, 'free');
  assert.deepEqual(await applyEvent(event('checkout.session.completed', {
    ...checkout, amount_total: 7900,
  })), { handled: true, plan: 'pro' });
  assert.equal(buyer.plan, 'pro');
});

test('an incomplete subscription grants no plan; a trial grants it and stores the renewal date', async (t) => {
  const buyer = account();
  t.mock.method(User, 'findByPk', async (id) => id === 17 ? buyer : null);
  const subscription = {
    id: 'sub_buyer',
    customer: 'cus_buyer',
    metadata: { userId: '17', plan: 'starter' },
    current_period_end: TIMESTAMP,
  };

  assert.deepEqual(await applyEvent(event('customer.subscription.created', {
    ...subscription, status: 'incomplete',
  })), { handled: true, plan: 'free' });
  assert.equal(buyer.plan, 'free');
  assert.equal(buyer.subscriptionStatus, 'incomplete');

  assert.deepEqual(await applyEvent(event('customer.subscription.updated', {
    ...subscription, status: 'trialing',
  })), { handled: true, plan: 'starter' });
  assert.equal(buyer.plan, 'starter');
  assert.equal(buyer.subscriptionStatus, 'trialing');
  assert.equal(buyer.stripeSubscriptionId, 'sub_buyer');
  assert.equal(buyer.currentPeriodEnd.toISOString(), '2026-01-01T00:00:00.000Z');
});

test('payment failure matches a stored customer and cancellation can match a subscription alone', async (t) => {
  const buyer = account({ plan: 'pro', subscriptionStatus: 'active' });
  t.mock.method(User, 'findOne', async ({ where }) =>
    where.stripeCustomerId === 'cus_buyer' || where.stripeSubscriptionId === 'sub_buyer'
      ? buyer : null);

  assert.deepEqual(await applyEvent(event('invoice.payment_failed', { customer: 'cus_other' })), {
    handled: false, reason: 'no matching user',
  });
  assert.equal(buyer.subscriptionStatus, 'active');
  assert.deepEqual(await applyEvent(event('invoice.payment_failed', { customer: 'cus_buyer' })), {
    handled: true, status: 'past_due',
  });
  assert.equal(buyer.subscriptionStatus, 'past_due');
  assert.equal(buyer.plan, 'pro');

  assert.deepEqual(await applyEvent(event('customer.subscription.deleted', { id: 'sub_buyer' })), {
    handled: true, plan: 'free',
  });
  assert.equal(buyer.subscriptionStatus, 'canceled');
  assert.equal(buyer.plan, 'free');
});

test('a failed resource count does not block deal creation', async (t) => {
  const { Deal } = require('../src/models');
  const { enforcePlanLimit } = require('../src/middleware/plan');
  const previous = process.env.ENABLE_PLAN_LIMITS;
  process.env.ENABLE_PLAN_LIMITS = 'true';
  t.after(() => {
    if (previous === undefined) delete process.env.ENABLE_PLAN_LIMITS;
    else process.env.ENABLE_PLAN_LIMITS = previous;
  });
  t.mock.method(User, 'findByPk', async () => account({ id: 17 }));
  t.mock.method(Deal, 'count', async () => { throw new Error('Test database unavailable'); });
  t.mock.method(console, 'error', () => {});
  const next = t.mock.fn();
  const res = { status: t.mock.fn() };

  await enforcePlanLimit('deals')({ user: { id: 17 } }, res, next);

  assert.equal(next.mock.callCount(), 1);
  assert.equal(res.status.mock.callCount(), 0);
});
