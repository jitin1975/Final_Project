const express = require('express');
const cors = require('cors');
const authRoutes = require('./routes/auth');
const taskRoutes = require('./routes/tasks');
const { isDbUp } = require('./db');

const app = express();

app.use(cors());
app.use(express.json({ limit: '100kb' }));

// Health check also reports whether PostgreSQL is reachable.
app.get('/api/health', async (req, res) => {
  const up = await isDbUp();
  res.status(up ? 200 : 503).json({ status: up ? 'ok' : 'degraded', database: up ? 'up' : 'down' });
});
app.use('/api/auth', authRoutes);
app.use('/api/tasks', taskRoutes);

app.use('/api', (req, res) => res.status(404).json({ error: 'Not found' }));

// PostgreSQL / network error codes that mean "database unreachable".
const DB_DOWN_CODES = new Set(['ECONNREFUSED', 'ENOTFOUND', 'ETIMEDOUT', '57P01', '57P03', '08006']);

// Central error handler: never leak stack traces to the client.
// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'Malformed JSON body' });
  }
  if (err.type === 'entity.too.large') {
    return res.status(413).json({ error: 'Request body too large' });
  }
  if (DB_DOWN_CODES.has(err.code)) {
    console.error('Database unavailable:', err.code, err.message);
    return res.status(503).json({ error: 'Service temporarily unavailable' });
  }
  console.error(err);
  return res.status(500).json({ error: 'Internal server error' });
});

module.exports = app;
