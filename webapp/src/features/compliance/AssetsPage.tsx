import { useMemo, useState } from 'react';
import { FilteredTablePage } from '../../components/layout/FilteredTablePage';
import type { Column } from '../../components/ui/DataTable';
import type { FilterTabItem } from '../../components/ui/FilterTabs';
import { openLegacyAsset } from '../../services/backendHydrator';
import { formatShortDate } from '../../services/formatters';
import { useWorkspace } from '../../store/workspaceStore';

interface AssetRow {
  id: string;
  tag: string;
  name: string;
  category: string;
  client: string;
  site: string;
  location: string;
  frequency: string;
  nextDue: Date | null;
  dueBucket: 'overdue' | 'soon' | 'ok';
}

const COLUMNS: Column<AssetRow>[] = [
  {
    key: 'name',
    header: 'Asset',
    sortable: true,
    width: '26%',
    render: (row) => (
      <>
        <b>{row.name}</b>
        <small className="muted num">{row.tag}</small>
      </>
    ),
  },
  {
    key: 'category',
    header: 'Category',
    sortable: true,
    width: '15%',
    render: (row) => row.category,
  },
  {
    key: 'site',
    header: 'Client & site',
    sortable: true,
    width: '25%',
    render: (row) => (
      <>
        <b>{row.client}</b>
        <small className="muted">{row.site}</small>
      </>
    ),
  },
  {
    key: 'location',
    header: 'Location',
    sortable: true,
    width: '14%',
    render: (row) => row.location || <span className="muted">—</span>,
  },
  {
    key: 'frequency',
    header: 'Frequency',
    sortable: true,
    width: '10%',
    render: (row) => <span className="num">{row.frequency}</span>,
  },
  {
    key: 'nextDue',
    header: 'Next service',
    sortable: true,
    width: '10%',
    render: (row) => (
      <span
        className={`num${row.dueBucket === 'overdue' ? ' red b' : row.dueBucket === 'soon' ? ' amberT b' : ''}`}
      >
        {formatShortDate(row.nextDue)}
      </span>
    ),
  },
];

const THIRTY_DAYS_MS = 30 * 86_400_000;

export function AssetsPage() {
  const { data, loading } = useWorkspace();
  const [dueFilter, setDueFilter] = useState<'all' | 'overdue' | 'soon' | 'ok'>('all');
  const [nowTs] = useState(() => Date.now());

  const allRows = useMemo<AssetRow[]>(() => {
    if (!data) return [];
    const siteToClient = new Map<string, string>();
    Object.entries(data.clients || {}).forEach(([client, sites]) => {
      sites.forEach((s) => {
        if (!siteToClient.has(s)) siteToClient.set(s, client);
      });
    });

    const rows: AssetRow[] = [];
    Object.entries(data.assets || {}).forEach(([siteLabel, assets]) => {
      const client = siteToClient.get(siteLabel) || '—';
      (assets || []).forEach((a) => {
        const nextDue =
          a.next instanceof Date ? a.next : a.next ? new Date(a.next) : null;
        const ts = nextDue ? nextDue.getTime() : Infinity;
        const dueBucket: 'overdue' | 'soon' | 'ok' =
          ts < nowTs ? 'overdue' : ts <= nowTs + THIRTY_DAYS_MS ? 'soon' : 'ok';

        rows.push({
          id: String(a.id),
          tag: a.no || `AST-${a.id}`,
          name: a.name || 'Unnamed asset',
          category: a.type || 'Fire alarm',
          client,
          site: siteLabel,
          location: a.loc || '',
          frequency: a.freq || '12-month',
          nextDue,
          dueBucket,
        });
      });
    });
    return rows;
  }, [data, nowTs]);

  const tabs = useMemo<FilterTabItem[]>(() => {
    const overdue = allRows.filter((r) => r.dueBucket === 'overdue').length;
    const soon = allRows.filter((r) => r.dueBucket === 'soon').length;
    const ok = allRows.filter((r) => r.dueBucket === 'ok').length;
    return [
      { key: 'all', label: 'All', count: allRows.length },
      { key: 'overdue', label: 'Overdue', count: overdue, dotColor: '#D64545' },
      { key: 'soon', label: 'Due in 30 days', count: soon, dotColor: '#E39B2D' },
      { key: 'ok', label: 'In date', count: ok, dotColor: '#2E9A5B' },
    ];
  }, [allRows]);

  const visibleRows = useMemo(
    () => (dueFilter === 'all' ? allRows : allRows.filter((r) => r.dueBucket === dueFilter)),
    [allRows, dueFilter],
  );

  return (
    <FilteredTablePage
      title="Assets & PPM"
      tabs={tabs}
      activeTab={dueFilter}
      onTabChange={(k) => setDueFilter(k as 'all' | 'overdue' | 'soon' | 'ok')}
      rows={visibleRows}
      columns={COLUMNS}
      rowKey={(r) => r.id}
      getSearchText={(r) =>
        `${r.name} ${r.tag} ${r.category} ${r.client} ${r.site} ${r.location}`
      }
      searchPlaceholder="Search assets, tags, clients, or sites"
      getSortValue={(r, key) => {
        if (key === 'category') return r.category.toLowerCase();
        if (key === 'site') return `${r.client} ${r.site}`.toLowerCase();
        if (key === 'location') return r.location.toLowerCase();
        if (key === 'frequency') return r.frequency.toLowerCase();
        if (key === 'nextDue') return r.nextDue ? r.nextDue.getTime() : Number.MAX_SAFE_INTEGER;
        return r.name.toLowerCase();
      }}
      defaultSortKey="nextDue"
      defaultSortDir={1}
      onRowClick={(row) => openLegacyAsset(row.id)}
      loading={loading}
    />
  );
}
