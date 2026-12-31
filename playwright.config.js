import { defineConfig } from '@playwright/test';

// Two copies of this repo can run their tests at the same time, each with a port of its own: TEST_PORT.
const PORT = process.env.TEST_PORT || '5321';

export default defineConfig({
  testDir: 'tests',
  // Chrome from this computer (GitHub has it too), so nothing is downloaded.
  use: { channel: 'chrome', baseURL: `http://127.0.0.1:${PORT}` },
  webServer: { command: 'node scripts/serve.js', env: { PORT }, url: `http://127.0.0.1:${PORT}` },
});
