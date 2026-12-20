const fs = require('node:fs');
const path = require('node:path');
const { createClient } = require('@supabase/supabase-js');

function createStore(env = process.env, folder = path.join(__dirname, '../.data')) {
  if (env.SUPABASE_URL && env.SUPABASE_KEY) {
    // Each request carries only the session digest, never the browser cookie.
    const table = (owner) =>
      createClient(env.SUPABASE_URL, env.SUPABASE_KEY, {
        auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
        global: { headers: { 'X-DealScope-Owner': owner } },
      }).from('dealscope_deals');
    async function run(query) {
      const { data, error } = await query;
      if (error)
        throw Object.assign(
          new Error('Supabase could not access saved deals. Check the schema and server key.'),
          { status: 503 }
        );
      return data;
    }
    return {
      mode: 'Supabase',
      list: (owner) =>
        run(
          table(owner).select('deal').eq('owner', owner).order('updated_at', { ascending: false })
        ).then((rows) => rows.map((r) => r.deal)),
      save: (owner, deal) =>
        run(
          table(owner).upsert(
            { owner, zpid: deal.home.id, deal, updated_at: deal.updatedAt },
            { onConflict: 'owner,zpid' }
          )
        ),
      remove: (owner, id) => run(table(owner).delete().eq('owner', owner).eq('zpid', id)),
    };
  }
  // Local development only. Never silently write to a serverless temporary disk.
  if (env.VERCEL || env.SUPABASE_URL || env.SUPABASE_KEY) {
    const unavailable = () => {
      throw Object.assign(new Error('Saving needs a configured Supabase database.'), {
        status: 503,
      });
    };
    return { mode: 'Unavailable', list: unavailable, save: unavailable, remove: unavailable };
  }
  const filename = (owner) => path.join(folder, owner + '.json');
  function list(owner) {
    try {
      return JSON.parse(fs.readFileSync(filename(owner), 'utf8'));
    } catch (e) {
      if (e.code === 'ENOENT') return [];
      throw e;
    }
  }
  function update(owner, id, deal) {
    fs.mkdirSync(folder, { recursive: true, mode: 0o700 });
    const rows = list(owner).filter((d) => d.home.id !== id);
    if (deal) rows.unshift(deal);
    const file = filename(owner);
    fs.writeFileSync(file + '.tmp', JSON.stringify(rows), { mode: 0o600 });
    fs.renameSync(file + '.tmp', file);
  }
  return {
    mode: 'Local',
    list,
    save: (owner, deal) => update(owner, deal.home.id, deal),
    remove: update,
  };
}
module.exports = { createStore };
