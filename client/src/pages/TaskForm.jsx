import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import Field from '../components/Field.jsx';
import { api } from '../api';
import { todayISO, validateTaskForm } from '../validation';

const EMPTY = { title: '', description: '', priority: 'medium', status: 'todo', dueDate: '' };

export default function TaskForm() {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const navigate = useNavigate();
  const [form, setForm] = useState(EMPTY);
  const [original, setOriginal] = useState(null);
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [loading, setLoading] = useState(isEdit);
  const [notFound, setNotFound] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const inFlight = useRef(false); // blocks a second submit before React re-renders

  useEffect(() => {
    if (!isEdit) return undefined;
    let active = true; // ignore responses that arrive after a newer request / unmount
    api
      .getTask(id)
      .then(({ task }) => {
        if (!active) return;
        const f = {
          title: task.title,
          description: task.description,
          priority: task.priority,
          status: task.status,
          dueDate: task.dueDate || '',
        };
        setForm(f);
        setOriginal(f);
      })
      .catch((err) => {
        if (!active) return;
        if (err.status === 404) setNotFound(true);
        else setFormError(err.message);
      })
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [id, isEdit]);

  const update = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  async function onSubmit(e) {
    e.preventDefault();
    setFormError('');
    const v = validateTaskForm(form, { originalDueDate: original?.dueDate });
    setErrors(v);
    if (Object.keys(v).length || inFlight.current) return;
    inFlight.current = true;
    setSubmitting(true);
    const payload = { ...form, dueDate: form.dueDate || null };
    try {
      if (isEdit) {
        await api.updateTask(id, payload);
        navigate('/', { state: { flash: 'Task updated' } });
      } else {
        await api.createTask(payload);
        navigate('/', { state: { flash: 'Task created' } });
      }
    } catch (err) {
      setFormError(err.message);
      setErrors(err.fields || {});
      inFlight.current = false;
      setSubmitting(false);
    }
  }

  if (loading) return <p data-testid="loading">Loading task…</p>;
  if (notFound)
    return (
      <div className="card" data-testid="not-found">
        <h2>Task not found</h2>
        <p>This task does not exist or you do not have access to it.</p>
        <Link to="/">Back to my tasks</Link>
      </div>
    );

  return (
    <div className="card">
      <h1>{isEdit ? 'Edit task' : 'New task'}</h1>
      {formError && (
        <div className="alert alert-error" role="alert" data-testid="form-error">
          {formError}
        </div>
      )}
      <form onSubmit={onSubmit} noValidate data-testid="task-form">
        <Field label="Title" name="title" error={errors.title}>
          <input id="title" name="title" value={form.title} onChange={update} maxLength={100} />
        </Field>
        <Field label="Description" name="description" error={errors.description}>
          <textarea
            id="description"
            name="description"
            rows={3}
            value={form.description}
            onChange={update}
            maxLength={500}
          />
        </Field>
        <div className="row">
          <Field label="Priority" name="priority" error={errors.priority}>
            <select id="priority" name="priority" value={form.priority} onChange={update}>
              <option value="low">Low</option>
              <option value="medium">Medium</option>
              <option value="high">High</option>
            </select>
          </Field>
          <Field label="Status" name="status" error={errors.status}>
            <select id="status" name="status" value={form.status} onChange={update}>
              <option value="todo">To do</option>
              <option value="in_progress">In progress</option>
              <option value="done">Done</option>
            </select>
          </Field>
          <Field label="Due date" name="dueDate" error={errors.dueDate}>
            <input
              id="dueDate"
              name="dueDate"
              type="date"
              min={todayISO()}
              value={form.dueDate}
              onChange={update}
            />
          </Field>
        </div>
        <div className="form-actions">
          <button
            type="submit"
            className="btn btn-primary"
            data-testid="save-task"
            disabled={submitting}
          >
            {submitting ? 'Saving…' : isEdit ? 'Save changes' : 'Create task'}
          </button>
          <Link to="/" className="btn btn-light">
            Cancel
          </Link>
        </div>
      </form>
    </div>
  );
}
