import { useMemo, useState } from 'react';
import { FilteredTablePage } from '../../components/layout/FilteredTablePage';
import type { Column } from '../../components/ui/DataTable';
import type { FilterTabItem } from '../../components/ui/FilterTabs';
import { StatusBadge } from '../../components/ui/StatusBadge';
import {
  JOB_TYPES,
  PRIORITY_MAP,
  STATUS,
  isQuoteJob,
} from '../../engine/constants';
import { openLegacyJob, openLegacyNewJob } from '../../services/backendHydrator';
import { formatGbp, formatShortDate } from '../../services/formatters';
import { useWorkspace } from '../../store/workspaceStore';

interface JobRow {
  no: number;
  type: string;
  typeLabel: string;
  client: string;
  site: string;
  description: string;
  category: string;
  pri: number;
  priLabel: string;
  engCodes: string[];
  engMap: Record<string, { name: string; c: string }>;
  targetAt: Date | null;
  status: string;
  subStatus: string | null;
  value: number;
}

const COLUMNS: Column<JobRow>[] = [
  {
    key: 'no',
    header: 'Job',
    sortable: true,
    width: '10%',
    render: (row) => (
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start' }}>
        <span className={`ttag ${row.type}`}>{row.typeLabel}</span>
        <b className="num">{row.no}</b>
      </div>
    ),
  },
  {
    key: 'client',
    header: 'Client & site',
    sortable: true,
    width: '22%',
    render: (row) => (
      <>
        <b>{row.client}</b>
        <small className="muted">{row.site}</small>
      </>
    ),
  },
  {
    key: 'description',
    header: 'Work',
    sortable: true,
    width: '26%',
    render: (row) => (
      <>
        <span>{row.description}</span>
        <small className="muted">{row.category}</small>
      </>
    ),
  },
  {
    key: 'pri',
    header: 'Priority',
    sortable: true,
    width: '9%',
    render: (row) => <span className={`prb p${row.pri}`}>{row.priLabel}</span>,
  },
  {
    key: 'eng',
    header: 'Engineer',
    sortable: true,
    width: '10%',
    render: (row) => {
      if (row.engCodes.length === 0) {
        return <span className="av sm none">—</span>;
      }
      const first = row.engCodes[0];
      const eng = row.engMap[first];
      return (
        <span className="engs">
          <span className="av sm" style={{ background: eng?.c || '#4E7A1C' }}>
            {first}
          </span>
          <span>{eng ? eng.name.split(' ')[0] : first}</span>
          {row.engCodes.length > 1 ? (
            <span className="more">+{row.engCodes.length - 1}</span>
          ) : null}
        </span>
      );
    },
  },
  {
    key: 'target',
    header: 'Target',
    sortable: true,
    width: '8%',
    render: (row) => <span className="num">{formatShortDate(row.targetAt)}</span>,
  },
  {
    key: 'status',
    header: 'Status',
    sortable: true,
    width: '9%',
    render: (row) => (
      <StatusBadge status={row.status} label={row.subStatus || undefined} />
    ),
  },
  {
    key: 'value',
    header: 'Value',
    align: 'right',
    sortable: true,
    width: '6%',
    render: (row) => (
      <span className="num">
        {row.value ? formatGbp(row.value) : <span className="muted">—</span>}
      </span>
    ),
  },
];

export function JobsPage() {
  const { data, loading } = useWorkspace();
  const [statusFilter, setStatusFilter] = useState('all');

  const allRows = useMemo<JobRow[]>(() => {
    if (!data) return [];
    const engMap = data.engineers || {};
    return (data.jobs || [])
      .filter((j) => !isQuoteJob(j))
      .map((j) => {
        const typeKey = (j.type || 'call').toLowerCase();
        const pri = Math.min(7, Math.max(1, Number(j.pri) || 3));
        const engCodes: string[] =
          Array.isArray(j.engs) && j.engs.length ? j.engs : j.eng ? [j.eng] : [];
        return {
          no: Number(j.no) || 0,
          type: typeKey,
          typeLabel: JOB_TYPES[typeKey]?.l || typeKey,
          client: j.cl || 'Unknown',
          site: j.site || 'Main site',
          description: j.name || j.d || j.cat || 'Job',
          category: j.cat || 'Fire alarm',
          pri,
          priLabel: PRIORITY_MAP[pri]?.l || `P${pri}`,
          engCodes,
          engMap,
          targetAt: j.t instanceof Date ? j.t : j.t ? new Date(j.t) : null,
          status: (j.st || 'new').toLowerCase(),
          subStatus: j.sub || null,
          value: Number(j.val) || 0,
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
      ...STATUS.map((st) => ({
        key: st.k,
        label: st.l,
        count: counts.get(st.k) || 0,
        dotColor: st.c,
      })),
    ];
  }, [allRows]);

  const visibleRows = useMemo(
    () => (statusFilter === 'all' ? allRows : allRows.filter((r) => r.status === statusFilter)),
    [allRows, statusFilter],
  );

  return (
    <FilteredTablePage
      title="Jobs"
      topbarActions={
        <button type="button" className="btn go" onClick={() => openLegacyNewJob()}>
          <svg className="ico" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M12 5v14M5 12h14" />
          </svg>
          <span>New job</span>
        </button>
      }
      tabs={tabs}
      activeTab={statusFilter}
      onTabChange={setStatusFilter}
      rows={visibleRows}
      columns={COLUMNS}
      rowKey={(r) => r.no}
      getSearchText={(r) =>
        `${r.no} ${r.client} ${r.site} ${r.description} ${r.category} ${r.engCodes.join(' ')} ${r.status}`
      }
      searchPlaceholder="Search job #, client, site, engineer, or work"
      getSortValue={(r, key) => {
        if (key === 'client') return r.client.toLowerCase();
        if (key === 'description') return r.description.toLowerCase();
        if (key === 'pri') return r.pri;
        if (key === 'eng') return (r.engCodes[0] || '').toLowerCase();
        if (key === 'target') return r.targetAt ? r.targetAt.getTime() : 0;
        if (key === 'status') return r.status;
        if (key === 'value') return r.value;
        return r.no;
      }}
      defaultSortKey="no"
      defaultSortDir={-1}
      onRowClick={(row) => {
        if (row.no > 0) openLegacyJob(row.no);
      }}
      loading={loading}
    />
  );
}
