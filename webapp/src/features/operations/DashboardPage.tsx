import { useMemo, useState } from 'react';
import { WorkspaceTopbar } from '../../components/layout/WorkspaceTopbar';
import { DataTable, type Column } from '../../components/ui/DataTable';
import { KpiStrip, type KpiItem } from '../../components/ui/KpiStrip';
import { StatusBadge } from '../../components/ui/StatusBadge';
import {
  OPEN_STATUSES,
  PRIORITY_MAP,
  STATUS,
  isQuoteJob,
} from '../../engine/constants';
import { openLegacyJob, openLegacyNewJob } from '../../services/backendHydrator';
import { formatGbp, formatShortDate } from '../../services/formatters';
import { useWorkspace } from '../../store/workspaceStore';

interface PriorityJobRow {
  no: number;
  client: string;
  site: string;
  description: string;
  pri: number;
  targetAt: Date | null;
  status: string;
}

const PRIORITY_COLUMNS: Column<PriorityJobRow>[] = [
  {
    key: 'no',
    header: 'Job',
    width: '12%',
    render: (r) => <b className="num">{r.no}</b>,
  },
  {
    key: 'client',
    header: 'Client & site',
    width: '32%',
    render: (r) => (
      <>
        <b>{r.client}</b>
        <small className="muted">{r.site}</small>
      </>
    ),
  },
  {
    key: 'work',
    header: 'Work',
    width: '28%',
    render: (r) => r.description,
  },
  {
    key: 'pri',
    header: 'Priority',
    width: '14%',
    render: (r) => <span className={`prb p${r.pri}`}>{PRIORITY_MAP[r.pri]?.l || `P${r.pri}`}</span>,
  },
  {
    key: 'target',
    header: 'Due',
    width: '14%',
    render: (r) => <span className="num">{formatShortDate(r.targetAt)}</span>,
  },
];

export function DashboardPage() {
  const { data, navigate } = useWorkspace();
  const [nowTs] = useState(() => Date.now());

  const summary = useMemo(() => {
    const jobs = (data?.jobs || []).filter((j) => !isQuoteJob(j));
    const quotes = (data?.jobs || []).filter(isQuoteJob);
    const openJobs = jobs.filter((j) => OPEN_STATUSES.includes((j.st || '').toLowerCase()));

    let overdueAssets = 0;
    Object.values(data?.assets || {}).forEach((list) => {
      (list || []).forEach((a) => {
        const dt = a.next instanceof Date ? a.next : a.next ? new Date(a.next) : null;
        if (dt && dt.getTime() < nowTs) overdueAssets += 1;
      });
    });

    const openQuotes = quotes.filter((q) => !['accepted', 'declined'].includes((q.st || '').toLowerCase()));
    const outstandingInvoices = (data?.invoices || []).filter(
      ({ inv }) => String(inv?.status || '').toLowerCase() !== 'paid',
    );
    const outstandingTotal = outstandingInvoices.reduce(
      (sum, { inv }) => sum + (Number(inv?.total) || 0),
      0,
    );
    const unreadInbox = (data?.inbox || []).filter((m) => !m.done).length;
    const openPos =
      (data?.generalPos || []).filter((p) => !['Received', 'Cancelled'].includes(p.status)).length +
      (data?.jobPos || []).filter(({ po }) => !['Received', 'Cancelled'].includes(po?.status)).length;

    const statusCounts = new Map<string, number>();
    jobs.forEach((j) => {
      const st = (j.st || 'new').toLowerCase();
      statusCounts.set(st, (statusCounts.get(st) || 0) + 1);
    });

    const priorityQueue: PriorityJobRow[] = [...openJobs]
      .sort((a, b) => {
        const pa = Number(a.pri) || 7;
        const pb = Number(b.pri) || 7;
        if (pa !== pb) return pa - pb;
        const ta = a.t ? new Date(a.t).getTime() : Infinity;
        const tb = b.t ? new Date(b.t).getTime() : Infinity;
        return ta - tb;
      })
      .slice(0, 8)
      .map((j) => ({
        no: Number(j.no) || 0,
        client: j.cl || 'Unknown',
        site: j.site || 'Main site',
        description: j.name || j.d || j.cat || 'Job',
        pri: Math.min(7, Math.max(1, Number(j.pri) || 3)),
        targetAt: j.t instanceof Date ? j.t : j.t ? new Date(j.t) : null,
        status: (j.st || 'new').toLowerCase(),
      }));

    return {
      openJobsCount: openJobs.length,
      overdueAssets,
      openQuotesCount: openQuotes.length,
      outstandingCount: outstandingInvoices.length,
      outstandingTotal,
      unreadInbox,
      openPos,
      statusCounts,
      priorityQueue,
    };
  }, [data, nowTs]);

  const kpis: KpiItem[] = [
    {
      label: 'Open jobs',
      value: summary.openJobsCount,
      hint: 'Active call-outs & PPMs',
      tone: 'good',
      onClick: () => navigate('jobs'),
    },
    {
      label: 'Overdue assets',
      value: summary.overdueAssets,
      hint: 'PPM checks past due',
      tone: summary.overdueAssets > 0 ? 'danger' : 'default',
      onClick: () => navigate('assets'),
    },
    {
      label: 'Open quotes',
      value: summary.openQuotesCount,
      hint: 'Awaiting client response',
      tone: 'warn',
      onClick: () => navigate('quotes'),
    },
    {
      label: 'Outstanding invoices',
      value: summary.outstandingCount,
      hint: formatGbp(summary.outstandingTotal),
      tone: summary.outstandingCount > 0 ? 'warn' : 'default',
      onClick: () => navigate('invoices'),
    },
  ];

  return (
    <>
      <WorkspaceTopbar
        title="Dashboard"
        actions={
          <button type="button" className="btn go" onClick={() => openLegacyNewJob()}>
            <svg className="ico" viewBox="0 0 24 24" aria-hidden="true">
              <path d="M12 5v14M5 12h14" />
            </svg>
            <span>New job</span>
          </button>
        }
      />

      <KpiStrip items={kpis} />

      <div className="rcg2">
        <section className="card njc rcc">
          <div className="njch">
            <div>
              <h2>Priority open jobs</h2>
              <p>Next 8 open jobs ordered by SLA priority and due date.</p>
            </div>
            <span className="grow" />
            <button type="button" className="btn sm" onClick={() => navigate('jobs')}>
              View all jobs
            </button>
          </div>
          <DataTable
            rows={summary.priorityQueue}
            columns={PRIORITY_COLUMNS}
            rowKey={(r) => r.no}
            tableClassName="rct"
            showChevron
            onRowClick={(r) => {
              if (r.no > 0) openLegacyJob(r.no);
            }}
            emptyTitle="No open jobs"
            emptyDescription="All active jobs are completed or invoiced."
          />
        </section>

        <section className="card njc rcc">
          <div className="njch">
            <div>
              <h2>Operations overview</h2>
              <p>Job pipeline by status and quick workspace shortcuts.</p>
            </div>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            {STATUS.map((st) => (
              <div
                key={st.k}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '8px 12px',
                  borderRadius: '12px',
                  background: 'var(--soft)',
                }}
              >
                <StatusBadge status={st.k} />
                <b className="num">{summary.statusCounts.get(st.k) || 0}</b>
              </div>
            ))}
            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginTop: '6px' }}>
              <button type="button" className="btn sm" onClick={() => navigate('inbox')}>
                Inbox to do ({summary.unreadInbox})
              </button>
              <button type="button" className="btn sm" onClick={() => navigate('pos')}>
                Open POs ({summary.openPos})
              </button>
              <button type="button" className="btn sm" onClick={() => navigate('schedule')}>
                Open schedule
              </button>
            </div>
          </div>
        </section>
      </div>
    </>
  );
}
