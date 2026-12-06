import React, { useEffect, useState } from 'react';
import { Plus, Printer } from 'lucide-react';
import { Layout } from '../components/Layout';
import { AlertBanner, Button, EmptyState, Modal, SearchInput } from '../components/ui';
import { api } from '../lib/api';
import { formatDateShort } from '../lib/constants';

interface FormRow {
  id: number;
  certNumber: string;
  formType: string;
  engineer: string;
  status: string;
  notes?: string | null;
  issuedAt: string;
  expiresAt?: string | null;
  site: { id: number; name: string; client: { name: string } };
  job?: { id: number; jobNumber: number; name: string } | null;
}

const FORM_TYPES = [
  'BS 5839-1 Fire Alarm Inspection',
  'BS 5266-1 Emergency Lighting',
  'BS 5306 Fire Extinguisher Service',
  'PAT Testing Certificate',
  'EICR Electrical Inspection',
];

export function FormsPage() {
  const [forms, setForms] = useState<FormRow[]>([]);
  const [sites, setSites] = useState<{ id: number; name: string }[]>([]);
  const [q, setQ] = useState('');
  const [loading, setLoading] = useState(true);
  const [banner, setBanner] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [open, setOpen] = useState(false);
  const [viewForm, setViewForm] = useState<FormRow | null>(null);
  const [formType, setFormType] = useState(FORM_TYPES[0]);
  const [siteId, setSiteId] = useState('');
  const [status, setStatus] = useState('PASSED');
  const [notes, setNotes] = useState('');
  const [busy, setBusy] = useState(false);

  async function load(nextQ = q) {
    setLoading(true);
    try {
      const qs = nextQ.trim() ? `?q=${encodeURIComponent(nextQ.trim())}` : '';
      const [fRes, sRes] = await Promise.all([
        api<FormRow[]>(`/forms${qs}`),
        api<{ id: number; name: string }[]>('/sites'),
      ]);
      setForms(fRes);
      setSites(sRes);
    } catch (err) {
      setBanner({ type: 'err', text: err instanceof Error ? err.message : 'Failed to load forms' });
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function createForm(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setBanner(null);
    try {
      await api('/forms', {
        method: 'POST',
        body: JSON.stringify({ formType, siteId: Number(siteId), status, notes }),
      });
      setOpen(false);
      setNotes('');
      setBanner({ type: 'ok', text: 'Compliance certificate issued' });
      await load();
    } catch (err) {
      setBanner({ type: 'err', text: err instanceof Error ? err.message : 'Failed to issue certificate' });
    } finally {
      setBusy(false);
    }
  }

  return (
    <Layout title="Compliance Forms & Certificates">
      <div className="space-y-4">
        {banner && <AlertBanner type={banner.type} text={banner.text} />}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <SearchInput value={q} onChange={setQ} placeholder="Search cert#, type, site..." />
            <Button variant="secondary" onClick={() => load(q)}>Search</Button>
          </div>
          <Button onClick={() => setOpen(true)}>
            <Plus className="w-3.5 h-3.5" />
            <span>Issue Certificate</span>
          </Button>
        </div>

        <div className="bg-white rounded-xl border border-[var(--line)] overflow-hidden">
          {loading ? (
            <div className="p-8 text-center text-xs text-[var(--muted)]">Loading certificates...</div>
          ) : forms.length === 0 ? (
            <EmptyState message="No compliance certificates yet" sub="Issue Fire Alarm, Emergency Lighting, or Electrical certificates." />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[var(--soft)] text-[var(--muted)] uppercase text-[11px] border-b border-[var(--line2)]">
                  <tr>
                    <th className="px-4 py-3">Cert #</th>
                    <th className="px-4 py-3">Form Type</th>
                    <th className="px-4 py-3">Site & Client</th>
                    <th className="px-4 py-3">Engineer</th>
                    <th className="px-4 py-3">Expires</th>
                    <th className="px-4 py-3">Result</th>
                    <th className="px-4 py-3 text-right">Certificate</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--line2)]">
                  {forms.map((f) => (
                    <tr key={f.id} className="hover:bg-[var(--soft)]/60">
                      <td className="px-4 py-3 font-bold text-[var(--head)]">{f.certNumber}</td>
                      <td className="px-4 py-3 font-semibold text-[var(--head)]">{f.formType}</td>
                      <td className="px-4 py-3">
                        <div>{f.site.name}</div>
                        <div className="text-[11px] text-[var(--muted)]">{f.site.client?.name}</div>
                      </td>
                      <td className="px-4 py-3">{f.engineer}</td>
                      <td className="px-4 py-3 text-[var(--muted)]">{formatDateShort(f.expiresAt)}</td>
                      <td className="px-4 py-3">
                        <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-[#E3F4EA] text-[#1C6B3D]">
                          {f.status}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <Button variant="secondary" onClick={() => setViewForm(f)}>View</Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      <Modal open={open} title="Issue Compliance Certificate" onClose={() => setOpen(false)}>
        <form onSubmit={createForm} className="space-y-3 text-xs">
          <div>
            <label className="block font-semibold text-[var(--head)] mb-1">Form Template</label>
            <select
              value={formType}
              onChange={(e) => setFormType(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-[var(--line)] bg-white"
            >
              {FORM_TYPES.map((t) => (
                <option key={t} value={t}>{t}</option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-[var(--head)] mb-1">Site</label>
              <select
                required
                value={siteId}
                onChange={(e) => setSiteId(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-[var(--line)] bg-white"
              >
                <option value="">Select site...</option>
                {sites.map((s) => (
                  <option key={s.id} value={s.id}>{s.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-semibold text-[var(--head)] mb-1">Result</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-[var(--line)] bg-white"
              >
                <option value="PASSED">PASSED</option>
                <option value="ADVISORY">ADVISORY</option>
                <option value="FAILED">FAILED</option>
              </select>
            </div>
          </div>
          <div>
            <label className="block font-semibold text-[var(--head)] mb-1">Inspection Notes</label>
            <textarea
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-[var(--line)]"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setOpen(false)}>Cancel</Button>
            <Button type="submit" disabled={busy}>{busy ? 'Issuing...' : 'Issue Certificate'}</Button>
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(viewForm)}
        title={viewForm ? `${viewForm.certNumber} · ${viewForm.formType}` : 'Certificate'}
        onClose={() => setViewForm(null)}
      >
        {viewForm && (
          <div className="space-y-3 text-xs">
            <div className="p-3 rounded-lg bg-[var(--soft)] space-y-1">
              <div><span className="font-semibold">Site:</span> {viewForm.site.name} ({viewForm.site.client?.name})</div>
              <div><span className="font-semibold">Engineer:</span> {viewForm.engineer}</div>
              <div><span className="font-semibold">Issued:</span> {formatDateShort(viewForm.issuedAt)} · <span className="font-semibold">Expires:</span> {formatDateShort(viewForm.expiresAt)}</div>
              <div><span className="font-semibold">Result:</span> {viewForm.status}</div>
            </div>
            {viewForm.notes && (
              <div className="p-3 rounded-lg border border-[var(--line)] whitespace-pre-wrap">{viewForm.notes}</div>
            )}
            <div className="flex justify-end gap-2">
              <Button variant="secondary" onClick={() => window.print()}>
                <Printer className="w-3.5 h-3.5" />
                <span>Print</span>
              </Button>
              <Button onClick={() => setViewForm(null)}>Close</Button>
            </div>
          </div>
        )}
      </Modal>
    </Layout>
  );
}
