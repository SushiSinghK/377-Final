// Isolate browser tests from real API credits and user data.
const { createApp } = require('../index');
const { createStore } = require('../lib/store');
const { mkdtempSync, rmSync } = require('node:fs');
const { tmpdir } = require('node:os');
const { join } = require('node:path');
const dir = mkdtempSync(join(tmpdir(), 'dealscope-ui-'));
const server = createApp({ key: '', store: createStore({}, dir) }).listen(3377, '127.0.0.1');
process.on('SIGTERM', () => {
  server.close();
  rmSync(dir, { recursive: true, force: true });
  process.exit(0);
});
