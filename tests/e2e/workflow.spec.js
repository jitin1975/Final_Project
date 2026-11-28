// Critical end-to-end user journeys across the whole application.
const { test, expect, uniqueUser, fillRegisterForm, login, isoDate } = require('../helpers/fixtures');
const { db } = require('../helpers/db');

test('TC-WF-01 full journey: register -> create -> edit -> complete -> filter -> delete -> logout -> login', async ({
  page,
}) => {
  const user = uniqueUser('journey');

  await test.step('register a new account', async () => {
    await page.goto('/register');
    await fillRegisterForm(page, user);
    await page.getByRole('button', { name: 'Sign up' }).click();
    await expect(page.getByTestId('empty-state')).toBeVisible();
  });

  await test.step('create three tasks', async () => {
    for (const [title, priority] of [
      ['Study for exam', 'high'],
      ['Clean room', 'low'],
      ['Call bank', 'medium'],
    ]) {
      await page.getByTestId('new-task').click();
      await page.getByLabel('Title').fill(title);
      await page.getByLabel('Priority').selectOption(priority);
      await page.getByLabel('Due date').fill(isoDate(7));
      await page.getByTestId('save-task').click();
      await expect(page.getByTestId('flash')).toHaveText('Task created');
    }
    await expect(page.getByTestId('task-count')).toHaveText('3 tasks');
  });

  await test.step('edit one task', async () => {
    const row = page.getByTestId('task-item').filter({ hasText: 'Call bank' });
    await row.getByTestId('edit').click();
    await page.getByLabel('Title').fill('Call bank about card');
    await page.getByTestId('save-task').click();
    await expect(page.getByTestId('task-title').filter({ hasText: 'Call bank about card' })).toBeVisible();
  });

  await test.step('complete one task and filter', async () => {
    const row = page.getByTestId('task-item').filter({ hasText: 'Study for exam' });
    await row.getByTestId('toggle-done').click();
    await expect(row.getByTestId('task-status')).toHaveText('Done');
    await page.getByTestId('status-filter').selectOption('done');
    await expect(page.getByTestId('task-item')).toHaveCount(1);
    await page.getByTestId('status-filter').selectOption('todo');
    await expect(page.getByTestId('task-item')).toHaveCount(2);
    await page.getByTestId('status-filter').selectOption('');
  });

  await test.step('delete one task', async () => {
    page.once('dialog', (d) => d.accept());
    await page.getByTestId('task-item').filter({ hasText: 'Clean room' }).getByTestId('delete').click();
    await expect(page.getByTestId('task-count')).toHaveText('2 tasks');
  });

  await test.step('logout, login again and verify persisted state', async () => {
    await page.getByTestId('logout').click();
    await login(page, user);
    await expect(page.getByTestId('task-count')).toHaveText('2 tasks');
    const dbUser = await db.findUserByEmail(user.email);
    const rows = await db.tasksForUser(dbUser.id);
    expect(rows.map((r) => [r.title, r.status]).sort()).toEqual([
      ['Call bank about card', 'todo'],
      ['Study for exam', 'done'],
    ]);
  });
});

test('TC-WF-02 two users in separate browser sessions only ever see their own tasks', async ({
  browser,
}) => {
  const alice = uniqueUser('alice');
  const bob = uniqueUser('bob');
  const ctxA = await browser.newContext();
  const ctxB = await browser.newContext();
  const pageA = await ctxA.newPage();
  const pageB = await ctxB.newPage();

  for (const [page, user, title] of [
    [pageA, alice, 'Alice secret task'],
    [pageB, bob, 'Bob secret task'],
  ]) {
    await page.goto('/register');
    await fillRegisterForm(page, user);
    await page.getByRole('button', { name: 'Sign up' }).click();
    await page.getByTestId('new-task').click();
    await page.getByLabel('Title').fill(title);
    await page.getByTestId('save-task').click();
    await expect(page.getByTestId('flash')).toHaveText('Task created');
  }

  await pageA.reload();
  await pageB.reload();
  await expect(pageA.getByTestId('task-title')).toHaveText(['Alice secret task']);
  await expect(pageB.getByTestId('task-title')).toHaveText(['Bob secret task']);
  await ctxA.close();
  await ctxB.close();
});
