import { Outlet, useLocation } from 'react-router';
import { PAGES } from '../../app/navigation';
import { SidebarNav } from './SidebarNav';

/** Signed-in layout: sidebar card + main column, as in the prototype's `.app`. */
export function AppShell() {
  const { pathname } = useLocation();
  return (
    <div className="app">
      <aside className="side" aria-label="Main navigation">
        <div className="logo">
          <img alt="ION Group" src="/ion-logo.png" />
        </div>
        <SidebarNav />
      </aside>

      <main id="main" className={pathname === PAGES.jobs.path ? 'jobsp' : undefined}>
        <Outlet />
      </main>
    </div>
  );
}
