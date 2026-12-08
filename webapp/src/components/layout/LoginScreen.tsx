import { useState, type FormEvent } from 'react';
import ionLogo from '../../assets/ion-logo.png';
import { authApi, type AuthUser } from '../../api/client';

interface LoginScreenProps {
  onSuccess: (user: AuthUser) => void;
}

export function LoginScreen({ onSuccess }: LoginScreenProps) {
  const [email, setEmail] = useState('sajid@xflares.uk');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await authApi.login(email.trim(), password);
      onSuccess(res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div
      style={{
        minHeight: '100vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '24px',
        background: 'var(--ground)',
      }}
    >
      <div
        style={{
          width: '100%',
          maxWidth: '400px',
          background: 'var(--card)',
          borderRadius: '24px',
          padding: '32px',
          border: '1px solid var(--line)',
          boxShadow: '0 12px 32px rgba(47, 49, 51, 0.06)',
        }}
      >
        <div style={{ marginBottom: '24px' }}>
          <img src={ionLogo} alt="ION Group" style={{ width: '140px', height: 'auto', display: 'block' }} />
          <h1 style={{ fontSize: '20px', fontWeight: 700, margin: '18px 0 4px', color: 'var(--head)' }}>
            Sign in to ION Group Jobs
          </h1>
          <p style={{ margin: 0, fontSize: '13px', color: 'var(--muted)' }}>
            Connected to the live IonFM backend API
          </p>
        </div>

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <label style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
            <span style={{ fontSize: '12px', fontWeight: 600, color: 'var(--head)' }}>Email</span>
            <input
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@iongroup.co.uk"
              style={{
                height: '40px',
                padding: '0 12px',
                borderRadius: '10px',
                border: '1px solid var(--line)',
                background: 'var(--soft)',
                outline: 'none',
              }}
            />
          </label>

          <label style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
            <span style={{ fontSize: '12px', fontWeight: 600, color: 'var(--head)' }}>Password</span>
            <input
              type="password"
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter your password"
              style={{
                height: '40px',
                padding: '0 12px',
                borderRadius: '10px',
                border: '1px solid var(--line)',
                background: 'var(--soft)',
                outline: 'none',
              }}
            />
          </label>

          {error && (
            <div
              role="alert"
              style={{
                padding: '10px 12px',
                borderRadius: '10px',
                background: 'var(--redSoft)',
                border: '1px solid var(--redLine)',
                color: 'var(--redInk)',
                fontSize: '13px',
                fontWeight: 500,
              }}
            >
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            style={{
              marginTop: '6px',
              height: '42px',
              borderRadius: '12px',
              border: 'none',
              background: 'var(--lime)',
              color: '#1E2D08',
              fontWeight: 700,
              fontSize: '14px',
              opacity: loading ? 0.7 : 1,
            }}
          >
            {loading ? 'Signing in…' : 'Sign in'}
          </button>
        </form>
      </div>
    </div>
  );
}
