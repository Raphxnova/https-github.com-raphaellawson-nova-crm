const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const sequelize = require('./config/database');
require('dotenv').config();

if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) {
  throw new Error('JWT_SECRET must be configured with at least 32 characters before starting the API.');
}

const app = express();
const allowedOrigins = (process.env.CORS_ORIGIN || '')
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);

if (process.env.NODE_ENV === 'production' && allowedOrigins.length === 0) {
  throw new Error('CORS_ORIGIN must be set in production before starting the API.');
}
if (process.env.NODE_ENV === 'production') app.set('trust proxy', 1);
app.disable('x-powered-by');
app.use(helmet());
app.use(rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 200,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { error: 'Too many requests. Please try again later.' },
}));
app.use(cors({
  origin(origin, callback) {
    if (!origin || allowedOrigins.includes(origin)) return callback(null, true);
    return callback(new Error('Origin is not allowed by CORS'));
  },
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
}));
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true, limit: '1mb' }));

const authRoutes = require('./routes/auth');
const contactRoutes = require('./routes/contacts');
const dealRoutes = require('./routes/deals');
const agentRoutes = require('./routes/agents');
const researchRoutes = require('./routes/research');
app.use('/api/auth', authRoutes);
app.use('/api/contacts', contactRoutes);
app.use('/api/deals', dealRoutes);
app.use('/api/agents', agentRoutes);
app.use('/api/research', researchRoutes);
app.get('/api/health', (_req, res) => res.json({ status: 'OK', message: 'Nova CRM API is running' }));

app.use((err, _req, res, _next) => {
  if (err?.name === 'FirecrawlError') {
    return res.status(err.status || 502).json({ error: 'Research provider request failed', code: err.code || 'FIRECRAWL_REQUEST_FAILED' });
  }
  if (err.message === 'Origin is not allowed by CORS') {
    return res.status(403).json({ error: 'Origin is not allowed' });
  }
  if (err.type === 'entity.too.large') {
    return res.status(413).json({ error: 'Request body is too large' });
  }
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'Invalid request body' });
  }
  console.error('API request failed:', err.message);
  return res.status(500).json({ error: 'Internal server error' });
});

const PORT = Number(process.env.PORT || 4000);
async function start() {
  await sequelize.authenticate();

  // Production schema changes are applied explicitly with `npm run db:migrate`.
  // Sync remains available only for local development and isolated test setup.
  if (process.env.NODE_ENV === 'development' || process.env.NODE_ENV === 'test') {
    await sequelize.sync({ alter: process.env.NODE_ENV === 'development' });
  }

  app.listen(PORT, () => console.log(`Nova CRM API listening on port ${PORT}`));
}

if (require.main === module) {
  start().catch((error) => {
    console.error('Failed to start Nova CRM API:', error.message);
    process.exit(1);
  });
}

module.exports = app;
