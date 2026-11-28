// Task CRUD workflows: every write is verified both in the UI and in the PostgreSQL database.
const { test, expect, isoDate, createTaskViaApi, login } = require('../helpers/fixtures');
const { db } = require('../helpers/db');

async function openNewTask(page) {
  await page.getByTestId('new-task').click();
  await expect(page.getByRole('heading', { name: 'New task' })).toBeVisible();
}

test.describe('Create task', () => {
  test('TC-TASK-01 new user sees the empty state', async ({ authPage: page }) => {
    await expect(page.getByTestId('empty-state')).toHaveText(
      'No tasks found. Create your first task!'
    );
  });

  test('TC-TASK-02 creating a task shows it in the list and inserts a DB row', async ({
    authPage: page,
    user,
  }) => {
    await openNewTask(page);
    await page.getByLabel('Title').fill('Write test plan');
    await page.getByLabel('Description').fill('Cover auth, CRUD and negative cases');
    await page.getByLabel('Priority').selectOption('high');
    await page.getByLabel('Due date').fill(isoDate(3));
    await page.getByTestId('save-task').click();

    await expect(page).toHaveURL('/');
    await expect(page.getByTestId('flash')).toHaveText('Task created');
    const item = page.getByTestId('task-item');
    await expect(item).toHaveCount(1);
    await expect(item.getByTestId('task-title')).toHaveText('Write test plan');
    await expect(item.getByTestId('task-priority')).toHaveText('high');
    await expect(item.getByTestId('task-due')).toHaveText(`Due ${isoDate(3)}`);

    const rows = await db.tasksForUser(user.id);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      title: 'Write test plan',
      description: 'Cover auth, CRUD and negative cases',
      priority: 'high',
      status: 'todo',
      due_date: isoDate(3),
    });
  });

  test('TC-TASK-03 empty or whitespace-only title is rejected on the client', async ({
    authPage: page,
  }) => {
    let posts = 0;
    page.on('request', (r) => r.method() === 'POST' && r.url().includes('/api/tasks') && posts++);
    await openNewTask(page);
    await page.getByTestId('save-task').click();
    await expect(page.getByTestId('error-title')).toHaveText('Title is required');
    await page.getByLabel('Title').fill('     ');
    await page.getByTestId('save-task').click();
    await expect(page.getByTestId('error-title')).toHaveText('Title is required');
    expect(posts).toBe(0);
  });

  test('TC-TASK-04 title boundary: 100 characters accepted, 101st character blocked', async ({
    authPage: page,
    user,
  }) => {
    await openNewTask(page);
    const title100 = 'T'.repeat(100);
    await page.getByLabel('Title').fill(title100 + 'X');
    await expect(page.getByLabel('Title')).toHaveValue(title100); // maxlength enforced
    await page.getByTestId('save-task').click();
    await expect(page.getByTestId('flash')).toHaveText('Task created');
    const rows = await db.tasksForUser(user.id);
    expect(rows[0].title).toHaveLength(100);
  });

  test('TC-TASK-05 due date in the past is rejected, today is accepted', async ({
    authPage: page,
  }) => {
    await openNewTask(page);
    await page.getByLabel('Title').fill('Date boundary');
    await page.getByLabel('Due date').fill(isoDate(-1));
    await page.getByTestId('save-task').click();
    await expect(page.getByTestId('error-dueDate')).toHaveText('Due date cannot be in the past');

    await page.getByLabel('Due date').fill(isoDate(0));
    await page.getByTestId('save-task').click();
    await expect(page.getByTestId('flash')).toHaveText('Task created');
  });

  test('TC-TASK-06 special characters, HTML/script and SQL text are stored and shown literally', async ({
    authPage: page,
    user,
  }) => {
    let dialogs = 0;
    page.on('dialog', (d) => {
      dialogs++;
      d.dismiss();
    });
    const xss = '<img src=x onerror=alert(1)>';
    const sqli = "Robert'); DROP TABLE tasks;--";
    for (const title of [xss, sqli, 'Unicode ✓ café 日本語 🚀']) {
      await openNewTask(page);
      await page.getByLabel('Title').fill(title);
      await page.getByTestId('save-task').click();
      await expect(page.getByTestId('task-title').filter({ hasText: title })).toHaveText(title);
    }
    expect(dialogs).toBe(0); // script was not executed
    expect(await db.tasksForUser(user.id)).toHaveLength(3); // tasks table still exists
  });
});

test.describe('Edit, complete, delete', () => {
  test('TC-TASK-07 editing a task updates the list and the database', async ({
    authPage: page,
    user,
    request,
  }) => {
    const task = await createTaskViaApi(request, user.token, { title: 'Draft report' });
    const before = await db.taskById(task.id);
    await page.reload();
    await page.getByTestId('edit').click();
    await expect(page.getByLabel('Title')).toHaveValue('Draft report');
    await page.getByLabel('Title').fill('Final report');
    await page.getByLabel('Status').selectOption('in_progress');
    await page.getByLabel('Priority').selectOption('low');
    await page.getByTestId('save-task').click();

    await expect(page.getByTestId('flash')).toHaveText('Task updated');
    await expect(page.getByTestId('task-title')).toHaveText('Final report');
    await expect(page.getByTestId('task-status')).toHaveText('In progress');
    const after = await db.taskById(task.id);
    expect(after).toMatchObject({ title: 'Final report', status: 'in_progress', priority: 'low' });
    expect(new Date(after.updated_at).getTime()).toBeGreaterThan(
      new Date(before.updated_at).getTime()
    );
  });

  test('TC-TASK-08 mark done and reopen toggle the status in the database', async ({
    authPage: page,
    user,
    request,
  }) => {
    const task = await createTaskViaApi(request, user.token, { title: 'Toggle me' });
    await page.reload();
    await page.getByTestId('toggle-done').click();
    await expect(page.getByTestId('task-status')).toHaveText('Done');
    await expect(page.getByTestId('toggle-done')).toHaveText('Reopen');
    expect((await db.taskById(task.id)).status).toBe('done');

    await page.getByTestId('toggle-done').click();
    await expect(page.getByTestId('task-status')).toHaveText('To do');
    expect((await db.taskById(task.id)).status).toBe('todo');
  });

  test('TC-TASK-09 delete asks for confirmation; cancel keeps the task, OK removes it', async ({
    authPage: page,
    user,
    request,
  }) => {
    const task = await createTaskViaApi(request, user.token, { title: 'Disposable' });
    await page.reload();

    page.once('dialog', (d) => d.dismiss());
    await page.getByTestId('delete').click();
    await expect(page.getByTestId('task-item')).toHaveCount(1);
    expect(await db.taskById(task.id)).toBeTruthy();

    page.once('dialog', (d) => {
      expect(d.message()).toContain('Delete "Disposable"?');
      d.accept();
    });
    await page.getByTestId('delete').click();
    await expect(page.getByTestId('flash')).toHaveText('Task deleted');
    await expect(page.getByTestId('task-item')).toHaveCount(0);
    expect(await db.taskById(task.id)).toBeUndefined();
  });

  test('TC-TASK-10 overdue tasks are highlighted and can still be marked done', async ({
    authPage: page,
    user,
    request,
  }) => {
    // Seed a past due date straight into the DB (the API correctly forbids creating one).
    const task = await createTaskViaApi(request, user.token, { title: 'Late one' });
    await db.shiftDueDate(task.id, -2);
    await page.reload();
    await expect(page.getByTestId('task-due')).toContainText('(overdue)');
    await page.getByTestId('toggle-done').click();
    await expect(page.getByTestId('task-status')).toHaveText('Done');
    await expect(page.getByTestId('task-due')).not.toContainText('(overdue)');
    expect((await db.taskById(task.id)).status).toBe('done');
  });
});

test.describe('Filter, search, persistence', () => {
  test('TC-TASK-11 filter by status and search by keyword', async ({
    authPage: page,
    user,
    request,
  }) => {
    await createTaskViaApi(request, user.token, { title: 'Buy groceries', status: 'todo' });
    await createTaskViaApi(request, user.token, { title: 'Pay electricity bill', status: 'done' });
    await createTaskViaApi(request, user.token, {
      title: 'Prepare slides',
      description: 'for the testing review',
      status: 'in_progress',
    });
    await page.reload();
    await expect(page.getByTestId('task-item')).toHaveCount(3);

    await page.getByTestId('status-filter').selectOption('done');
    await expect(page.getByTestId('task-item')).toHaveCount(1);
    await expect(page.getByTestId('task-title')).toHaveText('Pay electricity bill');

    await page.getByTestId('status-filter').selectOption('');
    await page.getByTestId('search-input').fill('TESTING'); // matches description, case-insensitive
    await page.getByTestId('search-button').click();
    await expect(page.getByTestId('task-item')).toHaveCount(1);
    await expect(page.getByTestId('task-title')).toHaveText('Prepare slides');

    await page.getByTestId('search-input').fill('no-such-task');
    await page.getByTestId('search-button').click();
    await expect(page.getByTestId('empty-state')).toBeVisible();
  });

  test('TC-TASK-12 tasks persist after reload and after logging out and back in', async ({
    authPage: page,
    user,
  }) => {
    await openNewTask(page);
    await page.getByLabel('Title').fill('Persistent task');
    await page.getByTestId('save-task').click();
    await expect(page.getByTestId('task-title')).toHaveText('Persistent task');

    await page.reload();
    await expect(page.getByTestId('task-title')).toHaveText('Persistent task');

    await page.getByTestId('logout').click();
    await login(page, user);
    await expect(page.getByTestId('task-title')).toHaveText('Persistent task');
  });
});
