import React, { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Calendar,
  Plus,
  Receipt,
  Trash2,
} from 'lucide-react';
import { Layout } from '../components/Layout';
import { ServiceSheetModal } from '../components/jobs/ServiceSheetModal';
import { SlaCell } from '../components/jobs/SlaCell';
import { Avatar, Button, Modal, PriorityBadge, TypeBadge } from '../components/ui';
import { useWorkspace } from '../context/WorkspaceContext';
import { api, type Engineer, type Job, type JobAssetItem, type JobCostLine } from '../lib/api';
import { formatDateTime, formatGBP, type JobStatus, STATUS_META, STATUS_ORDER } from '../lib/constants';

type JobTab = 'job' | 'schedule' | 'costs' | 'pos';

interface SiteAssetOpt {
  id: number;
  assetTag: string;
  name: string;
  category: string;
  status: string;
}

interface StockOpt {
  id: number;
  sku: string;
  name: string;
  qty: number;
  unitCost: number;
  engineerId?: number | null;
}

export function JobDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { openTab } = useWorkspace();

  const [job, setJob] = useState<Job | null>(null);
  const [engineers, setEngineers] = useState<Engineer[]>([]);
  const [siteAssets, setSiteAssets] = useState<SiteAssetOpt[]>([]);
  const [stockItems, setStockItems] = useState<StockOpt[]>([]);
  const [tab, setTab] = useState<JobTab>('job');
  const [saving, setSaving] = useState(false);

  // Activity sidebar
  const [note, setNote] = useState('');
  const [actFilter, setActFilter] = useState('all');

  // Notes & Return/Extra works editors
  const [engNote, setEngNote] = useState('');
  const [engNoteImp, setEngNoteImp] = useState(false);
  const [intNote, setIntNote] = useState('');
  const [retDesc, setRetDesc] = useState('');
  const [extDesc, setExtDesc] = useState('');
  const [extBy, setExtBy] = useState('');

  // Asset attachment modal
  const [assetModalOpen, setAssetModalOpen] = useState(false);
  const [pickedAssets, setPickedAssets] = useState<number[]>([]);
  const [activeSheetAsset, setActiveSheetAsset] = useState<JobAssetItem | null>(null);

  // Visit booking form
  const [vEngIds, setVEngIds] = useState<number[]>([]);
  const [vDate, setVDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [vStart, setVStart] = useState('09:00');
  const [vEnd, setVEnd] = useState('11:00');
  const [vReturn, setVReturn] = useState(false);

  // Cost line form
  const [costKind, setCostKind] = useState<'item' | 'heading' | 'text'>('item');
  const [costDesc, setCostDesc] = useState('');
  const [costQty, setCostQty] = useState('1');
  const [costUnit, setCostUnit] = useState('0');
  const [costMarkup, setCostMarkup] = useState('20');
  const [costStockId, setCostStockId] = useState('');

  // PO modal
  const [poModal, setPoModal] = useState(false);
  const [poSupplier, setPoSupplier] = useState('');
  const [poDesc, setPoDesc] = useState('');
  const [poQty, setPoQty] = useState('1');
  const [poPrice, setPoPrice] = useState('0');
  const [poDelivery, setPoDelivery] = useState('Collection');

  const load = useCallback(async () => {
    const j = await api<Job>(`/jobs/${id}`);
    setJob(j);
    setEngNote(j.officeNotesForEngineer || '');
    setEngNoteImp(Boolean(j.engineerNoteImportant));
    setIntNote(j.internalNotes || '');
    setRetDesc(j.returnVisitDesc || '');
    setExtDesc(j.extraWorksDesc || '');
    setExtBy(j.extraWorksBy || '');
    openTab({
      key: `job-${j.jobNumber}`,
      label: `#${j.jobNumber} · ${j.name}`,
      path: `/jobs/${j.jobNumber}`,
    });
    api<SiteAssetOpt[]>(`/assets?siteId=${j.siteId}`).then(setSiteAssets).catch(() => {});
  }, [id, openTab]);

  useEffect(() => {
    load();
    api<Engineer[]>('/engineers').then(setEngineers).catch(() => {});
    api<{ items: StockOpt[] }>('/stock').then((r) => setStockItems(r.items || [])).catch(() => {});
  }, [load]);

  async function patchJob(body: Record<string, unknown>) {
    if (!job) return;
    setSaving(true);
    try {
      const updated = await api<Job>(`/jobs/${job.id}`, { method: 'PATCH', body: JSON.stringify(body) });
      setJob(updated);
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

  async function bookVisit(e: React.FormEvent) {
    e.preventDefault();
    if (!job || vEngIds.length === 0) return;
    await api(`/jobs/${job.id}/visits`, {
      method: 'POST',
      body: JSON.stringify({
        engineerIds: vEngIds,
        date: vDate,
        startTime: vStart,
        endTime: vEnd,
        isReturn: vReturn,
      }),
    });
    setVEngIds([]);
    setVReturn(false);
    load();
  }

  async function removeVisit(visitId: number) {
    if (!job) return;
    await api(`/jobs/${job.id}/visits/${visitId}`, { method: 'DELETE' });
    load();
  }

  async function addCostLine(e: React.FormEvent) {
    e.preventDefault();
    if (!job || !costDesc.trim()) return;
    await api(`/jobs/${job.id}/cost-lines`, {
      method: 'POST',
      body: JSON.stringify({
        kind: costKind,
        description: costDesc.trim(),
        qty: costKind === 'item' ? Number(costQty) || 1 : 1,
        unitCost: costKind === 'item' ? Number(costUnit) || 0 : 0,
        markupPct: costKind === 'item' ? Number(costMarkup) || 0 : 0,
        stockItemId: costStockId ? Number(costStockId) : undefined,
      }),
    });
    setCostDesc('');
    setCostQty('1');
    setCostUnit('0');
    setCostStockId('');
    load();
  }

  async function moveCostLine(index: number, delta: number) {
    if (!job?.costLines) return;
    const next = [...job.costLines];
    const target = index + delta;
    if (target < 0 || target >= next.length) return;
    const [item] = next.splice(index, 1);
    next.splice(target, 0, item);
    await api(`/jobs/${job.id}/cost-lines/reorder`, {
      method: 'POST',
      body: JSON.stringify({ lineIds: next.map((l) => l.id) }),
    });
    load();
  }

  async function removeCostLine(line: JobCostLine) {
    if (!job) return;
    const qs = line.stockItemId ? '?returnToVan=true' : '';
    await api(`/jobs/${job.id}/cost-lines/${line.id}${qs}`, { method: 'DELETE' });
    load();
  }

  async function raiseInvoice() {
    if (!job) return;
    await api(`/invoices/from-job/${job.id}`, { method: 'POST' });
    navigate('/invoices');
  }

  async function submitPo(e: React.FormEvent) {
    e.preventDefault();
    if (!job || !poSupplier.trim() || !poDesc.trim()) return;
    await api(`/jobs/${job.id}/purchase-orders`, {
      method: 'POST',
      body: JSON.stringify({
        supplier: poSupplier.trim(),
        description: poDesc.trim(),
        qty: Number(poQty) || 1,
        unitPrice: Number(poPrice) || 0,
        deliveryType: poDelivery,
      }),
    });
    setPoModal(false);
    setPoSupplier('');
    setPoDesc('');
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
  const costLines = job.costLines || [];
  const netSell = costLines
    .filter((l) => l.kind === 'item')
    .reduce((s, l) => s + Number(l.qty || 0) * Number(l.unitSell || 0), 0);
  const netCost = costLines
    .filter((l) => l.kind === 'item')
    .reduce((s, l) => s + Number(l.qty || 0) * Number(l.unitCost || 0), 0);
  const vatTotal = Number((netSell * 0.2).toFixed(2));
  const grossSell = Number((netSell + vatTotal).toFixed(2));

  const activities = (job.activities || []).filter((a) => {
    if (actFilter === 'all') return true;
    if (actFilter === 'notes') return a.kind === 'note';
    if (actFilter === 'visits') return a.kind === 'visit' || a.kind === 'form';
    if (actFilter === 'money') return a.kind === 'cost' || a.kind === 'po' || a.kind === 'material';
    return a.kind === actFilter;
  });

  return (
    <Layout title={`Job #${job.jobNumber}`}>
      <div className="space-y-4">
        {/* Header bar */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <Link to="/jobs" className="p-2 rounded-lg bg-white border border-[var(--line)] hover:bg-[var(--soft)]">
              <ArrowLeft className="w-4 h-4" />
            </Link>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <TypeBadge type={job.type} />
                <PriorityBadge priority={job.priority} showCode />
                <span className="text-xs text-[var(--muted)]">{job.category}</span>
                {job.orderRef && (
                  <span className="text-xs font-mono px-1.5 py-0.5 rounded bg-[var(--soft)] border border-[var(--line2)]">
                    {job.orderRef}
                  </span>
                )}
                <SlaCell targetAt={job.targetAt} noTarget={job.noTarget} status={job.status} />
              </div>
              <h2 className="text-xl font-bold text-[var(--head)] mt-1 truncate">
                #{job.jobNumber} · {job.name}
              </h2>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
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
                {st.subs.map((sub) => (
                  <option key={sub} value={sub}>
                    {sub}
                  </option>
                ))}
              </select>
            )}

            <Button variant="secondary" onClick={raiseInvoice}>
              <Receipt className="w-3.5 h-3.5" />
              <span>Raise Invoice</span>
            </Button>
          </div>
        </div>

        {/* Workspace tabs inside job */}
        <div className="flex items-center gap-1 border-b border-[var(--line)]">
          {(
            [
              { k: 'job', label: 'Job' },
              { k: 'schedule', label: `Schedule (${job.visits?.length || 0})` },
              { k: 'costs', label: `Costs (${costLines.length})` },
              { k: 'pos', label: `Purchase orders (${job.purchaseOrders?.length || 0})` },
            ] as const
          ).map((t) => (
            <button
              key={t.k}
              type="button"
              onClick={() => setTab(t.k)}
              className={`px-4 py-2 text-xs font-semibold border-b-2 transition-colors ${
                tab === t.k
                  ? 'border-[var(--lime)] text-[var(--head)]'
                  : 'border-transparent text-[var(--muted)] hover:text-[var(--head)]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">
          {/* Left main tab body */}
          <div className="xl:col-span-2 space-y-5">
            {tab === 'job' && (
              <>
                <section className="bg-white rounded-xl border border-[var(--line)] p-5 space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                    <div>
                      <div className="text-[var(--muted)]">Client</div>
                      <div className="font-bold text-[var(--head)] mt-0.5">{job.client.name}</div>
                    </div>
                    <div>
                      <div className="text-[var(--muted)]">Site</div>
                      <Link to={`/sites/${job.site.id}`} className="font-bold text-[var(--head)] hover:underline">
                        {job.site.name} {job.site.postcode ? `(${job.site.postcode})` : ''}
                      </Link>
                      {job.site.address && <div className="text-[11px] text-[var(--muted)]">{job.site.address}</div>}
                    </div>
                  </div>
                  {job.site.accessNotes && (
                    <div className="p-3 rounded-lg bg-[var(--soft)] text-xs text-[var(--ink)]">
                      <span className="font-semibold text-[var(--head)]">Access notes: </span>
                      {job.site.accessNotes}
                    </div>
                  )}
                  {job.description && (
                    <div className="text-xs text-[var(--ink)] whitespace-pre-wrap border-t border-[var(--line2)] pt-3">
                      {job.description}
                    </div>
                  )}
                </section>

                {/* Office notes for engineer + internal notes */}
                <section className="bg-white rounded-xl border border-[var(--line)] p-5 space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <label className="text-xs font-bold text-[var(--head)]">Notes for engineer</label>
                        <label className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[var(--amberInk)] cursor-pointer">
                          <input
                            type="checkbox"
                            checked={engNoteImp}
                            onChange={(e) => setEngNoteImp(e.target.checked)}
                            className="accent-[var(--amber)]"
                          />
                          Important
                        </label>
                      </div>
                      <textarea
                        rows={3}
                        value={engNote}
                        onChange={(e) => setEngNote(e.target.value)}
                        className="w-full px-3 py-2 text-xs rounded-lg border border-[var(--line)]"
                        placeholder="Shown on engineer's mobile job card..."
                      />
                    </div>
                    <div className="space-y-2">
                      <label className="block text-xs font-bold text-[var(--head)]">Internal office notes</label>
                      <textarea
                        rows={3}
                        value={intNote}
                        onChange={(e) => setIntNote(e.target.value)}
                        className="w-full px-3 py-2 text-xs rounded-lg border border-[var(--line)]"
                        placeholder="Office-only admin notes..."
                      />
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[var(--line2)]">
                    <div className="flex flex-wrap gap-4 text-xs">
                      <label className="inline-flex items-center gap-1.5 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={job.awaitingPo}
                          onChange={(e) => patchJob({ awaitingPo: e.target.checked })}
                          className="accent-[var(--lime)]"
                        />
                        Awaiting PO
                      </label>
                      <label className="inline-flex items-center gap-1.5 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={job.ramsRequired}
                          onChange={(e) => patchJob({ ramsRequired: e.target.checked })}
                          className="accent-[var(--lime)]"
                        />
                        RAMS required
                      </label>
                      <label className="inline-flex items-center gap-1.5 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={job.ramsSent}
                          onChange={(e) => patchJob({ ramsSent: e.target.checked })}
                          className="accent-[var(--lime)]"
                        />
                        RAMS sent
                      </label>
                      <label className="inline-flex items-center gap-1.5 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={job.whatsappGroup}
                          onChange={(e) => patchJob({ whatsappGroup: e.target.checked })}
                          className="accent-[var(--lime)]"
                        />
                        WhatsApp group
                      </label>
                    </div>
                    <Button
                      onClick={() =>
                        patchJob({
                          officeNotesForEngineer: engNote || null,
                          engineerNoteImportant: engNoteImp,
                          internalNotes: intNote || null,
                        })
                      }
                      disabled={saving}
                    >
                      Save notes
                    </Button>
                  </div>
                </section>

                {/* Return visit & Extra works requested by site */}
                <section className="bg-white rounded-xl border border-[var(--line)] p-5 space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="p-3.5 rounded-xl bg-[var(--soft)] border border-[var(--line2)] space-y-2">
                      <label className="flex items-center gap-2 text-xs font-bold text-[var(--head)] cursor-pointer">
                        <input
                          type="checkbox"
                          checked={job.returnVisit}
                          onChange={(e) => patchJob({ returnVisit: e.target.checked })}
                          className="accent-[var(--lime)]"
                        />
                        Return visit needed
                      </label>
                      <textarea
                        rows={2}
                        value={retDesc}
                        onChange={(e) => setRetDesc(e.target.value)}
                        placeholder="Parts / access / return details..."
                        className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-[var(--line)] bg-white"
                      />
                    </div>
                    <div className="p-3.5 rounded-xl bg-[var(--soft)] border border-[var(--line2)] space-y-2">
                      <label className="flex items-center gap-2 text-xs font-bold text-[var(--head)] cursor-pointer">
                        <input
                          type="checkbox"
                          checked={job.extraWorks}
                          onChange={(e) => patchJob({ extraWorks: e.target.checked })}
                          className="accent-[var(--lime)]"
                        />
                        Extra works requested on site
                      </label>
                      <input
                        value={extBy}
                        onChange={(e) => setExtBy(e.target.value)}
                        placeholder="Requested by (site contact)"
                        className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-[var(--line)] bg-white"
                      />
                      <textarea
                        rows={2}
                        value={extDesc}
                        onChange={(e) => setExtDesc(e.target.value)}
                        placeholder="Extra works description..."
                        className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-[var(--line)] bg-white"
                      />
                    </div>
                  </div>
                  <div className="flex justify-end">
                    <Button
                      variant="secondary"
                      onClick={() =>
                        patchJob({
                          returnVisitDesc: retDesc || null,
                          extraWorksDesc: extDesc || null,
                          extraWorksBy: extBy || null,
                        })
                      }
                    >
                      Save return / extra works
                    </Button>
                  </div>
                </section>

                {/* Assets on this job */}
                <section className="bg-white rounded-xl border border-[var(--line)] p-5 space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-bold text-[var(--head)]">
                      Assets on this job ({job.jobAssets?.length || 0})
                    </h3>
                    <Button
                      variant="secondary"
                      onClick={() => {
                        setPickedAssets((job.jobAssets || []).map((ja) => ja.assetId));
                        setAssetModalOpen(true);
                      }}
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Attach assets</span>
                    </Button>
                  </div>
                  {!job.jobAssets?.length ? (
                    <div className="text-xs text-[var(--muted)]">No assets linked to this job yet.</div>
                  ) : (
                    <div className="divide-y divide-[var(--line2)] border border-[var(--line2)] rounded-lg">
                      {job.jobAssets.map((ja) => (
                        <div key={ja.id} className="px-3 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                          <div>
                            <div className="font-semibold text-[var(--head)]">
                              {ja.asset.name}{' '}
                              <span className="font-mono text-[11px] text-[var(--muted)]">({ja.asset.assetTag})</span>
                            </div>
                            <div className="text-[11px] text-[var(--muted)]">
                              {ja.asset.category} {ja.asset.location ? `· ${ja.asset.location}` : ''}
                            </div>
                          </div>
                          <div className="flex items-center gap-2">
                            <span
                              className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                                ja.formStatus === 'PASS'
                                  ? 'bg-[var(--limeSoft)] text-[var(--limeInk)]'
                                  : ja.formStatus === 'FAIL'
                                    ? 'bg-[var(--redSoft)] text-[var(--redInk)]'
                                    : 'bg-[var(--soft)] text-[var(--muted)]'
                              }`}
                            >
                              {ja.formStatus}
                            </span>
                            <Button variant="secondary" onClick={() => setActiveSheetAsset(ja)}>
                              {ja.certificateHtml ? 'Certificate / Edit' : 'Fill service sheet'}
                            </Button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </section>

                {/* Photos & Attachments */}
                <section className="bg-white rounded-xl border border-[var(--line)] p-5 space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-bold text-[var(--head)]">
                      Photos, Signatures & Attachments ({job.attachments?.length || 0})
                    </h3>
                    <label className="px-3 py-1.5 rounded-lg bg-[var(--soft)] border border-[var(--line)] text-xs font-semibold text-[var(--head)] cursor-pointer hover:bg-[var(--line2)]">
                      + Upload photo
                      <input type="file" accept="image/*" onChange={uploadPhoto} className="hidden" />
                    </label>
                  </div>
                  {!job.attachments?.length ? (
                    <div className="text-xs text-[var(--muted)]">No attachments uploaded yet.</div>
                  ) : (
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                      {job.attachments.map((att) => (
                        <div key={att.id} className="rounded-lg border border-[var(--line2)] overflow-hidden bg-[var(--soft)]">
                          <img src={att.dataUrl} alt={att.filename} className="w-full h-24 object-cover bg-white" />
                          <div className="p-2 text-[11px]">
                            <div className="font-semibold text-[var(--head)] truncate">{att.filename}</div>
                            <div className="text-[10px] text-[var(--muted)]">{att.kind}</div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </section>
              </>
            )}

            {tab === 'schedule' && (
              <section className="bg-white rounded-xl border border-[var(--line)] p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold text-[var(--head)]">Booked Visits</h3>
                  <Link
                    to="/schedule"
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--limeInk)] hover:underline"
                  >
                    <Calendar className="w-3.5 h-3.5" /> Open full diary
                  </Link>
                </div>

                {!job.visits?.length ? (
                  <div className="text-xs text-[var(--muted)] py-2">No visits booked on this job yet.</div>
                ) : (
                  <div className="divide-y divide-[var(--line2)] border border-[var(--line2)] rounded-xl">
                    {job.visits.map((v) => (
                      <div key={v.id} className="p-3.5 flex flex-wrap items-center justify-between gap-3 text-xs">
                        <div className="flex items-center gap-3">
                          <Avatar initials={v.engineer.code} color={v.engineer.avatarColor} />
                          <div>
                            <div className="font-bold text-[var(--head)]">
                              {v.engineer.name} · {v.date} ({v.startTime}–{v.endTime})
                            </div>
                            <div className="text-[11px] text-[var(--muted)]">
                              Outcome: <span className="font-semibold text-[var(--head)]">{v.outcome}</span>
                              {v.isReturn && ' · Return visit'}
                              {v.onSiteMins > 0 && ` · ${v.onSiteMins}m on site`}
                            </div>
                            {v.workCarriedOut && (
                              <div className="text-[11px] text-[var(--ink)] mt-1">{v.workCarriedOut}</div>
                            )}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => removeVisit(v.id)}
                          className="p-1.5 rounded-lg text-[var(--muted)] hover:text-[var(--redInk)] hover:bg-[var(--redSoft)]"
                          title="Delete visit"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                <form onSubmit={bookVisit} className="p-4 rounded-xl bg-[var(--soft)] border border-[var(--line2)] space-y-3">
                  <div className="text-xs font-bold text-[var(--head)]">+ Book visit</div>
                  <div className="flex flex-wrap gap-2">
                    {engineers.map((eng) => {
                      const active = vEngIds.includes(eng.id);
                      return (
                        <button
                          key={eng.id}
                          type="button"
                          onClick={() =>
                            setVEngIds((prev) =>
                              prev.includes(eng.id) ? prev.filter((x) => x !== eng.id) : [...prev, eng.id],
                            )
                          }
                          className={`px-2.5 py-1 rounded-lg text-xs font-medium border ${
                            active
                              ? 'bg-[var(--limeSoft)] border-[var(--lime)] text-[var(--limeInk)]'
                              : 'bg-white border-[var(--line)] text-[var(--ink)]'
                          }`}
                        >
                          {eng.code} · {eng.name}
                        </button>
                      );
                    })}
                  </div>
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <input
                      type="date"
                      required
                      value={vDate}
                      onChange={(e) => setVDate(e.target.value)}
                      className="px-2.5 py-1.5 rounded-lg border border-[var(--line)] bg-white"
                    />
                    <input
                      type="time"
                      required
                      value={vStart}
                      onChange={(e) => setVStart(e.target.value)}
                      className="px-2.5 py-1.5 rounded-lg border border-[var(--line)] bg-white"
                    />
                    <input
                      type="time"
                      required
                      value={vEnd}
                      onChange={(e) => setVEnd(e.target.value)}
                      className="px-2.5 py-1.5 rounded-lg border border-[var(--line)] bg-white"
                    />
                    <label className="inline-flex items-center gap-1.5 px-2">
                      <input
                        type="checkbox"
                        checked={vReturn}
                        onChange={(e) => setVReturn(e.target.checked)}
                        className="accent-[var(--lime)]"
                      />
                      Return visit
                    </label>
                    <Button type="submit" disabled={vEngIds.length === 0}>
                      Book visit
                    </Button>
                  </div>
                </form>
              </section>
            )}

            {tab === 'costs' && (
              <section className="bg-white rounded-xl border border-[var(--line)] p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold text-[var(--head)]">Job Costs & Sell Lines</h3>
                  <div className="text-xs text-[var(--muted)]">
                    Cost: <span className="font-bold text-[var(--head)] num">{formatGBP(netCost)}</span> · Sell:{' '}
                    <span className="font-bold text-[var(--limeInk)] num">{formatGBP(netSell)}</span>
                  </div>
                </div>

                <div className="overflow-x-auto border border-[var(--line2)] rounded-xl">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-[var(--soft)] text-[var(--muted)] border-b border-[var(--line2)]">
                      <tr>
                        <th className="px-3 py-2">Description</th>
                        <th className="px-3 py-2 text-right">Qty</th>
                        <th className="px-3 py-2 text-right">Unit Cost</th>
                        <th className="px-3 py-2 text-right">Markup %</th>
                        <th className="px-3 py-2 text-right">Unit Sell</th>
                        <th className="px-3 py-2 text-right">Line Sell</th>
                        <th className="px-3 py-2 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--line2)]">
                      {costLines.length === 0 ? (
                        <tr>
                          <td colSpan={7} className="px-3 py-6 text-center text-[var(--muted)]">
                            No cost lines yet. Add parts, labour, or van stock below.
                          </td>
                        </tr>
                      ) : (
                        costLines.map((l, idx) => (
                          <tr key={l.id} className={l.kind === 'heading' ? 'bg-[var(--soft)] font-bold' : ''}>
                            <td className="px-3 py-2">
                              <div className="flex items-center gap-1.5">
                                <span className="text-[var(--head)]">{l.description}</span>
                                {l.tbc && (
                                  <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-[var(--amberSoft)] text-[var(--amberInk)] text-[10px] font-bold">
                                    <AlertTriangle className="w-3 h-3" /> Cost TBC
                                  </span>
                                )}
                              </div>
                            </td>
                            <td className="px-3 py-2 text-right num">{l.kind === 'item' ? l.qty : '—'}</td>
                            <td className="px-3 py-2 text-right num">
                              {l.kind === 'item' ? formatGBP(l.unitCost) : '—'}
                            </td>
                            <td className="px-3 py-2 text-right num">{l.kind === 'item' ? `${l.markupPct}%` : '—'}</td>
                            <td className="px-3 py-2 text-right num">
                              {l.kind === 'item' ? formatGBP(l.unitSell) : '—'}
                            </td>
                            <td className="px-3 py-2 text-right font-bold num">
                              {l.kind === 'item' ? formatGBP(l.qty * l.unitSell) : '—'}
                            </td>
                            <td className="px-3 py-2 text-right">
                              <div className="inline-flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => moveCostLine(idx, -1)}
                                  className="p-1 text-[var(--muted)] hover:text-[var(--head)]"
                                >
                                  <ArrowUp className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => moveCostLine(idx, 1)}
                                  className="p-1 text-[var(--muted)] hover:text-[var(--head)]"
                                >
                                  <ArrowDown className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => removeCostLine(l)}
                                  className="p-1 text-[var(--muted)] hover:text-[var(--redInk)]"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                    <tfoot className="bg-[var(--soft)] border-t border-[var(--line)] text-xs">
                      <tr>
                        <td colSpan={5} className="px-3 py-2 text-right font-semibold text-[var(--muted)]">
                          Net / VAT (20%) / Gross
                        </td>
                        <td colSpan={2} className="px-3 py-2 text-right font-extrabold text-[var(--head)] num">
                          {formatGBP(netSell)} / {formatGBP(vatTotal)} / {formatGBP(grossSell)}
                        </td>
                      </tr>
                    </tfoot>
                  </table>
                </div>

                <form onSubmit={addCostLine} className="p-3.5 rounded-xl bg-[var(--soft)] border border-[var(--line2)] space-y-2.5 text-xs">
                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      value={costKind}
                      onChange={(e) => setCostKind(e.target.value as 'item' | 'heading' | 'text')}
                      className="px-2.5 py-1.5 rounded-lg border border-[var(--line)] bg-white"
                    >
                      <option value="item">Item / Labour</option>
                      <option value="heading">Section Heading</option>
                      <option value="text">Text Note</option>
                    </select>
                    {costKind === 'item' && (
                      <select
                        value={costStockId}
                        onChange={(e) => {
                          setCostStockId(e.target.value);
                          const item = stockItems.find((s) => String(s.id) === e.target.value);
                          if (item) {
                            setCostDesc(`${item.name} (${item.sku})`);
                            setCostUnit(String(item.unitCost));
                          }
                        }}
                        className="px-2.5 py-1.5 rounded-lg border border-[var(--line)] bg-white max-w-[220px]"
                      >
                        <option value="">Or pick from van/warehouse stock...</option>
                        {stockItems.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.sku} · {s.name} ({s.qty} left)
                          </option>
                        ))}
                      </select>
                    )}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                    <input
                      required
                      value={costDesc}
                      onChange={(e) => setCostDesc(e.target.value)}
                      placeholder="Description..."
                      className="sm:col-span-5 px-2.5 py-1.5 rounded-lg border border-[var(--line)] bg-white"
                    />
                    {costKind === 'item' && (
                      <>
                        <input
                          type="number"
                          step="0.1"
                          value={costQty}
                          onChange={(e) => setCostQty(e.target.value)}
                          placeholder="Qty"
                          className="sm:col-span-2 px-2.5 py-1.5 rounded-lg border border-[var(--line)] bg-white"
                        />
                        <input
                          type="number"
                          step="0.01"
                          value={costUnit}
                          onChange={(e) => setCostUnit(e.target.value)}
                          placeholder="Cost £"
                          className="sm:col-span-2 px-2.5 py-1.5 rounded-lg border border-[var(--line)] bg-white"
                        />
                        <input
                          type="number"
                          step="1"
                          value={costMarkup}
                          onChange={(e) => setCostMarkup(e.target.value)}
                          placeholder="Markup %"
                          className="sm:col-span-2 px-2.5 py-1.5 rounded-lg border border-[var(--line)] bg-white"
                        />
                      </>
                    )}
                    <Button type="submit" className="sm:col-span-1">
                      Add
                    </Button>
                  </div>
                </form>
              </section>
            )}

            {tab === 'pos' && (
              <section className="bg-white rounded-xl border border-[var(--line)] p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold text-[var(--head)]">Purchase Orders</h3>
                  <Button onClick={() => setPoModal(true)}>
                    <Plus className="w-3.5 h-3.5" /> Raise PO
                  </Button>
                </div>
                {!job.purchaseOrders?.length ? (
                  <div className="text-xs text-[var(--muted)]">No purchase orders raised on this job.</div>
                ) : (
                  <div className="divide-y divide-[var(--line2)] border border-[var(--line2)] rounded-xl">
                    {job.purchaseOrders.map((po) => (
                      <div key={po.id} className="p-3.5 flex items-center justify-between text-xs">
                        <div>
                          <div className="font-bold text-[var(--head)]">
                            {po.poNumber} · {po.supplier}
                          </div>
                          <div className="text-[11px] text-[var(--muted)]">
                            {po.description} · {po.deliveryType || 'Collection'}
                          </div>
                        </div>
                        <div className="text-right">
                          <div className="font-bold text-[var(--head)] num">{formatGBP(po.total)}</div>
                          <div className="text-[10px] font-semibold text-[var(--muted)]">{po.status}</div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            )}
          </div>

          {/* Right sticky Activity sidebar */}
          <aside className="bg-white rounded-xl border border-[var(--line)] p-4 flex flex-col h-fit xl:sticky xl:top-20 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-[var(--head)]">Activity & Notes</h3>
              <span className="text-[11px] text-[var(--muted)]">{activities.length}</span>
            </div>

            <div className="flex flex-wrap gap-1">
              {(['all', 'notes', 'status', 'visits', 'money'] as const).map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setActFilter(f)}
                  className={`px-2 py-0.5 rounded-full text-[11px] font-semibold capitalize ${
                    actFilter === f
                      ? 'bg-[var(--limeSoft)] text-[var(--limeInk)]'
                      : 'bg-[var(--soft)] text-[var(--muted)]'
                  }`}
                >
                  {f}
                </button>
              ))}
            </div>

            <form onSubmit={addNote} className="flex gap-1.5">
              <input
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Add activity note..."
                className="flex-1 px-2.5 py-1.5 text-xs rounded-lg border border-[var(--line)]"
              />
              <Button type="submit">Add</Button>
            </form>

            <div className="divide-y divide-[var(--line2)] max-h-[440px] overflow-y-auto">
              {activities.map((a) => (
                <div key={a.id} className="py-2.5 text-xs">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="font-bold text-[var(--head)]">{a.actorName}</span>
                    <span className="text-[var(--faint)]">{formatDateTime(a.createdAt)}</span>
                  </div>
                  <div className="text-[var(--ink)] mt-0.5">{a.message}</div>
                </div>
              ))}
            </div>
          </aside>
        </div>
      </div>

      {/* Attach Assets Modal */}
      <Modal open={assetModalOpen} title="Attach Site Assets to Job" onClose={() => setAssetModalOpen(false)}>
        <div className="space-y-3 text-xs">
          {siteAssets.length === 0 ? (
            <div className="text-[var(--muted)]">No assets registered for this site yet.</div>
          ) : (
            <div className="max-h-64 overflow-y-auto space-y-1.5">
              {siteAssets.map((a) => (
                <label
                  key={a.id}
                  className="flex items-center gap-2 p-2 rounded-lg border border-[var(--line2)] cursor-pointer hover:bg-[var(--soft)]"
                >
                  <input
                    type="checkbox"
                    checked={pickedAssets.includes(a.id)}
                    onChange={() =>
                      setPickedAssets((prev) =>
                        prev.includes(a.id) ? prev.filter((x) => x !== a.id) : [...prev, a.id],
                      )
                    }
                    className="accent-[var(--lime)]"
                  />
                  <span className="font-semibold text-[var(--head)]">{a.name}</span>
                  <span className="text-[var(--muted)] ml-auto">{a.assetTag}</span>
                </label>
              ))}
            </div>
          )}
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setAssetModalOpen(false)}>
              Cancel
            </Button>
            <Button
              onClick={async () => {
                await api(`/jobs/${job.id}/assets`, {
                  method: 'POST',
                  body: JSON.stringify({ assetIds: pickedAssets }),
                });
                setAssetModalOpen(false);
                load();
              }}
            >
              Save Assets
            </Button>
          </div>
        </div>
      </Modal>

      {/* Raise PO Modal */}
      <Modal open={poModal} title="Raise Purchase Order" onClose={() => setPoModal(false)}>
        <form onSubmit={submitPo} className="space-y-3 text-xs">
          <div>
            <label className="block font-semibold text-[var(--head)] mb-1">Supplier</label>
            <input
              required
              value={poSupplier}
              onChange={(e) => setPoSupplier(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-[var(--line)]"
              placeholder="e.g. ADI Global"
            />
          </div>
          <div>
            <label className="block font-semibold text-[var(--head)] mb-1">Description</label>
            <input
              required
              value={poDesc}
              onChange={(e) => setPoDesc(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-[var(--line)]"
              placeholder="Parts / equipment"
            />
          </div>
          <div className="grid grid-cols-3 gap-2">
            <div>
              <label className="block font-semibold text-[var(--head)] mb-1">Qty</label>
              <input
                type="number"
                min={1}
                value={poQty}
                onChange={(e) => setPoQty(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-[var(--line)]"
              />
            </div>
            <div>
              <label className="block font-semibold text-[var(--head)] mb-1">Unit Cost £</label>
              <input
                type="number"
                step="0.01"
                value={poPrice}
                onChange={(e) => setPoPrice(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-[var(--line)]"
              />
            </div>
            <div>
              <label className="block font-semibold text-[var(--head)] mb-1">Fulfilment</label>
              <select
                value={poDelivery}
                onChange={(e) => setPoDelivery(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-[var(--line)] bg-white"
              >
                <option value="Collection">Collection</option>
                <option value="Delivery">Delivery</option>
              </select>
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setPoModal(false)}>
              Cancel
            </Button>
            <Button type="submit">Raise PO</Button>
          </div>
        </form>
      </Modal>

      <ServiceSheetModal
        open={Boolean(activeSheetAsset)}
        job={job}
        jobAsset={activeSheetAsset}
        onClose={() => setActiveSheetAsset(null)}
        onSaved={load}
      />
    </Layout>
  );
}
