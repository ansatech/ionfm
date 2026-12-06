import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Eye, EyeOff } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      await login(email.trim(), password);
      navigate('/', { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Invalid email or password');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="min-h-screen bg-[var(--ground)] flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white rounded-2xl border border-[var(--line)] shadow-sm p-8">
        <div className="flex items-center gap-3 mb-6">
          <div className="w-10 h-10 rounded-xl bg-[var(--lime)] flex items-center justify-center text-white font-extrabold">
            ION
          </div>
          <div>
            <h1 className="text-xl font-bold text-[var(--head)]">ION Group</h1>
            <p className="text-xs text-[var(--muted)]">Sign in to Facilities Management</p>
          </div>
        </div>

        <form onSubmit={onSubmit} className="space-y-4">
          <div>
            <label htmlFor="login-email" className="block text-xs font-semibold text-[var(--head)] mb-1">
              Work Email
            </label>
            <input
              id="login-email"
              type="email"
              required
              autoComplete="email"
              placeholder="name@iongroup.co.uk"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full px-3 py-2 text-sm rounded-lg border border-[var(--line)] focus:outline-none focus:border-[var(--limeDeep)]"
            />
          </div>

          <div>
            <label htmlFor="login-password" className="block text-xs font-semibold text-[var(--head)] mb-1">
              Password
            </label>
            <div className="relative">
              <input
                id="login-password"
                type={showPw ? 'text' : 'password'}
                required
                autoComplete="current-password"
                placeholder="Enter your password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full pl-3 pr-10 py-2 text-sm rounded-lg border border-[var(--line)] focus:outline-none focus:border-[var(--limeDeep)]"
              />
              <button
                type="button"
                onClick={() => setShowPw((v) => !v)}
                aria-label={showPw ? 'Hide password' : 'Show password'}
                className="absolute right-2.5 top-2.5 text-[var(--muted)] hover:text-[var(--head)]"
              >
                {showPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {error && (
            <div role="alert" className="text-xs text-[var(--redInk)] bg-[var(--redSoft)] border border-[#F2C4C1] rounded-lg px-3 py-2">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={busy}
            className="w-full py-2.5 rounded-lg bg-[var(--lime)] hover:bg-[var(--limeDeep)] text-white font-semibold text-sm transition-colors disabled:opacity-60"
          >
            {busy ? 'Signing in...' : 'Sign in'}
          </button>
        </form>

        <div className="mt-6 pt-4 border-t border-[var(--line2)] text-xs text-[var(--muted)] flex items-center justify-between">
          <span>
            New to ION Group?{' '}
            <Link to="/register" className="text-[var(--limeInk)] font-semibold hover:underline">
              Create an account
            </Link>
          </span>
          <a href="/prototype" target="_blank" rel="noreferrer" className="hover:underline">
            Prototype
          </a>
        </div>
      </div>
    </div>
  );
}
