// API-level bypass tests: send requests that the UI would never send (the client-side
// validation is skipped completely) and check the server-side validation.
const { test, expect, registerViaApi, isoDate } = require('../helpers/fixtures');
const { db } = require('../helpers/db');

const auth = (token) => ({ Authorization: `Bearer ${token}` });

test.describe('Task validation (server side)', () => {
  let user;
  test.beforeEach(async ({ request }) => {
    user = await registerViaApi(request);
  });

  const cases = [
    ['missing title', {}, 'title'],
    ['whitespace-only title', { title: '   ' }, 'title'],
    ['title of 101 characters', { title: 'a'.repeat(101) }, 'title'],
    ['title is not a string', { title: 12345 }, 'title'],
    ['description of 501 characters', { title: 'ok', description: 'd'.repeat(501) }, 'description'],
    ['priority not in list', { title: 'ok', priority: 'urgent' }, 'priority'],
    ['status not in list', { title: 'ok', status: 'archived' }, 'status'],
    ['due date in the past', { title: 'ok', dueDate: isoDate(-1) }, 'dueDate'],
    ['due date with bad format', { title: 'ok', dueDate: '31/12/2030' }, 'dueDate'],
    ['impossible calendar date', { title: 'ok', dueDate: '2030-02-30' }, 'dueDate'],
  ];

  for (const [name, data, field] of cases) {
    test(`TC-VAL-${name}: rejected with 400`, async ({ request }) => {
      const res = await request.post('/api/tasks', { headers: auth(user.token), data });
      expect(res.status()).toBe(400);
      const body = await res.json();
      expect(body.error).toBe('Validation failed');
      expect(body.fields).toHaveProperty(field);
      expect(await db.tasksForUser(user.id)).toHaveLength(0);
    });
  }

  test('TC-VAL-boundaries: 100-char title, 500-char description and today\'s date are accepted', async ({
    request,
  }) => {
    const res = await request.post('/api/tasks', {
      headers: auth(user.token),
      data: { title: 'a'.repeat(100), description: 'd'.repeat(500), dueDate: isoDate(0) },
    });
    expect(res.status()).toBe(201);
    const rows = await db.tasksForUser(user.id);
    expect(rows).toHaveLength(1);
    expect(rows[0].due_date).toBe(isoDate(0));
  });

  test('TC-VAL-trim: surrounding whitespace in the title is trimmed before saving', async ({
    request,
  }) => {
    const res = await request.post('/api/tasks', {
      headers: auth(user.token),
      data: { title: '   Padded title   ' },
    });
    expect(res.status()).toBe(201);
    expect((await db.tasksForUser(user.id))[0].title).toBe('Padded title');
  });
});

test.describe('Registration / login validation (server side)', () => {
  const bad = [
    ['missing name', { email: 'a@b.co', password: 'Passw0rd' }, 'name'],
    ['invalid email', { name: 'Ann', email: 'nope', password: 'Passw0rd' }, 'email'],
    ['short password', { name: 'Ann', email: 'a@b.co', password: 'Pa1' }, 'password'],
    ['password without digit', { name: 'Ann', email: 'a@b.co', password: 'Password' }, 'password'],
    ['password over 64 chars', { name: 'Ann', email: 'a@b.co', password: 'a1'.repeat(33) }, 'password'],
  ];
  for (const [name, data, field] of bad) {
    test(`TC-VAL-register ${name}: rejected with 400`, async ({ request }) => {
      const res = await request.post('/api/auth/register', { data });
      expect(res.status()).toBe(400);
      expect((await res.json()).fields).toHaveProperty(field);
    });
  }

  test('TC-VAL-malformed JSON body returns 400, not 500', async ({ request }) => {
    const res = await request.post('/api/auth/login', {
      headers: { 'Content-Type': 'application/json' },
      data: '{"email": "a@b.co", "password": ',
    });
    expect(res.status()).toBe(400);
    expect((await res.json()).error).toBe('Malformed JSON body');
  });

  test('TC-VAL-login with missing fields returns 400', async ({ request }) => {
    const res = await request.post('/api/auth/login', { data: { email: 'a@b.co' } });
    expect(res.status()).toBe(400);
  });

  test('TC-VAL-email is stored in lowercase', async ({ request }) => {
    const email = `Mixed.Case.${Date.now()}@Example.COM`;
    const res = await request.post('/api/auth/register', {
      data: { name: 'Case Test', email, password: 'Passw0rd' },
    });
    expect(res.status()).toBe(201);
    expect((await db.findUserByEmail(email)).email).toBe(email.toLowerCase());
  });
});
