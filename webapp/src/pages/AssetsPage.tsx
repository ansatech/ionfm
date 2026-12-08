import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { AlertTriangle, Check, ChevronLeft, ChevronRight, Calendar, Download, Edit3, Eye, FileText, Plus, Printer, QrCode, Search, ShieldCheck, X } from 'lucide-react';
import { Layout } from '../components/Layout';
import { AlertBanner, Button, Dropdown, EmptyState, Modal, SearchInput, StatusBadge } from '../components/ui';
import { api } from '../lib/api';
import { CATEGORIES, formatDateShort, type JobStatus } from '../lib/constants';
import { exportToCsv } from '../lib/csv';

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
  condition?: string | null;
  warrantyUntil?: string | null;
  installDate?: string | null;
  ppmIntervalDays: number;
  lastServiceAt?: string | null;
  nextServiceDue?: string | null;
  site: { id: number; name: string; client: { id: number; name: string } };
  jobAssets?: {
    id: number;
    formStatus: string;
    notes?: string | null;
    completedAt?: string | null;
    assignedEngineer?: { id: number; name: string } | null;
    job: { id: number; jobNumber: number; name: string; status: JobStatus; createdAt: string };
  }[];
}

interface ClientOpt {
  id: number;
  name: string;
}

interface SiteOpt {
  id: number;
  clientId: number;
  name: string;
  client?: { id: number; name: string };
}

const CONDITION_META: Record<string, { label: string; bg: string; ink: string; dot: string }> = {
  Good: { label: 'Good', bg: '#E3F4EA', ink: '#1C6B3D', dot: '#2E9A5B' },
  Fair: { label: 'Fair', bg: '#FFF2DD', ink: '#8A5208', dot: '#E39B2D' },
  Poor: { label: 'Poor', bg: '#FDE9E4', ink: '#A8442E', dot: '#E07A62' },
  Replace: { label: 'Replace', bg: '#FCEBEA', ink: '#A92F2F', dot: '#D64545' },
};

const FREQ_OPTS = [
  { value: '30', label: 'Monthly' },
  { value: '90', label: '3-monthly' },
  { value: '180', label: '6-monthly' },
  { value: '365', label: 'Annual' },
];

export function AssetsPage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const [assets, setAssets] = useState<AssetRow[]>([]);
  const [clients, setClients] = useState<ClientOpt[]>([]);
  const [sites, setSites] = useState<SiteOpt[]>([]);
  const [status, setStatus] = useState('ALL');
  const [clientFilter, setClientFilter] = useState('');
  const [siteFilter, setSiteFilter] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [condFilter, setCondFilter] = useState('');
  const [q, setQ] = useState('');
  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set());
  const [selectedAssetId, setSelectedAssetId] = useState<number | null>(() => {
    const p = Number(searchParams.get('id'));
    return p > 0 ? p : null;
  });
  const [assetDetail, setAssetDetail] = useState<AssetRow | null>(null);
  const [assetDocs, setAssetDocs] = useState<{ id: number; title: string; category: string; mimeType?: string | null; dataUrl: string; engineerVisible: boolean; uploadedBy?: string | null; createdAt: string }[]>([]);
  const [jobSearch, setJobSearch] = useState('');
  const [shPage, setShPage] = useState(0);
  const [jbPage, setJbPage] = useState(0);
  const assetDocRef = useRef<HTMLInputElement>(null);
  const assetPhotoRef = useRef<HTMLInputElement>(null);
  const [loading, setLoading] = useState(true);
  const [banner, setBanner] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const [open, setOpen] = useState(false);
  const [editingAsset, setEditingAsset] = useState(false);
  const [editForm, setEditForm] = useState({
    name: '',
    assetTag: '',
    category: CATEGORIES[0],
    location: '',
    manufacturer: '',
    model: '',
    ppmIntervalDays: '180',
    condition: 'Good',
    installDate: '',
    warrantyUntil: '',
    replacementDue: '',
    serialNumber: '',
  });
  const [photoPreview, setPhotoPreview] = useState('');
  const photoRef = useRef<HTMLInputElement>(null);
  const [form, setForm] = useState({
    clientId: '',
    siteId: '',
    assetTag: '',
    name: '',
    category: CATEGORIES[0],
    location: '',
    manufacturer: '',
    model: '',
    description: '',
    condition: 'Good',
    ppmIntervalDays: '180',
    lastServiceAt: '',
    nextServiceDue: '',
    installDate: '',
    warrantyUntil: '',
    replacementDue: '',
  });
  const [busy, setBusy] = useState(false);

  async function load(nextStatus = status, nextQ = q) {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (nextStatus !== 'ALL' && nextStatus !== 'FAILED' && nextStatus !== 'REPLACEMENT') {
        params.set('status', nextStatus);
      }
      if (nextQ.trim()) params.set('q', nextQ.trim());
      const [aRes, cRes, sRes] = await Promise.all([
        api<AssetRow[]>(`/assets?${params.toString()}`),
        api<ClientOpt[]>('/clients'),
        api<SiteOpt[]>('/sites'),
      ]);
      setAssets(aRes);
      setClients(cRes);
      setSites(sRes);
    } catch (err) {
      setBanner({ type: 'err', text: err instanceof Error ? err.message : 'Failed to load assets' });
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load(status, q);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status]);

  useEffect(() => {
    const p = Number(searchParams.get('id'));
    if (p > 0) setSelectedAssetId(p);
  }, [searchParams]);

  useEffect(() => {
    if (!selectedAssetId) {
      setAssetDetail(null);
      setAssetDocs([]);
      return;
    }
    setEditingAsset(false);
    setShPage(0);
    setJbPage(0);
    setJobSearch('');
    api<AssetRow>(`/assets/${selectedAssetId}`).then(setAssetDetail).catch(() => {});
    api<typeof assetDocs>(`/records/asset/${selectedAssetId}/documents`).then(setAssetDocs).catch(() => setAssetDocs([]));
  }, [selectedAssetId]);

  const counts = useMemo(() => {
    const now = Date.now();
    const in30 = now + 30 * 86400000;
    let overdue = 0;
    let dueSoon = 0;
    let failed = 0;
    let replacement = 0;
    for (const a of assets) {
      if (a.status === 'OVERDUE' || (a.nextServiceDue && new Date(a.nextServiceDue).getTime() < now)) overdue++;
      else if (a.status === 'DUE_SOON' || (a.nextServiceDue && new Date(a.nextServiceDue).getTime() <= in30))
        dueSoon++;
      if (a.status === 'FAILED' || a.status === 'REMEDIAL' || a.status === 'ATTENTION') failed++;
      if (a.condition === 'Replace') replacement++;
    }
    return { all: assets.length, overdue, dueSoon, failed, replacement };
  }, [assets]);

  const filtered = useMemo(() => {
    const term = q.trim().toLowerCase();
    return assets.filter((a) => {
      if (status === 'FAILED' && !['FAILED', 'REMEDIAL', 'ATTENTION'].includes(a.status)) return false;
      if (status === 'REPLACEMENT' && a.condition !== 'Replace') return false;
      if (clientFilter && String(a.site?.client?.id) !== clientFilter) return false;
      if (siteFilter && String(a.site?.id) !== siteFilter) return false;
      if (categoryFilter && a.category !== categoryFilter) return false;
      if (condFilter && (a.condition || 'Good') !== condFilter) return false;
      if (!term) return true;
      return `${a.name} ${a.assetTag} ${a.category} ${a.manufacturer || ''} ${a.model || ''} ${a.site?.name || ''} ${a.site?.client?.name || ''}`
        .toLowerCase()
        .includes(term);
    });
  }, [assets, status, clientFilter, siteFilter, categoryFilter, condFilter, q]);

  const activeAsset = assetDetail && assetDetail.id === selectedAssetId ? assetDetail : assets.find((a) => a.id === selectedAssetId) || null;

  function openAddModal() {
    setPhotoPreview('');
    setForm({
      clientId: '',
      siteId: '',
      assetTag: `A${900 + assets.length + 1}`,
      name: '',
      category: CATEGORIES[0],
      location: '',
      manufacturer: '',
      model: '',
      description: '',
      condition: 'Good',
      ppmIntervalDays: '180',
      lastServiceAt: '',
      nextServiceDue: '',
      installDate: '',
      warrantyUntil: '',
      replacementDue: '',
    });
    setOpen(true);
  }

  async function createAsset(e: React.FormEvent) {
    e.preventDefault();
    if (!form.siteId) {
      setBanner({ type: 'err', text: 'Choose a client and site' });
      return;
    }
    setBusy(true);
    setBanner(null);
    try {
      await api('/assets', {
        method: 'POST',
        body: JSON.stringify({
          siteId: Number(form.siteId),
          assetTag: form.assetTag.trim() || `A${Date.now()}`,
          name: form.name.trim(),
          category: form.category,
          manufacturer: form.manufacturer.trim() || undefined,
          model: form.model.trim() || undefined,
          location: form.location.trim() || undefined,
          condition: form.condition,
          ppmIntervalDays: Number(form.ppmIntervalDays) || 180,
          lastServiceAt: form.lastServiceAt ? new Date(form.lastServiceAt).toISOString() : undefined,
          nextServiceDue: form.nextServiceDue ? new Date(form.nextServiceDue).toISOString() : undefined,
          installDate: form.installDate ? new Date(form.installDate).toISOString() : undefined,
          warrantyUntil: form.warrantyUntil ? new Date(form.warrantyUntil).toISOString() : undefined,
        }),
      });
      setOpen(false);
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

  const siteOptsForClient = sites.filter((s) => !clientFilter || s.clientId === Number(clientFilter));
  const modalSites = sites.filter((s) => !form.clientId || s.clientId === Number(form.clientId));

  return (
    <Layout title="Assets">
      <div className="space-y-4">
        {banner && <AlertBanner type={banner.type} text={banner.text} />}

        {activeAsset ? (() => {
          const overMs = activeAsset.nextServiceDue ? Date.now() - new Date(activeAsset.nextServiceDue).getTime() : 0;
          const overDays = overMs > 0 ? Math.floor(overMs / 86400000) : 0;
          const cond = CONDITION_META[activeAsset.condition || 'Good'] || CONDITION_META.Good;
          const freqLabel =
            activeAsset.ppmIntervalDays <= 31
              ? 'Monthly'
              : activeAsset.ppmIntervalDays <= 95
                ? 'Quarterly'
                : activeAsset.ppmIntervalDays <= 185
                  ? '6-monthly'
                  : 'Annual';
          return (
          <div className="space-y-4">
            <button
              type="button"
              onClick={() => {
                setSelectedAssetId(null);
                setSearchParams({});
              }}
              className="text-xs font-bold text-[var(--limeInk)] hover:underline cursor-pointer"
            >
              ‹ All assets
            </button>

            {/* Header card */}
            <section className="ion-card p-5 flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-4 min-w-0">
                <span className="w-16 h-16 rounded-[14px] bg-[#64695D] text-white/85 flex items-center justify-center shrink-0 text-sm font-extrabold">
                  {activeAsset.category.slice(0, 2).toUpperCase()}
                </span>
                <div className="min-w-0 space-y-1">
                  <div className="text-[12px] text-[var(--muted)] font-semibold">
                    {activeAsset.site.client?.name} · {activeAsset.site.name}
                  </div>
                  <h2 className="m-0 text-[22px] font-extrabold text-[var(--head)] tracking-[-0.3px] leading-tight">
                    {activeAsset.name}
                  </h2>
                  <div className="flex flex-wrap items-center gap-2 text-xs pt-0.5">
                    <span className="px-2 py-0.5 rounded-md bg-[var(--soft)] border border-[var(--line2)] font-bold text-[var(--head)] num">
                      {activeAsset.assetTag}
                    </span>
                    <span className="text-[var(--muted)]">
                      {[activeAsset.category, activeAsset.location].filter(Boolean).join(', ')}
                    </span>
                    <span
                      className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11.5px] font-bold"
                      style={{ background: cond.bg, color: cond.ink }}
                    >
                      <i className="w-1.5 h-1.5 rounded-full" style={{ background: cond.dot }} />
                      {cond.label}
                    </span>
                    {overDays > 0 && (
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[var(--redSoft)] text-[var(--redInk)] text-[11.5px] font-bold">
                        <AlertTriangle className="w-3 h-3" />
                        {overDays} days overdue
                      </span>
                    )}
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {editingAsset ? (
                  <>
                    <button type="button" onClick={() => setEditingAsset(false)} className="ion-btn ion-btn-sm h-10 px-4">
                      Cancel
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={async () => {
                        setBusy(true);
                        try {
                          await api(`/assets/${activeAsset.id}`, {
                            method: 'PATCH',
                            body: JSON.stringify({
                              name: editForm.name.trim() || activeAsset.name,
                              assetTag: editForm.assetTag.trim() || activeAsset.assetTag,
                              category: editForm.category,
                              location: editForm.location.trim() || null,
                              manufacturer: editForm.manufacturer.trim() || null,
                              model: editForm.model.trim() || null,
                              ppmIntervalDays: Number(editForm.ppmIntervalDays) || 180,
                              condition: editForm.condition,
                              installDate: editForm.installDate ? new Date(editForm.installDate).toISOString() : null,
                              warrantyUntil: editForm.warrantyUntil ? new Date(editForm.warrantyUntil).toISOString() : null,
                              serialNumber: editForm.serialNumber.trim() || null,
                            }),
                          });
                          const fresh = await api<AssetRow>(`/assets/${activeAsset.id}`);
                          setAssetDetail(fresh);
                          setEditingAsset(false);
                          setBanner({ type: 'ok', text: 'Asset updated' });
                          await load();
                        } catch (err) {
                          setBanner({ type: 'err', text: err instanceof Error ? err.message : 'Failed to save asset' });
                        } finally {
                          setBusy(false);
                        }
                      }}
                      className="ion-btn ion-btn-go ion-btn-sm h-10 px-4"
                    >
                      <Check className="w-4 h-4" />
                      <span>{busy ? 'Saving…' : 'Save'}</span>
                    </button>
                  </>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        setEditForm({
                          name: activeAsset.name,
                          assetTag: activeAsset.assetTag,
                          category: activeAsset.category,
                          location: activeAsset.location || '',
                          manufacturer: activeAsset.manufacturer || '',
                          model: activeAsset.model || '',
                          ppmIntervalDays: String(activeAsset.ppmIntervalDays || 180),
                          condition: activeAsset.condition || 'Good',
                          installDate: activeAsset.installDate ? activeAsset.installDate.slice(0, 10) : '',
                          warrantyUntil: activeAsset.warrantyUntil ? activeAsset.warrantyUntil.slice(0, 10) : '',
                          replacementDue: activeAsset.warrantyUntil ? activeAsset.warrantyUntil.slice(0, 10) : '',
                          serialNumber: activeAsset.serialNumber || '',
                        });
                        setEditingAsset(true);
                      }}
                      className="ion-btn ion-btn-sm h-10 px-4"
                    >
                      <Edit3 className="w-3.5 h-3.5 text-[var(--muted)]" />
                      <span>Edit</span>
                    </button>
                    <button type="button" onClick={() => navigate('/quotes?new=1')} className="ion-btn ion-btn-sm h-10 px-4">
                      <FileText className="w-3.5 h-3.5 text-[var(--muted)]" />
                      <span>Create quote</span>
                    </button>
                    <button type="button" onClick={() => logPpm(activeAsset.id)} className="ion-btn ion-btn-go ion-btn-sm h-10 px-4">
                      <Plus className="w-4 h-4" />
                      <span>Create job</span>
                    </button>
                  </>
                )}
              </div>
            </section>

            {/* Details + QR Card (or Edit details card) */}
            {editingAsset ? (
              <section className="ion-card p-6 space-y-4 border-2 border-[var(--lime)]">
                <div>
                  <h3 className="m-0 text-[18px] font-bold text-[var(--head)]">Edit details</h3>
                  <p className="m-0 mt-0.5 text-xs text-[var(--muted)]">Changes save to the asset everywhere it&apos;s used.</p>
                </div>

                <div className="grid sm:grid-cols-3 gap-4 text-xs">
                  <div className="space-y-1">
                    <label className="block font-bold text-[var(--head)]">Name</label>
                    <input
                      value={editForm.name}
                      onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                      className="w-full h-[42px] px-3 rounded-[12px] border border-[var(--line)] text-[13.5px]"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="block font-bold text-[var(--head)]">Asset number</label>
                    <input
                      value={editForm.assetTag}
                      onChange={(e) => setEditForm({ ...editForm, assetTag: e.target.value })}
                      className="w-full h-[42px] px-3 rounded-[12px] border border-[var(--line)] text-[13.5px] num"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="block font-bold text-[var(--head)]">Asset type</label>
                    <Dropdown
                      value={editForm.category}
                      options={CATEGORIES.map((c) => ({ value: c, label: c }))}
                      onChange={(val) => setEditForm({ ...editForm, category: val })}
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="block font-bold text-[var(--head)]">Location</label>
                    <input
                      value={editForm.location}
                      onChange={(e) => setEditForm({ ...editForm, location: e.target.value })}
                      className="w-full h-[42px] px-3 rounded-[12px] border border-[var(--line)] text-[13.5px]"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="block font-bold text-[var(--head)]">Manufacturer</label>
                    <input
                      value={editForm.manufacturer}
                      onChange={(e) => setEditForm({ ...editForm, manufacturer: e.target.value })}
                      className="w-full h-[42px] px-3 rounded-[12px] border border-[var(--line)] text-[13.5px]"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="block font-bold text-[var(--head)]">Model</label>
                    <input
                      value={editForm.model}
                      onChange={(e) => setEditForm({ ...editForm, model: e.target.value })}
                      className="w-full h-[42px] px-3 rounded-[12px] border border-[var(--line)] text-[13.5px]"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="block font-bold text-[var(--head)]">Service interval</label>
                    <Dropdown
                      value={editForm.ppmIntervalDays}
                      options={[
                        { value: '30', label: 'Monthly' },
                        { value: '90', label: 'Quarterly' },
                        { value: '180', label: '6-monthly' },
                        { value: '365', label: 'Annual' },
                      ]}
                      onChange={(val) => setEditForm({ ...editForm, ppmIntervalDays: val })}
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="block font-bold text-[var(--head)]">Condition</label>
                    <Dropdown
                      value={editForm.condition}
                      options={Object.keys(CONDITION_META).map((c) => ({ value: c, label: c }))}
                      onChange={(val) => setEditForm({ ...editForm, condition: val })}
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="block font-bold text-[var(--head)]">Replacement due</label>
                    <input
                      type="date"
                      value={editForm.replacementDue}
                      onChange={(e) => setEditForm({ ...editForm, replacementDue: e.target.value })}
                      className="w-full h-[42px] px-3 rounded-[12px] border border-[var(--line)] text-[13.5px]"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="block font-bold text-[var(--head)]">Date installed</label>
                    <input
                      type="date"
                      value={editForm.installDate}
                      onChange={(e) => setEditForm({ ...editForm, installDate: e.target.value })}
                      className="w-full h-[42px] px-3 rounded-[12px] border border-[var(--line)] text-[13.5px]"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="block font-bold text-[var(--head)]">Warranty expires</label>
                    <input
                      type="date"
                      value={editForm.warrantyUntil}
                      onChange={(e) => setEditForm({ ...editForm, warrantyUntil: e.target.value })}
                      className="w-full h-[42px] px-3 rounded-[12px] border border-[var(--line)] text-[13.5px]"
                    />
                  </div>
                </div>

                <div className="space-y-1 text-xs">
                  <label className="block font-bold text-[var(--head)]">Description</label>
                  <textarea
                    rows={3}
                    value={editForm.serialNumber}
                    onChange={(e) => setEditForm({ ...editForm, serialNumber: e.target.value })}
                    className="w-full p-3 rounded-[12px] border border-[var(--line)] text-[13.5px]"
                  />
                </div>
              </section>
            ) : (
            <section className="ion-card p-6">
              <div className="grid lg:grid-cols-[minmax(0,1fr)_190px] gap-6 items-start">
                <div className="space-y-5">
                  <h3 className="m-0 text-[16px] font-bold text-[var(--head)]">Details</h3>
                  <div className="grid sm:grid-cols-3 gap-y-4 gap-x-6 text-xs">
                    <div>
                      <div className="text-[11px] text-[var(--muted)] mb-0.5">Client</div>
                      <b className="text-[13px] text-[var(--head)]">{activeAsset.site.client?.name || '—'}</b>
                    </div>
                    <div>
                      <div className="text-[11px] text-[var(--muted)] mb-0.5">Site</div>
                      <b className="text-[13px] text-[var(--head)]">{activeAsset.site.name}</b>
                    </div>
                    <div>
                      <div className="text-[11px] text-[var(--muted)] mb-0.5">Location</div>
                      <b className="text-[13px] text-[var(--head)]">{activeAsset.location || '—'}</b>
                    </div>
                    <div>
                      <div className="text-[11px] text-[var(--muted)] mb-0.5">Manufacturer</div>
                      <b className="text-[13px] text-[var(--head)]">{activeAsset.manufacturer || '—'}</b>
                    </div>
                    <div>
                      <div className="text-[11px] text-[var(--muted)] mb-0.5">Model</div>
                      <b className="text-[13px] text-[var(--head)]">{activeAsset.model || '—'}</b>
                    </div>
                    <div>
                      <div className="text-[11px] text-[var(--muted)] mb-0.5">Asset type</div>
                      <b className="text-[13px] text-[var(--head)]">{activeAsset.category}</b>
                    </div>
                    <div>
                      <div className="text-[11px] text-[var(--muted)] mb-0.5">Installed</div>
                      <b className="text-[13px] text-[var(--head)] num">{formatDateShort(activeAsset.installDate)}</b>
                    </div>
                    <div>
                      <div className="text-[11px] text-[var(--muted)] mb-0.5">Warranty</div>
                      <b className="text-[13px] text-[var(--head)] num">
                        {activeAsset.warrantyUntil
                          ? `${new Date(activeAsset.warrantyUntil).getTime() < Date.now() ? 'Ended ' : 'Until '}${formatDateShort(activeAsset.warrantyUntil)}`
                          : '—'}
                      </b>
                    </div>
                  </div>

                  <div className="pt-4 border-t border-[var(--line2)] text-xs">
                    <div className="text-[11px] text-[var(--muted)] mb-0.5">Description</div>
                    <div className="text-[13px] text-[var(--head)]">
                      {activeAsset.serialNumber ? `Serial: ${activeAsset.serialNumber}` : `${activeAsset.name} (${activeAsset.category})`}
                    </div>
                  </div>

                  <div className="pt-4 border-t border-[var(--line2)] text-xs">
                    <div className="text-[11px] text-[var(--muted)] mb-1.5">On this asset</div>
                    <span className="inline-flex items-center px-3 py-1 rounded-full border border-[var(--line)] bg-[var(--soft)] text-xs font-bold text-[var(--head)]">
                      {activeAsset.category}
                    </span>
                  </div>
                </div>

                <div className="lg:border-l lg:border-[var(--line2)] lg:pl-6 flex flex-col items-center text-center gap-2.5">
                  <div className="p-2 rounded-xl border border-[var(--line2)] bg-white">
                    <QrCode className="w-24 h-24 text-[var(--head)]" />
                  </div>
                  <p className="m-0 text-[11.5px] text-[var(--muted)] leading-snug">
                    Engineers scan this to open the asset in the app.
                  </p>
                  <button type="button" onClick={() => window.print()} className="ion-btn ion-btn-sm h-9 px-3.5">
                    <Printer className="w-3.5 h-3.5 text-[var(--muted)]" />
                    <span>Print label</span>
                  </button>
                </div>
              </div>
            </section>

            )}

            {/* Service Card */}
            <section className="ion-card p-6 space-y-4">
              <h3 className="m-0 text-[16px] font-bold text-[var(--head)]">Service</h3>
              <div className={`ppmb ${overDays > 0 ? 'od' : ''}`}>
                <Calendar className="w-[18px] h-[18px] shrink-0" />
                <div className="flex-1">
                  <b className="block text-[13.5px]">
                    {overDays > 0
                      ? `Service overdue ${formatDateShort(activeAsset.nextServiceDue)}`
                      : `Next service due ${formatDateShort(activeAsset.nextServiceDue)}`}
                  </b>
                  <span>{overDays > 0 ? 'No job is logged for it yet.' : `Status: ${activeAsset.status}`}</span>
                </div>
                <button type="button" onClick={() => logPpm(activeAsset.id)} className="ion-btn ion-btn-go ion-btn-sm h-9 px-3.5">
                  <Plus className="w-3.5 h-3.5" />
                  <span>Log now</span>
                </button>
              </div>

              <div className="grid sm:grid-cols-3 gap-4 text-xs pt-1">
                <div>
                  <div className="text-[11px] text-[var(--muted)] mb-0.5">Interval</div>
                  <b className="text-[13px] text-[var(--head)]">{freqLabel}</b>
                </div>
                <div>
                  <div className="text-[11px] text-[var(--muted)] mb-0.5">Last service</div>
                  <b className="text-[13px] text-[var(--head)] num">{formatDateShort(activeAsset.lastServiceAt)}</b>
                </div>
                <div>
                  <div className="text-[11px] text-[var(--muted)] mb-0.5">Next due</div>
                  <b className="text-[13px] text-[var(--head)] num">{formatDateShort(activeAsset.nextServiceDue)}</b>
                </div>
                <div>
                  <div className="text-[11px] text-[var(--muted)] mb-0.5">Replacement due</div>
                  <b className="text-[13px] text-[var(--head)] num">{formatDateShort(activeAsset.warrantyUntil)}</b>
                </div>
                <div>
                  <div className="text-[11px] text-[var(--muted)] mb-0.5">Open jobs</div>
                  <b className="text-[13px] text-[var(--head)] num">
                    {(() => {
                      const oj = (activeAsset.jobAssets || []).filter((ja) => !['COMPLETED', 'REQINV', 'INVOICED', 'ARCHIVED'].includes(ja.job.status)).length;
                      return oj > 0 ? oj : 'None';
                    })()}
                  </b>
                </div>
                <div>
                  <div className="text-[11px] text-[var(--muted)] mb-0.5">Certificates</div>
                  <b className="text-[13px] text-[var(--head)] num">
                    {(activeAsset.jobAssets || []).filter((ja) => ja.formStatus !== 'TODO').length}
                  </b>
                </div>
              </div>
            </section>

            {/* Service history & Jobs */}
            {(() => {
              const jas = activeAsset.jobAssets || [];
              const completed = jas.filter((ja) => ja.formStatus !== 'TODO');
              const shPages = Math.max(1, Math.ceil(completed.length / 5));
              const shRows = completed.slice(shPage * 5, (shPage + 1) * 5);
              const qj = jobSearch.trim().toLowerCase();
              const filteredJobs = jas.filter(
                (ja) =>
                  !qj ||
                  `${ja.job.jobNumber} ${ja.job.name} ${ja.assignedEngineer?.name || ''}`.toLowerCase().includes(qj),
              );
              const jbPages = Math.max(1, Math.ceil(filteredJobs.length / 5));
              const jbRows = filteredJobs.slice(jbPage * 5, (jbPage + 1) * 5);

              return (
                <div className="grid lg:grid-cols-2 gap-4 items-start">
                  {/* Service history */}
                  <section className="ion-card p-6 space-y-3">
                    <div>
                      <h3 className="m-0 text-[16px] font-bold text-[var(--head)]">Service history</h3>
                      <p className="m-0 text-xs text-[var(--muted)]">Every service with its certificate and photos.</p>
                    </div>
                    {completed.length === 0 ? (
                      <div className="docsempty">No completed services logged yet.</div>
                    ) : (
                      <>
                        <div className="overflow-x-auto">
                          <table className="ion-table text-xs">
                            <thead>
                              <tr>
                                <th>Date ↓</th>
                                <th>Job</th>
                                <th>Engineer</th>
                                <th>Result</th>
                                <th>Notes</th>
                                <th className="text-right" />
                              </tr>
                            </thead>
                            <tbody>
                              {shRows.map((ja) => (
                                <tr key={ja.id}>
                                  <td className="num text-[var(--muted)]">{formatDateShort(ja.completedAt || ja.job.createdAt)}</td>
                                  <td>
                                    <button
                                      type="button"
                                      onClick={() => navigate(`/jobs/${ja.job.jobNumber}`)}
                                      className="font-bold text-[var(--limeInk)] underline num cursor-pointer"
                                    >
                                      {ja.job.jobNumber}
                                    </button>
                                  </td>
                                  <td>{ja.assignedEngineer?.name || '—'}</td>
                                  <td>
                                    <span
                                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold ${
                                        ja.formStatus === 'FAIL'
                                          ? 'bg-[var(--redSoft)] text-[var(--redInk)]'
                                          : 'bg-[#E3F4EA] text-[#1C6B3D]'
                                      }`}
                                    >
                                      {ja.formStatus === 'FAIL' ? 'Failed' : '✓ Passed'}
                                    </span>
                                  </td>
                                  <td className="text-[var(--muted)] truncate max-w-[120px]">{ja.notes || ''}</td>
                                  <td className="text-right">
                                    <button
                                      type="button"
                                      onClick={() => navigate(`/jobs/${ja.job.jobNumber}`)}
                                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[var(--limeSoft)] border border-[var(--limeLine)] text-[11.5px] font-bold text-[var(--limeInk)] cursor-pointer"
                                    >
                                      <ShieldCheck className="w-3 h-3" />
                                      Certificate
                                    </button>
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                        {shPages > 1 && (
                          <div className="flex items-center gap-2 text-xs text-[var(--muted)] pt-1">
                            <button type="button" disabled={shPage === 0} onClick={() => setShPage((p) => p - 1)} className="cursor-pointer disabled:opacity-40">
                              <ChevronLeft className="w-4 h-4" />
                            </button>
                            <span>Page {shPage + 1} of {shPages}</span>
                            <button type="button" disabled={shPage >= shPages - 1} onClick={() => setShPage((p) => p + 1)} className="cursor-pointer disabled:opacity-40">
                              <ChevronRight className="w-4 h-4" />
                            </button>
                          </div>
                        )}
                      </>
                    )}
                  </section>

                  {/* Jobs */}
                  <section className="ion-card p-6 space-y-3">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <div>
                        <h3 className="m-0 text-[16px] font-bold text-[var(--head)]">Jobs</h3>
                        <p className="m-0 text-xs text-[var(--muted)]">{jas.length} job{jas.length === 1 ? '' : 's'} for this asset.</p>
                      </div>
                      <div className="flex items-center gap-1.5 px-3 h-9 rounded-full border border-[var(--line)] bg-white w-44">
                        <Search className="w-3.5 h-3.5 text-[var(--muted)]" />
                        <input
                          value={jobSearch}
                          onChange={(e) => {
                            setJobSearch(e.target.value);
                            setJbPage(0);
                          }}
                          placeholder="Search"
                          className="w-full bg-transparent text-xs focus:outline-none"
                        />
                      </div>
                    </div>
                    {filteredJobs.length === 0 ? (
                      <div className="docsempty">No jobs linked to this asset yet.</div>
                    ) : (
                      <>
                        <div className="overflow-x-auto">
                          <table className="ion-table text-xs">
                            <thead>
                              <tr>
                                <th>Date ↓</th>
                                <th>Job</th>
                                <th>Status</th>
                                <th />
                              </tr>
                            </thead>
                            <tbody>
                              {jbRows.map((ja) => (
                                <tr key={ja.id} onClick={() => navigate(`/jobs/${ja.job.jobNumber}`)} className="cursor-pointer">
                                  <td className="num text-[var(--muted)]">{formatDateShort(ja.job.createdAt)}</td>
                                  <td>
                                    <b className="text-[var(--head)] block">
                                      {ja.job.jobNumber} {ja.job.name}
                                    </b>
                                    <span className="text-[11px] text-[var(--muted)]">
                                      {ja.assignedEngineer?.name || 'Unassigned'}
                                      {ja.formStatus !== 'TODO' ? `, ${ja.formStatus === 'FAIL' ? 'Fail' : 'Pass'}` : ''}
                                    </span>
                                  </td>
                                  <td>
                                    <StatusBadge status={ja.job.status} />
                                  </td>
                                  <td className="text-right text-[var(--muted)] font-bold">›</td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                        {jbPages > 1 && (
                          <div className="flex items-center gap-2 text-xs text-[var(--muted)] pt-1">
                            <button type="button" disabled={jbPage === 0} onClick={() => setJbPage((p) => p - 1)} className="cursor-pointer disabled:opacity-40">
                              <ChevronLeft className="w-4 h-4" />
                            </button>
                            <span>Page {jbPage + 1} of {jbPages}</span>
                            <button type="button" disabled={jbPage >= jbPages - 1} onClick={() => setJbPage((p) => p + 1)} className="cursor-pointer disabled:opacity-40">
                              <ChevronRight className="w-4 h-4" />
                            </button>
                          </div>
                        )}
                      </>
                    )}
                  </section>
                </div>
              );
            })()}

            {/* Documents & Photos and videos */}
            {(() => {
              const docs = assetDocs.filter((d) => !(d.mimeType || '').startsWith('image/'));
              const photos = assetDocs.filter((d) => (d.mimeType || '').startsWith('image/'));
              const visCount = docs.filter((d) => d.engineerVisible).length;
              const uploadAssetFiles = async (files: FileList | null, cat: string) => {
                if (!files?.length) return;
                for (const file of Array.from(files)) {
                  const dataUrl = await new Promise<string>((res) => {
                    const r = new FileReader();
                    r.onload = () => res(String(r.result || ''));
                    r.readAsDataURL(file);
                  });
                  if (!dataUrl) continue;
                  await api(`/records/asset/${activeAsset.id}/documents`, {
                    method: 'POST',
                    body: JSON.stringify({
                      title: file.name,
                      category: cat,
                      mimeType: file.type || 'application/octet-stream',
                      dataUrl,
                      engineerVisible: false,
                    }),
                  });
                }
                const list = await api<typeof assetDocs>(`/records/asset/${activeAsset.id}/documents`).catch(() => []);
                setAssetDocs(list);
              };

              return (
                <div className="grid lg:grid-cols-2 gap-4 items-start">
                  {/* Documents */}
                  <section className="ion-card p-6 space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="m-0 text-[16px] font-bold text-[var(--head)]">Documents</h3>
                        <p className="m-0 text-xs text-[var(--muted)]">
                          Manuals, drawings and warranty. {visCount} of {docs.length} show to the engineer on every job for this asset.
                        </p>
                      </div>
                      <button type="button" onClick={() => assetDocRef.current?.click()} className="ion-btn ion-btn-go ion-btn-sm h-9 px-3.5 shrink-0">
                        <Plus className="w-3.5 h-3.5" />
                        <span>Upload</span>
                      </button>
                      <input
                        ref={assetDocRef}
                        type="file"
                        multiple
                        className="hidden"
                        onChange={(e) => {
                          uploadAssetFiles(e.target.files, 'Manual');
                          e.target.value = '';
                        }}
                      />
                    </div>
                    {docs.length === 0 ? (
                      <div className="docsempty">No documents uploaded for this asset yet.</div>
                    ) : (
                      <div className="space-y-2">
                        {docs.map((d) => (
                          <div key={d.id} className="flex items-center gap-3 p-3 rounded-[14px] border border-[var(--line2)] bg-white text-xs">
                            <span className="w-8 h-8 rounded-lg bg-[var(--soft)] flex items-center justify-center text-[var(--muted)] shrink-0">
                              <FileText className="w-4 h-4" />
                            </span>
                            <div className="min-w-0 flex-1">
                              <b className="text-[var(--head)] block truncate">{d.title}</b>
                              <span className="text-[11px] text-[var(--muted)]">
                                {d.category} · {formatDateShort(d.createdAt)}
                              </span>
                            </div>
                            <label className="inline-flex items-center gap-1.5 text-[11.5px] font-semibold text-[var(--muted)] cursor-pointer">
                              <input
                                type="checkbox"
                                checked={d.engineerVisible}
                                onChange={async () => {
                                  await api(`/records/documents/${d.id}`, {
                                    method: 'PATCH',
                                    body: JSON.stringify({ engineerVisible: !d.engineerVisible }),
                                  });
                                  setAssetDocs((prev) =>
                                    prev.map((x) => (x.id === d.id ? { ...x, engineerVisible: !x.engineerVisible } : x)),
                                  );
                                }}
                                className="accent-[var(--limeDeep)]"
                              />
                              Engineer
                            </label>
                            <a href={d.dataUrl} download={d.title} className="text-[var(--muted)] hover:text-[var(--head)]">
                              <Download className="w-3.5 h-3.5" />
                            </a>
                            <button
                              type="button"
                              onClick={async () => {
                                await api(`/records/documents/${d.id}`, { method: 'DELETE' });
                                setAssetDocs((prev) => prev.filter((x) => x.id !== d.id));
                              }}
                              className="text-[var(--muted)] hover:text-[var(--redInk)] cursor-pointer"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </section>

                  {/* Photos and videos */}
                  <section className="ion-card p-6 space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="m-0 text-[16px] font-bold text-[var(--head)]">Photos and videos</h3>
                        <p className="m-0 text-xs text-[var(--muted)]">
                          {photos.length} on this asset, newest first.
                        </p>
                      </div>
                      <button type="button" onClick={() => assetPhotoRef.current?.click()} className="ion-btn ion-btn-go ion-btn-sm h-9 px-3.5 shrink-0">
                        <Plus className="w-3.5 h-3.5" />
                        <span>Upload</span>
                      </button>
                      <input
                        ref={assetPhotoRef}
                        type="file"
                        accept="image/*,video/*"
                        multiple
                        className="hidden"
                        onChange={(e) => {
                          uploadAssetFiles(e.target.files, 'Photo');
                          e.target.value = '';
                        }}
                      />
                    </div>
                    {photos.length === 0 ? (
                      <div className="docsempty">No photos or videos on this asset yet.</div>
                    ) : (
                      <div className="flex gap-3 overflow-x-auto pb-1">
                        {photos.map((ph, idx) => (
                          <div key={ph.id} className="w-28 shrink-0 space-y-1">
                            <div className="relative w-28 h-20 rounded-[12px] overflow-hidden border border-[var(--line2)] bg-[var(--soft)]">
                              <img src={ph.dataUrl} alt={ph.title} className="w-full h-full object-cover" />
                              {idx === 0 && (
                                <span className="absolute top-1.5 left-1.5 px-2 py-0.5 rounded-full bg-white text-[10px] font-bold text-[var(--head)] shadow-xs">
                                  Main photo
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] text-[var(--muted)] truncate">{ph.title}</div>
                          </div>
                        ))}
                      </div>
                    )}
                  </section>
                </div>
              );
            })()}
          </div>
          );
        })() : (
          <>
            {/* Top KPI Strip */}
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
                onClick={() => setStatus(status === 'FAILED' ? 'ALL' : 'FAILED')}
                className={`att ${status === 'FAILED' ? 'on' : ''}`}
              >
                <span className="bar" />
                <span className="n num">{counts.failed}</span>
                <span className="l">
                  Failed last service
                  <small>Remedials to quote or book</small>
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

              <Button size="md" onClick={openAddModal} className="ml-auto h-12 px-[22px]">
                <Plus className="w-4 h-4" /> Add asset
              </Button>
            </section>

            {/* Main Card */}
            <section className="ion-card">
              <div className="ion-tabs">
                {(
                  [
                    ['ALL', 'All assets', null, counts.all],
                    ['OVERDUE', 'Overdue', '#D64545', counts.overdue],
                    ['DUE_SOON', 'Due in 30 days', '#E39B2D', counts.dueSoon],
                    ['FAILED', 'Failed', '#D64545', counts.failed],
                    ['REPLACEMENT', 'Replacement due', '#7A62C2', counts.replacement],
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

              <div className="flex flex-wrap items-center justify-end gap-2 px-5 py-3.5 border-b border-[var(--line2)]">
                <Dropdown
                  size="sm"
                  className="w-[165px]"
                  value={clientFilter}
                  placeholder="All clients"
                  options={[
                    { value: '', label: 'All clients' },
                    ...clients.map((c) => ({ value: String(c.id), label: c.name })),
                  ]}
                  onChange={(val) => {
                    setClientFilter(val);
                    setSiteFilter('');
                  }}
                />
                <Dropdown
                  size="sm"
                  className="w-[165px]"
                  value={siteFilter}
                  placeholder="All sites"
                  options={[
                    { value: '', label: 'All sites' },
                    ...siteOptsForClient.map((s) => ({ value: String(s.id), label: s.name })),
                  ]}
                  onChange={setSiteFilter}
                />
                <Dropdown
                  size="sm"
                  className="w-[155px]"
                  value={categoryFilter}
                  placeholder="All types"
                  options={[
                    { value: '', label: 'All types' },
                    ...CATEGORIES.map((c) => ({ value: c, label: c })),
                  ]}
                  onChange={setCategoryFilter}
                />
                <Dropdown
                  size="sm"
                  className="w-[155px]"
                  value={condFilter}
                  placeholder="Any condition"
                  options={[
                    { value: '', label: 'Any condition' },
                    ...Object.keys(CONDITION_META).map((c) => ({ value: c, label: c })),
                  ]}
                  onChange={setCondFilter}
                />
                <SearchInput value={q} onChange={setQ} placeholder="Search assets" className="w-56" />
                <Button
                  variant="secondary"
                  onClick={() => {
                    const list = selectedIds.size > 0 ? filtered.filter((a) => selectedIds.has(a.id)) : filtered;
                    exportToCsv(
                      `ionfm-assets-${new Date().toISOString().slice(0, 10)}.csv`,
                      ['Tag', 'Name', 'Type', 'Client', 'Site', 'Condition', 'Last Service', 'Next Service'],
                      list.map((a) => [
                        a.assetTag,
                        a.name,
                        a.category,
                        a.site.client?.name || '',
                        a.site.name,
                        a.condition || 'Good',
                        formatDateShort(a.lastServiceAt),
                        formatDateShort(a.nextServiceDue),
                      ]),
                    );
                  }}
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Export{selectedIds.size > 0 ? ` (${selectedIds.size})` : ''}</span>
                </Button>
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
                        <th className="w-10">
                          <input
                            type="checkbox"
                            checked={selectedIds.size === filtered.length && filtered.length > 0}
                            onChange={() =>
                              setSelectedIds(
                                selectedIds.size === filtered.length ? new Set() : new Set(filtered.map((a) => a.id)),
                              )
                            }
                            className="rounded accent-[var(--limeDeep)] cursor-pointer"
                          />
                        </th>
                        <th>Asset ↑</th>
                        <th>Type</th>
                        <th>Client and site</th>
                        <th>Make and model</th>
                        <th>Condition</th>
                        <th>Last service</th>
                        <th>Next service ↑</th>
                        <th>Replacement due</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filtered.map((a) => {
                        const over = a.nextServiceDue && new Date(a.nextServiceDue).getTime() < Date.now();
                        const cond = CONDITION_META[a.condition || 'Good'] || CONDITION_META.Good;
                        const inWarranty = a.warrantyUntil && new Date(a.warrantyUntil).getTime() > Date.now();
                        const failed = ['FAILED', 'REMEDIAL', 'ATTENTION'].includes(a.status);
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
                              <div className="flex items-center gap-3">
                                <span className="w-10 h-10 rounded-[10px] bg-[#64695D] text-white/80 flex items-center justify-center shrink-0 text-[10px] font-bold">
                                  {a.category.slice(0, 2).toUpperCase()}
                                </span>
                                <div>
                                  <b className="text-[var(--head)] block">{a.name}</b>
                                  <div className="flex items-center gap-1.5 text-[11.5px] text-[var(--muted)] num">
                                    <span>{a.assetTag}</span>
                                    {failed && <span className="text-[var(--redInk)] font-bold">Failed</span>}
                                  </div>
                                  {inWarranty && (
                                    <span className="inline-flex items-center gap-1 mt-0.5 px-1.5 py-0.5 rounded bg-[#E3EEF8] text-[#24527F] text-[10px] font-bold">
                                      <ShieldCheck className="w-2.5 h-2.5" /> In warranty
                                    </span>
                                  )}
                                </div>
                              </div>
                            </td>
                            <td>{a.category}</td>
                            <td>
                              <b className="text-[var(--head)] block">{a.site.name}</b>
                              <div className="text-[11.5px] text-[var(--muted)]">
                                {[a.site.client?.name, a.location].filter(Boolean).join(', ')}
                              </div>
                            </td>
                            <td className="text-[var(--head)]">
                              {[a.manufacturer, a.model].filter(Boolean).join(' ') || '—'}
                            </td>
                            <td>
                              <span
                                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11.5px] font-bold"
                                style={{ background: cond.bg, color: cond.ink }}
                              >
                                <i className="w-1.5 h-1.5 rounded-full" style={{ background: cond.dot }} />
                                {cond.label}
                              </span>
                            </td>
                            <td className="num text-[var(--head)]">{formatDateShort(a.lastServiceAt)}</td>
                            <td onClick={(e) => e.stopPropagation()}>
                              <div className={`num font-semibold ${over ? 'text-[var(--redInk)]' : 'text-[var(--head)]'}`}>
                                {formatDateShort(a.nextServiceDue)}
                              </div>
                              {over && <div className="text-[11px] font-bold text-[var(--redInk)]">Overdue</div>}
                              <button
                                type="button"
                                onClick={() => logPpm(a.id)}
                                className="mt-0.5 inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[var(--redSoft)] text-[var(--redInk)] text-[10.5px] font-bold cursor-pointer hover:opacity-80"
                              >
                                Log PPM
                              </button>
                            </td>
                            <td className="num text-[var(--muted)]">{formatDateShort(a.warrantyUntil)}</td>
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

      {/* Add Asset Modal (Prototype style) */}
      <Modal open={open} title="Add asset" onClose={() => setOpen(false)} maxWidth="max-w-2xl">
        <p className="m-0 -mt-2 text-xs text-[var(--muted)]">Saved to the site and available on every job there</p>
        <form onSubmit={createAsset} className="space-y-3.5 text-xs">
          <div className="grid sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="block font-bold text-[var(--head)]">
                Client <em className="text-[var(--red)] not-italic">*</em>
              </label>
              <Dropdown
                searchable
                value={form.clientId}
                placeholder="Choose a client"
                options={clients.map((c) => ({ value: String(c.id), label: c.name }))}
                onChange={(val) => {
                  const firstSite = sites.find((s) => s.clientId === Number(val));
                  setForm((f) => ({ ...f, clientId: val, siteId: firstSite ? String(firstSite.id) : '' }));
                }}
              />
            </div>
            <div className="space-y-1">
              <label className="block font-bold text-[var(--head)]">
                Site <em className="text-[var(--red)] not-italic">*</em>
              </label>
              <Dropdown
                searchable
                disabled={!form.clientId}
                value={form.siteId}
                placeholder={form.clientId ? 'Choose a site' : 'Choose a client first'}
                options={modalSites.map((s) => ({ value: String(s.id), label: s.name }))}
                onChange={(val) => setForm((f) => ({ ...f, siteId: val }))}
              />
            </div>
          </div>

          <div className="grid sm:grid-cols-[110px_1fr_1fr] gap-3 items-stretch">
            <button
              type="button"
              onClick={() => photoRef.current?.click()}
              className="row-span-2 rounded-[14px] border border-dashed border-[var(--line)] bg-[var(--soft)] flex flex-col items-center justify-center gap-1 p-2 text-center text-[var(--muted)] hover:border-[var(--lime)] cursor-pointer overflow-hidden"
            >
              {photoPreview ? (
                <img src={photoPreview} alt="Asset" className="w-full h-full object-cover rounded-[10px]" />
              ) : (
                <>
                  <Plus className="w-4 h-4" />
                  <span className="text-[11px] font-semibold">Photo of asset</span>
                </>
              )}
              <input
                ref={photoRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) setPhotoPreview(URL.createObjectURL(file));
                }}
              />
            </button>

            <div className="space-y-1">
              <label className="block font-bold text-[var(--head)]">
                Asset name <em className="text-[var(--red)] not-italic">*</em>
              </label>
              <input
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="w-full h-[42px] px-3 rounded-[12px] border border-[var(--line)]"
                placeholder="e.g. Workshop door 3"
              />
            </div>

            <div className="space-y-1">
              <label className="block font-bold text-[var(--head)]">
                Asset type <em className="text-[var(--red)] not-italic">*</em>
              </label>
              <Dropdown
                value={form.category}
                placeholder="Choose a type"
                options={CATEGORIES.map((c) => ({ value: c, label: c }))}
                onChange={(val) => setForm({ ...form, category: val })}
              />
            </div>

            <div className="space-y-1">
              <label className="block font-bold text-[var(--head)]">Asset number</label>
              <input
                required
                value={form.assetTag}
                onChange={(e) => setForm({ ...form, assetTag: e.target.value })}
                className="w-full h-[42px] px-3 rounded-[12px] border border-[var(--line)] num"
              />
            </div>

            <div className="space-y-1">
              <label className="block font-bold text-[var(--head)]">Location</label>
              <input
                value={form.location}
                onChange={(e) => setForm({ ...form, location: e.target.value })}
                className="w-full h-[42px] px-3 rounded-[12px] border border-[var(--line)]"
                placeholder="e.g. Loading bay"
              />
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="block font-bold text-[var(--head)]">Manufacturer</label>
              <input
                value={form.manufacturer}
                onChange={(e) => setForm({ ...form, manufacturer: e.target.value })}
                className="w-full h-[42px] px-3 rounded-[12px] border border-[var(--line)]"
              />
            </div>
            <div className="space-y-1">
              <label className="block font-bold text-[var(--head)]">Model number</label>
              <input
                value={form.model}
                onChange={(e) => setForm({ ...form, model: e.target.value })}
                className="w-full h-[42px] px-3 rounded-[12px] border border-[var(--line)]"
              />
            </div>
          </div>

          <div className="space-y-1">
            <label className="block font-bold text-[var(--head)]">Description of asset</label>
            <textarea
              rows={2}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              className="w-full p-3 rounded-[12px] border border-[var(--line)]"
            />
          </div>

          <div className="space-y-1">
            <label className="block font-bold text-[var(--head)]">Condition</label>
            <div className="grid grid-cols-4 gap-1.5">
              {Object.keys(CONDITION_META).map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setForm({ ...form, condition: c })}
                  className={`h-[42px] rounded-[12px] border font-semibold cursor-pointer ${
                    form.condition === c
                      ? 'border-[var(--lime)] bg-[var(--limeSoft)] text-[var(--limeInk)] font-bold'
                      : 'border-[var(--line)] bg-white text-[var(--head)]'
                  }`}
                >
                  {c}
                </button>
              ))}
            </div>
          </div>

          <div className="grid sm:grid-cols-3 gap-3">
            <div className="space-y-1">
              <label className="block font-bold text-[var(--head)]">Service frequency</label>
              <Dropdown
                value={form.ppmIntervalDays}
                options={FREQ_OPTS}
                onChange={(val) => setForm({ ...form, ppmIntervalDays: val })}
              />
            </div>
            <div className="space-y-1">
              <label className="block font-bold text-[var(--head)]">Last service date</label>
              <input
                type="date"
                value={form.lastServiceAt}
                onChange={(e) => setForm({ ...form, lastServiceAt: e.target.value })}
                className="w-full h-[42px] px-3 rounded-[12px] border border-[var(--line)]"
              />
            </div>
            <div className="space-y-1">
              <label className="block font-bold text-[var(--head)]">Next service date</label>
              <input
                type="date"
                value={form.nextServiceDue}
                onChange={(e) => setForm({ ...form, nextServiceDue: e.target.value })}
                className="w-full h-[42px] px-3 rounded-[12px] border border-[var(--line)]"
              />
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="block font-bold text-[var(--head)]">Date installed</label>
              <input
                type="date"
                value={form.installDate}
                onChange={(e) => setForm({ ...form, installDate: e.target.value })}
                className="w-full h-[42px] px-3 rounded-[12px] border border-[var(--line)]"
              />
            </div>
            <div className="space-y-1">
              <div className="flex items-center justify-between">
                <label className="font-bold text-[var(--head)]">Warranty expires</label>
                <span className="text-[11px] text-[var(--muted)]">Leave blank if none</span>
              </div>
              <input
                type="date"
                value={form.warrantyUntil}
                onChange={(e) => setForm({ ...form, warrantyUntil: e.target.value })}
                className="w-full h-[42px] px-3 rounded-[12px] border border-[var(--line)]"
              />
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-3 items-center">
            <div className="space-y-1">
              <div className="flex items-center justify-between">
                <label className="font-bold text-[var(--head)]">Replacement due</label>
                <span className="text-[11px] text-[var(--muted)]">For future reference</span>
              </div>
              <input
                type="date"
                value={form.replacementDue}
                onChange={(e) => setForm({ ...form, replacementDue: e.target.value })}
                className="w-full h-[42px] px-3 rounded-[12px] border border-[var(--line)]"
              />
            </div>
            <div className="space-y-1">
              <label className="block font-bold text-[var(--head)]">QR code</label>
              <div className="flex items-center gap-3 p-2.5 rounded-[12px] border border-[var(--line)] bg-[var(--soft)]/50">
                <QrCode className="w-10 h-10 text-[var(--head)] shrink-0" />
                <span className="text-[11px] text-[var(--muted)]">
                  Made from the asset number ({form.assetTag || 'A...'}). Print it from the asset once saved.
                </span>
              </div>
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={busy}>
              {busy ? 'Saving...' : 'Save asset'}
            </Button>
          </div>
        </form>
      </Modal>
    </Layout>
  );
}
