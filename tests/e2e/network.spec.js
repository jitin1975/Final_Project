// Network failure handling: Playwright route interception and offline mode simulate
// dropped connections, server errors and slow responses.
const { test, expect, createTaskViaApi, setSession } = require('../helpers/fixtures');
const { db } = require('../helpers/db');

const NETWORK_MSG =
  'Network error: unable to reach the server. Check your connection and try again.';
const SERVER_MSG = 'Server error. Please try again later.';

test('TC-NET-01 login request fails (connection dropped): error shown, user stays on login', async ({
  page,
  user,
}) => {
  await page.route('**/api/auth/login', (route) => route.abort('connectionrefused'));
  await page.goto('/login');
  await page.getByLabel('Email').fill(user.email);
  await page.getByLabel('Password').fill(user.password);
  await page.getByRole('button', { name: 'Log in' }).click();
  await expect(page.getByTestId('form-error')).toHaveText(NETWORK_MSG);
  await expect(page).toHaveURL('/login');
  await expect(page.getByLabel('Email')).toHaveValue(user.email);
  expect(await page.evaluate(() => localStorage.getItem('token'))).toBeNull();
});

test('TC-NET-02 browser goes offline while creating a task: input kept, retry works once online', async ({
  authPage: page,
  user,
}) => {
  await page.getByTestId('new-task').click();
  await page.getByLabel('Title').fill('Offline draft');
  await page.context().setOffline(true);
  await page.getByTestId('save-task').click();
  await expect(page.getByTestId('form-error')).toHaveText(NETWORK_MSG);
  await expect(page.getByLabel('Title')).toHaveValue('Offline draft');
  expect(await db.tasksForUser(user.id)).toHaveLength(0);

  await page.context().setOffline(false);
  await page.getByTestId('save-task').click();
  await expect(page.getByTestId('flash')).toHaveText('Task created');
  expect(await db.tasksForUser(user.id)).toHaveLength(1);
});

test('TC-NET-03 task list returns HTTP 500: error banner with working Retry', async ({
  page,
  user,
  request,
}) => {
  await createTaskViaApi(request, user.token, { title: 'Recovered task' });
  await setSession(page, user);
  await page.route('**/api/tasks', (route) =>
    route.fulfill({ status: 500, contentType: 'application/json', body: '{"error":"boom"}' })
  );
  await page.goto('/');
  await expect(page.getByTestId('error-banner')).toContainText(SERVER_MSG);
  await expect(page.getByTestId('task-count')).toHaveCount(0); // no misleading "0 tasks"
  await expect(page.getByTestId('empty-state')).toHaveCount(0);

  await page.unroute('**/api/tasks');
  await page.getByTestId('retry').click();
  await expect(page.getByTestId('error-banner')).toHaveCount(0);
  await expect(page.getByTestId('task-title')).toHaveText('Recovered task');
});

test('TC-NET-04 non-JSON 502 from a proxy is handled gracefully', async ({ authPage: page }) => {
  await page.route('**/api/tasks', (route) =>
    route.fulfill({ status: 502, contentType: 'text/html', body: '<h1>Bad Gateway</h1>' })
  );
  await page.reload();
  await expect(page.getByTestId('error-banner')).toContainText(SERVER_MSG);
});

test('TC-NET-05 slow API: loading indicator is shown until data arrives', async ({
  authPage: page,
}) => {
  await page.route('**/api/tasks', async (route) => {
    await new Promise((r) => setTimeout(r, 1500));
    await route.continue();
  });
  await page.reload();
  await expect(page.getByTestId('loading')).toBeVisible();
  await expect(page.getByTestId('empty-state')).toBeVisible({ timeout: 10_000 });
  await expect(page.getByTestId('loading')).toHaveCount(0);
});

test('TC-NET-06 slow API + double click on "Create task" creates only one task', async ({
  authPage: page,
  user,
}) => {
  await page.route('**/api/tasks', async (route) => {
    if (route.request().method() === 'POST') await new Promise((r) => setTimeout(r, 1500));
    await route.continue();
  });
  await page.getByTestId('new-task').click();
  await page.getByLabel('Title').fill('Click me twice');
  await page.getByTestId('save-task').dblclick();
  await expect(page.getByTestId('flash')).toHaveText('Task created', { timeout: 10_000 });
  await page.waitForTimeout(2000); // allow any duplicate request to finish
  expect(await db.tasksForUser(user.id)).toHaveLength(1);
});

test('TC-NET-07 delete fails with a network error: task stays visible and in the DB', async ({
  authPage: page,
  user,
  request,
}) => {
  const task = await createTaskViaApi(request, user.token, { title: 'Keep me' });
  await page.reload();
  await page.route(`**/api/tasks/${task.id}`, (route) =>
    route.request().method() === 'DELETE' ? route.abort('internetdisconnected') : route.continue()
  );
  page.once('dialog', (d) => d.accept());
  await page.getByTestId('delete').click();
  await expect(page.getByTestId('error-banner')).toContainText(NETWORK_MSG);
  await expect(page.getByTestId('task-title')).toHaveText('Keep me');
  expect(await db.taskById(task.id)).toBeTruthy();
});

test('TC-NET-08 a late (stale) response does not overwrite what the user typed in the edit form', async ({
  authPage: page,
  user,
  request,
}) => {
  const task = await createTaskViaApi(request, user.token, { title: 'Server title' });
  let calls = 0;
  await page.route(`**/api/tasks/${task.id}`, async (route) => {
    if (route.request().method() !== 'GET') return route.continue();
    calls += 1;
    // First answer arrives at once; any repeated/duplicate answer arrives 1.5 s late.
    if (calls > 1) await new Promise((r) => setTimeout(r, 1500));
    await route.continue();
  });
  await page.goto(`/tasks/${task.id}/edit`);
  await expect(page.getByLabel('Title')).toHaveValue('Server title');
  await page.getByLabel('Title').fill('Typed by user');
  await page.waitForTimeout(2000);
  await expect(page.getByLabel('Title')).toHaveValue('Typed by user');
});
