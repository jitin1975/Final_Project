const jwt = require('jsonwebtoken');
const { pool } = require('../db');

// The signing secret must come from the environment. A built-in fallback is allowed only
// for local development so that a production deployment can never run with a known key.
if (!process.env.JWT_SECRET && process.env.NODE_ENV === 'production') {
  throw new Error('JWT_SECRET environment variable is required in production');
}
if (!process.env.JWT_SECRET) {
  console.warn('WARNING: JWT_SECRET not set - using an insecure development secret.');
}
const JWT_SECRET = process.env.JWT_SECRET || 'dev-only-insecure-secret';

function signToken(user) {
  return jwt.sign({ userId: user.id }, JWT_SECRET, { expiresIn: '2h' });
}

// Protects routes: requires "Authorization: Bearer <token>".
async function requireAuth(req, res, next) {
  const header = req.headers.authorization || '';
  const [scheme, token] = header.split(' ');
  if (scheme !== 'Bearer' || !token) {
    return res.status(401).json({ error: 'Authentication required' });
  }
  let payload;
  try {
    payload = jwt.verify(token, JWT_SECRET);
  } catch {
    return res.status(401).json({ error: 'Session expired or invalid. Please log in again.' });
  }
  try {
    const { rows } = await pool.query('SELECT id, name, email FROM users WHERE id = $1', [
      payload.userId,
    ]);
    if (rows.length === 0) {
      return res.status(401).json({ error: 'Session is invalid. Please log in again.' });
    }
    req.user = rows[0];
    return next();
  } catch (err) {
    // A database problem is not the user's fault: do not end their session.
    return next(err);
  }
}

module.exports = { requireAuth, signToken, JWT_SECRET };
