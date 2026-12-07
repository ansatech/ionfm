import React, { useEffect, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  Inbox,
  Briefcase,
  FileText,
  Calendar,
  FileSpreadsheet,
  ShieldCheck,
  ClipboardList,
  ShoppingCart,
  Store,
  Package,
  Receipt,
  BarChart3,
  Users,
  Building2,
  MapPin,
  Truck,
  UserCog,
  Search,
  LogOut,
  ExternalLink,
  Menu,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { api } from '../lib/api';
import { NAV_GROUPS } from '../lib/constants';
import { WorkspaceTabs } from './WorkspaceTabs';

const ICONS: Record<string, React.ReactNode> = {
  dashboard: <LayoutDashboard className="w-4 h-4" />,
  inbox: <Inbox className="w-4 h-4" />,
  jobs: <Briefcase className="w-4 h-4" />,
  jreports: <FileText className="w-4 h-4" />,
  schedule: <Calendar className="w-4 h-4" />,
  quotes: <FileSpreadsheet className="w-4 h-4" />,
  assets: <ShieldCheck className="w-4 h-4" />,
  forms: <ClipboardList className="w-4 h-4" />,
  pos: <ShoppingCart className="w-4 h-4" />,
  suppliers: <Store className="w-4 h-4" />,
  stock: <Package className="w-4 h-4" />,
  invoices: <Receipt className="w-4 h-4" />,
  reports: <BarChart3 className="w-4 h-4" />,
  engineers: <Users className="w-4 h-4" />,
  subs: <Building2 className="w-4 h-4" />,
  users: <UserCog className="w-4 h-4" />,
  tracker: <Truck className="w-4 h-4" />,
  clients: <Building2 className="w-4 h-4" />,
  sites: <MapPin className="w-4 h-4" />,
};

export function Layout({ title, children }: { title: string; children: React.ReactNode }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [search, setSearch] = useState('');
  const [mobileOpen, setMobileOpen] = useState(false);
  const [reportsCount, setReportsCount] = useState(0);

  useEffect(() => {
    api<{ rev15?: { queues?: { reportsToReview?: number } } }>('/dashboard/summary')
      .then((res) => setReportsCount(res?.rev15?.queues?.reportsToReview || 0))
      .catch(() => {});
  }, [location.pathname]);

  function onSearchSubmit(e: React.FormEvent) {
    e.preventDefault();
    navigate(`/jobs?q=${encodeURIComponent(search.trim())}`);
  }

  const sidebarContent = (
    <div className="flex flex-col h-full bg-white border-r border-[var(--line)] w-60 shrink-0">
      <div className="px-4 py-4 border-b border-[var(--line2)] flex items-center justify-between">
        <Link to="/" className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-[var(--lime)] flex items-center justify-center text-white font-extrabold text-sm tracking-tight">
            ION
          </div>
          <div>
            <div className="text-sm font-bold text-[var(--head)] leading-tight">ION Group</div>
            <div className="text-[11px] text-[var(--muted)] leading-tight">Facilities Management</div>
          </div>
        </Link>
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          className="lg:hidden p-1 text-[var(--muted)]"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto px-2.5 py-3 space-y-4">
        {NAV_GROUPS.map((group, gi) => (
          <div key={gi}>
            {group.heading && (
              <div className="px-2.5 pb-1 text-[11px] font-semibold uppercase tracking-wider text-[var(--faint)]">
                {group.heading}
              </div>
            )}
            <div className="space-y-0.5">
              {group.items.map((item) => (
                <NavLink
                  key={item.key}
                  to={item.path}
                  end={item.path === '/'}
                  onClick={() => setMobileOpen(false)}
                  className={({ isActive }) =>
                    `flex items-center justify-between px-2.5 py-1.5 rounded-lg text-[13px] font-medium transition-colors ${
                      isActive
                        ? 'bg-[var(--limeSoft)] text-[var(--limeInk)] font-semibold'
                        : 'text-[var(--ink)] hover:bg-[var(--soft)]'
                    }`
                  }
                >
                  <span className="flex items-center gap-2.5">
                    {ICONS[item.key]}
                    <span>{item.label}</span>
                  </span>
                  {item.phase2 && (
                    <span className="text-[10px] px-1.5 py-0.5 rounded bg-[var(--soft)] text-[var(--faint)]">
                      P2
                    </span>
                  )}
                </NavLink>
              ))}
            </div>
          </div>
        ))}
      </nav>

      <div className="p-3 border-t border-[var(--line2)] space-y-2">
        <a
          href="/prototype"
          target="_blank"
          rel="noreferrer"
          className="flex items-center justify-between px-2.5 py-2 rounded-lg text-xs font-medium bg-[var(--soft)] text-[var(--head)] hover:bg-[var(--line2)] transition-colors"
        >
          <span>Open HTML Prototype</span>
          <ExternalLink className="w-3.5 h-3.5 text-[var(--muted)]" />
        </a>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-[var(--ground)]">
      <div className="hidden lg:block">{sidebarContent}</div>

      {mobileOpen && (
        <div className="fixed inset-0 z-40 flex lg:hidden">
          <div className="fixed inset-0 bg-black/30" onClick={() => setMobileOpen(false)} />
          <div className="relative z-50">{sidebarContent}</div>
        </div>
      )}

      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-14 bg-white border-b border-[var(--line)] px-4 lg:px-6 flex items-center justify-between gap-4 sticky top-0 z-20">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-1.5 rounded-lg hover:bg-[var(--soft)]"
            >
              <Menu className="w-5 h-5" />
            </button>
            <h1 className="text-lg font-bold text-[var(--head)] truncate">{title}</h1>
          </div>

          <form onSubmit={onSearchSubmit} className="hidden md:flex items-center relative w-80">
            <Search className="w-4 h-4 text-[var(--muted)] absolute left-3" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search jobs, order refs, clients..."
              className="w-full pl-9 pr-3 py-1.5 text-sm rounded-lg bg-[var(--soft)] border border-[var(--line)] focus:outline-none focus:border-[var(--limeDeep)]"
            />
          </form>

          <div className="flex items-center gap-3">
            <Link
              to="/job-reports"
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
                location.pathname === '/job-reports'
                  ? 'bg-[var(--limeSoft)] border-[var(--limeLine)] text-[var(--limeInk)]'
                  : 'bg-[var(--soft)] border-[var(--line)] text-[var(--head)] hover:bg-[var(--line2)]'
              }`}
            >
              <FileText className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Job reports</span>
              {reportsCount > 0 && (
                <span className="px-1.5 py-0.2 rounded-full bg-[var(--lime)] text-white text-[10px] font-bold num">
                  {reportsCount}
                </span>
              )}
            </Link>

            {user && (
              <div className="flex items-center gap-2.5">
                <span
                  className="w-8 h-8 rounded-full flex items-center justify-center text-white text-xs font-bold"
                  style={{ background: user.avatarColor || '#545454' }}
                >
                  {user.initials}
                </span>
                <div className="hidden sm:block leading-tight">
                  <div className="text-xs font-semibold text-[var(--head)]">{user.name}</div>
                  <div className="text-[11px] text-[var(--muted)]">{user.role}</div>
                </div>
              </div>
            )}
            <button
              type="button"
              onClick={logout}
              title="Sign out"
              className="p-2 rounded-lg text-[var(--muted)] hover:text-[var(--head)] hover:bg-[var(--soft)]"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </header>

        <WorkspaceTabs />

        <main className="flex-1 p-4 lg:p-6 max-w-[1600px] w-full mx-auto">{children}</main>
      </div>
    </div>
  );
}
