import { defineConfig } from '@playwright/test';
import { existsSync } from 'node:fs';

const local = '/opt/pw-browsers/chromium';

export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  timeout: 15_000,
  forbidOnly: !!process.env['CI'],
  use: {
    baseURL: 'http://localhost:4300/proxima-toma/',
    actionTimeout: 4_000,
    // Solo la prueba sin conexión usa el service worker
    serviceWorkers: 'block',
    locale: 'es-ES',
    timezoneId: 'Europe/Madrid',
    viewport: { width: 390, height: 844 },
    launchOptions: existsSync(local) ? { executablePath: local } : {},
  },
  webServer: {
    command: 'npm run build && npm run servir',
    url: 'http://localhost:4300/proxima-toma/',
    reuseExistingServer: false,
    timeout: 180_000,
  },
});
