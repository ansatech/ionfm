import React, { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  Bell,
  Box,
  Building2,
  Calendar,
  ClipboardCheck,
  ExternalLink,
  FileText,
  Inbox,
  LayoutDashboard,
  LogOut,
  MapPin,
  Menu,
  Receipt,
  ReceiptText,
  Smartphone,
  Store,
  Truck,
  User,
  UserCog,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { api } from '../lib/api';
import { formatDateTime } from '../lib/constants';
import { ION_LOGO_DATA_URI } from '../lib/logo';
import { GlobalSearch } from './GlobalSearch';
import { WorkspaceTabs } from './WorkspaceTabs';

interface RailItem {
  key: string;
  label: string;
  path?: string;
  icon: React.ReactNode;
  draft?: boolean;
  matchPaths: string[];
  isTeamFlyout?: boolean;
}

const RAIL_ITEMS: RailItem[] = [
  {
    key: 'dashboard',
    label: 'Dashboard',
    path: '/',
    icon: <LayoutDashboard className="w-[19px] h-[19px]" />,
    draft: true,
    matchPaths: ['/'],
  },
  {
    key: 'jobs',
    label: 'Jobs',
    path: '/jobs',
    icon: <ClipboardCheck className="w-[19px] h-[19px]" />,
    matchPaths: ['/jobs'],
  },
  {
    key: 'quotes',
    label: 'Quotes',
    path: '/quotes',
    icon: <FileText className="w-[19px] h-[19px]" />,
    matchPaths: ['/quotes'],
  },
  {
    key: 'schedule',
    label: 'Schedule',
    path: '/schedule',
    icon: <Calendar className="w-[19px] h-[19px]" />,
    matchPaths: ['/schedule'],
  },
  {
    key: 'assets',
    label: 'Assets & PPM',
    path: '/assets',
    icon: <Box className="w-[19px] h-[19px]" />,
    matchPaths: ['/assets'],
  },
  {
    key: 'invoices',
    label: 'Invoices',
    path: '/invoices',
    icon: <Receipt className="w-[19px] h-[19px]" />,
    matchPaths: ['/invoices'],
  },
  {
    key: 'pos',
    label: 'Purchase orders',
    path: '/purchase-orders',
    icon: <ReceiptText className="w-[19px] h-[19px]" />,
    matchPaths: ['/purchase-orders'],
  },
  {
    key: 'team',
    label: 'Team and suppliers',
    icon: <User className="w-[19px] h-[19px]" />,
    isTeamFlyout: true,
    matchPaths: ['/engineers', '/subcontractors', '/suppliers', '/stock', '/users'],
  },
  {
    key: 'clients',
    label: 'Clients',
    path: '/clients',
    icon: <Building2 className="w-[19px] h-[19px]" />,
    matchPaths: ['/clients'],
  },
  {
    key: 'sites',
    label: 'Sites',
    path: '/sites',
    icon: <MapPin className="w-[19px] h-[19px]" />,
    matchPaths: ['/sites'],
  },
  {
    key: 'tracker',
    label: 'Tracker',
    path: '/tracker',
    icon: <Truck className="w-[19px] h-[19px]" />,
    draft: true,
    matchPaths: ['/tracker'],
  },
  {
    key: 'reports',
    label: 'Reports',
    path: '/reports',
    icon: <LayoutDashboard className="w-[19px] h-[19px]" />,
    draft: true,
    matchPaths: ['/reports'],
  },
];

const TEAM_FLYOUT_ITEMS = [
  { key: 'engineers', label: 'Staff', path: '/engineers', icon: <Users className="w-[17px] h-[17px]" /> },
  { key: 'subs', label: 'Subcontractors', path: '/subcontractors', icon: <Building2 className="w-[17px] h-[17px]" /> },
  { key: 'suppliers', label: 'Suppliers', path: '/suppliers', icon: <Store className="w-[17px] h-[17px]" /> },
  { key: 'users', label: 'Users & Logins', path: '/users', icon: <UserCog className="w-[17px] h-[17px]" /> },
];

const DRAFT_NOTICES: Record<string, [string, string]> = {
  '/': ['Draft', 'First layout for ION to react to. Live database figures are shown below.'],
  '/tracker': ['Mock-up', 'Tracker layout preview powered by live engineer GPS pings.'],
  '/reports': ['Draft', 'Reports layout preview powered by live database figures.'],
};

function formatUkLongDate(d: Date): string {
  const day = d.getDate();
  const mod = day % 10;
  const suf = day >= 11 && day <= 13 ? 'th' : mod === 1 ? 'st' : mod === 2 ? 'nd' : mod === 3 ? 'rd' : 'th';
  const weekday = d.toLocaleDateString('en-GB', { weekday: 'long' });
  const month = d.toLocaleDateString('en-GB', { month: 'long' });
  return `${weekday} ${day}${suf} ${month} ${d.getFullYear()}`;
}

function isItemActive(item: RailItem, pathname: string): boolean {
  return item.matchPaths.some((p) => (p === '/' ? pathname === '/' : pathname.startsWith(p)));
}

export function Layout({
  title,
  headerActions,
  hideTopBar = false,
  children,
}: {
  title: string;
  headerActions?: React.ReactNode;
  hideTopBar?: boolean;
  children: React.ReactNode;
}) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [mobileOpen, setMobileOpen] = useState(false);
  const [phoneOpen, setPhoneOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [reportsCount, setReportsCount] = useState(0);
  const [railCounts, setRailCounts] = useState<Record<string, number>>({});
  const [activities, setActivities] = useState<
    { id: number; actorName: string; kind: string; message: string; createdAt: string; job: { jobNumber: number; name: string } }[]
  >([]);
  const [overdueCount, setOverdueCount] = useState(0);

  // Team flyout state
  const [flyOpen, setFlyOpen] = useState(false);
  const [flyPos, setFlyPos] = useState<{ left: number; top: number }>({ left: 100, top: 320 });
  const flyTimer = useRef<number | null>(null);
  const teamBtnRef = useRef<HTMLButtonElement>(null);
  const userMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    api<{
      kpis?: { openCount?: number; overdueCount?: number };
      recentActivities?: { id: number; actorName: string; kind: string; message: string; createdAt: string; job: { jobNumber: number; name: string } }[];
      rev15?: {
        queues?: {
          reportsToReview?: number;
          quotesAwaiting?: { count?: number };
          assetsOverdue?: number;
          invoicesOverdue?: { count?: number };
          posToReceive?: number;
        };
      };
    }>('/dashboard/summary')
      .then((res) => {
        setReportsCount(res?.rev15?.queues?.reportsToReview || 0);
        setOverdueCount(res?.kpis?.overdueCount || 0);
        setActivities(res?.recentActivities || []);
        setRailCounts({
          jobs: res?.kpis?.openCount || 0,
          quotes: res?.rev15?.queues?.quotesAwaiting?.count || 0,
          assets: res?.rev15?.queues?.assetsOverdue || 0,
          invoices: res?.rev15?.queues?.invoicesOverdue?.count || 0,
          pos: res?.rev15?.queues?.posToReceive || 0,
        });
      })
      .catch(() => {});
  }, [location.pathname]);

  useEffect(() => {
    function onDocClick(e: MouseEvent) {
      if (userMenuRef.current && !userMenuRef.current.contains(e.target as Node)) {
        setUserMenuOpen(false);
      }
    }
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  function openFlyout() {
    if (flyTimer.current) window.clearTimeout(flyTimer.current);
    if (teamBtnRef.current) {
      const r = teamBtnRef.current.getBoundingClientRect();
      setFlyPos({
        left: r.right + 12,
        top: Math.max(12, Math.min(window.innerHeight - 210, r.top - 8)),
      });
    }
    setFlyOpen(true);
  }

  function scheduleCloseFlyout() {
    if (flyTimer.current) window.clearTimeout(flyTimer.current);
    flyTimer.current = window.setTimeout(() => setFlyOpen(false), 180);
  }

  const isDashboard = location.pathname === '/';
  const draftBanner = DRAFT_NOTICES[location.pathname];

  return (
    <div className="min-h-screen bg-[var(--ground)]">
      <div
        className={`flex gap-5 p-4 lg:p-5 items-start max-w-none transition-[margin] duration-200 ${
          phoneOpen ? 'xl:mr-[412px]' : ''
        }`}
      >
        {/* Floating 76px Pill-Rounded Icon-Only Left Rail (Desktop) */}
        <aside
          aria-label="Main navigation"
          className="hidden lg:flex w-[76px] shrink-0 sticky top-5 bg-white rounded-[38px] pt-4 pb-3 px-2.5 flex-col items-center gap-2 h-[calc(100vh-40px)] z-30"
        >
          <Link to="/" className="block pb-0.5 shrink-0" title="ION Group Dashboard">
            <img src={ION_LOGO_DATA_URI} alt="ION Group" className="w-[54px] h-auto block" />
          </Link>

          <nav className="flex flex-col gap-0.5 items-center flex-1 overflow-y-auto overflow-x-visible w-full py-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {RAIL_ITEMS.map((item) => {
              const active = isItemActive(item, location.pathname);
              const badgeCount = railCounts[item.key] || 0;
              if (item.isTeamFlyout) {
                return (
                  <button
                    key={item.key}
                    ref={teamBtnRef}
                    type="button"
                    aria-label={item.label}
                    aria-haspopup="menu"
                    onMouseEnter={openFlyout}
                    onMouseLeave={scheduleCloseFlyout}
                    onClick={() => (flyOpen ? setFlyOpen(false) : openFlyout())}
                    data-tip={flyOpen ? '' : item.label}
                    className={`nav-rail-btn w-11 h-10 rounded-[14px] flex items-center justify-center shrink-0 border-0 transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#EEF6E2] text-[#3F6614]'
                        : 'bg-transparent text-[var(--muted)] hover:bg-[var(--soft)] hover:text-[var(--head)]'
                    }`}
                  >
                    {item.icon}
                  </button>
                );
              }
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => item.path && navigate(item.path)}
                  aria-label={item.label}
                  data-tip={badgeCount > 0 ? `${item.label} (${badgeCount})` : item.label}
                  className={`nav-rail-btn relative w-11 h-10 rounded-[14px] flex items-center justify-center shrink-0 border-0 transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#EEF6E2] text-[#3F6614]'
                      : 'bg-transparent text-[var(--muted)] hover:bg-[var(--soft)] hover:text-[var(--head)]'
                  }`}
                >
                  {item.icon}
                  {badgeCount > 0 && (
                    <span
                      className="absolute top-0 right-0 min-w-[19px] h-[17px] px-1 rounded-full bg-[#F5F6F3] text-[#545454] text-[10px] font-extrabold flex items-center justify-center num ring-2 ring-white"
                      aria-hidden="true"
                    >
                      {badgeCount}
                    </span>
                  )}
                  {item.draft && (
                    <span
                      className="absolute top-[6px] right-[7px] w-[7px] h-[7px] rounded-full bg-[#E9A93A] ring-2 ring-white"
                      aria-hidden="true"
                    />
                  )}
                </button>
              );
            })}
          </nav>

          <button
            type="button"
            onClick={() => setPhoneOpen((v) => !v)}
            title="Engineer app"
            aria-label="Open the engineer app"
            className={`w-[52px] py-2 rounded-[14px] border border-[var(--lime)] text-[11px] font-extrabold flex flex-col items-center gap-0.5 cursor-pointer transition-colors shrink-0 mt-auto ${
              phoneOpen
                ? 'bg-[#7DB03A] text-white'
                : 'bg-[var(--lime)] text-white hover:bg-[#82B53A]'
            }`}
          >
            <Smartphone className="w-[17px] h-[17px]" />
            <span>App</span>
          </button>
        </aside>

        {/* Team & Suppliers Floating Flyout Menu */}
        {flyOpen && (
          <div
            role="menu"
            onMouseEnter={() => {
              if (flyTimer.current) window.clearTimeout(flyTimer.current);
            }}
            onMouseLeave={scheduleCloseFlyout}
            style={{ left: flyPos.left, top: flyPos.top }}
            className="fixed z-50 bg-white border border-[var(--line)] rounded-[16px] shadow-[0_14px_34px_rgba(40,50,30,0.16)] p-2 min-w-[215px] flex flex-col gap-0.5"
          >
            <div className="text-[11px] font-bold text-[var(--muted)] px-2.5 py-1.5 tracking-wide">
              Team and suppliers
            </div>
            {TEAM_FLYOUT_ITEMS.map((sub, idx) => {
              const on = location.pathname.startsWith(sub.path);
              return (
                <React.Fragment key={sub.key}>
                  {idx === 3 && <div className="my-1 border-t border-[var(--line2)]" />}
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setFlyOpen(false);
                      navigate(sub.path);
                    }}
                    className={`flex items-center gap-2.5 px-2.5 py-2 rounded-[10px] text-[13.5px] font-semibold text-left cursor-pointer border-0 transition-colors ${
                      on
                        ? 'bg-[var(--limeSoft)] text-[var(--limeInk)]'
                        : 'bg-transparent text-[var(--head)] hover:bg-[#F1F6E9]'
                    }`}
                  >
                    <span className={on ? 'text-[var(--limeInk)]' : 'text-[var(--muted)]'}>
                      {sub.icon}
                    </span>
                    <span>{sub.label}</span>
                  </button>
                </React.Fragment>
              );
            })}
          </div>
        )}

        {/* Mobile Drawer Navigation (<lg) */}
        {mobileOpen && (
          <div className="fixed inset-0 z-50 flex lg:hidden">
            <div className="fixed inset-0 bg-black/35" onClick={() => setMobileOpen(false)} />
            <div className="relative z-10 w-64 bg-white h-full p-4 flex flex-col gap-3 overflow-y-auto">
              <div className="flex items-center justify-between pb-2 border-b border-[var(--line2)]">
                <img src={ION_LOGO_DATA_URI} alt="ION Group" className="w-28 h-auto" />
                <button
                  type="button"
                  onClick={() => setMobileOpen(false)}
                  className="w-8 h-8 rounded-full bg-[var(--soft)] flex items-center justify-center"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="flex flex-col gap-1">
                {RAIL_ITEMS.filter((i) => !i.isTeamFlyout).map((item) => {
                  const active = isItemActive(item, location.pathname);
                  return (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() => {
                        setMobileOpen(false);
                        if (item.path) navigate(item.path);
                      }}
                      className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-semibold text-left ${
                        active ? 'bg-[var(--limeSoft)] text-[var(--limeInk)]' : 'text-[var(--head)]'
                      }`}
                    >
                      {item.icon}
                      <span>{item.label}</span>
                    </button>
                  );
                })}
                <div className="pt-2 mt-1 border-t border-[var(--line2)] text-[11px] font-bold text-[var(--faint)] px-3">
                  TEAM AND SUPPLIERS
                </div>
                {TEAM_FLYOUT_ITEMS.map((sub) => (
                  <button
                    key={sub.key}
                    type="button"
                    onClick={() => {
                      setMobileOpen(false);
                      navigate(sub.path);
                    }}
                    className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-semibold text-left ${
                      location.pathname.startsWith(sub.path)
                        ? 'bg-[var(--limeSoft)] text-[var(--limeInk)]'
                        : 'text-[var(--head)]'
                    }`}
                  >
                    {sub.icon}
                    <span>{sub.label}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Main Content Column */}
        <main className="flex-1 min-w-0 flex flex-col gap-[18px] w-full max-w-none">
          <WorkspaceTabs actions={headerActions} />

          {/* Floating Header Row (No Sticky White Bar) */}
          {!hideTopBar && (
          <div className="flex items-center gap-3.5 pt-1 px-1 flex-wrap">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open menu"
              className="lg:hidden w-11 h-11 rounded-full bg-white flex items-center justify-center text-[var(--head)]"
            >
              <Menu className="w-5 h-5" />
            </button>

            {isDashboard ? (
              <div>
                <div className="text-[12.5px] font-semibold text-[var(--muted)]">
                  {formatUkLongDate(new Date())}
                </div>
                <h1 className="m-0 text-[30px] font-bold tracking-[-0.6px] text-[var(--head)] leading-tight">
                  {title}
                </h1>
              </div>
            ) : (
              <>
                <h1 className="m-0 text-[30px] font-bold tracking-[-0.6px] text-[var(--head)] leading-tight">
                  {title}
                </h1>
                <GlobalSearch />
              </>
            )}

            <div className="ml-auto flex items-center gap-2.5 flex-wrap">
              <button
                type="button"
                onClick={() => setPhoneOpen((v) => !v)}
                className={`hidden sm:inline-flex items-center gap-2 h-11 px-4 rounded-full border font-bold text-[13px] cursor-pointer transition-colors ${
                  phoneOpen
                    ? 'bg-[var(--limeSoft)] border-[var(--lime)] text-[var(--limeInk)]'
                    : 'bg-white border-[var(--line)] text-[var(--head)] hover:border-[#C9CDC4]'
                }`}
              >
                <Smartphone className="w-[17px] h-[17px] text-[var(--limeInk)]" />
                <span>Engineer app</span>
              </button>

              <Link
                to="/inbox"
                title="Gmail Inbox"
                aria-label="Gmail Inbox"
                className={`w-11 h-11 rounded-full flex items-center justify-center transition-colors ${
                  location.pathname === '/inbox'
                    ? 'bg-[var(--limeSoft)] text-[var(--limeInk)] ring-1 ring-[var(--lime)]'
                    : 'bg-white text-[var(--head)] hover:ring-1 hover:ring-[var(--line)]'
                }`}
              >
                <Inbox className="w-[18px] h-[18px]" />
              </Link>

              <button
                type="button"
                onClick={() => setNotifOpen(true)}
                aria-label="Notifications"
                className="relative w-11 h-11 rounded-full bg-white flex items-center justify-center text-[var(--head)] hover:ring-1 hover:ring-[var(--line)] cursor-pointer"
              >
                <Bell className="w-[18px] h-[18px]" />
                {overdueCount > 0 && (
                  <span className="absolute top-[7px] right-[7px] min-w-[18px] h-[18px] px-1 rounded-full bg-[var(--red)] text-white text-[11px] font-bold flex items-center justify-center ring-2 ring-white num">
                    {overdueCount}
                  </span>
                )}
              </button>

              <Link
                to="/job-reports"
                className={`inline-flex items-center gap-1.5 h-11 px-4 rounded-full border font-bold text-[13px] transition-colors ${
                  location.pathname === '/job-reports'
                    ? 'bg-[#F1F6E9] border-[var(--lime)] text-[var(--head)]'
                    : 'bg-white border-[var(--line)] text-[var(--head)] hover:border-[#C9CDC4]'
                }`}
              >
                <FileText className="w-4 h-4" />
                <span className="hidden sm:inline">Job reports</span>
                {reportsCount > 0 && (
                  <span className="px-2 py-0.5 rounded-full bg-[var(--lime)] text-[#1F340A] text-[11px] font-extrabold num ml-0.5">
                    {reportsCount}
                  </span>
                )}
              </Link>

              {user && (
                <div ref={userMenuRef} className="relative">
                  <button
                    type="button"
                    onClick={() => setUserMenuOpen((v) => !v)}
                    className="flex items-center gap-2.5 bg-white rounded-full p-1 pr-3.5 border border-transparent hover:border-[var(--line)] cursor-pointer text-left"
                  >
                    <span
                      className="w-[34px] h-[34px] rounded-full flex items-center justify-center text-white text-xs font-bold shrink-0"
                      style={{ background: user.avatarColor || '#545454' }}
                    >
                      {user.initials}
                    </span>
                    <div className="hidden sm:block leading-tight">
                      <div className="text-[13px] font-bold text-[var(--head)]">{user.name}</div>
                      <div className="text-[11.5px] text-[var(--muted)]">{user.role}</div>
                    </div>
                  </button>

                  {userMenuOpen && (
                    <div className="absolute right-0 top-[calc(100%+8px)] z-50 w-56 bg-white border border-[var(--line)] rounded-[16px] shadow-[0_16px_40px_rgba(47,49,51,0.16)] p-1.5 flex flex-col">
                      <button
                        type="button"
                        onClick={() => {
                          setUserMenuOpen(false);
                          navigate('/users');
                        }}
                        className="flex items-center gap-2.5 px-3 py-2 rounded-[10px] text-[13px] font-semibold text-[var(--head)] hover:bg-[var(--soft)] text-left cursor-pointer"
                      >
                        <UserCog className="w-4 h-4 text-[var(--muted)]" />
                        <span>Users & Logins</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setUserMenuOpen(false);
                          navigate('/inbox');
                        }}
                        className="flex items-center gap-2.5 px-3 py-2 rounded-[10px] text-[13px] font-semibold text-[var(--head)] hover:bg-[var(--soft)] text-left cursor-pointer"
                      >
                        <Inbox className="w-4 h-4 text-[var(--muted)]" />
                        <span>Gmail Inbox</span>
                      </button>
                      <a
                        href="/prototype"
                        target="_blank"
                        rel="noreferrer"
                        className="flex items-center justify-between px-3 py-2 rounded-[10px] text-[13px] font-semibold text-[var(--head)] hover:bg-[var(--soft)]"
                      >
                        <span>HTML Prototype</span>
                        <ExternalLink className="w-3.5 h-3.5 text-[var(--muted)]" />
                      </a>
                      <div className="my-1 border-t border-[var(--line2)]" />
                      <button
                        type="button"
                        onClick={logout}
                        className="flex items-center gap-2.5 px-3 py-2 rounded-[10px] text-[13px] font-semibold text-[var(--redInk)] hover:bg-[var(--redSoft)] text-left cursor-pointer"
                      >
                        <LogOut className="w-4 h-4" />
                        <span>Sign out</span>
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
          )}

          {draftBanner && (
            <div className="draftb">
              <b>{draftBanner[0]}</b>
              <span>{draftBanner[1]}</span>
            </div>
          )}

          {children}
        </main>
      </div>

      {/* Notifications Slide-Over Drawer */}
      {notifOpen && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <div className="fixed inset-0 bg-[#20221E]/35" onClick={() => setNotifOpen(false)} />
          <aside className="relative z-10 w-full max-w-[420px] bg-white h-full flex flex-col shadow-[-20px_0_60px_rgba(32,34,30,0.14)]">
            <div className="flex items-center justify-between px-5 pt-5 pb-3 border-b border-[var(--line2)]">
              <h2 className="text-lg font-bold text-[var(--head)]">Notifications</h2>
              <button
                type="button"
                onClick={() => setNotifOpen(false)}
                className="w-9 h-9 rounded-full bg-[var(--soft)] flex items-center justify-center text-[var(--head)] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-3 space-y-2">
              {overdueCount > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setNotifOpen(false);
                    navigate('/jobs?attn=overdue');
                  }}
                  className="w-full text-left p-3 rounded-[14px] bg-[var(--redSoft)] border border-[var(--redLine)] cursor-pointer"
                >
                  <div className="text-[13px] font-bold text-[var(--redInk)]">
                    {overdueCount} job{overdueCount === 1 ? '' : 's'} past target deadline
                  </div>
                  <div className="text-xs text-[var(--redInk)]/80 mt-0.5">
                    Click to view overdue jobs queue
                  </div>
                </button>
              )}
              {activities.length === 0 ? (
                <div className="p-8 text-center text-xs text-[var(--muted)]">
                  You&apos;re all caught up. Recent job updates will appear here.
                </div>
              ) : (
                activities.map((a) => (
                  <button
                    key={a.id}
                    type="button"
                    onClick={() => {
                      setNotifOpen(false);
                      navigate(`/jobs/${a.job.jobNumber}`);
                    }}
                    className="w-full text-left p-3 rounded-[14px] hover:bg-[var(--soft)] border border-transparent hover:border-[var(--line2)] cursor-pointer"
                  >
                    <div className="text-[13px] font-bold text-[var(--head)]">
                      #{a.job.jobNumber} · {a.job.name}
                    </div>
                    <div className="text-xs text-[var(--ink)] mt-0.5">{a.message}</div>
                    <div className="text-[11px] text-[var(--muted)] mt-1">
                      {a.actorName} · {formatDateTime(a.createdAt)}
                    </div>
                  </button>
                ))
              )}
            </div>
          </aside>
        </div>
      )}

      {/* Right-Side 392px Live Engineer App Phone Drawer (#phone) */}
      {phoneOpen && (
        <aside className="fixed top-3.5 right-4 bottom-3.5 w-[392px] z-40 hidden xl:flex flex-col gap-2">
          <div className="flex items-center justify-between px-1 text-xs font-extrabold text-[var(--muted)]">
            <span>ION Engineer App (Live)</span>
            <div className="flex items-center gap-2">
              <a
                href="https://ionfm-mobile.ansatech.uk/"
                target="_blank"
                rel="noreferrer"
                className="text-[var(--limeInk)] hover:underline inline-flex items-center gap-1"
              >
                <span>Open tab</span>
                <ExternalLink className="w-3 h-3" />
              </a>
              <button
                type="button"
                onClick={() => setPhoneOpen(false)}
                className="w-7 h-7 rounded-full bg-white border border-[var(--line)] flex items-center justify-center text-[var(--head)] cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
          <div className="flex-1 min-h-0 border-[9px] border-[#1E221D] rounded-[42px] bg-[#F2F3EF] overflow-hidden shadow-[0_18px_50px_rgba(30,34,29,0.28)] flex flex-col">
            <div className="flex items-center justify-between px-5 pt-2 pb-1 text-[11px] font-extrabold text-[var(--head)] bg-[#F2F3EF]">
              <span>09:41</span>
              <i className="w-16 h-1.5 rounded-full bg-[#1E221D]/85 block" />
              <span className="text-[var(--limeInk)]">LIVE</span>
            </div>
            <iframe
              src="https://ionfm-mobile.ansatech.uk/"
              title="ION Engineer Mobile App"
              className="w-full flex-1 border-0 bg-white"
            />
          </div>
        </aside>
      )}
    </div>
  );
}
