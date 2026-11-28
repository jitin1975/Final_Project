// Server-side validation rules.
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const PRIORITIES = ['low', 'medium', 'high'];
const STATUSES = ['todo', 'in_progress', 'done'];

function validateRegister({ name, email, password }) {
  const errors = {};
  if (typeof name !== 'string' || name.trim().length < 2 || name.trim().length > 60) {
    errors.name = 'Name must be 2-60 characters';
  }
  if (typeof email !== 'string' || !EMAIL_RE.test(email)) {
    errors.email = 'Enter a valid email address';
  }
  if (
    typeof password !== 'string' ||
    password.length < 8 ||
    password.length > 64 ||
    !/[A-Za-z]/.test(password) ||
    !/\d/.test(password)
  ) {
    errors.password = 'Password must be 8-64 characters with at least one letter and one number';
  }
  return errors;
}

// Today's date (server local time) as YYYY-MM-DD.
function todayISO() {
  const d = new Date();
  const local = new Date(d.getTime() - d.getTimezoneOffset() * 60000);
  return local.toISOString().slice(0, 10);
}

// True only for a real calendar date in YYYY-MM-DD form (rejects e.g. 2030-02-30).
function isRealDate(value) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!m) return false;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const dt = new Date(Date.UTC(y, mo - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === mo - 1 && dt.getUTCDate() === d;
}

// `existingDueDate` is passed on update so an already-overdue task can still be edited
// (e.g. marked done) without being forced to change its due date.
function validateTask(body, { existingDueDate = null } = {}) {
  const errors = {};
  const { title, description = '', priority = 'medium', status = 'todo', dueDate } = body;
  if (typeof title !== 'string' || title.trim().length === 0) {
    errors.title = 'Title is required';
  } else if (title.trim().length > 100) {
    errors.title = 'Title must be at most 100 characters';
  }
  if (typeof description !== 'string' || description.length > 500) {
    errors.description = 'Description must be at most 500 characters';
  }
  if (!PRIORITIES.includes(priority)) {
    errors.priority = 'Priority must be low, medium or high';
  }
  if (!STATUSES.includes(status)) {
    errors.status = 'Status must be todo, in_progress or done';
  }
  if (dueDate !== undefined && dueDate !== null && dueDate !== '') {
    if (typeof dueDate !== 'string' || !isRealDate(dueDate)) {
      errors.dueDate = 'Due date must be a valid date (YYYY-MM-DD)';
    } else if (dueDate < todayISO() && dueDate !== existingDueDate) {
      errors.dueDate = 'Due date cannot be in the past';
    }
  }
  return errors;
}

module.exports = { validateRegister, validateTask, todayISO, PRIORITIES, STATUSES };
