// Direct database access so tests can verify that UI actions really updated PostgreSQL.
const { Pool } = require('pg');

let pool;
function getPool() {
  if (!pool) {
    pool = new Pool({
      connectionString: process.env.TEST_DATABASE_URL,
      max: 2,
      application_name: 'taskflow-tests',
    });
    pool.on('error', () => {}); // a dropped idle connection must not crash the test worker
  }
  return pool;
}

async function query(sql, params = []) {
  const { rows } = await getPool().query(sql, params);
  return rows;
}

const db = {
  findUserByEmail: async (email) =>
    (await query('SELECT * FROM users WHERE LOWER(email) = LOWER($1)', [email]))[0],
  countUsersByEmail: async (email) =>
    Number(
      (await query('SELECT COUNT(*) AS n FROM users WHERE LOWER(email) = LOWER($1)', [email]))[0].n
    ),
  tasksForUser: (userId) =>
    query(
      `SELECT id, user_id, title, description, priority, status,
              TO_CHAR(due_date, 'YYYY-MM-DD') AS due_date, updated_at
       FROM tasks WHERE user_id = $1 ORDER BY id`,
      [userId]
    ),
  taskById: async (id) =>
    (
      await query(
        `SELECT id, user_id, title, description, priority, status,
                TO_CHAR(due_date, 'YYYY-MM-DD') AS due_date, updated_at
         FROM tasks WHERE id = $1`,
        [id]
      )
    )[0],
  shiftDueDate: (id, days) =>
    query('UPDATE tasks SET due_date = CURRENT_DATE + $2::int WHERE id = $1', [id, days]),
  /** Kills the API server's idle DB connections (simulates a DB restart / dropped link). */
  terminateApiConnections: async () =>
    (
      await query(
        `SELECT pg_terminate_backend(pid) FROM pg_stat_activity
         WHERE datname = current_database() AND pid <> pg_backend_pid()
           AND state = 'idle' AND application_name <> 'taskflow-tests'`
      )
    ).length,
  deleteUser: (id) => query('DELETE FROM users WHERE id = $1', [id]),
};

module.exports = { db };
