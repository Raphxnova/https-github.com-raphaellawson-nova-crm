const test = require('node:test');
const assert = require('node:assert/strict');
const firecrawl = require('./firecrawl');

test('public URL validation rejects local, credentialed and non-http targets', () => {
  assert.equal(firecrawl.validatePublicHttpUrl('https://example.com/page'), true);
  assert.equal(firecrawl.validatePublicHttpUrl('http://localhost:3000'), false);
  assert.equal(firecrawl.validatePublicHttpUrl('http://127.0.0.1/admin'), false);
  assert.equal(firecrawl.validatePublicHttpUrl('http://169.254.169.254/latest/meta-data'), false);
  assert.equal(firecrawl.validatePublicHttpUrl('file:///etc/passwd'), false);
  assert.equal(firecrawl.validatePublicHttpUrl('https://user:pass@example.com'), false);
});

test('Firecrawl search requires a server-side key and does not expose it', async () => {
  const originalKey = process.env.FIRECRAWL_API_KEY;
  delete process.env.FIRECRAWL_API_KEY;
  try {
    await assert.rejects(() => firecrawl.search('test'), (error) => {
      assert.equal(error.code, 'FIRECRAWL_NOT_CONFIGURED');
      assert.equal(error.status, 503);
      return true;
    });
  } finally {
    if (originalKey === undefined) delete process.env.FIRECRAWL_API_KEY;
    else process.env.FIRECRAWL_API_KEY = originalKey;
  }
});
