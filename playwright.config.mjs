import { defineConfig, devices } from '@playwright/test';

const launchOptions = process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {};
export default defineConfig({
  testDir: './tests',
  globalSetup: './tests/setup.mjs',
  workers: 1,
  reporter: 'list',
  use: {
    baseURL: 'https://localhost:39314',
    ignoreHTTPSErrors: true, // Only for the dynamically generated local test certificate.
  },
  projects: [
    { name: 'Desktop Chromium', use: { browserName: 'chromium', viewport: { width: 1440, height: 900 }, launchOptions } },
    { name: 'Kleines Handy', use: { ...devices['Pixel 5'], viewport: { width: 320, height: 680 }, deviceScaleFactor: 1, launchOptions } },
    { name: 'iPhone WebKit', use: { ...devices['iPhone 13'], defaultBrowserType: 'webkit', browserName: 'webkit', deviceScaleFactor: 1 } },
  ],
});
