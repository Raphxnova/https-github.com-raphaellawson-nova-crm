const test = require('node:test');
const assert = require('node:assert/strict');
const jwt = require('jsonwebtoken');
// The harness must load before models or the app: it sets up the environment.
const {
  startServer,
  stopServer,
  request,
  registerUser,
  loginUser,
  models,
} = require('./harness');

const { User } = models;

let server;
let baseUrl;

test.before(async () => {
  ({ server, baseUrl } = await startServer());
});

test.after(async () => {
  await stopServer(server);
});

test('health endpoint reports the API is running', async () => {
  const res = await request(baseUrl, '/api/health');
  assert.equal(res.status, 200);
  assert.equal(res.body.status, 'OK');
});

test('registration creates a user, normalises the email and never returns the hash', async () => {
  const res = await registerUser(baseUrl, '  Ada@Example.com ');
  assert.equal(res.status, 201);
  assert.equal(res.body.user.email, 'ada@example.com');
  assert.equal(res.body.user.password, undefined);
  assert.equal(typeof res.body.user.id, 'number');
});

test('a duplicate registration is rejected with 409', async () => {
  const res = await registerUser(baseUrl, 'ADA@example.com');
  assert.equal(res.status, 409);
  assert.equal(res.body.error, 'User already exists');
});

test('registration rejects a short password and a malformed email', async () => {
  const shortPassword = await registerUser(baseUrl, 'short@example.com', '123456789');
  assert.equal(shortPassword.status, 400);

  const badEmail = await registerUser(baseUrl, 'not-an-email');
  assert.equal(badEmail.status, 400);
});

test('passwords are stored as scrypt hashes and never in plain text', async () => {
  const user = await User.findOne({ where: { email: 'ada@example.com' } });
  assert.ok(user);
  assert.match(user.password, /^scrypt:[a-f0-9]{32}:[a-f0-9]{128}$/);
  assert.ok(!user.password.includes('correct-horse-battery-staple'));
});

test('login returns a one-hour HS256 token carrying the user id', async () => {
  const res = await loginUser(baseUrl, 'ada@example.com');
  assert.equal(res.status, 200);
  assert.equal(typeof res.body.token, 'string');

  const decoded = jwt.verify(res.body.token, process.env.JWT_SECRET, {
    algorithms: ['HS256'],
  });

  assert.equal(typeof decoded.id, 'number');
  assert.equal(decoded.email, 'ada@example.com');
  assert.equal(decoded.exp - decoded.iat, 3600);
});

test('login with the wrong password is rejected', async () => {
  const res = await loginUser(baseUrl, 'ada@example.com', 'definitely-wrong-password');
  assert.equal(res.status, 401);
});

test('protected routes reject a missing or malformed token', async () => {
  const missing = await request(baseUrl, '/api/contacts');
  assert.equal(missing.status, 401);
  assert.equal(missing.body.error, 'No token provided');

  const malformed = await request(baseUrl, '/api/contacts', {
    token: 'not-a-real-token',
  });
  assert.equal(malformed.status, 401);
  assert.equal(malformed.body.error, 'Invalid token');
});
