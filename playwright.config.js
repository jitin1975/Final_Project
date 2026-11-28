// @ts-check
const { defineConfig, devices } = require('@playwright/test');
require('dotenv').config({ path: '.env.test' });

// Test-only settings. The API server is started against a separate test database.
const TEST_DATABASE_URL =
  process.env.TEST_DATABASE_URL || 'postgres://postgres:postgres@localhost:5432/taskdb_test';
const JWT_SECRET = process.env.JWT_SECRET || 'test-secret';
process.env.TEST_DATABASE_URL = TEST_DATABASE_URL;
process.env.JWT_SECRET = JWT_SECRET;

const API_URL = 'http://localhost:5001';
const WEB_URL = 'http://localhost:5173';

module.exports = defineConfig({
  testDir: './tests',
  globalSetup: require.resolve('./tests/helpers/global-setup.js'),
  fullyParallel: true,
  retries: 0,
  workers: process.env.CI ? 2 : 4,
  timeout: 30_000,
  expect: { timeout: 7_000 },
  reporter: [
    ['list'],
    ['html', { open: 'never', outputFolder: 'playwright-report' }],
    ['json', { outputFile: 'test-results/results.json' }],
  ],
  use: {
    baseURL: WEB_URL,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    video: 'retain-on-failure',
  },
  projects: [
    // API-level tests (bypass + authorization) - no browser needed.
    { name: 'api', testDir: './tests/api', use: { baseURL: API_URL } },
    // Disruptive DB-connection-loss test: run alone, after everything else (see package.json).
    {
      name: 'resilience',
      testDir: './tests/resilience',
      use: { baseURL: API_URL },
      dependencies: ['api', 'chromium'],
    },
    // Browser end-to-end tests, cross-browser.
    { name: 'chromium', testDir: './tests/e2e', use: { ...devices['Desktop Chrome'] } },
    {
      name: 'chrome',
      testDir: './tests/e2e',
      use: { ...devices['Desktop Chrome'], channel: 'chrome' },
    },
    { name: 'firefox', testDir: './tests/e2e', use: { ...devices['Desktop Firefox'] } },
    { name: 'webkit', testDir: './tests/e2e', use: { ...devices['Desktop Safari'] } },
  ],
  webServer: [
    {
      command: 'npm --prefix server start',
      url: `${API_URL}/api/health`,
      reuseExistingServer: false,
      timeout: 60_000,
      env: { PORT: '5001', DATABASE_URL: TEST_DATABASE_URL, JWT_SECRET },
    },
    {
      command: 'npm --prefix client run dev',
      url: WEB_URL,
      reuseExistingServer: false,
      timeout: 60_000,
      env: { API_PORT: '5001' },
    },
  ],
});
