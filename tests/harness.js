// Shared harness for the Nova CRM API tests.
//
// Node's test runner loads each *.test.js file in its own process, so the
// environment is prepared here before anything under src/ is required.
// src/index.js refuses to load without a 32+ character JWT_SECRET, and
// src/config/database.js always uses the Postgres dialect, so these tests need
// a real Postgres database.
//
// Import this module FIRST in a test file: the environment must be set before
// src/models or src/index are loaded, because the Sequelize instance is built
// at require time.

const TEST_JWT_SECRET = 'test-only-jwt-secret-value-32-chars-min';

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = process.env.JWT_SECRET || TEST_JWT_SECRET;
process.env.DATABASE_URL =
  process.env.DATABASE_URL ||
  'postgres://postgres:postgres@127.0.0.1:5432/nova_crm_test';

const app = require('../src/index');
const sequelize = require('../src/config/database');
const models = require('../src/models');

const DEFAULT_PASSWORD = 'correct-horse-battery-staple';

async function startServer() {
  await sequelize.authenticate();

  // Start from a clean slate. Dropping the schema also clears the Postgres
  // enum type Sequelize creates for Deal.stage, which survives table drops and
  // would otherwise collide on the next test run.
  await sequelize.query('DROP SCHEMA IF EXISTS public CASCADE; CREATE SCHEMA public;');
  await sequelize.sync();

  const server = app.listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));

  return { server, baseUrl: `http://127.0.0.1:${server.address().port}` };
}

async function stopServer(server) {
  // Guard against a failed startServer() so the original error is what surfaces.
  if (server) await new Promise((resolve) => server.close(resolve));
  await sequelize.close();
}

async function request(baseUrl, path, { method = 'GET', token, body } = {}) {
  const headers = {};
  if (token) headers.authorization = `Bearer ${token}`;
  if (body !== undefined) headers['content-type'] = 'application/json';

  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });

  const text = await res.text();
  let json = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = null;
  }

  return { status: res.status, body: json };
}

function registerUser(baseUrl, email, password = DEFAULT_PASSWORD) {
  return request(baseUrl, '/api/auth/register', {
    method: 'POST',
    body: { email, password, firstName: 'Test', lastName: 'User' },
  });
}

function loginUser(baseUrl, email, password = DEFAULT_PASSWORD) {
  return request(baseUrl, '/api/auth/login', {
    method: 'POST',
    body: { email, password },
  });
}

module.exports = {
  DEFAULT_PASSWORD,
  startServer,
  stopServer,
  request,
  registerUser,
  loginUser,
  models,
  sequelize,
};
