import { useCallback, useMemo, useState } from 'react';
import { Outlet, useLocation } from 'react-router';
import { PAGES } from '../../app/navigation';
import { NotificationsDrawer } from './NotificationsDrawer';
import { ShellContext } from './ShellContext';
import { SidebarNav } from './SidebarNav';

/** Signed-in layout: sidebar card + main column, as in the prototype's `.app`. */
export function AppShell() {
  const { pathname } = useLocation();
  const [notifOpen, setNotifOpen] = useState(false);

  const closeNotifications = useCallback(() => setNotifOpen(false), []);
  const actions = useMemo(() => ({ openNotifications: () => setNotifOpen(true) }), []);

  return (
    <ShellContext.Provider value={actions}>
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

      <NotificationsDrawer open={notifOpen} onClose={closeNotifications} />
    </ShellContext.Provider>
  );
}
