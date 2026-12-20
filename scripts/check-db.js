// A temporary, random session exercises the real Express -> Supabase path.
const assert = require('node:assert/strict');
const { once } = require('node:events');
const { createApp } = require('../index');
const { createStore } = require('../lib/store');
async function check() {
  const store = createStore();
  assert.equal(store.mode, 'Supabase', 'Set SUPABASE_URL and SUPABASE_KEY first.');
  const server = createApp({ store, key: '' }).listen(0, '127.0.0.1');
  await once(server, 'listening');
  const base = 'http://127.0.0.1:' + server.address().port + '/api/';
  let cookie, id;
  async function request(path, method = 'GET', body, session = cookie) {
    const response = await fetch(base + path, {
      method,
      headers: { cookie: session || '', 'content-type': 'application/json' },
      body: JSON.stringify(body),
    });
    if (!response.ok)
      throw Error(
        'Database check failed at ' + method + ' ' + path + ' (HTTP ' + response.status + ').'
      );
    if (!cookie && path === 'deals') cookie = response.headers.get('set-cookie').split(';')[0];
    return response.status === 204 ? null : response.json();
  }
  try {
    const { listings } = await request('properties');
    assert.deepEqual(await request('deals'), []);
    const deal = { ...listings[0], strategy: 'Rental', note: 'DealScope smoke test' };
    id = deal.home.id;
    await request('deals', 'POST', deal);
    assert.equal((await request('deals'))[0].note, deal.note);
    assert.deepEqual(await request('deals', 'GET', undefined, ''), []);
    await request('deals', 'POST', { ...deal, note: 'updated' });
    const rows = await request('deals');
    assert.equal(rows.length, 1);
    assert.equal(rows[0].note, 'updated');
    await request('deals/' + id, 'DELETE');
    assert.deepEqual(await request('deals'), []);
    id = null;
    console.log('Supabase passed create, read, isolation, update and delete checks.');
  } finally {
    try {
      if (id) await request('deals/' + id, 'DELETE');
    } finally {
      server.close();
    }
  }
}
check().catch((e) => {
  console.error(e.message);
  process.exitCode = 1;
});
