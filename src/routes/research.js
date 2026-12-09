const express = require('express');
const rateLimit = require('express-rate-limit');
const authMiddleware = require('../middleware/auth');
const firecrawl = require('../services/firecrawl');

const router = express.Router();
const asyncHandler = (handler) => (req, res, next) => {
  Promise.resolve(handler(req, res, next)).catch(next);
};
const userRateLimit = rateLimit({
  windowMs: 60 * 1000,
  limit: 10,
  keyGenerator: (req) => String(req.user?.id || req.ip),
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { error: 'Research rate limit reached. Try again shortly.' },
});

router.use(authMiddleware);
router.use(userRateLimit);

router.get('/status', (_req, res) => {
  return res.json({
    provider: 'firecrawl',
    configured: firecrawl.isConfigured(),
    connectivity: firecrawl.isConfigured() ? 'configured_not_tested' : 'not_configured',
    capabilities: ['web_search', 'website_scrape'],
  });
});

router.post('/search', asyncHandler(async (req, res) => {
  const query = typeof req.body?.query === 'string' ? req.body.query.trim() : '';
  if (query.length < 2 || query.length > 500) {
    return res.status(400).json({ error: 'Query must be 2–500 characters.' });
  }
  const result = await firecrawl.search(query, 5);
  return res.json({ provider: 'firecrawl', query, ...result });
}));

router.post('/scrape', asyncHandler(async (req, res) => {
  const url = typeof req.body?.url === 'string' ? req.body.url.trim() : '';
  const result = await firecrawl.scrape(url);
  return res.json({ provider: 'firecrawl', ...result });
}));

module.exports = router;
