const express = require('express');
const { pool } = require('../db');
const { requireAuth } = require('../middleware/auth');
const { validateTask, STATUSES } = require('../validation');

const router = express.Router();
router.use(requireAuth);

// Converts a DB row to the JSON shape used by the client.
function toTask(row) {
  return {
    id: row.id,
    title: row.title,
    description: row.description,
    priority: row.priority,
    status: row.status,
    dueDate: row.due_date ? row.due_date : null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

// Task IDs are positive PostgreSQL INTEGERs. Anything else (abc, -1, 1.5, 0x10,
// 99999999999) cannot exist, so it is answered with 404 instead of reaching the DB.
const MAX_INT = 2147483647;
function parseId(raw) {
  if (!/^[1-9]\d{0,9}$/.test(raw)) return null;
  const id = Number(raw);
  return id <= MAX_INT ? id : null;
}

// Escapes LIKE wildcards so a search for "%" or "_" matches those characters literally.
function escapeLike(text) {
  return text.replace(/[\\%_]/g, (c) => `\\${c}`);
}

const SELECT_COLS = `id, title, description, priority, status,
  TO_CHAR(due_date, 'YYYY-MM-DD') AS due_date, created_at, updated_at`;

// GET /api/tasks?status=todo&q=report
router.get('/', async (req, res, next) => {
  try {
    const params = [req.user.id];
    let sql = `SELECT ${SELECT_COLS} FROM tasks WHERE user_id = $1`;
    if (req.query.status && STATUSES.includes(req.query.status)) {
      params.push(req.query.status);
      sql += ` AND status = $${params.length}`;
    }
    if (req.query.q) {
      params.push(`%${escapeLike(String(req.query.q))}%`);
      const p = `$${params.length}`;
      sql += ` AND (title ILIKE ${p} ESCAPE '\\' OR description ILIKE ${p} ESCAPE '\\')`;
    }
    sql += ' ORDER BY created_at DESC, id DESC';
    const { rows } = await pool.query(sql, params);
    return res.json({ tasks: rows.map(toTask) });
  } catch (err) {
    return next(err);
  }
});

// GET /api/tasks/:id  (only the owner can read it)
router.get('/:id', async (req, res, next) => {
  try {
    const id = parseId(req.params.id);
    if (!id) return res.status(404).json({ error: 'Task not found' });
    const { rows } = await pool.query(
      `SELECT ${SELECT_COLS} FROM tasks WHERE id = $1 AND user_id = $2`,
      [id, req.user.id]
    );
    if (!rows.length) return res.status(404).json({ error: 'Task not found' });
    return res.json({ task: toTask(rows[0]) });
  } catch (err) {
    return next(err);
  }
});

// POST /api/tasks
router.post('/', async (req, res, next) => {
  try {
    const body = req.body || {};
    const errors = validateTask(body);
    if (Object.keys(errors).length) {
      return res.status(400).json({ error: 'Validation failed', fields: errors });
    }
    const { rows } = await pool.query(
      `INSERT INTO tasks (user_id, title, description, priority, status, due_date)
       VALUES ($1, $2, $3, $4, $5, $6) RETURNING ${SELECT_COLS}`,
      [
        req.user.id,
        body.title.trim(),
        body.description || '',
        body.priority || 'medium',
        body.status || 'todo',
        body.dueDate || null,
      ]
    );
    return res.status(201).json({ task: toTask(rows[0]) });
  } catch (err) {
    return next(err);
  }
});

// PUT /api/tasks/:id
router.put('/:id', async (req, res, next) => {
  try {
    const id = parseId(req.params.id);
    if (!id) return res.status(404).json({ error: 'Task not found' });
    const body = req.body || {};
    const existing = await pool.query(
      `SELECT TO_CHAR(due_date, 'YYYY-MM-DD') AS due_date FROM tasks WHERE id = $1 AND user_id = $2`,
      [id, req.user.id]
    );
    if (!existing.rows.length) return res.status(404).json({ error: 'Task not found' });
    const errors = validateTask(body, { existingDueDate: existing.rows[0].due_date });
    if (Object.keys(errors).length) {
      return res.status(400).json({ error: 'Validation failed', fields: errors });
    }
    const { rows } = await pool.query(
      `UPDATE tasks SET title = $1, description = $2, priority = $3, status = $4,
         due_date = $5, updated_at = NOW()
       WHERE id = $6 AND user_id = $7 RETURNING ${SELECT_COLS}`,
      [
        body.title.trim(),
        body.description || '',
        body.priority || 'medium',
        body.status || 'todo',
        body.dueDate || null,
        id,
        req.user.id,
      ]
    );
    if (!rows.length) return res.status(404).json({ error: 'Task not found' });
    return res.json({ task: toTask(rows[0]) });
  } catch (err) {
    return next(err);
  }
});

// DELETE /api/tasks/:id
router.delete('/:id', async (req, res, next) => {
  try {
    const id = parseId(req.params.id);
    if (!id) return res.status(404).json({ error: 'Task not found' });
    const result = await pool.query('DELETE FROM tasks WHERE id = $1 AND user_id = $2', [
      id,
      req.user.id,
    ]);
    if (result.rowCount === 0) return res.status(404).json({ error: 'Task not found' });
    return res.status(204).end();
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
