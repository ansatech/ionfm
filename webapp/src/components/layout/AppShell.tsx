import type { ReactNode } from 'react';
import ionLogo from '../../assets/ion-logo.png';
import { SidebarNav } from './SidebarNav';
import { TodaySummaryCard } from './TodaySummaryCard';

interface AppShellProps {
  reactContent?: ReactNode;
}

/** Main IonFM workspace layout shell with floating sidebar, main stage, drawer, modal, and toast. */
export function AppShell({ reactContent }: AppShellProps) {
  const hasReactContent = Boolean(reactContent);

  return (
    <>
      <div className="app">
        <aside className="side" aria-label="Main navigation">
          <div className="logo">
            <img alt="ION Group" src={ionLogo} />
          </div>
          <SidebarNav />
          <button
            type="button"
            className="phbtn"
            id="phoneBtn"
            data-tip="Engineer app"
            aria-label="Open the engineer app"
          >
            <svg
              viewBox="0 0 24 24"
              className="ico"
              fill="none"
              stroke="currentColor"
              strokeWidth={1.8}
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <rect x="6" y="2.5" width="12" height="19" rx="2.5" />
              <path d="M10.5 18.5h3" />
            </svg>
            <span>App</span>
          </button>
          <TodaySummaryCard />
        </aside>

        <main
          id="main"
          hidden={hasReactContent}
          style={hasReactContent ? { display: 'none' } : undefined}
        />
        {hasReactContent ? <main id="main-react">{reactContent}</main> : null}
      </div>

      <div className="scrim" id="scrim" />
      <aside
        className="drawer"
        id="notif"
        aria-label="Notifications"
        aria-hidden="true"
      />
      <div className="modal" id="modal" aria-hidden="true" />
      <div className="toast" id="toast" role="status" />
    </>
  );
}
