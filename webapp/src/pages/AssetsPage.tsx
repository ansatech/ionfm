import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowLeft, Calendar, CalendarPlus, Plus } from 'lucide-react';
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
  model?: string | null;
  serialNumber?: string | null;
  location?: string | null;
  status: string;
  ppmIntervalDays: number;
  lastServiceAt?: string | null;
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
  const [searchParams, setSearchParams] = useSearchParams();
  const [assets, setAssets] = useState<AssetRow[]>([]);
  const [sites, setSites] = useState<SiteOpt[]>([]);
  const [status, setStatus] = useState('ALL');
  const [clientFilter, setClientFilter] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [q, setQ] = useState('');
  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set());
  const [selectedAssetId, setSelectedAssetId] = useState<number | null>(() => {
    const p = Number(searchParams.get('id'));
    return p > 0 ? p : null;
  });
  const [assetTab, setAssetTab] = useState<'details' | 'history'>('details');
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

  useEffect(() => {
    const p = Number(searchParams.get('id'));
    if (p > 0) setSelectedAssetId(p);
  }, [searchParams]);

  const clientOptions = useMemo(() => {
    const map = new Map<string, string>();
    assets.forEach((a) => {
      if (a.site?.client?.name) map.set(a.site.client.name, a.site.client.name);
    });
    return Array.from(map.values()).sort();
  }, [assets]);

  const filtered = useMemo(() => {
    const term = q.trim().toLowerCase();
    return assets.filter((a) => {
      if (clientFilter && a.site?.client?.name !== clientFilter) return false;
      if (categoryFilter && a.category !== categoryFilter) return false;
      if (!term) return true;
      return `${a.name} ${a.assetTag} ${a.category} ${a.site?.name || ''} ${a.site?.client?.name || ''}`
        .toLowerCase()
        .includes(term);
    });
  }, [assets, clientFilter, categoryFilter, q]);

  const counts = useMemo(() => {
    const now = Date.now();
    const in30 = now + 30 * 86400000;
    let overdue = 0;
    let dueSoon = 0;
    let attention = 0;
    for (const a of assets) {
      if (a.status === 'OVERDUE' || (a.nextServiceDue && new Date(a.nextServiceDue).getTime() < now)) overdue++;
      else if (a.status === 'DUE_SOON' || (a.nextServiceDue && new Date(a.nextServiceDue).getTime() <= in30))
        dueSoon++;
      if (a.status === 'FAILED' || a.status === 'ATTENTION') attention++;
    }
    return { all: assets.length, overdue, dueSoon, attention };
  }, [assets]);

  const activeAsset = assets.find((a) => a.id === selectedAssetId) || null;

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
      navigate(`/jobs/${job.jobNumber}`);
    } catch (err) {
      setBanner({ type: 'err', text: err instanceof Error ? err.message : 'Failed to log PPM' });
    }
  }

  function toggleSelect(id: number) {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  return (
    <Layout title="Assets">
      <div className="space-y-4">
        {banner && <AlertBanner type={banner.type} text={banner.text} />}

        {activeAsset ? (
          <div className="space-y-4">
            <section className="ion-card p-6 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    setSelectedAssetId(null);
                    setSearchParams({});
                  }}
                >
                  <ArrowLeft className="w-3.5 h-3.5" /> Back to assets
                </Button>
                <div>
                  <h2 className="m-0 text-[20px] font-extrabold text-[var(--head)]">{activeAsset.name}</h2>
                  <p className="m-0 text-xs text-[var(--muted)]">
                    {activeAsset.category} · {activeAsset.assetTag} · {activeAsset.site.client?.name} /{' '}
                    {activeAsset.site.name}
                  </p>
                </div>
              </div>
              <Button onClick={() => logPpm(activeAsset.id)}>
                <CalendarPlus className="w-4 h-4" /> Log PPM job
              </Button>
            </section>

            <section className="ion-card overflow-hidden">
              <div className="ion-tabs">
                <button
                  type="button"
                  onClick={() => setAssetTab('details')}
                  className={`ion-tab ${assetTab === 'details' ? 'on' : ''}`}
                >
                  Details &amp; service
                </button>
                <button
                  type="button"
                  onClick={() => setAssetTab('history')}
                  className={`ion-tab ${assetTab === 'history' ? 'on' : ''}`}
                >
                  Compliance summary
                </button>
              </div>
              <div className="p-6 space-y-4 text-xs">
                <div
                  className={`ppmb ${
                    activeAsset.nextServiceDue && new Date(activeAsset.nextServiceDue).getTime() < Date.now()
                      ? 'od'
                      : ''
                  }`}
                >
                  <Calendar className="w-[18px] h-[18px] shrink-0" />
                  <div className="flex-1">
                    <b className="block text-[13.5px]">
                      Next service due: {formatDateShort(activeAsset.nextServiceDue)}
                    </b>
                    <span>
                      Interval: every {activeAsset.ppmIntervalDays} days · Status: <b>{activeAsset.status}</b>
                    </span>
                  </div>
                  <Button size="sm" onClick={() => logPpm(activeAsset.id)}>
                    <Plus className="w-3.5 h-3.5" /> Log now
                  </Button>
                </div>

                <div className="grid sm:grid-cols-3 gap-4">
                  <div className="p-4 rounded-[14px] bg-[var(--soft)]">
                    <div className="text-[var(--muted)]">Location</div>
                    <div className="font-bold text-[var(--head)] mt-0.5">{activeAsset.location || '—'}</div>
                  </div>
                  <div className="p-4 rounded-[14px] bg-[var(--soft)]">
                    <div className="text-[var(--muted)]">Make &amp; model</div>
                    <div className="font-bold text-[var(--head)] mt-0.5">
                      {[activeAsset.manufacturer, activeAsset.model].filter(Boolean).join(' ') || '—'}
                    </div>
                  </div>
                  <div className="p-4 rounded-[14px] bg-[var(--soft)]">
                    <div className="text-[var(--muted)]">Serial number</div>
                    <div className="font-bold text-[var(--head)] mt-0.5 num">
                      {activeAsset.serialNumber || '—'}
                    </div>
                  </div>
                </div>
              </div>
            </section>
          </div>
        ) : (
          <>
            <section className="attn">
              <button
                type="button"
                onClick={() => setStatus(status === 'OVERDUE' ? 'ALL' : 'OVERDUE')}
                className={`att red ${status === 'OVERDUE' ? 'on' : ''}`}
              >
                <span className="bar" />
                <span className="n num">{counts.overdue}</span>
                <span className="l">
                  Services overdue
                  <small>Next service date has passed</small>
                </span>
              </button>

              <button
                type="button"
                onClick={() => setStatus(status === 'DUE_SOON' ? 'ALL' : 'DUE_SOON')}
                className={`att amber ${status === 'DUE_SOON' ? 'on' : ''}`}
              >
                <span className="bar" />
                <span className="n num">{counts.dueSoon}</span>
                <span className="l">
                  Due in 30 days
                  <small>Upcoming PPM schedule</small>
                </span>
              </button>

              <button
                type="button"
                onClick={() => setStatus(status === 'COMPLIANT' ? 'ALL' : 'COMPLIANT')}
                className={`att lime ${status === 'COMPLIANT' ? 'on' : ''}`}
              >
                <span className="bar" />
                <span className="n num">{counts.all}</span>
                <span className="l">
                  Total registered
                  <small>All client sites</small>
                </span>
              </button>

              {selectedIds.size > 0 && (
                <div className="px-3.5 py-2 rounded-full bg-[var(--limeSoft)] border border-[var(--limeLine)] text-xs font-bold text-[var(--limeInk)] flex items-center gap-2">
                  <span className="num">{selectedIds.size} selected</span>
                  <button
                    type="button"
                    onClick={() => logPpm(Array.from(selectedIds)[0])}
                    className="underline cursor-pointer"
                  >
                    Log PPM job
                  </button>
                </div>
              )}

              <Button size="md" onClick={() => setOpen(true)} className="ml-auto h-12 px-[22px]">
                <Plus className="w-4 h-4" /> Add asset
              </Button>
            </section>

            <section className="ion-card overflow-hidden">
              <div className="ion-tabs">
                {(
                  [
                    ['ALL', 'All assets', null, counts.all],
                    ['OVERDUE', 'Overdue', '#D64545', counts.overdue],
                    ['DUE_SOON', 'Due in 30 days', '#E39B2D', counts.dueSoon],
                    ['COMPLIANT', 'Compliant', '#2E9A5B', counts.all - counts.overdue],
                  ] as const
                ).map(([k, l, c, cnt]) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => setStatus(k)}
                    className={`ion-tab ${status === k ? 'on' : ''}`}
                  >
                    {c && <span className="sd" style={{ background: c }} />}
                    <span>{l}</span>
                    <span className="c num">{cnt}</span>
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-2.5 px-5 py-3.5 border-b border-[var(--line2)]">
                <select
                  value={clientFilter}
                  onChange={(e) => setClientFilter(e.target.value)}
                  className="h-10 px-3 rounded-[12px] border border-[var(--line)] bg-white text-[13px] font-semibold"
                >
                  <option value="">All clients</option>
                  {clientOptions.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
                <select
                  value={categoryFilter}
                  onChange={(e) => setCategoryFilter(e.target.value)}
                  className="h-10 px-3 rounded-[12px] border border-[var(--line)] bg-white text-[13px] font-semibold"
                >
                  <option value="">All categories</option>
                  {CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
                <div className="ml-auto">
                  <SearchInput value={q} onChange={setQ} placeholder="Search assets..." className="w-64" />
                </div>
              </div>

              {loading ? (
                <div className="p-8 text-center text-xs text-[var(--muted)]">Loading assets...</div>
              ) : filtered.length === 0 ? (
                <EmptyState
                  message="No assets registered"
                  sub="Add site assets to track PPM compliance and auto-log service jobs."
                />
              ) : (
                <div className="overflow-x-auto">
                  <table className="ion-table text-[13px]">
                    <thead>
                      <tr>
                        <th className="w-10" />
                        <th>Asset</th>
                        <th>Type</th>
                        <th>Client &amp; site</th>
                        <th>Next service</th>
                        <th>Status</th>
                        <th className="text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filtered.map((a) => {
                        const over = a.nextServiceDue && new Date(a.nextServiceDue).getTime() < Date.now();
                        return (
                          <tr
                            key={a.id}
                            onClick={() => setSelectedAssetId(a.id)}
                            className="cursor-pointer"
                          >
                            <td onClick={(e) => e.stopPropagation()}>
                              <input
                                type="checkbox"
                                checked={selectedIds.has(a.id)}
                                onChange={() => toggleSelect(a.id)}
                                className="rounded accent-[var(--limeDeep)] cursor-pointer"
                              />
                            </td>
                            <td>
                              <b className="text-[var(--head)]">{a.name}</b>
                              <div className="text-[11.5px] text-[var(--muted)] num">{a.assetTag}</div>
                            </td>
                            <td>{a.category}</td>
                            <td>
                              <b className="text-[var(--head)]">{a.site.name}</b>
                              <div className="text-[11.5px] text-[var(--muted)]">{a.site.client?.name}</div>
                            </td>
                            <td className={`num ${over ? 'text-[var(--redInk)] font-bold' : ''}`}>
                              {formatDateShort(a.nextServiceDue)}
                              <div className="text-[11px] text-[var(--muted)]">
                                {over ? 'Overdue' : `Every ${a.ppmIntervalDays}d`}
                              </div>
                            </td>
                            <td>
                              <span
                                className={`px-2.5 py-1 rounded-full text-[11.5px] font-bold ${
                                  over || a.status === 'OVERDUE'
                                    ? 'bg-[var(--redSoft)] text-[var(--redInk)]'
                                    : 'bg-[var(--limeSoft)] text-[var(--limeInk)]'
                                }`}
                              >
                                {a.status}
                              </span>
                            </td>
                            <td className="text-right" onClick={(e) => e.stopPropagation()}>
                              <Button variant="secondary" size="sm" onClick={() => logPpm(a.id)}>
                                <CalendarPlus className="w-3.5 h-3.5" /> Log PPM
                              </Button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          </>
        )}
      </div>

      <Modal open={open} title="Register Site Asset" onClose={() => setOpen(false)}>
        <form onSubmit={createAsset} className="space-y-3 text-xs">
          <div>
            <label className="block font-bold text-[var(--head)] mb-1">Site</label>
            <select
              required
              value={form.siteId}
              onChange={(e) => setForm({ ...form, siteId: e.target.value })}
              className="w-full h-10 px-3 rounded-[12px] border border-[var(--line)] bg-white"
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
              <label className="block font-bold text-[var(--head)] mb-1">Asset Tag</label>
              <input
                required
                value={form.assetTag}
                onChange={(e) => setForm({ ...form, assetTag: e.target.value })}
                className="w-full h-10 px-3 rounded-[12px] border border-[var(--line)]"
                placeholder="FA-PANEL-01"
              />
            </div>
            <div>
              <label className="block font-bold text-[var(--head)] mb-1">PPM Interval (days)</label>
              <input
                type="number"
                value={form.ppmIntervalDays}
                onChange={(e) => setForm({ ...form, ppmIntervalDays: Number(e.target.value) || 180 })}
                className="w-full h-10 px-3 rounded-[12px] border border-[var(--line)]"
              />
            </div>
          </div>
          <div>
            <label className="block font-bold text-[var(--head)] mb-1">Asset Name</label>
            <input
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className="w-full h-10 px-3 rounded-[12px] border border-[var(--line)]"
              placeholder="Kentec Syncro AS Fire Panel"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-bold text-[var(--head)] mb-1">Category</label>
              <select
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
                className="w-full h-10 px-3 rounded-[12px] border border-[var(--line)] bg-white"
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-bold text-[var(--head)] mb-1">Location</label>
              <input
                value={form.location}
                onChange={(e) => setForm({ ...form, location: e.target.value })}
                className="w-full h-10 px-3 rounded-[12px] border border-[var(--line)]"
                placeholder="Ground Floor Reception"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={busy}>
              {busy ? 'Saving...' : 'Save Asset'}
            </Button>
          </div>
        </form>
      </Modal>
    </Layout>
  );
}
