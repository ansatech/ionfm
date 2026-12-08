import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Calendar,
  Check,
  ClipboardCheck,
  Download,
  Edit3,
  Eye,
  FileText,
  List,
  ListOrdered,
  Mail,
  MapPin,
  Plus,
  Receipt,
  Search,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { Layout } from '../components/Layout';
import { ServiceSheetModal } from '../components/jobs/ServiceSheetModal';
import { Avatar, Button, Modal, StatusBadge, TypeBadge } from '../components/ui';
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

const TIME_OPTS: string[] = Array.from({ length: 96 }, (_, i) => {
  const hh = String(Math.floor(i / 4)).padStart(2, '0');
  const mm = String((i % 4) * 15).padStart(2, '0');
  return `${hh}:${mm}`;
});

function fmtTargetParts(iso?: string | null): { date: string; time: string } {
  if (!iso) return { date: '', time: '09:15' };
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return { date: '', time: '09:15' };
  const pad = (n: number) => String(n).padStart(2, '0');
  return {
    date: `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`,
    time: `${pad(d.getHours())}:${pad(d.getMinutes())}`,
  };
}

function calcMins(a?: string, b?: string): string {
  if (!a || !b) return '—';
  const [ah, am] = a.split(':').map(Number);
  const [bh, bm] = b.split(':').map(Number);
  if (Number.isNaN(ah) || Number.isNaN(bh)) return '—';
  const diff = Math.max(0, bh * 60 + bm - (ah * 60 + am));
  const h = Math.floor(diff / 60);
  const m = diff % 60;
  return h > 0 ? `${h}h ${m}m` : `${m}m`;
}

function overdueLabel(job: Job): { text: string; tone: 'red' | 'ok' | 'none' } {
  if (job.noTarget || !job.targetAt) return { text: 'No target', tone: 'none' };
  const target = new Date(job.targetAt).getTime();
  const ref = job.completedAt ? new Date(job.completedAt).getTime() : Date.now();
  const diff = target - ref;
  const mins = Math.abs(Math.round(diff / 60000));
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  const dur = h > 0 ? `${h}h ${String(m).padStart(2, '0')}m` : `${m}m`;
  if (diff < 0) return { text: `${dur} overdue`, tone: 'red' };
  return { text: `${dur} left`, tone: 'ok' };
}

export function JobDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { openTab, closeTab } = useWorkspace();
  const descRef = useRef<HTMLTextAreaElement>(null);
  const docUploadRef = useRef<HTMLInputElement>(null);
  const sapUploadRef = useRef<HTMLInputElement>(null);

  const [job, setJob] = useState<Job | null>(null);
  const [engineers, setEngineers] = useState<Engineer[]>([]);
  const [siteAssets, setSiteAssets] = useState<SiteAssetOpt[]>([]);
  const [siteHistory, setSiteHistory] = useState<Job[]>([]);
  const [historyQuery, setHistoryQuery] = useState('');
  const [stockItems, setStockItems] = useState<StockOpt[]>([]);
  const [reportsCount, setReportsCount] = useState(0);
  const [tab, setTab] = useState<JobTab>('job');
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);

  // Editable fields
  const [jobTitle, setJobTitle] = useState('');
  const [orderRef, setOrderRef] = useState('');
  const [jobDesc, setJobDesc] = useState('');
  const [engNote, setEngNote] = useState('');
  const [engNoteImp, setEngNoteImp] = useState(false);
  const [intNote, setIntNote] = useState('');
  const [retDesc, setRetDesc] = useState('');
  const [showReturnBox, setShowReturnBox] = useState(false);
  const [extDesc, setExtDesc] = useState('');
  const [extBy, setExtBy] = useState('');
  const [showExtraBox, setShowExtraBox] = useState(false);
  const [assetsExpanded, setAssetsExpanded] = useState(false);

  // Edit modal
  const [editModalOpen, setEditModalOpen] = useState(false);

  // Activity sidebar
  const [note, setNote] = useState('');
  const [actFilter, setActFilter] = useState('all');
  const [actNewest, setActNewest] = useState(true);

  // Email client modal
  const [emailOpen, setEmailOpen] = useState(false);
  const [emailTo, setEmailTo] = useState('');
  const [emailSubj, setEmailSubj] = useState('');
  const [emailBody, setEmailBody] = useState('');

  // Asset attachment & BS sheet modal
  const [assetModalOpen, setAssetModalOpen] = useState(false);
  const [pickedAssets, setPickedAssets] = useState<number[]>([]);
  const [activeSheetAsset, setActiveSheetAsset] = useState<JobAssetItem | null>(null);

  // Documents selection & preview
  const [selDocIds, setSelDocIds] = useState<Set<number>>(new Set());
  const [previewAtt, setPreviewAtt] = useState<{
    filename: string;
    mimeType: string;
    dataUrl: string;
  } | null>(null);

  // Visit booking form (inline on Job tab or Schedule tab)
  const [quickBookOpen, setQuickBookOpen] = useState(false);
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
    setShowReturnBox(Boolean(j.returnVisit || j.returnVisitDesc));
    setExtDesc(j.extraWorksDesc || '');
    setExtBy(j.extraWorksBy || '');
    setShowExtraBox(Boolean(j.extraWorks || j.extraWorksDesc));
    setAssetsExpanded(Boolean(j.type === 'SERVICE' || (j.jobAssets && j.jobAssets.length > 0)));
    setDirty(false);
    setEmailSubj(`Update on job ${j.jobNumber} — ${j.name}`);
    setEmailBody(`Hello,\n\nRegarding job ${j.jobNumber} at ${j.site.name}:\n\n`);
    openTab({
      key: `job-${j.jobNumber}`,
      label: j.name,
      jobNumber: j.jobNumber,
      jobType: j.type,
      path: `/jobs/${j.jobNumber}`,
    });
    api<SiteAssetOpt[]>(`/assets?siteId=${j.siteId}`).then(setSiteAssets).catch(() => {});
    api<{ items?: Job[] } | Job[]>('/jobs')
      .then((res) => {
        const list = Array.isArray(res) ? res : res.items || [];
        setSiteHistory(list.filter((x) => x.siteId === j.siteId && x.id !== j.id));
      })
      .catch(() => {});
  }, [id, openTab]);

  useEffect(() => {
    load();
    api<Engineer[]>('/engineers').then(setEngineers).catch(() => {});
    api<{ items: StockOpt[] }>('/stock').then((r) => setStockItems(r.items || [])).catch(() => {});
    api<{ rev15?: { queues?: { reportsToReview?: number } } }>('/dashboard/summary')
      .then((d) => setReportsCount(d?.rev15?.queues?.reportsToReview || 0))
      .catch(() => {});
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
      returnVisit: showReturnBox || Boolean(retDesc.trim()),
      returnVisitDesc: retDesc,
      extraWorks: showExtraBox || Boolean(extDesc.trim()),
      extraWorksDesc: extDesc,
      extraWorksBy: extBy,
    });
    setDirty(false);
    if (closeAfter) {
      closeTab(`job-${job.jobNumber}`);
      navigate('/jobs');
    }
  }

  function insertLinePrefix(prefix: string) {
    const el = descRef.current;
    if (!el) {
      setJobDesc((d) => (d ? `${d}\n${prefix}` : prefix));
      setDirty(true);
      return;
    }
    const start = el.selectionStart ?? jobDesc.length;
    const end = el.selectionEnd ?? jobDesc.length;
    const selected = jobDesc.slice(start, end);
    const lines = (selected || '').split('\n');
    const formatted = lines
      .map((l, idx) => (prefix === '1. ' ? `${idx + 1}. ${l}` : `${prefix}${l}`))
      .join('\n');
    const next = jobDesc.slice(0, start) + formatted + jobDesc.slice(end);
    setJobDesc(next);
    setDirty(true);
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(start + formatted.length, start + formatted.length);
    });
  }

  async function uploadFiles(files: FileList | null, forceKind?: 'photo' | 'doc') {
    if (!job || !files?.length) return;
    for (const file of Array.from(files)) {
      const dataUrl = await new Promise<string>((resolve) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.readAsDataURL(file);
      });
      if (!dataUrl) continue;
      const kind =
        forceKind || (file.type.startsWith('image/') || file.type.startsWith('video/') ? 'photo' : 'doc');
      await api(`/jobs/${job.id}/attachments`, {
        method: 'POST',
        body: JSON.stringify({
          kind,
          filename: file.name,
          mimeType: file.type || 'application/octet-stream',
          dataUrl,
        }),
      });
    }
    await load();
  }

  async function deleteAttachment(attId: number) {
    if (!job) return;
    await api(`/jobs/${job.id}/attachments/${attId}`, { method: 'DELETE' });
    await load();
  }

  async function addNote(e?: React.FormEvent) {
    if (e) e.preventDefault();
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
    setQuickBookOpen(false);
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

  const activities = useMemo(() => {
    const raw = (job?.activities || []).filter((a) => {
      if (actFilter === 'all') return true;
      if (actFilter === 'notes') return a.kind === 'note';
      if (actFilter === 'visits') return a.kind === 'visit' || a.kind === 'form';
      if (actFilter === 'money') return a.kind === 'cost' || a.kind === 'po' || a.kind === 'material';
      return a.kind === actFilter;
    });
    return actNewest ? raw : [...raw].reverse();
  }, [job?.activities, actFilter, actNewest]);

  if (!job) {
    return (
      <Layout title="Job" hideTopBar>
        <div className="ion-card p-8 text-sm text-[var(--muted)]">Loading job...</div>
      </Layout>
    );
  }

  const st = STATUS_META[job.status];
  const priMeta = PRIORITY_META[job.priority];
  const slaInfo = overdueLabel(job);
  const targetParts = fmtTargetParts(job.targetAt);
  const timeOpts =
    targetParts.time && !TIME_OPTS.includes(targetParts.time)
      ? [targetParts.time, ...TIME_OPTS].sort()
      : TIME_OPTS;

  const costLines = job.costLines || [];
  const netSell = costLines
    .filter((l) => l.kind === 'item')
    .reduce((s, l) => s + Number(l.qty || 0) * Number(l.unitSell || 0), 0);
  const netCost = costLines
    .filter((l) => l.kind === 'item')
    .reduce((s, l) => s + Number(l.qty || 0) * Number(l.unitCost || 0), 0);
  const vatTotal = Number((netSell * 0.2).toFixed(2));
  const grossSell = Number((netSell + vatTotal).toFixed(2));
  const displayValue = netSell > 0 ? netSell : job.value;

  const allAtts = job.attachments || [];
  const allDocsSelected = allAtts.length > 0 && allAtts.every((a) => selDocIds.has(a.id));

  const SUB_TABS: Array<{ key: JobTab; label: string; icon: React.ReactNode; badge?: string | number }> = [
    { key: 'job', label: 'Job', icon: <ClipboardCheck className="w-3.5 h-3.5" /> },
    {
      key: 'schedule',
      label: 'Schedule',
      icon: <Calendar className="w-3.5 h-3.5" />,
      badge: (job.visits || []).length || undefined,
    },
    {
      key: 'costs',
      label: 'Costs',
      icon: <Receipt className="w-3.5 h-3.5" />,
      badge: formatGBP(displayValue),
    },
    {
      key: 'pos',
      label: 'Purchase orders',
      icon: <FileText className="w-3.5 h-3.5" />,
      badge: (job.purchaseOrders || []).length || undefined,
    },
  ];

  const typeWord =
    job.type === 'CALL'
      ? 'call-out'
      : job.type === 'SERVICE'
        ? 'service'
        : job.type === 'PROJECT'
          ? 'project'
          : 'installation';

  return (
    <Layout
      title={`Job #${job.jobNumber}`}
      hideTopBar
      headerActions={
        <div className="flex items-center gap-2 flex-wrap">
          <Link
            to="/job-reports"
            className="inline-flex items-center gap-1.5 h-10 px-3.5 rounded-full bg-white border border-[var(--line)] text-[13px] font-bold text-[var(--head)] hover:border-[#C9CDC4]"
          >
            <FileText className="w-4 h-4 text-[var(--muted)]" />
            <span>Job reports</span>
            {reportsCount > 0 && (
              <span className="px-2 py-0.5 rounded-full bg-[var(--lime)] text-[#1F340A] text-[11px] font-extrabold num">
                {reportsCount}
              </span>
            )}
          </Link>
          <button
            type="button"
            onClick={() => navigate('/jobs')}
            className="ion-btn ion-btn-sm h-10 px-4"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => saveAllEdits(false)}
            disabled={saving}
            className={`ion-btn ion-btn-sm h-10 px-4 ${dirty ? 'border-[var(--limeDeep)] bg-[var(--limeSoft)] text-[var(--limeInk)]' : ''}`}
          >
            <Check className="w-4 h-4" />
            <span>{saving ? 'Saving…' : 'Save'}</span>
          </button>
          <button
            type="button"
            onClick={() => saveAllEdits(true)}
            disabled={saving}
            className="ion-btn ion-btn-go ion-btn-sm h-10 px-4"
          >
            Save and finish
          </button>
        </div>
      }
    >
      <div className="space-y-4">
        {/* Top Prototype Header Card + Sub-tabs */}
        <section className="ion-card overflow-hidden">
          <div className="p-5 pb-4 flex flex-wrap items-start justify-between gap-4">
            <div className="min-w-[260px] flex-1 space-y-1.5">
              <div className="flex flex-wrap items-center gap-2.5 text-xs">
                <TypeBadge type={job.type} />
                <span className="font-extrabold text-[var(--head)] num text-[13.5px]">
                  {job.jobNumber}
                </span>
                <span className="text-[var(--muted)] font-semibold">{job.category}</span>
              </div>

              <h1 className="m-0 text-[22px] font-extrabold text-[var(--head)] tracking-[-0.4px] leading-tight">
                {job.name}
              </h1>

              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[12.5px] text-[var(--ink)] pt-0.5">
                <Link
                  to={`/clients?id=${job.clientId}`}
                  className="font-bold text-[var(--head)] hover:underline"
                >
                  {job.client.name}
                </Link>
                <Link
                  to={`/sites/${job.siteId}`}
                  className="inline-flex items-center gap-1 text-[var(--muted)] hover:text-[var(--head)] hover:underline"
                >
                  <MapPin className="w-3.5 h-3.5" />
                  <span>
                    {job.site.name}
                    {job.site.address ? `, ${job.site.address}` : ''}
                    {job.site.postcode ? `, ${job.site.postcode}` : ''}
                  </span>
                </Link>
                <span className="text-[var(--muted)]">
                  Order no.{' '}
                  <b className="num text-[var(--head)]">{job.orderRef || job.poNumber || '—'}</b>
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[12.5px] pt-0.5">
                {job.site.contactName && (
                  <span className="inline-flex items-center gap-1.5">
                    <span className="px-2 py-0.5 rounded-md bg-[#E3EEF8] text-[#24527F] text-[11px] font-bold">
                      Client contact
                    </span>
                    <b className="text-[var(--head)]">{job.site.contactName}</b>
                    {job.site.contactPhone && (
                      <span className="text-[var(--muted)] num">{job.site.contactPhone}</span>
                    )}
                  </span>
                )}
                <span className="text-[var(--muted)]">
                  Value <b className="num text-[var(--head)] ml-1">{formatGBP(displayValue)}</b>
                </span>
              </div>
            </div>

            {/* Right Status / Priority / Target / Edit Pills */}
            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex items-center gap-1.5 h-10 px-3 rounded-[14px] border border-[var(--line)] bg-white">
                <span className="text-[11px] font-semibold text-[var(--muted)]">Status</span>
                <select
                  value={job.status}
                  onChange={(e) => patchJob({ status: e.target.value as JobStatus, subStatus: null })}
                  className="h-7 px-2 rounded-full text-xs font-bold border-0 cursor-pointer focus:outline-none"
                  style={{ background: st.bg, color: st.ink }}
                >
                  {STATUS_ORDER.map((s) => (
                    <option key={s} value={s}>
                      {STATUS_META[s].label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="inline-flex items-center gap-2 h-10 px-3 rounded-[14px] border border-[var(--line)] bg-white text-xs">
                <span className="text-[11px] font-semibold text-[var(--muted)]">Priority</span>
                <span className={`prb p${job.priority}`}>{priMeta?.label || `P${job.priority}`}</span>
                <span
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11.5px] font-bold ${
                    slaInfo.tone === 'red'
                      ? 'bg-[var(--redSoft)] text-[var(--redInk)]'
                      : slaInfo.tone === 'ok'
                        ? 'bg-[var(--limeSoft)] text-[var(--limeInk)]'
                        : 'bg-[var(--soft)] text-[var(--muted)]'
                  }`}
                >
                  <i
                    className="w-1.5 h-1.5 rounded-full"
                    style={{
                      background:
                        slaInfo.tone === 'red'
                          ? 'var(--red)'
                          : slaInfo.tone === 'ok'
                            ? 'var(--limeDeep)'
                            : 'var(--muted)',
                    }}
                  />
                  {slaInfo.text}
                </span>
              </div>

              {!job.noTarget && (
                <div className="inline-flex items-center gap-1.5 h-10 px-3 rounded-[14px] border border-[var(--line)] bg-white text-xs">
                  <span className="text-[11px] font-semibold text-[var(--muted)]">Target</span>
                  <input
                    type="date"
                    value={targetParts.date}
                    onChange={(e) => {
                      if (!e.target.value) return;
                      patchJob({
                        targetAt: new Date(`${e.target.value}T${targetParts.time || '09:15'}`).toISOString(),
                      });
                    }}
                    className="bg-transparent font-bold text-[var(--head)] num focus:outline-none"
                  />
                  <select
                    value={targetParts.time}
                    onChange={(e) => {
                      if (!targetParts.date) return;
                      patchJob({
                        targetAt: new Date(`${targetParts.date}T${e.target.value}`).toISOString(),
                      });
                    }}
                    className="bg-transparent font-bold text-[var(--head)] num focus:outline-none"
                  >
                    {timeOpts.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <button
                type="button"
                onClick={() => setEditModalOpen(true)}
                className="ion-btn ion-btn-sm h-10"
              >
                <Edit3 className="w-3.5 h-3.5 text-[var(--muted)]" />
                <span>Edit</span>
              </button>

              <button
                type="button"
                onClick={raiseInvoice}
                title="Raise invoice from job"
                className="ion-btn ion-btn-sm h-10"
              >
                <Receipt className="w-3.5 h-3.5 text-[var(--muted)]" />
                <span>Invoice</span>
              </button>
            </div>
          </div>

          {/* 4 Prototype Sub-Tabs */}
          <div className="flex items-center gap-6 px-6 border-t border-[var(--line2)]">
            {SUB_TABS.map((t) => {
              const on = tab === t.key;
              return (
                <button
                  key={t.key}
                  type="button"
                  onClick={() => setTab(t.key)}
                  className={`inline-flex items-center gap-2 py-3 text-[13.5px] font-bold border-b-2 transition-colors cursor-pointer ${
                    on
                      ? 'border-[var(--limeDeep)] text-[var(--head)]'
                      : 'border-transparent text-[var(--muted)] hover:text-[var(--head)]'
                  }`}
                >
                  {t.icon}
                  <span>{t.label}</span>
                  {t.badge !== undefined && (
                    <span className="text-[12px] font-semibold text-[var(--muted)] num">
                      {t.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </section>

        {/* SUB-TAB 1: JOB OVERVIEW (Matches Prototype Screenshot) */}
        {tab === 'job' && (
          <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_330px] gap-4 items-start">
            {/* Left Main Stack */}
            <div className="space-y-4 min-w-0">
              {/* Card 1: Works description, RAMS, Notes for engineer, Internal notes */}
              <section className="ion-card p-6">
                <div className="grid lg:grid-cols-2 gap-5">
                  {/* Left half */}
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <label className="text-[13px] font-bold text-[var(--head)]">
                        Works description
                      </label>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => insertLinePrefix('• ')}
                        className="chipb"
                      >
                        <List className="w-3.5 h-3.5 text-[var(--muted)]" />
                        <span>Bullets</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => insertLinePrefix('1. ')}
                        className="chipb"
                      >
                        <ListOrdered className="w-3.5 h-3.5 text-[var(--muted)]" />
                        <span>Numbers</span>
                      </button>
                    </div>
                    <textarea
                      ref={descRef}
                      rows={5}
                      value={jobDesc}
                      onChange={(e) => {
                        setJobDesc(e.target.value);
                        setDirty(true);
                      }}
                      className="w-full p-3.5 rounded-[12px] border border-[var(--line)] bg-white text-[13.5px] leading-relaxed focus:outline-none focus:border-[var(--limeDeep)]"
                    />

                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => setShowReturnBox((v) => !v)}
                        className={`chipb ${showReturnBox ? 'border-[var(--limeDeep)] bg-[var(--limeSoft)] text-[var(--limeInk)]' : ''}`}
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Return visit</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setShowExtraBox((v) => !v)}
                        className={`chipb ${showExtraBox ? 'border-[var(--limeDeep)] bg-[var(--limeSoft)] text-[var(--limeInk)]' : ''}`}
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Extra works requested by site</span>
                      </button>
                    </div>

                    {showReturnBox && (
                      <input
                        value={retDesc}
                        onChange={(e) => {
                          setRetDesc(e.target.value);
                          setDirty(true);
                        }}
                        placeholder="Return visit reason / parts needed..."
                        className="w-full h-10 px-3 rounded-[12px] border border-[var(--amberLine)] bg-[var(--amberSoft)]/40 text-xs"
                      />
                    )}
                    {showExtraBox && (
                      <div className="grid grid-cols-3 gap-2">
                        <input
                          value={extDesc}
                          onChange={(e) => {
                            setExtDesc(e.target.value);
                            setDirty(true);
                          }}
                          placeholder="Extra works description..."
                          className="col-span-2 h-10 px-3 rounded-[12px] border border-[var(--line)] bg-[var(--soft)] text-xs"
                        />
                        <input
                          value={extBy}
                          onChange={(e) => {
                            setExtBy(e.target.value);
                            setDirty(true);
                          }}
                          placeholder="Approved by"
                          className="h-10 px-3 rounded-[12px] border border-[var(--line)] bg-[var(--soft)] text-xs"
                        />
                      </div>
                    )}
                  </div>

                  {/* Right half */}
                  <div className="space-y-4">
                    <div className="flex justify-end">
                      <div
                        role="switch"
                        aria-checked={job.ramsRequired}
                        tabIndex={0}
                        onClick={() => patchJob({ ramsRequired: !job.ramsRequired })}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            patchJob({ ramsRequired: !job.ramsRequired });
                          }
                        }}
                        className={`ion-toggle h-9 px-3 rounded-full ${job.ramsRequired ? 'on' : ''}`}
                      >
                        <span className="sw" />
                        <b className="text-[12.5px] text-[var(--head)]">RAMS required</b>
                      </div>
                    </div>

                    <div>
                      <div className="flex items-baseline justify-between mb-1.5">
                        <label className="text-[13px] font-bold text-[var(--head)]">
                          Notes for the engineer
                        </label>
                        <span className="text-[11.5px] text-[var(--muted)]">
                          Shown on the mobile app
                        </span>
                      </div>
                      <div className={`nbox ${engNoteImp ? 'imp' : ''}`}>
                        <button
                          type="button"
                          onClick={() => {
                            setEngNoteImp((v) => !v);
                            setDirty(true);
                          }}
                          className={`nimp ${engNoteImp ? 'on' : ''}`}
                        >
                          <AlertTriangle className="w-3.5 h-3.5" />
                          <span>Important</span>
                        </button>
                        <textarea
                          rows={2}
                          value={engNote}
                          onChange={(e) => {
                            setEngNote(e.target.value);
                            setDirty(true);
                          }}
                          placeholder="Add a note for the engineer"
                        />
                      </div>
                    </div>

                    <div>
                      <div className="flex items-baseline justify-between mb-1.5">
                        <label className="text-[13px] font-bold text-[var(--head)]">
                          Internal notes
                        </label>
                        <span className="text-[11.5px] text-[var(--muted)]">Office only</span>
                      </div>
                      <textarea
                        rows={2}
                        value={intNote}
                        onChange={(e) => {
                          setIntNote(e.target.value);
                          setDirty(true);
                        }}
                        placeholder="Add an internal note"
                        className="w-full p-3 rounded-[12px] border border-[var(--line)] bg-[var(--soft)] text-[13px] focus:outline-none focus:border-[var(--limeDeep)]"
                      />
                    </div>
                  </div>
                </div>
              </section>

              {/* Card 2: Assets toggle (matching prototype jaTick) */}
              <section className="ion-card p-5">
                <div className="flex items-center justify-between gap-3 flex-wrap">
                  <div
                    role="switch"
                    aria-checked={assetsExpanded}
                    tabIndex={0}
                    onClick={() => setAssetsExpanded((v) => !v)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setAssetsExpanded((v) => !v);
                      }
                    }}
                    className={`ion-toggle h-auto min-h-[54px] py-2.5 flex-1 border-0 bg-transparent px-0 ${assetsExpanded ? 'on' : ''}`}
                  >
                    <span className="sw" />
                    <div>
                      <b className="text-[13.5px] text-[var(--head)] block">
                        This {typeWord} is for specific assets
                      </b>
                      <small className="text-[12.5px] text-[var(--muted)]">
                        Optional. Links the job to the asset history and shows the engineer which ones.
                      </small>
                    </div>
                  </div>
                  {assetsExpanded && (
                    <Button
                      size="sm"
                      onClick={() => {
                        setPickedAssets((job.jobAssets || []).map((a) => a.assetId));
                        setAssetModalOpen(true);
                      }}
                    >
                      <Plus className="w-3.5 h-3.5" /> Attach site assets
                    </Button>
                  )}
                </div>

                {assetsExpanded && (job.jobAssets || []).length > 0 && (
                  <div className="mt-4 pt-3 border-t border-[var(--line2)]">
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
                                className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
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
                  </div>
                )}
              </section>

              {/* Bottom 2-Column Row: Schedule | Documents */}
              <div className="grid lg:grid-cols-2 gap-4 items-start">
                {/* Schedule Card */}
                <section className="ion-card p-5 space-y-3">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <h2 className="m-0 text-[18px] font-bold text-[var(--head)]">Schedule</h2>
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <button
                        type="button"
                        onClick={() => setQuickBookOpen((v) => !v)}
                        className="ion-btn ion-btn-sm"
                      >
                        <Calendar className="w-3.5 h-3.5 text-[var(--muted)]" />
                        <span>Schedule</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setTab('schedule')}
                        className="ion-btn ion-btn-sm"
                      >
                        <FileText className="w-3.5 h-3.5 text-[var(--muted)]" />
                        <span>Works order</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setEmailOpen(true)}
                        className="ion-btn ion-btn-sm"
                      >
                        <Mail className="w-3.5 h-3.5 text-[var(--muted)]" />
                        <span>ETA</span>
                      </button>
                    </div>
                  </div>

                  {quickBookOpen && (
                    <form onSubmit={bookVisit} className="p-3.5 rounded-[14px] bg-[var(--soft)] border border-[var(--line)] space-y-2.5">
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
                          className="h-9 px-2.5 rounded-[10px] border border-[var(--line)] bg-white text-xs font-semibold"
                        />
                        <input
                          type="time"
                          value={vStart}
                          onChange={(e) => setVStart(e.target.value)}
                          className="h-9 px-2.5 rounded-[10px] border border-[var(--line)] bg-white text-xs num"
                        />
                        <input
                          type="time"
                          value={vEnd}
                          onChange={(e) => setVEnd(e.target.value)}
                          className="h-9 px-2.5 rounded-[10px] border border-[var(--line)] bg-white text-xs num"
                        />
                      </div>
                      <div className="flex justify-end gap-2">
                        <Button type="button" size="sm" variant="secondary" onClick={() => setQuickBookOpen(false)}>
                          Cancel
                        </Button>
                        <Button type="submit" size="sm" disabled={vEngIds.length === 0}>
                          Book visit
                        </Button>
                      </div>
                    </form>
                  )}

                  <div className="flex items-center justify-between text-xs pt-1">
                    <span className="font-bold text-[var(--muted)]">Previous visits</span>
                    <Link
                      to="/job-reports"
                      className="inline-flex items-center gap-1 font-bold text-[var(--limeInk)] hover:underline"
                    >
                      <FileText className="w-3.5 h-3.5" />
                      <span>Master job card</span>
                    </Link>
                  </div>

                  {(job.visits || []).length === 0 ? (
                    <div className="p-5 text-center text-xs text-[var(--muted)] bg-[var(--soft)] rounded-[14px]">
                      No visits scheduled yet.
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {(job.visits || []).map((v) => (
                        <div
                          key={v.id}
                          className="p-3 rounded-[14px] border border-[var(--line2)] bg-[var(--soft)] flex items-center justify-between gap-3 flex-wrap"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <Avatar initials={v.engineer.code} color={v.engineer.avatarColor} size="sm" />
                            <div className="min-w-0">
                              <div className="text-[13px] font-bold text-[var(--head)] truncate">
                                {v.engineer.name}
                              </div>
                              <div className="text-[11.5px] text-[var(--muted)] num">
                                {v.date}{' '}
                                <span className="px-1.5 py-0.5 rounded bg-white text-[var(--head)] font-semibold ml-1">
                                  {v.outcome}
                                </span>
                              </div>
                            </div>
                          </div>
                          <div className="flex items-center gap-4 text-xs">
                            <div>
                              <div className="text-[10.5px] text-[var(--muted)]">Arrived</div>
                              <b className="num text-[var(--head)]">{v.startTime}</b>
                            </div>
                            <div>
                              <div className="text-[10.5px] text-[var(--muted)]">Left</div>
                              <b className="num text-[var(--head)]">{v.endTime}</b>
                            </div>
                            <div>
                              <div className="text-[10.5px] text-[var(--muted)]">Hours</div>
                              <b className="num text-[var(--head)]">{calcMins(v.startTime, v.endTime)}</b>
                            </div>
                            <button
                              type="button"
                              onClick={() => removeVisit(v.id)}
                              className="w-7 h-7 rounded-full bg-white flex items-center justify-center text-[var(--muted)] hover:text-[var(--redInk)] cursor-pointer"
                              aria-label="Remove visit"
                            >
                              ×
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </section>

                {/* Documents Card */}
                <section className="ion-card p-5 space-y-3">
                  <div className="flex items-start justify-between gap-2 flex-wrap">
                    <div>
                      <h2 className="m-0 text-[18px] font-bold text-[var(--head)]">Documents</h2>
                      <p className="m-0 mt-0.5 text-[12.5px] text-[var(--muted)]">
                        Includes photos and forms from the engineer app.
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <Link to="/job-reports" className="ion-btn ion-btn-sm">
                        <FileText className="w-3.5 h-3.5 text-[var(--muted)]" />
                        <span>Photo report</span>
                      </Link>
                      <button
                        type="button"
                        onClick={() => sapUploadRef.current?.click()}
                        className="ion-btn ion-btn-sm"
                      >
                        <ShieldCheck className="w-3.5 h-3.5 text-[var(--muted)]" />
                        <span>Add Site Audit Pro</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => docUploadRef.current?.click()}
                        className="ion-btn ion-btn-sm"
                      >
                        <Plus className="w-3.5 h-3.5 text-[var(--muted)]" />
                        <span>Upload</span>
                      </button>
                      <input
                        ref={sapUploadRef}
                        type="file"
                        multiple
                        className="hidden"
                        onChange={(e) => {
                          uploadFiles(e.target.files, 'doc');
                          e.target.value = '';
                        }}
                      />
                      <input
                        ref={docUploadRef}
                        type="file"
                        multiple
                        className="hidden"
                        onChange={(e) => {
                          uploadFiles(e.target.files);
                          e.target.value = '';
                        }}
                      />
                    </div>
                  </div>

                  {allAtts.length === 0 ? (
                    <div className="p-5 text-center text-xs text-[var(--muted)] bg-[var(--soft)] rounded-[14px]">
                      No documents yet. Upload files, or they arrive here from the engineer app.
                    </div>
                  ) : (
                    <div className="space-y-2">
                      <label className="inline-flex items-center gap-2 text-xs font-semibold text-[var(--muted)] cursor-pointer">
                        <input
                          type="checkbox"
                          checked={allDocsSelected}
                          onChange={() =>
                            setSelDocIds(
                              allDocsSelected ? new Set() : new Set(allAtts.map((a) => a.id)),
                            )
                          }
                          className="accent-[var(--limeDeep)]"
                        />
                        <span>Select all ({allAtts.length})</span>
                      </label>

                      <div className="space-y-1.5 max-h-[260px] overflow-y-auto">
                        {allAtts.map((att) => (
                          <div
                            key={att.id}
                            className="flex items-center gap-2.5 p-2.5 rounded-[12px] border border-[var(--line2)] bg-white"
                          >
                            <input
                              type="checkbox"
                              checked={selDocIds.has(att.id)}
                              onChange={() =>
                                setSelDocIds((prev) => {
                                  const n = new Set(prev);
                                  if (n.has(att.id)) n.delete(att.id);
                                  else n.add(att.id);
                                  return n;
                                })
                              }
                              className="accent-[var(--limeDeep)]"
                            />
                            {att.kind === 'photo' && att.mimeType.startsWith('image/') ? (
                              <img
                                src={att.dataUrl}
                                alt={att.filename}
                                className="w-9 h-9 rounded-lg object-cover shrink-0 border border-[var(--line2)]"
                              />
                            ) : (
                              <span className="w-9 h-9 rounded-lg bg-[var(--soft)] flex items-center justify-center shrink-0">
                                <FileText className="w-4 h-4 text-[var(--muted)]" />
                              </span>
                            )}
                            <div className="min-w-0 flex-1">
                              <div className="text-xs font-bold text-[var(--head)] truncate">
                                {att.filename}
                              </div>
                              <div className="text-[11px] text-[var(--muted)]">
                                {att.uploadedBy || 'Office'}
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => setPreviewAtt(att)}
                              className="w-8 h-8 rounded-full bg-[var(--soft)] flex items-center justify-center text-[var(--head)] cursor-pointer"
                            >
                              <Eye className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => deleteAttachment(att.id)}
                              className="w-8 h-8 rounded-full bg-[var(--soft)] flex items-center justify-center text-[var(--redInk)] cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </section>
              </div>

              {/* WhatsApp group Card (matching prototype) */}
              <section className="ion-card p-5 space-y-3">
                <div>
                  <h2 className="m-0 text-[18px] font-bold text-[var(--head)]">WhatsApp group</h2>
                  <p className="m-0 mt-0.5 text-[13px] text-[var(--muted)]">
                    Project updates in one group. Messages and photos from the group save to the job.
                  </p>
                </div>
                <div
                  role="switch"
                  aria-checked={job.whatsappGroup}
                  tabIndex={0}
                  onClick={() => patchJob({ whatsappGroup: !job.whatsappGroup })}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      patchJob({ whatsappGroup: !job.whatsappGroup });
                    }
                  }}
                  className={`ion-toggle h-auto min-h-[58px] py-3 ${job.whatsappGroup ? 'on' : ''}`}
                >
                  <span className="sw" />
                  <div>
                    <b className="text-[13.5px] text-[var(--head)] block">
                      {job.whatsappGroup ? 'WhatsApp group enabled for this job' : 'Set up a WhatsApp group now'}
                    </b>
                    <small className="text-[12.5px] text-[var(--muted)]">
                      Optional. You can add one later from the job.
                    </small>
                  </div>
                </div>
              </section>

              {/* Site history Card (matching prototype) */}
              {(() => {
                const hq = historyQuery.trim().toLowerCase();
                const filteredHistory = siteHistory.filter((hj) => {
                  if (!hq) return true;
                  const hay = `${hj.jobNumber} ${hj.name} ${hj.category} ${hj.assignments?.map((a) => a.engineer.name).join(' ') || ''}`.toLowerCase();
                  return hay.includes(hq);
                });
                return (
                  <section className="ion-card p-5 space-y-3">
                    <div className="flex items-start justify-between gap-3 flex-wrap">
                      <div>
                        <h2 className="m-0 text-[18px] font-bold text-[var(--head)]">Site history</h2>
                        <p className="m-0 mt-0.5 text-[13px] text-[var(--muted)]">
                          {siteHistory.length} other job{siteHistory.length === 1 ? '' : 's'} at {job.site.name}. Engineers see this in the app.
                        </p>
                      </div>
                      <div className="flex items-center gap-2 px-3 h-10 rounded-full border border-[var(--line)] bg-white min-w-[210px]">
                        <Search className="w-4 h-4 text-[var(--muted)]" />
                        <input
                          type="text"
                          value={historyQuery}
                          onChange={(e) => setHistoryQuery(e.target.value)}
                          placeholder="Search history"
                          className="w-full bg-transparent text-[13px] focus:outline-none"
                        />
                      </div>
                    </div>

                    {filteredHistory.length === 0 ? (
                      <div className="p-5 text-center text-xs text-[var(--muted)] bg-[var(--soft)] rounded-[14px]">
                        No other jobs recorded at this site.
                      </div>
                    ) : (
                      <div className="overflow-x-auto">
                        <table className="ion-table text-xs">
                          <thead>
                            <tr>
                              <th>Date ↓</th>
                              <th>Job</th>
                              <th>Engineer and notes</th>
                              <th>Status</th>
                              <th></th>
                            </tr>
                          </thead>
                          <tbody>
                            {filteredHistory.map((hj) => {
                              const engNames = hj.assignments?.map((a) => a.engineer.name).join(', ') || '—';
                              return (
                                <tr
                                  key={hj.id}
                                  onClick={() => navigate(`/jobs/${hj.jobNumber}`)}
                                  className="cursor-pointer"
                                >
                                  <td className="num text-[var(--muted)] whitespace-nowrap">
                                    {new Date(hj.createdAt).toLocaleDateString('en-GB', {
                                      day: '2-digit',
                                      month: '2-digit',
                                      year: '2-digit',
                                    })}
                                  </td>
                                  <td>
                                    <div className="flex items-center gap-2">
                                      <TypeBadge type={hj.type} />
                                      <b className="num text-[var(--head)]">{hj.jobNumber}</b>
                                      <span className="font-semibold text-[var(--head)]">{hj.name}</span>
                                    </div>
                                  </td>
                                  <td className="text-[var(--muted)]">{engNames}</td>
                                  <td>
                                    <StatusBadge status={hj.status} />
                                  </td>
                                  <td className="text-right text-[var(--muted)] font-bold">›</td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </section>
                );
              })()}
            </div>

            {/* Right Sticky Activity Sidebar */}
            <aside className="ion-card p-5 space-y-3 xl:sticky xl:top-5">
              <div className="flex items-center justify-between gap-2">
                <h2 className="m-0 text-[18px] font-bold text-[var(--head)]">Activity</h2>
                <button
                  type="button"
                  onClick={() => setEmailOpen(true)}
                  className="ion-btn ion-btn-go ion-btn-sm"
                >
                  <Mail className="w-3.5 h-3.5" />
                  <span>Email client</span>
                </button>
              </div>

              <div className="rounded-[14px] border border-[var(--line)] bg-white p-2.5 space-y-2">
                <textarea
                  rows={2}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault();
                      addNote();
                    }
                  }}
                  placeholder="Add a note for the office. Enter to add"
                  className="w-full text-[13px] resize-none focus:outline-none"
                />
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() => addNote()}
                    disabled={!note.trim()}
                    className="ion-btn ion-btn-go ion-btn-sm h-8 px-3.5 disabled:opacity-50"
                  >
                    Add note
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-between gap-2">
                <select
                  value={actFilter}
                  onChange={(e) => setActFilter(e.target.value)}
                  className="flex-1 h-9 px-3 rounded-[10px] border border-[var(--line)] bg-white text-xs font-bold text-[var(--head)]"
                >
                  <option value="all">All activity</option>
                  <option value="notes">Notes</option>
                  <option value="visits">Visits &amp; forms</option>
                  <option value="money">Costs &amp; POs</option>
                </select>
                <button
                  type="button"
                  onClick={() => setActNewest((v) => !v)}
                  className="ion-btn ion-btn-sm h-9 px-3"
                >
                  <ArrowUpDown className="w-3.5 h-3.5 text-[var(--muted)]" />
                  <span>{actNewest ? 'Newest' : 'Oldest'}</span>
                </button>
              </div>

              <div className="space-y-3 max-h-[540px] overflow-y-auto pt-1">
                {activities.length === 0 ? (
                  <div className="text-xs text-[var(--muted)] py-4 text-center">
                    No activity recorded yet.
                  </div>
                ) : (
                  activities.map((a) => (
                    <div key={a.id} className="flex items-start gap-2.5 text-xs">
                      <span className="w-7 h-7 rounded-full bg-[var(--soft)] text-[var(--muted)] flex items-center justify-center shrink-0 mt-0.5">
                        <FileText className="w-3.5 h-3.5" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="font-semibold text-[var(--head)] leading-snug">
                          {a.message}
                        </div>
                        <div className="text-[11px] text-[var(--muted)] mt-0.5">
                          {a.actorName}, {formatDateTime(a.createdAt)}
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </aside>
          </div>
        )}

        {/* SUB-TAB 2: SCHEDULE */}
        {tab === 'schedule' && (
          <section className="ion-card p-6">
            <div className="grid lg:grid-cols-[1fr_360px] gap-6">
              <div className="space-y-3">
                <div className="text-sm font-bold text-[var(--head)]">
                  Booked visits ({(job.visits || []).length})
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
          </section>
        )}

        {/* SUB-TAB 3: COSTS */}
        {tab === 'costs' && (
          <section className="ion-card p-6 space-y-4">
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
          </section>
        )}

        {/* SUB-TAB 4: PURCHASE ORDERS */}
        {tab === 'pos' && (
          <section className="ion-card p-6 space-y-4">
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
          </section>
        )}
      </div>

      {/* Edit Job Header Modal */}
      <Modal open={editModalOpen} onClose={() => setEditModalOpen(false)} title="Edit job details">
        <div className="space-y-3 text-xs">
          <div>
            <label className="block font-bold mb-1">Job name</label>
            <input
              value={jobTitle}
              onChange={(e) => setJobTitle(e.target.value)}
              className="w-full h-10 px-3 rounded-[12px] border border-[var(--line)]"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-bold mb-1">Job type</label>
              <select
                value={job.type}
                onChange={(e) => patchJob({ type: e.target.value as JobType })}
                className="w-full h-10 px-3 rounded-[12px] border border-[var(--line)]"
              >
                <option value="CALL">Call-out</option>
                <option value="SERVICE">PPM</option>
                <option value="PROJECT">Project</option>
                <option value="INSTALL">Installation</option>
              </select>
            </div>
            <div>
              <label className="block font-bold mb-1">Category</label>
              <select
                value={job.category}
                onChange={(e) => patchJob({ category: e.target.value })}
                className="w-full h-10 px-3 rounded-[12px] border border-[var(--line)]"
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-bold mb-1">Priority</label>
              <select
                value={job.priority}
                onChange={(e) => patchJob({ priority: Number(e.target.value) })}
                className="w-full h-10 px-3 rounded-[12px] border border-[var(--line)]"
              >
                {[1, 2, 3, 4, 5, 6, 7].map((p) => (
                  <option key={p} value={p}>
                    P{p} · {PRIORITY_META[p]?.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-bold mb-1">Order no.</label>
              <input
                value={orderRef}
                onChange={(e) => setOrderRef(e.target.value)}
                className="w-full h-10 px-3 rounded-[12px] border border-[var(--line)]"
              />
            </div>
          </div>
          <label className="inline-flex items-center gap-2 font-semibold cursor-pointer">
            <input
              type="checkbox"
              checked={job.awaitingPo}
              onChange={(e) => patchJob({ awaitingPo: e.target.checked })}
            />
            Awaiting client PO
          </label>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setEditModalOpen(false)}>
              Cancel
            </Button>
            <Button
              onClick={async () => {
                await patchJob({
                  name: jobTitle.trim() || job.name,
                  orderRef: orderRef.trim() || null,
                });
                setEditModalOpen(false);
              }}
            >
              Done
            </Button>
          </div>
        </div>
      </Modal>

      {/* Email Client Modal */}
      <Modal open={emailOpen} onClose={() => setEmailOpen(false)} title="Email client">
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            await api('/gmail/send', {
              method: 'POST',
              body: JSON.stringify({ to: emailTo.trim(), subject: emailSubj.trim(), body: emailBody }),
            }).catch(() => null);
            await api(`/jobs/${job.id}/activities`, {
              method: 'POST',
              body: JSON.stringify({ message: `Emailed ${emailTo.trim()}: ${emailSubj.trim()}` }),
            });
            setEmailOpen(false);
            load();
          }}
          className="space-y-3 text-xs"
        >
          <input
            type="email"
            required
            value={emailTo}
            onChange={(e) => setEmailTo(e.target.value)}
            placeholder="client@company.co.uk"
            className="w-full h-10 px-3 rounded-[12px] border border-[var(--line)]"
          />
          <input
            required
            value={emailSubj}
            onChange={(e) => setEmailSubj(e.target.value)}
            className="w-full h-10 px-3 rounded-[12px] border border-[var(--line)]"
          />
          <textarea
            rows={4}
            required
            value={emailBody}
            onChange={(e) => setEmailBody(e.target.value)}
            className="w-full p-3 rounded-[12px] border border-[var(--line)]"
          />
          <div className="flex justify-end gap-2">
            <Button variant="secondary" type="button" onClick={() => setEmailOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">Send email</Button>
          </div>
        </form>
      </Modal>

      {/* Document / Photo Preview Modal */}
      <Modal
        open={Boolean(previewAtt)}
        onClose={() => setPreviewAtt(null)}
        title={previewAtt?.filename || 'Preview'}
      >
        {previewAtt && (
          <div className="space-y-3">
            {previewAtt.mimeType.startsWith('image/') ? (
              <img src={previewAtt.dataUrl} alt={previewAtt.filename} className="w-full rounded-[12px]" />
            ) : (
              <iframe
                src={previewAtt.dataUrl}
                title={previewAtt.filename}
                className="w-full h-[420px] rounded-[12px] border border-[var(--line)]"
              />
            )}
            <div className="flex justify-end gap-2">
              <Button variant="secondary" onClick={() => setPreviewAtt(null)}>
                Close
              </Button>
              <a
                href={previewAtt.dataUrl}
                download={previewAtt.filename}
                className="ion-btn ion-btn-go ion-btn-sm"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Download</span>
              </a>
            </div>
          </div>
        )}
      </Modal>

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
    </Layout>
  );
}
