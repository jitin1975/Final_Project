// Registration and authentication workflows (positive, negative and boundary cases).
const {
  test,
  expect,
  uniqueUser,
  registerViaApi,
  fillRegisterForm,
  login,
} = require('../helpers/fixtures');
const { db } = require('../helpers/db');

test.describe('Registration', () => {
  test('TC-AUTH-01 valid registration creates account, logs in and stores hashed password', async ({
    page,
  }) => {
    const user = uniqueUser('reg');
    await page.goto('/register');
    await fillRegisterForm(page, user);
    await page.getByRole('button', { name: 'Sign up' }).click();

    await expect(page).toHaveURL('/');
    await expect(page.getByTestId('flash')).toHaveText(`Welcome to TaskFlow, ${user.name}!`);
    await expect(page.getByTestId('nav-user')).toHaveText(`Hi, ${user.name}`);
    await expect(page.getByTestId('empty-state')).toBeVisible();

    const row = await db.findUserByEmail(user.email);
    expect(row).toBeTruthy();
    expect(row.name).toBe(user.name);
    expect(row.password_hash).not.toBe(user.password);
    expect(row.password_hash).toMatch(/^\$2[aby]\$/); // bcrypt hash
  });

  test('TC-AUTH-02 empty form shows all required-field errors and sends no request', async ({
    page,
  }) => {
    let apiCalls = 0;
    page.on('request', (r) => r.url().includes('/api/auth/register') && apiCalls++);
    await page.goto('/register');
    await page.getByRole('button', { name: 'Sign up' }).click();

    await expect(page.getByTestId('error-name')).toHaveText('Name is required');
    await expect(page.getByTestId('error-email')).toHaveText('Email is required');
    await expect(page.getByTestId('error-password')).toHaveText('Password is required');
    expect(apiCalls).toBe(0);
    await expect(page).toHaveURL('/register');
  });

  test('TC-AUTH-03 invalid email formats are rejected', async ({ page }) => {
    await page.goto('/register');
    for (const bad of ['plainaddress', 'user@', '@example.com', 'user@example', 'a b@x.com']) {
      await fillRegisterForm(page, { ...uniqueUser(), email: bad });
      await page.getByRole('button', { name: 'Sign up' }).click();
      await expect(page.getByTestId('error-email')).toHaveText('Enter a valid email address');
    }
  });

  test('TC-AUTH-04 password length boundary: 7 chars rejected, 8 chars accepted', async ({
    page,
  }) => {
    const user = uniqueUser('pwd');
    await page.goto('/register');
    await fillRegisterForm(page, { ...user, password: 'abcd123' });
    await page.getByRole('button', { name: 'Sign up' }).click();
    await expect(page.getByTestId('error-password')).toHaveText(
      'Password must be at least 8 characters'
    );

    await fillRegisterForm(page, { ...user, password: 'abcd1234' });
    await page.getByRole('button', { name: 'Sign up' }).click();
    await expect(page).toHaveURL('/');
  });

  test('TC-AUTH-05 password without a digit is rejected', async ({ page }) => {
    await page.goto('/register');
    await fillRegisterForm(page, { ...uniqueUser(), password: 'onlyletters' });
    await page.getByRole('button', { name: 'Sign up' }).click();
    await expect(page.getByTestId('error-password')).toHaveText(
      'Password must contain at least one letter and one number'
    );
  });

  test('TC-AUTH-06 mismatched confirm password is rejected', async ({ page }) => {
    await page.goto('/register');
    await fillRegisterForm(page, { ...uniqueUser(), confirmPassword: 'Different1' });
    await page.getByRole('button', { name: 'Sign up' }).click();
    await expect(page.getByTestId('error-confirmPassword')).toHaveText('Passwords do not match');
  });

  test('TC-AUTH-07 duplicate email shows conflict error and creates no second account', async ({
    page,
    request,
  }) => {
    const existing = await registerViaApi(request);
    await page.goto('/register');
    await fillRegisterForm(page, { ...uniqueUser(), email: existing.email });
    await page.getByRole('button', { name: 'Sign up' }).click();
    await expect(page.getByTestId('form-error')).toHaveText(
      'An account with this email already exists'
    );
    expect(await db.countUsersByEmail(existing.email)).toBe(1);
  });

  test('TC-AUTH-08 duplicate email with different letter case is rejected', async ({
    page,
    request,
  }) => {
    const existing = await registerViaApi(request);
    await page.goto('/register');
    await fillRegisterForm(page, { ...uniqueUser(), email: existing.email.toUpperCase() });
    await page.getByRole('button', { name: 'Sign up' }).click();
    await expect(page.getByTestId('form-error')).toHaveText(
      'An account with this email already exists'
    );
    expect(await db.countUsersByEmail(existing.email)).toBe(1);
  });
});

test.describe('Login and logout', () => {
  test('TC-AUTH-09 valid credentials log the user in', async ({ page, user }) => {
    await login(page, user);
    await expect(page.getByTestId('nav-user')).toHaveText(`Hi, ${user.name}`);
    const token = await page.evaluate(() => localStorage.getItem('token'));
    expect(token).toMatch(/^[\w-]+\.[\w-]+\.[\w-]+$/); // JWT format
  });

  test('TC-AUTH-10 wrong password and unknown email give the same generic error', async ({
    page,
    user,
  }) => {
    await page.goto('/login');
    await page.getByLabel('Email').fill(user.email);
    await page.getByLabel('Password').fill('WrongPass1');
    await page.getByRole('button', { name: 'Log in' }).click();
    await expect(page.getByTestId('form-error')).toHaveText('Invalid email or password');

    await page.getByLabel('Email').fill(`nobody.${Date.now()}@example.com`);
    await page.getByRole('button', { name: 'Log in' }).click();
    await expect(page.getByTestId('form-error')).toHaveText('Invalid email or password');
    await expect(page).toHaveURL('/login');
  });

  test('TC-AUTH-11 email is case-insensitive at login', async ({ page, user }) => {
    await login(page, { ...user, email: user.email.toUpperCase() });
  });

  test('TC-AUTH-12 logout clears session and protected pages are no longer reachable', async ({
    authPage: page,
  }) => {
    await page.getByTestId('logout').click();
    await expect(page).toHaveURL('/login');
    expect(await page.evaluate(() => localStorage.getItem('token'))).toBeNull();
    await page.goBack();
    await expect(page).toHaveURL('/login');
    await page.goto('/');
    await expect(page).toHaveURL('/login');
  });

  test('TC-AUTH-13 session survives a page reload; logged-in user is redirected away from /login', async ({
    authPage: page,
    user,
  }) => {
    await page.reload();
    await expect(page.getByTestId('nav-user')).toHaveText(`Hi, ${user.name}`);
    await page.goto('/login');
    await expect(page).toHaveURL('/');
  });

  test('TC-AUTH-14 logout after being redirected away from /login works without client errors', async ({
    authPage: page,
  }) => {
    await page.goto('/login'); // logged in -> redirected to dashboard
    await expect(page).toHaveURL('/');
    await page.getByTestId('logout').click();
    await expect(page).toHaveURL('/login');
    await expect(page.getByRole('heading', { name: 'Log in' })).toBeVisible();
    await page.waitForTimeout(500); // give a redirect loop time to show up
    await expect(page).toHaveURL('/login');
  });
});
