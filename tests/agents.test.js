const test = require('node:test');
const assert = require('node:assert/strict');
const {
  startServer,
  stopServer,
  request,
  registerUser,
  loginUser,
  models,
} = require('./harness');

const { AgentMemory, AgentRun } = models;
let server;
let baseUrl;
let aliceToken;
let bobToken;
let originalFetch;
let originalOpenAiKey;

async function createUser(email) {
  assert.equal((await registerUser(baseUrl, email)).status, 201);
  return (await loginUser(baseUrl, email)).body.token;
}

test.before(async () => {
  ({ server, baseUrl } = await startServer());
  aliceToken = await createUser('agent-alice@example.com');
  bobToken = await createUser('agent-bob@example.com');
});

test.after(async () => {
  global.fetch = originalFetch;
  if (originalOpenAiKey === undefined) delete process.env.OPENAI_API_KEY;
  else process.env.OPENAI_API_KEY = originalOpenAiKey;
  await stopServer(server);
});

test('agent endpoints require a valid authenticated user', async () => {
  const missing = await request(baseUrl, '/api/agents/status');
  const invalid = await request(baseUrl, '/api/agents/memory', { token: 'invalid-token' });
  assert.equal(missing.status, 401);
  assert.equal(invalid.status, 401);
});

test('memory creation, listing, and deletion are isolated to the owner', async () => {
  const created = await request(baseUrl, '/api/agents/memory', {
    method: 'POST', token: aliceToken, body: { content: 'Alice private note', category: 'work' },
  });
  assert.equal(created.status, 201);
  const id = created.body.memory.id;

  const aliceList = await request(baseUrl, '/api/agents/memory', { token: aliceToken });
  const bobList = await request(baseUrl, '/api/agents/memory', { token: bobToken });
  assert.equal(aliceList.body.memories.length, 1);
  assert.deepEqual(bobList.body.memories, []);

  const bobDelete = await request(baseUrl, `/api/agents/memory/${id}`, {
    method: 'DELETE', token: bobToken,
  });
  assert.equal(bobDelete.status, 404);
  assert.equal(await AgentMemory.count({ where: { id } }), 1);

  const aliceDelete = await request(baseUrl, `/api/agents/memory/${id}`, {
    method: 'DELETE', token: aliceToken,
  });
  assert.equal(aliceDelete.status, 204);
});

test('run history is scoped to the authenticated user and reports capabilities separately', async () => {
  await AgentRun.create({
    userId: 1, agent: 'system', status: 'succeeded', inputSummary: 'health check',
    output: '{"api":"healthy"}', provider: 'local',
  });

  const alice = await request(baseUrl, '/api/agents/status', { token: aliceToken });
  const bob = await request(baseUrl, '/api/agents/status', { token: bobToken });
  assert.equal(alice.status, 200);
  assert.equal(alice.body.dependencies.database, 'connected');
  assert.equal(alice.body.dependencies.modelProvider.connectivity, 'not_configured');
  assert.ok(alice.body.agents.find((agent) => agent.id === 'browser').limitations.includes('browser_runtime_not_connected'));
  assert.equal(alice.body.recentRuns.length, 1);
  assert.deepEqual(bob.body.recentRuns, []);
});

test('invalid run input and unsupported agents return client errors without calling a provider', async () => {
  const empty = await request(baseUrl, '/api/agents/coding/run', {
    method: 'POST', token: aliceToken, body: { prompt: ' ' },
  });
  const long = await request(baseUrl, '/api/agents/coding/run', {
    method: 'POST', token: aliceToken, body: { prompt: 'x'.repeat(8001) },
  });
  const unknown = await request(baseUrl, '/api/agents/not-real/run', {
    method: 'POST', token: aliceToken, body: { prompt: 'hello' },
  });
  const browser = await request(baseUrl, '/api/agents/browser/run', {
    method: 'POST', token: aliceToken, body: { prompt: 'open a page' },
  });
  assert.equal(empty.status, 400);
  assert.equal(long.status, 400);
  assert.equal(unknown.status, 404);
  assert.equal(browser.status, 501);
});

test('provider failures are sanitized and recorded in user run history', async () => {
  originalFetch = global.fetch;
  originalOpenAiKey = process.env.OPENAI_API_KEY;
  process.env.OPENAI_API_KEY = 'test-key-not-real';
  global.fetch = async (url, options) => {
    // Keep the test's HTTP request pointed at the local API; only stub the
    // outbound model-provider request made by the agent runtime.
    if (String(url).startsWith(baseUrl)) return originalFetch(url, options);
    return new Response('upstream failure secret', { status: 503 });
  };

  try {
    const failed = await request(baseUrl, '/api/agents/coding/run', {
      method: 'POST', token: aliceToken, body: { prompt: 'Review this code' },
    });
    assert.equal(failed.status, 502);
    assert.equal(failed.body.code, 'PROVIDER_503');
    assert.doesNotMatch(JSON.stringify(failed.body), /secret/);

    const history = await AgentRun.findOne({ where: { userId: 1, agent: 'coding' } });
    assert.equal(history.status, 'failed');
    assert.equal(history.errorCode, 'PROVIDER_503');
  } finally {
    global.fetch = originalFetch;
  }
});

test('database failures in async handlers become safe HTTP responses, not rejected requests', async () => {
  const originalFindAll = AgentMemory.findAll;
  AgentMemory.findAll = async () => { throw new Error('database connection detail'); };
  try {
    const response = await request(baseUrl, '/api/agents/memory', { token: aliceToken });
    assert.equal(response.status, 500);
    assert.deepEqual(response.body, { error: 'Internal server error' });
  } finally {
    AgentMemory.findAll = originalFindAll;
  }
});
