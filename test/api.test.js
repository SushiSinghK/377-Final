const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { once } = require('node:events');
const { mkdtempSync, rmSync } = require('node:fs');
const { tmpdir } = require('node:os');
const { join } = require('node:path');
const { createApp } = require('../index');
const { createStore } = require('../lib/store');
const { provider } = require('../lib/listings');
const dir = mkdtempSync(join(tmpdir(), 'dealscope-test-'));
let server, base;
const calls = [];
const mock = provider('test-only', async (url, init) => {
  calls.push({ url, init });
  const row = {
    zpid: '1234',
    price: 270000,
    address: { streetAddress: 'Test St', city: 'Baltimore' },
    beds: 3,
    taxHistory: [{ year: 2025, taxPaid: 3500 }],
  };
  const data = url.endsWith('search')
    ? [row]
    : url.endsWith('zestimate')
      ? { rent_zestimate: 1750, zestimate: 275000 }
      : row;
  return Response.json({ data });
});
before(async () => {
  server = createApp({ store: createStore({}, dir), source: mock, key: 'test-only' }).listen(
    0,
    '127.0.0.1'
  );
  await once(server, 'listening');
  base = 'http://127.0.0.1:' + server.address().port + '/api/';
});
after(() => {
  server?.close();
  rmSync(dir, { recursive: true, force: true });
});
const post = (path, body, cookie = '') =>
  fetch(base + path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', cookie },
    body: JSON.stringify(body),
  });
test('Snapshot matches the API assignment and contains no credentials', async () => {
  const response = await fetch(base + 'properties');
  const data = await response.json();
  assert.deepEqual(
    data.listings.map((d) => d.home.price),
    [285000, 295000, 207500]
  );
  assert.equal(data.listings[0].home.rent, 1772);
  assert.doesNotMatch(JSON.stringify(data), /test-only|ZILLAPI_KEY|SUPABASE_KEY/);
});
test('Saving, updating and removing are scoped to one anonymous browser', async () => {
  const first = await fetch(base + 'deals');
  const cookie = first.headers.get('set-cookie').split(';')[0];
  const list = () => fetch(base + 'deals', { headers: { cookie } }).then((r) => r.json());
  assert.match(first.headers.get('set-cookie'), /HttpOnly/);
  const { listings } = await (await fetch(base + 'properties')).json();
  const data = {
    ...listings[0],
    strategy: 'Rental',
    note: 'check roof',
    results: { cashFlow: 1234567 },
  };
  const written = await post('deals', data, cookie);
  assert.equal(written.status, 201);
  assert.equal((await list())[0].results.cashFlow, listings[0].results.cashFlow);
  assert.deepEqual(await (await fetch(base + 'deals')).json(), []);
  const path = base + 'deals/' + data.home.id;
  await fetch(path, { method: 'DELETE' });
  assert.equal((await list()).length, 1);
  await post('deals', { ...data, note: 'roof quoted' }, cookie);
  const rows = await list();
  assert.equal(rows.length, 1);
  assert.equal(rows[0].note, 'roof quoted');
  assert.equal((await fetch(path, { method: 'DELETE', headers: { cookie } })).status, 204);
  assert.deepEqual(await list(), []);
});
test('Invalid input is rejected before a database or provider call', async () => {
  for (const route of ['analyze', 'search', 'deals'])
    assert.equal((await post(route, {})).status, 400);
  assert.equal((await fetch(base + 'properties/not-an-id')).status, 400);
  assert.equal((await fetch(base + 'deals', { method: 'POST', body: 'text' })).status, 415);
  assert.equal(
    (
      await fetch(base + 'analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: '{',
      })
    ).status,
    400
  );
});
test('Provider receives a bounded search and repeated calls hit the cache', async () => {
  const filter = { market: 'Baltimore, MD', beds: 2, min: 50000, max: 500000 };
  const rows = await (await post('search', filter)).json();
  assert.equal(rows.listings[0].home.id, '1234');
  await post('search', filter);
  assert.equal(calls.length, 1);
  assert.equal(calls[0].init.headers.Authorization, 'Bearer test-only');
  const body = JSON.parse(calls[0].init.body);
  assert.equal(body.filters.bbox.west, -76.72);
  assert.equal(body.maxItems, 3);
  assert.equal(body.filters.beds.min, 2);
});
test('Detail merges valuation and property tax fields', async () => {
  const { home } = await (await fetch(base + 'properties/1234')).json();
  assert.equal(home.rent, 1750);
  assert.equal(home.value, 275000);
  assert.equal(home.history[0].paid, 3500);
});
test('Missing configuration and upstream errors are explicit', async () => {
  assert.throws(
    () => createStore({ VERCEL: '1' }).list('abc'),
    (e) => e.status === 503
  );
  await assert.rejects(provider('').detail('123'), (e) => e.status === 503);
  await assert.rejects(
    provider('dummy', async () => new Response('private', { status: 402 })).detail('123'),
    /credits/
  );
});
