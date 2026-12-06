import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Eye, EyeOff } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export function RegisterPage() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState('OFFICE');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');

    if (name.trim().length < 2) {
      setError('Please enter your full name.');
      return;
    }
    if (password.length < 8) {
      setError('Password must be at least 8 characters.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setBusy(true);
    try {
      await register({ name: name.trim(), email: email.trim(), password, role });
      navigate('/', { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Registration failed');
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
            <h1 className="text-xl font-bold text-[var(--head)]">Create Account</h1>
            <p className="text-xs text-[var(--muted)]">ION Group Facilities Management</p>
          </div>
        </div>

        <form onSubmit={onSubmit} className="space-y-4">
          <div>
            <label htmlFor="reg-name" className="block text-xs font-semibold text-[var(--head)] mb-1">
              Full Name
            </label>
            <input
              id="reg-name"
              type="text"
              required
              autoComplete="name"
              placeholder="e.g. Sarah Jenkins"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full px-3 py-2 text-sm rounded-lg border border-[var(--line)] focus:outline-none focus:border-[var(--limeDeep)]"
            />
          </div>

          <div>
            <label htmlFor="reg-email" className="block text-xs font-semibold text-[var(--head)] mb-1">
              Work Email
            </label>
            <input
              id="reg-email"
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
            <label htmlFor="reg-role" className="block text-xs font-semibold text-[var(--head)] mb-1">
              Role
            </label>
            <select
              id="reg-role"
              value={role}
              onChange={(e) => setRole(e.target.value)}
              className="w-full px-3 py-2 text-sm rounded-lg border border-[var(--line)] bg-white focus:outline-none focus:border-[var(--limeDeep)]"
            >
              <option value="OFFICE">Office / Coordinator</option>
              <option value="ENGINEER">Engineer</option>
              <option value="SUBCONTRACTOR">Subcontractor</option>
            </select>
          </div>

          <div>
            <label htmlFor="reg-password" className="block text-xs font-semibold text-[var(--head)] mb-1">
              Password (min. 8 characters)
            </label>
            <div className="relative">
              <input
                id="reg-password"
                type={showPw ? 'text' : 'password'}
                required
                minLength={8}
                autoComplete="new-password"
                placeholder="Create a strong password"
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

          <div>
            <label htmlFor="reg-confirm" className="block text-xs font-semibold text-[var(--head)] mb-1">
              Confirm Password
            </label>
            <input
              id="reg-confirm"
              type={showPw ? 'text' : 'password'}
              required
              minLength={8}
              autoComplete="new-password"
              placeholder="Re-enter your password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className="w-full px-3 py-2 text-sm rounded-lg border border-[var(--line)] focus:outline-none focus:border-[var(--limeDeep)]"
            />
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
            {busy ? 'Creating account...' : 'Create account'}
          </button>
        </form>

        <div className="mt-6 pt-4 border-t border-[var(--line2)] text-xs text-[var(--muted)] text-center">
          Already have an account?{' '}
          <Link to="/login" className="text-[var(--limeInk)] font-semibold hover:underline">
            Sign in
          </Link>
        </div>
      </div>
    </div>
  );
}
