import { useMemo, useState } from 'react';
import { FilteredTablePage } from '../../components/layout/FilteredTablePage';
import type { Column } from '../../components/ui/DataTable';
import type { FilterTabItem } from '../../components/ui/FilterTabs';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { openLegacyPo } from '../../services/backendHydrator';
import { formatGbp, formatShortDate } from '../../services/formatters';
import { useWorkspace } from '../../store/workspaceStore';

interface PoRow {
  poNo: string;
  supplier: string;
  chargedTo: string;
  deliveryType: string;
  raisedAt: Date | null;
  status: string;
  totalIncVat: number;
}

const PO_STATUSES = [
  'Raised',
  'Sent',
  'Partially received',
  'Received',
  'Cancelled',
] as const;

const COLUMNS: Column<PoRow>[] = [
  {
    key: 'poNo',
    header: 'PO #',
    sortable: true,
    width: '13%',
    render: (row) => <b className="num">{row.poNo}</b>,
  },
  {
    key: 'supplier',
    header: 'Supplier',
    sortable: true,
    width: '22%',
    render: (row) => row.supplier || <span className="muted">—</span>,
  },
  {
    key: 'chargedTo',
    header: 'Charged to',
    sortable: true,
    width: '23%',
    render: (row) => row.chargedTo,
  },
  {
    key: 'type',
    header: 'Type',
    sortable: true,
    width: '12%',
    render: (row) => row.deliveryType,
  },
  {
    key: 'raised',
    header: 'Raised',
    sortable: true,
    width: '10%',
    render: (row) => <span className="num">{formatShortDate(row.raisedAt)}</span>,
  },
  {
    key: 'status',
    header: 'Status',
    sortable: true,
    width: '10%',
    render: (row) => <StatusBadge status={row.status} label={row.status} />,
  },
  {
    key: 'total',
    header: 'Total inc. VAT',
    align: 'right',
    sortable: true,
    width: '10%',
    render: (row) => <span className="num b">{formatGbp(row.totalIncVat)}</span>,
  },
];

function computePoTotalIncVat(po: { items?: { qty?: number; cost?: number }[] }): number {
  const net = (po.items || []).reduce(
    (sum, item) => sum + (Number(item.qty) || 0) * (Number(item.cost) || 0),
    0,
  );
  return net * 1.2;
}

export function PurchaseOrdersPage() {
  const { data, loading } = useWorkspace();
  const [statusFilter, setStatusFilter] = useState('all');

  const allRows = useMemo<PoRow[]>(() => {
    if (!data) return [];
    const jobById = new Map<number, { no: number; name?: string; cat?: string }>();
    (data.jobs || []).forEach((j) => {
      if (j.id != null) jobById.set(j.id, j);
    });

    const rows: PoRow[] = [];
    (data.generalPos || []).forEach((po) => {
      rows.push({
        poNo: po.no,
        supplier: po.sup || '',
        chargedTo: po.gen || 'General',
        deliveryType: po.type || 'Collection',
        raisedAt: po.d instanceof Date ? po.d : po.d ? new Date(po.d) : null,
        status: po.status || 'Raised',
        totalIncVat: computePoTotalIncVat(po),
      });
    });

    (data.jobPos || []).forEach(({ jobId, po }) => {
      const job = jobById.get(jobId);
      const chargedTo = job
        ? `Job ${job.no}${job.name || job.cat ? ` · ${job.name || job.cat}` : ''}`
        : `Job #${jobId}`;
      rows.push({
        poNo: po.no,
        supplier: po.sup || '',
        chargedTo,
        deliveryType: po.type || 'Collection',
        raisedAt: po.d instanceof Date ? po.d : po.d ? new Date(po.d) : null,
        status: po.status || 'Raised',
        totalIncVat: computePoTotalIncVat(po),
      });
    });

    return rows;
  }, [data]);

  const tabs = useMemo<FilterTabItem[]>(() => {
    const counts = new Map<string, number>();
    allRows.forEach((r) => {
      counts.set(r.status, (counts.get(r.status) || 0) + 1);
    });
    return [
      { key: 'all', label: 'All', count: allRows.length },
      ...PO_STATUSES.map((st) => ({
        key: st,
        label: st,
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
      title="Purchase orders"
      tabs={tabs}
      activeTab={statusFilter}
      onTabChange={setStatusFilter}
      rows={visibleRows}
      columns={COLUMNS}
      rowKey={(r) => r.poNo}
      getSearchText={(r) => `${r.poNo} ${r.supplier} ${r.chargedTo} ${r.status}`}
      searchPlaceholder="Search PO #, supplier, or job"
      getSortValue={(r, key) => {
        if (key === 'supplier') return r.supplier.toLowerCase();
        if (key === 'chargedTo') return r.chargedTo.toLowerCase();
        if (key === 'type') return r.deliveryType.toLowerCase();
        if (key === 'raised') return r.raisedAt ? r.raisedAt.getTime() : 0;
        if (key === 'status') return r.status.toLowerCase();
        if (key === 'total') return r.totalIncVat;
        return r.poNo.toLowerCase();
      }}
      defaultSortKey="raised"
      defaultSortDir={-1}
      onRowClick={(row) => openLegacyPo(row.poNo)}
      loading={loading}
    />
  );
}
