const express = require('express');
const bodyParser = require('body-parser');
const { randomBytes, createHash } = require('node:crypto');
const { rateLimit } = require('express-rate-limit');
const { createStore } = require('./lib/store');
const { areas, provider, validId, validHome, photo } = require('./lib/listings');
const { defaults, limits, strategies, invalid, analyze } = require('./lib/analysis');
const snapshot = require('./lib/baltimore.json');
require('dotenv').config({ quiet: true });

function summarize(home) {
  const inputs = defaults(home);
  return { home, inputs, results: analyze(inputs) };
}

function readDeal({ home, inputs, strategy, note = '' }) {
  if (
    !validHome(home) ||
    typeof home.id !== 'string' ||
    !strategies.includes(strategy) ||
    typeof note !== 'string' ||
    note.length > 2000 ||
    !Array.isArray(home.photos) ||
    !home.photos.every(photo) ||
    home.photos.length > 8 ||
    !Array.isArray(home.history) ||
    home.history.length > 6
  )
    invalid('Check the listing, strategy and note.');
  const clean = {};
  for (const key of ['id', 'street', 'city', 'state', 'zip', 'type', 'asOf', 'status', 'broker']) {
    if (typeof home[key] !== 'string' || home[key].length > 150) invalid('Invalid listing text.');
    clean[key] = home[key];
  }
  for (const key of [
    'price',
    'beds',
    'baths',
    'area',
    'built',
    'lat',
    'lng',
    'value',
    'rent',
    'taxAnnual',
  ]) {
    if (home[key] !== null && !Number.isFinite(home[key])) invalid('Invalid property number.');
    clean[key] = home[key];
  }
  clean.photos = home.photos;
  clean.history = home.history.map((t) => {
    if (!Number.isInteger(t?.year) || !Number.isFinite(t.paid)) invalid('Invalid tax history.');
    return { year: t.year, paid: t.paid };
  });
  const results = analyze(inputs);
  return {
    home: clean,
    strategy,
    note,
    inputs: Object.fromEntries(Object.keys(limits).map((k) => [k, inputs[k]])),
    results,
    updatedAt: new Date().toISOString(),
  };
}

function createApp({
  store = createStore(),
  key = process.env.ZILLAPI_KEY,
  source = provider(key),
} = {}) {
  const app = express();
  app.disable('x-powered-by');
  if (process.env.VERCEL) app.set('trust proxy', 1);
  app.use(express.static(__dirname + '/public'));
  app.use(
    '/api',
    (req, res, next) => {
      res.set('Cache-Control', 'private, no-store');
      if (req.method === 'POST' && !req.is('application/json'))
        return res.status(415).json({ message: 'Send JSON.' });
      if (req.get('Sec-Fetch-Site') === 'cross-site')
        return res.status(403).json({ message: 'Use DealScope directly.' });
      next();
    },
    bodyParser.json({ limit: '32kb' })
  );
  const throttle = rateLimit({
    windowMs: 600000,
    limit: 6,
    standardHeaders: true,
    legacyHeaders: false,
    message: { message: 'Live request limit reached. Please wait ten minutes.' },
  });
  app.get('/api/properties', (req, res) =>
    res.json({
      listings: snapshot.map(summarize),
      markets: Object.keys(areas),
      live: Boolean(key),
      storage: store.mode,
      limits,
    })
  );
  app.post('/api/search', throttle, async (req, res) => {
    const homes = await source.search(req.body);
    res.json({ listings: homes.map(summarize) });
  });
  app.get('/api/properties/:id', throttle, async (req, res) => {
    res.json(summarize(await source.detail(req.params.id)));
  });
  app.post('/api/analyze', (req, res) => res.json(analyze(req.body)));
  app.use('/api/deals', (req, res, next) => {
    let token = req.headers.cookie?.match(/(?:^|;\s*)dealscope=([a-f0-9]{64})(?:;|$)/)?.[1];
    if (!token) {
      token = randomBytes(32).toString('hex');
      res.cookie('dealscope', token, {
        httpOnly: true,
        sameSite: 'lax',
        secure: !!process.env.VERCEL,
        maxAge: 86400000 * 180,
      });
    }
    req.owner = createHash('sha256').update(token).digest('hex');
    next();
  });
  app.get('/api/deals', async (req, res) => res.json(await store.list(req.owner)));
  app.post('/api/deals', async (req, res) => {
    const deal = readDeal(req.body || {});
    await store.save(req.owner, deal);
    res.status(201).json(deal);
  });
  app.delete('/api/deals/:id', async (req, res) => {
    if (!validId(req.params.id)) invalid('Use a numeric Zillow property ID.');
    await store.remove(req.owner, req.params.id);
    res.sendStatus(204);
  });
  app.use('/api', (req, res) => res.status(404).json({ message: 'Unknown endpoint.' }));
  app.use((err, req, res, next) => {
    const code = err.status || 500;
    const message =
      err.type === 'entity.parse.failed'
        ? 'Malformed JSON.'
        : code === 413
          ? 'Request is too large.'
          : [400, 502, 503].includes(code)
            ? err.message
            : 'Could not complete this request.';
    res.status(code).json({ message });
  });
  return app;
}
const app = createApp();
module.exports = app;
module.exports.createApp = createApp;
if (require.main === module) {
  const port = process.env.PORT || 3000;
  const server = app.listen(port, process.env.HOST || '127.0.0.1');
  server.on('listening', () => console.log('DealScope is running at http://localhost:' + port));
}
