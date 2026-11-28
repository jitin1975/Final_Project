// Shared test data builders and Playwright fixtures.
const base = require('@playwright/test');
const { expect } = base;

const API = 'http://localhost:5001/api';
let counter = 0;

/** Returns a brand-new user (unique email) so tests never collide. */
function uniqueUser(prefix = 'user') {
  counter += 1;
  const id = `${Date.now()}${process.pid}${counter}${Math.floor(Math.random() * 1000)}`;
  return { name: `Test ${prefix}`, email: `${prefix}.${id}@example.com`, password: 'Passw0rd!' };
}

/** Local date as YYYY-MM-DD, shifted by `days`. */
function isoDate(days = 0) {
  const d = new Date();
  d.setDate(d.getDate() + days);
  const local = new Date(d.getTime() - d.getTimezoneOffset() * 60000);
  return local.toISOString().slice(0, 10);
}

async function registerViaApi(request, user = uniqueUser()) {
  const res = await request.post(`${API}/auth/register`, { data: user });
  expect(res.status(), await res.text()).toBe(201);
  const body = await res.json();
  return { ...user, id: body.user.id, token: body.token };
}

async function createTaskViaApi(request, token, task) {
  const res = await request.post(`${API}/tasks`, {
    data: { priority: 'medium', status: 'todo', ...task },
    headers: { Authorization: `Bearer ${token}` },
  });
  expect(res.status(), await res.text()).toBe(201);
  return (await res.json()).task;
}

/** Puts a session (token + user) into the browser's localStorage, like a real login would. */
async function setSession(page, { token, id, name, email }) {
  await page.goto('/login');
  await page.evaluate(
    ([t, u]) => {
      localStorage.setItem('token', t);
      localStorage.setItem('user', JSON.stringify(u));
    },
    [token, { id, name, email }]
  );
}

async function fillRegisterForm(page, { name, email, password, confirmPassword }) {
  await page.getByLabel('Full name').fill(name);
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.getByLabel('Confirm password').fill(confirmPassword ?? password);
}

async function login(page, { email, password }) {
  await page.goto('/login');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill(password);
  await page.getByRole('button', { name: 'Log in' }).click();
  await expect(page.getByRole('heading', { name: 'My tasks' })).toBeVisible();
}

const test = base.test.extend({
  /**
   * Wraps the normal page: records JavaScript errors and React warnings printed to the
   * browser console, and fails the test if any appear. Expected HTTP 4xx/5xx and
   * simulated network failures ("Failed to load resource") are ignored.
   */
  page: async ({ page }, use) => {
    const clientErrors = [];
    page.on('pageerror', (err) => clientErrors.push(`pageerror: ${err.message}`));
    page.on('console', (msg) => {
      if (msg.type() !== 'error') return;
      const text = msg.text();
      if (/Failed to load resource|net::ERR_|NetworkError|Load failed/i.test(text)) return;
      clientErrors.push(`console.error: ${text.slice(0, 200)}`);
    });
    await use(page);
    expect(clientErrors, 'browser reported client-side errors').toEqual([]);
  },
  /** A user that already exists in the database. */
  user: async ({ request }, use) => {
    await use(await registerViaApi(request));
  },
  /** A page that is already logged in as `user` and showing the dashboard. */
  authPage: async ({ page, user }, use) => {
    await setSession(page, user);
    await page.goto('/');
    await expect(page.getByRole('heading', { name: 'My tasks' })).toBeVisible();
    await use(page);
  },
});

module.exports = {
  test,
  expect,
  API,
  uniqueUser,
  isoDate,
  registerViaApi,
  createTaskViaApi,
  setSession,
  fillRegisterForm,
  login,
};
