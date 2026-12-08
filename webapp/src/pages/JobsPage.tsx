import { useCallback, useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Layout } from '../components/Layout';
import { JobAttentionBar, JobFiltersBar, JobStatusTabs } from '../components/jobs';
import { SlaCell } from '../components/jobs/SlaCell';
import { Avatar, EmptyState, TypeBadge } from '../components/ui';
import { api, type Client, type Engineer, type Job } from '../lib/api';
import {
  formatDateShort,
  formatGBP,
  type JobStatus,
  STATUS_META,
  STATUS_ORDER,
  TYPE_META,
} from '../lib/constants';
import { exportToCsv } from '../lib/csv';

interface JobsResponse {
  items: Job[];
  counts: Record<string, number>;
  attention: { overdue: number; rams: number; awaitingPo: number; unassigned: number };
}

export function JobsPage() {
  const navigate = useNavigate();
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

  function clearFilters() {
    setSearchParams(new URLSearchParams());
  }

  function toggleSort(col: string) {
    if (sort === col) updateParam({ dir: dir === 'asc' ? 'desc' : 'asc' });
    else updateParam({ sort: col, dir: 'asc' });
  }

  async function patchJob(jobId: number, patch: Record<string, unknown>) {
    await api(`/jobs/${jobId}`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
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

  function toggleSelect(id: number) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function toggleAll() {
    if (!data) return;
    if (selected.size === data.items.length) setSelected(new Set());
    else setSelected(new Set(data.items.map((j) => j.id)));
  }

  function handleExportCsv() {
    if (!data) return;
    const rows = (selected.size > 0 ? data.items.filter((j) => selected.has(j.id)) : data.items).map((j) => [
      `#${j.jobNumber}`,
      TYPE_META[j.type].label,
      j.name,
      j.category,
      j.client.name,
      j.site.name,
      j.orderRef || '',
      `P${j.priority}`,
      STATUS_META[j.status].label,
      j.subStatus || '',
      j.assignments.map((a) => a.engineer.name).join('; '),
      j.value.toFixed(2),
    ]);
    exportToCsv(
      `ionfm-jobs-${new Date().toISOString().slice(0, 10)}.csv`,
      ['Job #', 'Type', 'Title', 'Category', 'Client', 'Site', 'Order No', 'Priority', 'Status', 'Sub-status', 'Staff', 'Value GBP'],
      rows,
    );
  }

  const totalValue = (data?.items || []).reduce((sum, j) => sum + Number(j.value || 0), 0);
  const hasActiveFilters = Boolean(
    status !== 'ALL' || subStatus || type !== 'ALL' || attn || clientId || engineerId || q,
  );

  return (
    <Layout title="Jobs">
      <div className="space-y-4">
        <JobAttentionBar
          attention={data?.attention}
          attn={attn}
          onToggle={(nextAttn) => updateParam({ attn: attn === nextAttn ? '' : nextAttn })}
        />

        <section className="ion-card overflow-hidden">
          {data && (
            <JobStatusTabs
              counts={data.counts}
              status={status}
              subStatus={subStatus}
              attn={attn}
              onSelectStatus={(nextStatus) => updateParam({ status: nextStatus, subStatus: '', attn: '' })}
              onSelectSubStatus={(nextSub) => updateParam({ subStatus: nextSub, attn: '' })}
            />
          )}

          <JobFiltersBar
            q={q}
            type={type}
            clientId={clientId}
            engineerId={engineerId}
            clients={clients}
            engineers={engineers}
            hasActiveFilters={hasActiveFilters}
            onClear={clearFilters}
            onExportCsv={handleExportCsv}
            selectedCount={selected.size}
            onChange={(patch) => updateParam({ ...patch, attn: '' })}
          />

          {selected.size > 0 && (
            <div className="bg-[var(--limeSoft)] border-b border-[var(--limeLine)] px-5 py-2.5 flex flex-wrap items-center justify-between gap-3">
              <span className="text-[13px] font-bold text-[var(--limeInk)]">{selected.size} jobs selected</span>
              <div className="flex items-center gap-2">
                <select
                  value={bulkStatus}
                  onChange={(e) => setBulkStatus(e.target.value as JobStatus)}
                  className="h-9 px-3 text-xs font-semibold rounded-full border border-[var(--limeLine)] bg-white"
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
                  className="ion-btn ion-btn-sm ion-btn-go"
                >
                  Apply status
                </button>
              </div>
            </div>
          )}

          {loading ? (
            <div className="p-10 text-center text-xs text-[var(--muted)]">Loading jobs...</div>
          ) : !data || data.items.length === 0 ? (
            <EmptyState message="No jobs match your current filters" />
          ) : (
            <div className="overflow-x-auto">
              <table className="ion-table text-[13px] min-w-[1060px]">
                <thead>
                  <tr>
                    <th className="w-10">
                      <input
                        type="checkbox"
                        checked={selected.size === data.items.length && data.items.length > 0}
                        onChange={toggleAll}
                        className="rounded accent-[var(--limeDeep)] cursor-pointer"
                      />
                    </th>
                    <th className="cursor-pointer" onClick={() => toggleSort('jobNumber')}>
                      Job {sort === 'jobNumber' ? (dir === 'asc' ? '↑' : '↓') : ''}
                    </th>
                    <th className="cursor-pointer" onClick={() => toggleSort('client')}>
                      Client &amp; site {sort === 'client' ? (dir === 'asc' ? '↑' : '↓') : ''}
                    </th>
                    <th>Order no.</th>
                    <th>Work</th>
                    <th className="cursor-pointer" onClick={() => toggleSort('targetAt')}>
                      Priority &amp; target {sort === 'targetAt' ? (dir === 'asc' ? '↑' : '↓') : ''}
                    </th>
                    <th>Scheduled</th>
                    <th>Engineers</th>
                    <th className="cursor-pointer" onClick={() => toggleSort('status')}>
                      Status {sort === 'status' ? (dir === 'asc' ? '↑' : '↓') : ''}
                    </th>
                    <th className="text-right cursor-pointer" onClick={() => toggleSort('value')}>
                      Value {sort === 'value' ? (dir === 'asc' ? '↑' : '↓') : ''}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {data.items.map((j) => {
                    const st = STATUS_META[j.status];
                    const bookedStaff = j.assignments.length
                      ? j.assignments.map((a) => a.engineer)
                      : Array.from(new Map((j.visits || []).map((v) => [v.engineer.id, v.engineer])).values());
                    const nextVisit = (j.visits || [])[0];
                    const isSel = selected.has(j.id);

                    return (
                      <tr
                        key={j.id}
                        onClick={() => navigate(`/jobs/${j.jobNumber}`)}
                        className={`cursor-pointer ${isSel ? 'bg-[var(--limeSoft)]/70' : ''}`}
                      >
                        <td onClick={(e) => e.stopPropagation()}>
                          <input
                            type="checkbox"
                            checked={isSel}
                            onChange={() => toggleSelect(j.id)}
                            className="rounded accent-[var(--limeDeep)] cursor-pointer"
                          />
                        </td>

                        <td className="max-w-[230px]">
                          <div className="flex items-center gap-1.5 mb-0.5">
                            <TypeBadge type={j.type} />
                            <span className="text-[11.5px] font-semibold text-[var(--muted)] truncate">
                              {j.category}
                            </span>
                          </div>
                          <div className="flex items-baseline gap-1.5 whitespace-nowrap">
                            <b className="num text-[14px] font-extrabold text-[var(--head)]">#{j.jobNumber}</b>
                            <span className="text-[var(--faint)]">·</span>
                            <span className="font-semibold text-[var(--head)] truncate">{j.name}</span>
                          </div>
                        </td>

                        <td className="max-w-[180px]">
                          <div className="font-bold text-[var(--head)] truncate">{j.client.name}</div>
                          <div className="text-[12px] text-[var(--muted)] truncate">
                            {j.site.name}
                            {j.site.postcode ? ` · ${j.site.postcode}` : ''}
                          </div>
                        </td>

                        <td>
                          <span className="text-[12.5px] font-semibold text-[var(--head)] num whitespace-nowrap">
                            {j.orderRef || '—'}
                          </span>
                        </td>

                        <td className="max-w-[240px]">
                          <div className="text-[12.5px] text-[var(--ink)] truncate">
                            {j.description || j.name}
                          </div>
                          <div className="flex flex-wrap gap-1 mt-1">
                            {j.awaitingPo && (
                              <span className="px-2 py-0.5 rounded-[7px] bg-[var(--amberSoft)] text-[var(--amberInk)] text-[11px] font-bold">
                                PO required
                              </span>
                            )}
                            {j.ramsRequired && !j.ramsSent && (
                              <span className="px-2 py-0.5 rounded-[7px] bg-[var(--redSoft)] text-[var(--redInk)] text-[11px] font-bold">
                                RAMS needed
                              </span>
                            )}
                            {j.returnVisit && (
                              <span className="px-2 py-0.5 rounded-[7px] bg-[#E3EEF8] text-[#24527F] text-[11px] font-bold">
                                Return visit
                              </span>
                            )}
                            {j.extraWorks && (
                              <span className="px-2 py-0.5 rounded-[7px] bg-[#F0EBFA] text-[#5A4596] text-[11px] font-bold">
                                Extras
                              </span>
                            )}
                          </div>
                        </td>

                        <td>
                          <SlaCell
                            priority={j.priority}
                            createdAt={j.createdAt}
                            targetAt={j.targetAt}
                            completedAt={j.completedAt}
                            noTarget={j.noTarget}
                            status={j.status}
                          />
                        </td>

                        <td className="whitespace-nowrap">
                          {nextVisit ? (
                            <div>
                              <b className="block text-[13px] text-[var(--head)]">
                                {formatDateShort(nextVisit.date)}
                              </b>
                              <small className="text-[11.5px] text-[var(--muted)] num">
                                {nextVisit.startTime}–{nextVisit.endTime}
                              </small>
                            </div>
                          ) : j.scheduledAt ? (
                            <div>
                              <b className="block text-[13px] text-[var(--head)]">
                                {formatDateShort(j.scheduledAt)}
                              </b>
                            </div>
                          ) : (
                            <span className="text-[12.5px] font-semibold text-[var(--faint)]">
                              Not scheduled
                            </span>
                          )}
                        </td>

                        <td>
                          {bookedStaff.length === 0 ? (
                            <span className="text-[12px] text-[var(--faint)]">Unassigned</span>
                          ) : (
                            <div className="flex items-center gap-2">
                              <div className="flex -space-x-2">
                                {bookedStaff.slice(0, 3).map((eng) => (
                                  <Avatar
                                    key={eng.id}
                                    initials={eng.code}
                                    color={eng.avatarColor}
                                    size="sm"
                                    title={eng.name}
                                  />
                                ))}
                              </div>
                              {bookedStaff.length === 1 && (
                                <span className="text-[12.5px] font-semibold text-[var(--head)] whitespace-nowrap">
                                  {bookedStaff[0].name.split(' ')[0]}
                                </span>
                              )}
                              {bookedStaff.length > 3 && (
                                <span className="text-xs font-bold text-[var(--muted)]">
                                  +{bookedStaff.length - 3}
                                </span>
                              )}
                            </div>
                          )}
                        </td>

                        <td onClick={(e) => e.stopPropagation()}>
                          <div className="space-y-1">
                            <select
                              value={j.status}
                              onChange={(e) =>
                                patchJob(j.id, { status: e.target.value as JobStatus, subStatus: null })
                              }
                              className="h-[30px] px-2.5 rounded-full text-[12px] font-bold border border-transparent hover:border-current cursor-pointer"
                              style={{ background: st.bg, color: st.ink }}
                            >
                              {STATUS_ORDER.map((s) => (
                                <option key={s} value={s}>
                                  {STATUS_META[s].label}
                                </option>
                              ))}
                            </select>
                            {st.subs && (
                              <select
                                value={j.subStatus || ''}
                                onChange={(e) => patchJob(j.id, { subStatus: e.target.value || null })}
                                className="block w-full px-2 py-0.5 rounded-lg text-[11px] border border-[var(--line2)] bg-white text-[var(--ink)]"
                              >
                                <option value="">—</option>
                                {st.subs.map((sub) => (
                                  <option key={sub} value={sub}>
                                    {sub}
                                  </option>
                                ))}
                              </select>
                            )}
                          </div>
                        </td>

                        <td className="text-right font-bold text-[var(--head)] num whitespace-nowrap">
                          {formatGBP(j.value)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
                <tfoot className="bg-[var(--soft)] border-t border-[var(--line)]">
                  <tr>
                    <td colSpan={9} className="px-5 py-3 text-xs font-bold text-[var(--head)]">
                      {data.items.length} jobs shown
                    </td>
                    <td className="px-5 py-3 text-right text-xs font-extrabold text-[var(--head)] num whitespace-nowrap">
                      {formatGBP(totalValue)}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          )}
        </section>
      </div>
    </Layout>
  );
}
