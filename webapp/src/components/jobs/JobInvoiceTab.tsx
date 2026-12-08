import React, { useMemo, useState } from 'react';
import { Check, Download, Eye, FileText, Mail, Plus, X } from 'lucide-react';
import { Button, Dropdown, Modal } from '../ui';
import { api, type Job } from '../../lib/api';
import { formatGBP } from '../../lib/constants';

export interface JobInvoiceRecord {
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
  lines?: { id: number; description: string; qty: number; unitPrice: number; total: number }[];
  creditNotes?: { id: number; creditNumber: string; amount: number; reason?: string | null; createdAt: string }[];
}

interface JobInvoiceTabProps {
  job: Job;
  invoice: JobInvoiceRecord | null;
  onReload: () => Promise<void> | void;
  onToast?: (msg: string) => void;
}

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

const STATUS_PILL: Record<string, { label: string; dot: string; bg: string; ink: string }> = {
  DRAFT: { label: 'Draft', dot: '#9AA19A', bg: '#EFF0EE', ink: '#4C514B' },
  SENT: { label: 'Sent', dot: '#3D7CC0', bg: '#E3EEF8', ink: '#24527F' },
  PARTIAL: { label: 'Part paid', dot: '#E39B2D', bg: '#FFF2DD', ink: '#8A5208' },
  OVERDUE: { label: 'Overdue', dot: '#D64545', bg: '#FCEBEA', ink: '#A92F2F' },
  PAID: { label: 'Paid', dot: '#2E9A5B', bg: '#E3F4EA', ink: '#1C6B3D' },
  CREDITED: { label: 'Credited', dot: '#7A62C2', bg: '#F0EBFA', ink: '#5A4596' },
};

export function JobInvoiceTab({ job, invoice, onReload, onToast }: JobInvoiceTabProps) {
  const [busy, setBusy] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [selectedDocs, setSelectedDocs] = useState<Set<number>>(new Set());

  // Draft compose state
  const [toEmail, setToEmail] = useState(invoice?.client?.invoiceEmail || '');
  const [terms, setTerms] = useState(invoice?.paymentTerms || '30 days');

  // Payment & Credit note state
  const [payAmt, setPayAmt] = useState('');
  const [payDate, setPayDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [payMethod, setPayMethod] = useState('Bank transfer');
  const [payRef, setPayRef] = useState('');

  const [cnMode, setCnMode] = useState(false);
  const [cnAmt, setCnAmt] = useState('');
  const [cnReason, setCnReason] = useState('');

  const lines = useMemo(() => {
    if (invoice?.lines && invoice.lines.length > 0) {
      return invoice.lines.map((l) => ({
        id: l.id,
        description: l.description,
        qty: l.qty,
        unitPrice: l.unitPrice,
        total: l.total,
      }));
    }
    return (job.costLines || [])
      .filter((l) => l.kind === 'item')
      .map((l) => ({
        id: l.id,
        description: l.description,
        qty: l.qty,
        unitPrice: l.unitSell,
        total: Number((l.qty * l.unitSell).toFixed(2)),
      }));
  }, [invoice, job.costLines]);

  const credited = (invoice?.creditNotes || []).reduce((s, c) => s + (c.amount || 0), 0);
  const paid = invoice?.status === 'PAID' ? invoice.total : invoice?.paidAmount || 0;
  const balance = invoice
    ? invoice.status === 'PAID' || invoice.status === 'CREDITED'
      ? 0
      : Math.max(0, Number((invoice.total - paid - credited).toFixed(2)))
    : 0;

  const isDraft = invoice?.status === 'DRAFT';
  const isOverdue = invoice?.status === 'OVERDUE';
  const isPaid = invoice?.status === 'PAID';
  const isCredited = invoice?.status === 'CREDITED';
  const diff = daysDiffFromToday(invoice?.dueDate);

  const st = invoice ? STATUS_PILL[invoice.status] || STATUS_PILL.SENT : STATUS_PILL.DRAFT;
  const docs = job.attachments || [];

  async function handleCreateDraft() {
    setBusy(true);
    try {
      await api(`/invoices/from-job/${job.id}`, { method: 'POST' });
      onToast?.('Draft invoice created');
      await onReload();
    } finally {
      setBusy(false);
    }
  }

  async function handleSendInvoice(markOnly = false) {
    if (!invoice) return;
    setBusy(true);
    try {
      await api(`/invoices/${invoice.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          status: 'SENT',
          sentAt: new Date().toISOString(),
          paymentTerms: terms,
        }),
      });
      onToast?.(markOnly ? `Invoice ${invoice.invoiceNumber} marked as sent` : `Invoice ${invoice.invoiceNumber} sent`);
      await onReload();
    } finally {
      setBusy(false);
    }
  }

  async function handleRecordPayment() {
    if (!invoice) return;
    const amt = Number(payAmt || balance);
    if (!(amt > 0)) return;
    setBusy(true);
    try {
      const nextPaid = Number(((invoice.paidAmount || 0) + amt).toFixed(2));
      await api(`/invoices/${invoice.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ paidAmount: nextPaid }),
      });
      setPayAmt('');
      setPayRef('');
      onToast?.(`Recorded payment of ${formatGBP(amt)}`);
      await onReload();
    } finally {
      setBusy(false);
    }
  }

  async function handleRaiseCreditNote() {
    if (!invoice) return;
    const amt = Number(cnAmt || balance);
    if (!(amt > 0)) return;
    setBusy(true);
    try {
      await api(`/invoices/${invoice.id}/credit-notes`, {
        method: 'POST',
        body: JSON.stringify({ amount: amt, reason: cnReason.trim() || undefined }),
      });
      setCnMode(false);
      setCnAmt('');
      setCnReason('');
      onToast?.(`Credit note raised for ${formatGBP(amt)}`);
      await onReload();
    } finally {
      setBusy(false);
    }
  }

  async function handleChase() {
    if (!invoice) return;
    setBusy(true);
    try {
      await api('/invoices/bulk-chase', {
        method: 'POST',
        body: JSON.stringify({ invoiceIds: [invoice.id] }),
      });
      onToast?.(`Payment reminder sent for ${invoice.invoiceNumber}`);
      await onReload();
    } finally {
      setBusy(false);
    }
  }

  async function handleMarkUnpaid() {
    if (!invoice) return;
    setBusy(true);
    try {
      await api(`/invoices/${invoice.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status: 'SENT', paidAmount: 0 }),
      });
      onToast?.(`Invoice ${invoice.invoiceNumber} marked as unpaid`);
      await onReload();
    } finally {
      setBusy(false);
    }
  }

  if (!invoice) {
    const net = lines.reduce((s, l) => s + l.total, 0);
    const vat = Number((net * 0.2).toFixed(2));
    return (
      <section className="ion-card p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="m-0 text-[18px] font-bold text-[var(--head)]">
              No invoice started for Job #{job.jobNumber}
            </h2>
            <p className="m-0 mt-1 text-xs text-[var(--muted)]">
              {lines.length} billable line{lines.length === 1 ? '' : 's'} in Costs totalling{' '}
              <b className="text-[var(--head)] num">{formatGBP(net + vat)}</b> including VAT.
            </p>
          </div>
          <Button onClick={handleCreateDraft} disabled={busy}>
            <Plus className="w-4 h-4" /> {busy ? 'Creating...' : 'Create draft invoice'}
          </Button>
        </div>
      </section>
    );
  }

  return (
    <>
      <div className="grid lg:grid-cols-[1fr_360px] gap-4 items-start">
        {/* Left Card: Invoice Detail */}
        <section className="ion-card p-6 space-y-5">
          {/* Header */}
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="flex items-center gap-2.5 flex-wrap">
                <h2 className="m-0 text-[19px] font-extrabold text-[var(--head)] num">
                  Invoice {invoice.invoiceNumber}
                </h2>
                <span
                  className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold"
                  style={{ backgroundColor: st.bg, color: st.ink }}
                >
                  <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: st.dot }} />
                  {st.label}
                </span>
              </div>
              <p className="m-0 mt-1 text-xs text-[var(--muted)]">
                {lines.length} line{lines.length === 1 ? '' : 's'}, {formatGBP(invoice.total)} including VAT.{' '}
                {isDraft
                  ? 'Draft — not sent yet.'
                  : `Sent ${dmyShort(invoice.sentAt || invoice.createdAt)}${
                      invoice.client?.invoiceEmail ? ` to ${invoice.client.invoiceEmail}` : ''
                    }`}
              </p>
            </div>

            <div className="flex items-center gap-2">
              <Button variant="secondary" onClick={() => setPreviewOpen(true)}>
                <Eye className="w-3.5 h-3.5" /> Preview
              </Button>
              <Button
                variant="secondary"
                onClick={() => {
                  setPreviewOpen(true);
                  setTimeout(() => window.print(), 150);
                }}
              >
                <Download className="w-3.5 h-3.5" /> Download
              </Button>
            </div>
          </div>

          {/* Invoice Lines Box */}
          <div className="rounded-[16px] border border-[var(--line)] bg-[var(--soft)]/45 overflow-hidden">
            <div className="px-4 py-2.5 border-b border-[var(--line2)] bg-[var(--soft)] text-xs font-bold text-[var(--head)]">
              Invoice lines
            </div>
            <div className="divide-y divide-[var(--line2)] bg-[var(--card)]">
              {lines.length === 0 ? (
                <div className="px-4 py-4 text-xs text-[var(--muted)]">No invoice lines recorded.</div>
              ) : (
                lines.map((l) => (
                  <div key={l.id} className="px-4 py-2.5 flex items-center justify-between gap-4 text-[12.5px]">
                    <span className="text-[var(--head)] font-medium truncate">{l.description}</span>
                    <div className="flex items-center gap-5 shrink-0 num">
                      <span className="text-xs text-[var(--muted)]">
                        {l.qty} × {formatGBP(l.unitPrice)}
                      </span>
                      <span className="font-bold text-[var(--head)] w-20 text-right">
                        {formatGBP(l.total)}
                      </span>
                    </div>
                  </div>
                ))
              )}
            </div>
            <div className="px-4 py-2.5 border-t border-[var(--line2)] bg-[var(--soft)] flex items-center justify-end gap-5 text-xs">
              <span className="text-[var(--muted)]">
                Net <b className="text-[var(--head)] num ml-1">{formatGBP(invoice.subtotal)}</b>
              </span>
              <span className="text-[var(--muted)]">
                VAT <b className="text-[var(--head)] num ml-1">{formatGBP(invoice.vatAmount)}</b>
              </span>
              <span className="text-[var(--head)] font-bold">
                Total <b className="text-[var(--limeInk)] num ml-1 text-[13.5px]">{formatGBP(invoice.total)}</b>
              </span>
            </div>
          </div>

          {/* 3-Column Metadata */}
          <div className="grid sm:grid-cols-3 gap-3 text-xs">
            <div className="space-y-1">
              <label className="block font-bold text-[var(--head)]">Order no.</label>
              <div className="h-10 px-3 rounded-[12px] border border-[var(--line)] bg-[var(--soft)]/60 flex items-center text-[13px] text-[var(--head)] num">
                {job.orderRef && job.orderRef !== 'None' ? job.orderRef : 'None'}
              </div>
            </div>
            <div className="space-y-1">
              <label className="block font-bold text-[var(--head)]">Payment terms</label>
              {isDraft ? (
                <Dropdown
                  value={terms}
                  options={[
                    { value: 'Due on receipt', label: 'Due on receipt' },
                    { value: '14 days', label: '14 days' },
                    { value: '30 days', label: '30 days' },
                    { value: '60 days', label: '60 days' },
                  ]}
                  onChange={setTerms}
                />
              ) : (
                <div className="h-10 px-3 rounded-[12px] border border-[var(--line)] bg-[var(--soft)]/60 flex items-center text-[13px] text-[var(--head)]">
                  {invoice.paymentTerms || '30 days'}
                </div>
              )}
            </div>
            <div className="space-y-1">
              <label className="block font-bold text-[var(--head)]">Due date</label>
              <div
                className={`h-10 px-3 rounded-[12px] border border-[var(--line)] bg-[var(--soft)]/60 flex items-center text-[13px] num ${
                  isOverdue ? 'text-[var(--redInk)] font-bold' : 'text-[var(--head)]'
                }`}
              >
                {invoice.dueDate ? (
                  <>
                    {dmyShort(invoice.dueDate)}
                    {isOverdue && diff !== null && diff < 0
                      ? `, ${Math.abs(diff)} day${Math.abs(diff) === 1 ? '' : 's'} overdue`
                      : ''}
                  </>
                ) : (
                  'On send'
                )}
              </div>
            </div>
          </div>

          {/* Draft Send Section vs Sent What's Owed Section */}
          {isDraft ? (
            <div className="space-y-3 pt-2 border-t border-[var(--line2)]">
              <div className="space-y-1 text-xs">
                <label className="block font-bold text-[var(--head)]">Send to email</label>
                <input
                  value={toEmail}
                  onChange={(e) => setToEmail(e.target.value)}
                  placeholder="accounts@client.com"
                  className="w-full h-10 px-3 rounded-[12px] border border-[var(--line)] text-[13px]"
                />
              </div>
              <div className="flex items-center justify-end gap-2 pt-2">
                <Button variant="secondary" onClick={() => setPreviewOpen(true)}>
                  <Eye className="w-3.5 h-3.5" /> Preview invoice
                </Button>
                <Button variant="secondary" onClick={() => handleSendInvoice(true)} disabled={busy}>
                  <Check className="w-3.5 h-3.5" /> Mark as sent
                </Button>
                <Button onClick={() => handleSendInvoice(false)} disabled={busy}>
                  <Mail className="w-3.5 h-3.5" /> Send invoice
                </Button>
              </div>
            </div>
          ) : cnMode ? (
            /* Inline Raise Credit Note Panel */
            <div className="rounded-[16px] border border-[var(--line)] bg-[var(--soft)]/50 p-4 space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="m-0 text-sm font-bold text-[var(--head)]">
                    Raise credit note against {invoice.invoiceNumber}
                  </h3>
                  <p className="m-0 text-xs text-[var(--muted)]">
                    Owed now: {formatGBP(balance)}. Enter the amount to credit.
                  </p>
                </div>
                <Button variant="secondary" onClick={() => setCnMode(false)}>
                  <X className="w-3.5 h-3.5" /> Cancel
                </Button>
              </div>
              <div className="grid sm:grid-cols-2 gap-3 text-xs">
                <div className="space-y-1">
                  <label className="block font-bold text-[var(--head)]">Credit amount (£)</label>
                  <input
                    type="number"
                    step="0.01"
                    value={cnAmt}
                    onChange={(e) => setCnAmt(e.target.value)}
                    placeholder={balance.toFixed(2)}
                    className="w-full h-10 px-3 rounded-[12px] border border-[var(--line)] bg-white num"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block font-bold text-[var(--head)]">Reason</label>
                  <input
                    value={cnReason}
                    onChange={(e) => setCnReason(e.target.value)}
                    placeholder="e.g. Labour charged twice, works not completed"
                    className="w-full h-10 px-3 rounded-[12px] border border-[var(--line)] bg-white"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2">
                <Button onClick={handleRaiseCreditNote} disabled={busy}>
                  <Check className="w-3.5 h-3.5" /> Issue credit note
                </Button>
              </div>
            </div>
          ) : (
            /* What's Owed + Record Payment */
            <div className="space-y-4 pt-1">
              <div className="rounded-[16px] border border-[var(--line)] bg-[var(--soft)]/45 p-4 grid md:grid-cols-[220px_1fr] gap-4 items-center">
                <div>
                  <h3 className="m-0 text-[14px] font-bold text-[var(--head)]">What&apos;s owed</h3>
                  <p className="m-0 mt-1 text-xs text-[var(--muted)]">
                    {balance <= 0
                      ? isCredited
                        ? 'Credited in full. Nothing to pay.'
                        : 'Paid in full.'
                      : isOverdue
                        ? 'Overdue. Chase it or record what has come in.'
                        : 'Record payments here as they arrive.'}
                  </p>
                </div>

                <div className="rounded-[12px] border border-[var(--line2)] bg-[var(--card)] divide-y divide-[var(--line2)] text-[12.5px]">
                  <div className="px-3.5 py-2 flex items-center justify-between">
                    <span className="text-[var(--muted)]">Invoice total</span>
                    <b className="num text-[var(--head)]">{formatGBP(invoice.total)}</b>
                  </div>
                  {paid > 0 && (
                    <div className="px-3.5 py-2 flex items-center justify-between">
                      <span className="text-[var(--muted)]">Paid to date</span>
                      <b className="num text-[var(--head)]">−{formatGBP(paid)}</b>
                    </div>
                  )}
                  {(invoice.creditNotes || []).map((cn) => (
                    <div key={cn.id} className="px-3.5 py-2 flex items-center justify-between">
                      <span className="text-[var(--muted)]">
                        Credit note {cn.creditNumber}
                        {cn.reason ? ` (${cn.reason})` : ''}
                      </span>
                      <b className="num text-[var(--head)]">−{formatGBP(cn.amount)}</b>
                    </div>
                  ))}
                  <div className="px-3.5 py-2.5 flex items-center justify-between bg-[var(--soft)]/50">
                    <span className="font-bold text-[var(--head)]">
                      {balance > 0 ? 'Left to pay' : 'Balance'}
                    </span>
                    <b
                      className={`num text-[14px] ${
                        balance === 0 ? 'text-[var(--limeInk)]' : 'text-[var(--head)]'
                      }`}
                    >
                      {formatGBP(balance)}
                    </b>
                  </div>
                </div>
              </div>

              {balance > 0 && (
                <div className="grid sm:grid-cols-4 gap-2.5 items-end text-xs">
                  <div className="space-y-1">
                    <label className="block font-bold text-[var(--head)]">Amount received (£)</label>
                    <input
                      type="number"
                      step="0.01"
                      value={payAmt}
                      onChange={(e) => setPayAmt(e.target.value)}
                      placeholder={balance.toFixed(2)}
                      className="w-full h-10 px-3 rounded-[12px] border border-[var(--line)] num"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="block font-bold text-[var(--head)]">Date received</label>
                    <input
                      type="date"
                      value={payDate}
                      onChange={(e) => setPayDate(e.target.value)}
                      className="w-full h-10 px-3 rounded-[12px] border border-[var(--line)]"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="block font-bold text-[var(--head)]">How it was paid</label>
                    <Dropdown
                      value={payMethod}
                      options={[
                        { value: 'Bank transfer', label: 'Bank transfer' },
                        { value: 'Card', label: 'Card' },
                        { value: 'Cheque', label: 'Cheque' },
                        { value: 'Cash', label: 'Cash' },
                      ]}
                      onChange={setPayMethod}
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="block font-bold text-[var(--head)]">Reference</label>
                    <input
                      value={payRef}
                      onChange={(e) => setPayRef(e.target.value)}
                      placeholder="Optional"
                      className="w-full h-10 px-3 rounded-[12px] border border-[var(--line)]"
                    />
                  </div>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[var(--line2)]">
                <div className="flex items-center gap-2">
                  <Button
                    variant="secondary"
                    onClick={() => {
                      setCnAmt(balance > 0 ? balance.toFixed(2) : invoice.total.toFixed(2));
                      setCnMode(true);
                    }}
                  >
                    <FileText className="w-3.5 h-3.5" /> Raise credit note
                  </Button>
                  {isPaid && (
                    <Button variant="secondary" onClick={handleMarkUnpaid} disabled={busy}>
                      Mark as unpaid
                    </Button>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  {balance > 0 && (
                    <>
                      <Button variant="secondary" onClick={handleChase} disabled={busy}>
                        <Mail className="w-3.5 h-3.5" /> Send reminder
                      </Button>
                      <Button onClick={handleRecordPayment} disabled={busy}>
                        <Check className="w-3.5 h-3.5" /> Record payment
                      </Button>
                    </>
                  )}
                  {balance === 0 && (
                    <Button onClick={() => handleSendInvoice(false)} disabled={busy}>
                      <Mail className="w-3.5 h-3.5" /> Resend invoice
                    </Button>
                  )}
                </div>
              </div>
            </div>
          )}
        </section>

        {/* Right Card: Attach documents */}
        <section className="ion-card p-5 space-y-3">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h3 className="m-0 text-[16px] font-bold text-[var(--head)]">Attach documents</h3>
              <p className="m-0 mt-0.5 text-xs text-[var(--muted)]">
                Sent when you {isDraft ? 'send' : 'resend'} the invoice. {selectedDocs.size} of {docs.length} selected, plus the invoice.
              </p>
            </div>
          </div>

          <div className="space-y-2">
            {/* Always attached Invoice PDF */}
            <div className="flex items-center gap-2.5 p-2.5 rounded-[12px] border border-[var(--limeLine)] bg-[var(--limeSoft)]/55">
              <input type="checkbox" checked disabled className="accent-[var(--lime)]" />
              <FileText className="w-4 h-4 text-[var(--limeInk)] shrink-0" />
              <div className="min-w-0 flex-1">
                <div className="text-xs font-bold text-[var(--head)] truncate">
                  Invoice {invoice.invoiceNumber}.pdf
                </div>
                <div className="text-[11px] text-[var(--muted)]">Always attached</div>
              </div>
              <button
                type="button"
                onClick={() => setPreviewOpen(true)}
                className="w-7 h-7 rounded-full hover:bg-white inline-flex items-center justify-center text-[var(--muted)] hover:text-[var(--head)] cursor-pointer"
                title="Preview invoice"
              >
                <Eye className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setPreviewOpen(true);
                  setTimeout(() => window.print(), 150);
                }}
                className="w-7 h-7 rounded-full hover:bg-white inline-flex items-center justify-center text-[var(--muted)] hover:text-[var(--head)] cursor-pointer"
                title="Download invoice"
              >
                <Download className="w-3.5 h-3.5" />
              </button>
            </div>

            {docs.map((d) => {
              const checked = selectedDocs.has(d.id);
              return (
                <label
                  key={d.id}
                  className={`flex items-center gap-2.5 p-2.5 rounded-[12px] border cursor-pointer transition-colors ${
                    checked
                      ? 'border-[var(--limeLine)] bg-[var(--limeSoft)]/35'
                      : 'border-[var(--line)] bg-[var(--card)] hover:bg-[var(--soft)]/50'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() =>
                      setSelectedDocs((prev) => {
                        const n = new Set(prev);
                        if (n.has(d.id)) n.delete(d.id);
                        else n.add(d.id);
                        return n;
                      })
                    }
                    className="accent-[var(--lime)]"
                  />
                  <FileText className="w-4 h-4 text-[var(--muted)] shrink-0" />
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-semibold text-[var(--head)] truncate">{d.filename}</div>
                    <div className="text-[11px] text-[var(--muted)]">{d.uploadedBy || 'Job attachment'}</div>
                  </div>
                </label>
              );
            })}
          </div>
        </section>
      </div>

      {/* Invoice Preview Modal */}
      <Modal
        open={previewOpen}
        title={`Invoice ${invoice.invoiceNumber}.pdf`}
        onClose={() => setPreviewOpen(false)}
      >
        <div className="space-y-4 text-xs">
          <div className="flex items-start justify-between border-b border-[var(--line2)] pb-3">
            <div>
              <div className="text-base font-extrabold text-[var(--head)]">ION Group FM</div>
              <div className="text-[var(--muted)]">Invoice {invoice.invoiceNumber}</div>
            </div>
            <div className="text-right">
              <div className="font-bold text-[var(--head)]">{invoice.client?.name}</div>
              <div className="text-[var(--muted)]">Job #{job.jobNumber} · {job.name}</div>
              <div className="text-[var(--muted)]">Due: {dmyShort(invoice.dueDate)}</div>
            </div>
          </div>

          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[var(--line2)] text-[var(--muted)]">
                <th className="py-1.5">Description</th>
                <th className="py-1.5 text-right">Qty</th>
                <th className="py-1.5 text-right">Unit</th>
                <th className="py-1.5 text-right">Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--line2)]">
              {lines.map((l) => (
                <tr key={l.id}>
                  <td className="py-2">{l.description}</td>
                  <td className="py-2 text-right num">{l.qty}</td>
                  <td className="py-2 text-right num">{formatGBP(l.unitPrice)}</td>
                  <td className="py-2 text-right font-bold num">{formatGBP(l.total)}</td>
                </tr>
              ))}
            </tbody>
          </table>

          <div className="border-t border-[var(--line)] pt-3 space-y-1 text-right num">
            <div>Net: {formatGBP(invoice.subtotal)}</div>
            <div>VAT: {formatGBP(invoice.vatAmount)}</div>
            <div className="text-sm font-extrabold text-[var(--head)]">Total: {formatGBP(invoice.total)}</div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setPreviewOpen(false)}>
              Close
            </Button>
            <Button onClick={() => window.print()}>
              <Download className="w-3.5 h-3.5" /> Print / Save PDF
            </Button>
          </div>
        </div>
      </Modal>
    </>
  );
}
