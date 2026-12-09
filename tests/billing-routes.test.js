const { once } = require('node:events');
const test = require('node:test');
const assert = require('node:assert/strict');
const jwt = require('jsonwebtoken');
const { request, models: { User, Deal }, stopServer } = require('./harness');
const app = require('../src/index');

let server;
let baseUrl;

test.before(async () => {
  // Use the real Express routes and authentication with mocked persistence.
  server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

test.after(async () => {
  await stopServer(server);
});

test('billing status requires authentication before looking up the account', async (t) => {
  const findUser = t.mock.method(User, 'findByPk', async () => null);

  const result = await request(baseUrl, '/api/billing/status');

  assert.equal(result.status, 401);
  assert.equal(findUser.mock.callCount(), 0);
});

test('POST /api/deals stops at the deal cap before attempting a write', async (t) => {
  const env = { ENABLE_PLAN_LIMITS: 'true', PLAN_FREE_MAX_DEALS: '1' };
  for (const [key, value] of Object.entries(env)) {
    const original = process.env[key];
    process.env[key] = value;
    t.after(() => {
      if (original === undefined) delete process.env[key];
      else process.env[key] = original;
    });
  }

  const user = { id: 42, plan: 'free', subscriptionStatus: 'none' };
  t.mock.method(User, 'findByPk', async (id) => id === user.id ? user : null);
  t.mock.method(Deal, 'count', async () => 1);
  const createDeal = t.mock.method(Deal, 'create', async (fields) => fields);
  const token = jwt.sign({ id: user.id }, process.env.JWT_SECRET);

  const result = await request(baseUrl, '/api/deals', {
    method: 'POST',
    token,
    body: { title: 'New deal', value: 100 },
  });

  assert.equal(result.status, 402);
  assert.equal(result.body.code, 'plan_limit_reached');
  assert.equal(result.body.resource, 'deals');
  assert.equal(result.body.limit, 1);
  assert.equal(createDeal.mock.callCount(), 0);
});
