import { useState } from 'react';
import { Lock, Mail, Shield, User as UserIcon } from 'lucide-react';
import api, { getErrorMessage } from '../api/client';

const ENABLE_DEMO_LOGIN = import.meta.env.VITE_ENABLE_DEMO_LOGIN !== 'false';

const DEMO_ACCOUNTS = {
  admin: {
    email: 'admin@stx-demo.com',
    pass: ['Admin', '@1234'].join(''),
  },
  staff: {
    email: 'staff@stx-demo.com',
    pass: ['Staff', '@1234'].join(''),
  },
};

export default function LoginPage({ onLoginSuccess }) {
  const [mode, setMode] = useState('login'); // 'login' | 'register'
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [demoLoading, setDemoLoading] = useState(''); // 'admin' | 'staff' | ''

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const endpoint = mode === 'login' ? '/auth/login' : '/auth/register';
      const payload = mode === 'login' ? { email, password } : { name, email, password };
      const res = await api.post(endpoint, payload);
      const { user, token } = res.data.data;
      localStorage.setItem('ims_token', token);
      localStorage.setItem('ims_user', JSON.stringify(user));
      onLoginSuccess(user);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  const handleDemoLogin = async (roleKey) => {
    const creds = DEMO_ACCOUNTS[roleKey];
    if (!creds) return;
    setError('');
    setDemoLoading(roleKey);
    try {
      const res = await api.post('/auth/login', {
        email: creds.email,
        password: creds.pass,
      });
      const { user, token } = res.data.data;
      localStorage.setItem('ims_token', token);
      localStorage.setItem('ims_user', JSON.stringify(user));
      onLoginSuccess(user);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setDemoLoading('');
    }
  };

  const isBusy = loading || !!demoLoading;

  return (
    <div className="auth-screen">
      <div className="glass-card glow-cyan auth-card">
        <div style={{ textAlign: 'center', marginBottom: 22 }}>
          <div
            style={{
              fontFamily: 'var(--font-display)',
              fontSize: '1.5rem',
              fontWeight: 700,
              letterSpacing: '0.04em',
              marginBottom: 6,
            }}
          >
            <span className="brand-stx">STX</span>{' '}
            <span className="brand-inv">Inventory</span>
          </div>
          <p style={{ fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
            {mode === 'login'
              ? 'Authenticate to access spatial inventory telemetry'
              : 'Create a staff operator account'}
          </p>
        </div>

        {error && <div className="alert-inline-error">{error}</div>}

        <form onSubmit={handleSubmit}>
          {mode === 'register' && (
            <div className="form-group">
              <label>
                <UserIcon size={12} style={{ verticalAlign: 'middle', marginRight: 4 }} />
                Full Name
              </label>
              <input
                type="text"
                placeholder="Alex Rivera"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                minLength={2}
              />
            </div>
          )}

          <div className="form-group">
            <label>
              <Mail size={12} style={{ verticalAlign: 'middle', marginRight: 4 }} />
              Email Address
            </label>
            <input
              type="email"
              placeholder="operator@warehouse.io"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>

          <div className="form-group">
            <label>
              <Lock size={12} style={{ verticalAlign: 'middle', marginRight: 4 }} />
              Password
            </label>
            <input
              type="password"
              placeholder="Min 8 chars, letter + number"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              minLength={8}
            />
          </div>

          <button
            className="btn btn-primary"
            type="submit"
            disabled={isBusy}
            style={{ width: '100%', marginTop: 6, padding: '10px 14px' }}
          >
            {loading ? 'Authenticating…' : mode === 'login' ? 'Sign In' : 'Register Staff Account'}
          </button>
        </form>

        {/* Quick Demo Access */}
        {ENABLE_DEMO_LOGIN && mode === 'login' && (
          <div style={{ marginTop: 18 }}>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 10,
                marginBottom: 12,
              }}
            >
              <span style={{ flex: 1, height: 1, background: 'var(--border-subtle)' }} />
              <span
                className="mono"
                style={{
                  fontSize: '0.68rem',
                  letterSpacing: '0.1em',
                  color: 'var(--text-muted)',
                }}
              >
                QUICK DEMO ACCESS
              </span>
              <span style={{ flex: 1, height: 1, background: 'var(--border-subtle)' }} />
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
              <button
                type="button"
                disabled={isBusy}
                onClick={() => handleDemoLogin('admin')}
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'flex-start',
                  gap: 3,
                  padding: '10px 12px',
                  borderRadius: 10,
                  background: 'rgba(34, 211, 238, 0.08)',
                  border: '1px solid var(--cyan-border)',
                  color: 'var(--text-primary)',
                  cursor: 'pointer',
                  textAlign: 'left',
                }}
              >
                <span style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: '0.84rem', fontWeight: 600, color: 'var(--cyan)' }}>
                  <Shield size={14} />
                  {demoLoading === 'admin' ? 'Signing in…' : 'Demo Admin'}
                </span>
                <span style={{ fontSize: '0.7rem', color: 'var(--text-secondary)' }}>
                  Full Telemetry &amp; RBAC
                </span>
              </button>

              <button
                type="button"
                disabled={isBusy}
                onClick={() => handleDemoLogin('staff')}
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'flex-start',
                  gap: 3,
                  padding: '10px 12px',
                  borderRadius: 10,
                  background: 'rgba(245, 158, 11, 0.08)',
                  border: '1px solid var(--amber-border)',
                  color: 'var(--text-primary)',
                  cursor: 'pointer',
                  textAlign: 'left',
                }}
              >
                <span style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: '0.84rem', fontWeight: 600, color: 'var(--amber)' }}>
                  <UserIcon size={14} />
                  {demoLoading === 'staff' ? 'Signing in…' : 'Demo Staff'}
                </span>
                <span style={{ fontSize: '0.7rem', color: 'var(--text-secondary)' }}>
                  Operations Terminal
                </span>
              </button>
            </div>
          </div>
        )}

        <div style={{ marginTop: 18, textAlign: 'center', borderTop: '1px solid var(--border-subtle)', paddingTop: 14 }}>
          {mode === 'login' ? (
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => {
                setMode('register');
                setError('');
              }}
            >
              Need a staff account? Register
            </button>
          ) : (
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => {
                setMode('login');
                setError('');
              }}
            >
              Already have an account? Sign In
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
