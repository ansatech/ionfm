import { useMemo } from 'react';
import type { Column } from '../../components/ui/DataTable';
import { OPEN_STATUSES, isQuoteJob } from '../../engine/constants';
import { openLegacyNewRecord, openLegacyRecord } from '../../services/backendHydrator';
import { useWorkspace } from '../../store/workspaceStore';
import { DirectoryListView } from './DirectoryListView';

interface SubcontractorRow {
  code: string;
  name: string;
  color: string;
  openJobs: number;
  totalJobs: number;
}

const COLUMNS: Column<SubcontractorRow>[] = [
  {
    key: 'name',
    header: 'Subcontractor',
    sortable: true,
    width: '50%',
    render: (row) => (
      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '10px' }}>
        <span className="av subav" style={{ background: row.color }}>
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
    key: 'totalJobs',
    header: 'Total jobs',
    align: 'right',
    sortable: true,
    width: '16%',
    render: (row) => <span className="num">{row.totalJobs}</span>,
  },
];

export function SubcontractorsPage() {
  const { data, loading } = useWorkspace();

  const rows = useMemo<SubcontractorRow[]>(() => {
    if (!data) return [];
    const stats = new Map<string, { open: number; total: number }>();
    (data.jobs || []).forEach((j) => {
      if (isQuoteJob(j)) return;
      const codes: string[] = Array.isArray(j.engs) && j.engs.length ? j.engs : j.eng ? [j.eng] : [];
      codes.forEach((code) => {
        const cur = stats.get(code) || { open: 0, total: 0 };
        cur.total += 1;
        if (OPEN_STATUSES.includes(j.st)) cur.open += 1;
        stats.set(code, cur);
      });
    });

    return Object.entries(data.engineers)
      .filter(([, eng]) => eng.sub)
      .map(([code, eng]) => {
        const st = stats.get(code) || { open: 0, total: 0 };
        return {
          code,
          name: eng.name,
          color: eng.c || '#8A6D3B',
          openJobs: st.open,
          totalJobs: st.total,
        };
      });
  }, [data]);

  return (
    <DirectoryListView
      title="Subcontractors"
      singularLabel="subcontractor"
      rows={rows}
      columns={COLUMNS}
      rowKey={(r) => r.code}
      getName={(r) => r.name}
      getSearchText={(r) => `${r.name} ${r.code}`}
      getSortValue={(r, key) => {
        if (key === 'code') return r.code.toLowerCase();
        if (key === 'openJobs') return r.openJobs;
        if (key === 'totalJobs') return r.totalJobs;
        return r.name.toLowerCase();
      }}
      defaultSortKey="name"
      onRowClick={(r) => openLegacyRecord('sub', r.code)}
      onAddNew={() => openLegacyNewRecord('sub')}
      loading={loading}
    />
  );
}
