import { useMemo } from 'react';
import type { Column } from '../../components/ui/DataTable';
import { OPEN_STATUSES, isQuoteJob } from '../../engine/constants';
import { openLegacyNewRecord, openLegacyRecord } from '../../services/backendHydrator';
import { useWorkspace } from '../../store/workspaceStore';
import { DirectoryListView } from './DirectoryListView';

interface EngineerRow {
  code: string;
  name: string;
  color: string;
  openJobs: number;
  vanItems: number;
}

const COLUMNS: Column<EngineerRow>[] = [
  {
    key: 'name',
    header: 'Engineer',
    sortable: true,
    width: '50%',
    render: (row) => (
      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '10px' }}>
        <span className="av" style={{ background: row.color }}>
          {row.code}
        </span>
        <b>{row.name}</b>
      </span>
    ),
  },
  {
    key: 'code',
    header: 'Code',
    sortable: true,
    width: '18%',
    render: (row) => <span className="num">{row.code}</span>,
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
    key: 'vanItems',
    header: 'Van stock',
    align: 'right',
    sortable: true,
    width: '16%',
    render: (row) => <span className="num">{row.vanItems}</span>,
  },
];

export function EngineersPage() {
  const { data, loading } = useWorkspace();

  const rows = useMemo<EngineerRow[]>(() => {
    if (!data) return [];
    const openByEng = new Map<string, number>();
    (data.jobs || []).forEach((j) => {
      if (isQuoteJob(j) || !OPEN_STATUSES.includes(j.st)) return;
      const codes: string[] = Array.isArray(j.engs) && j.engs.length ? j.engs : j.eng ? [j.eng] : [];
      codes.forEach((code) => {
        openByEng.set(code, (openByEng.get(code) || 0) + 1);
      });
    });

    return Object.entries(data.engineers)
      .filter(([, eng]) => !eng.sub)
      .map(([code, eng]) => ({
        code,
        name: eng.name,
        color: eng.c || '#4E7A1C',
        openJobs: openByEng.get(code) || 0,
        vanItems: (data.vans[code] || []).length,
      }));
  }, [data]);

  return (
    <DirectoryListView
      title="Engineers"
      singularLabel="engineer"
      rows={rows}
      columns={COLUMNS}
      rowKey={(r) => r.code}
      getName={(r) => r.name}
      getSearchText={(r) => `${r.name} ${r.code}`}
      getSortValue={(r, key) => {
        if (key === 'code') return r.code.toLowerCase();
        if (key === 'openJobs') return r.openJobs;
        if (key === 'vanItems') return r.vanItems;
        return r.name.toLowerCase();
      }}
      defaultSortKey="name"
      onRowClick={(r) => openLegacyRecord('eng', r.code)}
      onAddNew={() => openLegacyNewRecord('eng')}
      loading={loading}
    />
  );
}
