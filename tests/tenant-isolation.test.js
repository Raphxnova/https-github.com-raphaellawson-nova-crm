// Tenant isolation: the release gate named by both open draft PRs.
// Two separate accounts, one workspace each. Everything below asserts that
// user B cannot reach user A's rows even when B knows the numeric id.

const test = require('node:test');
const assert = require('node:assert/strict');
const {
  startServer,
  stopServer,
  request,
  registerUser,
  loginUser,
} = require('./harness');

let server;
let baseUrl;
let aliceToken;
let bobToken;
let aliceContactId;
let aliceDealId;

test.before(async () => {
  ({ server, baseUrl } = await startServer());

  await registerUser(baseUrl, 'alice@example.com');
  await registerUser(baseUrl, 'bob@example.com');

  aliceToken = (await loginUser(baseUrl, 'alice@example.com')).body.token;
  bobToken = (await loginUser(baseUrl, 'bob@example.com')).body.token;

  const contact = await request(baseUrl, '/api/contacts', {
    method: 'POST',
    token: aliceToken,
    body: {
      firstName: 'Ada',
      lastName: 'Lovelace',
      email: 'ada@acme.test',
      company: 'Acme',
    },
  });
  assert.equal(contact.status, 201);
  aliceContactId = contact.body.contact.id;

  const deal = await request(baseUrl, '/api/deals', {
    method: 'POST',
    token: aliceToken,
    body: {
      title: 'Acme renewal',
      value: 1200,
      stage: 'proposal',
      contactId: aliceContactId,
    },
  });
  assert.equal(deal.status, 201);
  aliceDealId = deal.body.deal.id;
});

test.after(async () => {
  await stopServer(server);
});

test('each workspace only lists its own contacts and deals', async () => {
  const bobContacts = await request(baseUrl, '/api/contacts', { token: bobToken });
  assert.equal(bobContacts.status, 200);
  assert.deepEqual(bobContacts.body.contacts, []);

  const bobDeals = await request(baseUrl, '/api/deals', { token: bobToken });
  assert.equal(bobDeals.status, 200);
  assert.deepEqual(bobDeals.body.deals, []);

  const aliceContacts = await request(baseUrl, '/api/contacts', { token: aliceToken });
  assert.equal(aliceContacts.body.contacts.length, 1);
  assert.equal(aliceContacts.body.contacts[0].email, 'ada@acme.test');
});

test('another user cannot read, update or delete a contact by guessing its id', async () => {
  const read = await request(baseUrl, `/api/contacts/${aliceContactId}`, {
    token: bobToken,
  });
  assert.equal(read.status, 404);

  const update = await request(baseUrl, `/api/contacts/${aliceContactId}`, {
    method: 'PUT',
    token: bobToken,
    body: { company: 'Hijacked Inc' },
  });
  assert.equal(update.status, 404);

  const remove = await request(baseUrl, `/api/contacts/${aliceContactId}`, {
    method: 'DELETE',
    token: bobToken,
  });
  assert.equal(remove.status, 404);

  const stillThere = await request(baseUrl, `/api/contacts/${aliceContactId}`, {
    token: aliceToken,
  });
  assert.equal(stillThere.status, 200);
  assert.equal(stillThere.body.contact.company, 'Acme');
});

test('another user cannot read, update or delete a deal by guessing its id', async () => {
  const read = await request(baseUrl, `/api/deals/${aliceDealId}`, {
    token: bobToken,
  });
  assert.equal(read.status, 404);

  const update = await request(baseUrl, `/api/deals/${aliceDealId}`, {
    method: 'PUT',
    token: bobToken,
    body: { stage: 'won' },
  });
  assert.equal(update.status, 404);

  const remove = await request(baseUrl, `/api/deals/${aliceDealId}`, {
    method: 'DELETE',
    token: bobToken,
  });
  assert.equal(remove.status, 404);

  const stillThere = await request(baseUrl, `/api/deals/${aliceDealId}`, {
    token: aliceToken,
  });
  assert.equal(stillThere.status, 200);
  assert.equal(Number(stillThere.body.deal.value), 1200);
  assert.equal(stillThere.body.deal.stage, 'proposal');
});

test('a deal cannot be attached to a contact from another workspace', async () => {
  const res = await request(baseUrl, '/api/deals', {
    method: 'POST',
    token: bobToken,
    body: { title: 'Stolen deal', value: 500, contactId: aliceContactId },
  });
  assert.equal(res.status, 400);
  assert.equal(res.body.error, 'Contact not found in your workspace');
});
