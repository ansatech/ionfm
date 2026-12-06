import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { Layout } from '../components/Layout';
import { Avatar, Button, PriorityBadge, TypeBadge } from '../components/ui';
import { api, type Engineer, type Job } from '../lib/api';
import { formatDateTime, formatGBP, type JobStatus, STATUS_META, STATUS_ORDER } from '../lib/constants';

export function JobDetailPage() {
  const { id } = useParams();
  const [job, setJob] = useState<Job | null>(null);
  const [engineers, setEngineers] = useState<Engineer[]>([]);
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);

  async function load() {
    setJob(await api<Job>(`/jobs/${id}`));
  }

  useEffect(() => {
    load();
    api<Engineer[]>('/engineers').then(setEngineers);
  }, [id]);

  async function patchJob(body: Record<string, unknown>) {
    if (!job) return;
    setSaving(true);
    try {
      setJob(await api<Job>(`/jobs/${job.id}`, { method: 'PATCH', body: JSON.stringify(body) }));
    } finally {
      setSaving(false);
    }
  }

  async function uploadPhoto(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!job || !file) return;
    const reader = new FileReader();
    reader.onload = async () => {
      if (typeof reader.result !== 'string') return;
      await api(`/jobs/${job.id}/attachments`, {
        method: 'POST',
        body: JSON.stringify({
          kind: 'photo',
          filename: file.name,
          mimeType: file.type || 'image/png',
          dataUrl: reader.result,
        }),
      });
      await load();
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  }

  async function addNote(e: React.FormEvent) {
    e.preventDefault();
    if (!job || !note.trim()) return;
    await api(`/jobs/${job.id}/activities`, {
      method: 'POST',
      body: JSON.stringify({ message: note.trim() }),
    });
    setNote('');
    load();
  }

  if (!job) {
    return (
      <Layout title="Job">
        <div className="text-sm text-[var(--muted)]">Loading job...</div>
      </Layout>
    );
  }

  const st = STATUS_META[job.status];
  const assignedIds = job.assignments.map((a) => a.engineerId);

  return (
    <Layout title={`Job #${job.jobNumber}`}>
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Link to="/jobs" className="p-2 rounded-lg bg-white border border-[var(--line)] hover:bg-[var(--soft)]">
              <ArrowLeft className="w-4 h-4" />
            </Link>
            <div>
              <div className="flex items-center gap-2">
                <TypeBadge type={job.type} />
                <PriorityBadge priority={job.priority} showCode />
                <span className="text-xs text-[var(--muted)]">{job.category}</span>
              </div>
              <h2 className="text-xl font-bold text-[var(--head)] mt-1">
                #{job.jobNumber} · {job.name}
              </h2>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <select
              disabled={saving}
              value={job.status}
              onChange={(e) => patchJob({ status: e.target.value as JobStatus, subStatus: null })}
              className="px-3 py-1.5 rounded-lg text-xs font-semibold border border-[var(--line)]"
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
                disabled={saving}
                value={job.subStatus || ''}
                onChange={(e) => patchJob({ subStatus: e.target.value || null })}
                className="px-3 py-1.5 rounded-lg text-xs border border-[var(--line)] bg-white"
              >
                <option value="">No sub-status</option>
                {st.subs.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-5">
            <section className="bg-white rounded-xl border border-[var(--line)] p-5 space-y-4">
              <h3 className="text-sm font-bold text-[var(--head)]">Job Details</h3>
              <p className="text-sm text-[var(--ink)] whitespace-pre-wrap">
                {job.description || 'No description provided.'}
              </p>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-3 border-t border-[var(--line2)] text-xs">
                <div>
                  <div className="text-[var(--muted)]">Order Ref</div>
                  <div className="font-semibold text-[var(--head)] mt-0.5">{job.orderRef || '—'}</div>
                </div>
                <div>
                  <div className="text-[var(--muted)]">Value</div>
                  <div className="font-semibold text-[var(--head)] num mt-0.5">{formatGBP(job.value)}</div>
                </div>
                <div>
                  <div className="text-[var(--muted)]">Target SLA</div>
                  <div className="font-semibold text-[var(--head)] num mt-0.5">{formatDateTime(job.targetAt)}</div>
                </div>
                <div>
                  <div className="text-[var(--muted)]">Scheduled</div>
                  <div className="font-semibold text-[var(--head)] num mt-0.5">{formatDateTime(job.scheduledAt)}</div>
                </div>
              </div>

              <div className="flex flex-wrap gap-5 pt-3 border-t border-[var(--line2)] text-xs font-medium">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input type="checkbox" checked={job.awaitingPo} onChange={(e) => patchJob({ awaitingPo: e.target.checked })} />
                  Awaiting PO
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input type="checkbox" checked={job.ramsRequired} onChange={(e) => patchJob({ ramsRequired: e.target.checked })} />
                  RAMS Required
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input type="checkbox" checked={job.ramsSent} onChange={(e) => patchJob({ ramsSent: e.target.checked })} />
                  RAMS Sent
                </label>
              </div>
            </section>

            <section className="bg-white rounded-xl border border-[var(--line)] p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-[var(--head)]">
                  Photos &amp; Signatures ({job.attachments?.length || 0})
                </h3>
                <label className="px-3 py-1.5 rounded-lg bg-[var(--limeSoft)] border border-[var(--limeLine)] text-[var(--limeInk)] text-xs font-semibold cursor-pointer">
                  + Upload Photo
                  <input type="file" accept="image/*" onChange={uploadPhoto} className="hidden" />
                </label>
              </div>
              {!job.attachments || job.attachments.length === 0 ? (
                <div className="text-xs text-[var(--muted)]">No photos or signatures uploaded yet.</div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  {job.attachments.map((att) => (
                    <div key={att.id} className="border border-[var(--line)] rounded-lg p-2 space-y-1 bg-[var(--soft)]/40">
                      <img
                        src={att.dataUrl}
                        alt={att.filename}
                        className="w-full h-24 object-contain bg-white rounded border border-[var(--line2)]"
                      />
                      <div className="text-[11px] font-semibold text-[var(--head)] truncate">
                        {att.kind === 'customer_sig'
                          ? 'Customer Signature'
                          : att.kind === 'engineer_sig'
                            ? 'Engineer Signature'
                            : att.filename}
                      </div>
                      <div className="text-[10px] text-[var(--muted)]">by {att.uploadedBy}</div>
                    </div>
                  ))}
                </div>
              )}
            </section>

            <section className="bg-white rounded-xl border border-[var(--line)] p-5 space-y-4">
              <h3 className="text-sm font-bold text-[var(--head)]">Activity & Notes</h3>
              <form onSubmit={addNote} className="flex gap-2">
                <input
                  type="text"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Add an internal update or engineer note..."
                  className="flex-1 px-3 py-2 text-xs rounded-lg border border-[var(--line)]"
                />
                <Button type="submit">Add note</Button>
              </form>

              <div className="divide-y divide-[var(--line2)]">
                {(job.activities || []).map((a) => (
                  <div key={a.id} className="py-2.5 text-xs">
                    <div className="flex items-center justify-between text-[var(--muted)]">
                      <span className="font-semibold text-[var(--head)]">{a.actorName}</span>
                      <span className="num">{formatDateTime(a.createdAt)}</span>
                    </div>
                    <div className="text-[var(--ink)] mt-0.5">{a.message}</div>
                  </div>
                ))}
              </div>
            </section>
          </div>

          <div className="space-y-5">
            <section className="bg-white rounded-xl border border-[var(--line)] p-5 space-y-2">
              <h3 className="text-sm font-bold text-[var(--head)]">Client & Site</h3>
              <div className="text-sm font-semibold text-[var(--head)]">{job.client.name}</div>
              <Link to={`/sites/${job.site.id}`} className="block text-xs font-semibold text-[var(--limeInk)] hover:underline">
                {job.site.name}
              </Link>
              {job.site.address && <div className="text-xs text-[var(--muted)]">{job.site.address}</div>}
              {job.site.postcode && <div className="text-xs font-semibold text-[var(--ink)]">{job.site.postcode}</div>}
              {job.site.accessNotes && (
                <div className="mt-2 p-2.5 rounded-lg bg-[var(--soft)] text-xs text-[var(--ink)]">
                  <span className="font-semibold">Access:</span> {job.site.accessNotes}
                </div>
              )}
            </section>

            <section className="bg-white rounded-xl border border-[var(--line)] p-5 space-y-3">
              <h3 className="text-sm font-bold text-[var(--head)]">Assigned Engineers</h3>
              <div className="flex flex-wrap gap-1.5">
                {engineers.map((eng) => {
                  const on = assignedIds.includes(eng.id);
                  return (
                    <button
                      key={eng.id}
                      type="button"
                      disabled={saving}
                      onClick={() => {
                        const next = on
                          ? assignedIds.filter((x) => x !== eng.id)
                          : [...assignedIds, eng.id];
                        patchJob({ engineerIds: next });
                      }}
                      className={`px-2.5 py-1 rounded-lg border text-xs font-medium flex items-center gap-1.5 ${
                        on
                          ? 'bg-[var(--limeSoft)] border-[var(--lime)] text-[var(--limeInk)] font-semibold'
                          : 'bg-white border-[var(--line)] text-[var(--ink)]'
                      }`}
                    >
                      <Avatar initials={eng.code} color={eng.avatarColor} size="sm" />
                      <span>{eng.name}</span>
                    </button>
                  );
                })}
              </div>
            </section>
          </div>
        </div>
      </div>
    </Layout>
  );
}
