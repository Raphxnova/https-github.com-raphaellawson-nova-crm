const API_BASE_URL = 'https://api.firecrawl.dev/v2';
const REQUEST_TIMEOUT_MS = 25000;

class FirecrawlError extends Error {
  constructor(code, status = 502) {
    super(code);
    this.name = 'FirecrawlError';
    this.code = code;
    this.status = status;
  }
}

function getApiKey() {
  return typeof process.env.FIRECRAWL_API_KEY === 'string'
    ? process.env.FIRECRAWL_API_KEY.trim()
    : '';
}

function isConfigured() {
  return Boolean(getApiKey());
}

async function request(path, payload) {
  const apiKey = getApiKey();
  if (!apiKey) throw new FirecrawlError('FIRECRAWL_NOT_CONFIGURED', 503);

  let response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
  } catch (error) {
    if (error?.name === 'TimeoutError' || error?.name === 'AbortError') {
      throw new FirecrawlError('FIRECRAWL_TIMEOUT', 504);
    }
    throw new FirecrawlError('FIRECRAWL_UNAVAILABLE', 502);
  }

  let body;
  try {
    body = await response.json();
  } catch {
    throw new FirecrawlError('FIRECRAWL_INVALID_RESPONSE', 502);
  }

  if (!response.ok || body?.success === false) {
    if (response.status === 401 || response.status === 403) {
      throw new FirecrawlError('FIRECRAWL_AUTH_FAILED', 502);
    }
    if (response.status === 429) throw new FirecrawlError('FIRECRAWL_RATE_LIMITED', 429);
    if (response.status >= 500) throw new FirecrawlError('FIRECRAWL_UPSTREAM_ERROR', 502);
    throw new FirecrawlError('FIRECRAWL_REQUEST_REJECTED', 400);
  }

  return body;
}

function normalizeSearchResults(body) {
  const results = Array.isArray(body?.data?.web) ? body.data.web : Array.isArray(body?.web) ? body.web : [];
  return results.slice(0, 5).map((item) => ({
    title: typeof item.title === 'string' ? item.title.slice(0, 300) : '',
    url: typeof item.url === 'string' ? item.url : '',
    description: typeof item.description === 'string' ? item.description.slice(0, 3000) : '',
    highlights: Array.isArray(item.highlights)
      ? item.highlights.filter((value) => typeof value === 'string').slice(0, 3).map((value) => value.slice(0, 2000))
      : [],
  })).filter((item) => item.url);
}

async function search(query, limit = 5) {
  const body = await request('/search', {
    query,
    limit: Math.min(Math.max(Number(limit) || 5, 1), 5),
    sources: [{ type: 'web' }],
    highlights: true,
  });
  return {
    results: normalizeSearchResults(body),
    creditsUsed: Number.isFinite(body?.creditsUsed) ? body.creditsUsed : null,
  };
}

function validatePublicHttpUrl(value) {
  if (typeof value !== 'string' || value.length > 2048) return false;
  let parsed;
  try {
    parsed = new URL(value);
  } catch {
    return false;
  }
  if (!['http:', 'https:'].includes(parsed.protocol)) return false;
  if (parsed.username || parsed.password) return false;
  const host = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (!host || host === 'localhost' || host.endsWith('.localhost') ||
      host.endsWith('.local') || host.endsWith('.internal') ||
      host === 'metadata.google.internal' || host === '169.254.169.254') return false;
  // Avoid IP-literal targets; callers should supply a public hostname.
  if (/^(\d{1,3}\.){3}\d{1,3}$/.test(host) || host.includes(':')) return false;
  return true;
}

async function scrape(url) {
  if (!validatePublicHttpUrl(url)) {
    throw new FirecrawlError('INVALID_PUBLIC_URL', 400);
  }
  const body = await request('/scrape', {
    url,
    formats: ['markdown'],
    onlyMainContent: true,
    maxAge: 86400000,
    lockdown: true,
  });
  const data = body?.data || body;
  const markdown = typeof data?.markdown === 'string' ? data.markdown.slice(0, 30000) : '';
  if (!markdown) throw new FirecrawlError('FIRECRAWL_EMPTY_CONTENT', 502);
  return {
    url: data?.metadata?.sourceURL || url,
    title: typeof data?.metadata?.title === 'string' ? data.metadata.title.slice(0, 300) : '',
    markdown,
    creditsUsed: Number.isFinite(body?.creditsUsed) ? body.creditsUsed : null,
  };
}

module.exports = {
  FirecrawlError,
  isConfigured,
  search,
  scrape,
  validatePublicHttpUrl,
};
