import { useMemo, useState } from 'react';
import { FilteredTablePage } from '../../components/layout/FilteredTablePage';
import type { Column } from '../../components/ui/DataTable';
import type { FilterTabItem } from '../../components/ui/FilterTabs';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { openLegacyJob } from '../../services/backendHydrator';
import { formatGbp, formatShortDate } from '../../services/formatters';
import { useWorkspace } from '../../store/workspaceStore';

interface InvoiceRow {
  rowId: string;
  invoiceNo: string;
  jobNo: number;
  client: string;
  site: string;
  poNo: string;
  issuedAt: Date | null;
  dueAt: Date | null;
  status: string;
  statusKey: string;
  total: number;
}

const INVOICE_STATUSES = ['draft', 'sent', 'overdue', 'paid'] as const;

const COLUMNS: Column<InvoiceRow>[] = [
  {
    key: 'invoiceNo',
    header: 'Invoice #',
    sortable: true,
    width: '13%',
    render: (row) => <b className="num">{row.invoiceNo}</b>,
  },
  {
    key: 'jobNo',
    header: 'Job',
    sortable: true,
    width: '10%',
    render: (row) => (
      <span className="num">{row.jobNo > 0 ? row.jobNo : '—'}</span>
    ),
  },
  {
    key: 'client',
    header: 'Client & site',
    sortable: true,
    width: '27%',
    render: (row) => (
      <>
        <b>{row.client}</b>
        <small className="muted">{row.site}</small>
      </>
    ),
  },
  {
    key: 'poNo',
    header: 'PO #',
    sortable: true,
    width: '12%',
    render: (row) => (
      <span className="num">{row.poNo || <span className="muted">—</span>}</span>
    ),
  },
  {
    key: 'issued',
    header: 'Issued',
    sortable: true,
    width: '10%',
    render: (row) => <span className="num">{formatShortDate(row.issuedAt)}</span>,
  },
  {
    key: 'due',
    header: 'Due',
    sortable: true,
    width: '10%',
    render: (row) => <span className="num">{formatShortDate(row.dueAt)}</span>,
  },
  {
    key: 'status',
    header: 'Status',
    sortable: true,
    width: '9%',
    render: (row) => <StatusBadge status={row.statusKey} label={row.status} />,
  },
  {
    key: 'total',
    header: 'Total',
    align: 'right',
    sortable: true,
    width: '9%',
    render: (row) => <span className="num b">{formatGbp(row.total)}</span>,
  },
];

export function InvoicesPage() {
  const { data, loading } = useWorkspace();
  const [statusFilter, setStatusFilter] = useState('all');

  const allRows = useMemo<InvoiceRow[]>(() => {
    if (!data) return [];
    const jobById = new Map<number, { no: number; cl?: string; site?: string }>();
    (data.jobs || []).forEach((j) => {
      if (j.id != null) jobById.set(j.id, j);
    });

    return (data.invoices || []).map(({ jobId, inv }, idx) => {
      const job = jobById.get(jobId);
      const rawStatus = inv.status || 'Draft';
      return {
        rowId: `${inv.no}-${jobId}-${idx}`,
        invoiceNo: inv.no || `ION-${idx + 1}`,
        jobNo: Number(job?.no) || 0,
        client: job?.cl || 'Unknown',
        site: job?.site || 'Main site',
        poNo: inv.po || '',
        issuedAt: inv.sent instanceof Date ? inv.sent : inv.sent ? new Date(inv.sent) : null,
        dueAt: inv.due instanceof Date ? inv.due : inv.due ? new Date(inv.due) : null,
        status: rawStatus,
        statusKey: String(rawStatus).toLowerCase(),
        total: Number(inv.total) || 0,
      };
    });
  }, [data]);

  const tabs = useMemo<FilterTabItem[]>(() => {
    const counts = new Map<string, number>();
    allRows.forEach((r) => {
      counts.set(r.statusKey, (counts.get(r.statusKey) || 0) + 1);
    });
    return [
      { key: 'all', label: 'All', count: allRows.length },
      ...INVOICE_STATUSES.map((st) => ({
        key: st,
        label: st.charAt(0).toUpperCase() + st.slice(1),
        count: counts.get(st) || 0,
      })),
    ];
  }, [allRows]);

  const visibleRows = useMemo(
    () => (statusFilter === 'all' ? allRows : allRows.filter((r) => r.statusKey === statusFilter)),
    [allRows, statusFilter],
  );

  return (
    <FilteredTablePage
      title="Invoices"
      tabs={tabs}
      activeTab={statusFilter}
      onTabChange={setStatusFilter}
      rows={visibleRows}
      columns={COLUMNS}
      rowKey={(r) => r.rowId}
      getSearchText={(r) => `${r.invoiceNo} ${r.jobNo} ${r.client} ${r.site} ${r.poNo} ${r.status}`}
      searchPlaceholder="Search invoice #, job, client, or PO"
      getSortValue={(r, key) => {
        if (key === 'jobNo') return r.jobNo;
        if (key === 'client') return r.client.toLowerCase();
        if (key === 'poNo') return r.poNo.toLowerCase();
        if (key === 'issued') return r.issuedAt ? r.issuedAt.getTime() : 0;
        if (key === 'due') return r.dueAt ? r.dueAt.getTime() : 0;
        if (key === 'status') return r.statusKey;
        if (key === 'total') return r.total;
        return r.invoiceNo.toLowerCase();
      }}
      defaultSortKey="due"
      defaultSortDir={1}
      onRowClick={(row) => {
        if (row.jobNo > 0) openLegacyJob(row.jobNo);
      }}
      loading={loading}
    />
  );
}
