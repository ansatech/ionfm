import { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Download, Plus } from 'lucide-react';
import { Layout } from '../components/Layout';
import { JobAttentionBar, JobFiltersBar, JobStatusTabs } from '../components/jobs';
import { SlaCell } from '../components/jobs/SlaCell';
import { Avatar, EmptyState, PriorityBadge } from '../components/ui';
import { api, type Client, type Engineer, type Job } from '../lib/api';
import {
  formatGBP,
  type JobStatus,
  type JobType,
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
  const hideAuto = searchParams.get('hideAuto') === 'true';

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
    if (hideAuto) qs.set('hideAuto', 'true');
    qs.set('sort', sort);
    qs.set('dir', dir);
    try {
      setData(await api<JobsResponse>(`/jobs?${qs.toString()}`));
    } finally {
      setLoading(false);
    }
  }, [status, subStatus, type, attn, clientId, engineerId, q, sort, dir, hideAuto]);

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

  return (
    <Layout title="Jobs">
      <div className="space-y-4">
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

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <JobFiltersBar
              q={q}
              type={type}
              clientId={clientId}
              engineerId={engineerId}
              clients={clients}
              engineers={engineers}
              onChange={(patch) => updateParam({ ...patch, attn: '' })}
            />
            <label className="inline-flex items-center gap-1.5 text-xs text-[var(--ink)] bg-white border border-[var(--line)] rounded-lg px-2.5 py-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={hideAuto}
                onChange={(e) => updateParam({ hideAuto: e.target.checked ? 'true' : '' })}
                className="rounded accent-[var(--lime)]"
              />
              <span>Hide auto-logged</span>
            </label>
          </div>

          <div className="flex items-center gap-2">
            {data && (
              <JobAttentionBar
                attention={data.attention}
                attn={attn}
                onToggle={(nextAttn) => updateParam({ attn: attn === nextAttn ? '' : nextAttn })}
              />
            )}
            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-[var(--line)] text-[var(--head)] text-xs font-semibold hover:bg-[var(--soft)]"
            >
              <Download className="w-3.5 h-3.5" />
              Export CSV{selected.size > 0 ? ` (${selected.size})` : ''}
            </button>
            <Link
              to="/jobs/new"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--lime)] text-white text-xs font-semibold hover:bg-[var(--limeDeep)]"
            >
              <Plus className="w-3.5 h-3.5" /> New Job
            </Link>
          </div>
        </div>

        {selected.size > 0 && (
          <div className="bg-[var(--limeSoft)] border border-[var(--limeLine)] rounded-xl px-4 py-2.5 flex flex-wrap items-center justify-between gap-3">
            <span className="text-xs font-semibold text-[var(--limeInk)]">{selected.size} jobs selected</span>
            <div className="flex items-center gap-2">
              <select
                value={bulkStatus}
                onChange={(e) => setBulkStatus(e.target.value as JobStatus)}
                className="px-2.5 py-1 text-xs rounded-lg border border-[var(--limeLine)] bg-white"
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
                className="px-3 py-1 rounded-lg bg-[var(--limeDeep)] text-white text-xs font-semibold"
              >
                Apply status
              </button>
            </div>
          </div>
        )}

        <div className="bg-white rounded-xl border border-[var(--line)] overflow-hidden">
          {loading ? (
            <div className="p-8 text-center text-xs text-[var(--muted)]">Loading jobs...</div>
          ) : !data || data.items.length === 0 ? (
            <EmptyState message="No jobs match your current filters" />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[var(--soft)] text-[var(--muted)] border-b border-[var(--line2)]">
                  <tr>
                    <th className="px-3 py-2.5 w-8">
                      <input
                        type="checkbox"
                        checked={selected.size === data.items.length && data.items.length > 0}
                        onChange={toggleAll}
                        className="rounded accent-[var(--lime)]"
                      />
                    </th>
                    <th className="px-3 py-2.5 font-semibold cursor-pointer" onClick={() => toggleSort('jobNumber')}>
                      Job #
                    </th>
                    <th className="px-3 py-2.5 font-semibold">Type & Summary</th>
                    <th className="px-3 py-2.5 font-semibold cursor-pointer" onClick={() => toggleSort('client')}>
                      Client and site
                    </th>
                    <th className="px-3 py-2.5 font-semibold">Order no.</th>
                    <th className="px-3 py-2.5 font-semibold cursor-pointer" onClick={() => toggleSort('priority')}>
                      Priority
                    </th>
                    <th className="px-3 py-2.5 font-semibold cursor-pointer" onClick={() => toggleSort('targetAt')}>
                      Target
                    </th>
                    <th className="px-3 py-2.5 font-semibold">Staff</th>
                    <th className="px-3 py-2.5 font-semibold">Flags</th>
                    <th className="px-3 py-2.5 font-semibold cursor-pointer" onClick={() => toggleSort('status')}>
                      Status
                    </th>
                    <th className="px-3 py-2.5 font-semibold text-right cursor-pointer" onClick={() => toggleSort('value')}>
                      Value
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--line2)]">
                  {data.items.map((j) => {
                    const st = STATUS_META[j.status];
                    const bookedStaff = j.assignments.length
                      ? j.assignments.map((a) => a.engineer)
                      : Array.from(new Map((j.visits || []).map((v) => [v.engineer.id, v.engineer])).values());

                    return (
                      <tr key={j.id} className="hover:bg-[var(--soft)]/60">
                        <td className="px-3 py-2.5">
                          <input
                            type="checkbox"
                            checked={selected.has(j.id)}
                            onChange={() => toggleSelect(j.id)}
                            className="rounded accent-[var(--lime)]"
                          />
                        </td>
                        <td className="px-3 py-2.5 font-bold text-[var(--head)] num whitespace-nowrap">
                          <Link to={`/jobs/${j.jobNumber}`} className="hover:underline">
                            #{j.jobNumber}
                          </Link>
                        </td>
                        <td className="px-3 py-2.5">
                          <div className="flex items-center gap-1.5">
                            <select
                              value={j.type}
                              onChange={(e) => patchJob(j.id, { type: e.target.value as JobType })}
                              className="px-1.5 py-0.5 rounded text-[11px] font-semibold border border-[var(--line)] bg-[var(--soft)] text-[var(--head)]"
                            >
                              <option value="CALL">Call-out</option>
                              <option value="SERVICE">PPM</option>
                              <option value="PROJECT">Project</option>
                              <option value="INSTALL">Install</option>
                            </select>
                            <Link
                              to={`/jobs/${j.jobNumber}`}
                              className="font-semibold text-[var(--head)] hover:underline truncate max-w-[230px]"
                            >
                              {j.name}
                            </Link>
                          </div>
                          <div className="text-[11px] text-[var(--muted)] mt-0.5">{j.category}</div>
                        </td>
                        <td className="px-3 py-2.5">
                          <div className="font-medium text-[var(--head)]">{j.client.name}</div>
                          <div className="text-[11px] text-[var(--muted)]">
                            {j.site.name} {j.site.postcode ? `· ${j.site.postcode}` : ''}
                          </div>
                        </td>
                        <td className="px-3 py-2.5 font-mono text-[11px] text-[var(--ink)] whitespace-nowrap">
                          {j.orderRef || '—'}
                        </td>
                        <td className="px-3 py-2.5">
                          <PriorityBadge priority={j.priority} showCode />
                        </td>
                        <td className="px-3 py-2.5 whitespace-nowrap">
                          <SlaCell targetAt={j.targetAt} noTarget={j.noTarget} status={j.status} />
                        </td>
                        <td className="px-3 py-2.5">
                          {bookedStaff.length === 0 ? (
                            <span className="text-[11px] text-[var(--faint)]">Unassigned</span>
                          ) : (
                            <div className="flex -space-x-1.5">
                              {bookedStaff.map((eng) => (
                                <Avatar key={eng.id} initials={eng.code} color={eng.avatarColor} title={eng.name} />
                              ))}
                            </div>
                          )}
                        </td>
                        <td className="px-3 py-2.5">
                          <div className="flex flex-wrap gap-1 max-w-[160px]">
                            {j.autoLogged && (
                              <span className="px-1.5 py-0.5 rounded bg-[var(--soft)] text-[var(--muted)] text-[10px] font-semibold">
                                Auto
                              </span>
                            )}
                            {j.awaitingPo && (
                              <span className="px-1.5 py-0.5 rounded bg-[var(--amberSoft)] text-[var(--amberInk)] text-[10px] font-semibold">
                                PO req
                              </span>
                            )}
                            {j.ramsRequired && !j.ramsSent && (
                              <span className="px-1.5 py-0.5 rounded bg-[var(--redSoft)] text-[var(--redInk)] text-[10px] font-semibold">
                                RAMS
                              </span>
                            )}
                            {j.returnVisit && (
                              <span className="px-1.5 py-0.5 rounded bg-sky-50 text-sky-700 text-[10px] font-semibold">
                                Return
                              </span>
                            )}
                            {j.extraWorks && (
                              <span className="px-1.5 py-0.5 rounded bg-violet-50 text-violet-700 text-[10px] font-semibold">
                                Extras
                              </span>
                            )}
                            {j.engineerNoteImportant && (
                              <span className="px-1.5 py-0.5 rounded bg-[var(--amberSoft)] text-[var(--amberInk)] text-[10px] font-semibold">
                                Note!
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="px-3 py-2.5">
                          <div className="space-y-1">
                            <select
                              value={j.status}
                              onChange={(e) => patchJob(j.id, { status: e.target.value as JobStatus, subStatus: null })}
                              className="px-2 py-1 rounded-md text-[11px] font-semibold border border-[var(--line)]"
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
                                className="block w-full px-1.5 py-0.5 rounded text-[10px] border border-[var(--line2)] bg-white text-[var(--ink)]"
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
                        <td className="px-3 py-2.5 text-right font-semibold text-[var(--head)] num whitespace-nowrap">
                          {formatGBP(j.value)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
                <tfoot className="bg-[var(--soft)] border-t border-[var(--line)]">
                  <tr>
                    <td colSpan={10} className="px-3 py-2.5 text-xs font-bold text-[var(--head)]">
                      {data.items.length} jobs shown
                    </td>
                    <td className="px-3 py-2.5 text-right text-xs font-extrabold text-[var(--head)] num whitespace-nowrap">
                      {formatGBP(totalValue)}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          )}
        </div>
      </div>
    </Layout>
  );
}
