// UI robustness: navigation and broken links, invalid record IDs in the URL, API timeouts,
// and list/message consistency edge cases.
const { test, expect, createTaskViaApi, setSession, API } = require('../helpers/fixtures');

test('TC-UI-01 unknown URL shows a "Page not found" page with a working link back', async ({
  page,
}) => {
  await page.goto('/this/page/does/not/exist');
  await expect(page.getByTestId('page-not-found')).toBeVisible();
  await page.getByRole('link', { name: 'Go to my tasks' }).click();
  await expect(page).toHaveURL('/login'); // not logged in -> sent to login
});

test('TC-UI-02 every navigation link leads to the right page', async ({ page, user }) => {
  await page.goto('/login');
  await page.getByRole('link', { name: 'Create an account' }).click();
  await expect(page.getByRole('heading', { name: 'Create your account' })).toBeVisible();
  await page.getByRole('main').getByRole('link', { name: 'Log in' }).click();
  await expect(page.getByRole('heading', { name: 'Log in' })).toBeVisible();
  await page.getByRole('banner').getByRole('link', { name: 'Sign up' }).click();
  await expect(page).toHaveURL('/register');
  await page.getByRole('banner').getByRole('link', { name: 'Log in' }).click();
  await expect(page).toHaveURL('/login');

  await page.getByLabel('Email').fill(user.email);
  await page.getByLabel('Password').fill(user.password);
  await page.getByRole('button', { name: 'Log in' }).click();
  await page.getByTestId('new-task').click();
  await expect(page).toHaveURL('/tasks/new');
  await page.getByRole('link', { name: 'Cancel' }).click();
  await expect(page).toHaveURL('/');
  await page.getByTestId('new-task').click();
  await page.getByRole('link', { name: 'TaskFlow' }).click();
  await expect(page.getByRole('heading', { name: 'My tasks' })).toBeVisible();
});

test('TC-UI-03 edit page with an invalid or out-of-range task ID shows "Task not found"', async ({
  authPage: page,
}) => {
  for (const id of ['abc', '999999', '99999999999']) {
    await page.goto(`/tasks/${id}/edit`);
    await expect(page.getByTestId('not-found')).toBeVisible();
    await expect(page.getByTestId('error-banner')).toHaveCount(0);
  }
  await page.getByRole('link', { name: 'Back to my tasks' }).click();
  await expect(page.getByRole('heading', { name: 'My tasks' })).toBeVisible();
});

test('TC-NET-09 API that never answers: request times out with a clear message', async ({
  page,
  user,
}) => {
  await setSession(page, user);
  await page.clock.install();
  await page.route('**/api/tasks', () => {
    /* never respond: simulates a hung server */
  });
  await page.goto('/');
  await expect(page.getByTestId('loading')).toBeVisible();
  await page.clock.fastForward(20_000);
  await expect(page.getByTestId('error-banner')).toContainText(
    'The server took too long to respond. Please try again.'
  );
  await expect(page.getByTestId('loading')).toHaveCount(0);
});

test('TC-TASK-13 marking a task done while filtering "To do" removes it from that list', async ({
  authPage: page,
  user,
  request,
}) => {
  await createTaskViaApi(request, user.token, { title: 'First todo' });
  await createTaskViaApi(request, user.token, { title: 'Second todo' });
  await page.reload();
  await page.getByTestId('status-filter').selectOption('todo');
  await expect(page.getByTestId('task-item')).toHaveCount(2);
  await page
    .getByTestId('task-item')
    .filter({ hasText: 'First todo' })
    .getByTestId('toggle-done')
    .click();
  await expect(page.getByTestId('flash')).toHaveText('Task marked as done');
  await expect(page.getByTestId('task-title')).toHaveText(['Second todo']);
});

test('TC-TASK-14 success message is not shown again after a page reload', async ({
  authPage: page,
}) => {
  await page.getByTestId('new-task').click();
  await page.getByLabel('Title').fill('Flash check');
  await page.getByTestId('save-task').click();
  await expect(page.getByTestId('flash')).toHaveText('Task created');
  await page.reload();
  await expect(page.getByTestId('task-title')).toHaveText('Flash check');
  await expect(page.getByTestId('flash')).toHaveCount(0);
});

test('TC-TASK-15 deleting a task that was already deleted elsewhere removes it cleanly', async ({
  authPage: page,
  user,
  request,
}) => {
  const task = await createTaskViaApi(request, user.token, { title: 'Ghost task' });
  await page.reload();
  await expect(page.getByTestId('task-title')).toHaveText('Ghost task');
  // Another tab/device deletes it first.
  await request.delete(`${API}/tasks/${task.id}`, {
    headers: { Authorization: `Bearer ${user.token}` },
  });
  page.once('dialog', (d) => d.accept());
  await page.getByTestId('delete').click();
  await expect(page.getByTestId('flash')).toHaveText('Task was already deleted');
  await expect(page.getByTestId('task-item')).toHaveCount(0);
  await expect(page.getByTestId('error-banner')).toHaveCount(0);
});
