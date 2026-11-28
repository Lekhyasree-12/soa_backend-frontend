import { useState } from 'react';
import { ShieldCheck, BarChart3, Layers, AlertTriangle } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export default function AuthPage({ notify }) {
  const { login, signup, sessionNotice, clearSessionNotice } = useAuth();
  const [mode, setMode] = useState('login');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const [form, setForm] = useState({
    username: '',
    email: '',
    password: '',
    role: 'ADMIN',
  });

  const handleChange = (field) => (e) => {
    setForm((prev) => ({ ...prev, [field]: e.target.value }));
    setError('');
    if (sessionNotice) clearSessionNotice();
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      if (mode === 'login') {
        await login({ email: form.email.trim(), password: form.password });
        notify('Welcome back to SpendWise!');
      } else {
        const msg = await signup({
          username: form.username.trim(),
          email: form.email.trim(),
          password: form.password,
          role: form.role,
        });
        notify(msg || 'Account created! You can now sign in.');
        setMode('login');
      }
    } catch (err) {
      setError(err.message || 'Authentication failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-page">
      <section className="auth-hero">
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <div className="brand-icon" style={{ width: 42, height: 42 }}>
              SW
            </div>
            <div>
              <div style={{ fontSize: 18, fontWeight: 700 }}>SpendWise</div>
              <div style={{ fontSize: 12, color: '#94a3b8' }}>Corporate Expense Analytics</div>
            </div>
          </div>

          <h1>Track every dollar against your annual corporate budget.</h1>
          <p>
            Unified dashboard for corporate expenses, categories, executive reports, and full-year
            budget variance analysis powered by your Spring Cloud microservices.
          </p>

          <div className="auth-features">
            <div className="auth-feature">
              <BarChart3 size={18} color="#818cf8" />
              <span>Yearly, quarterly, monthly &amp; category budget analysis</span>
            </div>
            <div className="auth-feature">
              <Layers size={18} color="#34d399" />
              <span>Year-over-year spending trends and threshold alerts</span>
            </div>
            <div className="auth-feature">
              <ShieldCheck size={18} color="#38bdf8" />
              <span>Role-based JWT access for Admins &amp; Employees</span>
            </div>
          </div>
        </div>

        <div style={{ fontSize: 12.5, color: '#94a3b8' }}>
          Gateway endpoint: <code style={{ color: '#e2e8f0' }}>http://localhost:8000</code>
        </div>
      </section>

      <section className="auth-panel">
        <div className="auth-card">
          <div style={{ marginBottom: 22 }}>
            <h2 style={{ margin: 0, fontSize: 22, fontWeight: 800 }}>
              {mode === 'login' ? 'Sign in to SpendWise' : 'Create your account'}
            </h2>
            <p style={{ margin: '6px 0 0', fontSize: 13.5, color: 'var(--text-muted)' }}>
              {mode === 'login'
                ? 'Enter your credentials to access expense & budget analytics.'
                : 'Register as an Employee or Admin to get started.'}
            </p>
          </div>

          <div className="tabs" style={{ width: '100%', marginBottom: 18 }}>
            <button
              type="button"
              className={`tab-btn ${mode === 'login' ? 'active' : ''}`}
              style={{ flex: 1 }}
              onClick={() => {
                setMode('login');
                setError('');
              }}
            >
              Sign In
            </button>
            <button
              type="button"
              className={`tab-btn ${mode === 'signup' ? 'active' : ''}`}
              style={{ flex: 1 }}
              onClick={() => {
                setMode('signup');
                setError('');
              }}
            >
              Sign Up
            </button>
          </div>

          {sessionNotice && (
            <div className="alert-banner warning" style={{ marginBottom: 16 }}>
              <AlertTriangle size={18} style={{ flexShrink: 0, marginTop: 1 }} />
              <span>{sessionNotice}</span>
            </div>
          )}

          {error && (
            <div className="alert-banner danger" style={{ marginBottom: 16 }}>
              <AlertTriangle size={18} style={{ flexShrink: 0, marginTop: 1 }} />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            {mode === 'signup' && (
              <div className="form-group">
                <label className="form-label" htmlFor="username">
                  Username
                </label>
                <input
                  id="username"
                  className="input"
                  type="text"
                  required
                  placeholder="e.g. alex_finance"
                  value={form.username}
                  onChange={handleChange('username')}
                />
              </div>
            )}

            <div className="form-group">
              <label className="form-label" htmlFor="email">
                Email Address
              </label>
              <input
                id="email"
                className="input"
                type="email"
                required
                placeholder="admin@company.com"
                value={form.email}
                onChange={handleChange('email')}
              />
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="password">
                Password
              </label>
              <input
                id="password"
                className="input"
                type="password"
                required
                placeholder="••••••••"
                value={form.password}
                onChange={handleChange('password')}
              />
            </div>

            {mode === 'signup' && (
              <div className="form-group">
                <label className="form-label" htmlFor="role">
                  Role
                </label>
                <select id="role" className="select" value={form.role} onChange={handleChange('role')}>
                  <option value="ADMIN">ADMIN (Full Budget, Category, Report &amp; User Control)</option>
                  <option value="EMPLOYEE">EMPLOYEE (View Analytics &amp; Add Expenses)</option>
                </select>
              </div>
            )}

            <button
              type="submit"
              className="btn btn-primary"
              style={{ marginTop: 6, padding: '11px 16px' }}
              disabled={loading}
            >
              {loading ? 'Please wait...' : mode === 'login' ? 'Sign In' : 'Create Account'}
            </button>
          </form>
        </div>
      </section>
    </div>
  );
}
