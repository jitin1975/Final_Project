// Session-data-based testing (client-side technique): manipulate the session data the
// browser keeps in localStorage (JWT "token" and "user" object) and check the app reacts safely.
const jwt = require('jsonwebtoken');
const {
  test,
  expect,
  registerViaApi,
  createTaskViaApi,
  setSession,
} = require('../helpers/fixtures');
const { db } = require('../helpers/db');

const SECRET = process.env.JWT_SECRET || 'test-secret';

async function expectKickedToLogin(page) {
  await expect(page).toHaveURL(/\/login\?expired=1$/);
  await expect(page.getByTestId('session-expired')).toHaveText(
    'Your session has expired. Please log in again.'
  );
  expect(await page.evaluate(() => localStorage.getItem('token'))).toBeNull();
  expect(await page.evaluate(() => localStorage.getItem('user'))).toBeNull();
}

test('TC-SES-01 no session token: protected routes redirect to login', async ({ page }) => {
  for (const path of ['/', '/tasks/new', '/tasks/1/edit']) {
    await page.goto(path);
    await expect(page).toHaveURL('/login');
  }
});

test('TC-SES-02 tampered token (signature altered) logs the user out with a message', async ({
  page,
  user,
}) => {
  const tampered = user.token.slice(0, -4) + (user.token.endsWith('AAAA') ? 'BBBB' : 'AAAA');
  await setSession(page, { ...user, token: tampered });
  await page.goto('/');
  await expectKickedToLogin(page);
});

test('TC-SES-03 expired token logs the user out with a message', async ({ page, user }) => {
  const expired = jwt.sign(
    { userId: user.id, exp: Math.floor(Date.now() / 1000) - 60 },
    SECRET
  );
  await setSession(page, { ...user, token: expired });
  await page.goto('/');
  await expectKickedToLogin(page);
});

test('TC-SES-04 forged token (wrong secret) claiming another user id gives no access', async ({
  page,
  request,
}) => {
  const victim = await registerViaApi(request);
  await createTaskViaApi(request, victim.token, { title: 'Victim private task' });
  const forged = jwt.sign({ userId: victim.id }, 'attacker-guessed-secret', { expiresIn: '1h' });
  await setSession(page, { ...victim, token: forged });
  await page.goto('/');
  await expectKickedToLogin(page);
  await expect(page.getByText('Victim private task')).toHaveCount(0);
});

test('TC-SES-05 editing the stored "user" object does not change whose data is shown', async ({
  page,
  user,
  request,
}) => {
  const other = await registerViaApi(request);
  await createTaskViaApi(request, other.token, { title: 'Other user task' });
  await createTaskViaApi(request, user.token, { title: 'My own task' });
  await setSession(page, user);
  await page.evaluate(
    ([id]) => localStorage.setItem('user', JSON.stringify({ id, name: 'Admin', email: 'x@y.z' })),
    [other.id]
  );
  await page.goto('/');
  await expect(page.getByTestId('task-title')).toHaveText(['My own task']);
  await expect(page.getByText('Other user task')).toHaveCount(0);
});

test('TC-SES-06 token of a user deleted from the database is rejected', async ({
  page,
  user,
}) => {
  await setSession(page, user);
  await db.deleteUser(user.id);
  await page.goto('/');
  await expectKickedToLogin(page);
});

test('TC-SES-07 corrupted "user" JSON in storage does not crash the app', async ({
  page,
  user,
}) => {
  await setSession(page, user);
  await page.evaluate(() => localStorage.setItem('user', '{not valid json'));
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'My tasks' })).toBeVisible();
});

test('TC-SES-08 session is shared by tabs of one browser but not by a separate browser context', async ({
  authPage: page,
  browser,
}) => {
  const secondTab = await page.context().newPage();
  await secondTab.goto('/');
  await expect(secondTab.getByRole('heading', { name: 'My tasks' })).toBeVisible();

  const otherContext = await browser.newContext();
  const stranger = await otherContext.newPage();
  await stranger.goto('/');
  await expect(stranger).toHaveURL('/login');
  await otherContext.close();
});

test('TC-SES-09 session expiring mid-use: next action redirects to login', async ({
  authPage: page,
}) => {
  await page.evaluate(() => localStorage.setItem('token', 'garbage.token.value'));
  await page.getByTestId('new-task').click();
  await page.getByLabel('Title').fill('Will not be saved');
  await page.getByTestId('save-task').click();
  await expectKickedToLogin(page);
});
