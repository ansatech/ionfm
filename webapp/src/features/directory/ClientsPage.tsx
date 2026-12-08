import { useMemo } from 'react';
import type { Column } from '../../components/ui/DataTable';
import { OPEN_STATUSES, isQuoteJob } from '../../engine/constants';
import { openLegacyNewRecord, openLegacyRecord } from '../../services/backendHydrator';
import { formatGbp } from '../../services/formatters';
import { useWorkspace } from '../../store/workspaceStore';
import { DirectoryListView } from './DirectoryListView';

interface ClientRow {
  name: string;
  sitesCount: number;
  siteNames: string[];
  openJobs: number;
  totalJobs: number;
  totalValue: number;
  subtitle: string;
}

const COLUMNS: Column<ClientRow>[] = [
  {
    key: 'name',
    header: 'Client',
    sortable: true,
    width: '38%',
    render: (row) => (
      <>
        <b>{row.name}</b>
        {row.subtitle ? <small className="muted">{row.subtitle}</small> : null}
      </>
    ),
  },
  {
    key: 'sites',
    header: 'Sites',
    align: 'right',
    sortable: true,
    width: '14%',
    render: (row) => <span className="num">{row.sitesCount}</span>,
  },
  {
    key: 'openJobs',
    header: 'Open jobs',
    align: 'right',
    sortable: true,
    width: '16%',
    render: (row) => <span className="num">{row.openJobs}</span>,
  },
  {
    key: 'totalJobs',
    header: 'Total jobs',
    align: 'right',
    sortable: true,
    width: '16%',
    render: (row) => <span className="num">{row.totalJobs}</span>,
  },
  {
    key: 'value',
    header: 'Value',
    align: 'right',
    sortable: true,
    width: '16%',
    render: (row) => <span className="num">{formatGbp(row.totalValue)}</span>,
  },
];

export function ClientsPage() {
  const { data, rawPayload, loading } = useWorkspace();

  const rows = useMemo<ClientRow[]>(() => {
    if (!data) return [];
    const rawMetaByName = new Map<string, { email?: string; phone?: string }>();
    (rawPayload?.clients || []).forEach((c: { name?: string; email?: string; phone?: string }) => {
      if (c?.name) rawMetaByName.set(c.name, c);
    });

    const jobStats = new Map<string, { open: number; total: number; value: number }>();
    (data.jobs || []).forEach((j) => {
      if (isQuoteJob(j)) return;
      const key = j.cl || 'Unknown';
      const cur = jobStats.get(key) || { open: 0, total: 0, value: 0 };
      cur.total += 1;
      if (OPEN_STATUSES.includes(j.st)) cur.open += 1;
      cur.value += Number(j.val) || 0;
      jobStats.set(key, cur);
    });

    return Object.entries(data.clients).map(([name, siteNames]) => {
      const meta = rawMetaByName.get(name);
      const stats = jobStats.get(name) || { open: 0, total: 0, value: 0 };
      const subtitle = [meta?.email, meta?.phone].filter(Boolean).join(' · ');
      return {
        name,
        sitesCount: siteNames.length,
        siteNames,
        openJobs: stats.open,
        totalJobs: stats.total,
        totalValue: stats.value,
        subtitle,
      };
    });
  }, [data, rawPayload]);

  return (
    <DirectoryListView
      title="Clients"
      singularLabel="client"
      rows={rows}
      columns={COLUMNS}
      rowKey={(r) => r.name}
      getName={(r) => r.name}
      getSearchText={(r) => `${r.name} ${r.subtitle} ${r.siteNames.join(' ')}`}
      getSortValue={(r, key) => {
        if (key === 'sites') return r.sitesCount;
        if (key === 'openJobs') return r.openJobs;
        if (key === 'totalJobs') return r.totalJobs;
        if (key === 'value') return r.totalValue;
        return r.name.toLowerCase();
      }}
      defaultSortKey="name"
      onRowClick={(r) => openLegacyRecord('client', r.name)}
      onAddNew={() => openLegacyNewRecord('client')}
      loading={loading}
    />
  );
}
