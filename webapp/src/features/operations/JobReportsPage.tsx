import { useMemo, useState } from 'react';
import { FilteredTablePage } from '../../components/layout/FilteredTablePage';
import type { Column } from '../../components/ui/DataTable';
import type { FilterTabItem } from '../../components/ui/FilterTabs';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { openLegacyJob } from '../../services/backendHydrator';
import { formatShortDate } from '../../services/formatters';
import { useWorkspace } from '../../store/workspaceStore';

interface JobReportRow {
  rowId: string;
  date: Date | null;
  jobNo: number;
  jobTitle: string;
  client: string;
  site: string;
  engineerName: string;
  outcome: string;
  outcomeStatus: string;
  notes: string;
}

function outcomeTone(outcome: string): string {
  const lower = outcome.toLowerCase();
  if (lower.includes('complete')) return 'completed';
  if (lower.includes('return') || lower.includes('parts') || lower.includes('no access')) return 'parts';
  if (lower.includes('site')) return 'progress';
  return 'allocated';
}

const COLUMNS: Column<JobReportRow>[] = [
  {
    key: 'date',
    header: 'Date',
    sortable: true,
    width: '11%',
    render: (row) => <span className="num">{formatShortDate(row.date)}</span>,
  },
  {
    key: 'job',
    header: 'Job',
    sortable: true,
    width: '22%',
    render: (row) => (
      <>
        <b className="num">{row.jobNo}</b> <span>{row.jobTitle}</span>
      </>
    ),
  },
  {
    key: 'client',
    header: 'Client & site',
    sortable: true,
    width: '23%',
    render: (row) => (
      <>
        <b>{row.client}</b>
        <small className="muted">{row.site}</small>
      </>
    ),
  },
  {
    key: 'engineer',
    header: 'Engineer',
    sortable: true,
    width: '14%',
    render: (row) => row.engineerName,
  },
  {
    key: 'outcome',
    header: 'Outcome',
    sortable: true,
    width: '12%',
    render: (row) => <StatusBadge status={row.outcomeStatus} label={row.outcome} />,
  },
  {
    key: 'notes',
    header: 'Work carried out',
    sortable: true,
    width: '18%',
    render: (row) => (
      <span className="muted">
        {row.notes ? `${row.notes.slice(0, 80)}${row.notes.length > 80 ? '…' : ''}` : '—'}
      </span>
    ),
  },
];

export function JobReportsPage() {
  const { data, loading } = useWorkspace();
  const [outcomeFilter, setOutcomeFilter] = useState('all');

  const allRows = useMemo<JobReportRow[]>(() => {
    if (!data) return [];
    const jobById = new Map<number, { no: number; name?: string; cat?: string; cl?: string; site?: string }>();
    (data.jobs || []).forEach((j) => {
      if (j.id != null) jobById.set(j.id, j);
    });

    return (data.visits || []).map(({ jobId, visit }, idx) => {
      const job = jobById.get(jobId);
      const outcome = visit.ret ? 'Return required' : visit.outcome || 'Booked';
      const engCode = visit.eng || '';
      return {
        rowId: `${jobId}-${visit.id ?? idx}`,
        date: visit.date instanceof Date ? visit.date : visit.date ? new Date(visit.date) : null,
        jobNo: Number(job?.no) || 0,
        jobTitle: job?.name || job?.cat || 'Job visit',
        client: job?.cl || 'Unknown',
        site: job?.site || 'Main site',
        engineerName: (engCode && data.engineers?.[engCode]?.name) || engCode || 'Unassigned',
        outcome,
        outcomeStatus: outcomeTone(outcome),
        notes: visit.note || '',
      };
    });
  }, [data]);

  const tabs = useMemo<FilterTabItem[]>(() => {
    const completed = allRows.filter((r) => r.outcomeStatus === 'completed').length;
    const returns = allRows.filter((r) => r.outcomeStatus === 'parts').length;
    const booked = allRows.filter((r) => r.outcomeStatus === 'allocated').length;
    return [
      { key: 'all', label: 'All', count: allRows.length },
      { key: 'completed', label: 'Completed', count: completed, dotColor: '#2E9A5B' },
      { key: 'parts', label: 'Return required', count: returns, dotColor: '#E39B2D' },
      { key: 'allocated', label: 'Booked', count: booked, dotColor: '#8EC044' },
    ];
  }, [allRows]);

  const visibleRows = useMemo(
    () => (outcomeFilter === 'all' ? allRows : allRows.filter((r) => r.outcomeStatus === outcomeFilter)),
    [allRows, outcomeFilter],
  );

  return (
    <FilteredTablePage
      title="Job reports"
      tabs={tabs}
      activeTab={outcomeFilter}
      onTabChange={setOutcomeFilter}
      rows={visibleRows}
      columns={COLUMNS}
      rowKey={(r) => r.rowId}
      getSearchText={(r) =>
        `${r.jobNo} ${r.jobTitle} ${r.client} ${r.site} ${r.engineerName} ${r.outcome} ${r.notes}`
      }
      searchPlaceholder="Search job, client, engineer, or notes"
      getSortValue={(r, key) => {
        if (key === 'job') return r.jobNo;
        if (key === 'client') return r.client.toLowerCase();
        if (key === 'engineer') return r.engineerName.toLowerCase();
        if (key === 'outcome') return r.outcome.toLowerCase();
        if (key === 'notes') return r.notes.toLowerCase();
        return r.date ? r.date.getTime() : 0;
      }}
      defaultSortKey="date"
      defaultSortDir={-1}
      onRowClick={(row) => {
        if (row.jobNo > 0) openLegacyJob(row.jobNo);
      }}
      loading={loading}
    />
  );
}
