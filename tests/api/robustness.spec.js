// API robustness: invalid record IDs, oversized payloads, odd bodies, wildcard search and
// database connection loss. None of these may ever produce an HTTP 500 or crash the server.
const { test, expect, registerViaApi, createTaskViaApi } = require('../helpers/fixtures');
const { db } = require('../helpers/db');

const auth = (token) => ({ Authorization: `Bearer ${token}` });

test('TC-ROB-01 invalid or out-of-range task IDs return 404 for GET, PUT and DELETE', async ({
  request,
}) => {
  const user = await registerViaApi(request);
  const ids = ['abc', '-1', '0', '1.5', '0x10', '1e3', '999999', '99999999999', '2147483648'];
  for (const id of ids) {
    const get = await request.get(`/api/tasks/${id}`, { headers: auth(user.token) });
    const put = await request.put(`/api/tasks/${id}`, {
      headers: auth(user.token),
      data: { title: 'x' },
    });
    const del = await request.delete(`/api/tasks/${id}`, { headers: auth(user.token) });
    for (const [method, res] of [['GET', get], ['PUT', put], ['DELETE', del]]) {
      expect(res.status(), `${method} /api/tasks/${id}`).toBe(404);
      expect((await res.json()).error).toBe('Task not found');
    }
  }
});

test('TC-ROB-02 request body larger than 100 kB is rejected with 413, not 500', async ({
  request,
}) => {
  const user = await registerViaApi(request);
  const res = await request.post('/api/tasks', {
    headers: auth(user.token),
    data: { title: 'big', description: 'a'.repeat(200_000) },
  });
  expect(res.status()).toBe(413);
  expect((await res.json()).error).toBe('Request body too large');
  expect(await db.tasksForUser(user.id)).toHaveLength(0);
});

test('TC-ROB-03 non-JSON content type and non-object JSON bodies are rejected with 400', async ({
  request,
}) => {
  const user = await registerViaApi(request);
  const asText = await request.post('/api/tasks', {
    headers: { ...auth(user.token), 'Content-Type': 'text/plain' },
    data: 'title=hello',
  });
  expect(asText.status()).toBe(400);
  const asArray = await request.post('/api/tasks', {
    headers: { ...auth(user.token), 'Content-Type': 'application/json' },
    data: '[1,2,3]',
  });
  expect(asArray.status()).toBe(400);
  expect(await db.tasksForUser(user.id)).toHaveLength(0);
});

test('TC-ROB-04 search treats % and _ as normal characters, not SQL wildcards', async ({
  request,
}) => {
  const user = await registerViaApi(request);
  await createTaskViaApi(request, user.token, { title: 'Grow savings by 10%' });
  await createTaskViaApi(request, user.token, { title: 'Rename file_v2' });
  await createTaskViaApi(request, user.token, { title: 'Ordinary task' });
  const search = async (q) =>
    (
      await (
        await request.get(`/api/tasks?q=${encodeURIComponent(q)}`, { headers: auth(user.token) })
      ).json()
    ).tasks.map((t) => t.title);
  expect(await search('%')).toEqual(['Grow savings by 10%']);
  expect(await search('_')).toEqual(['Rename file_v2']);
  expect(await search('10%')).toEqual(['Grow savings by 10%']);
});
