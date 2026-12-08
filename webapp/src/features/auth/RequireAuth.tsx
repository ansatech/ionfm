import { Navigate, Outlet, useLocation } from 'react-router';
import { useCurrentUser } from '../../api/auth';

/** Renders child routes for a signed-in user; otherwise sends them to /login. */
export function RequireAuth() {
  const { data: user, isPending, isError, error, refetch } = useCurrentUser();
  const location = useLocation();

  if (isPending) return null;

  if (isError) {
    return (
      <div className="login">
        <div className="card login-card" role="alert">
          <h1>Can't reach the server</h1>
          <p className="hint">{error.message}</p>
          <button type="button" className="btn go" onClick={() => refetch()}>
            Try again
          </button>
        </div>
      </div>
    );
  }

  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />;

  return <Outlet />;
}
