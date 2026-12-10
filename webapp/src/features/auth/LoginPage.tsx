import { useState, type FormEvent } from 'react';
import { Navigate, useLocation } from 'react-router';
import { useCurrentUser, useLogin } from '../../api/auth';
import { DEFAULT_PATH } from '../../app/navigation';
import { clean, inputProps, tidy } from '../../lib/fieldRules';
import './login.css';

export function LoginPage() {
  const { data: user } = useCurrentUser();
  const login = useLogin();
  const location = useLocation();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  const from = (location.state as { from?: string } | null)?.from ?? DEFAULT_PATH;
  if (user) return <Navigate to={from} replace />;

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    login.mutate({ email: tidy('email', email), password });
  };

  return (
    <div className="login">
      <form className="card login-card" onSubmit={onSubmit}>
        <img className="login-logo" alt="ION Group" src="/ion-logo.png" />
        <h1>Sign in</h1>
        <label className="f">
          <span>Email</span>
          <input
            className="in"
            {...inputProps('email')}
            autoComplete="username"
            value={email}
            onChange={(e) => setEmail(clean('email', e.target.value))}
            required
            autoFocus
          />
        </label>
        <label className="f">
          <span>Password</span>
          <input
            className="in"
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
        </label>
        {login.isError && (
          <p className="login-error" role="alert">
            {login.error.message || 'Sign-in failed'}
          </p>
        )}
        <button className="btn go" type="submit" disabled={login.isPending}>
          {login.isPending ? 'Signing in…' : 'Sign in'}
        </button>
      </form>
    </div>
  );
}
