import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Check, Download, Mail, MoreHorizontal, X } from 'lucide-react';
import { Layout } from '../components/Layout';
import { AlertBanner, Button, Dropdown, EmptyState, Modal, SearchInput } from '../components/ui';
import { api } from '../lib/api';
import { formatGBP, JobType, TYPE_META } from '../lib/constants';
import { exportToCsv } from '../lib/csv';

interface InvoiceRow {
  id: number;
  invoiceNumber: string;
  status: string;
  subtotal: number;
  vatAmount: number;
  total: number;
  paidAmount: number;
  dueDate?: string | null;
  paidAt?: string | null;
  sentAt?: string | null;
  chasedAt?: string | null;
  paymentTerms?: string | null;
  createdAt: string;
  client: { id: number; name: string; paymentTermsDays?: number; invoiceEmail?: string | null };
  job?: {
    id: number;
    jobNumber: number;
    name: string;
    type?: JobType;
    orderRef?: string | null;
    site?: { id: number; name: string; postcode?: string | null } | null;
  } | null;
  creditNotes?: { id: number; creditNumber: string; amount: number; reason?: string | null; createdAt: string }[];
}

interface CreditNoteRow {
  id: number;
  creditNumber: string;
  amount: number;
  reason?: string | null;
  createdBy: string;
  createdAt: string;
  invoice: { invoiceNumber: string; client: { name: string } };
}

interface SupplierInvRow {
  id: number;
  invoiceNumber: string;
  supplierName: string;
  total: number;
  status: string;
  issuedAt: string;
  dueAt?: string | null;
  po?: { id: number; poNumber: string; total: number } | null;
  job?: { id: number; jobNumber: number; name: string } | null;
}

type TabKey = 'ALL' | 'DRAFT' | 'SENT' | 'OVERDUE' | 'PAID' | 'CREDITED';
type SortKey = 'no' | 'job' | 'client' | 'tot' | 'status' | 'sent' | 'due';

const INV_TABS: { key: TabKey; label: string; dot?: string }[] = [
  { key: 'ALL', label: 'All' },
  { key: 'DRAFT', label: 'Draft', dot: '#9AA19A' },
  { key: 'SENT', label: 'Sent', dot: '#3D7CC0' },
  { key: 'OVERDUE', label: 'Overdue', dot: '#D64545' },
  { key: 'PAID', label: 'Paid', dot: '#2E9A5B' },
  { key: 'CREDITED', label: 'Credited', dot: '#7A62C2' },
];

const STATUS_STYLE: Record<string, { label: string; dot: string; bg: string; ink: string }> = {
  DRAFT: { label: 'Draft', dot: '#9AA19A', bg: '#EFF0EE', ink: '#4C514B' },
  SENT: { label: 'Sent', dot: '#3D7CC0', bg: '#E3EEF8', ink: '#24527F' },
  PARTIAL: { label: 'Sent', dot: '#3D7CC0', bg: '#E3EEF8', ink: '#24527F' },
  OVERDUE: { label: 'Overdue', dot: '#D64545', bg: '#FCEBEA', ink: '#A92F2F' },
  PAID: { label: 'Paid', dot: '#2E9A5B', bg: '#E3F4EA', ink: '#1C6B3D' },
  CREDITED: { label: 'Credited', dot: '#7A62C2', bg: '#F0EBFA', ink: '#5A4596' },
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

function daysDiffFromToday(iso?: string | null): number | null {
  if (!iso) return null;
  const target = new Date(iso);
  if (Number.isNaN(target.getTime())) return null;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  target.setHours(0, 0, 0, 0);
  return Math.round((target.getTime() - today.getTime()) / 86400000);
}

function normTabStatus(s: string): TabKey {
  if (s === 'PARTIAL') return 'SENT';
  if (s === 'DRAFT' || s === 'SENT' || s === 'OVERDUE' || s === 'PAID' || s === 'CREDITED') return s;
  return 'SENT';
}

export function InvoicesPage() {
  const navigate = useNavigate();
  const [view, setView] = useState<'sales' | 'supplier'>('sales');
  const [invoices, setInvoices] = useState<InvoiceRow[]>([]);
  const [creditNotes, setCreditNotes] = useState<CreditNoteRow[]>([]);
  const [supplierInvoices, setSupplierInvoices] = useState<SupplierInvRow[]>([]);
  const [jobsToInvoiceCount, setJobsToInvoiceCount] = useState(0);

  const [tab, setTab] = useState<TabKey>('ALL');
  const [clientId, setClientId] = useState('');
  const [q, setQ] = useState('');
  const [sort, setSort] = useState<SortKey>('due');
  const [dir, setDir] = useState<1 | -1>(1);
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [banner, setBanner] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const [openMenuId, setOpenMenuId] = useState<number | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);

  // Payment & Credit modals
  const [payInv, setPayInv] = useState<InvoiceRow | null>(null);
  const [payAmt, setPayAmt] = useState('0');
  const [cnInv, setCnInv] = useState<InvoiceRow | null>(null);
  const [cnAmt, setCnAmt] = useState('0');
  const [cnReason, setCnReason] = useState('');

  // Supplier invoice filter
  const [supQ, setSupQ] = useState('');
  const [supTab, setSupTab] = useState<'ALL' | 'TO_CHECK' | 'MATCHED' | 'PAID' | 'QUERY'>('ALL');

  async function load() {
    const [invRes, cnRes, jobsRes, supRes] = await Promise.all([
      api<{ items: InvoiceRow[] }>('/invoices'),
      api<CreditNoteRow[]>('/invoices/credit-notes').catch(() => []),
      api<{ items: { id: number }[]; total?: number }>('/jobs?status=REQINV&limit=1').catch(() => ({ items: [], total: 0 })),
      api<SupplierInvRow[]>('/purchase-orders/supplier-invoices').catch(() => []),
    ]);
    setInvoices(invRes.items || []);
    setCreditNotes(cnRes || []);
    setJobsToInvoiceCount(jobsRes.total ?? (jobsRes.items || []).length);
    setSupplierInvoices(supRes || []);
  }

  useEffect(() => {
    load();
  }, []);

  useEffect(() => {
    function onDocClick(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setOpenMenuId(null);
      }
    }
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  function balanceOf(inv: InvoiceRow): number {
    if (inv.status === 'PAID' || inv.status === 'CREDITED') return 0;
    const credited = (inv.creditNotes || []).reduce((s, c) => s + (c.amount || 0), 0);
    return Math.max(0, Number((inv.total - (inv.paidAmount || 0) - credited).toFixed(2)));
  }

  const clientOptions = useMemo(() => {
    const map = new Map<string, string>();
    for (const inv of invoices) {
      if (inv.client?.id) map.set(String(inv.client.id), inv.client.name);
    }
    const sorted = Array.from(map.entries()).sort((a, b) => a[1].localeCompare(b[1]));
    return [{ value: '', label: 'All clients' }, ...sorted.map(([v, l]) => ({ value: v, label: l }))];
  }, [invoices]);

  const base = useMemo(() => {
    const query = q.trim().toLowerCase();
    return invoices.filter((inv) => {
      if (clientId && String(inv.client?.id) !== clientId) return false;
      if (query) {
        const hay = `${inv.invoiceNumber} ${inv.job?.jobNumber || ''} ${inv.job?.name || ''} ${inv.job?.orderRef || ''} ${inv.client?.name || ''} ${inv.job?.site?.name || ''}`.toLowerCase();
        if (!hay.includes(query)) return false;
      }
      return true;
    });
  }, [invoices, clientId, q]);

  const list = useMemo(() => {
    const filtered = tab === 'ALL' ? base : base.filter((inv) => normTabStatus(inv.status) === tab);
    const ORD: TabKey[] = ['DRAFT', 'SENT', 'OVERDUE', 'PAID', 'CREDITED'];
    return [...filtered].sort((a, b) => {
      let va: string | number = 0;
      let vb: string | number = 0;
      switch (sort) {
        case 'no':
          va = a.invoiceNumber;
          vb = b.invoiceNumber;
          break;
        case 'job':
          va = a.job?.jobNumber || 0;
          vb = b.job?.jobNumber || 0;
          break;
        case 'client':
          va = `${a.client?.name || ''} ${a.job?.site?.name || ''}`;
          vb = `${b.client?.name || ''} ${b.job?.site?.name || ''}`;
          break;
        case 'tot':
          va = a.total;
          vb = b.total;
          break;
        case 'status':
          va = ORD.indexOf(normTabStatus(a.status));
          vb = ORD.indexOf(normTabStatus(b.status));
          break;
        case 'sent':
          va = a.status !== 'DRAFT' ? new Date(a.sentAt || a.createdAt).getTime() : 9e15;
          vb = b.status !== 'DRAFT' ? new Date(b.sentAt || b.createdAt).getTime() : 9e15;
          break;
        case 'due':
        default:
          va = a.dueDate ? new Date(a.dueDate).getTime() : 9e15;
          vb = b.dueDate ? new Date(b.dueDate).getTime() : 9e15;
          break;
      }
      if (typeof va === 'number' && typeof vb === 'number') return (va - vb) * dir;
      return String(va).localeCompare(String(vb)) * dir;
    });
  }, [base, tab, sort, dir]);

  const kpi = useMemo(() => {
    const overdue = invoices.filter((i) => normTabStatus(i.status) === 'OVERDUE');
    const drafts = invoices.filter((i) => normTabStatus(i.status) === 'DRAFT');
    const outstanding = invoices
      .filter((i) => ['SENT', 'PARTIAL', 'OVERDUE'].includes(i.status))
      .reduce((s, i) => s + balanceOf(i), 0);
    const overdueSum = overdue.reduce((s, i) => s + balanceOf(i), 0);
    return {
      overdueCount: overdue.length,
      overdueSum,
      draftCount: drafts.length,
      outstanding,
    };
  }, [invoices]);

  function toggleSort(next: SortKey) {
    if (sort === next) setDir((d) => (d === 1 ? -1 : 1));
    else {
      setSort(next);
      setDir(1);
    }
  }

  async function chaseInvoices(ids: number[]) {
    if (ids.length === 0) return;
    const res = await api<{ chased: number }>('/invoices/bulk-chase', {
      method: 'POST',
      body: JSON.stringify({ invoiceIds: ids }),
    });
    setSelected(new Set());
    setBanner({ type: 'ok', text: `Payment reminder sent for ${res.chased} invoice${res.chased === 1 ? '' : 's'}` });
    load();
  }

  async function patchInvoiceStatus(inv: InvoiceRow, nextStatus: string, extra?: Record<string, unknown>) {
    await api(`/invoices/${inv.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ status: nextStatus, ...extra }),
    });
    setOpenMenuId(null);
    load();
  }

  async function submitPayment(e: React.FormEvent) {
    e.preventDefault();
    if (!payInv) return;
    await api(`/invoices/${payInv.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ paidAmount: Number(payAmt) || 0 }),
    });
    setPayInv(null);
    setBanner({ type: 'ok', text: `Payment recorded for ${payInv.invoiceNumber}` });
    load();
  }

  async function submitCreditNote(e: React.FormEvent) {
    e.preventDefault();
    if (!cnInv) return;
    await api(`/invoices/${cnInv.id}/credit-notes`, {
      method: 'POST',
      body: JSON.stringify({ amount: Number(cnAmt) || 0, reason: cnReason.trim() || undefined }),
    });
    setCnInv(null);
    setCnReason('');
    setBanner({ type: 'ok', text: `Credit note raised against ${cnInv.invoiceNumber}` });
    load();
  }

  function exportCsv() {
    const rows = selected.size > 0 ? list.filter((i) => selected.has(i.id)) : list;
    exportToCsv(
      `ionfm-invoices-${new Date().toISOString().slice(0, 10)}.csv`,
      ['Invoice #', 'Job #', 'Order No', 'Client', 'Site', 'Total', 'Balance', 'Status', 'Sent', 'Due'],
      rows.map((i) => [
        i.invoiceNumber,
        i.job ? String(i.job.jobNumber) : '',
        i.job?.orderRef || '',
        i.client?.name || '',
        i.job?.site?.name || '',
        i.total.toFixed(2),
        balanceOf(i).toFixed(2),
        i.status,
        i.status === 'DRAFT' ? 'Not sent' : dmyShort(i.sentAt || i.createdAt),
        dmyShort(i.dueDate),
      ]),
    );
  }

  const filteredSupInvoices = useMemo(() => {
    const query = supQ.trim().toLowerCase();
    return supplierInvoices.filter((si) => {
      if (supTab === 'TO_CHECK' && si.status !== 'TO_CHECK') return false;
      if (supTab === 'MATCHED' && si.status !== 'MATCHED') return false;
      if (supTab === 'PAID' && si.status !== 'PAID') return false;
      if (supTab === 'QUERY' && si.status !== 'QUERY') return false;
      if (query) {
        const hay = `${si.invoiceNumber} ${si.supplierName} ${si.po?.poNumber || ''} ${si.job?.jobNumber || ''} ${si.job?.name || ''}`.toLowerCase();
        if (!hay.includes(query)) return false;
      }
      return true;
    });
  }, [supplierInvoices, supTab, supQ]);

  const listTotal = list.reduce((s, i) => s + (i.total || 0), 0);
  const selectedClientName = clientId ? clientOptions.find((c) => c.value === clientId)?.label : '';

  return (
    <Layout title="Invoices">
      <div className="space-y-4">
        {banner && <AlertBanner type={banner.type} text={banner.text} />}

        {/* Top KPI Strip */}
        <section className="attn" aria-label="Invoices to chase">
          <button
            type="button"
            onClick={() => {
              setView('sales');
              setTab(tab === 'OVERDUE' ? 'ALL' : 'OVERDUE');
            }}
            className={`att red ${view === 'sales' && tab === 'OVERDUE' ? 'on' : ''}`}
          >
            <span className="n num">{kpi.overdueCount}</span>
            <span className="l">
              Overdue
              <small>
                {kpi.overdueCount > 0 ? `${formatGBP(kpi.overdueSum)} past its due date` : 'Nothing past its due date'}
              </small>
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              setView('sales');
              setTab(tab === 'DRAFT' ? 'ALL' : 'DRAFT');
            }}
            className={`att ${view === 'sales' && tab === 'DRAFT' ? 'on' : ''}`}
          >
            <span className="n num">{kpi.draftCount}</span>
            <span className="l">
              Drafts
              <small>Started, not sent yet</small>
            </span>
          </button>

          <button
            type="button"
            onClick={() => navigate('/jobs?status=REQINV')}
            className="att amber"
            title="Open these on the Jobs page"
          >
            <span className="n num">{jobsToInvoiceCount}</span>
            <span className="l">
              Jobs to invoice
              <small>
                {jobsToInvoiceCount > 0 ? 'Finished, no invoice started. Opens Jobs' : 'Nothing waiting'}
              </small>
            </span>
          </button>

          <div className="lpstat">
            <small>Outstanding</small>
            <b className="num">{formatGBP(kpi.outstanding)}</b>
          </div>
        </section>

        {/* Main Card */}
        {view === 'sales' ? (
          <section className="ion-card overflow-visible">
            {/* Status Tabs */}
            <div className="ion-tabs">
              {INV_TABS.map((t) => {
                const count =
                  t.key === 'ALL' ? base.length : base.filter((inv) => normTabStatus(inv.status) === t.key).length;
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
                <div className="seg" role="group" aria-label="Which invoices">
                  <button type="button" className="on" onClick={() => setView('sales')}>
                    Client invoices <span className="segc num">{invoices.length}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setView('supplier')}
                    title="Invoices from suppliers, checked against purchase orders"
                  >
                    Supplier invoices <span className="segc num">{supplierInvoices.length}</span>
                  </button>
                </div>

                {(clientId || q) && (
                  <button
                    type="button"
                    onClick={() => {
                      setClientId('');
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
                  value={clientId}
                  options={clientOptions}
                  onChange={setClientId}
                  searchable
                  className="w-[175px]"
                />
                <SearchInput value={q} onChange={setQ} placeholder="Search invoices" className="w-[210px]" />
                {selectedClientName && (
                  <Button
                    variant="secondary"
                    onClick={() =>
                      setBanner({ type: 'ok', text: `Statement prepared for ${selectedClientName}` })
                    }
                  >
                    <Mail className="w-3.5 h-3.5" /> Send statement
                  </Button>
                )}
                <Button variant="secondary" onClick={exportCsv}>
                  <Download className="w-3.5 h-3.5" /> Export
                </Button>
              </div>
            </div>

            {/* Bulk Selection Bar */}
            {selected.size > 0 && (
              <div className="flex items-center justify-between px-4 py-2 bg-[var(--limeSoft)] border-b border-[var(--limeLine)] text-xs">
                <span className="font-bold text-[var(--limeInk)] num">{selected.size} selected</span>
                <div className="flex items-center gap-2">
                  <Button onClick={() => chaseInvoices(Array.from(selected))}>
                    <Mail className="w-3.5 h-3.5" /> Chase selected
                  </Button>
                  <Button variant="secondary" onClick={() => setSelected(new Set())}>
                    Clear
                  </Button>
                </div>
              </div>
            )}

            {/* Table */}
            {list.length === 0 ? (
              <div className="p-8">
                <EmptyState
                  message={
                    invoices.length
                      ? 'No invoices match these filters'
                      : 'No invoices yet — an invoice appears here once started from a job.'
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
                              setSelected(
                                selected.size === list.length ? new Set() : new Set(list.map((i) => i.id)),
                              )
                            }
                            className="accent-[var(--lime)] rounded cursor-pointer"
                          />
                        </th>
                        <th
                          className="px-3 py-2.5 cursor-pointer select-none whitespace-nowrap"
                          onClick={() => toggleSort('no')}
                        >
                          Invoice {sort === 'no' ? (dir === 1 ? '↑' : '↓') : '↕'}
                        </th>
                        <th
                          className="px-3 py-2.5 cursor-pointer select-none whitespace-nowrap"
                          onClick={() => toggleSort('job')}
                        >
                          Job {sort === 'job' ? (dir === 1 ? '↑' : '↓') : '↕'}
                        </th>
                        <th className="px-3 py-2.5 whitespace-nowrap">Order no.</th>
                        <th
                          className="px-3 py-2.5 cursor-pointer select-none whitespace-nowrap"
                          onClick={() => toggleSort('client')}
                        >
                          Client and site {sort === 'client' ? (dir === 1 ? '↑' : '↓') : '↕'}
                        </th>
                        <th
                          className="px-3 py-2.5 cursor-pointer select-none whitespace-nowrap"
                          onClick={() => toggleSort('tot')}
                        >
                          Total {sort === 'tot' ? (dir === 1 ? '↑' : '↓') : '↕'}
                        </th>
                        <th
                          className="px-3 py-2.5 cursor-pointer select-none whitespace-nowrap"
                          onClick={() => toggleSort('status')}
                        >
                          Status {sort === 'status' ? (dir === 1 ? '↑' : '↓') : '↕'}
                        </th>
                        <th
                          className="px-3 py-2.5 cursor-pointer select-none whitespace-nowrap"
                          onClick={() => toggleSort('sent')}
                        >
                          Sent {sort === 'sent' ? (dir === 1 ? '↑' : '↓') : '↕'}
                        </th>
                        <th
                          className="px-3 py-2.5 cursor-pointer select-none whitespace-nowrap"
                          onClick={() => toggleSort('due')}
                        >
                          Due {sort === 'due' ? (dir === 1 ? '↑' : '↓') : '↕'}
                        </th>
                        <th className="pr-4 pl-2 py-2.5 w-[130px]" />
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--line2)]">
                      {list.map((inv) => {
                        const bal = balanceOf(inv);
                        const norm = normTabStatus(inv.status);
                        const st = STATUS_STYLE[inv.status] || STATUS_STYLE[norm] || STATUS_STYLE.SENT;
                        const isDraft = norm === 'DRAFT';
                        const isOverdue = norm === 'OVERDUE';
                        const isPaid = norm === 'PAID';
                        const isCredited = norm === 'CREDITED';
                        const diff = daysDiffFromToday(inv.dueDate);
                        const partPaid = bal > 0 && (inv.paidAmount || 0) > 0;
                        const jobTypeMeta = inv.job?.type ? TYPE_META[inv.job.type] : null;
                        const siteText = [inv.job?.site?.name, inv.job?.site?.postcode].filter(Boolean).join(', ');

                        return (
                          <tr
                            key={inv.id}
                            className="hover:bg-[var(--soft)]/60 transition-colors cursor-pointer"
                            onClick={(e) => {
                              if ((e.target as HTMLElement).closest('button, a, input')) return;
                              if (inv.job) navigate(`/jobs/${inv.job.jobNumber}?tab=invoice`);
                            }}
                          >
                            <td className="pl-4 pr-2 py-3 align-middle">
                              <input
                                type="checkbox"
                                checked={selected.has(inv.id)}
                                onChange={() =>
                                  setSelected((prev) => {
                                    const n = new Set(prev);
                                    if (n.has(inv.id)) n.delete(inv.id);
                                    else n.add(inv.id);
                                    return n;
                                  })
                                }
                                className="accent-[var(--lime)] rounded cursor-pointer"
                              />
                            </td>

                            <td className="px-3 py-3 align-middle whitespace-nowrap">
                              <div className="font-bold text-[var(--head)] num">{inv.invoiceNumber}</div>
                              {inv.chasedAt && (
                                <span className="inline-flex items-center gap-1 mt-1 px-1.5 py-0.5 rounded bg-[var(--amberSoft)] text-[var(--amberInk)] text-[10px] font-semibold">
                                  <Mail className="w-2.5 h-2.5" /> Chased {dmyShort(inv.chasedAt)}
                                </span>
                              )}
                            </td>

                            <td className="px-3 py-3 align-middle">
                              {inv.job ? (
                                <div className="flex items-center gap-1.5 flex-wrap">
                                  {jobTypeMeta && (
                                    <span
                                      className={`inline-flex items-center px-1.5 py-0.5 rounded border text-[10.5px] font-bold ${jobTypeMeta.badgeClass}`}
                                    >
                                      {jobTypeMeta.label}
                                    </span>
                                  )}
                                  <Link
                                    to={`/jobs/${inv.job.jobNumber}`}
                                    className="font-medium text-[var(--head)] hover:text-[var(--limeInk)] hover:underline"
                                  >
                                    <span className="num font-semibold mr-1">{inv.job.jobNumber}</span>
                                    {inv.job.name}
                                  </Link>
                                </div>
                              ) : (
                                <span className="text-[var(--muted)]">—</span>
                              )}
                            </td>

                            <td className="px-3 py-3 align-middle text-[var(--ink)] whitespace-nowrap">
                              {inv.job?.orderRef && inv.job.orderRef !== 'None' ? inv.job.orderRef : ''}
                            </td>

                            <td className="px-3 py-3 align-middle">
                              <div className="font-semibold text-[var(--head)]">{inv.client?.name}</div>
                              {siteText && <div className="text-[11px] text-[var(--muted)]">{siteText}</div>}
                            </td>

                            <td className="px-3 py-3 align-middle whitespace-nowrap">
                              <div className="font-bold text-[var(--head)] num">{formatGBP(inv.total)}</div>
                              {bal > 0 && bal < inv.total && (
                                <div className="text-[11px] text-[var(--redInk)] font-medium num">
                                  {formatGBP(bal)} left to pay
                                </div>
                              )}
                            </td>

                            <td className="px-3 py-3 align-middle">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <span
                                  className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold"
                                  style={{ backgroundColor: st.bg, color: st.ink }}
                                >
                                  <span
                                    className="w-1.5 h-1.5 rounded-full"
                                    style={{ backgroundColor: st.dot }}
                                  />
                                  {st.label}
                                </span>
                                {(inv.creditNotes || []).map((cn) => (
                                  <span
                                    key={cn.id}
                                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[var(--soft)] border border-[var(--line)] text-[10.5px] font-semibold text-[var(--head)] num"
                                  >
                                    {cn.creditNumber} <b>−{formatGBP(cn.amount)}</b>
                                  </span>
                                ))}
                              </div>
                              {partPaid && <div className="text-[11px] text-[var(--muted)] mt-0.5">Part paid</div>}
                            </td>

                            <td className="px-3 py-3 align-middle whitespace-nowrap">
                              {isDraft ? (
                                <span className="text-[var(--muted)]">Not sent</span>
                              ) : (
                                <span className="font-semibold text-[var(--head)] num">
                                  {dmyShort(inv.sentAt || inv.createdAt)}
                                </span>
                              )}
                            </td>

                            <td className="px-3 py-3 align-middle whitespace-nowrap">
                              {isDraft ? (
                                <span className="text-[var(--muted)] text-[11.5px]">
                                  {inv.paymentTerms || `${inv.client?.paymentTermsDays || 30} days`}
                                </span>
                              ) : inv.dueDate ? (
                                <div>
                                  <div className="font-semibold text-[var(--head)] num">{dmyShort(inv.dueDate)}</div>
                                  {isOverdue && diff !== null && diff < 0 && (
                                    <div className="text-[11px] font-semibold text-[var(--redInk)]">
                                      {Math.abs(diff)} day{Math.abs(diff) === 1 ? '' : 's'} overdue
                                    </div>
                                  )}
                                  {norm === 'SENT' && diff !== null && diff >= 0 && (
                                    <div className="text-[11px] text-[var(--muted)]">
                                      in {diff} day{diff === 1 ? '' : 's'}
                                    </div>
                                  )}
                                  {(isPaid || isCredited) && (
                                    <div className="text-[11px] text-[var(--muted)]">
                                      {isCredited ? 'Credited' : 'Paid'} {dmyShort(inv.paidAt || inv.dueDate)}
                                    </div>
                                  )}
                                </div>
                              ) : (
                                <span className="text-[var(--muted)]">—</span>
                              )}
                            </td>

                            <td className="pr-4 pl-2 py-3 align-middle text-right whitespace-nowrap">
                              <div className="inline-flex items-center justify-end gap-1.5 relative">
                                {(norm === 'SENT' || norm === 'OVERDUE') && (
                                  <button
                                    type="button"
                                    onClick={() => chaseInvoices([inv.id])}
                                    className="h-7 px-2.5 rounded-full border border-[var(--line)] bg-[var(--card)] hover:bg-[var(--soft)] text-[11.5px] font-semibold text-[var(--head)] inline-flex items-center gap-1.5 cursor-pointer"
                                  >
                                    <Mail className="w-3 h-3" /> Chase
                                  </button>
                                )}
                                {isDraft && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      inv.job
                                        ? navigate(`/jobs/${inv.job.jobNumber}?tab=invoice`)
                                        : patchInvoiceStatus(inv, 'SENT', { sentAt: new Date().toISOString() })
                                    }
                                    className="h-7 px-3 rounded-full bg-[var(--lime)] hover:brightness-95 text-[11.5px] font-bold text-[var(--head)] cursor-pointer"
                                  >
                                    Finish
                                  </button>
                                )}

                                <div className="relative" ref={openMenuId === inv.id ? menuRef : null}>
                                  <button
                                    type="button"
                                    aria-label="Invoice options"
                                    onClick={() => setOpenMenuId(openMenuId === inv.id ? null : inv.id)}
                                    className="w-7 h-7 rounded-full hover:bg-[var(--soft)] inline-flex items-center justify-center text-[var(--muted)] hover:text-[var(--head)] cursor-pointer"
                                  >
                                    <MoreHorizontal className="w-4 h-4" />
                                  </button>

                                  {openMenuId === inv.id && (
                                    <div className="absolute right-0 top-8 z-30 w-48 rounded-[14px] border border-[var(--line)] bg-[var(--card)] shadow-lg py-1.5 text-left text-xs">
                                      {inv.job && (
                                        <button
                                          type="button"
                                          onClick={() => {
                                            setOpenMenuId(null);
                                            navigate(`/jobs/${inv.job!.jobNumber}?tab=invoice`);
                                          }}
                                          className="w-full px-3.5 py-2 text-left hover:bg-[var(--soft)] text-[var(--head)] font-medium cursor-pointer"
                                        >
                                          Open invoice
                                        </button>
                                      )}
                                      {isDraft && (
                                        <button
                                          type="button"
                                          onClick={() =>
                                            patchInvoiceStatus(inv, 'SENT', { sentAt: new Date().toISOString() })
                                          }
                                          className="w-full px-3.5 py-2 text-left hover:bg-[var(--soft)] text-[var(--head)] font-medium cursor-pointer"
                                        >
                                          Mark as sent
                                        </button>
                                      )}
                                      {!isPaid && !isCredited && (
                                        <>
                                          <button
                                            type="button"
                                            onClick={() => {
                                              setOpenMenuId(null);
                                              setPayInv(inv);
                                              setPayAmt(String(inv.total));
                                            }}
                                            className="w-full px-3.5 py-2 text-left hover:bg-[var(--soft)] text-[var(--head)] font-medium cursor-pointer"
                                          >
                                            Record a payment
                                          </button>
                                          <button
                                            type="button"
                                            onClick={() => {
                                              setOpenMenuId(null);
                                              setCnInv(inv);
                                              setCnAmt(String(bal));
                                            }}
                                            className="w-full px-3.5 py-2 text-left hover:bg-[var(--soft)] text-[var(--head)] font-medium cursor-pointer"
                                          >
                                            Raise a credit note
                                          </button>
                                          <button
                                            type="button"
                                            onClick={() => {
                                              setOpenMenuId(null);
                                              chaseInvoices([inv.id]);
                                            }}
                                            className="w-full px-3.5 py-2 text-left hover:bg-[var(--soft)] text-[var(--head)] font-medium cursor-pointer"
                                          >
                                            Send payment reminder
                                          </button>
                                        </>
                                      )}
                                      {isPaid && (
                                        <button
                                          type="button"
                                          onClick={() => patchInvoiceStatus(inv, 'SENT', { paidAmount: 0 })}
                                          className="w-full px-3.5 py-2 text-left hover:bg-[var(--soft)] text-[var(--head)] font-medium cursor-pointer"
                                        >
                                          Mark as unpaid
                                        </button>
                                      )}
                                    </div>
                                  )}
                                </div>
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
                    {list.length} invoice{list.length === 1 ? '' : 's'}
                  </span>
                  <span className="flex-1" />
                  <span>
                    Total <b className="num text-[var(--head)] ml-1">{formatGBP(listTotal)}</b>
                  </span>
                </div>
              </>
            )}
          </section>
        ) : (
          /* Supplier Invoices View */
          <section className="ion-card overflow-hidden">
            <div className="ion-tabs">
              {(
                [
                  { key: 'ALL', label: 'All invoices' },
                  { key: 'TO_CHECK', label: 'To check', dot: '#E39B2D' },
                  { key: 'MATCHED', label: 'Approved to pay', dot: '#3D7CC0' },
                  { key: 'PAID', label: 'Paid', dot: '#2E9A5B' },
                  { key: 'QUERY', label: 'In query', dot: '#D64545' },
                ] as const
              ).map((t) => {
                const count =
                  t.key === 'ALL'
                    ? supplierInvoices.length
                    : supplierInvoices.filter((s) => s.status === t.key).length;
                return (
                  <button
                    key={t.key}
                    type="button"
                    onClick={() => setSupTab(t.key)}
                    className={`ion-tab ${supTab === t.key ? 'on' : ''}`}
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
              <div className="seg" role="group" aria-label="Which invoices">
                <button type="button" onClick={() => setView('sales')}>
                  Client invoices <span className="segc num">{invoices.length}</span>
                </button>
                <button type="button" className="on" onClick={() => setView('supplier')}>
                  Supplier invoices <span className="segc num">{supplierInvoices.length}</span>
                </button>
              </div>
              <div className="flex items-center gap-2">
                <SearchInput
                  value={supQ}
                  onChange={setSupQ}
                  placeholder="Search supplier invoices"
                  className="w-[230px]"
                />
                <Button variant="secondary" onClick={() => navigate('/purchase-orders')}>
                  Open Purchase Orders
                </Button>
              </div>
            </div>

            {filteredSupInvoices.length === 0 ? (
              <div className="p-8">
                <EmptyState message="No supplier invoices match these filters." />
              </div>
            ) : (
              <>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-[12.5px] border-collapse">
                    <thead className="bg-[var(--card)] text-[var(--muted)] border-b border-[var(--line2)] text-[11px] font-semibold">
                      <tr>
                        <th className="px-4 py-2.5">Invoice</th>
                        <th className="px-3 py-2.5">Supplier</th>
                        <th className="px-3 py-2.5">Purchase order</th>
                        <th className="px-3 py-2.5">Job</th>
                        <th className="px-3 py-2.5">Invoice date</th>
                        <th className="px-3 py-2.5 text-right">PO total</th>
                        <th className="px-3 py-2.5 text-right">Invoice total</th>
                        <th className="px-3 py-2.5">Stage</th>
                        <th className="px-4 py-2.5 text-right" />
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--line2)]">
                      {filteredSupInvoices.map((si) => {
                        const poTot = si.po?.total || 0;
                        const diff = Number((si.total - poTot).toFixed(2));
                        return (
                          <tr key={si.id} className="hover:bg-[var(--soft)]/60">
                            <td className="px-4 py-3 font-bold text-[var(--head)] num">{si.invoiceNumber}</td>
                            <td className="px-3 py-3 font-semibold text-[var(--head)]">{si.supplierName}</td>
                            <td className="px-3 py-3 num">{si.po?.poNumber || '—'}</td>
                            <td className="px-3 py-3">
                              {si.job ? (
                                <Link
                                  to={`/jobs/${si.job.jobNumber}`}
                                  className="text-[var(--head)] hover:text-[var(--limeInk)] hover:underline"
                                >
                                  <span className="num font-semibold mr-1">{si.job.jobNumber}</span>
                                  {si.job.name}
                                </Link>
                              ) : (
                                '—'
                              )}
                            </td>
                            <td className="px-3 py-3 num">{dmyShort(si.issuedAt)}</td>
                            <td className="px-3 py-3 text-right num">{formatGBP(poTot)}</td>
                            <td className="px-3 py-3 text-right num">
                              <b>{formatGBP(si.total)}</b>
                              {si.po && Math.abs(diff) >= 0.01 && (
                                <div className="text-[11px] text-[var(--redInk)]">
                                  {diff > 0 ? '+' : '−'}
                                  {formatGBP(Math.abs(diff))} vs PO
                                </div>
                              )}
                            </td>
                            <td className="px-3 py-3 font-semibold">{si.status.replace('_', ' ')}</td>
                            <td className="px-4 py-3 text-right">
                              {si.status === 'TO_CHECK' && (
                                <button
                                  type="button"
                                  onClick={async () => {
                                    await api(`/purchase-orders/supplier-invoices/${si.id}`, {
                                      method: 'PATCH',
                                      body: JSON.stringify({ status: 'MATCHED' }),
                                    });
                                    load();
                                  }}
                                  className="h-7 px-3 rounded-full bg-[var(--lime)] text-[11.5px] font-bold text-[var(--head)] cursor-pointer inline-flex items-center gap-1"
                                >
                                  <Check className="w-3 h-3" /> Approve
                                </button>
                              )}
                              {si.status === 'MATCHED' && (
                                <button
                                  type="button"
                                  onClick={async () => {
                                    await api(`/purchase-orders/supplier-invoices/${si.id}`, {
                                      method: 'PATCH',
                                      body: JSON.stringify({ status: 'PAID' }),
                                    });
                                    load();
                                  }}
                                  className="h-7 px-3 rounded-full bg-[var(--lime)] text-[11.5px] font-bold text-[var(--head)] cursor-pointer inline-flex items-center gap-1"
                                >
                                  <Check className="w-3 h-3" /> Mark paid
                                </button>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
                <div className="lpfoot">
                  <span>
                    {filteredSupInvoices.length} supplier invoice
                    {filteredSupInvoices.length === 1 ? '' : 's'}
                  </span>
                  <span className="flex-1" />
                  <span>
                    Still to pay{' '}
                    <b className="num text-[var(--head)] ml-1">
                      {formatGBP(
                        filteredSupInvoices
                          .filter((s) => s.status !== 'PAID')
                          .reduce((sum, s) => sum + (s.total || 0), 0),
                      )}
                    </b>
                  </span>
                </div>
              </>
            )}
          </section>
        )}
      </div>

      {/* Record Payment Modal */}
      <Modal
        open={Boolean(payInv)}
        title={`Record Payment · ${payInv?.invoiceNumber || ''}`}
        onClose={() => setPayInv(null)}
      >
        <form onSubmit={submitPayment} className="space-y-3 text-xs">
          <div>
            <label className="block font-semibold mb-1">
              Total Paid to Date (£) (Invoice Total: {formatGBP(payInv?.total || 0)})
            </label>
            <input
              type="number"
              step="0.01"
              required
              value={payAmt}
              onChange={(e) => setPayAmt(e.target.value)}
              className="w-full h-10 px-3 rounded-[12px] border border-[var(--line)]"
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => setPayInv(null)}>
              <X className="w-3.5 h-3.5" /> Cancel
            </Button>
            <Button type="submit">Save Payment</Button>
          </div>
        </form>
      </Modal>

      {/* Credit Note Modal */}
      <Modal
        open={Boolean(cnInv)}
        title={`Raise Credit Note · ${cnInv?.invoiceNumber || ''}`}
        onClose={() => setCnInv(null)}
      >
        <form onSubmit={submitCreditNote} className="space-y-3 text-xs">
          <div>
            <label className="block font-semibold mb-1">Credit Amount (£)</label>
            <input
              type="number"
              step="0.01"
              required
              value={cnAmt}
              onChange={(e) => setCnAmt(e.target.value)}
              className="w-full h-10 px-3 rounded-[12px] border border-[var(--line)]"
            />
          </div>
          <div>
            <label className="block font-semibold mb-1">Reason</label>
            <input
              value={cnReason}
              onChange={(e) => setCnReason(e.target.value)}
              placeholder="Such as: labour charged twice, or works not completed"
              className="w-full h-10 px-3 rounded-[12px] border border-[var(--line)]"
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => setCnInv(null)}>
              <X className="w-3.5 h-3.5" /> Cancel
            </Button>
            <Button type="submit">Issue Credit Note</Button>
          </div>
        </form>
      </Modal>
    </Layout>
  );
}
