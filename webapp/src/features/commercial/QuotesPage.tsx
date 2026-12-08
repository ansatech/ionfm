import { useMemo, useState } from 'react';
import { FilteredTablePage } from '../../components/layout/FilteredTablePage';
import type { Column } from '../../components/ui/DataTable';
import type { FilterTabItem } from '../../components/ui/FilterTabs';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { isQuoteJob } from '../../engine/constants';
import { openLegacyJob, openLegacyNewQuote } from '../../services/backendHydrator';
import { formatGbp, formatShortDate } from '../../services/formatters';
import { useWorkspace } from '../../store/workspaceStore';

interface QuoteRow {
  no: number;
  quoteLabel: string;
  client: string;
  site: string;
  title: string;
  createdAt: Date | null;
  validUntil: Date | null;
  status: string;
  value: number;
}

const QUOTE_STATUSES = ['draft', 'sent', 'accepted', 'declined'] as const;

const COLUMNS: Column<QuoteRow>[] = [
  {
    key: 'no',
    header: 'Quote',
    sortable: true,
    width: '12%',
    render: (row) => <b className="num">{row.quoteLabel}</b>,
  },
  {
    key: 'client',
    header: 'Client & site',
    sortable: true,
    width: '28%',
    render: (row) => (
      <>
        <b>{row.client}</b>
        <small className="muted">{row.site}</small>
      </>
    ),
  },
  {
    key: 'title',
    header: 'Title',
    sortable: true,
    width: '24%',
    render: (row) => row.title,
  },
  {
    key: 'created',
    header: 'Created',
    sortable: true,
    width: '10%',
    render: (row) => <span className="num">{formatShortDate(row.createdAt)}</span>,
  },
  {
    key: 'validUntil',
    header: 'Valid until',
    sortable: true,
    width: '10%',
    render: (row) => <span className="num">{formatShortDate(row.validUntil)}</span>,
  },
  {
    key: 'status',
    header: 'Status',
    sortable: true,
    width: '8%',
    render: (row) => <StatusBadge status={row.status} />,
  },
  {
    key: 'value',
    header: 'Value',
    align: 'right',
    sortable: true,
    width: '8%',
    render: (row) => <span className="num b">{formatGbp(row.value)}</span>,
  },
];

export function QuotesPage() {
  const { data, loading } = useWorkspace();
  const [statusFilter, setStatusFilter] = useState('all');

  const allRows = useMemo<QuoteRow[]>(() => {
    if (!data) return [];
    return (data.jobs || [])
      .filter(isQuoteJob)
      .map((q) => {
        const rawNo = q.no ?? q.id;
        const label = String(rawNo).startsWith('QU-') ? String(rawNo) : `QU-${rawNo}`;
        return {
          no: Number(q.no) || Number(q.id) || 0,
          quoteLabel: label,
          client: q.cl || 'Unknown',
          site: q.site || 'Main site',
          title: q.name || q.d || q.cat || 'Quote',
          createdAt: q.c instanceof Date ? q.c : q.c ? new Date(q.c) : null,
          validUntil: q.t instanceof Date ? q.t : q.t ? new Date(q.t) : null,
          status: (q.qst || q.st || 'draft').toLowerCase(),
          value: Number(q.val) || 0,
        };
      });
  }, [data]);

  const tabs = useMemo<FilterTabItem[]>(() => {
    const counts = new Map<string, number>();
    allRows.forEach((r) => {
      counts.set(r.status, (counts.get(r.status) || 0) + 1);
    });
    return [
      { key: 'all', label: 'All', count: allRows.length },
      ...QUOTE_STATUSES.map((st) => ({
        key: st,
        label: st.charAt(0).toUpperCase() + st.slice(1),
        count: counts.get(st) || 0,
      })),
    ];
  }, [allRows]);

  const visibleRows = useMemo(
    () => (statusFilter === 'all' ? allRows : allRows.filter((r) => r.status === statusFilter)),
    [allRows, statusFilter],
  );

  return (
    <FilteredTablePage
      title="Quotes"
      topbarActions={
        <button type="button" className="btn go" onClick={() => openLegacyNewQuote()}>
          <svg className="ico" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M12 5v14M5 12h14" />
          </svg>
          <span>New quote</span>
        </button>
      }
      tabs={tabs}
      activeTab={statusFilter}
      onTabChange={setStatusFilter}
      rows={visibleRows}
      columns={COLUMNS}
      rowKey={(r) => r.quoteLabel}
      getSearchText={(r) => `${r.quoteLabel} ${r.client} ${r.site} ${r.title} ${r.status}`}
      searchPlaceholder="Search quotes, clients, or sites"
      getSortValue={(r, key) => {
        if (key === 'client') return r.client.toLowerCase();
        if (key === 'title') return r.title.toLowerCase();
        if (key === 'created') return r.createdAt ? r.createdAt.getTime() : 0;
        if (key === 'validUntil') return r.validUntil ? r.validUntil.getTime() : 0;
        if (key === 'status') return r.status;
        if (key === 'value') return r.value;
        return r.no;
      }}
      defaultSortKey="created"
      defaultSortDir={-1}
      onRowClick={(row) => {
        if (row.no > 0) openLegacyJob(row.no);
      }}
      loading={loading}
    />
  );
}
