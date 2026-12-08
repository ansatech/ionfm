import { useMemo, useState } from 'react';
import { WorkspaceTopbar } from '../../components/layout/WorkspaceTopbar';
import { DataTable, type Column } from '../../components/ui/DataTable';
import { FilterTabs, type FilterTabItem } from '../../components/ui/FilterTabs';
import { KpiStrip, type KpiItem } from '../../components/ui/KpiStrip';
import { isQuoteJob } from '../../engine/constants';
import { formatGbp } from '../../services/formatters';
import { useWorkspace } from '../../store/workspaceStore';

interface ClientBreakdownRow {
  client: string;
  jobsCount: number;
  completedCount: number;
  totalValue: number;
}

interface CategoryBreakdownRow {
  category: string;
  jobsCount: number;
  totalValue: number;
}

const CLIENT_COLUMNS: Column<ClientBreakdownRow>[] = [
  { key: 'client', header: 'Client', width: '48%', render: (r) => <b>{r.client}</b> },
  {
    key: 'jobs',
    header: 'Jobs',
    align: 'right',
    width: '16%',
    render: (r) => <span className="num">{r.jobsCount}</span>,
  },
  {
    key: 'done',
    header: 'Completed',
    align: 'right',
    width: '16%',
    render: (r) => <span className="num">{r.completedCount}</span>,
  },
  {
    key: 'val',
    header: 'Value',
    align: 'right',
    width: '20%',
    render: (r) => <span className="num b">{formatGbp(r.totalValue)}</span>,
  },
];

const CATEGORY_COLUMNS: Column<CategoryBreakdownRow>[] = [
  { key: 'category', header: 'Trade / category', width: '60%', render: (r) => <b>{r.category}</b> },
  {
    key: 'jobs',
    header: 'Jobs',
    align: 'right',
    width: '18%',
    render: (r) => <span className="num">{r.jobsCount}</span>,
  },
  {
    key: 'val',
    header: 'Value',
    align: 'right',
    width: '22%',
    render: (r) => <span className="num b">{formatGbp(r.totalValue)}</span>,
  },
];

const PERIOD_TABS: readonly FilterTabItem[] = [
  { key: '30', label: 'Last 30 days' },
  { key: '90', label: 'Last 90 days' },
  { key: 'all', label: 'All time' },
];

export function ReportsPage() {
  const { data } = useWorkspace();
  const [period, setPeriod] = useState<'30' | '90' | 'all'>('30');
  const [nowTs] = useState(() => Date.now());

  const { kpis, topClients, byCategory } = useMemo(() => {
    const cutoff =
      period === 'all' ? 0 : nowTs - Number(period) * 86_400_000;

    const jobs = (data?.jobs || []).filter((j) => {
      if (isQuoteJob(j)) return false;
      if (cutoff === 0) return true;
      const dt = j.c instanceof Date ? j.c.getTime() : j.c ? new Date(j.c).getTime() : 0;
      return dt >= cutoff;
    });

    const completed = jobs.filter((j) =>
      ['completed', 'reqinv', 'invoiced'].includes((j.st || '').toLowerCase()),
    );

    const invoicedTotal = (data?.invoices || []).reduce((sum, { inv }) => {
      if (cutoff > 0 && inv?.sent) {
        const ts = inv.sent instanceof Date ? inv.sent.getTime() : new Date(inv.sent).getTime();
        if (ts < cutoff) return sum;
      }
      return sum + (Number(inv?.total) || 0);
    }, 0);

    const allPos = [
      ...(data?.generalPos || []),
      ...(data?.jobPos || []).map((x) => x.po),
    ];
    const poSpend = allPos.reduce((sum, po) => {
      if (!po || po.status === 'Cancelled') return sum;
      if (cutoff > 0 && po.d) {
        const ts = po.d instanceof Date ? po.d.getTime() : new Date(po.d).getTime();
        if (ts < cutoff) return sum;
      }
      const net = (po.items || []).reduce(
        (s: number, it: { qty?: number; cost?: number }) =>
          s + (Number(it.qty) || 0) * (Number(it.cost) || 0),
        0,
      );
      return sum + net;
    }, 0);

    const clientMap = new Map<string, ClientBreakdownRow>();
    const catMap = new Map<string, CategoryBreakdownRow>();

    jobs.forEach((j) => {
      const client = j.cl || 'Unknown';
      const val = Number(j.val) || 0;
      const isDone = ['completed', 'reqinv', 'invoiced'].includes((j.st || '').toLowerCase());
      const curClient = clientMap.get(client) || {
        client,
        jobsCount: 0,
        completedCount: 0,
        totalValue: 0,
      };
      curClient.jobsCount += 1;
      if (isDone) curClient.completedCount += 1;
      curClient.totalValue += val;
      clientMap.set(client, curClient);

      const cat = j.cat || 'Fire alarm';
      const curCat = catMap.get(cat) || { category: cat, jobsCount: 0, totalValue: 0 };
      curCat.jobsCount += 1;
      curCat.totalValue += val;
      catMap.set(cat, curCat);
    });

    const items: KpiItem[] = [
      { label: 'Jobs logged', value: jobs.length },
      { label: 'Completed', value: completed.length, tone: 'good' },
      { label: 'Invoiced total', value: formatGbp(invoicedTotal), tone: 'good' },
      { label: 'PO spend (net)', value: formatGbp(poSpend), tone: 'warn' },
    ];

    return {
      kpis: items,
      topClients: Array.from(clientMap.values())
        .sort((a, b) => b.totalValue - a.totalValue || b.jobsCount - a.jobsCount)
        .slice(0, 10),
      byCategory: Array.from(catMap.values()).sort(
        (a, b) => b.jobsCount - a.jobsCount || b.totalValue - a.totalValue,
      ),
    };
  }, [data, period, nowTs]);

  return (
    <>
      <WorkspaceTopbar title="Reports" />

      <section className="card rcl" style={{ overflow: 'hidden' }}>
        <FilterTabs
          tabs={PERIOD_TABS}
          activeKey={period}
          onChange={(k) => setPeriod(k as '30' | '90' | 'all')}
          ariaLabel="Report period"
        />
      </section>

      <KpiStrip items={kpis} />

      <div className="rcg2">
        <section className="card njc rcc">
          <div className="njch">
            <div>
              <h2>Top clients</h2>
              <p>Ranked by job value in the selected period.</p>
            </div>
          </div>
          <DataTable
            rows={topClients}
            columns={CLIENT_COLUMNS}
            rowKey={(r) => r.client}
            tableClassName="rct"
            emptyTitle="No jobs in this period"
          />
        </section>

        <section className="card njc rcc">
          <div className="njch">
            <div>
              <h2>Jobs by trade</h2>
              <p>Volume and value across service categories.</p>
            </div>
          </div>
          <DataTable
            rows={byCategory}
            columns={CATEGORY_COLUMNS}
            rowKey={(r) => r.category}
            tableClassName="rct"
            emptyTitle="No category data"
          />
        </section>
      </div>
    </>
  );
}
