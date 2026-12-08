import { useMemo, useState } from 'react';
import type { Column } from '../../components/ui/DataTable';
import { OPEN_STATUSES, isQuoteJob } from '../../engine/constants';
import { openLegacyNewRecord, openLegacyRecord } from '../../services/backendHydrator';
import { useWorkspace } from '../../store/workspaceStore';
import { DirectoryListView } from './DirectoryListView';

interface SiteRow {
  siteKey: string;
  client: string;
  assetsCount: number;
  overdueCount: number;
  openJobs: number;
}

const COLUMNS: Column<SiteRow>[] = [
  {
    key: 'site',
    header: 'Site',
    sortable: true,
    width: '36%',
    render: (row) => <b>{row.siteKey}</b>,
  },
  {
    key: 'client',
    header: 'Client',
    sortable: true,
    width: '28%',
    render: (row) => row.client,
  },
  {
    key: 'assets',
    header: 'Assets',
    align: 'right',
    sortable: true,
    width: '12%',
    render: (row) => <span className="num">{row.assetsCount}</span>,
  },
  {
    key: 'overdue',
    header: 'Overdue',
    align: 'right',
    sortable: true,
    width: '12%',
    render: (row) => (
      <span className={`num${row.overdueCount > 0 ? ' red b' : ''}`}>{row.overdueCount}</span>
    ),
  },
  {
    key: 'openJobs',
    header: 'Open jobs',
    align: 'right',
    sortable: true,
    width: '12%',
    render: (row) => <span className="num">{row.openJobs}</span>,
  },
];

export function SitesPage() {
  const { data, loading } = useWorkspace();
  const [nowTs] = useState(() => Date.now());

  const rows = useMemo<SiteRow[]>(() => {
    if (!data) return [];

    const siteToClient = new Map<string, string>();
    Object.entries(data.clients).forEach(([clientName, sites]) => {
      sites.forEach((siteKey) => {
        if (!siteToClient.has(siteKey)) siteToClient.set(siteKey, clientName);
      });
    });

    const openBySite = new Map<string, number>();
    (data.jobs || []).forEach((j) => {
      if (isQuoteJob(j) || !OPEN_STATUSES.includes(j.st)) return;
      const k = j.site || 'Main site';
      openBySite.set(k, (openBySite.get(k) || 0) + 1);
      if (!siteToClient.has(k) && j.cl) siteToClient.set(k, j.cl);
    });

    const allKeys = new Set<string>([
      ...siteToClient.keys(),
      ...Object.keys(data.assets || {}),
    ]);

    return Array.from(allKeys).map((siteKey) => {
      const siteAssets = data.assets[siteKey] || [];
      const overdueCount = siteAssets.filter(
        (a) => a.next instanceof Date && a.next.getTime() < nowTs,
      ).length;
      return {
        siteKey,
        client: siteToClient.get(siteKey) || '—',
        assetsCount: siteAssets.length,
        overdueCount,
        openJobs: openBySite.get(siteKey) || 0,
      };
    });
  }, [data, nowTs]);

  return (
    <DirectoryListView
      title="Sites"
      singularLabel="site"
      rows={rows}
      columns={COLUMNS}
      rowKey={(r) => r.siteKey}
      getName={(r) => r.siteKey}
      getSearchText={(r) => `${r.siteKey} ${r.client}`}
      getSortValue={(r, key) => {
        if (key === 'client') return r.client.toLowerCase();
        if (key === 'assets') return r.assetsCount;
        if (key === 'overdue') return r.overdueCount;
        if (key === 'openJobs') return r.openJobs;
        return r.siteKey.toLowerCase();
      }}
      defaultSortKey="site"
      onRowClick={(r) => openLegacyRecord('site', r.siteKey)}
      onAddNew={() => openLegacyNewRecord('site')}
      loading={loading}
    />
  );
}
