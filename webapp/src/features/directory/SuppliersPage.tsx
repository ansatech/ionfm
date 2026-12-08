import { useMemo } from 'react';
import type { Column } from '../../components/ui/DataTable';
import { openLegacyNewRecord, openLegacyRecord } from '../../services/backendHydrator';
import { useWorkspace } from '../../store/workspaceStore';
import { DirectoryListView } from './DirectoryListView';

interface SupplierRow {
  name: string;
  acc: string;
  email: string;
  phone: string;
  branch: string;
  poCount: number;
}

const COLUMNS: Column<SupplierRow>[] = [
  {
    key: 'name',
    header: 'Supplier',
    sortable: true,
    width: '28%',
    render: (row) => <b>{row.name}</b>,
  },
  {
    key: 'acc',
    header: 'Account no.',
    sortable: true,
    width: '14%',
    render: (row) => (
      <span className="num">{row.acc || <span className="muted">—</span>}</span>
    ),
  },
  {
    key: 'contact',
    header: 'Contact',
    sortable: true,
    width: '26%',
    render: (row) => {
      const contact = [row.email, row.phone].filter(Boolean).join(' · ');
      return contact || <span className="muted">—</span>;
    },
  },
  {
    key: 'branch',
    header: 'Branch',
    sortable: true,
    width: '20%',
    render: (row) => row.branch || <span className="muted">—</span>,
  },
  {
    key: 'poCount',
    header: 'POs',
    align: 'right',
    sortable: true,
    width: '12%',
    render: (row) => <span className="num">{row.poCount}</span>,
  },
];

export function SuppliersPage() {
  const { data, loading } = useWorkspace();

  const rows = useMemo<SupplierRow[]>(() => {
    if (!data) return [];
    const poCounts = new Map<string, number>();
    (data.generalPos || []).forEach((po) => {
      if (po.sup) poCounts.set(po.sup, (poCounts.get(po.sup) || 0) + 1);
    });
    (data.jobPos || []).forEach(({ po }) => {
      if (po?.sup) poCounts.set(po.sup, (poCounts.get(po.sup) || 0) + 1);
    });

    return Object.entries(data.suppliers).map(([name, info]) => ({
      name,
      acc: info.acc || '',
      email: info.email || '',
      phone: info.phone || '',
      branch: info.branch || '',
      poCount: poCounts.get(name) || 0,
    }));
  }, [data]);

  return (
    <DirectoryListView
      title="Suppliers"
      singularLabel="supplier"
      rows={rows}
      columns={COLUMNS}
      rowKey={(r) => r.name}
      getName={(r) => r.name}
      getSearchText={(r) => `${r.name} ${r.acc} ${r.email} ${r.phone} ${r.branch}`}
      getSortValue={(r, key) => {
        if (key === 'acc') return r.acc.toLowerCase();
        if (key === 'contact') return `${r.email} ${r.phone}`.toLowerCase();
        if (key === 'branch') return r.branch.toLowerCase();
        if (key === 'poCount') return r.poCount;
        return r.name.toLowerCase();
      }}
      defaultSortKey="name"
      onRowClick={(r) => openLegacyRecord('sup', r.name)}
      onAddNew={() => openLegacyNewRecord('sup')}
      loading={loading}
    />
  );
}
