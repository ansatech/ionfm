import { useEffect, useRef, useState } from 'react';
import { Outlet, useLocation } from 'react-router';
import { PAGES } from '../../app/navigation';
import { SidebarNav } from './SidebarNav';
import { UnsavedGuard } from './UnsavedGuard';

/** Short waits, so brushing past the rail doesn't open it and crossing to the fly-out doesn't close it. */
const OPEN_DELAY = 60;
const CLOSE_DELAY = 180;

/** Signed-in layout: sidebar card + main column, as in the prototype's `.app`. */
export function AppShell() {
  const { pathname } = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);
  const timer = useRef<number | undefined>(undefined);
  const setMenuSoon = (open: boolean) => {
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setMenuOpen(open), open ? OPEN_DELAY : CLOSE_DELAY);
  };
  useEffect(() => () => window.clearTimeout(timer.current), []);

  return (
    <div className="app">
      {/* The rail keeps its width; on hover or keyboard focus the menu widens over the page (app.css).
          These events also fire for the nav fly-out, which is a portal inside this tree. */}
      <div
        className="siderail"
        onPointerEnter={(e) => e.pointerType === 'mouse' && setMenuSoon(true)}
        onPointerLeave={(e) => e.pointerType === 'mouse' && setMenuSoon(false)}
        onFocus={(e) => e.target.matches(':focus-visible') && setMenuSoon(true)}
        onBlur={(e) => !e.currentTarget.contains(e.relatedTarget) && setMenuSoon(false)}
      >
        <aside className={menuOpen ? 'side open' : 'side'} aria-label="Main navigation">
          <div className="logo">
            <img alt="ION Group" src="/ion-logo.png" />
          </div>
          <SidebarNav />
        </aside>
      </div>

      <main id="main" className={pathname === PAGES.jobs.path ? 'jobsp' : undefined}>
        <Outlet />
      </main>
      <UnsavedGuard />
    </div>
  );
}
