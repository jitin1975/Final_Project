const fs = require('fs');
const path = require('path');
const { Pool } = require('pg');

const pool = new Pool({
  connectionString:
    process.env.DATABASE_URL || 'postgres://postgres:postgres@localhost:5432/taskdb',
  application_name: 'taskflow-api',
});

// An idle connection can be closed by PostgreSQL at any time (restart, network drop).
// Without this listener the 'error' event is unhandled and the whole API process crashes.
// The pool discards the broken client and opens a new one on the next query.
pool.on('error', (err) => {
  console.error('PostgreSQL idle client error (connection will be re-created):', err.message);
});

// Errors meaning "this pooled connection was closed under us". The pool already threw the
// broken client away, so retrying the query (up to 3 attempts) on a fresh connection is safe.
const RETRYABLE = new Set(['57P01', '57P02', '57P03', 'ECONNRESET', 'EPIPE']);
function isConnectionLost(err) {
  return RETRYABLE.has(err.code) || /Connection terminated|not queryable|terminating connection/i.test(err.message || '');
}

const rawQuery = pool.query.bind(pool);
pool.query = async (...args) => {
  for (let attempt = 1; ; attempt += 1) {
    try {
      return await rawQuery(...args);
    } catch (err) {
      if (!isConnectionLost(err) || attempt >= 3) throw err;
    }
  }
};

// Creates the tables if they do not exist yet.
async function initDb() {
  const schema = fs.readFileSync(path.join(__dirname, '..', '..', 'db', 'schema.sql'), 'utf8');
  await pool.query(schema);
}

// True when the database answers a trivial query.
async function isDbUp() {
  try {
    await pool.query('SELECT 1');
    return true;
  } catch {
    return false;
  }
}

module.exports = { pool, initDb, isDbUp };
