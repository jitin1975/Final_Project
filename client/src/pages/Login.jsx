import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import Field from '../components/Field.jsx';
import { api } from '../api';
import { saveSession } from '../session';
import { validateLoginForm } from '../validation';

export default function Login() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [form, setForm] = useState({ email: '', password: '' });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const update = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  async function onSubmit(e) {
    e.preventDefault();
    setFormError('');
    const v = validateLoginForm(form);
    setErrors(v);
    if (Object.keys(v).length) return;
    setSubmitting(true);
    try {
      const { token, user } = await api.login(form);
      saveSession(token, user);
      navigate('/', { replace: true });
    } catch (err) {
      setFormError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="card auth-card">
      <h1>Log in</h1>
      {params.get('expired') && (
        <div className="alert alert-info" data-testid="session-expired">
          Your session has expired. Please log in again.
        </div>
      )}
      {formError && (
        <div className="alert alert-error" role="alert" data-testid="form-error">
          {formError}
        </div>
      )}
      <form onSubmit={onSubmit} noValidate data-testid="login-form">
        <Field label="Email" name="email" error={errors.email}>
          <input id="email" name="email" type="email" value={form.email} onChange={update} />
        </Field>
        <Field label="Password" name="password" error={errors.password}>
          <input
            id="password"
            name="password"
            type="password"
            value={form.password}
            onChange={update}
          />
        </Field>
        <button type="submit" className="btn btn-primary" disabled={submitting}>
          {submitting ? 'Logging in…' : 'Log in'}
        </button>
      </form>
      <p className="muted">
        New here? <Link to="/register">Create an account</Link>
      </p>
    </div>
  );
}
