import { useState, type ReactNode } from 'react';
import { useCurrentUser, useLogout } from '../../api/auth';
import type { UserRole } from '../../types/api';
import { Avatar } from '../ui/Avatar';
import { Icon } from '../ui/Icon';
import { useLocation, useNavigate } from 'react-router';
import { PAGES } from '../../app/navigation';
import { useReportsToReview } from '../../features/jobreports/reportsApi';

const ENGINEER_APP_URL = 'https://ionfm-mobile.ansatech.uk/';

const ROLE_LABEL: Record<UserRole, string> = {
  DIRECTOR: 'Director',
  OFFICE: 'Office',
  ENGINEER: 'Engineer',
  SUBCONTRACTOR: 'Subcontractor',
};

type TopbarProps = {
  title: ReactNode;
  /** Shown above the title, as on the dashboard ("Monday 2nd November 2026"); the search is then left out. */
  date?: string;
  /** Optional extra controls shown before the right-hand group. */
  children?: ReactNode;
};

/** Page header (the prototype's final topbar): title, global search, engineer app, job reports and user. */
export function Topbar({ title, date, children }: TopbarProps) {
  const { data: user } = useCurrentUser();
  const logout = useLogout();
  const navigate = useNavigate();
  const onReports = useLocation().pathname.startsWith(PAGES.jreports.path);
  const [query, setQuery] = useState('');
  /** Job reports waiting to be checked and sent. */
  const reportsToReview = useReportsToReview();

  return (
    <div className="top">
      {date ? (
        <div className="dhwrap">
          <span className="dhdate">{date}</span>
          <h1>{title}</h1>
        </div>
      ) : (
        <h1>{title}</h1>
      )}
      {!date && (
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
      )}
      {children}
      <div className="topr">
        <a className="btn phtop" href={ENGINEER_APP_URL} target="_blank" rel="noreferrer">
          <svg
            viewBox="0 0 24 24"
            className="ico"
            fill="none"
            stroke="currentColor"
            strokeWidth={1.8}
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <rect x="6" y="2.5" width="12" height="19" rx="2.5" />
            <path d="M10.5 18.5h3" />
          </svg>
          Engineer app
        </a>
        <button
          type="button"
          className={onReports ? 'btn rptop on' : 'btn rptop'}
          title="Job reports to check and send"
          onClick={() => navigate(PAGES.jreports.path)}
        >
          <Icon name="doc" />
          Job reports
          {reportsToReview > 0 && <span className="c">{reportsToReview}</span>}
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
              onClick={() => logout.mutate(undefined, { onSettled: () => navigate('/login', { replace: true }) })}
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
