import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  Briefcase,
  ClipboardCheck,
  FileText,
  FileWarning,
  MapPin,
  PoundSterling,
  ShoppingCart,
  ShieldAlert,
} from 'lucide-react';
import { Layout } from '../components/Layout';
import { AlertBanner, Avatar, PriorityBadge, StatusBadge } from '../components/ui';
import { api, type Job } from '../lib/api';
import { formatDateTime, formatGBP, TYPE_META } from '../lib/constants';

type Period = 'day' | 'week' | 'month';

interface DashboardSummary {
  kpis: {
    openCount: number;
    overdueCount: number;
    awaitingPoCount: number;
    ramsNeededCount: number;
    unassignedCount: number;
    totalOpenValue: number;
  };
  byStatus: Record<string, number>;
  urgentJobs: Job[];
  recentActivities: {
    id: number;
    actorName: string;
    kind: string;
    message: string;
    createdAt: string;
    job: { id: number; jobNumber: number; name: string };
  }[];
  rev15?: {
    jobsChart: {
      period: Period;
      currentTotal: number;
      previousTotal: number;
      deltaPct: number;
      buckets: { label: string; count: number }[];
    };
    accountsChart: {
      period: Period;
      currentNet: number;
      previousNet: number;
      deltaPct: number;
      buckets: { label: string; net: number }[];
    };
    queues: {
      jobsOverdue: number;
      ramsOutstanding: number;
      reportsToReview: number;
      readyToInvoice: { count: number; sum: number };
      invoicesOutstanding: { count: number; sum: number };
      invoicesOverdue: { count: number; sum: number };
      waitingClientPo: { count: number; sum: number };
      draftQuotes: { count: number; sum: number };
      quotesAwaiting: { count: number; sum: number };
      ppmsAutoLogged: number;
      assetsOverdue: number;
      posToReceive: number;
      posInQuery: number;
      supplierInvoicesToApprove: number;
    };
    vanPings: {
      id: number;
      event: string;
      createdAt: string;
      engineer?: { id: number; code: string; name: string; avatarColor: string; vanReg?: string | null } | null;
      user?: { name: string } | null;
    }[];
  };
}

function formatUkLongDate(d: Date): string {
  const day = d.getDate();
  const mod = day % 10;
  const suf = day >= 11 && day <= 13 ? 'th' : mod === 1 ? 'st' : mod === 2 ? 'nd' : mod === 3 ? 'rd' : 'th';
  const weekday = d.toLocaleDateString('en-GB', { weekday: 'long' });
  const month = d.toLocaleDateString('en-GB', { month: 'long' });
  return `${weekday} ${day}${suf} ${month} ${d.getFullYear()}`;
}

export function DashboardPage() {
  const [jobsPeriod, setJobsPeriod] = useState<Period>('week');
  const [accPeriod, setAccPeriod] = useState<Period>('month');
  const [data, setData] = useState<DashboardSummary | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api<DashboardSummary>(`/dashboard/summary?jobsPeriod=${jobsPeriod}&accPeriod=${accPeriod}`)
      .then(setData)
      .catch((e) => setError(e.message));
  }, [jobsPeriod, accPeriod]);

  const r15 = data?.rev15;
  const q = r15?.queues;

  return (
    <Layout title="Dashboard">
      {error && (
        <div className="mb-4">
          <AlertBanner type="err" text={error} />
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
        <div>
          <p className="text-xs font-medium text-[var(--muted)]">{formatUkLongDate(new Date())}</p>
          <h2 className="text-xl font-bold text-[var(--head)]">Operations & Accounts Overview</h2>
        </div>
        <Link
          to="/jobs/new"
          className="px-3.5 py-2 rounded-lg bg-[var(--lime)] text-white text-xs font-semibold hover:bg-[var(--limeDeep)]"
        >
          + Log New Job
        </Link>
      </div>

      {!data || !r15 || !q ? (
        <div className="text-sm text-[var(--muted)]">Loading dashboard...</div>
      ) : (
        <div className="space-y-5">
          {/* Top 2 Hero Cards */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {/* Jobs Card */}
            <section className="bg-white rounded-xl border border-[var(--line)] p-5 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2">
                    <Briefcase className="w-4 h-4 text-[var(--limeDeep)]" />
                    <h3 className="text-sm font-bold text-[var(--head)]">Jobs</h3>
                  </div>
                  <div className="flex items-baseline gap-2 mt-1">
                    <span className="text-2xl font-extrabold text-[var(--head)] num">
                      {r15.jobsChart.currentTotal}
                    </span>
                    <span className="text-xs text-[var(--muted)]">logged this {jobsPeriod}</span>
                    <DeltaBadge pct={r15.jobsChart.deltaPct} />
                  </div>
                </div>
                <PeriodSwitch value={jobsPeriod} onChange={setJobsPeriod} />
              </div>

              <JobsBarChart buckets={r15.jobsChart.buckets} />

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-2 border-t border-[var(--line2)]">
                <QueueTile
                  to="/jobs?attn=overdue"
                  label="Jobs overdue"
                  value={q.jobsOverdue}
                  tone={q.jobsOverdue > 0 ? 'red' : 'neutral'}
                  icon={<AlertTriangle className="w-3.5 h-3.5" />}
                />
                <QueueTile
                  to="/jobs?attn=rams"
                  label="RAMS outstanding"
                  value={q.ramsOutstanding}
                  tone={q.ramsOutstanding > 0 ? 'amber' : 'neutral'}
                  icon={<FileWarning className="w-3.5 h-3.5" />}
                />
                <QueueTile
                  to="/job-reports"
                  label="Job reports to review"
                  value={q.reportsToReview}
                  tone={q.reportsToReview > 0 ? 'lime' : 'neutral'}
                  icon={<ClipboardCheck className="w-3.5 h-3.5" />}
                />
              </div>
            </section>

            {/* Accounts Card */}
            <section className="bg-white rounded-xl border border-[var(--line)] p-5 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2">
                    <PoundSterling className="w-4 h-4 text-[var(--limeDeep)]" />
                    <h3 className="text-sm font-bold text-[var(--head)]">Accounts (net of VAT)</h3>
                  </div>
                  <div className="flex items-baseline gap-2 mt-1">
                    <span className="text-2xl font-extrabold text-[var(--head)] num">
                      {formatGBP(r15.accountsChart.currentNet)}
                    </span>
                    <span className="text-xs text-[var(--muted)]">this {accPeriod}</span>
                    <DeltaBadge pct={r15.accountsChart.deltaPct} />
                  </div>
                </div>
                <PeriodSwitch value={accPeriod} onChange={setAccPeriod} />
              </div>

              <AccountsAreaChart buckets={r15.accountsChart.buckets} />

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2 border-t border-[var(--line2)]">
                <MoneyTile to="/jobs?status=REQINV" label="Ready to invoice" count={q.readyToInvoice.count} sum={q.readyToInvoice.sum} />
                <MoneyTile to="/invoices?status=SENT" label="Outstanding" count={q.invoicesOutstanding.count} sum={q.invoicesOutstanding.sum} />
                <MoneyTile
                  to="/invoices?status=OVERDUE"
                  label="Overdue"
                  count={q.invoicesOverdue.count}
                  sum={q.invoicesOverdue.sum}
                  danger={q.invoicesOverdue.count > 0}
                />
                <MoneyTile to="/jobs?attn=po" label="Waiting client PO" count={q.waitingClientPo.count} sum={q.waitingClientPo.sum} />
              </div>
            </section>
          </div>

          {/* Lower 4-card row */}
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
            <SummaryCard title="Quotes" icon={<FileText className="w-4 h-4 text-[var(--slate)]" />} to="/quotes">
              <RowLink to="/quotes" label="Draft quotes" right={`${q.draftQuotes.count} · ${formatGBP(q.draftQuotes.sum)}`} />
              <RowLink to="/quotes" label="Awaiting approval" right={`${q.quotesAwaiting.count} · ${formatGBP(q.quotesAwaiting.sum)}`} />
            </SummaryCard>

            <SummaryCard title="Assets & PPM" icon={<ShieldAlert className="w-4 h-4 text-[var(--limeDeep)]" />} to="/assets">
              <RowLink to="/jobs?type=SERVICE" label="PPMs auto-logged" right={String(q.ppmsAutoLogged)} />
              <RowLink
                to="/assets"
                label="Assets overdue a service"
                right={String(q.assetsOverdue)}
                alert={q.assetsOverdue > 0}
              />
            </SummaryCard>

            <SummaryCard title="Purchase orders" icon={<ShoppingCart className="w-4 h-4 text-[var(--amber)]" />} to="/purchase-orders">
              <RowLink to="/purchase-orders" label="POs to receive" right={String(q.posToReceive)} />
              <RowLink to="/purchase-orders" label="POs in query" right={String(q.posInQuery)} alert={q.posInQuery > 0} />
              <RowLink to="/purchase-orders" label="Supplier invoices to approve" right={String(q.supplierInvoicesToApprove)} />
            </SummaryCard>

            <SummaryCard title="Van tracker" icon={<MapPin className="w-4 h-4 text-[var(--limeDeep)]" />} to="/tracker">
              {r15.vanPings.length === 0 ? (
                <div className="text-xs text-[var(--muted)] py-2">No live pings recorded today</div>
              ) : (
                <div className="space-y-2">
                  {r15.vanPings.slice(0, 3).map((p) => (
                    <div key={p.id} className="flex items-center justify-between text-xs">
                      <div className="flex items-center gap-2 min-w-0">
                        <Avatar
                          initials={p.engineer?.code || p.user?.name?.slice(0, 2).toUpperCase() || 'EN'}
                          color={p.engineer?.avatarColor || '#4E7A1C'}
                          size="sm"
                        />
                        <div className="truncate">
                          <div className="font-semibold text-[var(--head)] truncate">
                            {p.engineer?.name || p.user?.name || 'Engineer'}
                          </div>
                          <div className="text-[11px] text-[var(--muted)]">
                            {p.event.replace('_', ' ')} {p.engineer?.vanReg ? `· ${p.engineer.vanReg}` : ''}
                          </div>
                        </div>
                      </div>
                      <span className="text-[11px] text-[var(--faint)] shrink-0">
                        {formatDateTime(p.createdAt)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </SummaryCard>
          </div>

          {/* Urgent Jobs + Activity */}
          <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">
            <section className="xl:col-span-2 bg-white rounded-xl border border-[var(--line)] overflow-hidden">
              <div className="px-4 py-3 border-b border-[var(--line2)] flex items-center justify-between">
                <h3 className="text-sm font-bold text-[var(--head)]">Urgent & Overdue Jobs</h3>
                <Link to="/jobs" className="text-xs font-semibold text-[var(--limeInk)] hover:underline">
                  All open ({data.kpis.openCount})
                </Link>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[var(--soft)] text-[var(--muted)] border-b border-[var(--line2)]">
                    <tr>
                      <th className="px-4 py-2 font-semibold">Job</th>
                      <th className="px-4 py-2 font-semibold">Client & Site</th>
                      <th className="px-4 py-2 font-semibold">Priority</th>
                      <th className="px-4 py-2 font-semibold">Status</th>
                      <th className="px-4 py-2 font-semibold">Target</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--line2)]">
                    {data.urgentJobs.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="px-4 py-6 text-center text-[var(--muted)]">
                          No urgent or overdue jobs right now
                        </td>
                      </tr>
                    ) : (
                      data.urgentJobs.map((j) => (
                        <tr key={j.id} className="hover:bg-[var(--soft)]">
                          <td className="px-4 py-2.5">
                            <Link to={`/jobs/${j.jobNumber}`} className="font-bold text-[var(--head)] hover:underline">
                              #{j.jobNumber}
                            </Link>
                            <div className="text-[11px] text-[var(--muted)] truncate max-w-[200px]">
                              {TYPE_META[j.type].label} · {j.name}
                            </div>
                          </td>
                          <td className="px-4 py-2.5">
                            <div className="font-medium text-[var(--head)]">{j.client.name}</div>
                            <div className="text-[11px] text-[var(--muted)]">{j.site.name}</div>
                          </td>
                          <td className="px-4 py-2.5">
                            <PriorityBadge priority={j.priority} showCode />
                          </td>
                          <td className="px-4 py-2.5">
                            <StatusBadge status={j.status} subStatus={j.subStatus} />
                          </td>
                          <td className="px-4 py-2.5 text-[var(--muted)]">{formatDateTime(j.targetAt)}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </section>

            <section className="bg-white rounded-xl border border-[var(--line)] overflow-hidden">
              <div className="px-4 py-3 border-b border-[var(--line2)]">
                <h3 className="text-sm font-bold text-[var(--head)]">Recent Activity</h3>
              </div>
              <div className="divide-y divide-[var(--line2)] max-h-[340px] overflow-y-auto">
                {data.recentActivities.length === 0 ? (
                  <div className="p-4 text-xs text-[var(--muted)]">No activity yet</div>
                ) : (
                  data.recentActivities.map((a) => (
                    <div key={a.id} className="px-4 py-2.5 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-[var(--head)]">{a.actorName}</span>
                        <span className="text-[11px] text-[var(--faint)]">{formatDateTime(a.createdAt)}</span>
                      </div>
                      <p className="text-[var(--ink)] mt-0.5">{a.message}</p>
                      <Link
                        to={`/jobs/${a.job.jobNumber}`}
                        className="text-[11px] font-medium text-[var(--limeInk)] hover:underline"
                      >
                        Job #{a.job.jobNumber}
                      </Link>
                    </div>
                  ))
                )}
              </div>
            </section>
          </div>
        </div>
      )}
    </Layout>
  );
}

function PeriodSwitch({ value, onChange }: { value: Period; onChange: (p: Period) => void }) {
  return (
    <div className="inline-flex rounded-lg bg-[var(--soft)] p-0.5 border border-[var(--line)]">
      {(['day', 'week', 'month'] as Period[]).map((p) => (
        <button
          key={p}
          type="button"
          onClick={() => onChange(p)}
          className={`px-2.5 py-1 rounded-md text-[11px] font-semibold capitalize transition-colors ${
            value === p ? 'bg-white text-[var(--head)] shadow-2xs' : 'text-[var(--muted)] hover:text-[var(--head)]'
          }`}
        >
          {p}
        </button>
      ))}
    </div>
  );
}

function DeltaBadge({ pct }: { pct: number }) {
  if (!pct) return <span className="text-[11px] text-[var(--faint)]">vs prev</span>;
  const up = pct > 0;
  return (
    <span
      className={`text-[11px] font-semibold px-1.5 py-0.5 rounded ${
        up ? 'bg-[var(--limeSoft)] text-[var(--limeInk)]' : 'bg-[var(--redSoft)] text-[var(--redInk)]'
      }`}
    >
      {up ? '+' : ''}
      {pct}%
    </span>
  );
}

function JobsBarChart({ buckets }: { buckets: { label: string; count: number }[] }) {
  const max = Math.max(1, ...buckets.map((b) => b.count));
  return (
    <div className="h-32 flex items-end gap-2 pt-3">
      {buckets.map((b, i) => {
        const h = Math.max(6, Math.round((b.count / max) * 100));
        const isLast = i === buckets.length - 1;
        return (
          <div key={b.label} className="flex-1 flex flex-col items-center gap-1 min-w-0">
            <span className="text-[10px] font-bold text-[var(--muted)] num">{b.count}</span>
            <div className="w-full flex items-end justify-center h-20">
              <div
                className={`w-full max-w-[34px] rounded-t-md transition-all ${
                  isLast ? 'bg-[var(--lime)]' : 'bg-[var(--limeLine)]'
                }`}
                style={{ height: `${h}%` }}
              />
            </div>
            <span className="text-[10px] text-[var(--muted)] truncate w-full text-center">{b.label}</span>
          </div>
        );
      })}
    </div>
  );
}

function AccountsAreaChart({ buckets }: { buckets: { label: string; net: number }[] }) {
  const max = Math.max(100, ...buckets.map((b) => b.net));
  const w = 360;
  const h = 92;
  const pts = buckets.map((b, i) => {
    const x = buckets.length <= 1 ? w / 2 : Math.round((i / (buckets.length - 1)) * (w - 16)) + 8;
    const y = h - 10 - Math.round((b.net / max) * (h - 20));
    return { x, y, ...b };
  });
  const linePath = pts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ');
  const areaPath = pts.length ? `${linePath} L ${pts[pts.length - 1].x} ${h - 6} L ${pts[0].x} ${h - 6} Z` : '';

  return (
    <div>
      <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-24 overflow-visible">
        <defs>
          <linearGradient id="accGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#8EC044" stopOpacity="0.35" />
            <stop offset="100%" stopColor="#8EC044" stopOpacity="0.02" />
          </linearGradient>
        </defs>
        {areaPath && <path d={areaPath} fill="url(#accGrad)" />}
        {linePath && <path d={linePath} fill="none" stroke="#6E9C2B" strokeWidth="2.5" strokeLinecap="round" />}
        {pts.map((p) => (
          <circle key={p.label} cx={p.x} cy={p.y} r="3.5" fill="#fff" stroke="#6E9C2B" strokeWidth="2" />
        ))}
      </svg>
      <div className="flex justify-between px-1">
        {buckets.map((b) => (
          <span key={b.label} className="text-[10px] text-[var(--muted)]">
            {b.label}
          </span>
        ))}
      </div>
    </div>
  );
}

function QueueTile({
  to,
  label,
  value,
  tone,
  icon,
}: {
  to: string;
  label: string;
  value: number;
  tone: 'red' | 'amber' | 'lime' | 'neutral';
  icon: React.ReactNode;
}) {
  const cls =
    tone === 'red'
      ? 'bg-[var(--redSoft)] border-[#F2C4C1] text-[var(--redInk)]'
      : tone === 'amber'
        ? 'bg-[var(--amberSoft)] border-[#F3D3A0] text-[var(--amberInk)]'
        : tone === 'lime'
          ? 'bg-[var(--limeSoft)] border-[var(--limeLine)] text-[var(--limeInk)]'
          : 'bg-[var(--soft)] border-[var(--line2)] text-[var(--head)]';
  return (
    <Link to={to} className={`rounded-lg border px-3 py-2 flex items-center justify-between hover:opacity-90 ${cls}`}>
      <div className="flex items-center gap-1.5 min-w-0">
        {icon}
        <span className="text-[11px] font-semibold truncate">{label}</span>
      </div>
      <span className="text-sm font-extrabold num ml-2">{value}</span>
    </Link>
  );
}

function MoneyTile({
  to,
  label,
  count,
  sum,
  danger,
}: {
  to: string;
  label: string;
  count: number;
  sum: number;
  danger?: boolean;
}) {
  return (
    <Link
      to={to}
      className={`rounded-lg border p-2.5 hover:border-[var(--line)] ${
        danger ? 'bg-[var(--redSoft)] border-[#F2C4C1]' : 'bg-[var(--soft)] border-[var(--line2)]'
      }`}
    >
      <div className="text-[10px] font-semibold text-[var(--muted)] truncate">{label}</div>
      <div className={`text-sm font-extrabold num mt-0.5 ${danger ? 'text-[var(--redInk)]' : 'text-[var(--head)]'}`}>
        {formatGBP(sum)}
      </div>
      <div className="text-[10px] text-[var(--muted)] num">{count} items</div>
    </Link>
  );
}

function SummaryCard({
  title,
  icon,
  to,
  children,
}: {
  title: string;
  icon: React.ReactNode;
  to: string;
  children: React.ReactNode;
}) {
  return (
    <section className="bg-white rounded-xl border border-[var(--line)] p-4 flex flex-col justify-between">
      <div>
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            {icon}
            <h3 className="text-sm font-bold text-[var(--head)]">{title}</h3>
          </div>
          <Link to={to} className="text-[11px] font-semibold text-[var(--limeInk)] hover:underline">
            Open
          </Link>
        </div>
        <div className="space-y-1.5">{children}</div>
      </div>
    </section>
  );
}

function RowLink({
  to,
  label,
  right,
  alert,
}: {
  to: string;
  label: string;
  right: string;
  alert?: boolean;
}) {
  return (
    <Link
      to={to}
      className="flex items-center justify-between px-2.5 py-1.5 rounded-lg bg-[var(--soft)] hover:bg-[var(--line2)] text-xs"
    >
      <span className="text-[var(--ink)]">{label}</span>
      <span className={`font-bold num ${alert ? 'text-[var(--redInk)]' : 'text-[var(--head)]'}`}>{right}</span>
    </Link>
  );
}
