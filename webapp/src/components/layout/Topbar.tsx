import { useState, type ReactNode } from 'react';
import { useCurrentUser, useLogout } from '../../api/auth';
import type { UserRole } from '../../types/api';
import { Avatar } from '../ui/Avatar';
import { Icon } from '../ui/Icon';
import { useShell } from './ShellContext';

const ENGINEER_APP_URL = 'https://ionfm-mobile.ansatech.uk/';

const ROLE_LABEL: Record<UserRole, string> = {
  DIRECTOR: 'Director',
  OFFICE: 'Office',
  ENGINEER: 'Engineer',
  SUBCONTRACTOR: 'Subcontractor',
};

type TopbarProps = {
  title: ReactNode;
  /** Optional extra controls shown before the right-hand group. */
  children?: ReactNode;
};

/** Page header: title, global search, engineer app link, notifications and user. */
export function Topbar({ title, children }: TopbarProps) {
  const { data: user } = useCurrentUser();
  const logout = useLogout();
  const { openNotifications } = useShell();
  const [query, setQuery] = useState('');
  const unread = 0; // Notifications have no API yet.

  return (
    <div className="top">
      <h1>{title}</h1>
      <label className="gsearch">
        <Icon name="search" />
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search jobs, quotes, clients, assets"
          autoComplete="off"
          aria-label="Search everything"
        />
      </label>
      {children}
      <div className="topr">
        <a className="btn phtop" href={ENGINEER_APP_URL} target="_blank" rel="noreferrer">
          <svg viewBox="0 0 24 24" className="ico" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <rect x="6" y="2.5" width="12" height="19" rx="2.5" />
            <path d="M10.5 18.5h3" />
          </svg>
          Engineer app
        </a>
        <button type="button" className="circ" onClick={openNotifications} aria-label={`Notifications, ${unread} unread`}>
          <Icon name="bell" />
          {unread > 0 && <span className="dot">{unread}</span>}
        </button>
        {user && (
          <div className="me">
            <Avatar initials={user.initials} color={user.avatarColor} />
            <div>
              <b>{user.name}</b>
              <small>{ROLE_LABEL[user.role]}</small>
            </div>
            <button
              type="button"
              className="linkb"
              onClick={() => logout.mutate()}
              disabled={logout.isPending}
              aria-label="Sign out"
            >
              Sign out
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
