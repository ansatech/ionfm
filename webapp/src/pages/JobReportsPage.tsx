import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, FileText, Printer } from 'lucide-react';
import { Layout } from '../components/Layout';
import { AlertBanner, Button, EmptyState, Modal, SearchInput, StatusBadge } from '../components/ui';
import { api } from '../lib/api';
import { formatDateTime, formatGBP, type JobStatus } from '../lib/constants';

interface ReportJobRow {
  id: number;
  jobNumber: number;
  name: string;
  category: string;
  status: JobStatus;
  completedAt?: string | null;
  completionOutcome?: string | null;
  customerName?: string | null;
  engineerNotes?: string | null;
  customerSigned: boolean;
  engineerSigned: boolean;
  part6CertRef?: string | null;
  part6Notes?: string | null;
  client: { id: number; name: string };
  site: { id: number; name: string; address?: string | null; postcode?: string | null };
  assignments: { engineer: { id: number; code: string; name: string } }[];
}

interface ReportDetail extends ReportJobRow {
  materials: { id: number; name: string; qty: number; unitPrice: number }[];
  purchaseOrders: { id: number; poNumber: string; supplier: string; description: string; total: number }[];
  attachments?: { id: number; kind: string; filename: string; dataUrl: string }[];
}

export function JobReportsPage() {
  const [jobs, setJobs] = useState<ReportJobRow[]>([]);
  const [q, setQ] = useState('');
  const [outcomeFilter, setOutcomeFilter] = useState('ALL');
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState('');
  const [detail, setDetail] = useState<ReportDetail | null>(null);

  useEffect(() => {
    setLoading(true);
    api<{ items: ReportJobRow[] }>('/jobs?status=ALL')
      .then((res) => {
        const list = (res.items || []).filter(
          (j) =>
            ['COMPLETED', 'REQINV', 'INVOICED'].includes(j.status) ||
            Boolean(j.completionOutcome) ||
            Boolean(j.part6CertRef) ||
            j.customerSigned ||
            j.engineerSigned,
        );
        setJobs(list);
      })
      .catch((e) => setErr(e instanceof Error ? e.message : 'Failed to load job reports'))
      .finally(() => setLoading(false));
  }, []);

  const filtered = useMemo(() => {
    const s = q.trim().toLowerCase();
    return jobs.filter((j) => {
      if (outcomeFilter !== 'ALL' && (j.completionOutcome || 'Unspecified') !== outcomeFilter) {
        return false;
      }
      if (!s) return true;
      return (
        String(j.jobNumber).includes(s) ||
        j.name.toLowerCase().includes(s) ||
        j.client.name.toLowerCase().includes(s) ||
        j.site.name.toLowerCase().includes(s) ||
        (j.part6CertRef?.toLowerCase().includes(s) ?? false)
      );
    });
  }, [jobs, q, outcomeFilter]);

  async function openDetail(id: number) {
    try {
      const full = await api<ReportDetail>(`/jobs/${id}`);
      setDetail(full);
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Failed to load report sheet');
    }
  }

  return (
    <Layout title="Job Reports & Sign-Offs">
      <div className="space-y-4">
        {err && <AlertBanner type="err" text={err} />}

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <SearchInput value={q} onChange={setQ} placeholder="Search job#, client, site, Part 6..." />
            <select
              value={outcomeFilter}
              onChange={(e) => setOutcomeFilter(e.target.value)}
              className="px-3 py-1.5 rounded-xl border border-[var(--line)] bg-white text-xs font-semibold text-[var(--head)]"
            >
              <option value="ALL">All Outcomes</option>
              <option value="Completed">Completed</option>
              <option value="Parts required">Parts required</option>
              <option value="Return visit">Return visit</option>
              <option value="No access">No access</option>
            </select>
          </div>
          <span className="text-xs text-[var(--muted)]">{filtered.length} reports</span>
        </div>

        <div className="bg-white rounded-xl border border-[var(--line)] overflow-hidden">
          {loading ? (
            <div className="p-8 text-center text-xs text-[var(--muted)]">Loading job reports...</div>
          ) : filtered.length === 0 ? (
            <EmptyState
              message="No completed or signed-off job reports yet"
              sub="Engineer sign-offs and Part 6 certificates submitted from mobile or web appear here."
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[var(--soft)] text-[var(--muted)] uppercase tracking-wider text-[11px] border-b border-[var(--line2)]">
                  <tr>
                    <th className="px-4 py-3">Job</th>
                    <th className="px-4 py-3">Client / Site</th>
                    <th className="px-4 py-3">Outcome & Status</th>
                    <th className="px-4 py-3">Signatures</th>
                    <th className="px-4 py-3">Part 6 Cert</th>
                    <th className="px-4 py-3">Completed</th>
                    <th className="px-4 py-3 text-right">Sheet</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--line2)]">
                  {filtered.map((j) => (
                    <tr key={j.id} className="hover:bg-[var(--soft)]/60">
                      <td className="px-4 py-3">
                        <Link
                          to={`/jobs/${j.id}`}
                          className="font-bold text-[var(--limeInk)] hover:underline"
                        >
                          #{j.jobNumber}
                        </Link>
                        <div className="font-semibold text-[var(--head)]">{j.name}</div>
                        <div className="text-[11px] text-[var(--muted)]">{j.category}</div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-semibold text-[var(--head)]">{j.client?.name}</div>
                        <div className="text-[11px] text-[var(--muted)]">{j.site?.name}</div>
                      </td>
                      <td className="px-4 py-3 space-y-1">
                        <StatusBadge status={j.status} />
                        {j.completionOutcome && (
                          <div className="text-[11px] text-[var(--ink)]">{j.completionOutcome}</div>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex flex-col gap-0.5 text-[11px]">
                          <span className={j.customerSigned ? 'text-[#1C6B3D] font-semibold' : 'text-[var(--faint)]'}>
                            <CheckCircle2 className="w-3 h-3 inline mr-1" />
                            Customer {j.customerSigned ? 'Signed' : 'Pending'}
                          </span>
                          <span className={j.engineerSigned ? 'text-[#1C6B3D] font-semibold' : 'text-[var(--faint)]'}>
                            <CheckCircle2 className="w-3 h-3 inline mr-1" />
                            Engineer {j.engineerSigned ? 'Signed' : 'Pending'}
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        {j.part6CertRef ? (
                          <span className="px-2 py-0.5 rounded bg-[var(--limeSoft)] text-[var(--limeInk)] font-semibold">
                            {j.part6CertRef}
                          </span>
                        ) : (
                          <span className="text-[var(--faint)]">—</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-[var(--muted)]">{formatDateTime(j.completedAt)}</td>
                      <td className="px-4 py-3 text-right">
                        <Button variant="secondary" onClick={() => openDetail(j.id)}>
                          <FileText className="w-3.5 h-3.5" />
                          <span>View Sheet</span>
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      <Modal
        open={Boolean(detail)}
        title={detail ? `Completion Report · Job #${detail.jobNumber}` : 'Completion Report'}
        onClose={() => setDetail(null)}
        maxWidth="max-w-2xl"
      >
        {detail && (
          <div className="space-y-4 text-xs">
            <div className="grid grid-cols-2 gap-3 p-3 rounded-lg bg-[var(--soft)]">
              <div>
                <div className="text-[var(--muted)]">Client & Site</div>
                <div className="font-bold text-[var(--head)]">{detail.client?.name}</div>
                <div className="text-[var(--ink)]">{detail.site?.name}</div>
                {detail.site?.address && (
                  <div className="text-[var(--muted)]">
                    {detail.site.address} {detail.site.postcode || ''}
                  </div>
                )}
              </div>
              <div>
                <div className="text-[var(--muted)]">Outcome & Sign-Off</div>
                <div className="font-bold text-[var(--head)]">{detail.completionOutcome || detail.status}</div>
                <div className="text-[var(--ink)]">Contact: {detail.customerName || '—'}</div>
                <div className="text-[var(--muted)]">
                  Engineers: {detail.assignments.map((a) => a.engineer.name).join(', ') || 'Unassigned'}
                </div>
              </div>
            </div>

            {detail.engineerNotes && (
              <div>
                <div className="font-bold text-[var(--head)] mb-1">Engineer Notes</div>
                <div className="p-3 rounded-lg border border-[var(--line)] whitespace-pre-wrap text-[var(--ink)]">
                  {detail.engineerNotes}
                </div>
              </div>
            )}

            {detail.part6CertRef && (
              <div>
                <div className="font-bold text-[var(--head)] mb-1">Part 6 Certificate ({detail.part6CertRef})</div>
                <div className="p-3 rounded-lg border border-[var(--limeLine)] bg-[var(--limeSoft)] text-[var(--limeInk)]">
                  {detail.part6Notes || 'System tested in accordance with BS 5839-1 Part 6.'}
                </div>
              </div>
            )}

            {detail.materials.length > 0 && (
              <div>
                <div className="font-bold text-[var(--head)] mb-1">Materials Used</div>
                <div className="border border-[var(--line)] rounded-lg divide-y divide-[var(--line2)]">
                  {detail.materials.map((m) => (
                    <div key={m.id} className="px-3 py-2 flex justify-between">
                      <span>
                        {m.qty}× {m.name}
                      </span>
                      <span className="font-semibold">{formatGBP(m.qty * m.unitPrice)}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {detail.attachments && detail.attachments.length > 0 && (
              <div>
                <div className="font-bold text-[var(--head)] mb-1">Photos &amp; Signatures</div>
                <div className="grid grid-cols-2 gap-2">
                  {detail.attachments.map((att) => (
                    <div key={att.id} className="border border-[var(--line)] rounded-lg p-2 bg-white">
                      <img src={att.dataUrl} alt={att.filename} className="w-full h-24 object-contain" />
                      <div className="text-[10px] text-[var(--muted)] mt-1 truncate">{att.filename}</div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="flex justify-end gap-2 pt-2">
              <Button variant="secondary" onClick={() => window.print()}>
                <Printer className="w-3.5 h-3.5" />
                <span>Print / Save PDF</span>
              </Button>
              <Button onClick={() => setDetail(null)}>Close</Button>
            </div>
          </div>
        )}
      </Modal>
    </Layout>
  );
}
