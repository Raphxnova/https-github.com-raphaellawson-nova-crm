const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const {
  startServer,
  stopServer,
  request,
  registerUser,
  loginUser,
} = require('./harness');

const WEBHOOK_SECRET = 'whsec_test_only_secret_for_the_suite';

let server;
let baseUrl;
let token;
let userId;

function sign(body, { secret = WEBHOOK_SECRET, timestamp } = {}) {
  const payload = typeof body === 'string' ? body : JSON.stringify(body);
  const t = timestamp ?? Math.floor(Date.now() / 1000);
  const signature = crypto
    .createHmac('sha256', secret)
    .update(`${t}.${payload}`)
    .digest('hex');
  return { payload, header: `t=${t},v1=${signature}` };
}

async function postWebhook(body, options = {}) {
  const { payload, header } = sign(body, options);
  const res = await fetch(`${baseUrl}/api/billing/webhook`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'stripe-signature': header,
    },
    body: payload,
  });
  return { status: res.status, body: await res.json().catch(() => null) };
}

function checkoutSession(amount, overrides = {}) {
  return {
    type: 'checkout.session.completed',
    data: {
      object: {
        client_reference_id: String(userId),
        amount_total: amount,
        customer: 'cus_test_123',
        subscription: 'sub_test_123',
        payment_status: 'paid',
        ...overrides,
      },
    },
  };
}

test.before(async () => {
  ({ server, baseUrl } = await startServer());
  await registerUser(baseUrl, 'buyer@example.com');
  const login = await loginUser(baseUrl, 'buyer@example.com');
  token = login.body.token;
  userId = login.body.user.id;
});

test.after(async () => {
  await stopServer(server);
});

test('a new account starts on the free plan', async () => {
  const res = await request(baseUrl, '/api/billing/status', { token });
  assert.equal(res.status, 200);
  assert.equal(res.body.plan, 'free');
  assert.equal(res.body.isPaid, false);
  assert.equal(res.body.limits.contacts, 50);
  assert.deepEqual(res.body.usage, { contacts: 0, deals: 0 });
});

test('the webhook refuses to run when no secret is configured', async () => {
  const saved = process.env.STRIPE_WEBHOOK_SECRET;
  delete process.env.STRIPE_WEBHOOK_SECRET;

  const res = await postWebhook(checkoutSession(2900));
  assert.equal(res.status, 503);
  assert.match(res.body.error, /not configured/i);

  if (saved !== undefined) process.env.STRIPE_WEBHOOK_SECRET = saved;
});

test('a webhook with a bad signature is rejected', async () => {
  process.env.STRIPE_WEBHOOK_SECRET = WEBHOOK_SECRET;
  const res = await postWebhook(checkoutSession(2900), { secret: 'whsec_wrong_secret' });
  assert.equal(res.status, 400);
  assert.equal(res.body.error, 'Invalid webhook signature');
});

test('a correctly signed but stale webhook is rejected', async () => {
  process.env.STRIPE_WEBHOOK_SECRET = WEBHOOK_SECRET;
  const staleTimestamp = Math.floor(Date.now() / 1000) - 600;
  const res = await postWebhook(checkoutSession(2900), { timestamp: staleTimestamp });
  assert.equal(res.status, 400);
});

test('a checkout that is not paid yet does not upgrade the account', async () => {
  process.env.STRIPE_WEBHOOK_SECRET = WEBHOOK_SECRET;
  const res = await postWebhook(checkoutSession(2900, { payment_status: 'unpaid' }));
  assert.equal(res.status, 200);
  assert.equal(res.body.handled, false);

  const status = await request(baseUrl, '/api/billing/status', { token });
  assert.equal(status.body.plan, 'free');
  assert.equal(status.body.isPaid, false);
});

test('checkout.session.completed upgrades the account to Starter', async () => {
  process.env.STRIPE_WEBHOOK_SECRET = WEBHOOK_SECRET;
  const res = await postWebhook(checkoutSession(2900));
  assert.equal(res.status, 200);
  assert.equal(res.body.received, true);
  assert.equal(res.body.plan, 'starter');

  const status = await request(baseUrl, '/api/billing/status', { token });
  assert.equal(status.body.plan, 'starter');
  assert.equal(status.body.isPaid, true);
  assert.equal(status.body.subscriptionStatus, 'active');
  assert.equal(status.body.limits.contacts, 1000);
});

test('an unknown event type is acknowledged without changing anything', async () => {
  process.env.STRIPE_WEBHOOK_SECRET = WEBHOOK_SECRET;
  const res = await postWebhook({ type: 'customer.created', data: { object: {} } });
  assert.equal(res.status, 200);
  assert.equal(res.body.handled, false);
});

test('a cancelled subscription drops the account back to free', async () => {
  process.env.STRIPE_WEBHOOK_SECRET = WEBHOOK_SECRET;
  const res = await postWebhook({
    type: 'customer.subscription.deleted',
    data: {
      object: {
        id: 'sub_test_123',
        customer: 'cus_test_123',
        metadata: { userId: String(userId) },
        status: 'canceled',
      },
    },
  });
  assert.equal(res.status, 200);
  assert.equal(res.body.plan, 'free');

  const status = await request(baseUrl, '/api/billing/status', { token });
  assert.equal(status.body.plan, 'free');
  assert.equal(status.body.isPaid, false);
  assert.equal(status.body.subscriptionStatus, 'canceled');
});

test('a subscription whose period has run out stops counting as paid', async () => {
  process.env.STRIPE_WEBHOOK_SECRET = WEBHOOK_SECRET;
  const expired = Math.floor(Date.now() / 1000) - 3 * 24 * 60 * 60;

  const res = await postWebhook({
    type: 'customer.subscription.updated',
    data: {
      object: {
        id: 'sub_test_123',
        customer: 'cus_test_123',
        status: 'active',
        metadata: { userId: String(userId) },
        current_period_end: expired,
        items: { data: [{ price: { id: 'price_unknown', unit_amount: 2900 } }] },
      },
    },
  });
  assert.equal(res.status, 200);

  const status = await request(baseUrl, '/api/billing/status', { token });
  assert.equal(status.body.subscriptionStatus, 'active');
  // Stripe still says the subscription is active, but its period ended days
  // ago and no renewal arrived, so the paid plan must not stay in force.
  assert.equal(status.body.plan, 'free');
  assert.equal(status.body.limits.contacts, 50);
});

test('plan limits are enforced only when switched on', async () => {
  const contact = {
    firstName: 'Ada',
    lastName: 'Lovelace',
    email: 'ada@acme.test',
  };

  const whileOff = await request(baseUrl, '/api/contacts', {
    method: 'POST',
    token,
    body: contact,
  });
  assert.equal(whileOff.status, 201);

  process.env.ENABLE_PLAN_LIMITS = 'true';
  process.env.PLAN_FREE_MAX_CONTACTS = '1';

  try {
    const blocked = await request(baseUrl, '/api/contacts', {
      method: 'POST',
      token,
      body: { ...contact, email: 'grace@acme.test' },
    });
    assert.equal(blocked.status, 402);
    assert.equal(blocked.body.code, 'plan_limit_reached');
    assert.equal(blocked.body.limit, 1);
  } finally {
    delete process.env.ENABLE_PLAN_LIMITS;
    delete process.env.PLAN_FREE_MAX_CONTACTS;
  }

  const after = await request(baseUrl, '/api/contacts', {
    method: 'POST',
    token,
    body: { ...contact, email: 'grace@acme.test' },
  });
  assert.equal(after.status, 201);
});

test('a signed malformed JSON body reaches the webhook validation', async (t) => {
  const previous = process.env.STRIPE_WEBHOOK_SECRET;
  t.after(() => {
    if (previous === undefined) delete process.env.STRIPE_WEBHOOK_SECRET;
    else process.env.STRIPE_WEBHOOK_SECRET = previous;
  });
  process.env.STRIPE_WEBHOOK_SECRET = WEBHOOK_SECRET;

  const res = await postWebhook('{"type":');
  assert.deepEqual(res, { status: 400, body: { error: 'Invalid webhook payload' } });
});

test('billing status requires authentication', async () => {
  const res = await request(baseUrl, '/api/billing/status');
  assert.equal(res.status, 401);
});

test('the deal cap and billing usage count only the signed-in account’s rows', async (t) => {
  const overrides = { ENABLE_PLAN_LIMITS: 'true', PLAN_FREE_MAX_DEALS: '1' };
  for (const [key, value] of Object.entries(overrides)) {
    const previous = process.env[key];
    process.env[key] = value;
    t.after(() => {
      if (previous === undefined) delete process.env[key];
      else process.env[key] = previous;
    });
  }

  async function createAccount(email) {
    const registration = await registerUser(baseUrl, email);
    assert.equal(registration.status, 201);
    const login = await loginUser(baseUrl, email);
    assert.equal(login.status, 200);
    return login.body.token;
  }

  const firstToken = await createAccount('first-deal-owner@example.com');
  const secondToken = await createAccount('second-deal-owner@example.com');
  const createDeal = (ownerToken, title) => request(baseUrl, '/api/deals', {
    method: 'POST',
    token: ownerToken,
    body: { title, value: 100 },
  });

  assert.equal((await createDeal(firstToken, 'First workspace deal')).status, 201);
  const blocked = await createDeal(firstToken, 'Over the cap');
  assert.equal(blocked.status, 402);
  assert.equal(blocked.body.code, 'plan_limit_reached');
  assert.equal(blocked.body.resource, 'deals');
  assert.equal(blocked.body.limit, 1);

  const secondStatus = await request(baseUrl, '/api/billing/status', { token: secondToken });
  assert.equal(secondStatus.status, 200);
  assert.deepEqual(secondStatus.body.usage, { contacts: 0, deals: 0 });
  assert.equal((await createDeal(secondToken, 'Second workspace deal')).status, 201);

  const firstStatus = await request(baseUrl, '/api/billing/status', { token: firstToken });
  assert.equal(firstStatus.status, 200);
  assert.equal(firstStatus.body.limitsEnabled, true);
  assert.equal(firstStatus.body.limits.deals, 1);
  assert.deepEqual(firstStatus.body.usage, { contacts: 0, deals: 1 });
});
