import { useCallback, useEffect, useRef, useState, type MouseEvent as ReactMouseEvent } from 'react';
import { createPortal } from 'react-dom';
import { NavLink, useLocation } from 'react-router';
import { NAV, PAGES, type NavEntry, type PageKey } from '../../app/navigation';
import { useOpenJobs } from '../../features/jobs/job/openJobsStore';
import { useNewJob } from '../../features/jobs/new/newJobStore';
import { Icon } from '../ui/Icon';
import { useNavBadges } from './navBadges';

type Tip = { text: string; top: number; left: number; path: string } | null;
type Fly = { top: number; left: number; path: string } | null;

const FLY_CLOSE_DELAY = 180;
/** Above this width the rail widens on hover and shows its labels (see .siderail in app.css). */
const EXPANDS = '(min-width: 1101px)';
const OPEN_WIDTH = 232;
const ENGINEER_APP_URL = 'https://ionfm-mobile.ansatech.uk/';

/** Icon rail that widens on hover (tooltips instead on smaller screens), with the "Team and suppliers" fly-out. */
export function SidebarNav() {
  const badges = useNavBadges();
  const { pathname } = useLocation();
  const [tipState, setTip] = useState<Tip>(null);
  const [flyState, setFly] = useState<Fly>(null);
  // Overlays opened on another page are treated as closed, so navigating hides them.
  const tip = tipState?.path === pathname ? tipState : null;
  const fly = flyState?.path === pathname ? flyState : null;
  const flyTimer = useRef<number | undefined>(undefined);
  const groupBtn = useRef<HTMLButtonElement>(null);

  const openJobs = useOpenJobs();
  const newJob = useNewJob();
  // A quote opens on the job page (/jobs/N) and a new quote on /jobs/new; both belong to Quotes, as in the prototype.
  const jobNo = /^\/jobs\/(\d+)$/.exec(pathname)?.[1];
  const onQuote =
    (jobNo !== undefined && openJobs.some((j) => j.jobNumber === Number(jobNo) && j.type === 'QUOTE')) ||
    (pathname === '/jobs/new' && !!newJob?.quote);
  const isActive = (key: PageKey) =>
    onQuote && (key === 'jobs' || key === 'quotes')
      ? key === 'quotes'
      : pathname === PAGES[key].path || pathname.startsWith(`${PAGES[key].path}/`);

  const showTip = (e: ReactMouseEvent<HTMLElement>, text: string) => {
    if (window.matchMedia(EXPANDS).matches) return;
    const r = e.currentTarget.getBoundingClientRect();
    setTip({ text, top: r.top + r.height / 2, left: r.right + 12, path: pathname });
  };
  const hideTip = () => setTip(null);

  const openFly = useCallback(() => {
    window.clearTimeout(flyTimer.current);
    const r = groupBtn.current?.getBoundingClientRect();
    if (!r) return;
    setTip(null);
    // Beside the open menu, even if it is still widening.
    const side = groupBtn.current?.closest('.side');
    const left =
      side && window.matchMedia(EXPANDS).matches ? side.getBoundingClientRect().left + OPEN_WIDTH + 6 : r.right + 10;
    setFly({ left, top: Math.max(8, Math.min(window.innerHeight - 170, r.top - 8)), path: pathname });
  }, [pathname]);
  const closeFlySoon = () => {
    window.clearTimeout(flyTimer.current);
    flyTimer.current = window.setTimeout(() => setFly(null), FLY_CLOSE_DELAY);
  };

  // Hide the tooltip on any scroll, as the prototype does.
  useEffect(() => {
    const close = () => setTip(null);
    document.addEventListener('scroll', close, true);
    return () => {
      document.removeEventListener('scroll', close, true);
      window.clearTimeout(flyTimer.current);
    };
  }, []);

  const renderEntry = (entry: NavEntry) => {
    if (entry.kind === 'page') {
      const p = PAGES[entry.key];
      const badge = badges[p.key];
      return (
        <NavLink
          key={p.key}
          to={p.path}
          data-nav={p.key}
          className={isActive(p.key) ? 'on' : undefined}
          aria-label={p.label}
          onMouseEnter={(e) => showTip(e, badge ? `${p.label} (${badge})` : p.label)}
          onMouseLeave={hideTip}
          onClick={hideTip}
        >
          <Icon name={p.icon} />
          <span>{p.label}</span>
          {badge ? <span className="badge">{badge}</span> : null}
        </NavLink>
      );
    }
    const groupActive = entry.keys.some(isActive);
    return (
      <button
        key={entry.label}
        ref={groupBtn}
        type="button"
        className={groupActive ? 'on' : undefined}
        aria-label={entry.label}
        aria-haspopup="menu"
        aria-expanded={Boolean(fly)}
        onMouseEnter={openFly}
        onMouseLeave={closeFlySoon}
        onFocus={openFly}
        onClick={openFly}
      >
        <Icon name={entry.icon} />
        <span>{entry.label}</span>
      </button>
    );
  };

  const group = NAV.flatMap((s) => s.entries).find((e) => e.kind === 'group');

  return (
    <>
      <nav className="nav" id="nav" aria-label="Main navigation">
        {NAV.map((section) => (
          <div key={section.heading ?? 'main'} style={{ display: 'contents' }}>
            {section.heading && <div className="navh">{section.heading}</div>}
            {section.entries.map(renderEntry)}
          </div>
        ))}
      </nav>

      {createPortal(
        <>
          <div
            className={tip ? 'navtip show' : 'navtip'}
            style={tip ? { top: tip.top, left: tip.left } : undefined}
            aria-hidden="true"
          >
            {tip?.text}
          </div>
          {group?.kind === 'group' && (
            <div
              id="navFly"
              role="menu"
              className={fly ? 'show' : undefined}
              style={fly ? { top: fly.top, left: fly.left } : undefined}
              onMouseEnter={() => window.clearTimeout(flyTimer.current)}
              onMouseLeave={closeFlySoon}
            >
              <small>{group.label}</small>
              {group.keys.map((key) => {
                const p = PAGES[key];
                return (
                  <NavLink key={key} to={p.path} role="menuitem" className={isActive(key) ? 'on' : undefined}>
                    <Icon name={p.icon} />
                    {p.label}
                  </NavLink>
                );
              })}
            </div>
          )}
        </>,
        document.body,
      )}

      <a
        className="phbtn"
        style={{ textDecoration: 'none' }}
        href={ENGINEER_APP_URL}
        target="_blank"
        rel="noreferrer"
        aria-label="Open the engineer app"
        onMouseEnter={(e) => showTip(e, 'Engineer app')}
        onMouseLeave={hideTip}
      >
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
        <span>App</span>
      </a>
    </>
  );
}
