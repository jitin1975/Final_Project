// Resilience test. It deliberately kills the API server's database connections, so it runs
// in its own Playwright project, after the other suites, to avoid disturbing parallel tests:
//   npx playwright test --project=resilience --no-deps
const { test, expect, registerViaApi } = require('../helpers/fixtures');
const { db } = require('../helpers/db');

const auth = (token) => ({ Authorization: `Bearer ${token}` });

test('TC-ROB-05 API keeps working after its database connections are dropped', async ({
  request,
}) => {
  const user = await registerViaApi(request);
  // Make sure the API pool has open (idle) connections, then kill them from the DB side,
  // exactly what happens when PostgreSQL restarts or a network link drops.
  await request.get('/api/tasks', { headers: auth(user.token) });
  const killed = await db.terminateApiConnections();
  expect(killed).toBeGreaterThan(0);
  await new Promise((r) => setTimeout(r, 500));

  const health = await request.get('/api/health');
  expect(health.status()).toBe(200);
  expect(await health.json()).toEqual({ status: 'ok', database: 'up' });
  const list = await request.get('/api/tasks', { headers: auth(user.token) });
  expect(list.status()).toBe(200);
});
