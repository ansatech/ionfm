import type { ReactNode } from 'react';
import { useWorkspace } from '../../store/workspaceStore';

interface WorkspaceTopbarProps {
  title: string;
  actions?: ReactNode;
}

/** Shared top header bar for React-rendered workspace pages showing title, actions, user pill, and sign out. */
export function WorkspaceTopbar({ title, actions }: WorkspaceTopbarProps) {
  const { user, loading, refresh, onLogout } = useWorkspace();
  const initials =
    user.initials || (user.name || user.email || 'U').slice(0, 2).toUpperCase();
  const bg = user.avatarColor || '#545454';

  return (
    <header className="top">
      <h1>{title}</h1>
      <div className="topr">
        {actions}
        <button
          type="button"
          className="btn sm"
          onClick={() => {
            void refresh();
          }}
          disabled={loading}
          title="Refresh data from IonFM API"
        >
          {loading ? 'Syncing…' : 'Refresh'}
        </button>
        <div className="me">
          <span className="av" style={{ background: bg }}>
            {initials}
          </span>
          <div>
            <b>{user.name || user.email || 'User'}</b>
            <small>{user.role || 'User'}</small>
          </div>
          <button
            type="button"
            className="btn sm"
            onClick={onLogout}
            style={{ marginLeft: '8px' }}
            title="Sign out"
          >
            Sign out
          </button>
        </div>
      </div>
    </header>
  );
}
