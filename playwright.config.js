const { defineConfig } = require('@playwright/test');
module.exports = defineConfig({
  testDir: './e2e',
  timeout: 20000,
  workers: 1,
  reporter: 'list',
  use: {
    baseURL: 'http://127.0.0.1:3377',
    browserName: 'chromium',
    channel: 'chrome',
    viewport: { width: 1440, height: 970 },
  },
  webServer: {
    command: 'node e2e/server.js',
    url: 'http://127.0.0.1:3377',
    reuseExistingServer: false,
    timeout: 12000,
  },
});
