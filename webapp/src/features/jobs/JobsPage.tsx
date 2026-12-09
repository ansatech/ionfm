import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router';
import { Topbar } from '../../components/layout/Topbar';
import { useToast } from '../../components/ui/toastContext';
import { useNow } from '../../hooks/useNow';
import type { JobStatus } from '../../types/api';
import { AttentionStrip, BulkBar, FiltersBar, StatusTabs } from './components/JobsControls';
import { JobsTable, type RowClick } from './components/JobsTable';
import { WorkspaceTabs } from './job/WorkspaceTabs';
import { exportJobs } from './jobExport';
import { STATUS_BY_KEY } from './jobMeta';
import { ATTENTION, filterJobs, statusCounts, type AttnKey, type SortKey } from './jobList';
import { useAllJobs, useBulkJobStatus, useClientOptions, useEngineerOptions, useSetJobStatus } from './jobsApi';
import type { JobListItem } from './types';
import { useJobFilters } from './useJobFilters';

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

export function JobsPage() {
  const navigate = useNavigate();
  const toast = useToast();
  const now = useNow(30_000).getTime();
  const { filters, update } = useJobFilters();

  const jobsQuery = useAllJobs();
  const { data: clients = [] } = useClientOptions();
  const { data: engineers = [] } = useEngineerOptions();
  const setStatus = useSetJobStatus();
  const bulkStatus = useBulkJobStatus();

  const [selected, setSelected] = useState<Set<number>>(() => new Set());
  const [lastSelected, setLastSelected] = useState<number | null>(null);

  const jobs = useMemo(() => jobsQuery.data ?? [], [jobsQuery.data]);
  const rows = useMemo(() => filterJobs(jobs, filters, now), [jobs, filters, now]);
  const counts = useMemo(() => statusCounts(jobs, filters), [jobs, filters]);

  const attnCounts = useMemo(
    () =>
      Object.fromEntries(ATTENTION.map((a) => [a.key, jobs.filter((j) => a.test(j, now)).length])) as Record<
        AttnKey,
        number
      >,
    [jobs, now],
  );
  const subCounts = useMemo(() => {
    const out: Record<string, number> = {};
    if (filters.tab === 'ALL') return out;
    for (const j of jobs) if (j.status === filters.tab && j.subStatus) out[j.subStatus] = (out[j.subStatus] ?? 0) + 1;
    return out;
  }, [jobs, filters.tab]);

  // Selection only ever refers to rows that are currently shown.
  const visibleSelected = useMemo(
    () => new Set(rows.filter((j) => selected.has(j.id)).map((j) => j.id)),
    [rows, selected],
  );

  const clearSelection = () => {
    setSelected(new Set());
    setLastSelected(null);
  };

  /** Changing what's listed clears the selection, as in the prototype. */
  const updateAndClear: typeof update = (patch) => {
    clearSelection();
    update(patch);
  };

  const toggle = (id: number) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
    setLastSelected(id);
  };

  /** Add every row between the last selected one and this one. */
  const selectRange = (id: number) => {
    const ids = rows.map((j) => j.id);
    const b = ids.indexOf(id);
    let a = lastSelected === null ? -1 : ids.indexOf(lastSelected);
    if (a < 0) a = b;
    const [lo, hi] = a < b ? [a, b] : [b, a];
    setSelected((prev) => new Set([...prev, ...ids.slice(lo, hi + 1)]));
    setLastSelected(id);
  };

  const onRowClick = ({ id, ctrl, shift }: RowClick) => {
    if (ctrl) return toggle(id);
    if (shift) return selectRange(id);
    if (visibleSelected.size) return toggle(id);
    const job = rows.find((j) => j.id === id);
    if (job) navigate(`/jobs/${job.jobNumber}`);
  };

  const onSort = (key: SortKey) => {
    if (filters.sort === key) update({ dir: filters.dir === 1 ? -1 : 1 });
    else update({ sort: key, dir: 1 });
  };

  const statusName = (status: JobStatus, sub: string | null) => sub || STATUS_BY_KEY[status].label;

  const onStatusChange = (job: JobListItem, status: JobStatus, subStatus: string | null) => {
    if (job.status === status && job.subStatus === subStatus) return;
    setStatus.mutate(
      { id: job.id, status, subStatus },
      {
        onSuccess: () => toast(`Job ${job.jobNumber} moved to ${statusName(status, subStatus)}`),
        onError: (err) => toast(`Couldn't change job ${job.jobNumber}: ${err.message}`, { warn: true }),
      },
    );
  };

  const onBulkStatus = (status: JobStatus, subStatus: string | null) => {
    const jobIds = [...visibleSelected];
    bulkStatus.mutate(
      { jobIds, status, subStatus },
      {
        onSuccess: () => {
          clearSelection();
          toast(`${plural(jobIds.length, 'job')} moved to ${statusName(status, subStatus)}`);
        },
        onError: (err) => toast(`Couldn't change status: ${err.message}`, { warn: true }),
      },
    );
  };

  return (
    <>
      <WorkspaceTabs />
      <Topbar title="Jobs" />
      <AttentionStrip
        counts={attnCounts}
        active={filters.attn}
        onToggle={(key) => updateAndClear({ attn: filters.attn === key ? '' : key })}
      />
      <section className="card">
        <StatusTabs
          filters={filters}
          counts={counts}
          subCounts={subCounts}
          onTab={(tab, sub) => updateAndClear({ tab, sub: sub ?? '', attn: '' })}
        />
        <FiltersBar
          filters={filters}
          update={update}
          clients={clients}
          engineers={engineers}
          tickedCount={visibleSelected.size}
          onExport={() => {
            const ticked = rows.filter((j) => visibleSelected.has(j.id));
            toast(`${exportJobs(ticked.length ? ticked : rows, ticked.length > 0)} downloaded`);
          }}
        />
        {visibleSelected.size > 0 && (
          <BulkBar
            count={visibleSelected.size}
            busy={bulkStatus.isPending}
            onStatus={onBulkStatus}
            onClear={clearSelection}
          />
        )}

        {jobsQuery.isPending ? (
          <div className="empty" aria-busy="true">
            <b>Loading jobs…</b>
          </div>
        ) : jobsQuery.isError ? (
          <div className="empty" role="alert">
            <b>Couldn't load jobs</b>
            <p>{jobsQuery.error.message}</p>
            <button type="button" className="btn sm" onClick={() => jobsQuery.refetch()}>
              Try again
            </button>
          </div>
        ) : rows.length ? (
          <JobsTable
            jobs={rows}
            now={now}
            sort={filters.sort}
            dir={filters.dir}
            onSort={onSort}
            selected={visibleSelected}
            onToggle={(id, { shift }) => (shift && lastSelected !== null ? selectRange(id) : toggle(id))}
            onToggleAll={(checked) =>
              setSelected((prev) => {
                const next = new Set(prev);
                for (const j of rows) {
                  if (checked) next.add(j.id);
                  else next.delete(j.id);
                }
                return next;
              })
            }
            onRowClick={onRowClick}
            onStatusChange={onStatusChange}
          />
        ) : jobs.length === 0 ? (
          <div className="empty">
            <b>No jobs yet</b>
            <p>Jobs you create, or that come in from works orders, will appear here.</p>
          </div>
        ) : (
          <div className="empty">
            <b>No jobs match these filters</b>
            <p>Try another status, or clear the filters to see every job.</p>
            <button
              type="button"
              className="btn sm"
              onClick={() => updateAndClear({ type: 'ALL', clients: [], engineers: [], q: '', attn: '', sources: [] })}
            >
              Clear filters
            </button>
          </div>
        )}
      </section>
    </>
  );
}
