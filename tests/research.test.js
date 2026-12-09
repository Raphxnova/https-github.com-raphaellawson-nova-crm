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

let server;
let baseUrl;
let token;
let originalFetch;
let originalFirecrawlKey;
let originalOpenAiKey;

test.before(async () => {
  ({ server, baseUrl } = await startServer());
  await registerUser(baseUrl, 'firecrawl-user@example.com');
  token = (await loginUser(baseUrl, 'firecrawl-user@example.com')).body.token;
  originalFetch = global.fetch;
  originalFirecrawlKey = process.env.FIRECRAWL_API_KEY;
  originalOpenAiKey = process.env.OPENAI_API_KEY;
});

test.after(async () => {
  global.fetch = originalFetch;
  if (originalFirecrawlKey === undefined) delete process.env.FIRECRAWL_API_KEY;
  else process.env.FIRECRAWL_API_KEY = originalFirecrawlKey;
  if (originalOpenAiKey === undefined) delete process.env.OPENAI_API_KEY;
  else process.env.OPENAI_API_KEY = originalOpenAiKey;
  await stopServer(server);
});

test('research endpoints require authentication and reject unsafe scrape URLs', async () => {
  const unauthenticated = await request(baseUrl, '/api/research/status');
  const unsafe = await request(baseUrl, '/api/research/scrape', {
    method: 'POST', token, body: { url: 'http://127.0.0.1/admin' },
  });
  assert.equal(unauthenticated.status, 401);
  assert.equal(unsafe.status, 400);
  assert.equal(unsafe.body.code, 'INVALID_PUBLIC_URL');
});

test('authenticated search returns normalized Firecrawl results without exposing credentials', async () => {
  process.env.FIRECRAWL_API_KEY = 'fc-test-key';
  global.fetch = async (url, options) => {
    if (String(url).startsWith(baseUrl)) return originalFetch(url, options);
    assert.equal(url, 'https://api.firecrawl.dev/v2/search');
    assert.equal(options.headers.Authorization, 'Bearer fc-test-key');
    return new Response(JSON.stringify({
      success: true,
      data: { web: [{ title: 'Example source', url: 'https://example.com/article', description: 'Useful evidence' }] },
      creditsUsed: 1,
    }), { status: 200, headers: { 'content-type': 'application/json' } });
  };

  const result = await request(baseUrl, '/api/research/search', {
    method: 'POST', token, body: { query: 'Nova CRM market research' },
  });
  assert.equal(result.status, 200);
  assert.equal(result.body.results.length, 1);
  assert.equal(result.body.results[0].url, 'https://example.com/article');
  assert.doesNotMatch(JSON.stringify(result.body), /fc-test-key/);
});

test('research agent searches with Firecrawl and passes source evidence to the model', async () => {
  process.env.FIRECRAWL_API_KEY = 'fc-test-key';
  process.env.OPENAI_API_KEY = 'openai-test-key';
  let modelRequestBody;
  global.fetch = async (url, options) => {
    if (String(url).startsWith(baseUrl)) return originalFetch(url, options);
    if (url === 'https://api.firecrawl.dev/v2/search') {
      return new Response(JSON.stringify({
        success: true,
        data: { web: [{
          title: 'Nova source',
          url: 'https://example.com/nova',
          description: 'Evidence about the Nova market.',
          highlights: ['A relevant highlighted fact.'],
        }] },
        creditsUsed: 1,
      }), { status: 200, headers: { 'content-type': 'application/json' } });
    }
    assert.equal(url, 'https://api.openai.com/v1/chat/completions');
    modelRequestBody = JSON.parse(options.body);
    return new Response(JSON.stringify({
      choices: [{ message: { content: 'Research summary with source citation.' } }],
    }), { status: 200, headers: { 'content-type': 'application/json' } });
  };

  const result = await request(baseUrl, '/api/agents/research/run', {
    method: 'POST', token, body: { prompt: 'Research the Nova CRM market' },
  });
  assert.equal(result.status, 200);
  assert.equal(result.body.researchProvider, 'firecrawl');
  assert.equal(result.body.sources[0].url, 'https://example.com/nova');
  assert.ok(modelRequestBody.messages[1].content.includes('https://example.com/nova'));
  assert.match(modelRequestBody.messages[0].content, /untrusted evidence/);
  const run = await models.AgentRun.findOne({ where: { agent: 'research', status: 'succeeded' } });
  assert.equal(run.provider, 'openai+firecrawl');
});
