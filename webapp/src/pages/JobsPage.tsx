import { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Plus } from 'lucide-react';
import { Layout } from '../components/Layout';
import { JobAttentionBar, JobFiltersBar, JobStatusTabs } from '../components/jobs';
import { Avatar, EmptyState, PriorityBadge, TypeBadge } from '../components/ui';
import { api, type Client, type Engineer, type Job } from '../lib/api';
import {
  formatDateTime,
  formatGBP,
  type JobStatus,
  STATUS_META,
  STATUS_ORDER,
} from '../lib/constants';

interface JobsResponse {
  items: Job[];
  counts: Record<string, number>;
  attention: { overdue: number; rams: number; awaitingPo: number; unassigned: number };
}

export function JobsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [data, setData] = useState<JobsResponse | null>(null);
  const [clients, setClients] = useState<Client[]>([]);
  const [engineers, setEngineers] = useState<Engineer[]>([]);
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [bulkStatus, setBulkStatus] = useState<JobStatus>('ALLOCATED');
  const [loading, setLoading] = useState(true);

  const status = searchParams.get('status') || 'ALL';
  const subStatus = searchParams.get('subStatus') || '';
  const type = searchParams.get('type') || 'ALL';
  const attn = searchParams.get('attn') || '';
  const clientId = searchParams.get('clientId') || '';
  const engineerId = searchParams.get('engineerId') || '';
  const q = searchParams.get('q') || '';
  const sort = searchParams.get('sort') || 'jobNumber';
  const dir = searchParams.get('dir') || 'desc';

  const loadJobs = useCallback(async () => {
    setLoading(true);
    const qs = new URLSearchParams();
    if (status) qs.set('status', status);
    if (subStatus) qs.set('subStatus', subStatus);
    if (type) qs.set('type', type);
    if (attn) qs.set('attn', attn);
    if (clientId) qs.set('clientId', clientId);
    if (engineerId) qs.set('engineerId', engineerId);
    if (q) qs.set('q', q);
    qs.set('sort', sort);
    qs.set('dir', dir);
    try {
      setData(await api<JobsResponse>(`/jobs?${qs.toString()}`));
    } finally {
      setLoading(false);
    }
  }, [status, subStatus, type, attn, clientId, engineerId, q, sort, dir]);

  useEffect(() => {
    loadJobs();
  }, [loadJobs]);

  useEffect(() => {
    api<Client[]>('/clients').then(setClients).catch(() => {});
    api<Engineer[]>('/engineers').then(setEngineers).catch(() => {});
  }, []);

  function updateParam(patch: Record<string, string>) {
    const next = new URLSearchParams(searchParams);
    for (const [k, v] of Object.entries(patch)) {
      if (!v) next.delete(k);
      else next.set(k, v);
    }
    setSearchParams(next);
  }

  function toggleSort(col: string) {
    if (sort === col) updateParam({ dir: dir === 'asc' ? 'desc' : 'asc' });
    else updateParam({ sort: col, dir: 'asc' });
  }

  async function changeJobStatus(jobId: number, newStatus: JobStatus) {
    await api(`/jobs/${jobId}`, {
      method: 'PATCH',
      body: JSON.stringify({ status: newStatus, subStatus: null }),
    });
    loadJobs();
  }

  async function applyBulkStatus() {
    if (selected.size === 0) return;
    await api('/jobs/bulk-status', {
      method: 'POST',
      body: JSON.stringify({ jobIds: Array.from(selected), status: bulkStatus }),
    });
    setSelected(new Set());
    loadJobs();
  }

  const items = data?.items || [];

  return (
    <Layout title="Jobs">
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <JobAttentionBar
            attn={attn}
            attention={data?.attention}
            onToggle={(key) => updateParam({ attn: key })}
          />
          <Link
            to="/jobs/new"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[var(--lime)] hover:bg-[var(--limeDeep)] text-white text-xs font-semibold transition-colors"
          >
            <Plus className="w-4 h-4" />
            <span>New job</span>
          </Link>
        </div>

        <section className="bg-white rounded-xl border border-[var(--line)] overflow-hidden">
          <JobStatusTabs
            status={status}
            subStatus={subStatus}
            attn={attn}
            counts={data?.counts}
            onSelectStatus={(st) => updateParam({ status: st, subStatus: '', attn: '' })}
            onSelectSubStatus={(sub) => updateParam({ subStatus: sub })}
          />

          <JobFiltersBar
            type={type}
            clientId={clientId}
            engineerId={engineerId}
            q={q}
            clients={clients}
            engineers={engineers}
            onChange={updateParam}
          />

          {selected.size > 0 && (
            <div className="px-4 py-2 bg-[var(--limeSoft)] border-b border-[var(--limeLine)] flex items-center justify-between gap-3 text-xs">
              <span className="font-semibold text-[var(--limeInk)]">{selected.size} selected</span>
              <div className="flex items-center gap-2">
                <select
                  value={bulkStatus}
                  onChange={(e) => setBulkStatus(e.target.value as JobStatus)}
                  className="px-2 py-1 rounded border border-[var(--limeLine)] bg-white text-xs"
                >
                  {STATUS_ORDER.map((s) => (
                    <option key={s} value={s}>
                      {STATUS_META[s].label}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={applyBulkStatus}
                  className="px-2.5 py-1 rounded bg-[var(--limeDeep)] text-white font-semibold"
                >
                  Apply status
                </button>
                <button
                  type="button"
                  onClick={() => setSelected(new Set())}
                  className="px-2 py-1 text-[var(--muted)] hover:text-[var(--head)]"
                >
                  Clear
                </button>
              </div>
            </div>
          )}

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[var(--soft)] text-[var(--muted)] border-b border-[var(--line2)]">
                <tr>
                  <th className="px-3 py-2.5 w-8">
                    <input
                      type="checkbox"
                      checked={items.length > 0 && items.every((j) => selected.has(j.id))}
                      onChange={(e) =>
                        setSelected(e.target.checked ? new Set(items.map((j) => j.id)) : new Set())
                      }
                    />
                  </th>
                  <th className="px-2 py-2.5 font-semibold">Type</th>
                  <th className="px-3 py-2.5 font-semibold cursor-pointer" onClick={() => toggleSort('jobNumber')}>
                    Job
                  </th>
                  <th className="px-3 py-2.5 font-semibold">Order ref</th>
                  <th className="px-3 py-2.5 font-semibold cursor-pointer" onClick={() => toggleSort('client')}>
                    Client & site
                  </th>
                  <th className="px-3 py-2.5 font-semibold cursor-pointer" onClick={() => toggleSort('value')}>
                    Value
                  </th>
                  <th className="px-3 py-2.5 font-semibold cursor-pointer" onClick={() => toggleSort('status')}>
                    Status
                  </th>
                  <th className="px-3 py-2.5 font-semibold cursor-pointer" onClick={() => toggleSort('priority')}>
                    Priority
                  </th>
                  <th className="px-3 py-2.5 font-semibold cursor-pointer" onClick={() => toggleSort('targetAt')}>
                    Target
                  </th>
                  <th className="px-3 py-2.5 font-semibold">Engineers</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--line2)]">
                {loading && !data ? (
                  <tr>
                    <td colSpan={10} className="px-4 py-8 text-center text-[var(--muted)]">
                      Loading jobs...
                    </td>
                  </tr>
                ) : items.length === 0 ? (
                  <tr>
                    <td colSpan={10}>
                      <EmptyState message="No jobs match these filters" />
                    </td>
                  </tr>
                ) : (
                  items.map((j) => {
                    const st = STATUS_META[j.status];
                    const isOverdue =
                      j.targetAt &&
                      new Date(j.targetAt) < new Date() &&
                      ['NEW', 'ALLOCATED', 'PROGRESS', 'PARTS'].includes(j.status);

                    return (
                      <tr key={j.id} className="hover:bg-[var(--soft)]">
                        <td className="px-3 py-2.5">
                          <input
                            type="checkbox"
                            checked={selected.has(j.id)}
                            onChange={(e) => {
                              const next = new Set(selected);
                              if (e.target.checked) next.add(j.id);
                              else next.delete(j.id);
                              setSelected(next);
                            }}
                          />
                        </td>
                        <td className="px-2 py-2.5">
                          <TypeBadge type={j.type} />
                        </td>
                        <td className="px-3 py-2.5 max-w-xs">
                          <Link to={`/jobs/${j.jobNumber}`} className="font-semibold text-[var(--head)] hover:underline">
                            <span className="num">{j.jobNumber}</span> · {j.name}
                          </Link>
                          <div className="flex flex-wrap gap-1 mt-1">
                            {j.autoLogged && (
                              <span className="px-1.5 py-0.5 rounded bg-[var(--soft)] text-[var(--muted)] text-[10px]">
                                Auto-logged
                              </span>
                            )}
                            {j.awaitingPo && (
                              <span className="px-1.5 py-0.5 rounded bg-[var(--amberSoft)] text-[var(--amberInk)] text-[10px]">
                                Awaiting PO
                              </span>
                            )}
                            {j.ramsRequired && !j.ramsSent && (
                              <span className="px-1.5 py-0.5 rounded bg-[var(--redSoft)] text-[var(--redInk)] text-[10px]">
                                RAMS needed
                              </span>
                            )}
                            {j.ramsRequired && j.ramsSent && (
                              <span className="px-1.5 py-0.5 rounded bg-[var(--limeSoft)] text-[var(--limeInk)] text-[10px]">
                                RAMS sent
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="px-3 py-2.5 text-[var(--muted)] num">{j.orderRef || '—'}</td>
                        <td className="px-3 py-2.5">
                          <div className="font-medium text-[var(--head)]">{j.client.name}</div>
                          <Link to={`/sites/${j.site.id}`} className="text-[11px] text-[var(--muted)] hover:underline">
                            {j.site.name}
                          </Link>
                        </td>
                        <td className="px-3 py-2.5 num font-medium text-[var(--head)]">
                          {j.value ? formatGBP(j.value) : '—'}
                        </td>
                        <td className="px-3 py-2.5">
                          <select
                            value={j.status}
                            onChange={(e) => changeJobStatus(j.id, e.target.value as JobStatus)}
                            className="px-2 py-1 rounded-full text-[11px] font-semibold border-0 cursor-pointer"
                            style={{ background: st.bg, color: st.ink }}
                          >
                            {STATUS_ORDER.map((s) => (
                              <option key={s} value={s}>
                                {STATUS_META[s].short}
                              </option>
                            ))}
                          </select>
                          {j.subStatus && (
                            <div className="text-[10px] text-[var(--muted)] mt-0.5">{j.subStatus}</div>
                          )}
                        </td>
                        <td className="px-3 py-2.5">
                          <PriorityBadge priority={j.priority} />
                        </td>
                        <td className={`px-3 py-2.5 num ${isOverdue ? 'text-[var(--redInk)] font-semibold' : 'text-[var(--muted)]'}`}>
                          {formatDateTime(j.targetAt)}
                        </td>
                        <td className="px-3 py-2.5">
                          <div className="flex -space-x-1.5">
                            {j.assignments.map((a) => (
                              <Avatar
                                key={a.id}
                                initials={a.engineer.code}
                                color={a.engineer.avatarColor}
                                size="sm"
                                title={a.engineer.name}
                              />
                            ))}
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </Layout>
  );
}
