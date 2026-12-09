const test = require('node:test');
const assert = require('node:assert/strict');
const { createHmac } = require('node:crypto');
const { User, Contact, Deal } = require('../src/models');
const { applyEvent, getStatus, handleWebhook, resolvePlan, verifyWebhookSignature } =
  require('../src/controllers/billingController');

const secret = 'whsec_unit_test';
const checkout = 'checkout.session.completed';
const subscriptionUpdated = 'customer.subscription.updated';

function event(type, object) {
  return { type, data: { object } };
}

function account(t, plan = 'free') {
  return { id: 42, plan, update: t.mock.fn(async function (patch) { Object.assign(this, patch); }) };
}

function sign(rawBody, timestamp) {
  return createHmac('sha256', secret).update(`${timestamp}.`).update(rawBody).digest('hex');
}

function response() {
  return {
    statusCode: 200,
    status(code) { this.statusCode = code; return this; },
    json(body) { this.body = body; return this; },
  };
}

function setEnv(t, name, value) {
  const original = process.env[name];
  process.env[name] = value;
  t.after(() => {
    if (original === undefined) delete process.env[name];
    else process.env[name] = original;
  });
}

test('signature verification uses the exact raw bytes and accepts any matching v1 signature', () => {
  const raw = Buffer.from('{ "label": "Café" }\n');
  const timestamp = 1780272000;
  const now = timestamp * 1000;
  const signature = sign(raw, timestamp);

  assert.equal(verifyWebhookSignature(raw, `t=${timestamp},v1=00,v1=${signature}`, secret, now), true);
  assert.equal(verifyWebhookSignature(raw, `t=${timestamp},v0=${signature}`, secret, now), false);
  const normalized = Buffer.from(JSON.stringify(JSON.parse(raw)));
  assert.equal(verifyWebhookSignature(normalized, `t=${timestamp},v1=${signature}`, secret, now), false);
});

test('the signature tolerance includes five minutes on either side of now', () => {
  const raw = Buffer.from('{}');
  const now = 1780272000;

  for (const [offset, expected] of [[-301, false], [-300, true], [300, true], [301, false]]) {
    const timestamp = now + offset;
    const header = `t=${timestamp},v1=${sign(raw, timestamp)}`;
    assert.equal(verifyWebhookSignature(raw, header, secret, now * 1000), expected, `offset: ${offset}s`);
  }
});

test('plan resolution prefers paid metadata, then configured price, then amount', (t) => {
  setEnv(t, 'STRIPE_PRICE_STARTER', 'price_starter_test');
  setEnv(t, 'STRIPE_PRICE_PRO', 'price_pro_test');
  const items = { data: [{ price: { id: 'price_starter_test', unit_amount: 7900 } }] };

  assert.equal(resolvePlan({ metadata: { plan: 'pro' }, items, amount_total: 2900 }), 'pro');
  assert.equal(resolvePlan({ metadata: { plan: 'free' }, items }), 'starter');
  assert.equal(resolvePlan({ amount_paid: '7900' }), 'pro');
  assert.equal(resolvePlan({ items: { data: [{ price: { id: 'price_unknown', unit_amount: 2900 } }] } }), 'starter');
  assert.equal(resolvePlan({ amount_total: 0, amount_paid: 7900 }), null);
  assert.equal(resolvePlan({ amount_total: 2910 }), null);
});

test('a no-payment-required checkout uses the explicit account before other identifiers', async (t) => {
  const user = account(t);
  const byId = t.mock.method(User, 'findByPk', async (id) => id === user.id ? user : null);
  const byAttribute = t.mock.method(User, 'findOne', async () => null);

  const result = await applyEvent(event(checkout, {
    client_reference_id: String(user.id),
    metadata: { userId: '99', plan: 'pro' },
    customer_email: 'another@example.test',
    customer: 'cus_test',
    subscription: 'sub_test',
    payment_status: 'no_payment_required',
  }));

  assert.deepEqual(result, { handled: true, plan: 'pro' });
  assert.deepEqual(byId.mock.calls[0].arguments, [user.id]);
  assert.equal(byAttribute.mock.callCount(), 0);
  assert.equal(user.plan, 'pro');
  assert.equal(user.subscriptionStatus, 'active');
  assert.equal(user.stripeCustomerId, 'cus_test');
  assert.equal(user.stripeSubscriptionId, 'sub_test');
});

test('checkout falls back to a normalized email after an unknown account reference', async (t) => {
  const user = account(t);
  t.mock.method(User, 'findByPk', async () => null);
  const findOne = t.mock.method(User, 'findOne', async ({ where }) =>
    where.email === 'buyer@example.test' ? user : null);

  const result = await applyEvent(event(checkout, {
    client_reference_id: '999',
    customer_details: { email: ' Buyer@Example.TEST ' },
    amount_total: 2900,
    payment_status: 'paid',
  }));

  assert.deepEqual(result, { handled: true, plan: 'starter' });
  assert.deepEqual(findOne.mock.calls[0].arguments, [{ where: { email: 'buyer@example.test' } }]);
});

test('plan metadata alone cannot match an account, and an unknown price does not upgrade a matched account', async (t) => {
  const user = account(t);
  const byId = t.mock.method(User, 'findByPk', async () => user);
  const byAttribute = t.mock.method(User, 'findOne', async () => user);

  const unmatched = await applyEvent(event(checkout, {
    metadata: { plan: 'pro' },
    payment_status: 'paid',
  }));
  assert.deepEqual(unmatched, { handled: false, reason: 'no matching user' });
  assert.equal(byId.mock.callCount(), 0);
  assert.equal(byAttribute.mock.callCount(), 0);

  const unknownPlan = await applyEvent(event(checkout, {
    metadata: { userId: String(user.id) },
    payment_status: 'paid',
    amount_total: 1234,
  }));
  assert.deepEqual(unknownPlan, { handled: false, reason: 'no plan could be resolved' });
  assert.deepEqual(byId.mock.calls[0].arguments, [user.id]);
  assert.equal(user.update.mock.callCount(), 0);
});

test('an incomplete subscription records its details and grants the plan only once trialing', async (t) => {
  const user = account(t);
  t.mock.method(User, 'findOne', async ({ where }) =>
    where.stripeCustomerId === 'cus_trial' ? user : null);
  const subscription = {
    id: 'sub_trial',
    customer: 'cus_trial',
    metadata: { plan: 'pro' },
    current_period_end: 1780272000,
  };

  const created = await applyEvent(event('customer.subscription.created', {
    ...subscription, status: 'incomplete',
  }));
  assert.deepEqual(created, { handled: true, plan: 'free' });
  assert.equal(user.subscriptionStatus, 'incomplete');
  assert.equal(user.stripeSubscriptionId, 'sub_trial');
  assert.equal(user.stripeCustomerId, 'cus_trial');
  assert.equal(user.currentPeriodEnd.toISOString(), '2026-06-01T00:00:00.000Z');

  const trialing = await applyEvent(event(subscriptionUpdated, {
    ...subscription, status: 'trialing',
  }));
  assert.deepEqual(trialing, { handled: true, plan: 'pro' });
  assert.equal(user.plan, 'pro');
  assert.equal(user.subscriptionStatus, 'trialing');
});

test('an invoice failure suspends paid entitlements and deletion can match by subscription ID', async (t) => {
  const user = account(t, 'pro');
  t.mock.method(User, 'findOne', async ({ where }) =>
    where.stripeCustomerId === 'cus_payment' || where.stripeSubscriptionId === 'sub_payment'
      ? user : null);

  assert.deepEqual(await applyEvent(event('invoice.payment_failed', { customer: 'cus_payment' })), {
    handled: true, status: 'past_due',
  });
  assert.equal(user.plan, 'pro');
  assert.equal(user.subscriptionStatus, 'past_due');

  assert.deepEqual(await applyEvent(event('customer.subscription.deleted', { id: 'sub_payment' })), {
    handled: true, plan: 'free',
  });
  assert.equal(user.plan, 'free');
  assert.equal(user.subscriptionStatus, 'canceled');
});

test('a signed malformed payload is rejected and a failed write returns a retryable response', async (t) => {
  setEnv(t, 'STRIPE_WEBHOOK_SECRET', secret);
  const user = account(t);
  user.update.mock.mockImplementation(async () => { throw new Error('database unavailable'); });
  const lookup = t.mock.method(User, 'findByPk', async () => user);
  t.mock.method(console, 'error', () => {});
  const timestamp = Math.floor(Date.now() / 1000);

  async function deliver(payload) {
    const body = Buffer.from(payload);
    const res = response();
    await handleWebhook({ body, headers: { 'stripe-signature': `t=${timestamp},v1=${sign(body, timestamp)}` } }, res);
    return res;
  }

  const malformed = await deliver('{');
  assert.equal(malformed.statusCode, 400);
  assert.equal(malformed.body.error, 'Invalid webhook payload');
  assert.equal(lookup.mock.callCount(), 0);

  const failed = await deliver(JSON.stringify(event(checkout, {
    client_reference_id: String(user.id), payment_status: 'paid', amount_total: 2900,
  })));
  assert.equal(user.update.mock.callCount(), 1);
  assert.equal(failed.statusCode, 500);
  assert.equal(failed.body.error, 'Webhook processing failed');
});

test('billing status scopes both usage counts and serializes unlimited caps as null', async (t) => {
  setEnv(t, 'ENABLE_PLAN_LIMITS', 'true');
  for (const name of ['PLAN_PRO_MAX_CONTACTS', 'PLAN_PRO_MAX_DEALS']) setEnv(t, name, '');
  const user = {
    id: 42, plan: 'pro', subscriptionStatus: 'active', currentPeriodEnd: null,
  };
  const lookup = t.mock.method(User, 'findByPk', async () => user);
  const contacts = t.mock.method(Contact, 'count', async () => 12);
  const deals = t.mock.method(Deal, 'count', async () => 3);

  const res = response();
  await getStatus({ user: { id: user.id } }, res);
  assert.deepEqual(lookup.mock.calls[0].arguments, [user.id]);
  for (const count of [contacts, deals]) {
    assert.deepEqual(count.mock.calls[0].arguments, [{ where: { userId: user.id } }]);
  }
  assert.equal(res.statusCode, 200);
  assert.deepEqual(res.body, {
    plan: 'pro',
    isPaid: true,
    subscriptionStatus: 'active',
    currentPeriodEnd: null,
    limitsEnabled: true,
    limits: { contacts: null, deals: null },
    usage: { contacts: 12, deals: 3 },
  });
});

test('billing status distinguishes a missing account from a failed usage query', async (t) => {
  const user = { id: 42, plan: 'free', subscriptionStatus: 'none' };
  const lookup = t.mock.method(User, 'findByPk', async () => null);
  const contacts = t.mock.method(Contact, 'count', async () => { throw new Error('count failed'); });
  t.mock.method(Deal, 'count', async () => 0);

  const missing = response();
  await getStatus({ user }, missing);
  assert.equal(missing.statusCode, 404);
  assert.equal(contacts.mock.callCount(), 0);

  lookup.mock.mockImplementation(async () => user);
  const failed = response();
  await getStatus({ user }, failed);
  assert.equal(contacts.mock.callCount(), 1);
  assert.equal(failed.statusCode, 500);
  assert.deepEqual(failed.body, { error: 'Failed to read billing status' });
});
