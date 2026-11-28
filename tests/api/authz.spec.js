// API-level tests: unauthorized access and authorization between users.
// These call the REST API directly with Playwright's APIRequestContext (no browser),
// which is the same idea as a Postman collection but runs inside the Playwright suite.
const { test, expect, registerViaApi, createTaskViaApi } = require('../helpers/fixtures');
const { db } = require('../helpers/db');

const auth = (token) => ({ Authorization: `Bearer ${token}` });

test('TC-AUTHZ-01 every task endpoint returns 401 without a token', async ({ request }) => {
  const calls = [
    request.get('/api/tasks'),
    request.post('/api/tasks', { data: { title: 'x' } }),
    request.get('/api/tasks/1'),
    request.put('/api/tasks/1', { data: { title: 'x' } }),
    request.delete('/api/tasks/1'),
    request.get('/api/auth/me'),
  ];
  for (const res of await Promise.all(calls)) {
    expect(res.status()).toBe(401);
    expect((await res.json()).error).toBe('Authentication required');
  }
});

test('TC-AUTHZ-02 malformed Authorization headers are rejected with 401', async ({ request }) => {
  for (const value of ['Bearer', 'Basic abc', 'Bearer not.a.jwt', 'token123']) {
    const res = await request.get('/api/tasks', { headers: { Authorization: value } });
    expect(res.status(), value).toBe(401);
  }
});

test('TC-AUTHZ-03 a user cannot read, update or delete another user\'s task (IDOR)', async ({
  request,
}) => {
  const owner = await registerViaApi(request);
  const intruder = await registerViaApi(request);
  const task = await createTaskViaApi(request, owner.token, { title: 'Owner only' });

  const get = await request.get(`/api/tasks/${task.id}`, { headers: auth(intruder.token) });
  expect(get.status()).toBe(404);

  const put = await request.put(`/api/tasks/${task.id}`, {
    headers: auth(intruder.token),
    data: { title: 'Hacked', priority: 'low', status: 'done' },
  });
  expect(put.status()).toBe(404);

  const del = await request.delete(`/api/tasks/${task.id}`, { headers: auth(intruder.token) });
  expect(del.status()).toBe(404);

  const list = await (await request.get('/api/tasks', { headers: auth(intruder.token) })).json();
  expect(list.tasks).toHaveLength(0);

  expect(await db.taskById(task.id)).toMatchObject({ title: 'Owner only', status: 'todo' });
});

test('TC-AUTHZ-04 password hash is never returned by the API', async ({ request }) => {
  const user = await registerViaApi(request);
  const login = await request.post('/api/auth/login', {
    data: { email: user.email, password: user.password },
  });
  const me = await request.get('/api/auth/me', { headers: auth(user.token) });
  for (const res of [login, me]) {
    const text = await res.text();
    expect(text).not.toContain('password');
    expect(text).not.toContain('$2');
  }
});

test('TC-AUTHZ-05 user_id in the request body cannot assign a task to someone else', async ({
  request,
}) => {
  const me = await registerViaApi(request);
  const victim = await registerViaApi(request);
  const res = await request.post('/api/tasks', {
    headers: auth(me.token),
    data: { title: 'Planted', user_id: victim.id, userId: victim.id },
  });
  expect(res.status()).toBe(201);
  expect(await db.tasksForUser(victim.id)).toHaveLength(0);
  expect(await db.tasksForUser(me.id)).toHaveLength(1);
});
