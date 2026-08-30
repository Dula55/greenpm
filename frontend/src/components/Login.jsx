import React, { useState } from 'react';
import api from '../utils/api.js';

export default function Login({ onLoggedIn }) {
  const [mode, setMode] = useState('login'); // 'login' | 'register'
  const [form, setForm] = useState({ full_name: '', email: '', password: '' });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const update = (field) => (e) => setForm((f) => ({ ...f, [field]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      if (mode === 'login') {
        const { data } = await api.post('/auth/login', { email: form.email, password: form.password });
        localStorage.setItem('greenpm_token', data.token);
        localStorage.setItem('greenpm_user', JSON.stringify(data.user));
        onLoggedIn(data.user);
      } else {
        await api.post('/auth/register', form);
        setMode('login');
        setError('Account created. Please log in.');
      }
    } catch (err) {
      setError(err.response?.data?.error || 'Something went wrong. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="login-screen">
      <div className="login-card">
        <div className="brand"><span className="brand-leaf">🌿</span> nsukPM</div>
        <p style={{ color: '#6b7480', fontSize: '0.85rem', marginTop: -6, marginBottom: 18 }}>
          Project Management &amp; Sustainability Suite
        </p>

        <form onSubmit={submit}>
          {mode === 'register' && (
            <div className="field" style={{ marginBottom: 10 }}>
              <label>Full name</label>
              <input value={form.full_name} onChange={update('full_name')} required placeholder="Dula A." />
            </div>
          )}
          <div className="field" style={{ marginBottom: 10 }}>
            <label>Email</label>
            <input type="email" value={form.email} onChange={update('email')} required placeholder="you@company.com" />
          </div>
          <div className="field" style={{ marginBottom: 10 }}>
            <label>Password</label>
            <input type="password" value={form.password} onChange={update('password')} required minLength={8} placeholder="••••••••" />
          </div>

          {error && <div className="field error" style={{ marginBottom: 10 }}>{error}</div>}

          <button className="btn btn-green" type="submit" style={{ width: '100%' }} disabled={loading}>
            {loading ? 'Please wait…' : mode === 'login' ? 'Log In' : 'Create Account'}
          </button>
        </form>

        <button
          className="btn btn-outline"
          style={{ width: '100%', marginTop: 10 }}
          onClick={() => { setMode(mode === 'login' ? 'register' : 'login'); setError(''); }}
        >
          {mode === 'login' ? 'Create a new account' : 'Back to login'}
        </button>

        <div className="login-hint">
          Demo login (after running <code>npm run seed</code> on the backend):<br />
          <strong>admin@greenpm.local</strong> / <strong>Password123!</strong>
        </div>
      </div>
    </div>
  );
}
