import { useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

// One component for both forms; `mode` decides the fields and the endpoint.
export default function AuthPage({ mode }) {
  const isRegister = mode === 'register';
  const { status, login, register } = useAuth();
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [error, setError] = useState(null);
  const [fieldErrors, setFieldErrors] = useState({});
  const [busy, setBusy] = useState(false);

  if (status === 'signed-in') return <Navigate to="/" replace />;

  const update = (e) => setForm((f) => ({ ...f, [e.target.name]: e.target.value }));

  async function onSubmit(e) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setFieldErrors({});
    try {
      const { name, email, password } = form;
      await (isRegister ? register({ name, email, password }) : login({ email, password }));
    } catch (err) {
      setError(err.message);
      // Map server validation details onto the matching inputs.
      if (err.code === 'VALIDATION_ERROR' && Array.isArray(err.details)) {
        setFieldErrors(Object.fromEntries(err.details.map((d) => [d.path, d.message])));
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="auth">
      <section className="auth-intro rise">
        <p className="eyebrow-deva">
          <span className="deva" lang="sa">पत्र</span>
          <em>patra</em>
          <span>· a leaf, a page</span>
        </p>
        <h1>Quill</h1>
        <p className="tagline">Pages within pages, written in blocks.</p>
        <p className="lede">
          A quiet workspace for notes and documents. Nest a spec under its project and the meeting notes under the
          spec, write in headings, to-dos and lists, and find any of it again with search.
        </p>
      </section>

      <form className="panel auth-card rise rise-2" onSubmit={onSubmit} noValidate>
        <h2>{isRegister ? 'Create your workspace' : 'Welcome back'}</h2>
        {isRegister && (
          <Field label="Name" name="name" value={form.name} onChange={update} error={fieldErrors.name} autoComplete="name" />
        )}
        <Field label="Email" name="email" type="email" value={form.email} onChange={update} error={fieldErrors.email} autoComplete="email" />
        <Field
          label="Password"
          name="password"
          type="password"
          value={form.password}
          onChange={update}
          error={fieldErrors.password}
          autoComplete={isRegister ? 'new-password' : 'current-password'}
          hint={isRegister ? 'At least 8 characters' : undefined}
        />
        {error && !Object.keys(fieldErrors).length && <p className="form-error" role="alert">{error}</p>}
        <button className="btn btn-primary btn-block" disabled={busy}>
          {busy ? 'Please wait…' : isRegister ? 'Create account' : 'Sign in'}
        </button>
        <p className="muted small">
          {isRegister ? 'Already have an account? ' : 'New to Quill? '}
          <Link to={isRegister ? '/login' : '/register'}>{isRegister ? 'Sign in' : 'Create an account'}</Link>
        </p>
      </form>
    </main>
  );
}

function Field({ label, name, error, hint, ...props }) {
  const describedBy = error ? `${name}-error` : hint ? `${name}-hint` : undefined;
  return (
    <label className="field">
      <span>{label}</span>
      <input name={name} aria-invalid={Boolean(error)} aria-describedby={describedBy} required {...props} />
      {error ? (
        <small id={`${name}-error`} className="field-error">{error}</small>
      ) : (
        hint && <small id={`${name}-hint`} className="muted">{hint}</small>
      )}
    </label>
  );
}
