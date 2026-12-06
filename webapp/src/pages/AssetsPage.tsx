import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CalendarPlus, Plus } from 'lucide-react';
import { Layout } from '../components/Layout';
import { AlertBanner, Button, EmptyState, Modal, SearchInput } from '../components/ui';
import { api } from '../lib/api';
import { CATEGORIES, formatDateShort } from '../lib/constants';

interface AssetRow {
  id: number;
  assetTag: string;
  name: string;
  category: string;
  manufacturer?: string | null;
  location?: string | null;
  status: string;
  ppmIntervalDays: number;
  nextServiceDue?: string | null;
  site: { id: number; name: string; client: { id: number; name: string } };
}

interface SiteOpt {
  id: number;
  name: string;
  client?: { name: string };
}

export function AssetsPage() {
  const navigate = useNavigate();
  const [assets, setAssets] = useState<AssetRow[]>([]);
  const [sites, setSites] = useState<SiteOpt[]>([]);
  const [status, setStatus] = useState('ALL');
  const [q, setQ] = useState('');
  const [loading, setLoading] = useState(true);
  const [banner, setBanner] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({
    siteId: '',
    assetTag: '',
    name: '',
    category: CATEGORIES[0],
    location: '',
    ppmIntervalDays: 180,
  });
  const [busy, setBusy] = useState(false);

  async function load(nextStatus = status, nextQ = q) {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (nextStatus !== 'ALL') params.set('status', nextStatus);
      if (nextQ.trim()) params.set('q', nextQ.trim());
      const [aRes, sRes] = await Promise.all([
        api<AssetRow[]>(`/assets?${params.toString()}`),
        api<SiteOpt[]>('/sites'),
      ]);
      setAssets(aRes);
      setSites(sRes);
    } catch (err) {
      setBanner({ type: 'err', text: err instanceof Error ? err.message : 'Failed to load assets' });
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load(status, q);
  }, [status]);

  async function createAsset(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setBanner(null);
    try {
      await api('/assets', {
        method: 'POST',
        body: JSON.stringify({ ...form, siteId: Number(form.siteId) }),
      });
      setOpen(false);
      setForm({ siteId: '', assetTag: '', name: '', category: CATEGORIES[0], location: '', ppmIntervalDays: 180 });
      setBanner({ type: 'ok', text: 'Asset registered' });
      await load();
    } catch (err) {
      setBanner({ type: 'err', text: err instanceof Error ? err.message : 'Failed to create asset' });
    } finally {
      setBusy(false);
    }
  }

  async function logPpm(id: number) {
    try {
      const job = await api<{ id: number; jobNumber: number }>(`/assets/${id}/log-ppm`, { method: 'POST' });
      setBanner({ type: 'ok', text: `Logged PPM Job #${job.jobNumber}` });
      navigate(`/jobs/${job.id}`);
    } catch (err) {
      setBanner({ type: 'err', text: err instanceof Error ? err.message : 'Failed to log PPM' });
    }
  }

  return (
    <Layout title="Assets & PPM">
      <div className="space-y-4">
        {banner && <AlertBanner type={banner.type} text={banner.text} />}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1.5">
            {['ALL', 'COMPLIANT', 'DUE_SOON', 'OVERDUE'].map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setStatus(s)}
                className={`px-3 py-1.5 rounded-full text-xs font-semibold border ${
                  status === s
                    ? 'bg-[var(--limeSoft)] border-[var(--lime)] text-[var(--limeInk)]'
                    : 'bg-white border-[var(--line)] text-[var(--ink)]'
                }`}
              >
                {s.replace('_', ' ')}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-2">
            <SearchInput value={q} onChange={setQ} placeholder="Search tag, asset, site..." />
            <Button variant="secondary" onClick={() => load(status, q)}>Search</Button>
            <Button onClick={() => setOpen(true)}>
              <Plus className="w-3.5 h-3.5" />
              <span>Add Asset</span>
            </Button>
          </div>
        </div>

        <div className="bg-white rounded-xl border border-[var(--line)] overflow-hidden">
          {loading ? (
            <div className="p-8 text-center text-xs text-[var(--muted)]">Loading assets...</div>
          ) : assets.length === 0 ? (
            <EmptyState message="No assets registered" sub="Add site assets to track PPM compliance and auto-log service jobs." />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[var(--soft)] text-[var(--muted)] uppercase text-[11px] border-b border-[var(--line2)]">
                  <tr>
                    <th className="px-4 py-3">Tag</th>
                    <th className="px-4 py-3">Asset & Category</th>
                    <th className="px-4 py-3">Site / Client</th>
                    <th className="px-4 py-3">Next PPM</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--line2)]">
                  {assets.map((a) => (
                    <tr key={a.id} className="hover:bg-[var(--soft)]/60">
                      <td className="px-4 py-3 font-bold text-[var(--head)]">{a.assetTag}</td>
                      <td className="px-4 py-3">
                        <div className="font-semibold text-[var(--head)]">{a.name}</div>
                        <div className="text-[11px] text-[var(--muted)]">
                          {a.category} {a.location ? `· ${a.location}` : ''}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="text-[var(--head)]">{a.site.name}</div>
                        <div className="text-[11px] text-[var(--muted)]">{a.site.client?.name}</div>
                      </td>
                      <td className="px-4 py-3 text-[var(--muted)]">{formatDateShort(a.nextServiceDue)}</td>
                      <td className="px-4 py-3">
                        <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-[var(--soft)] text-[var(--head)]">
                          {a.status}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <Button variant="secondary" onClick={() => logPpm(a.id)}>
                          <CalendarPlus className="w-3.5 h-3.5" />
                          <span>Log PPM Job</span>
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

      <Modal open={open} title="Register Site Asset" onClose={() => setOpen(false)}>
        <form onSubmit={createAsset} className="space-y-3 text-xs">
          <div>
            <label className="block font-semibold text-[var(--head)] mb-1">Site</label>
            <select
              required
              value={form.siteId}
              onChange={(e) => setForm({ ...form, siteId: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-[var(--line)] bg-white"
            >
              <option value="">Select site...</option>
              {sites.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} {s.client?.name ? `(${s.client.name})` : ''}
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-[var(--head)] mb-1">Asset Tag</label>
              <input
                required
                value={form.assetTag}
                onChange={(e) => setForm({ ...form, assetTag: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-[var(--line)]"
                placeholder="FA-PANEL-01"
              />
            </div>
            <div>
              <label className="block font-semibold text-[var(--head)] mb-1">PPM Interval (days)</label>
              <input
                type="number"
                value={form.ppmIntervalDays}
                onChange={(e) => setForm({ ...form, ppmIntervalDays: Number(e.target.value) || 180 })}
                className="w-full px-3 py-2 rounded-lg border border-[var(--line)]"
              />
            </div>
          </div>
          <div>
            <label className="block font-semibold text-[var(--head)] mb-1">Asset Name</label>
            <input
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-[var(--line)]"
              placeholder="Kentec Syncro AS Fire Panel"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-[var(--head)] mb-1">Category</label>
              <select
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-[var(--line)] bg-white"
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-semibold text-[var(--head)] mb-1">Location</label>
              <input
                value={form.location}
                onChange={(e) => setForm({ ...form, location: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-[var(--line)]"
                placeholder="Ground Floor Reception"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setOpen(false)}>Cancel</Button>
            <Button type="submit" disabled={busy}>{busy ? 'Saving...' : 'Save Asset'}</Button>
          </div>
        </form>
      </Modal>
    </Layout>
  );
}
