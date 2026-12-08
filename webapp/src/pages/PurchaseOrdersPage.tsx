import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, Check, Download, Eye, FileText, Plus, Smartphone, X } from 'lucide-react';
import { Layout } from '../components/Layout';
import { PoDetailView, type PoDetailRecord } from '../components/pos/PoDetailView';
import { AlertBanner, Avatar, Button, Dropdown, EmptyState, Modal, SearchInput } from '../components/ui';
import { api } from '../lib/api';
import { formatGBP, type JobStatus, type JobType, STATUS_META, TYPE_META } from '../lib/constants';
import { exportToCsv } from '../lib/csv';

interface PoLineRow {
  id: number;
  description: string;
  code?: string | null;
  qty: number;
  receivedQty: number;
  unitCost: number;
}

interface SupplierInvSummary {
  id: number;
  invoiceNumber: string;
  totalAmount?: number;
  total?: number;
  status: string;
}

interface PoRow {
  id: number;
  poNumber: string;
  supplier: string;
  description: string;
  qty: number;
  unitPrice: number;
  total: number;
  raisedBy: string;
  status: string;
  deliveryType?: string;
  queryReason?: string | null;
  createdAt: string;
  lines?: PoLineRow[];
  supplierInvoices?: SupplierInvSummary[];
  job?: {
    id: number;
    jobNumber: number;
    name: string;
    type?: JobType;
    client?: { name: string };
    site?: { name: string; postcode?: string | null };
  } | null;
}

interface SupplierInvRow {
  id: number;
  supplierName: string;
  invoiceNumber: string;
  netAmount: number;
  vatAmount: number;
  totalAmount: number;
  total?: number;
  status: string;
  queryNote?: string | null;
  issuedAt: string;
  po?: { id: number; poNumber: string; total: number } | null;
  job?: { id: number; jobNumber: number; name: string } | null;
}

interface JobOpt {
  id: number;
  jobNumber: number;
  name: string;
  type?: JobType;
  status?: string;
  category?: string;
  orderRef?: string | null;
  client: { name: string };
  site?: { name: string; postcode?: string | null } | null;
  visits?: { engineer?: { name: string }; scheduledDate?: string | null }[];
}

interface RaiseLine {
  description: string;
  qty: string;
  unitCost: string;
}

type PoTabKey = 'ALL' | 'APPROVED' | 'PARTIAL' | 'RECEIVED' | 'IN_QUERY' | 'CANCELLED';
type SortKey = 'no' | 'sup' | 'job' | 'meth' | 'date' | 'net' | 'status';

const PO_TABS: { key: PoTabKey; label: string; dot?: string }[] = [
  { key: 'ALL', label: 'All' },
  { key: 'APPROVED', label: 'Approved', dot: '#3D7CC0' },
  { key: 'PARTIAL', label: 'Partially received', dot: '#7A62C2' },
  { key: 'RECEIVED', label: 'Received', dot: '#2E9A5B' },
  { key: 'IN_QUERY', label: 'In query', dot: '#D64545' },
  { key: 'CANCELLED', label: 'Cancelled', dot: '#9AA19A' },
];

const PO_STATUS_STYLE: Record<string, { label: string; dot: string; bg: string; ink: string }> = {
  RAISED: { label: 'Approved', dot: '#3D7CC0', bg: '#E3EEF8', ink: '#24527F' },
  APPROVED: { label: 'Approved', dot: '#3D7CC0', bg: '#E3EEF8', ink: '#24527F' },
  ORDERED: { label: 'Sent to supplier', dot: '#3D7CC0', bg: '#E3EEF8', ink: '#24527F' },
  PARTIAL: { label: 'Partially received', dot: '#7A62C2', bg: '#F0EBFA', ink: '#5A4596' },
  RECEIVED: { label: 'Received', dot: '#2E9A5B', bg: '#E3F4EA', ink: '#1C6B3D' },
  IN_QUERY: { label: 'In query', dot: '#D64545', bg: '#FCEBEA', ink: '#A92F2F' },
  CANCELLED: { label: 'Cancelled', dot: '#9AA19A', bg: '#EFF0EE', ink: '#4C514B' },
  INVOICED: { label: 'Received', dot: '#2E9A5B', bg: '#E3F4EA', ink: '#1C6B3D' },
};

function dmyShort(iso?: string | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const yy = String(d.getFullYear()).slice(-2);
  return `${dd}/${mm}/${yy}`;
}

function normPoTab(status: string): PoTabKey {
  if (status === 'RAISED' || status === 'APPROVED' || status === 'ORDERED') return 'APPROVED';
  if (status === 'PARTIAL') return 'PARTIAL';
  if (status === 'RECEIVED' || status === 'INVOICED') return 'RECEIVED';
  if (status === 'IN_QUERY') return 'IN_QUERY';
  if (status === 'CANCELLED') return 'CANCELLED';
  return 'APPROVED';
}

export function PurchaseOrdersPage() {
  const [view, setView] = useState<'pos' | 'sinv'>('pos');
  const [openPoId, setOpenPoId] = useState<number | null>(null);
  const [openPoTab, setOpenPoTab] = useState<'order' | 'invoice'>('order');
  const [openPoLogInv, setOpenPoLogInv] = useState(false);
  const [pos, setPos] = useState<PoRow[]>([]);
  const [sinvs, setSinvs] = useState<SupplierInvRow[]>([]);
  const [jobsList, setJobsList] = useState<JobOpt[]>([]);

  const [tab, setTab] = useState<PoTabKey>('ALL');
  const [staffFilter, setStaffFilter] = useState('');
  const [methFilter, setMethFilter] = useState('');
  const [supFilter, setSupFilter] = useState('');
  const [q, setQ] = useState('');
  const [sort, setSort] = useState<SortKey>('date');
  const [dir, setDir] = useState<1 | -1>(-1);
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [banner, setBanner] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Supplier invoice tab
  const [sinvTab, setSinvTab] = useState<
    'ALL' | 'NEEDS_ACTION' | 'AWAITING' | 'TO_CHECK' | 'MATCHED' | 'PAID' | 'QUERY' | 'CREDIT'
  >('ALL');
  const [sinvSup, setSinvSup] = useState('');
  const [sinvQ, setSinvQ] = useState('');

  // Modals
  const [previewPo, setPreviewPo] = useState<PoRow | null>(null);
  const [recvPo, setRecvPo] = useState<PoRow | null>(null);
  const [recvQtys, setRecvQtys] = useState<Record<number, number>>({});
  const [queryPo, setQueryPo] = useState<PoRow | null>(null);
  const [queryReason, setQueryReason] = useState('');

  const [invModal, setInvModal] = useState(false);
  const [invModalMode, setInvModalMode] = useState<'pick' | 'no-po'>('pick');
  const [invPickQ, setInvPickQ] = useState('');
  const [invPoId, setInvPoId] = useState('');
  const [invSupplier, setInvSupplier] = useState('');
  const [invNum, setInvNum] = useState('');
  const [invNet, setInvNet] = useState('0');

  const [raiseModal, setRaiseModal] = useState(false);
  const [raiseMenuOpen, setRaiseMenuOpen] = useState(false);
  const raiseMenuRef = useRef<HTMLDivElement | null>(null);
  const [raiseMode, setRaiseMode] = useState<'job-pick' | 'job-form' | 'gen'>('job-pick');
  const [jobPickQ, setJobPickQ] = useState('');
  const [raiseGenCategory, setRaiseGenCategory] = useState('Van stock');
  const [raiseVan, setRaiseVan] = useState('');
  const [raiseNote, setRaiseNote] = useState('');
  const [raiseJobId, setRaiseJobId] = useState('');
  const [raiseSupplier, setRaiseSupplier] = useState('CEF Liverpool');
  const [raiseDelivery, setRaiseDelivery] = useState('Delivery');
  const [raiseLines, setRaiseLines] = useState<RaiseLine[]>([
    { description: '', qty: '1', unitCost: '' },
  ]);

  async function load() {
    const [poRes, siRes] = await Promise.all([
      api<{ items: PoRow[] }>('/purchase-orders'),
      api<SupplierInvRow[]>('/purchase-orders/supplier-invoices').catch(() => []),
    ]);
    setPos(poRes.items || []);
    setSinvs(siRes || []);
  }

  useEffect(() => {
    load();
    api<{ items: JobOpt[] }>('/jobs?limit=100')
      .then((r) => setJobsList(r.items || []))
      .catch(() => {});
  }, []);

  useEffect(() => {
    function onDocClick(e: MouseEvent) {
      if (raiseMenuRef.current && !raiseMenuRef.current.contains(e.target as Node)) {
        setRaiseMenuOpen(false);
      }
    }
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  const staffOptions = useMemo(() => {
    const set = new Set<string>();
    pos.forEach((p) => {
      if (p.raisedBy) set.add(p.raisedBy);
    });
    return [
      { value: '', label: 'All staff' },
      ...Array.from(set)
        .sort()
        .map((s) => ({ value: s, label: s })),
    ];
  }, [pos]);

  const supplierOptions = useMemo(() => {
    const set = new Set<string>();
    pos.forEach((p) => {
      if (p.supplier) set.add(p.supplier);
    });
    return [
      { value: '', label: 'All suppliers' },
      ...Array.from(set)
        .sort()
        .map((s) => ({ value: s, label: s })),
    ];
  }, [pos]);

  const base = useMemo(() => {
    const query = q.trim().toLowerCase();
    return pos.filter((p) => {
      if (staffFilter && p.raisedBy !== staffFilter) return false;
      if (methFilter && (p.deliveryType || 'Delivery') !== methFilter) return false;
      if (supFilter && p.supplier !== supFilter) return false;
      if (query) {
        const hay = `${p.poNumber} ${p.supplier} ${p.description} ${p.raisedBy} ${p.job?.jobNumber || ''} ${p.job?.name || ''} ${p.job?.client?.name || ''} ${p.job?.site?.name || ''}`.toLowerCase();
        if (!hay.includes(query)) return false;
      }
      return true;
    });
  }, [pos, staffFilter, methFilter, supFilter, q]);

  const list = useMemo(() => {
    const filtered = tab === 'ALL' ? base : base.filter((p) => normPoTab(p.status) === tab);
    return [...filtered].sort((a, b) => {
      let va: string | number = 0;
      let vb: string | number = 0;
      switch (sort) {
        case 'no':
          va = Number(a.poNumber.replace(/\D/g, '')) || 0;
          vb = Number(b.poNumber.replace(/\D/g, '')) || 0;
          break;
        case 'sup':
          va = a.supplier;
          vb = b.supplier;
          break;
        case 'job':
          va = a.job?.jobNumber || 0;
          vb = b.job?.jobNumber || 0;
          break;
        case 'meth':
          va = a.deliveryType || 'Delivery';
          vb = b.deliveryType || 'Delivery';
          break;
        case 'net':
          va = a.total;
          vb = b.total;
          break;
        case 'status':
          va = a.status;
          vb = b.status;
          break;
        case 'date':
        default:
          va = new Date(a.createdAt).getTime();
          vb = new Date(b.createdAt).getTime();
          break;
      }
      if (typeof va === 'number' && typeof vb === 'number') return (va - vb) * dir;
      return String(va).localeCompare(String(vb)) * dir;
    });
  }, [base, tab, sort, dir]);

  const kpi = useMemo(() => {
    const awaitingDelivery = pos.filter((p) =>
      ['RAISED', 'APPROVED', 'ORDERED', 'PARTIAL'].includes(p.status),
    );
    const noInvoiceYet = pos.filter(
      (p) =>
        ['RECEIVED', 'PARTIAL'].includes(p.status) &&
        (!p.supplierInvoices || p.supplierInvoices.length === 0),
    );
    const invToAction = sinvs.filter((s) =>
      ['TO_CHECK', 'QUERY', 'To check', 'Query'].includes(s.status),
    );
    const onOrderNet = awaitingDelivery.reduce((s, p) => s + Number(p.total || 0), 0);
    return {
      awaitingCount: awaitingDelivery.length,
      noInvCount: noInvoiceYet.length,
      actionCount: invToAction.length + noInvoiceYet.length,
      onOrderNet,
    };
  }, [pos, sinvs]);

  function toggleSort(next: SortKey) {
    if (sort === next) setDir((d) => (d === 1 ? -1 : 1));
    else {
      setSort(next);
      setDir(1);
    }
  }

  async function submitReceive(e: React.FormEvent) {
    e.preventDefault();
    if (!recvPo) return;
    await api(`/purchase-orders/${recvPo.id}/receive`, {
      method: 'POST',
      body: JSON.stringify({
        lines: (recvPo.lines || []).map((l) => ({
          lineId: l.id,
          receivedQty: recvQtys[l.id] ?? l.qty,
        })),
      }),
    });
    setRecvPo(null);
    setBanner({ type: 'ok', text: `Goods receipt saved for ${recvPo.poNumber}` });
    load();
  }

  async function submitQuery(e: React.FormEvent) {
    e.preventDefault();
    if (!queryPo) return;
    await api(`/purchase-orders/${queryPo.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ status: 'IN_QUERY', queryReason: queryReason.trim() }),
    });
    setQueryPo(null);
    setQueryReason('');
    load();
  }

  async function submitSupplierInv(e: React.FormEvent) {
    e.preventDefault();
    await api('/purchase-orders/supplier-invoices', {
      method: 'POST',
      body: JSON.stringify({
        poId: invPoId ? Number(invPoId) : undefined,
        supplierName: invSupplier.trim(),
        invoiceNumber: invNum.trim(),
        netAmount: Number(invNet) || 0,
      }),
    });
    setInvModal(false);
    setInvNum('');
    setInvNet('0');
    setBanner({ type: 'ok', text: 'Supplier invoice logged and matched' });
    load();
  }

  async function submitRaisePo(e: React.FormEvent) {
    e.preventDefault();
    const targetJobId = raiseMode === 'job-form' ? raiseJobId : String(jobsList[0]?.id || '');
    if (!targetJobId) return;
    const validLines = raiseLines
      .filter((l) => l.description.trim())
      .map((l) => ({
        description: l.description.trim(),
        qty: Number(l.qty) || 1,
        unitCost: Number(l.unitCost) || 0,
      }));
    if (validLines.length === 0) return;
    const first = validLines[0];
    const descSummary =
      validLines.length === 1 ? first.description : `${first.description} (+${validLines.length - 1} more)`;
    await api(`/jobs/${targetJobId}/purchase-orders`, {
      method: 'POST',
      body: JSON.stringify({
        supplier: raiseSupplier.trim(),
        deliveryType: raiseDelivery,
        description: raiseMode === 'gen' ? `[${raiseGenCategory}] ${descSummary}` : descSummary,
        qty: first.qty,
        unitPrice: first.unitCost,
        notes:
          raiseMode === 'gen'
            ? [raiseGenCategory, raiseVan, raiseNote.trim()].filter(Boolean).join(' · ')
            : raiseNote.trim() || undefined,
        lines: validLines,
      }),
    });
    setRaiseModal(false);
    setRaiseLines([{ description: '', qty: '1', unitCost: '' }]);
    setRaiseNote('');
    setBanner({ type: 'ok', text: 'Purchase order raised' });
    load();
  }

  function exportCsv() {
    const rows = selected.size > 0 ? list.filter((p) => selected.has(p.id)) : list;
    exportToCsv(
      `ionfm-pos-${new Date().toISOString().slice(0, 10)}.csv`,
      ['PO #', 'Supplier', 'Job #', 'Description', 'Method', 'Raised By', 'Date', 'Net GBP', 'Status'],
      rows.map((p) => [
        p.poNumber,
        p.supplier,
        p.job ? `#${p.job.jobNumber}` : '',
        p.description,
        p.deliveryType || 'Delivery',
        p.raisedBy,
        dmyShort(p.createdAt),
        p.total.toFixed(2),
        p.status,
      ]),
    );
  }

  // Build unified supplier invoice rows (logged supplier invoices + received/partial POs awaiting invoice)
  const sinvUnified = useMemo(() => {
    const query = sinvQ.trim().toLowerCase();
    const awaitingPos = pos.filter(
      (p) =>
        ['RECEIVED', 'PARTIAL'].includes(p.status) &&
        (!p.supplierInvoices || p.supplierInvoices.length === 0),
    );
    type Row =
      | { kind: 'inv'; si: SupplierInvRow; po: PoRow | undefined; stage: string }
      | { kind: 'awaiting'; po: PoRow; stage: 'AWAITING' };

    const invRows: Row[] = sinvs.map((si) => {
      const po = si.po ? pos.find((p) => p.id === si.po!.id) : undefined;
      let stage = 'TO_CHECK';
      if (['MATCHED', 'Approved'].includes(si.status)) stage = 'MATCHED';
      else if (['PAID', 'Paid'].includes(si.status)) stage = 'PAID';
      else if (['QUERY', 'Query'].includes(si.status)) stage = 'QUERY';
      else if (['CREDIT_REQUESTED', 'Credit requested'].includes(si.status)) stage = 'CREDIT';
      return { kind: 'inv', si, po, stage };
    });

    const awaitRows: Row[] = awaitingPos.map((po) => ({
      kind: 'awaiting',
      po,
      stage: 'AWAITING',
    }));

    const all = [...invRows, ...awaitRows].filter((r) => {
      const supName = r.kind === 'inv' ? r.si.supplierName : r.po.supplier;
      if (sinvSup && supName !== sinvSup) return false;
      if (query) {
        const hay =
          r.kind === 'inv'
            ? `${r.si.invoiceNumber} ${r.si.supplierName} ${r.si.po?.poNumber || ''} ${r.si.job?.jobNumber || ''} ${r.si.job?.name || ''}`
            : `${r.po.poNumber} ${r.po.supplier} ${r.po.job?.jobNumber || ''} ${r.po.job?.name || ''}`;
        if (!hay.toLowerCase().includes(query)) return false;
      }
      return true;
    });

    return all;
  }, [sinvs, pos, sinvSup, sinvQ]);

  const filteredSinvs = useMemo(() => {
    return sinvUnified.filter((r) => {
      if (sinvTab === 'ALL') return r.stage !== 'AWAITING';
      if (sinvTab === 'NEEDS_ACTION')
        return ['AWAITING', 'TO_CHECK', 'QUERY', 'CREDIT'].includes(r.stage);
      return r.stage === sinvTab;
    });
  }, [sinvUnified, sinvTab]);

  const activeNetTotal = list
    .filter((p) => p.status !== 'CANCELLED')
    .reduce((s, p) => s + Number(p.total || 0), 0);

  const openPo = useMemo(
    () => (openPoId ? pos.find((p) => p.id === openPoId) || null : null),
    [openPoId, pos],
  );

  return (
    <Layout title="Purchase orders">
      {openPo ? (
        <PoDetailView
          key={`${openPo.id}-${openPoTab}-${openPoLogInv ? 'log' : 'view'}`}
          po={openPo as PoDetailRecord}
          initialTab={openPoTab}
          initialLogInv={openPoLogInv}
          onBack={() => {
            setOpenPoId(null);
            setOpenPoTab('order');
            setOpenPoLogInv(false);
          }}
          onReload={load}
          onReceiveClick={(po) => {
            const init: Record<number, number> = {};
            (po.lines || []).forEach((l) => {
              init[l.id] = l.qty;
            });
            setRecvQtys(init);
            setRecvPo(po as PoRow);
          }}
          onQueryClick={(po) => setQueryPo(po as PoRow)}
          onLogInvoiceClick={(po) => {
            setInvPoId(String(po.id));
            setInvSupplier(po.supplier);
            setInvNet(String(po.total));
            setInvModal(true);
          }}
          onPreviewDocClick={(po) => setPreviewPo(po as PoRow)}
        />
      ) : (
      <div className="space-y-4">
        {banner && <AlertBanner type={banner.type} text={banner.text} />}

        {/* Top KPI Strip */}
        <section className="attn" aria-label="Purchase orders to check">
          <button
            type="button"
            onClick={() => {
              setView('pos');
              setTab(tab === 'APPROVED' ? 'ALL' : 'APPROVED');
            }}
            className={`att amber ${view === 'pos' && tab === 'APPROVED' ? 'on' : ''}`}
          >
            <span className="n num">{kpi.awaitingCount}</span>
            <span className="l">
              Awaiting delivery
              <small>Not all received</small>
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              setView('pos');
              setTab(tab === 'RECEIVED' ? 'ALL' : 'RECEIVED');
            }}
            className={`att ${view === 'pos' && tab === 'RECEIVED' ? 'on' : ''}`}
          >
            <span className="n num">{kpi.noInvCount}</span>
            <span className="l">
              No invoice yet
              <small>Received, chase it</small>
            </span>
          </button>

          <button
            type="button"
            onClick={() => setView('sinv')}
            className={`att ${view === 'sinv' ? 'on' : ''}`}
          >
            <span className="n num">{kpi.actionCount}</span>
            <span className="l">
              Invoices to action
              <small>To check or in query</small>
            </span>
          </button>

          <div className="lpstat">
            <small>On order</small>
            <b className="num">{formatGBP(kpi.onOrderNet)}</b>
          </div>

          <div className="ml-auto flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setInvModalMode('pick');
                setInvPickQ('');
                setInvModal(true);
              }}
              className="h-11 px-4 rounded-full bg-white border border-[var(--line)] text-[var(--head)] text-[13px] font-bold inline-flex items-center gap-2 hover:border-[#C9CDC4] cursor-pointer"
            >
              <FileText className="w-4 h-4 text-[var(--muted)]" /> Log supplier invoice
            </button>

            <div className="relative" ref={raiseMenuRef}>
              <Button onClick={() => setRaiseMenuOpen((v) => !v)} className="h-11 px-5">
                <Plus className="w-4 h-4" /> Raise PO
              </Button>
              {raiseMenuOpen && (
                <div className="absolute right-0 top-[calc(100%+8px)] z-40 w-72 rounded-[16px] border border-[var(--line)] bg-[var(--card)] shadow-[0_14px_34px_rgba(0,0,0,0.14)] py-2 text-left">
                  <button
                    type="button"
                    onClick={() => {
                      setRaiseMenuOpen(false);
                      setRaiseMode('job-pick');
                      setJobPickQ('');
                      setRaiseLines([{ description: '', qty: '1', unitCost: '' }]);
                      setRaiseModal(true);
                    }}
                    className="w-full px-4 py-2.5 text-left hover:bg-[var(--soft)] text-[13.5px] font-medium text-[var(--head)] cursor-pointer"
                  >
                    For a job
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setRaiseMenuOpen(false);
                      setRaiseMode('gen');
                      setRaiseLines([{ description: '', qty: '1', unitCost: '' }]);
                      setRaiseModal(true);
                    }}
                    className="w-full px-4 py-2.5 text-left hover:bg-[var(--soft)] text-[13.5px] font-medium text-[var(--head)] cursor-pointer flex items-baseline gap-2"
                  >
                    <span>Not for a job</span>
                    <span className="text-[11.5px] font-normal text-[var(--muted)]">
                      Van stock, tools, PPE, office
                    </span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </section>

        {/* Main Card */}
        {view === 'pos' ? (
          <section className="ion-card overflow-visible">
            {/* Status Tabs */}
            <div className="ion-tabs">
              {PO_TABS.map((t) => {
                const count =
                  t.key === 'ALL' ? base.length : base.filter((p) => normPoTab(p.status) === t.key).length;
                return (
                  <button
                    key={t.key}
                    type="button"
                    onClick={() => setTab(t.key)}
                    className={`ion-tab ${tab === t.key ? 'on' : ''}`}
                  >
                    {t.dot && (
                      <span
                        className="inline-block w-1.5 h-1.5 rounded-full mr-1.5"
                        style={{ backgroundColor: t.dot }}
                      />
                    )}
                    {t.label} <span className="num text-[11px] font-bold opacity-75 ml-1">{count}</span>
                  </button>
                );
              })}
            </div>

            {/* Filter Row */}
            <div className="flex flex-wrap items-center justify-between gap-2.5 px-4 py-3 border-b border-[var(--line2)]">
              <div className="flex items-center gap-2.5">
                <div className="seg" role="group" aria-label="What to list">
                  <button type="button" className="on" onClick={() => setView('pos')}>
                    Orders <span className="segc num">{pos.length}</span>
                  </button>
                  <button type="button" onClick={() => setView('sinv')}>
                    Supplier invoices <span className="segc num">{sinvs.length}</span>
                  </button>
                </div>

                {(staffFilter || methFilter || supFilter || q) && (
                  <button
                    type="button"
                    onClick={() => {
                      setStaffFilter('');
                      setMethFilter('');
                      setSupFilter('');
                      setQ('');
                    }}
                    className="text-xs font-semibold text-[var(--limeInk)] hover:underline cursor-pointer"
                  >
                    Clear filters
                  </button>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <Dropdown
                  value={staffFilter}
                  options={staffOptions}
                  onChange={setStaffFilter}
                  className="w-[140px]"
                />
                <Dropdown
                  value={methFilter}
                  options={[
                    { value: '', label: 'All methods' },
                    { value: 'Delivery', label: 'Delivery' },
                    { value: 'Collection', label: 'Collection' },
                  ]}
                  onChange={setMethFilter}
                  className="w-[140px]"
                />
                <Dropdown
                  value={supFilter}
                  options={supplierOptions}
                  onChange={setSupFilter}
                  searchable
                  className="w-[155px]"
                />
                <SearchInput value={q} onChange={setQ} placeholder="Search purchase orders" className="w-[210px]" />
                <Button variant="secondary" onClick={exportCsv}>
                  <Download className="w-3.5 h-3.5" /> Export
                </Button>
              </div>
            </div>

            {list.length === 0 ? (
              <div className="p-8">
                <EmptyState
                  message={
                    pos.length
                      ? 'No purchase orders match these filters'
                      : 'No purchase orders yet — raise one here or from the Purchase orders tab inside a job.'
                  }
                />
              </div>
            ) : (
              <>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-[12.5px] border-collapse">
                    <thead className="bg-[var(--card)] text-[var(--muted)] border-b border-[var(--line2)] text-[11px] font-semibold">
                      <tr>
                        <th className="pl-4 pr-2 py-2.5 w-9">
                          <input
                            type="checkbox"
                            checked={selected.size === list.length && list.length > 0}
                            onChange={() =>
                              setSelected(selected.size === list.length ? new Set() : new Set(list.map((p) => p.id)))
                            }
                            className="accent-[var(--lime)] rounded cursor-pointer"
                          />
                        </th>
                        <th className="px-3 py-2.5 cursor-pointer select-none whitespace-nowrap" onClick={() => toggleSort('no')}>
                          PO {sort === 'no' ? (dir === 1 ? '↑' : '↓') : '↕'}
                        </th>
                        <th className="px-3 py-2.5 cursor-pointer select-none whitespace-nowrap" onClick={() => toggleSort('sup')}>
                          Supplier {sort === 'sup' ? (dir === 1 ? '↑' : '↓') : '↕'}
                        </th>
                        <th className="px-3 py-2.5 cursor-pointer select-none whitespace-nowrap" onClick={() => toggleSort('job')}>
                          Charged to {sort === 'job' ? (dir === 1 ? '↑' : '↓') : '↕'}
                        </th>
                        <th className="px-3 py-2.5 whitespace-nowrap">Items</th>
                        <th className="px-3 py-2.5 cursor-pointer select-none whitespace-nowrap" onClick={() => toggleSort('meth')}>
                          Delivery method {sort === 'meth' ? (dir === 1 ? '↑' : '↓') : '↕'}
                        </th>
                        <th className="px-3 py-2.5 cursor-pointer select-none whitespace-nowrap" onClick={() => toggleSort('date')}>
                          Raised {sort === 'date' ? (dir === 1 ? '↑' : '↓') : '↕'}
                        </th>
                        <th className="px-3 py-2.5 cursor-pointer select-none whitespace-nowrap" onClick={() => toggleSort('net')}>
                          Net {sort === 'net' ? (dir === 1 ? '↑' : '↓') : '↕'}
                        </th>
                        <th className="px-3 py-2.5 cursor-pointer select-none whitespace-nowrap" onClick={() => toggleSort('status')}>
                          Status {sort === 'status' ? (dir === 1 ? '↑' : '↓') : '↕'}
                        </th>
                        <th className="px-3 py-2.5 whitespace-nowrap">Supplier invoice</th>
                        <th className="pr-4 pl-2 py-2.5 w-[170px]" />
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--line2)]">
                      {list.map((po) => {
                        const isCancelled = po.status === 'CANCELLED';
                        const isReceived = po.status === 'RECEIVED' || po.status === 'INVOICED';
                        const isCollection = (po.deliveryType || '').toLowerCase() === 'collection';
                        const st =
                          po.status === 'RAISED' && isCollection
                            ? { label: 'Ready to collect', dot: '#2A9D8F', bg: '#E1F5F2', ink: '#17665D' }
                            : PO_STATUS_STYLE[po.status] || PO_STATUS_STYLE.APPROVED;
                        const itemCount = po.lines && po.lines.length > 0 ? po.lines.length : 1;
                        const firstItem =
                          po.lines && po.lines.length > 0
                            ? `${po.lines[0].qty} × ${po.lines[0].description}`
                            : `${po.qty} × ${po.description}`;
                        const linkedInv = po.supplierInvoices?.[0];
                        const jobTypeMeta = po.job?.type ? TYPE_META[po.job.type] : null;
                        const siteText = [po.job?.client?.name, po.job?.site?.name, po.job?.site?.postcode]
                          .filter(Boolean)
                          .join(', ');

                        return (
                          <tr
                            key={po.id}
                            onClick={(e) => {
                              if ((e.target as HTMLElement).closest('button, a, input')) return;
                              setOpenPoId(po.id);
                            }}
                            className={`hover:bg-[var(--soft)]/60 transition-colors cursor-pointer ${isCancelled ? 'opacity-55' : ''}`}
                          >
                            <td className="pl-4 pr-2 py-3 align-middle">
                              <input
                                type="checkbox"
                                checked={selected.has(po.id)}
                                onChange={() =>
                                  setSelected((prev) => {
                                    const n = new Set(prev);
                                    if (n.has(po.id)) n.delete(po.id);
                                    else n.add(po.id);
                                    return n;
                                  })
                                }
                                className="accent-[var(--lime)] rounded cursor-pointer"
                              />
                            </td>

                            <td className="px-3 py-3 align-middle whitespace-nowrap">
                              <button
                                type="button"
                                onClick={() => setOpenPoId(po.id)}
                                className="font-bold text-[var(--head)] num hover:text-[var(--limeInk)] hover:underline cursor-pointer text-left"
                              >
                                {po.poNumber}
                              </button>
                              {po.raisedBy && !po.raisedBy.toLowerCase().includes('lorren') && (
                                <span className="inline-flex items-center gap-1 mt-1 px-1.5 py-0.5 rounded bg-[var(--soft)] border border-[var(--line)] text-[10px] font-medium text-[var(--muted)]">
                                  <Smartphone className="w-2.5 h-2.5" /> Engineer app
                                </span>
                              )}
                            </td>

                            <td className="px-3 py-3 align-middle font-semibold text-[var(--head)]">
                              {po.supplier}
                            </td>

                            <td className="px-3 py-3 align-middle max-w-[240px]">
                              {po.job ? (
                                <div>
                                  {jobTypeMeta && (
                                    <span
                                      className={`inline-flex items-center px-1.5 py-0.5 rounded border text-[10px] font-bold mb-0.5 ${jobTypeMeta.badgeClass}`}
                                    >
                                      {jobTypeMeta.label}
                                    </span>
                                  )}
                                  <div className="truncate">
                                    <Link
                                      to={`/jobs/${po.job.jobNumber}`}
                                      className="font-semibold text-[var(--head)] hover:text-[var(--limeInk)] hover:underline"
                                    >
                                      <span className="num mr-1">{po.job.jobNumber}</span>
                                      {po.job.name}
                                    </Link>
                                  </div>
                                  {siteText && <div className="text-[11px] text-[var(--muted)] truncate">{siteText}</div>}
                                </div>
                              ) : (
                                <span className="text-[var(--muted)]">Not for a job</span>
                              )}
                            </td>

                            <td className="px-3 py-3 align-middle max-w-[160px]">
                              <div className="font-bold text-[var(--head)] num">
                                {itemCount} item{itemCount === 1 ? '' : 's'}
                              </div>
                              <div className="text-[11px] text-[var(--muted)] truncate">
                                {firstItem}
                                {itemCount > 1 ? `, +${itemCount - 1} more` : ''}
                              </div>
                            </td>

                            <td className="px-3 py-3 align-middle whitespace-nowrap">
                              <button
                                type="button"
                                disabled={isReceived || isCancelled}
                                onClick={async () => {
                                  const next = isCollection ? 'Delivery' : 'Collection';
                                  await api(`/purchase-orders/${po.id}`, {
                                    method: 'PATCH',
                                    body: JSON.stringify({ deliveryType: next }),
                                  });
                                  load();
                                }}
                                className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                                  isCollection
                                    ? 'bg-[#FFF2DD] text-[#8A5208]'
                                    : 'bg-[#E3EEF8] text-[#24527F]'
                                } ${isReceived || isCancelled ? 'cursor-default' : 'cursor-pointer hover:brightness-95'}`}
                              >
                                <span
                                  className="w-1.5 h-1.5 rounded-full"
                                  style={{ backgroundColor: isCollection ? '#E39B2D' : '#3D7CC0' }}
                                />
                                {isCollection ? 'Collection' : 'Delivery'}
                              </button>
                            </td>

                            <td className="px-3 py-3 align-middle whitespace-nowrap">
                              <div className="inline-flex items-center gap-2">
                                <Avatar
                                  initials={(po.raisedBy || 'OM')
                                    .split(/\s+/)
                                    .map((w) => w[0] || '')
                                    .join('')
                                    .slice(0, 2)
                                    .toUpperCase()}
                                  color="#5B645B"
                                  size="sm"
                                  title={po.raisedBy}
                                />
                                <span className="font-semibold text-[var(--head)] num">
                                  {dmyShort(po.createdAt)}
                                </span>
                              </div>
                            </td>

                            <td className="px-3 py-3 align-middle font-bold text-[var(--head)] num whitespace-nowrap">
                              {formatGBP(po.total)}
                            </td>

                            <td className="px-3 py-3 align-middle whitespace-nowrap">
                              <span
                                className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold"
                                style={{ backgroundColor: st.bg, color: st.ink }}
                              >
                                <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: st.dot }} />
                                {st.label}
                              </span>
                              {(po.status === 'APPROVED' || po.status === 'RAISED') && !isCollection && (
                                <div className="text-[11px] text-[var(--muted)] mt-0.5">Not sent yet</div>
                              )}
                              {po.queryReason && (
                                <div className="text-[11px] text-[var(--redInk)] mt-0.5">{po.queryReason}</div>
                              )}
                            </td>

                            <td className="px-3 py-3 align-middle whitespace-nowrap">
                              {linkedInv ? (
                                <button
                                  type="button"
                                  onClick={() => setView('sinv')}
                                  className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[var(--limeSoft)] text-[var(--limeInk)] text-[11px] font-bold cursor-pointer"
                                >
                                  {linkedInv.invoiceNumber}
                                </button>
                              ) : isReceived || po.status === 'PARTIAL' ? (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setOpenPoTab('invoice');
                                    setOpenPoLogInv(true);
                                    setOpenPoId(po.id);
                                  }}
                                  className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#FFF2DD] text-[#8A5208] text-[11px] font-bold cursor-pointer hover:brightness-95"
                                >
                                  <span className="w-1.5 h-1.5 rounded-full bg-[#E39B2D]" />
                                  Awaiting invoice
                                </button>
                              ) : (
                                <span className="text-[var(--muted)]">Not due yet</span>
                              )}
                            </td>

                            <td className="pr-4 pl-2 py-3 align-middle text-right whitespace-nowrap">
                              <div className="inline-flex items-center justify-end gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => setPreviewPo(po)}
                                  title="View purchase order"
                                  className="w-7 h-7 rounded-full border border-[var(--line)] bg-[var(--card)] hover:bg-[var(--soft)] inline-flex items-center justify-center text-[var(--head)] cursor-pointer"
                                >
                                  <Eye className="w-3.5 h-3.5" />
                                </button>

                                {isReceived && !linkedInv ? (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setOpenPoTab('invoice');
                                      setOpenPoLogInv(true);
                                      setOpenPoId(po.id);
                                    }}
                                    className="h-7 px-3 rounded-full border border-[var(--line)] bg-[var(--card)] hover:bg-[var(--soft)] text-[11.5px] font-semibold text-[var(--head)] cursor-pointer"
                                  >
                                    Log invoice
                                  </button>
                                ) : !isReceived && !isCancelled ? (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      const init: Record<number, number> = {};
                                      (po.lines || []).forEach((l) => {
                                        init[l.id] = l.qty;
                                      });
                                      setRecvQtys(init);
                                      setRecvPo(po);
                                    }}
                                    className="h-7 px-3 rounded-full border border-[var(--line)] bg-[var(--card)] hover:bg-[var(--soft)] text-[11.5px] font-semibold text-[var(--head)] cursor-pointer"
                                  >
                                    Receive
                                  </button>
                                ) : null}

                                {!isReceived && !isCancelled && (
                                  <button
                                    type="button"
                                    onClick={() => setQueryPo(po)}
                                    title="Flag query"
                                    className="w-7 h-7 rounded-full border border-[var(--line)] bg-[var(--card)] hover:bg-[#FCEBEA] hover:text-[#A92F2F] inline-flex items-center justify-center text-[var(--muted)] cursor-pointer"
                                  >
                                    <X className="w-3.5 h-3.5" />
                                  </button>
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {/* Footer */}
                <div className="lpfoot">
                  <span>
                    {list.length} purchase order{list.length === 1 ? '' : 's'}
                  </span>
                  <span className="flex-1" />
                  <span>
                    Net <b className="num text-[var(--head)] ml-1">{formatGBP(activeNetTotal)}</b>
                  </span>
                </div>
              </>
            )}
          </section>
        ) : (
          /* Supplier Invoices View */
          <section className="ion-card overflow-visible">
            <div className="ion-tabs">
              {(
                [
                  { key: 'ALL', label: 'All invoices' },
                  { key: 'NEEDS_ACTION', label: 'Needs action', dot: '#D64545' },
                  { key: 'AWAITING', label: 'Awaiting invoice', dot: '#E39B2D' },
                  { key: 'TO_CHECK', label: 'To check', dot: '#E39B2D' },
                  { key: 'MATCHED', label: 'Approved to pay', dot: '#3D7CC0' },
                  { key: 'PAID', label: 'Paid', dot: '#2E9A5B' },
                  { key: 'QUERY', label: 'In query', dot: '#D64545' },
                  { key: 'CREDIT', label: 'Credit requested', dot: '#7A62C2' },
                ] as const
              ).map((t) => {
                const count =
                  t.key === 'ALL'
                    ? sinvUnified.filter((r) => r.stage !== 'AWAITING').length
                    : t.key === 'NEEDS_ACTION'
                      ? sinvUnified.filter((r) =>
                          ['AWAITING', 'TO_CHECK', 'QUERY', 'CREDIT'].includes(r.stage),
                        ).length
                      : sinvUnified.filter((r) => r.stage === t.key).length;
                return (
                  <button
                    key={t.key}
                    type="button"
                    onClick={() => setSinvTab(t.key)}
                    className={`ion-tab ${sinvTab === t.key ? 'on' : ''}`}
                  >
                    {'dot' in t && t.dot && (
                      <span
                        className="inline-block w-1.5 h-1.5 rounded-full mr-1.5"
                        style={{ backgroundColor: t.dot }}
                      />
                    )}
                    {t.label} <span className="num text-[11px] font-bold opacity-75 ml-1">{count}</span>
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2.5 px-4 py-3 border-b border-[var(--line2)]">
              <div className="flex items-center gap-2.5">
                <div className="seg" role="group" aria-label="What to list">
                  <button type="button" onClick={() => setView('pos')}>
                    Orders <span className="segc num">{pos.length}</span>
                  </button>
                  <button type="button" className="on" onClick={() => setView('sinv')}>
                    Supplier invoices <span className="segc num">{sinvs.length}</span>
                  </button>
                </div>
                {(sinvSup || sinvQ) && (
                  <button
                    type="button"
                    onClick={() => {
                      setSinvSup('');
                      setSinvQ('');
                    }}
                    className="text-xs font-semibold text-[var(--limeInk)] hover:underline cursor-pointer"
                  >
                    Clear filters
                  </button>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <Dropdown
                  value={sinvSup}
                  options={supplierOptions}
                  onChange={setSinvSup}
                  searchable
                  className="w-[165px]"
                />
                <SearchInput
                  value={sinvQ}
                  onChange={setSinvQ}
                  placeholder="Search invoices or purchase orders"
                  className="w-[230px]"
                />
                <Button
                  variant="secondary"
                  onClick={() =>
                    exportToCsv(
                      `ionfm-supplier-invoices-${new Date().toISOString().slice(0, 10)}.csv`,
                      ['Invoice #', 'Supplier', 'PO #', 'Job #', 'Date', 'PO Total', 'Invoice Total', 'Stage'],
                      filteredSinvs.map((r) =>
                        r.kind === 'inv'
                          ? [
                              r.si.invoiceNumber,
                              r.si.supplierName,
                              r.si.po?.poNumber || '',
                              r.si.job ? `#${r.si.job.jobNumber}` : '',
                              dmyShort(r.si.issuedAt),
                              (r.si.po?.total || 0).toFixed(2),
                              Number(r.si.totalAmount ?? r.si.total ?? 0).toFixed(2),
                              r.stage,
                            ]
                          : [
                              'Not in yet',
                              r.po.supplier,
                              r.po.poNumber,
                              r.po.job ? `#${r.po.job.jobNumber}` : '',
                              dmyShort(r.po.createdAt),
                              r.po.total.toFixed(2),
                              '0.00',
                              'Awaiting invoice',
                            ],
                      ),
                    )
                  }
                >
                  <Download className="w-3.5 h-3.5" /> Export
                </Button>
              </div>
            </div>

            {filteredSinvs.length === 0 ? (
              <div className="p-8">
                <EmptyState message="No supplier invoices logged yet" />
              </div>
            ) : (
              <>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-[12.5px] border-collapse">
                    <thead className="bg-[var(--card)] text-[var(--muted)] border-b border-[var(--line2)] text-[11px] font-semibold">
                      <tr>
                        <th className="pl-4 pr-2 py-2.5 w-9">
                          <input type="checkbox" className="accent-[var(--lime)] rounded cursor-pointer" />
                        </th>
                        <th className="px-3 py-2.5">Invoice</th>
                        <th className="px-3 py-2.5">Supplier</th>
                        <th className="px-3 py-2.5">Purchase order</th>
                        <th className="px-3 py-2.5">Charged to</th>
                        <th className="px-3 py-2.5">Invoice date</th>
                        <th className="px-3 py-2.5 text-right">PO total</th>
                        <th className="px-3 py-2.5 text-right">Invoice total</th>
                        <th className="px-3 py-2.5">Stage</th>
                        <th className="pr-4 pl-2 py-2.5 text-right" />
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--line2)]">
                      {filteredSinvs.map((r) => {
                        const STAGE_META: Record<string, { label: string; dot: string; bg: string; ink: string }> = {
                          AWAITING: { label: 'Awaiting invoice', dot: '#E39B2D', bg: '#FFF2DD', ink: '#8A5208' },
                          TO_CHECK: { label: 'To check', dot: '#E39B2D', bg: '#FFF2DD', ink: '#8A5208' },
                          MATCHED: { label: 'Approved to pay', dot: '#3D7CC0', bg: '#E3EEF8', ink: '#24527F' },
                          PAID: { label: 'Paid', dot: '#2E9A5B', bg: '#E3F4EA', ink: '#1C6B3D' },
                          QUERY: { label: 'In query', dot: '#D64545', bg: '#FCEBEA', ink: '#A92F2F' },
                          CREDIT: { label: 'Credit requested', dot: '#7A62C2', bg: '#F0EBFA', ink: '#5A4596' },
                        };
                        const st = STAGE_META[r.stage] || STAGE_META.TO_CHECK;

                        if (r.kind === 'awaiting') {
                          const po = r.po;
                          const jobMeta = po.job?.type ? TYPE_META[po.job.type] : null;
                          return (
                            <tr
                              key={`aw-${po.id}`}
                              onClick={(e) => {
                                if ((e.target as HTMLElement).closest('button, a, input')) return;
                                setOpenPoTab('invoice');
                                setOpenPoLogInv(true);
                                setOpenPoId(po.id);
                              }}
                              className="hover:bg-[var(--soft)]/60 cursor-pointer"
                            >
                              <td className="pl-4 pr-2 py-3">
                                <input type="checkbox" className="accent-[var(--lime)] rounded cursor-pointer" />
                              </td>
                              <td className="px-3 py-3 text-[var(--muted)] font-medium">Not in yet</td>
                              <td className="px-3 py-3 font-semibold text-[var(--head)]">{po.supplier}</td>
                              <td className="px-3 py-3">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setOpenPoTab('order');
                                    setOpenPoLogInv(false);
                                    setOpenPoId(po.id);
                                  }}
                                  className="font-bold text-[var(--limeInk)] hover:underline num cursor-pointer"
                                >
                                  {po.poNumber}
                                </button>
                                <div className="text-[11px] text-[var(--muted)]">
                                  Received, {dmyShort(po.createdAt)}
                                </div>
                              </td>
                              <td className="px-3 py-3">
                                {po.job ? (
                                  <div>
                                    {jobMeta && (
                                      <span
                                        className={`inline-flex items-center px-1.5 py-0.5 rounded border text-[10px] font-bold mb-0.5 ${jobMeta.badgeClass}`}
                                      >
                                        {jobMeta.label}
                                      </span>
                                    )}
                                    <div>
                                      <Link
                                        to={`/jobs/${po.job.jobNumber}`}
                                        className="font-semibold text-[var(--head)] hover:underline"
                                      >
                                        <span className="num mr-1">{po.job.jobNumber}</span>
                                        {po.job.name}
                                      </Link>
                                    </div>
                                  </div>
                                ) : (
                                  <span className="text-[var(--muted)]">Not for a job</span>
                                )}
                              </td>
                              <td className="px-3 py-3 text-[var(--muted)] text-[11px]">—</td>
                              <td className="px-3 py-3 text-right num">{formatGBP(po.total)}</td>
                              <td className="px-3 py-3 text-right text-[var(--muted)]">—</td>
                              <td className="px-3 py-3">
                                <span
                                  className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold"
                                  style={{ backgroundColor: st.bg, color: st.ink }}
                                >
                                  <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: st.dot }} />
                                  {st.label}
                                </span>
                              </td>
                              <td className="pr-4 pl-2 py-3 text-right">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setOpenPoTab('invoice');
                                    setOpenPoLogInv(true);
                                    setOpenPoId(po.id);
                                  }}
                                  className="h-7 px-3 rounded-full bg-[var(--lime)] text-[11.5px] font-bold text-[var(--head)] cursor-pointer"
                                >
                                  Log invoice
                                </button>
                              </td>
                            </tr>
                          );
                        }

                        const si = r.si;
                        const po = r.po;
                        const invTotal = Number(si.totalAmount ?? si.total ?? 0);
                        const poTotal = Number(si.po?.total ?? po?.total ?? 0);
                        const diff = Number((invTotal - poTotal).toFixed(2));
                        const jobInfo = po?.job || si.job;
                        const jobMeta = po?.job?.type ? TYPE_META[po.job.type] : null;
                        const poReceived = po?.status === 'RECEIVED' || po?.status === 'INVOICED';

                        return (
                          <tr
                            key={`si-${si.id}`}
                            onClick={(e) => {
                              if ((e.target as HTMLElement).closest('button, a, input')) return;
                              if (po) {
                                setOpenPoTab('invoice');
                                setOpenPoLogInv(false);
                                setOpenPoId(po.id);
                              }
                            }}
                            className="hover:bg-[var(--soft)]/60 cursor-pointer"
                          >
                            <td className="pl-4 pr-2 py-3">
                              <input type="checkbox" className="accent-[var(--lime)] rounded cursor-pointer" />
                            </td>
                            <td className="px-3 py-3 font-bold text-[var(--head)] num whitespace-nowrap">
                              {si.invoiceNumber}
                            </td>
                            <td className="px-3 py-3 font-semibold text-[var(--head)]">{si.supplierName}</td>
                            <td className="px-3 py-3">
                              {si.po ? (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      if (po) {
                                        setOpenPoTab('order');
                                        setOpenPoLogInv(false);
                                        setOpenPoId(po.id);
                                      }
                                    }}
                                    className="font-bold text-[var(--limeInk)] hover:underline num cursor-pointer"
                                  >
                                    {si.po.poNumber}
                                  </button>
                                  <div className="text-[11px] text-[var(--muted)]">
                                    {po
                                      ? `${po.status === 'RECEIVED' ? 'Received' : po.status === 'PARTIAL' ? 'Partially received' : 'Sent'}, ${dmyShort(po.createdAt)}`
                                      : 'Sent'}
                                  </div>
                                </>
                              ) : (
                                '—'
                              )}
                            </td>
                            <td className="px-3 py-3">
                              {jobInfo ? (
                                <div>
                                  {jobMeta && (
                                    <span
                                      className={`inline-flex items-center px-1.5 py-0.5 rounded border text-[10px] font-bold mb-0.5 ${jobMeta.badgeClass}`}
                                    >
                                      {jobMeta.label}
                                    </span>
                                  )}
                                  <div>
                                    <Link
                                      to={`/jobs/${jobInfo.jobNumber}`}
                                      className="font-semibold text-[var(--head)] hover:text-[var(--limeInk)] hover:underline"
                                    >
                                      <span className="num mr-1">{jobInfo.jobNumber}</span>
                                      {jobInfo.name}
                                    </Link>
                                  </div>
                                </div>
                              ) : (
                                <span className="text-[var(--muted)]">Not for a job</span>
                              )}
                            </td>
                            <td className="px-3 py-3 font-semibold text-[var(--head)] num whitespace-nowrap">
                              {dmyShort(si.issuedAt)}
                            </td>
                            <td className="px-3 py-3 text-right num whitespace-nowrap">{formatGBP(poTotal)}</td>
                            <td className="px-3 py-3 text-right num whitespace-nowrap">
                              <b className="text-[var(--head)]">{formatGBP(invTotal)}</b>
                              {si.po && Math.abs(diff) >= 0.01 && (
                                <div className="text-[11px] text-[var(--redInk)] font-medium">
                                  {diff > 0 ? '+' : '−'}
                                  {formatGBP(Math.abs(diff))} against PO
                                </div>
                              )}
                            </td>
                            <td className="px-3 py-3 whitespace-nowrap">
                              <span
                                className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold"
                                style={{ backgroundColor: st.bg, color: st.ink }}
                              >
                                <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: st.dot }} />
                                {st.label}
                              </span>
                            </td>
                            <td className="pr-4 pl-2 py-3 text-right whitespace-nowrap">
                              <div className="inline-flex gap-1.5">
                                {r.stage === 'TO_CHECK' && poReceived && Math.abs(diff) < 0.01 ? (
                                  <button
                                    type="button"
                                    onClick={async () => {
                                      await api(`/purchase-orders/supplier-invoices/${si.id}`, {
                                        method: 'PATCH',
                                        body: JSON.stringify({ status: 'Approved' }),
                                      });
                                      load();
                                    }}
                                    className="h-7 px-3 rounded-full bg-[var(--lime)] text-[11.5px] font-bold text-[var(--head)] cursor-pointer"
                                  >
                                    Approve
                                  </button>
                                ) : r.stage === 'MATCHED' ? (
                                  <button
                                    type="button"
                                    onClick={async () => {
                                      await api(`/purchase-orders/supplier-invoices/${si.id}`, {
                                        method: 'PATCH',
                                        body: JSON.stringify({ status: 'Paid' }),
                                      });
                                      load();
                                    }}
                                    className="h-7 px-3 rounded-full bg-[var(--lime)] text-[11.5px] font-bold text-[var(--head)] cursor-pointer"
                                  >
                                    Mark paid
                                  </button>
                                ) : r.stage !== 'PAID' ? (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      if (po) {
                                        setOpenPoTab('invoice');
                                        setOpenPoLogInv(false);
                                        setOpenPoId(po.id);
                                      }
                                    }}
                                    className="h-7 px-3 rounded-full border border-[var(--line)] bg-white hover:bg-[var(--soft)] text-[11.5px] font-semibold text-[var(--head)] cursor-pointer"
                                  >
                                    Review
                                  </button>
                                ) : null}
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
                <div className="lpfoot">
                  <span>
                    {filteredSinvs.length} line{filteredSinvs.length === 1 ? '' : 's'}
                  </span>
                  <span className="flex-1" />
                  <span>
                    Still to pay{' '}
                    <b className="num text-[var(--head)] ml-1">
                      {formatGBP(
                        filteredSinvs
                          .filter((r) => r.kind === 'inv' && r.stage !== 'PAID')
                          .reduce((sum, r) => sum + (r.kind === 'inv' ? Number(r.si.totalAmount ?? r.si.total ?? 0) : 0), 0),
                      )}
                    </b>
                  </span>
                </div>
              </>
            )}
          </section>
        )}
      </div>
      )}

      {/* Preview PO Modal */}
      <Modal
        open={Boolean(previewPo)}
        title={`${previewPo?.poNumber || ''}, ${previewPo?.supplier || ''}`}
        onClose={() => setPreviewPo(null)}
      >
        {previewPo && (
          <div className="space-y-4 text-xs">
            <div className="text-[var(--muted)]">
              {previewPo.job
                ? `Job #${previewPo.job.jobNumber} · ${previewPo.job.client?.name || ''}`
                : 'Not for a job'}{' '}
              · raised {dmyShort(previewPo.createdAt)} by {previewPo.raisedBy}
            </div>
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[var(--line2)] text-[var(--muted)]">
                  <th className="py-1.5">Item</th>
                  <th className="py-1.5 text-center">Ordered</th>
                  <th className="py-1.5 text-center">Received</th>
                  <th className="py-1.5 text-right">Cost</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--line2)]">
                {(previewPo.lines && previewPo.lines.length > 0
                  ? previewPo.lines
                  : [
                      {
                        id: 0,
                        description: previewPo.description,
                        qty: previewPo.qty,
                        receivedQty: 0,
                        unitCost: previewPo.unitPrice,
                      },
                    ]
                ).map((l) => (
                  <tr key={l.id}>
                    <td className="py-2 font-medium text-[var(--head)]">{l.description}</td>
                    <td className="py-2 text-center num">{l.qty}</td>
                    <td className="py-2 text-center num">{l.receivedQty}</td>
                    <td className="py-2 text-right font-bold num">{formatGBP(l.unitCost * l.qty)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="flex justify-end gap-2 pt-2 border-t border-[var(--line2)]">
              <Button variant="secondary" onClick={() => setPreviewPo(null)}>
                Close
              </Button>
            </div>
          </div>
        )}
      </Modal>

      {/* Multi-line Receipt Modal */}
      <Modal open={Boolean(recvPo)} title={`Receive Goods · ${recvPo?.poNumber || ''}`} onClose={() => setRecvPo(null)}>
        <form onSubmit={submitReceive} className="space-y-3 text-xs">
          {(recvPo?.lines || []).length === 0 ? (
            <p className="text-[var(--muted)]">Mark {recvPo?.poNumber} as received in full?</p>
          ) : (
            (recvPo?.lines || []).map((l) => (
              <div key={l.id} className="flex items-center justify-between gap-3">
                <div>
                  <div className="font-bold text-[var(--head)]">{l.description}</div>
                  <div className="text-[var(--muted)]">Ordered: {l.qty}</div>
                </div>
                <input
                  type="number"
                  min={0}
                  max={l.qty}
                  value={recvQtys[l.id] ?? l.qty}
                  onChange={(e) => setRecvQtys((p) => ({ ...p, [l.id]: Number(e.target.value) || 0 }))}
                  className="w-20 h-9 px-2.5 rounded-[10px] border border-[var(--line)]"
                />
              </div>
            ))
          )}
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setRecvPo(null)}>
              Cancel
            </Button>
            <Button type="submit">Save Receipt</Button>
          </div>
        </form>
      </Modal>

      {/* Query Modal */}
      <Modal open={Boolean(queryPo)} title={`Put ${queryPo?.poNumber || ''} in Query`} onClose={() => setQueryPo(null)}>
        <form onSubmit={submitQuery} className="space-y-3 text-xs">
          <textarea
            required
            rows={3}
            value={queryReason}
            onChange={(e) => setQueryReason(e.target.value)}
            placeholder="Reason for query (missing items, price mismatch)..."
            className="w-full px-3 py-2 rounded-[12px] border border-[var(--line)]"
          />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => setQueryPo(null)}>
              Cancel
            </Button>
            <Button type="submit">Flag Query</Button>
          </div>
        </form>
      </Modal>

      {/* Log Supplier Invoice Modal */}
      <Modal
        open={invModal}
        title="Log supplier invoice"
        maxWidth={invModalMode === 'pick' ? 'max-w-[1080px]' : 'max-w-md'}
        onClose={() => setInvModal(false)}
      >
        {invModalMode === 'pick' ? (
          (() => {
            const uninvoiced = pos.filter(
              (p) => p.status !== 'CANCELLED' && (!p.supplierInvoices || p.supplierInvoices.length === 0),
            );
            const iq = invPickQ.trim().toLowerCase();
            const matched = uninvoiced.filter((p) => {
              if (!iq) return true;
              return `${p.poNumber} ${p.supplier} ${p.description} ${p.job?.jobNumber || ''} ${p.job?.name || ''} ${p.job?.client?.name || ''} ${p.job?.site?.name || ''}`
                .toLowerCase()
                .includes(iq);
            });
            return (
              <div className="space-y-3 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2 -mt-2">
                  <p className="m-0 text-[var(--muted)]">
                    Choose the order the invoice is for. Next you upload the invoice and check it against the order.
                  </p>
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={() => {
                      setInvPoId('');
                      setInvSupplier('');
                      setInvNum('');
                      setInvNet('0');
                      setInvModalMode('no-po');
                    }}
                  >
                    <AlertTriangle className="w-3.5 h-3.5" /> The invoice has no PO
                  </Button>
                </div>

                <SearchInput
                  value={invPickQ}
                  onChange={setInvPickQ}
                  placeholder="Search by PO number, supplier, job, site or item"
                  className="w-full"
                />

                <div className="max-h-[400px] overflow-y-auto border border-[var(--line2)] rounded-[14px]">
                  {matched.length === 0 ? (
                    <div className="p-6 text-center text-[var(--muted)]">
                      {uninvoiced.length === 0
                        ? 'Every order already has an invoice logged.'
                        : 'No orders match.'}
                    </div>
                  ) : (
                    <table className="w-full text-left border-collapse table-fixed">
                      <colgroup>
                        <col style={{ width: '9%' }} />
                        <col style={{ width: '14%' }} />
                        <col style={{ width: '24%' }} />
                        <col style={{ width: '18%' }} />
                        <col style={{ width: '9%' }} />
                        <col style={{ width: '8%' }} />
                        <col style={{ width: '13%' }} />
                        <col style={{ width: '5%' }} />
                      </colgroup>
                      <thead className="sticky top-0 bg-[var(--soft)] text-[var(--muted)] border-b border-[var(--line2)] text-[11px]">
                        <tr>
                          <th className="px-3 py-2.5">PO</th>
                          <th className="px-3 py-2.5">Supplier</th>
                          <th className="px-3 py-2.5">Charged to</th>
                          <th className="px-3 py-2.5">Items</th>
                          <th className="px-3 py-2.5">Raised</th>
                          <th className="px-3 py-2.5">Net</th>
                          <th className="px-3 py-2.5">Status</th>
                          <th className="px-2 py-2.5" />
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[var(--line2)]">
                        {matched.map((po) => {
                          const isCollection = (po.deliveryType || '').toLowerCase() === 'collection';
                          const st =
                            po.status === 'RAISED' && isCollection
                              ? { label: 'Ready to collect', dot: '#2A9D8F', bg: '#E1F5F2', ink: '#17665D' }
                              : PO_STATUS_STYLE[po.status] || PO_STATUS_STYLE.APPROVED;
                          const itemCount = po.lines && po.lines.length > 0 ? po.lines.length : 1;
                          const firstItem =
                            po.lines && po.lines.length > 0
                              ? `${po.lines[0].qty} × ${po.lines[0].description}`
                              : `${po.qty} × ${po.description}`;
                          return (
                            <tr
                              key={po.id}
                              onClick={() => {
                                setInvModal(false);
                                setOpenPoTab('invoice');
                                setOpenPoLogInv(true);
                                setOpenPoId(po.id);
                              }}
                              className="hover:bg-[var(--soft)] cursor-pointer transition-colors"
                            >
                              <td className="px-3 py-2.5 font-bold text-[var(--head)] num whitespace-nowrap">
                                {po.poNumber}
                              </td>
                              <td className="px-3 py-2.5 font-semibold text-[var(--head)] truncate">
                                {po.supplier}
                              </td>
                              <td className="px-3 py-2.5">
                                {po.job ? (
                                  <>
                                    <div className="font-semibold text-[var(--head)] truncate">
                                      <span className="num mr-1">{po.job.jobNumber}</span>
                                      {po.job.name}
                                    </div>
                                    <div className="text-[11px] text-[var(--muted)] truncate">
                                      {[po.job.client?.name, po.job.site?.name].filter(Boolean).join(', ')}
                                    </div>
                                  </>
                                ) : (
                                  <span className="text-[var(--muted)]">Not for a job</span>
                                )}
                              </td>
                              <td className="px-3 py-2.5">
                                <div className="font-bold text-[var(--head)] num">
                                  {itemCount} item{itemCount === 1 ? '' : 's'}
                                </div>
                                <div className="text-[11px] text-[var(--muted)] truncate">{firstItem}</div>
                              </td>
                              <td className="px-3 py-2.5 num whitespace-nowrap">{dmyShort(po.createdAt)}</td>
                              <td className="px-3 py-2.5 font-bold text-[var(--head)] num whitespace-nowrap">
                                {formatGBP(po.total)}
                              </td>
                              <td className="px-3 py-2.5 whitespace-nowrap">
                                <span
                                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10.5px] font-bold"
                                  style={{ backgroundColor: st.bg, color: st.ink }}
                                >
                                  <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: st.dot }} />
                                  {st.label}
                                </span>
                              </td>
                              <td
                                className="px-2 py-2.5 text-right"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setPreviewPo(po);
                                }}
                              >
                                <button
                                  type="button"
                                  title={`Preview ${po.poNumber}`}
                                  className="w-7 h-7 rounded-full hover:bg-white inline-flex items-center justify-center text-[var(--muted)] hover:text-[var(--head)] cursor-pointer"
                                >
                                  <Eye className="w-3.5 h-3.5" />
                                </button>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  )}
                </div>

                <div className="flex items-center justify-between pt-1">
                  <span className="text-[var(--muted)] num">
                    {matched.length} of {uninvoiced.length} orders without an invoice
                  </span>
                  <Button type="button" variant="secondary" onClick={() => setInvModal(false)}>
                    Cancel
                  </Button>
                </div>
              </div>
            );
          })()
        ) : (
          <form onSubmit={submitSupplierInv} className="space-y-3 text-xs">
            <div className="flex items-center justify-between -mt-1">
              <span className="text-[var(--muted)]">Invoice with no purchase order</span>
              <button
                type="button"
                onClick={() => setInvModalMode('pick')}
                className="text-[var(--limeInk)] font-semibold hover:underline cursor-pointer"
              >
                Pick a PO instead
              </button>
            </div>
            <div>
              <label className="block font-semibold mb-1">Supplier *</label>
              <input
                required
                value={invSupplier}
                onChange={(e) => setInvSupplier(e.target.value)}
                className="w-full h-10 px-3 rounded-[12px] border border-[var(--line)]"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block font-semibold mb-1">Supplier Invoice # *</label>
                <input
                  required
                  value={invNum}
                  onChange={(e) => setInvNum(e.target.value)}
                  className="w-full h-10 px-3 rounded-[12px] border border-[var(--line)]"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">Net Amount (£) *</label>
                <input
                  type="number"
                  step="0.01"
                  required
                  value={invNet}
                  onChange={(e) => setInvNet(e.target.value)}
                  className="w-full h-10 px-3 rounded-[12px] border border-[var(--line)]"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="secondary" onClick={() => setInvModal(false)}>
                Cancel
              </Button>
              <Button type="submit">Log Invoice</Button>
            </div>
          </form>
        )}
      </Modal>

      {/* Raise PO Modal */}
      <Modal
        open={raiseModal}
        title={
          raiseMode === 'job-pick'
            ? 'Raise a purchase order'
            : raiseMode === 'gen'
              ? 'Raise PO, not for a job'
              : `Raise PO · Job #${jobsList.find((j) => String(j.id) === raiseJobId)?.jobNumber || ''}`
        }
        maxWidth={raiseMode === 'job-pick' ? 'max-w-[1080px]' : 'max-w-[680px]'}
        onClose={() => setRaiseModal(false)}
      >
        {raiseMode === 'job-pick' ? (
          <div className="space-y-3 text-xs">
            <p className="m-0 -mt-2 text-[var(--muted)]">Choose the job the order is for.</p>
            <SearchInput
              value={jobPickQ}
              onChange={setJobPickQ}
              placeholder="Search by job number, name, client, site or order number"
              className="w-full"
            />
            <div className="max-h-[420px] overflow-y-auto border border-[var(--line2)] rounded-[14px]">
              <table className="w-full text-left border-collapse table-fixed">
                <colgroup>
                  <col style={{ width: '15%' }} />
                  <col style={{ width: '28%' }} />
                  <col style={{ width: '25%' }} />
                  <col style={{ width: '14%' }} />
                  <col style={{ width: '18%' }} />
                </colgroup>
                <thead className="sticky top-0 bg-[var(--soft)] text-[var(--muted)] border-b border-[var(--line2)] text-[11px]">
                  <tr>
                    <th className="px-3 py-2.5">Job</th>
                    <th className="px-3 py-2.5">Job name</th>
                    <th className="px-3 py-2.5">Client and site</th>
                    <th className="px-3 py-2.5">Status</th>
                    <th className="px-3 py-2.5">Engineer, visit</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--line2)]">
                  {jobsList
                    .filter((j) => {
                      const jq = jobPickQ.trim().toLowerCase();
                      if (!jq) return true;
                      return `${j.jobNumber} ${j.name} ${j.client?.name || ''} ${j.site?.name || ''} ${j.orderRef || ''}`
                        .toLowerCase()
                        .includes(jq);
                    })
                    .map((j) => {
                      const tm = j.type ? TYPE_META[j.type] : null;
                      const stMeta = STATUS_META[(j.status || 'NEW') as JobStatus] || STATUS_META.NEW;
                      const firstVisit = j.visits?.[0];
                      return (
                        <tr
                          key={j.id}
                          onClick={() => {
                            setRaiseJobId(String(j.id));
                            setRaiseMode('job-form');
                          }}
                          className="hover:bg-[var(--soft)] cursor-pointer transition-colors"
                        >
                          <td className="px-3 py-2.5 whitespace-nowrap">
                            <div className="flex items-center gap-1.5">
                              {tm && (
                                <span
                                  className={`inline-flex items-center px-1.5 py-0.5 rounded border text-[10px] font-bold ${tm.badgeClass}`}
                                >
                                  {tm.label}
                                </span>
                              )}
                              <span className="font-bold text-[var(--head)] num">{j.jobNumber}</span>
                            </div>
                          </td>
                          <td className="px-3 py-2.5">
                            <div className="font-semibold text-[var(--head)] truncate">{j.name}</div>
                            <div className="text-[11px] text-[var(--muted)] truncate">
                              {j.orderRef ? `Order no. ${j.orderRef}` : j.category || ''}
                            </div>
                          </td>
                          <td className="px-3 py-2.5">
                            <div className="font-semibold text-[var(--head)] truncate">{j.client?.name}</div>
                            {j.site?.name && (
                              <div className="text-[11px] text-[var(--muted)] truncate">
                                {[j.site.name, j.site.postcode].filter(Boolean).join(', ')}
                              </div>
                            )}
                          </td>
                          <td className="px-3 py-2.5 whitespace-nowrap">
                            <span
                              className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold"
                              style={{ backgroundColor: stMeta.bg, color: stMeta.ink }}
                            >
                              <span
                                className="w-1.5 h-1.5 rounded-full"
                                style={{ backgroundColor: stMeta.color }}
                              />
                              {stMeta.label}
                            </span>
                          </td>
                          <td className="px-3 py-2.5 whitespace-nowrap text-[var(--muted)]">
                            {firstVisit?.engineer?.name ? (
                              <div>
                                <div className="font-medium text-[var(--head)] truncate">
                                  {firstVisit.engineer.name}
                                </div>
                                {firstVisit.scheduledDate && (
                                  <div className="text-[11px] num">{dmyShort(firstVisit.scheduledDate)}</div>
                                )}
                              </div>
                            ) : (
                              'Not scheduled'
                            )}
                          </td>
                        </tr>
                      );
                    })}
                </tbody>
              </table>
            </div>
            <div className="flex justify-end pt-1">
              <Button type="button" variant="secondary" onClick={() => setRaiseModal(false)}>
                Cancel
              </Button>
            </div>
          </div>
        ) : (
          <form onSubmit={submitRaisePo} className="space-y-3 text-xs">
            {raiseMode === 'gen' ? (
              <p className="m-0 -mt-1 text-[var(--muted)]">
                Van stock, tools, PPE or office costs. It stays off every job&apos;s costs.
              </p>
            ) : (
              <div className="flex items-center justify-between -mt-1">
                <span className="text-[var(--muted)]">
                  Job #{jobsList.find((j) => String(j.id) === raiseJobId)?.jobNumber} ·{' '}
                  {jobsList.find((j) => String(j.id) === raiseJobId)?.name}
                </span>
                <button
                  type="button"
                  onClick={() => setRaiseMode('job-pick')}
                  className="text-[var(--limeInk)] font-semibold hover:underline cursor-pointer"
                >
                  Change job
                </button>
              </div>
            )}

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold mb-1">Supplier</label>
                <Dropdown
                  value={raiseSupplier}
                  options={[
                    { value: 'CEF Liverpool', label: 'CEF Liverpool' },
                    { value: 'Screwfix Trade', label: 'Screwfix Trade' },
                    { value: 'Paxton', label: 'Paxton' },
                    { value: 'Came UK', label: 'Came UK' },
                    { value: 'ADI Global', label: 'ADI Global' },
                    ...Array.from(new Set(pos.map((p) => p.supplier)))
                      .filter((s) => !['CEF Liverpool', 'Screwfix Trade', 'Paxton', 'Came UK', 'ADI Global'].includes(s))
                      .map((s) => ({ value: s, label: s })),
                  ]}
                  onChange={setRaiseSupplier}
                  searchable
                />
              </div>

              {raiseMode === 'gen' ? (
                <div>
                  <label className="block font-semibold mb-1">What it&apos;s for</label>
                  <Dropdown
                    value={raiseGenCategory}
                    options={[
                      { value: 'Van stock', label: 'Van stock' },
                      { value: 'Tools and equipment', label: 'Tools and equipment' },
                      { value: 'PPE and workwear', label: 'PPE and workwear' },
                      { value: 'Office and overheads', label: 'Office and overheads' },
                      { value: 'Vehicle costs', label: 'Vehicle costs' },
                    ]}
                    onChange={setRaiseGenCategory}
                  />
                </div>
              ) : (
                <div>
                  <label className="block font-semibold mb-1">Delivery method</label>
                  <Dropdown
                    value={raiseDelivery}
                    options={[
                      { value: 'Delivery', label: 'Delivery' },
                      { value: 'Collection', label: 'Collection' },
                    ]}
                    onChange={setRaiseDelivery}
                  />
                </div>
              )}

              {raiseMode === 'gen' && (
                <>
                  <div>
                    <label className="block font-semibold mb-1">Delivery method</label>
                    <Dropdown
                      value={raiseDelivery}
                      options={[
                        { value: 'Delivery', label: 'Delivery' },
                        { value: 'Collection', label: 'Collection' },
                      ]}
                      onChange={setRaiseDelivery}
                    />
                  </div>
                  {raiseGenCategory === 'Van stock' && (
                    <div>
                      <label className="block font-semibold mb-1">Goes onto which van</label>
                      <Dropdown
                        value={raiseVan}
                        options={[
                          { value: '', label: 'Choose when it arrives' },
                          { value: 'Joe Murphy', label: 'Joe Murphy' },
                          { value: 'Kieran Doyle', label: 'Kieran Doyle' },
                          { value: 'Ryan Hughes', label: 'Ryan Hughes' },
                          { value: 'Dan Pearson', label: 'Dan Pearson' },
                        ]}
                        onChange={setRaiseVan}
                      />
                    </div>
                  )}
                </>
              )}
            </div>

            <div>
              <label className="block font-semibold mb-1">Note</label>
              <input
                value={raiseNote}
                onChange={(e) => setRaiseNote(e.target.value)}
                placeholder="Optional"
                className="w-full h-10 px-3 rounded-[12px] border border-[var(--line)]"
              />
            </div>

            <div className="space-y-2 pt-1">
              <div className="grid grid-cols-[1fr_70px_110px] gap-2 text-[11px] font-semibold text-[var(--muted)]">
                <span>Item</span>
                <span>Qty</span>
                <span>Cost each</span>
              </div>
              {raiseLines.map((line, idx) => (
                <div key={idx} className="grid grid-cols-[1fr_70px_110px] gap-2 items-center">
                  <input
                    required
                    value={line.description}
                    onChange={(e) =>
                      setRaiseLines((prev) =>
                        prev.map((r, i) => (i === idx ? { ...r, description: e.target.value } : r)),
                      )
                    }
                    placeholder="Description or part number"
                    className="w-full h-10 px-3 rounded-[12px] border border-[var(--line)]"
                  />
                  <input
                    type="number"
                    min={1}
                    required
                    value={line.qty}
                    onChange={(e) =>
                      setRaiseLines((prev) =>
                        prev.map((r, i) => (i === idx ? { ...r, qty: e.target.value } : r)),
                      )
                    }
                    className="w-full h-10 px-2.5 rounded-[12px] border border-[var(--line)] num text-center"
                  />
                  <input
                    type="number"
                    step="0.01"
                    required
                    value={line.unitCost}
                    onChange={(e) =>
                      setRaiseLines((prev) =>
                        prev.map((r, i) => (i === idx ? { ...r, unitCost: e.target.value } : r)),
                      )
                    }
                    placeholder="£ 0.00"
                    className="w-full h-10 px-3 rounded-[12px] border border-[var(--line)] num"
                  />
                </div>
              ))}

              <div className="flex items-center justify-between pt-1">
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => setRaiseLines((prev) => [...prev, { description: '', qty: '1', unitCost: '' }])}
                >
                  <Plus className="w-3.5 h-3.5" /> Add line
                </Button>
                <div className="text-xs text-[var(--muted)]">
                  Net{' '}
                  <b className="num text-[var(--head)] ml-1">
                    {formatGBP(
                      raiseLines.reduce(
                        (s, l) => s + (Number(l.qty) || 0) * (Number(l.unitCost) || 0),
                        0,
                      ),
                    )}
                  </b>
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-[var(--line2)]">
              <Button type="button" variant="secondary" onClick={() => setRaiseModal(false)}>
                Cancel
              </Button>
              <Button type="submit">
                <Check className="w-3.5 h-3.5" /> Raise PO
              </Button>
            </div>
          </form>
        )}
      </Modal>
    </Layout>
  );
}
