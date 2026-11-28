import { useCallback, useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { api } from '../api';
import { todayISO } from '../validation';

const STATUS_LABELS = { todo: 'To do', in_progress: 'In progress', done: 'Done' };

export default function Dashboard() {
  const location = useLocation();
  const navigate = useNavigate();
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [flash, setFlash] = useState(location.state?.flash || '');
  const [status, setStatus] = useState('');
  const [search, setSearch] = useState('');
  const [query, setQuery] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await api.listTasks({ status, q: query });
      setTasks(data.tasks);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [status, query]);

  useEffect(() => {
    load();
  }, [load]);

  // The flash message travels in history state; clear it so a reload does not repeat it.
  useEffect(() => {
    if (location.state?.flash) navigate(location.pathname, { replace: true, state: null });
  }, [location, navigate]);

  async function toggleDone(task) {
    setError('');
    try {
      const next = task.status === 'done' ? 'todo' : 'done';
      const { task: updated } = await api.updateTask(task.id, { ...task, status: next });
      // Drop the task from the list if it no longer matches the active status filter.
      setTasks((ts) =>
        ts
          .map((t) => (t.id === updated.id ? updated : t))
          .filter((t) => !status || t.status === status)
      );
      setFlash(next === 'done' ? 'Task marked as done' : 'Task reopened');
    } catch (err) {
      setError(err.message);
    }
  }

  async function remove(task) {
    if (!window.confirm(`Delete "${task.title}"? This cannot be undone.`)) return;
    setError('');
    try {
      await api.deleteTask(task.id);
      setTasks((ts) => ts.filter((t) => t.id !== task.id));
      setFlash('Task deleted');
    } catch (err) {
      if (err.status === 404) {
        // Already deleted in another tab/device: just bring the list up to date.
        setTasks((ts) => ts.filter((t) => t.id !== task.id));
        setFlash('Task was already deleted');
      } else {
        setError(err.message);
      }
    }
  }

  const today = todayISO();

  return (
    <section>
      <div className="toolbar">
        <h1>My tasks</h1>
        <Link to="/tasks/new" className="btn btn-primary" data-testid="new-task">
          + New task
        </Link>
      </div>

      {flash && (
        <div className="alert alert-success" data-testid="flash">
          {flash}
        </div>
      )}
      {error && (
        <div className="alert alert-error" role="alert" data-testid="error-banner">
          {error}{' '}
          <button type="button" className="btn btn-light" onClick={load} data-testid="retry">
            Retry
          </button>
        </div>
      )}

      <div className="filters">
        <label htmlFor="status-filter">Status</label>
        <select
          id="status-filter"
          value={status}
          onChange={(e) => setStatus(e.target.value)}
          data-testid="status-filter"
        >
          <option value="">All</option>
          <option value="todo">To do</option>
          <option value="in_progress">In progress</option>
          <option value="done">Done</option>
        </select>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            setQuery(search.trim());
          }}
          className="search"
        >
          <input
            placeholder="Search tasks"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            data-testid="search-input"
            aria-label="Search tasks"
          />
          <button type="submit" className="btn btn-light" data-testid="search-button">
            Search
          </button>
        </form>
      </div>

      {loading ? (
        <p data-testid="loading">Loading tasks…</p>
      ) : tasks.length === 0 && error ? null : tasks.length === 0 ? (
        <p className="muted" data-testid="empty-state">
          No tasks found. Create your first task!
        </p>
      ) : (
        <>
          <p className="muted" data-testid="task-count">
            {tasks.length} {tasks.length === 1 ? 'task' : 'tasks'}
          </p>
          <ul className="task-list" data-testid="task-list">
            {tasks.map((t) => {
              const overdue = t.dueDate && t.dueDate < today && t.status !== 'done';
              return (
                <li key={t.id} className={`task ${t.status}`} data-testid="task-item">
                  <div className="task-main">
                    <h3 data-testid="task-title">{t.title}</h3>
                    {t.description && <p data-testid="task-description">{t.description}</p>}
                    <div className="meta">
                      <span className={`badge ${t.priority}`} data-testid="task-priority">
                        {t.priority}
                      </span>
                      <span data-testid="task-status">{STATUS_LABELS[t.status]}</span>
                      {t.dueDate && (
                        <span className={overdue ? 'overdue' : ''} data-testid="task-due">
                          Due {t.dueDate}
                          {overdue ? ' (overdue)' : ''}
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="task-actions">
                    <button
                      type="button"
                      className="btn btn-light"
                      onClick={() => toggleDone(t)}
                      data-testid="toggle-done"
                    >
                      {t.status === 'done' ? 'Reopen' : 'Mark done'}
                    </button>
                    <Link to={`/tasks/${t.id}/edit`} className="btn btn-light" data-testid="edit">
                      Edit
                    </Link>
                    <button
                      type="button"
                      className="btn btn-danger"
                      onClick={() => remove(t)}
                      data-testid="delete"
                    >
                      Delete
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        </>
      )}
    </section>
  );
}
