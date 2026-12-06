import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, Briefcase, Clock, FileWarning, PoundSterling, UserX } from 'lucide-react';
import { Layout } from '../components/Layout';
import { AlertBanner, EmptyState, PriorityBadge, StatusBadge } from '../components/ui';
import { api, type Job } from '../lib/api';
import {
  formatDateTime,
  formatGBP,
  STATUS_META,
  STATUS_ORDER,
  TYPE_META,
} from '../lib/constants';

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
}

export function DashboardPage() {
  const [data, setData] = useState<DashboardSummary | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api<DashboardSummary>('/dashboard/summary')
      .then(setData)
      .catch((e) => setError(e.message));
  }, []);

  return (
    <Layout title="Dashboard">
      {error && <div className="mb-4"><AlertBanner type="err" text={error} /></div>}
      {!data ? (
        <div className="text-sm text-[var(--muted)]">Loading dashboard...</div>
      ) : (
        <div className="space-y-6">
          <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3">
            <KpiCard icon={<Briefcase className="w-4 h-4" />} label="Open Jobs" value={data.kpis.openCount} to="/jobs" />
            <KpiCard icon={<AlertTriangle className="w-4 h-4 text-[var(--red)]" />} label="Overdue" value={data.kpis.overdueCount} tone="red" to="/jobs?attn=overdue" />
            <KpiCard icon={<FileWarning className="w-4 h-4 text-[var(--amber)]" />} label="RAMS Needed" value={data.kpis.ramsNeededCount} tone="amber" to="/jobs?attn=rams" />
            <KpiCard icon={<Clock className="w-4 h-4 text-[var(--amber)]" />} label="Awaiting PO" value={data.kpis.awaitingPoCount} tone="amber" to="/jobs?attn=po" />
            <KpiCard icon={<UserX className="w-4 h-4 text-[var(--slate)]" />} label="Unassigned" value={data.kpis.unassignedCount} to="/jobs?attn=unassigned" />
            <KpiCard icon={<PoundSterling className="w-4 h-4 text-[var(--limeDeep)]" />} label="Open Value" value={formatGBP(data.kpis.totalOpenValue)} to="/jobs" />
          </div>

          <section className="bg-white rounded-xl border border-[var(--line)] p-4">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-sm font-bold text-[var(--head)]">Jobs by Status</h2>
              <Link to="/jobs" className="text-xs font-semibold text-[var(--limeInk)] hover:underline">
                View all jobs
              </Link>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2">
              {STATUS_ORDER.map((st) => {
                const meta = STATUS_META[st];
                return (
                  <Link
                    key={st}
                    to={`/jobs?status=${st}`}
                    className="rounded-lg border border-[var(--line2)] p-2.5 hover:border-[var(--line)] transition-colors"
                    style={{ background: meta.bg }}
                  >
                    <div className="text-[11px] font-semibold truncate" style={{ color: meta.ink }}>
                      {meta.label}
                    </div>
                    <div className="text-xl font-extrabold num mt-0.5" style={{ color: meta.ink }}>
                      {data.byStatus[st] ?? 0}
                    </div>
                  </Link>
                );
              })}
            </div>
          </section>

          <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
            <section className="xl:col-span-2 bg-white rounded-xl border border-[var(--line)] overflow-hidden">
              <div className="px-4 py-3 border-b border-[var(--line2)] flex items-center justify-between">
                <h2 className="text-sm font-bold text-[var(--head)]">Urgent & Overdue Jobs</h2>
                <Link to="/jobs/new" className="px-3 py-1.5 rounded-lg bg-[var(--lime)] text-white text-xs font-semibold hover:bg-[var(--limeDeep)]">
                  + New Job
                </Link>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[var(--soft)] text-[var(--muted)] border-b border-[var(--line2)]">
                    <tr>
                      <th className="px-4 py-2.5 font-semibold">Job</th>
                      <th className="px-3 py-2.5 font-semibold">Client & Site</th>
                      <th className="px-3 py-2.5 font-semibold">Priority</th>
                      <th className="px-3 py-2.5 font-semibold">Status</th>
                      <th className="px-3 py-2.5 font-semibold">Target</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--line2)]">
                    {data.urgentJobs.map((j) => (
                      <tr key={j.id} className="hover:bg-[var(--soft)]">
                        <td className="px-4 py-2.5">
                          <Link to={`/jobs/${j.jobNumber}`} className="font-semibold text-[var(--head)] hover:underline">
                            <span className="num">#{j.jobNumber}</span> · {j.name}
                          </Link>
                          <div className="text-[11px] text-[var(--muted)] mt-0.5">
                            {TYPE_META[j.type].label} · {j.category}
                          </div>
                        </td>
                        <td className="px-3 py-2.5">
                          <div className="font-medium text-[var(--head)]">{j.client.name}</div>
                          <div className="text-[11px] text-[var(--muted)]">{j.site.name}</div>
                        </td>
                        <td className="px-3 py-2.5">
                          <PriorityBadge priority={j.priority} showCode />
                        </td>
                        <td className="px-3 py-2.5">
                          <StatusBadge status={j.status} />
                        </td>
                        <td className="px-3 py-2.5 num text-[var(--muted)]">{formatDateTime(j.targetAt)}</td>
                      </tr>
                    ))}
                    {data.urgentJobs.length === 0 && (
                      <tr>
                        <td colSpan={5}>
                          <EmptyState message="No urgent or overdue jobs right now" />
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </section>

            <section className="bg-white rounded-xl border border-[var(--line)] overflow-hidden">
              <div className="px-4 py-3 border-b border-[var(--line2)]">
                <h2 className="text-sm font-bold text-[var(--head)]">Recent Activity</h2>
              </div>
              <div className="divide-y divide-[var(--line2)]">
                {data.recentActivities.length === 0 ? (
                  <EmptyState message="No recent activity yet" />
                ) : (
                  data.recentActivities.map((a) => (
                    <Link
                      key={a.id}
                      to={`/jobs/${a.job.jobNumber}`}
                      className="block px-4 py-2.5 hover:bg-[var(--soft)]"
                    >
                      <div className="flex items-center justify-between text-[11px] text-[var(--muted)]">
                        <span className="font-semibold text-[var(--head)]">
                          #{a.job.jobNumber} · {a.actorName}
                        </span>
                        <span>{formatDateTime(a.createdAt)}</span>
                      </div>
                      <div className="text-xs text-[var(--ink)] mt-0.5">{a.message}</div>
                    </Link>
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

function KpiCard({
  icon,
  label,
  value,
  to,
  tone,
}: {
  icon: React.ReactNode;
  label: string;
  value: string | number;
  to: string;
  tone?: 'red' | 'amber';
}) {
  const border =
    tone === 'red'
      ? 'border-[#F2C4C1] bg-[#FCEBEA]/40'
      : tone === 'amber'
        ? 'border-[#F3D3A0] bg-[#FFF2DD]/40'
        : 'border-[var(--line)] bg-white';

  return (
    <Link to={to} className={`rounded-xl border p-3.5 hover:shadow-sm transition-shadow ${border}`}>
      <div className="flex items-center justify-between text-xs text-[var(--muted)] font-medium">
        <span>{label}</span>
        {icon}
      </div>
      <div className="text-2xl font-extrabold text-[var(--head)] num mt-1.5">{value}</div>
    </Link>
  );
}
