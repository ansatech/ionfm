import React, { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Calendar,
  Check,
  FileText,
  Plus,
  Receipt,
  Trash2,
  Upload,
} from 'lucide-react';
import { Layout } from '../components/Layout';
import { ScheduleJobModal } from '../components/jobs';
import { ServiceSheetModal } from '../components/jobs/ServiceSheetModal';
import { SlaCell } from '../components/jobs/SlaCell';
import { Avatar, Button, Modal, TypeBadge } from '../components/ui';
import { useWorkspace } from '../context/WorkspaceContext';
import { api, type Engineer, type Job, type JobAssetItem, type JobCostLine } from '../lib/api';
import {
  CATEGORIES,
  formatDateTime,
  formatGBP,
  type JobStatus,
  type JobType,
  PRIORITY_META,
  STATUS_META,
  STATUS_ORDER,
} from '../lib/constants';

type JobTab = 'details' | 'assets' | 'schedule' | 'costs' | 'pos' | 'docs' | 'activity';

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
  const { openTab, closeTab } = useWorkspace();

  const [job, setJob] = useState<Job | null>(null);
  const [engineers, setEngineers] = useState<Engineer[]>([]);
  const [siteAssets, setSiteAssets] = useState<SiteAssetOpt[]>([]);
  const [stockItems, setStockItems] = useState<StockOpt[]>([]);
  const [tab, setTab] = useState<JobTab>('details');
  const [saving, setSaving] = useState(false);

  // Header & Details editable fields
  const [jobTitle, setJobTitle] = useState('');
  const [orderRef, setOrderRef] = useState('');
  const [jobDesc, setJobDesc] = useState('');
  const [engNote, setEngNote] = useState('');
  const [engNoteImp, setEngNoteImp] = useState(false);
  const [intNote, setIntNote] = useState('');
  const [retDesc, setRetDesc] = useState('');
  const [extDesc, setExtDesc] = useState('');
  const [extBy, setExtBy] = useState('');

  // Activity tab
  const [note, setNote] = useState('');
  const [actFilter, setActFilter] = useState('all');

  // Asset attachment & BS sheet modal
  const [assetModalOpen, setAssetModalOpen] = useState(false);
  const [pickedAssets, setPickedAssets] = useState<number[]>([]);
  const [activeSheetAsset, setActiveSheetAsset] = useState<JobAssetItem | null>(null);

  // Visit booking form
  const [scheduleModalOpen, setScheduleModalOpen] = useState(false);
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
    setJobTitle(j.name || '');
    setOrderRef(j.orderRef || '');
    setJobDesc(j.description || '');
    setEngNote(j.officeNotesForEngineer || '');
    setEngNoteImp(Boolean(j.engineerNoteImportant));
    setIntNote(j.internalNotes || '');
    setRetDesc(j.returnVisitDesc || '');
    setExtDesc(j.extraWorksDesc || '');
    setExtBy(j.extraWorksBy || '');
    openTab({
      key: `job-${j.jobNumber}`,
      label: j.name,
      jobNumber: j.jobNumber,
      jobType: j.type,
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

  async function saveAllEdits(closeAfter = false) {
    if (!job) return;
    await patchJob({
      name: jobTitle.trim() || job.name,
      orderRef: orderRef.trim() || null,
      description: jobDesc,
      officeNotesForEngineer: engNote,
      engineerNoteImportant: engNoteImp,
      internalNotes: intNote,
      returnVisitDesc: retDesc,
      extraWorksDesc: extDesc,
      extraWorksBy: extBy,
    });
    if (closeAfter) {
      closeTab(`job-${job.jobNumber}`);
      navigate('/jobs');
    }
  }

  async function uploadAttachment(e: React.ChangeEvent<HTMLInputElement>, kind: 'photo' | 'doc' = 'photo') {
    const file = e.target.files?.[0];
    if (!job || !file) return;
    const reader = new FileReader();
    reader.onload = async () => {
      if (typeof reader.result !== 'string') return;
      await api(`/jobs/${job.id}/attachments`, {
        method: 'POST',
        body: JSON.stringify({
          kind,
          filename: file.name,
          mimeType: file.type || 'application/octet-stream',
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
        <div className="ion-card p-8 text-sm text-[var(--muted)]">Loading job...</div>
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

  const bookedStaff = job.assignments.length
    ? job.assignments.map((a) => a.engineer)
    : Array.from(new Map((job.visits || []).map((v) => [v.engineer.id, v.engineer])).values());

  const TABS: [JobTab, string, number?][] = [
    ['details', 'Details'],
    ['assets', 'Assets', (job.jobAssets || []).length],
    ['schedule', 'Schedule', (job.visits || []).length],
    ['costs', 'Costs', costLines.filter((l) => l.kind === 'item').length],
    ['pos', 'Purchase orders', (job.purchaseOrders || []).length],
    ['docs', 'Documents', (job.attachments || []).length],
    ['activity', 'Activity', (job.activities || []).length],
  ];

  return (
    <Layout
      title={`Job #${job.jobNumber}`}
      headerActions={
        <>
          <Button variant="secondary" onClick={() => navigate('/jobs')}>
            <ArrowLeft className="w-3.5 h-3.5" /> Cancel
          </Button>
          <Button variant="secondary" onClick={() => saveAllEdits(false)} disabled={saving}>
            <Check className="w-3.5 h-3.5" /> {saving ? 'Saving...' : 'Save'}
          </Button>
          <Button onClick={() => saveAllEdits(true)} disabled={saving}>
            Save and finish
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        {/* Sticky Job Summary Header Card */}
        <section className="ion-card p-6 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex-1 min-w-[260px] space-y-2">
              <div className="flex flex-wrap items-center gap-2.5">
                <TypeBadge type={job.type} />
                <select
                  value={job.type}
                  onChange={(e) => patchJob({ type: e.target.value as JobType })}
                  className="h-7 px-2 rounded-lg border border-[var(--line)] bg-[var(--soft)] text-xs font-bold text-[var(--head)]"
                >
                  <option value="CALL">Call-out</option>
                  <option value="SERVICE">PPM</option>
                  <option value="PROJECT">Project</option>
                  <option value="INSTALL">Install</option>
                  <option value="QUOTE">Quote</option>
                </select>
                <span className="text-lg font-extrabold text-[var(--head)] num">#{job.jobNumber}</span>
                <span className="text-xs font-semibold text-[var(--muted)]">{job.category}</span>
              </div>
              <input
                value={jobTitle}
                onChange={(e) => setJobTitle(e.target.value)}
                onBlur={() => {
                  if (jobTitle.trim() && jobTitle.trim() !== job.name) {
                    patchJob({ name: jobTitle.trim() });
                  }
                }}
                className="w-full text-[22px] font-extrabold text-[var(--head)] tracking-[-0.4px] bg-transparent border border-transparent hover:border-[var(--line)] focus:border-[var(--limeDeep)] focus:bg-[var(--soft)] rounded-xl px-2 -mx-2 py-0.5 focus:outline-none"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <select
                value={job.status}
                onChange={(e) => patchJob({ status: e.target.value as JobStatus, subStatus: null })}
                className="h-9 px-3.5 rounded-full text-xs font-bold border border-transparent cursor-pointer"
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
                  value={job.subStatus || ''}
                  onChange={(e) => patchJob({ subStatus: e.target.value || null })}
                  className="h-9 px-3 rounded-full text-xs font-semibold border border-[var(--line)] bg-white text-[var(--head)]"
                >
                  <option value="">Sub-status...</option>
                  {st.subs.map((sub) => (
                    <option key={sub} value={sub}>
                      {sub}
                    </option>
                  ))}
                </select>
              )}

              <Button variant="secondary" onClick={raiseInvoice}>
                <Receipt className="w-4 h-4" /> Raise invoice
              </Button>
            </div>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-5 gap-4 pt-3 border-t border-[var(--line2)] text-xs">
            <div>
              <div className="text-[var(--muted)] font-semibold mb-0.5">Client</div>
              <Link
                to={`/clients?id=${job.clientId}`}
                className="text-[13.5px] font-bold text-[var(--head)] hover:underline"
              >
                {job.client.name}
              </Link>
            </div>

            <div>
              <div className="text-[var(--muted)] font-semibold mb-0.5">Site</div>
              <Link
                to={`/sites/${job.siteId}`}
                className="text-[13.5px] font-bold text-[var(--head)] hover:underline"
              >
                {job.site.name}
              </Link>
              {job.site.postcode && (
                <div className="text-[11.5px] text-[var(--muted)] num">{job.site.postcode}</div>
              )}
            </div>

            <div>
              <div className="text-[var(--muted)] font-semibold mb-0.5">Order no.</div>
              <input
                value={orderRef}
                onChange={(e) => setOrderRef(e.target.value)}
                onBlur={() => {
                  if ((orderRef.trim() || null) !== (job.orderRef || null)) {
                    patchJob({ orderRef: orderRef.trim() || null });
                  }
                }}
                placeholder="Add order ref..."
                className="w-full h-7 px-2 -mx-2 rounded-lg bg-transparent hover:bg-[var(--soft)] focus:bg-[var(--soft)] text-[13px] font-bold text-[var(--head)] num focus:outline-none"
              />
            </div>

            <div>
              <div className="text-[var(--muted)] font-semibold mb-1">Priority &amp; target</div>
              <SlaCell
                priority={job.priority}
                createdAt={job.createdAt}
                targetAt={job.targetAt}
                completedAt={job.completedAt}
                noTarget={job.noTarget}
                status={job.status}
              />
            </div>

            <div className="flex items-center justify-between gap-3">
              <div>
                <div className="text-[var(--muted)] font-semibold mb-0.5">Value (net)</div>
                <div className="text-[16px] font-extrabold text-[var(--head)] num">
                  {formatGBP(job.value)}
                </div>
              </div>
              <div className="flex -space-x-2">
                {bookedStaff.map((eng) => (
                  <Avatar
                    key={eng.id}
                    initials={eng.code}
                    color={eng.avatarColor}
                    size="sm"
                    title={eng.name}
                  />
                ))}
              </div>
            </div>
          </div>

          {/* Flags toggle strip */}
          <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[var(--line2)]">
            <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-[var(--line)] bg-[var(--soft)] text-xs font-bold cursor-pointer">
              <input
                type="checkbox"
                checked={job.awaitingPo}
                onChange={(e) => patchJob({ awaitingPo: e.target.checked })}
                className="accent-[var(--limeDeep)]"
              />
              Awaiting client PO
            </label>
            <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-[var(--line)] bg-[var(--soft)] text-xs font-bold cursor-pointer">
              <input
                type="checkbox"
                checked={job.ramsRequired}
                onChange={(e) => patchJob({ ramsRequired: e.target.checked })}
                className="accent-[var(--limeDeep)]"
              />
              RAMS required
            </label>
            {job.ramsRequired && (
              <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-[var(--limeLine)] bg-[var(--limeSoft)] text-xs font-bold text-[var(--limeInk)] cursor-pointer">
                <input
                  type="checkbox"
                  checked={job.ramsSent}
                  onChange={(e) => patchJob({ ramsSent: e.target.checked })}
                  className="accent-[var(--limeDeep)]"
                />
                RAMS sent
              </label>
            )}
            <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-[var(--line)] bg-[var(--soft)] text-xs font-bold cursor-pointer">
              <input
                type="checkbox"
                checked={job.returnVisit}
                onChange={(e) => patchJob({ returnVisit: e.target.checked })}
                className="accent-[var(--limeDeep)]"
              />
              Return visit
            </label>
            <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-[var(--line)] bg-[var(--soft)] text-xs font-bold cursor-pointer">
              <input
                type="checkbox"
                checked={job.extraWorks}
                onChange={(e) => patchJob({ extraWorks: e.target.checked })}
                className="accent-[var(--limeDeep)]"
              />
              Extra works
            </label>
          </div>
        </section>

        {/* Main 7-Tab Card */}
        <section className="ion-card overflow-hidden">
          <div className="ion-tabs" role="tablist">
            {TABS.map(([k, label, cnt]) => (
              <button
                key={k}
                type="button"
                onClick={() => {
                  setTab(k);
                  if (k === 'schedule') setScheduleModalOpen(true);
                }}
                className={`ion-tab ${tab === k ? 'on' : ''}`}
              >
                <span>{label}</span>
                {cnt !== undefined && <span className="c num">{cnt}</span>}
              </button>
            ))}
          </div>

          <div className="p-6">
            {/* TAB 1: DETAILS */}
            {tab === 'details' && (
              <div className="grid lg:grid-cols-2 gap-6">
                <div className="space-y-4">
                  <div className="grid sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-bold text-[var(--muted)] mb-1">Category</label>
                      <select
                        value={job.category}
                        onChange={(e) => patchJob({ category: e.target.value })}
                        className="w-full h-10 px-3 rounded-[12px] border border-[var(--line)] bg-white text-[13px] font-semibold"
                      >
                        {CATEGORIES.map((c) => (
                          <option key={c} value={c}>
                            {c}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-[var(--muted)] mb-1">Priority</label>
                      <select
                        value={job.priority}
                        onChange={(e) => patchJob({ priority: Number(e.target.value) })}
                        className="w-full h-10 px-3 rounded-[12px] border border-[var(--line)] bg-white text-[13px] font-semibold"
                      >
                        {[1, 2, 3, 4, 5, 6, 7].map((p) => (
                          <option key={p} value={p}>
                            P{p} · {PRIORITY_META[p]?.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-[var(--muted)] mb-1">
                      Work description
                    </label>
                    <textarea
                      rows={4}
                      value={jobDesc}
                      onChange={(e) => setJobDesc(e.target.value)}
                      className="w-full p-3 rounded-[12px] border border-[var(--line)] bg-white text-[13.5px]"
                    />
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="text-xs font-bold text-[var(--muted)]">
                        Office note for engineer (shown on app)
                      </label>
                      <label className="inline-flex items-center gap-1.5 text-xs font-bold text-[var(--redInk)] cursor-pointer">
                        <input
                          type="checkbox"
                          checked={engNoteImp}
                          onChange={(e) => setEngNoteImp(e.target.checked)}
                        />
                        Important banner
                      </label>
                    </div>
                    <textarea
                      rows={3}
                      value={engNote}
                      onChange={(e) => setEngNote(e.target.value)}
                      className={`w-full p-3 rounded-[12px] border text-[13px] ${
                        engNoteImp
                          ? 'border-[var(--redLine)] bg-[var(--redSoft)]/50'
                          : 'border-[var(--line)] bg-white'
                      }`}
                    />
                  </div>
                </div>

                <div className="space-y-4">
                  <div>
                    <label className="block text-xs font-bold text-[var(--muted)] mb-1">
                      Internal office notes
                    </label>
                    <textarea
                      rows={3}
                      value={intNote}
                      onChange={(e) => setIntNote(e.target.value)}
                      className="w-full p-3 rounded-[12px] border border-[var(--line)] bg-white text-[13px]"
                    />
                  </div>

                  <div className="p-4 rounded-[16px] bg-[var(--soft)] border border-[var(--line2)] space-y-2.5">
                    <div className="flex items-center gap-2 text-xs font-bold text-[var(--head)]">
                      <AlertTriangle className="w-4 h-4 text-[var(--amber)]" />
                      Return visit &amp; extra works notes
                    </div>
                    <input
                      value={retDesc}
                      onChange={(e) => setRetDesc(e.target.value)}
                      placeholder="Return visit reason / parts needed..."
                      className="w-full h-10 px-3 rounded-[12px] border border-[var(--line)] bg-white text-xs"
                    />
                    <div className="grid grid-cols-3 gap-2">
                      <input
                        value={extDesc}
                        onChange={(e) => setExtDesc(e.target.value)}
                        placeholder="Extra works carried out..."
                        className="col-span-2 h-10 px-3 rounded-[12px] border border-[var(--line)] bg-white text-xs"
                      />
                      <input
                        value={extBy}
                        onChange={(e) => setExtBy(e.target.value)}
                        placeholder="Approved by"
                        className="h-10 px-3 rounded-[12px] border border-[var(--line)] bg-white text-xs"
                      />
                    </div>
                  </div>

                  <div className="flex justify-end">
                    <Button onClick={() => saveAllEdits(false)} disabled={saving}>
                      <Check className="w-4 h-4" /> Save details
                    </Button>
                  </div>
                </div>
              </div>
            )}

            {/* TAB 2: ASSETS */}
            {tab === 'assets' && (
              <div className="space-y-4">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <div className="text-sm font-bold text-[var(--head)]">
                    Assets on this job ({(job.jobAssets || []).length})
                  </div>
                  <Button
                    size="sm"
                    onClick={() => {
                      setPickedAssets((job.jobAssets || []).map((a) => a.assetId));
                      setAssetModalOpen(true);
                    }}
                  >
                    <Plus className="w-3.5 h-3.5" /> Attach site assets
                  </Button>
                </div>

                {(job.jobAssets || []).length === 0 ? (
                  <div className="p-8 text-center text-xs text-[var(--muted)] bg-[var(--soft)] rounded-[16px]">
                    No site assets linked to this job yet.
                  </div>
                ) : (
                  <table className="ion-table text-xs">
                    <thead>
                      <tr>
                        <th>Asset</th>
                        <th>Tag</th>
                        <th>Category</th>
                        <th>Service sheet</th>
                        <th className="text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(job.jobAssets || []).map((ja) => (
                        <tr key={ja.id}>
                          <td className="font-bold text-[var(--head)]">{ja.asset.name}</td>
                          <td className="num text-[var(--muted)]">{ja.asset.assetTag}</td>
                          <td>{ja.asset.category}</td>
                          <td>
                            <span
                              className={`px-2.5 py-1 rounded-full text-[11px] font-bold ${
                                ja.formStatus === 'COMPLETED'
                                  ? 'bg-[var(--limeSoft)] text-[var(--limeInk)]'
                                  : 'bg-[var(--amberSoft)] text-[var(--amberInk)]'
                              }`}
                            >
                              {ja.formStatus}
                            </span>
                          </td>
                          <td className="text-right">
                            <Button
                              size="sm"
                              variant="secondary"
                              onClick={() => setActiveSheetAsset(ja)}
                            >
                              <FileText className="w-3.5 h-3.5" /> Service sheet
                            </Button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            )}

            {/* TAB 3: SCHEDULE / VISITS */}
            {tab === 'schedule' && (
              <div className="grid lg:grid-cols-[1fr_360px] gap-6">
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="text-sm font-bold text-[var(--head)]">
                      Booked visits ({(job.visits || []).length})
                    </div>
                    <Button type="button" onClick={() => setScheduleModalOpen(true)}>
                      <Calendar className="w-4 h-4" /> Open schedule diary
                    </Button>
                  </div>
                  {(job.visits || []).length === 0 ? (
                    <div className="p-8 text-center text-xs text-[var(--muted)] bg-[var(--soft)] rounded-[16px]">
                      No visits booked yet. Book one on the right.
                    </div>
                  ) : (
                    (job.visits || []).map((v) => (
                      <div
                        key={v.id}
                        className="p-4 rounded-[16px] border border-[var(--line)] flex items-center justify-between gap-3 flex-wrap"
                      >
                        <div className="flex items-center gap-3">
                          <Avatar initials={v.engineer.code} color={v.engineer.avatarColor} />
                          <div>
                            <div className="text-[13.5px] font-bold text-[var(--head)]">
                              {v.engineer.name}
                              {v.isReturn && (
                                <span className="ml-2 px-2 py-0.5 rounded-full bg-[#E3EEF8] text-[#24527F] text-[10.5px]">
                                  Return
                                </span>
                              )}
                            </div>
                            <div className="text-xs text-[var(--muted)] num">
                              {v.date} · {v.startTime}–{v.endTime} · Outcome: <b>{v.outcome}</b>
                            </div>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => removeVisit(v.id)}
                          className="p-2 rounded-full text-[var(--muted)] hover:text-[var(--redInk)] hover:bg-[var(--redSoft)] cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    ))
                  )}
                </div>

                <form
                  onSubmit={bookVisit}
                  className="p-5 rounded-[18px] bg-[var(--soft)] border border-[var(--line)] space-y-3 h-fit"
                >
                  <div className="text-sm font-bold text-[var(--head)] flex items-center gap-2">
                    <Calendar className="w-4 h-4 text-[var(--limeInk)]" /> Book visit
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {engineers.map((eng) => {
                      const on = vEngIds.includes(eng.id);
                      return (
                        <button
                          key={eng.id}
                          type="button"
                          onClick={() =>
                            setVEngIds((prev) =>
                              on ? prev.filter((x) => x !== eng.id) : [...prev, eng.id],
                            )
                          }
                          className={`px-2.5 py-1 rounded-full text-xs font-bold border cursor-pointer ${
                            on
                              ? 'bg-[var(--limeSoft)] border-[var(--lime)] text-[var(--limeInk)]'
                              : 'bg-white border-[var(--line)] text-[var(--head)]'
                          }`}
                        >
                          {eng.code} · {eng.name.split(' ')[0]}
                        </button>
                      );
                    })}
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    <input
                      type="date"
                      value={vDate}
                      onChange={(e) => setVDate(e.target.value)}
                      className="col-span-3 h-10 px-3 rounded-[12px] border border-[var(--line)] bg-white text-xs font-semibold"
                    />
                    <input
                      type="text"
                      value={vStart}
                      onChange={(e) => setVStart(e.target.value)}
                      placeholder="09:00"
                      className="h-10 px-3 rounded-[12px] border border-[var(--line)] bg-white text-xs num"
                    />
                    <input
                      type="text"
                      value={vEnd}
                      onChange={(e) => setVEnd(e.target.value)}
                      placeholder="11:00"
                      className="h-10 px-3 rounded-[12px] border border-[var(--line)] bg-white text-xs num"
                    />
                    <label className="flex items-center gap-1.5 text-xs font-semibold px-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={vReturn}
                        onChange={(e) => setVReturn(e.target.checked)}
                      />
                      Return
                    </label>
                  </div>
                  <Button type="submit" className="w-full" disabled={vEngIds.length === 0}>
                    Book visit
                  </Button>
                </form>
              </div>
            )}

            {/* TAB 4: COSTS */}
            {tab === 'costs' && (
              <div className="space-y-4">
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div className="p-4 rounded-[16px] bg-[var(--soft)]">
                    <div className="text-[11px] font-bold text-[var(--muted)]">Cost (net)</div>
                    <div className="text-lg font-extrabold text-[var(--head)] num">{formatGBP(netCost)}</div>
                  </div>
                  <div className="p-4 rounded-[16px] bg-[var(--soft)]">
                    <div className="text-[11px] font-bold text-[var(--muted)]">Sell (net)</div>
                    <div className="text-lg font-extrabold text-[var(--head)] num">{formatGBP(netSell)}</div>
                  </div>
                  <div className="p-4 rounded-[16px] bg-[var(--soft)]">
                    <div className="text-[11px] font-bold text-[var(--muted)]">VAT (20%)</div>
                    <div className="text-lg font-extrabold text-[var(--head)] num">{formatGBP(vatTotal)}</div>
                  </div>
                  <div className="p-4 rounded-[16px] bg-[var(--limeSoft)]">
                    <div className="text-[11px] font-bold text-[var(--limeInk)]">Total inc. VAT</div>
                    <div className="text-lg font-extrabold text-[var(--limeInk)] num">{formatGBP(grossSell)}</div>
                  </div>
                </div>

                <form onSubmit={addCostLine} className="grid sm:grid-cols-6 gap-2 p-4 rounded-[16px] bg-[var(--soft)]">
                  <select
                    value={costKind}
                    onChange={(e) => setCostKind(e.target.value as 'item' | 'heading' | 'text')}
                    className="h-10 px-3 rounded-[12px] border border-[var(--line)] bg-white text-xs font-bold"
                  >
                    <option value="item">Cost item</option>
                    <option value="heading">Section heading</option>
                    <option value="text">Text note</option>
                  </select>
                  <input
                    value={costDesc}
                    onChange={(e) => setCostDesc(e.target.value)}
                    placeholder="Description..."
                    className="sm:col-span-2 h-10 px-3 rounded-[12px] border border-[var(--line)] bg-white text-xs"
                  />
                  {costKind === 'item' && (
                    <>
                      <input
                        type="number"
                        value={costQty}
                        onChange={(e) => setCostQty(e.target.value)}
                        placeholder="Qty"
                        className="h-10 px-3 rounded-[12px] border border-[var(--line)] bg-white text-xs num"
                      />
                      <input
                        type="number"
                        step="0.01"
                        value={costUnit}
                        onChange={(e) => setCostUnit(e.target.value)}
                        placeholder="Unit cost £"
                        className="h-10 px-3 rounded-[12px] border border-[var(--line)] bg-white text-xs num"
                      />
                      <div className="flex gap-1.5">
                        <input
                          type="number"
                          value={costMarkup}
                          onChange={(e) => setCostMarkup(e.target.value)}
                          placeholder="Markup %"
                          className="w-20 h-10 px-2.5 rounded-[12px] border border-[var(--line)] bg-white text-xs num"
                        />
                        <Button type="submit" size="sm" className="h-10 flex-1">
                          Add
                        </Button>
                      </div>
                    </>
                  )}
                  {costKind !== 'item' && (
                    <Button type="submit" size="sm" className="h-10">
                      Add row
                    </Button>
                  )}
                  {costKind === 'item' && stockItems.length > 0 && (
                    <select
                      value={costStockId}
                      onChange={(e) => {
                        setCostStockId(e.target.value);
                        const item = stockItems.find((s) => String(s.id) === e.target.value);
                        if (item) {
                          setCostDesc(`${item.sku} · ${item.name}`);
                          setCostUnit(String(item.unitCost));
                        }
                      }}
                      className="sm:col-span-6 h-9 px-3 rounded-[10px] border border-[var(--line)] bg-white text-xs"
                    >
                      <option value="">Optional: pick from van stock (auto-deducts qty)...</option>
                      {stockItems.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.sku} · {s.name} ({s.qty} in stock @ £{s.unitCost})
                        </option>
                      ))}
                    </select>
                  )}
                </form>

                {costLines.length > 0 && (
                  <table className="ion-table text-xs">
                    <thead>
                      <tr>
                        <th>Description</th>
                        <th>Qty</th>
                        <th>Unit cost</th>
                        <th>Unit sell</th>
                        <th>Line sell</th>
                        <th className="text-right">Order / Del</th>
                      </tr>
                    </thead>
                    <tbody>
                      {costLines.map((l, idx) => (
                        <tr key={l.id}>
                          <td className={l.kind === 'heading' ? 'font-extrabold text-[var(--head)]' : ''}>
                            {l.description}
                          </td>
                          <td className="num">{l.kind === 'item' ? l.qty : '—'}</td>
                          <td className="num">{l.kind === 'item' ? formatGBP(l.unitCost) : '—'}</td>
                          <td className="num">{l.kind === 'item' ? formatGBP(l.unitSell) : '—'}</td>
                          <td className="num font-bold">
                            {l.kind === 'item' ? formatGBP(l.qty * l.unitSell) : '—'}
                          </td>
                          <td className="text-right space-x-1">
                            <button
                              type="button"
                              onClick={() => moveCostLine(idx, -1)}
                              className="p-1 text-[var(--muted)] hover:text-[var(--head)] cursor-pointer"
                            >
                              <ArrowUp className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => moveCostLine(idx, 1)}
                              className="p-1 text-[var(--muted)] hover:text-[var(--head)] cursor-pointer"
                            >
                              <ArrowDown className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => removeCostLine(l)}
                              className="p-1 text-[var(--redInk)] cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            )}

            {/* TAB 5: PURCHASE ORDERS */}
            {tab === 'pos' && (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <div className="text-sm font-bold text-[var(--head)]">
                    Purchase orders ({(job.purchaseOrders || []).length})
                  </div>
                  <Button size="sm" onClick={() => setPoModal(true)}>
                    <Plus className="w-3.5 h-3.5" /> Raise PO
                  </Button>
                </div>

                {(job.purchaseOrders || []).length === 0 ? (
                  <div className="p-8 text-center text-xs text-[var(--muted)] bg-[var(--soft)] rounded-[16px]">
                    No purchase orders raised for this job.
                  </div>
                ) : (
                  <table className="ion-table text-xs">
                    <thead>
                      <tr>
                        <th>PO #</th>
                        <th>Supplier</th>
                        <th>Description</th>
                        <th>Status</th>
                        <th className="text-right">Total</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(job.purchaseOrders || []).map((p) => (
                        <tr key={p.id}>
                          <td className="font-bold num text-[var(--head)]">{p.poNumber}</td>
                          <td>{p.supplier}</td>
                          <td>{p.description}</td>
                          <td>
                            <span className="px-2.5 py-0.5 rounded-full bg-[var(--soft)] text-[var(--head)] font-bold">
                              {p.status}
                            </span>
                          </td>
                          <td className="text-right font-bold num">{formatGBP(p.total)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            )}

            {/* TAB 6: DOCUMENTS & PHOTOS */}
            {tab === 'docs' && (
              <div className="space-y-4">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <div className="text-sm font-bold text-[var(--head)]">
                    Photos &amp; documents ({(job.attachments || []).length})
                  </div>
                  <div className="flex items-center gap-2">
                    <label className="ion-btn ion-btn-sm">
                      <Upload className="w-3.5 h-3.5" />
                      <span>Upload photo</span>
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => uploadAttachment(e, 'photo')}
                      />
                    </label>
                    <label className="ion-btn ion-btn-sm">
                      <FileText className="w-3.5 h-3.5" />
                      <span>Upload document</span>
                      <input
                        type="file"
                        accept=".pdf,.doc,.docx,.eml,.txt"
                        className="hidden"
                        onChange={(e) => uploadAttachment(e, 'doc')}
                      />
                    </label>
                  </div>
                </div>

                {(job.attachments || []).length === 0 ? (
                  <div className="p-8 text-center text-xs text-[var(--muted)] bg-[var(--soft)] rounded-[16px]">
                    No photos or documents attached yet.
                  </div>
                ) : (
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    {(job.attachments || []).map((att) => (
                      <div
                        key={att.id}
                        className="p-3 rounded-[16px] border border-[var(--line)] bg-[var(--soft)] space-y-2"
                      >
                        {att.kind === 'photo' ? (
                          <img
                            src={att.dataUrl}
                            alt={att.filename}
                            className="w-full h-32 object-cover rounded-[10px]"
                          />
                        ) : (
                          <div className="w-full h-32 rounded-[10px] bg-white border border-[var(--line2)] flex items-center justify-center">
                            <FileText className="w-8 h-8 text-[var(--muted)]" />
                          </div>
                        )}
                        <div className="text-xs font-bold text-[var(--head)] truncate">{att.filename}</div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* TAB 7: ACTIVITY */}
            {tab === 'activity' && (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="seg">
                    {(['all', 'notes', 'visits', 'money'] as const).map((f) => (
                      <button
                        key={f}
                        type="button"
                        onClick={() => setActFilter(f)}
                        className={actFilter === f ? 'on' : ''}
                      >
                        {f === 'all' ? 'All' : f === 'notes' ? 'Notes' : f === 'visits' ? 'Visits' : 'Costs & POs'}
                      </button>
                    ))}
                  </div>
                </div>

                <form onSubmit={addNote} className="flex gap-2">
                  <input
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    placeholder="Add an activity note..."
                    className="flex-1 h-10 px-4 rounded-full border border-[var(--line)] bg-white text-[13px]"
                  />
                  <Button type="submit" size="sm">
                    Add note
                  </Button>
                </form>

                <div className="divide-y divide-[var(--line2)]">
                  {activities.map((a) => (
                    <div key={a.id} className="py-3 flex items-start justify-between gap-3">
                      <div>
                        <div className="text-[13px] font-semibold text-[var(--head)]">{a.message}</div>
                        <div className="text-[11.5px] text-[var(--muted)]">
                          {a.actorName} · {a.kind}
                        </div>
                      </div>
                      <span className="text-[11.5px] text-[var(--muted)] whitespace-nowrap num">
                        {formatDateTime(a.createdAt)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </section>
      </div>

      {/* Attach Assets Modal */}
      <Modal
        open={assetModalOpen}
        onClose={() => setAssetModalOpen(false)}
        title="Attach site assets to job"
      >
        <div className="space-y-3">
          {siteAssets.length === 0 ? (
            <div className="text-xs text-[var(--muted)]">No assets registered at this site.</div>
          ) : (
            <div className="max-h-72 overflow-y-auto space-y-2">
              {siteAssets.map((a) => {
                const checked = pickedAssets.includes(a.id);
                return (
                  <label
                    key={a.id}
                    className="flex items-center gap-3 p-2.5 rounded-[12px] border border-[var(--line)] cursor-pointer"
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() =>
                        setPickedAssets((prev) =>
                          checked ? prev.filter((x) => x !== a.id) : [...prev, a.id],
                        )
                      }
                    />
                    <div className="text-xs">
                      <div className="font-bold text-[var(--head)]">{a.name}</div>
                      <div className="text-[var(--muted)]">
                        {a.assetTag} · {a.category}
                      </div>
                    </div>
                  </label>
                );
              })}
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
              Save assets
            </Button>
          </div>
        </div>
      </Modal>

      {/* Raise PO Modal */}
      <Modal open={poModal} onClose={() => setPoModal(false)} title="Raise purchase order">
        <form onSubmit={submitPo} className="space-y-3">
          <input
            required
            value={poSupplier}
            onChange={(e) => setPoSupplier(e.target.value)}
            placeholder="Supplier (e.g. CEF, Screwfix)"
            className="w-full h-10 px-3 rounded-[12px] border border-[var(--line)] text-xs"
          />
          <input
            required
            value={poDesc}
            onChange={(e) => setPoDesc(e.target.value)}
            placeholder="Materials / description"
            className="w-full h-10 px-3 rounded-[12px] border border-[var(--line)] text-xs"
          />
          <div className="grid grid-cols-3 gap-2">
            <input
              type="number"
              value={poQty}
              onChange={(e) => setPoQty(e.target.value)}
              placeholder="Qty"
              className="h-10 px-3 rounded-[12px] border border-[var(--line)] text-xs num"
            />
            <input
              type="number"
              step="0.01"
              value={poPrice}
              onChange={(e) => setPoPrice(e.target.value)}
              placeholder="Unit price £"
              className="h-10 px-3 rounded-[12px] border border-[var(--line)] text-xs num"
            />
            <select
              value={poDelivery}
              onChange={(e) => setPoDelivery(e.target.value)}
              className="h-10 px-2 rounded-[12px] border border-[var(--line)] text-xs"
            >
              <option value="Collection">Collection</option>
              <option value="Delivery to site">Delivery to site</option>
              <option value="Delivery to office">Delivery to office</option>
            </select>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" type="button" onClick={() => setPoModal(false)}>
              Cancel
            </Button>
            <Button type="submit">Raise PO</Button>
          </div>
        </form>
      </Modal>

      {/* BS Service Sheet Modal */}
      <ServiceSheetModal
        open={Boolean(activeSheetAsset)}
        job={job}
        jobAsset={activeSheetAsset}
        onClose={() => setActiveSheetAsset(null)}
        onSaved={() => {
          setActiveSheetAsset(null);
          load();
        }}
      />

      {/* Interactive Schedule Job Popup */}
      <ScheduleJobModal
        open={scheduleModalOpen}
        job={job}
        engineers={engineers}
        onClose={() => setScheduleModalOpen(false)}
        onSaved={load}
      />
    </Layout>
  );
}
