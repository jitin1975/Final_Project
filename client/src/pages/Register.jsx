import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import Field from '../components/Field.jsx';
import { api } from '../api';
import { saveSession } from '../session';
import { validateRegisterForm } from '../validation';

export default function Register() {
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: '', email: '', password: '', confirmPassword: '' });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const update = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  async function onSubmit(e) {
    e.preventDefault();
    setFormError('');
    const v = validateRegisterForm(form);
    setErrors(v);
    if (Object.keys(v).length) return;
    setSubmitting(true);
    try {
      const { token, user } = await api.register({
        name: form.name,
        email: form.email,
        password: form.password,
      });
      saveSession(token, user);
      navigate('/', { replace: true, state: { flash: `Welcome to TaskFlow, ${user.name}!` } });
    } catch (err) {
      setFormError(err.message);
      setErrors(err.fields || {});
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="card auth-card">
      <h1>Create your account</h1>
      {formError && (
        <div className="alert alert-error" role="alert" data-testid="form-error">
          {formError}
        </div>
      )}
      <form onSubmit={onSubmit} noValidate data-testid="register-form">
        <Field label="Full name" name="name" error={errors.name}>
          <input id="name" name="name" value={form.name} onChange={update} maxLength={60} />
        </Field>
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
            maxLength={64}
          />
        </Field>
        <Field label="Confirm password" name="confirmPassword" error={errors.confirmPassword}>
          <input
            id="confirmPassword"
            name="confirmPassword"
            type="password"
            value={form.confirmPassword}
            onChange={update}
            maxLength={64}
          />
        </Field>
        <button type="submit" className="btn btn-primary" disabled={submitting}>
          {submitting ? 'Creating account…' : 'Sign up'}
        </button>
      </form>
      <p className="muted">
        Already have an account? <Link to="/login">Log in</Link>
      </p>
    </div>
  );
}
