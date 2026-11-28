// Bypass testing (client-side technique): defeat the browser-side checks by changing the
// HTML form or tampering with the outgoing request, then verify the SERVER still rejects
// the bad input and nothing invalid reaches the database.
const { test, expect, isoDate, createTaskViaApi } = require('../helpers/fixtures');
const { db } = require('../helpers/db');

async function openNewTask(page) {
  await page.getByTestId('new-task').click();
  await expect(page.getByRole('heading', { name: 'New task' })).toBeVisible();
}

test.describe('Bypass testing - HTML form modification', () => {
  test('TC-BYP-01 removing the maxlength attribute: 150-char title is rejected by the server', async ({
    authPage: page,
    user,
  }) => {
    await openNewTask(page);
    await page.locator('#title').evaluate((el) => el.removeAttribute('maxlength'));
    await page.getByLabel('Title').fill('L'.repeat(150));
    await page.getByTestId('save-task').click();

    await expect(page.getByTestId('error-title')).toHaveText(
      'Title must be at most 100 characters'
    );
    await expect(page).toHaveURL('/tasks/new');
    expect(await db.tasksForUser(user.id)).toHaveLength(0);
  });

  test('TC-BYP-02 injecting an extra <option>: invalid priority "urgent" is rejected', async ({
    authPage: page,
    user,
  }) => {
    await openNewTask(page);
    await page.locator('#priority').evaluate((sel) => {
      const opt = document.createElement('option');
      opt.value = 'urgent';
      opt.textContent = 'Urgent';
      sel.appendChild(opt);
    });
    await page.getByLabel('Title').fill('Injected priority');
    await page.getByLabel('Priority').selectOption('urgent');
    await page.getByTestId('save-task').click();

    await expect(page.getByTestId('error-priority')).toHaveText(
      'Priority must be low, medium or high'
    );
    expect(await db.tasksForUser(user.id)).toHaveLength(0);
  });

  test('TC-BYP-03 removing the description maxlength: 600-char description is rejected', async ({
    authPage: page,
    user,
  }) => {
    await openNewTask(page);
    await page.locator('#description').evaluate((el) => el.removeAttribute('maxlength'));
    await page.getByLabel('Title').fill('Long description');
    await page.getByLabel('Description').fill('d'.repeat(600));
    await page.getByTestId('save-task').click();
    await expect(page.getByTestId('error-description')).toHaveText(
      'Description must be at most 500 characters'
    );
    expect(await db.tasksForUser(user.id)).toHaveLength(0);
  });
});

test.describe('Bypass testing - request tampering (client JS validation skipped)', () => {
  test('TC-BYP-04 whitespace-only title injected into the request is rejected', async ({
    authPage: page,
    user,
  }) => {
    await page.route('**/api/tasks', async (route) => {
      if (route.request().method() !== 'POST') return route.continue();
      const body = route.request().postDataJSON();
      await route.continue({ postData: JSON.stringify({ ...body, title: '     ' }) });
    });
    await openNewTask(page);
    await page.getByLabel('Title').fill('Looks valid in the browser');
    await page.getByTestId('save-task').click();
    await expect(page.getByTestId('error-title')).toHaveText('Title is required');
    expect(await db.tasksForUser(user.id)).toHaveLength(0);
  });

  test('TC-BYP-05 past due date injected into the request is rejected', async ({
    authPage: page,
    user,
  }) => {
    await page.route('**/api/tasks', async (route) => {
      if (route.request().method() !== 'POST') return route.continue();
      const body = route.request().postDataJSON();
      await route.continue({ postData: JSON.stringify({ ...body, dueDate: isoDate(-10) }) });
    });
    await openNewTask(page);
    await page.getByLabel('Title').fill('Backdated task');
    await page.getByLabel('Due date').fill(isoDate(1));
    await page.getByTestId('save-task').click();
    await expect(page.getByTestId('error-dueDate')).toHaveText('Due date cannot be in the past');
    expect(await db.tasksForUser(user.id)).toHaveLength(0);
  });

  test('TC-BYP-06 invalid status value injected on edit is rejected and DB is unchanged', async ({
    authPage: page,
    user,
    request,
  }) => {
    const task = await createTaskViaApi(request, user.token, { title: 'Original' });
    await page.route(`**/api/tasks/${task.id}`, async (route) => {
      if (route.request().method() !== 'PUT') return route.continue();
      const body = route.request().postDataJSON();
      await route.continue({ postData: JSON.stringify({ ...body, status: 'archived' }) });
    });
    await page.goto(`/tasks/${task.id}/edit`);
    await page.getByLabel('Title').fill('Changed');
    await page.getByTestId('save-task').click();
    await expect(page.getByTestId('error-status')).toHaveText(
      'Status must be todo, in_progress or done'
    );
    expect(await db.taskById(task.id)).toMatchObject({ title: 'Original', status: 'todo' });
  });

  test('TC-BYP-07 registration with client checks bypassed (short password, bad email) is rejected', async ({
    page,
  }) => {
    await page.route('**/api/auth/register', async (route) => {
      const body = route.request().postDataJSON();
      await route.continue({
        postData: JSON.stringify({ ...body, email: 'not-an-email', password: '123' }),
      });
    });
    await page.goto('/register');
    await page.getByLabel('Full name').fill('Bypass User');
    await page.getByLabel('Email').fill(`ok.${Date.now()}@example.com`);
    await page.getByLabel('Password', { exact: true }).fill('Passw0rd!');
    await page.getByLabel('Confirm password').fill('Passw0rd!');
    await page.getByRole('button', { name: 'Sign up' }).click();
    await expect(page.getByTestId('form-error')).toHaveText('Validation failed');
    await expect(page.getByTestId('error-email')).toHaveText('Enter a valid email address');
    await expect(page.getByTestId('error-password')).toContainText('Password must be 8-64');
    expect(await db.findUserByEmail('not-an-email')).toBeUndefined();
  });
});
