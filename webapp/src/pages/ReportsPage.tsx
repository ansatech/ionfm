import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Download } from 'lucide-react';
import { Layout } from '../components/Layout';
import { AlertBanner, Avatar, Button, TypeBadge } from '../components/ui';
import { api } from '../lib/api';
import { formatGBP, type JobType } from '../lib/constants';
import { exportToCsv } from '../lib/csv';

interface ReportSummary {
  rev15?: {
    period: string;
    kpis: {
      jobsLogged: number;
      jobsCompleted: number;
      onTargetPct: number | null;
      onTargetMet: number;
      onTargetTotal: number;
      invoicedNet: number;
      invoiceCount: number;
      outstandingTotal: number;
      overdueCount: number;
      quotesWonPct: number | null;
      quotesAccepted: number;
      quotesDeclined: number;
    };
    byClient: {
      clientId: number;
      clientName: string;
      logged: number;
      completed: number;
      invoicedNet: number;
      outstanding: number;
    }[];
    byEngineer: {
      engineerId: number;
      code: string;
      name: string;
      avatarColor: string;
      visits: number;
      onSiteMins: number;
      travelMins: number;
    }[];
    byType: { type: JobType; count: number }[];
    ppmBySite: {
      siteId: number;
      siteName: string;
      clientName: string;
      totalAssets: number;
      overdue: number;
      due30: number;
      inDatePct: number;
    }[];
  };
}

function fmtMins(mins: number): string {
  if (!mins) return 'None';
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return h ? `${h}h ${m}m` : `${m}m`;
}

export function ReportsPage() {
  const [per, setPer] = useState<'7' | '30' | '90' | 'all'>('30');
  const [data, setData] = useState<ReportSummary | null>(null);
  const [err, setErr] = useState('');

  useEffect(() => {
    api<ReportSummary>(`/reports/summary?period=${per}`)
      .then(setData)
      .catch((e) => setErr(e instanceof Error ? e.message : 'Failed to load reports'));
  }, [per]);

  const r = data?.rev15;
  const k = r?.kpis;
  const maxType = Math.max(1, ...(r?.byType || []).map((t) => t.count));

  return (
    <Layout title="Reports">
      <div className="space-y-4">
        {err && <AlertBanner type="err" text={err} />}

        <div className="seg" role="group" aria-label="Period">
          {(
            [
              ['7', 'Last 7 days'],
              ['30', 'Last 30 days'],
              ['90', 'Last 90 days'],
              ['all', 'All time'],
            ] as const
          ).map(([val, label]) => (
            <button key={val} type="button" onClick={() => setPer(val)} className={per === val ? 'on' : ''}>
              {label}
            </button>
          ))}
        </div>

        {/* 5 KPI Cards */}
        <div className="grid grid-cols-2 md:grid-cols-5 gap-3.5">
          <div className="ion-card p-5">
            <div className="text-xs font-semibold text-[var(--muted)]">Jobs completed</div>
            <div className="text-[28px] font-extrabold text-[var(--head)] num mt-1">
              {k?.jobsCompleted ?? 0}
            </div>
            <div className="text-xs text-[var(--muted)] mt-0.5">{k?.jobsLogged ?? 0} logged</div>
          </div>

          <div className="ion-card p-5">
            <div className="text-xs font-semibold text-[var(--muted)]">Completed on target</div>
            <div className="text-[28px] font-extrabold text-[var(--limeInk)] num mt-1">
              {k?.onTargetPct === null || k?.onTargetPct === undefined ? 'None' : `${k.onTargetPct}%`}
            </div>
            <div className="text-xs text-[var(--muted)] mt-0.5">
              {k?.onTargetTotal ? `${k.onTargetMet} of ${k.onTargetTotal} with target` : 'No targeted jobs'}
            </div>
          </div>

          <div className="ion-card p-5">
            <div className="text-xs font-semibold text-[var(--muted)]">Invoiced</div>
            <div className="text-[28px] font-extrabold text-[var(--head)] num mt-1">
              {formatGBP(k?.invoicedNet ?? 0)}
            </div>
            <div className="text-xs text-[var(--muted)] mt-0.5">{k?.invoiceCount ?? 0} invoices, net</div>
          </div>

          <div className="ion-card p-5">
            <div className="text-xs font-semibold text-[var(--muted)]">Outstanding</div>
            <div className="text-[28px] font-extrabold text-[var(--head)] num mt-1">
              {formatGBP(k?.outstandingTotal ?? 0)}
            </div>
            <div className="text-xs text-[var(--muted)] mt-0.5">{k?.overdueCount ?? 0} overdue</div>
          </div>

          <div className="ion-card p-5">
            <div className="text-xs font-semibold text-[var(--muted)]">Quotes won</div>
            <div className="text-[28px] font-extrabold text-[var(--head)] num mt-1">
              {k?.quotesWonPct === null || k?.quotesWonPct === undefined ? 'None' : `${k.quotesWonPct}%`}
            </div>
            <div className="text-xs text-[var(--muted)] mt-0.5">
              {k?.quotesAccepted ?? 0} accepted, {k?.quotesDeclined ?? 0} declined
            </div>
          </div>
        </div>

        {/* Row 1: By client & By engineer */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-[18px]">
          <section className="ion-card overflow-hidden">
            <div className="flex items-start justify-between px-6 pt-5 pb-3">
              <div>
                <h2 className="m-0 text-[18px] font-bold text-[var(--head)]">By client</h2>
                <p className="m-0 text-[13px] text-[var(--muted)]">Jobs and money in the period.</p>
              </div>
              <Button
                variant="secondary"
                size="sm"
                onClick={() =>
                  exportToCsv(
                    `ionfm-report-clients-${per}.csv`,
                    ['Client', 'Logged', 'Completed', 'Invoiced Net', 'Outstanding'],
                    (r?.byClient || []).map((c) => [
                      c.clientName,
                      c.logged,
                      c.completed,
                      c.invoicedNet.toFixed(2),
                      c.outstanding.toFixed(2),
                    ]),
                  )
                }
              >
                <Download className="w-3.5 h-3.5" /> Export
              </Button>
            </div>
            <table className="ion-table text-xs">
              <thead>
                <tr>
                  <th>Client</th>
                  <th>Logged</th>
                  <th>Completed</th>
                  <th>Invoiced, net</th>
                  <th>Outstanding</th>
                </tr>
              </thead>
              <tbody>
                {(r?.byClient || []).length === 0 ? (
                  <tr>
                    <td colSpan={5} className="text-center text-[var(--muted)] py-6">
                      Nothing in this period.
                    </td>
                  </tr>
                ) : (
                  (r?.byClient || []).map((c) => (
                    <tr key={c.clientId}>
                      <td className="font-bold text-[var(--head)]">
                        <Link to={`/clients?id=${c.clientId}`} className="hover:underline">
                          {c.clientName}
                        </Link>
                      </td>
                      <td className="num">{c.logged}</td>
                      <td className="num">{c.completed}</td>
                      <td className="num">{formatGBP(c.invoicedNet)}</td>
                      <td className="num font-bold">{formatGBP(c.outstanding)}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </section>

          <section className="ion-card overflow-hidden">
            <div className="flex items-start justify-between px-6 pt-5 pb-3">
              <div>
                <h2 className="m-0 text-[18px] font-bold text-[var(--head)]">By engineer</h2>
                <p className="m-0 text-[13px] text-[var(--muted)]">Visits and hours from the mobile app.</p>
              </div>
              <Button
                variant="secondary"
                size="sm"
                onClick={() =>
                  exportToCsv(
                    `ionfm-report-engineers-${per}.csv`,
                    ['Engineer', 'Visits', 'On site mins', 'Travel mins'],
                    (r?.byEngineer || []).map((e) => [e.name, e.visits, e.onSiteMins, e.travelMins]),
                  )
                }
              >
                <Download className="w-3.5 h-3.5" /> Export
              </Button>
            </div>
            <table className="ion-table text-xs">
              <thead>
                <tr>
                  <th>Engineer</th>
                  <th>Visits</th>
                  <th>On site</th>
                  <th>Travel</th>
                </tr>
              </thead>
              <tbody>
                {(r?.byEngineer || []).length === 0 ? (
                  <tr>
                    <td colSpan={4} className="text-center text-[var(--muted)] py-6">
                      Nothing in this period.
                    </td>
                  </tr>
                ) : (
                  (r?.byEngineer || []).map((e) => (
                    <tr key={e.engineerId}>
                      <td>
                        <div className="flex items-center gap-2">
                          <Avatar initials={e.code} color={e.avatarColor} size="sm" />
                          <b className="text-[var(--head)]">{e.name}</b>
                        </div>
                      </td>
                      <td className="num">{e.visits}</td>
                      <td className="num">{fmtMins(e.onSiteMins)}</td>
                      <td className="num">{fmtMins(e.travelMins)}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </section>
        </div>

        {/* Row 2: Jobs by type & PPM by site */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-[18px]">
          <section className="ion-card p-6 space-y-4">
            <div>
              <h2 className="m-0 text-[18px] font-bold text-[var(--head)]">Jobs by type</h2>
              <p className="m-0 text-[13px] text-[var(--muted)]">Logged in the period.</p>
            </div>
            <div className="space-y-3">
              {(r?.byType || []).map((row) => (
                <div key={row.type} className="flex items-center gap-3">
                  <div className="w-24 shrink-0">
                    <TypeBadge type={row.type} />
                  </div>
                  <div className="flex-1 h-2.5 rounded-full bg-[var(--soft)] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[var(--lime)]"
                      style={{ width: `${Math.round((row.count / maxType) * 100)}%` }}
                    />
                  </div>
                  <b className="w-8 text-right num text-[var(--head)]">{row.count}</b>
                </div>
              ))}
            </div>
          </section>

          <section className="ion-card overflow-hidden">
            <div className="flex items-start justify-between px-6 pt-5 pb-3">
              <div>
                <h2 className="m-0 text-[18px] font-bold text-[var(--head)]">PPM by site</h2>
                <p className="m-0 text-[13px] text-[var(--muted)]">Assets in date today.</p>
              </div>
              <Button
                variant="secondary"
                size="sm"
                onClick={() =>
                  exportToCsv(
                    `ionfm-report-ppm-${per}.csv`,
                    ['Site', 'Client', 'Assets', 'Overdue', 'Due in 30d', 'In date %'],
                    (r?.ppmBySite || []).map((s) => [
                      s.siteName,
                      s.clientName,
                      s.totalAssets,
                      s.overdue,
                      s.due30,
                      `${s.inDatePct}%`,
                    ]),
                  )
                }
              >
                <Download className="w-3.5 h-3.5" /> Export
              </Button>
            </div>
            <table className="ion-table text-xs">
              <thead>
                <tr>
                  <th>Site</th>
                  <th>Assets</th>
                  <th>Overdue</th>
                  <th>Due 30d</th>
                  <th>In date</th>
                </tr>
              </thead>
              <tbody>
                {(r?.ppmBySite || []).length === 0 ? (
                  <tr>
                    <td colSpan={5} className="text-center text-[var(--muted)] py-6">
                      No assets registered.
                    </td>
                  </tr>
                ) : (
                  (r?.ppmBySite || []).map((s) => (
                    <tr key={s.siteId}>
                      <td>
                        <Link to={`/sites/${s.siteId}`} className="font-bold text-[var(--head)] hover:underline">
                          {s.siteName}
                        </Link>
                        <div className="text-[11px] text-[var(--muted)]">{s.clientName}</div>
                      </td>
                      <td className="num">{s.totalAssets}</td>
                      <td className="num font-bold text-[var(--redInk)]">{s.overdue}</td>
                      <td className="num">{s.due30}</td>
                      <td className="num font-bold">{s.inDatePct}%</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </section>
        </div>
      </div>
    </Layout>
  );
}
