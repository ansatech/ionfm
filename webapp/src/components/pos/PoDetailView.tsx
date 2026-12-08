import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  Download,
  Eye,
  FileText,
  Plus,
  Smartphone,
  X,
} from 'lucide-react';
import { Button, Modal } from '../ui';
import { api } from '../../lib/api';
import { formatGBP } from '../../lib/constants';

export interface PoDetailRecord {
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
  notes?: string | null;
  queryReason?: string | null;
  createdAt: string;
  lines?: {
    id: number;
    description: string;
    code?: string | null;
    qty: number;
    receivedQty: number;
    unitCost: number;
  }[];
  supplierInvoices?: {
    id: number;
    invoiceNumber: string;
    supplierName: string;
    netAmount: number;
    vatAmount: number;
    totalAmount: number;
    total?: number;
    status: string;
    issuedAt: string;
  }[];
  job?: {
    id: number;
    jobNumber: number;
    name: string;
    client?: { name: string };
    site?: { name: string; postcode?: string | null };
  } | null;
}

interface PoDetailViewProps {
  po: PoDetailRecord;
  onBack: () => void;
  onReload: () => Promise<void> | void;
  onReceiveClick: (po: PoDetailRecord) => void;
  onQueryClick: (po: PoDetailRecord) => void;
  onLogInvoiceClick: (po: PoDetailRecord) => void;
  onPreviewDocClick: (po: PoDetailRecord) => void;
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

const STATUS_BADGE: Record<string, { label: string; dot: string; bg: string; ink: string }> = {
  RAISED: { label: 'Approved', dot: '#3D7CC0', bg: '#E3EEF8', ink: '#24527F' },
  APPROVED: { label: 'Approved', dot: '#3D7CC0', bg: '#E3EEF8', ink: '#24527F' },
  ORDERED: { label: 'Sent to supplier', dot: '#3D7CC0', bg: '#E3EEF8', ink: '#24527F' },
  PARTIAL: { label: 'Partially received', dot: '#7A62C2', bg: '#F0EBFA', ink: '#5A4596' },
  RECEIVED: { label: 'Received', dot: '#2E9A5B', bg: '#E3F4EA', ink: '#1C6B3D' },
  IN_QUERY: { label: 'In query', dot: '#D64545', bg: '#FCEBEA', ink: '#A92F2F' },
  CANCELLED: { label: 'Cancelled', dot: '#9AA19A', bg: '#EFF0EE', ink: '#4C514B' },
  INVOICED: { label: 'Received', dot: '#2E9A5B', bg: '#E3F4EA', ink: '#1C6B3D' },
};

export function PoDetailView({
  po,
  onBack,
  onReload,
  onReceiveClick,
  onQueryClick,
  onLogInvoiceClick,
  onPreviewDocClick,
}: PoDetailViewProps) {
  const [subTab, setSubTab] = useState<'order' | 'invoice'>('order');
  const [noteInput, setNoteInput] = useState('');
  const [savingNote, setSavingNote] = useState(false);

  const parsedNotes = (po.notes || '')
    .split('\n---\n')
    .map((s) => s.trim())
    .filter(Boolean);

  const lines =
    po.lines && po.lines.length > 0
      ? po.lines
      : [
          {
            id: 0,
            description: po.description,
            qty: po.qty,
            receivedQty: po.status === 'RECEIVED' ? po.qty : 0,
            unitCost: po.unitPrice,
          },
        ];

  const totalOrdered = lines.reduce((s, l) => s + (l.qty || 0), 0);
  const totalReceived = lines.reduce((s, l) => s + (l.receivedQty || 0), 0);
  const net = Number(po.total || 0);
  const vat = Number((net * 0.2).toFixed(2));
  const gross = Number((net + vat).toFixed(2));

  const isCollection = (po.deliveryType || '').toLowerCase() === 'collection';
  const isReceived = po.status === 'RECEIVED' || po.status === 'INVOICED';
  const isCancelled = po.status === 'CANCELLED';
  const linkedInv = po.supplierInvoices?.[0];
  const st =
    po.status === 'RAISED' && isCollection
      ? { label: 'Ready to collect', dot: '#2A9D8F', bg: '#E1F5F2', ink: '#17665D' }
      : STATUS_BADGE[po.status] || STATUS_BADGE.APPROVED;

  // Stepper states
  const stepRaised = true;
  const stepApproved = !isCancelled;
  const stepSentOrCollect = ['ORDERED', 'PARTIAL', 'RECEIVED', 'INVOICED'].includes(po.status) || isCollection;
  const stepReceived = isReceived;
  const stepInvLogged = Boolean(linkedInv);
  const stepInvApproved = Boolean(linkedInv && ['MATCHED', 'Approved', 'PAID', 'Paid'].includes(linkedInv.status));
  const stepPaid = Boolean(linkedInv && ['PAID', 'Paid'].includes(linkedInv.status));

  const steps = [
    { label: 'Raised', sub: `${dmyShort(po.createdAt)} · ${po.raisedBy.split(' ')[0]}`, done: stepRaised, active: false },
    { label: 'Approved', sub: 'Within limit', done: stepApproved, active: false },
    { label: isCollection ? 'Ready to collect' : 'Sent to supplier', sub: '', done: stepSentOrCollect, active: !stepSentOrCollect && !isCancelled },
    { label: 'Received', sub: isReceived ? dmyShort(po.createdAt) : '', done: stepReceived, active: stepSentOrCollect && !stepReceived },
    {
      label: 'Invoice logged',
      sub: linkedInv ? linkedInv.invoiceNumber : isReceived ? 'Awaiting invoice' : '',
      done: stepInvLogged,
      active: stepReceived && !stepInvLogged,
    },
    { label: 'Invoice approved', sub: '', done: stepInvApproved, active: stepInvLogged && !stepInvApproved },
    { label: 'Paid', sub: '', done: stepPaid, active: stepInvApproved && !stepPaid },
  ];

  async function handleAddNote() {
    const trimmed = noteInput.trim();
    if (!trimmed) return;
    setSavingNote(true);
    try {
      const nextNotes = po.notes ? `${trimmed}\n---\n${po.notes}` : trimmed;
      await api(`/purchase-orders/${po.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ notes: nextNotes }),
      });
      setNoteInput('');
      await onReload();
    } finally {
      setSavingNote(false);
    }
  }

  return (
    <div className="space-y-4">
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onBack}
            className="h-9 px-3.5 rounded-full bg-white border border-[var(--line)] text-xs font-bold text-[var(--head)] hover:bg-[var(--soft)] inline-flex items-center gap-1.5 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Purchase orders
          </button>
          <span className="h-9 px-3.5 rounded-full bg-[var(--limeSoft)] border border-[var(--limeLine)] text-xs font-bold text-[var(--head)] inline-flex items-center gap-1.5">
            <span className="px-1.5 py-0.5 rounded bg-white text-[10px] font-extrabold text-[var(--limeInk)]">PO</span>
            <span className="num">{po.poNumber}</span>
            <span className="font-medium text-[var(--muted)]">{po.supplier}</span>
            <button type="button" onClick={onBack} className="ml-1 text-[var(--muted)] hover:text-[var(--head)] cursor-pointer">
              <X className="w-3.5 h-3.5" />
            </button>
          </span>
        </div>

        <div className="flex items-center gap-2">
          <Button variant="secondary" onClick={onBack}>
            Cancel
          </Button>
          <Button variant="secondary" onClick={handleAddNote} disabled={savingNote || !noteInput.trim()}>
            <Check className="w-3.5 h-3.5" /> Save
          </Button>
          <Button
            onClick={async () => {
              if (noteInput.trim()) await handleAddNote();
              onBack();
            }}
          >
            Save and finish
          </Button>
        </div>
      </div>

      {/* Header Card */}
      <section className="ion-card p-5 pb-0 overflow-hidden">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="px-2 py-0.5 rounded-md bg-[var(--limeSoft)] text-[var(--limeInk)] font-bold text-[11px]">
                Purchase order
              </span>
              <span className="font-extrabold text-[var(--head)] num">{po.poNumber}</span>
              {po.job && (
                <Link
                  to={`/jobs/${po.job.jobNumber}`}
                  className="text-[var(--muted)] hover:text-[var(--head)] hover:underline font-semibold"
                >
                  Job <b className="num text-[var(--head)]">{po.job.jobNumber}</b>
                </Link>
              )}
              {po.raisedBy && !po.raisedBy.toLowerCase().includes('lorren') && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#F0EBFA] text-[#5A4596] text-[11px] font-bold">
                  <Smartphone className="w-3 h-3" /> Engineer app
                </span>
              )}
            </div>

            <h1 className="m-0 text-[22px] font-extrabold text-[var(--head)] tracking-[-0.3px]">
              {po.supplier}
            </h1>

            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[var(--muted)]">
              {po.job?.site?.name && (
                <span>
                  {[po.job.client?.name, po.job.site.name, po.job.site.postcode].filter(Boolean).join(', ')}
                </span>
              )}
              <span>
                Raised <b className="text-[var(--head)] num">{dmyShort(po.createdAt)}</b> by{' '}
                <b className="text-[var(--head)]">{po.raisedBy}</b>
              </span>
            </div>
          </div>

          {/* Right Status & Delivery Method Pill */}
          <div className="flex items-center gap-2">
            <div className="inline-flex items-center gap-3 h-10 px-4 rounded-full border border-[var(--line)] bg-[var(--soft)]/80 text-xs">
              <div className="inline-flex items-center gap-1.5">
                <span className="text-[var(--muted)] font-semibold">Status</span>
                <span
                  className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11.5px] font-bold"
                  style={{ backgroundColor: st.bg, color: st.ink }}
                >
                  <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: st.dot }} />
                  {st.label}
                </span>
              </div>
              <span className="w-px h-4 bg-[var(--line)]" />
              <div className="inline-flex items-center gap-1.5">
                <span className="text-[var(--muted)] font-semibold">Delivery method</span>
                <span
                  className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11.5px] font-bold ${
                    isCollection ? 'bg-[#FFF2DD] text-[#8A5208]' : 'bg-[#E3EEF8] text-[#24527F]'
                  }`}
                >
                  <span
                    className="w-1.5 h-1.5 rounded-full"
                    style={{ backgroundColor: isCollection ? '#E39B2D' : '#3D7CC0' }}
                  />
                  {isCollection ? 'Collection' : 'Delivery'}
                </span>
              </div>
            </div>

            {!isReceived && !isCancelled && (
              <button
                type="button"
                onClick={async () => {
                  await api(`/purchase-orders/${po.id}`, {
                    method: 'PATCH',
                    body: JSON.stringify({ status: 'CANCELLED' }),
                  });
                  await onReload();
                }}
                title="Cancel purchase order"
                className="w-10 h-10 rounded-full border border-[var(--line)] bg-[#FCEBEA] text-[#A92F2F] inline-flex items-center justify-center hover:brightness-95 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        {/* 7-Step Progress Bar */}
        <div className="mt-5 mb-4 px-2">
          <div className="grid grid-cols-7 gap-2 relative">
            <div className="absolute top-2.5 left-[7%] right-[7%] h-0.5 bg-[var(--line)] z-0" />
            {steps.map((s, idx) => (
              <div key={idx} className="flex flex-col items-center text-center relative z-10">
                <div
                  className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-bold border-2 ${
                    s.done
                      ? 'bg-[var(--lime)] border-[var(--lime)] text-white'
                      : s.active
                        ? 'bg-white border-[var(--lime)] text-[var(--limeInk)]'
                        : 'bg-white border-[var(--line)] text-[var(--muted)]'
                  }`}
                >
                  {s.done ? <Check className="w-3 h-3" /> : s.active ? <span className="w-2 h-2 rounded-full bg-[var(--lime)]" /> : null}
                </div>
                <div className={`mt-1.5 text-[11px] font-bold ${s.done || s.active ? 'text-[var(--head)]' : 'text-[var(--muted)]'}`}>
                  {s.label}
                </div>
                {s.sub && (
                  <div className={`text-[10px] ${s.active ? 'text-[var(--limeInk)] font-bold' : 'text-[var(--muted)]'}`}>
                    {s.sub}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>

        {/* Sub-tabs */}
        <div className="flex items-center gap-6 border-t border-[var(--line2)] pt-1">
          <button
            type="button"
            onClick={() => setSubTab('order')}
            className={`py-3 text-xs font-bold border-b-2 inline-flex items-center gap-1.5 cursor-pointer ${
              subTab === 'order'
                ? 'border-[var(--lime)] text-[var(--head)]'
                : 'border-transparent text-[var(--muted)] hover:text-[var(--head)]'
            }`}
          >
            <FileText className="w-3.5 h-3.5" /> Order
          </button>
          <button
            type="button"
            onClick={() => setSubTab('invoice')}
            className={`py-3 text-xs font-bold border-b-2 inline-flex items-center gap-1.5 cursor-pointer ${
              subTab === 'invoice'
                ? 'border-[var(--lime)] text-[var(--head)]'
                : 'border-transparent text-[var(--muted)] hover:text-[var(--head)]'
            }`}
          >
            <FileText className="w-3.5 h-3.5" /> Supplier invoice
            {linkedInv && (
              <span className="px-1.5 py-0.5 rounded bg-[var(--limeSoft)] text-[var(--limeInk)] text-[10px] num">
                {linkedInv.invoiceNumber}
              </span>
            )}
          </button>
        </div>
      </section>

      {subTab === 'order' ? (
        <>
        <div className="grid lg:grid-cols-[1.35fr_1fr] gap-4 items-stretch">
          {/* Left Column */}
          <div className="flex flex-col">
            {/* Items Card */}
            <section className="ion-card p-5 space-y-4 flex-1 flex flex-col justify-between">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <h2 className="m-0 text-[16px] font-bold text-[var(--head)]">Items</h2>
                  <p className="m-0 mt-0.5 text-xs text-[var(--muted)]">
                    {lines.length} line{lines.length === 1 ? '' : 's'}, {totalReceived} of {totalOrdered} received
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  {!isReceived && !isCancelled && (
                    <Button onClick={() => onReceiveClick(po)}>
                      <Check className="w-3.5 h-3.5" /> Receive goods
                    </Button>
                  )}
                  <Button variant="secondary" onClick={() => onQueryClick(po)}>
                    <AlertTriangle className="w-3.5 h-3.5" /> Query
                  </Button>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead className="border-b border-[var(--line2)] text-[var(--muted)] text-[11px]">
                    <tr>
                      <th className="py-2 pr-3">Item</th>
                      <th className="py-2 px-3 text-center">Ordered</th>
                      <th className="py-2 px-3 text-center">Received</th>
                      <th className="py-2 px-3 text-right">Unit cost</th>
                      <th className="py-2 pl-3 text-right">Net</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--line2)]">
                    {lines.map((l) => (
                      <tr key={l.id}>
                        <td className="py-3 pr-3 font-medium text-[var(--head)]">{l.description}</td>
                        <td className="py-3 px-3 text-center num">{l.qty}</td>
                        <td className="py-3 px-3 text-center num">{l.receivedQty}</td>
                        <td className="py-3 px-3 text-right num">{formatGBP(l.unitCost)}</td>
                        <td className="py-3 pl-3 text-right font-bold num">{formatGBP(l.qty * l.unitCost)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="flex justify-end">
                <div className="w-72 rounded-[14px] border border-[var(--line)] bg-[var(--soft)]/50 divide-y divide-[var(--line2)] text-xs">
                  <div className="px-4 py-2 flex items-center justify-between">
                    <span className="text-[var(--muted)]">Net</span>
                    <b className="num text-[var(--head)]">{formatGBP(net)}</b>
                  </div>
                  <div className="px-4 py-2 flex items-center justify-between">
                    <span className="text-[var(--muted)]">VAT at 20%</span>
                    <b className="num text-[var(--head)]">{formatGBP(vat)}</b>
                  </div>
                  <div className="px-4 py-2.5 flex items-center justify-between bg-[var(--soft)] font-bold">
                    <span className="text-[var(--head)]">Total</span>
                    <b className="num text-[14px] text-[var(--head)]">{formatGBP(gross)}</b>
                  </div>
                </div>
              </div>
            </section>
          </div>

          {/* Right Column */}
          <div className="space-y-4">
            {/* Document */}
            <section className="ion-card p-5 space-y-3">
              <h3 className="m-0 text-[15px] font-bold text-[var(--head)]">Document</h3>
              <div className="flex items-center justify-between gap-2 p-3 rounded-[14px] border border-[var(--line)] bg-[var(--soft)]/45">
                <div className="flex items-center gap-2.5 min-w-0">
                  <FileText className="w-4 h-4 text-[var(--muted)] shrink-0" />
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-[var(--head)] truncate num">{po.poNumber}.pdf</div>
                    <div className="text-[11px] text-[var(--muted)]">Purchase order</div>
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <Button variant="secondary" onClick={() => onPreviewDocClick(po)}>
                    <Eye className="w-3.5 h-3.5" /> Preview
                  </Button>
                  <button
                    type="button"
                    onClick={() => onPreviewDocClick(po)}
                    className="w-8 h-8 rounded-full hover:bg-white inline-flex items-center justify-center text-[var(--muted)] hover:text-[var(--head)] cursor-pointer"
                    title="Download"
                  >
                    <Download className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </section>

            {/* Collection / Delivery */}
            <section className="ion-card p-5 space-y-3 text-xs">
              <h3 className="m-0 text-[15px] font-bold text-[var(--head)]">
                {isCollection ? 'Collection' : 'Delivery'}
              </h3>
              <div>
                <div className="text-[var(--muted)]">{isCollection ? 'Collect from' : 'Deliver to'}</div>
                <div className="font-bold text-[var(--head)] mt-0.5">
                  {po.job?.site?.name
                    ? [po.job.site.name, po.job.site.postcode].filter(Boolean).join(', ')
                    : po.supplier}
                </div>
              </div>
              {isReceived && (
                <div>
                  <div className="text-[var(--muted)]">Received</div>
                  <div className="font-bold text-[var(--head)] mt-0.5">
                    {dmyShort(po.createdAt)}, {isCollection ? 'collected from the branch' : 'delivered'} by {po.raisedBy}
                  </div>
                  {po.raisedBy && !po.raisedBy.toLowerCase().includes('lorren') && (
                    <div className="text-[11px] text-[var(--muted)] mt-0.5">Marked in the engineer app</div>
                  )}
                </div>
              )}
            </section>

            {/* Supplier Invoice */}
            <section className="ion-card p-5 space-y-3 text-xs">
              <h3 className="m-0 text-[15px] font-bold text-[var(--head)]">Supplier invoice</h3>
              {linkedInv ? (
                <div className="flex items-center justify-between gap-2 p-3 rounded-[14px] border border-[var(--limeLine)] bg-[var(--limeSoft)]/45">
                  <div>
                    <div className="font-bold text-[var(--head)] num">{linkedInv.invoiceNumber}</div>
                    <div className="text-[11px] text-[var(--muted)]">
                      {formatGBP(linkedInv.totalAmount ?? linkedInv.total ?? 0)} · {linkedInv.status}
                    </div>
                  </div>
                  <Button variant="secondary" onClick={() => setSubTab('invoice')}>
                    Open
                  </Button>
                </div>
              ) : (
                <div className="flex items-center gap-3">
                  <Button variant="secondary" onClick={() => onLogInvoiceClick(po)}>
                    <FileText className="w-3.5 h-3.5" /> Log invoice
                  </Button>
                  <span className="text-[var(--muted)]">
                    {isReceived ? 'Received, and no invoice has been logged yet.' : 'Not due until received.'}
                  </span>
                </div>
              )}
            </section>
          </div>
        </div>
        {/* Bottom Row: Internal notes + Activity */}
        <div className="grid lg:grid-cols-2 gap-4 items-start">
          <section className="ion-card p-5 space-y-3">
            <div>
              <h3 className="m-0 text-[16px] font-bold text-[var(--head)]">Internal notes</h3>
              <p className="m-0 mt-0.5 text-xs text-[var(--muted)]">Office only. Never sent to the supplier.</p>
            </div>
            <textarea
              rows={3}
              value={noteInput}
              onChange={(e) => setNoteInput(e.target.value)}
              placeholder="Who you spoke to, what was agreed, expected dates"
              className="w-full p-3 rounded-[12px] border border-[var(--line)] text-xs focus:outline-none focus:border-[var(--lime)]"
            />
            <div className="flex justify-end">
              <Button onClick={handleAddNote} disabled={savingNote || !noteInput.trim()}>
                Add note
              </Button>
            </div>
            {parsedNotes.length === 0 ? (
              <div className="text-xs text-[var(--muted)]">No notes yet.</div>
            ) : (
              <div className="space-y-2 pt-1 border-t border-[var(--line2)]">
                {parsedNotes.map((n, idx) => (
                  <div key={idx} className="text-xs text-[var(--head)] bg-[var(--soft)]/60 rounded-[10px] px-3 py-2">
                    {n}
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="ion-card p-5 space-y-3">
            <div>
              <h3 className="m-0 text-[16px] font-bold text-[var(--head)]">Activity</h3>
              <p className="m-0 mt-0.5 text-xs text-[var(--muted)]">Everything done on this order, newest first.</p>
            </div>
            <div className="space-y-3 text-xs">
              {linkedInv && (
                <div className="flex items-start gap-2.5">
                  <span className="w-2 h-2 rounded-full bg-[var(--lime)] mt-1.5 shrink-0" />
                  <div>
                    <div className="font-semibold text-[var(--head)]">
                      Supplier invoice {linkedInv.invoiceNumber} logged ({formatGBP(linkedInv.totalAmount ?? linkedInv.total ?? 0)})
                    </div>
                    <div className="text-[11px] text-[var(--muted)] num">{dmyShort(linkedInv.issuedAt)}</div>
                  </div>
                </div>
              )}
              {po.queryReason && (
                <div className="flex items-start gap-2.5">
                  <span className="w-2 h-2 rounded-full bg-[var(--red)] mt-1.5 shrink-0" />
                  <div>
                    <div className="font-semibold text-[var(--head)]">
                      {po.poNumber} put in query: {po.queryReason}
                    </div>
                    <div className="text-[11px] text-[var(--muted)]">{po.raisedBy}</div>
                  </div>
                </div>
              )}
              {isReceived && (
                <div className="flex items-start gap-2.5">
                  <span className="w-2 h-2 rounded-full bg-[var(--lime)] mt-1.5 shrink-0" />
                  <div>
                    <div className="font-semibold text-[var(--head)]">
                      {po.poNumber} received in full by {po.raisedBy}. {lines[0] ? `${lines[0].qty} × ${lines[0].description}` : ''}
                    </div>
                    <div className="text-[11px] text-[var(--muted)] num">
                      {dmyShort(po.createdAt)}, {po.raisedBy}
                    </div>
                  </div>
                </div>
              )}
              <div className="flex items-start gap-2.5">
                <span className="w-2 h-2 rounded-full bg-[var(--lime)] mt-1.5 shrink-0" />
                <div>
                  <div className="font-semibold text-[var(--head)]">
                    Raised {po.poNumber} with {po.supplier}, {lines.length} item{lines.length === 1 ? '' : 's'}
                  </div>
                  <div className="text-[11px] text-[var(--muted)] num">
                    {dmyShort(po.createdAt)}, {po.raisedBy}
                  </div>
                </div>
              </div>
            </div>
          </section>
        </div>
        </>
      ) : (
        /* Supplier Invoice Sub-tab */
        <section className="ion-card p-6 space-y-4 text-xs">
          {linkedInv ? (
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="m-0 text-[18px] font-bold text-[var(--head)] num">
                  Supplier invoice {linkedInv.invoiceNumber}
                </h2>
                <p className="m-0 mt-1 text-[var(--muted)]">
                  {linkedInv.supplierName} · Issued {dmyShort(linkedInv.issuedAt)} · Total{' '}
                  <b className="text-[var(--head)] num">
                    {formatGBP(linkedInv.totalAmount ?? linkedInv.total ?? 0)}
                  </b>{' '}
                  · Status <b className="text-[var(--head)]">{linkedInv.status}</b>
                </p>
              </div>
              <div className="flex items-center gap-2">
                {!['Approved', 'MATCHED', 'Paid', 'PAID'].includes(linkedInv.status) && (
                  <Button
                    onClick={async () => {
                      await api(`/purchase-orders/supplier-invoices/${linkedInv.id}`, {
                        method: 'PATCH',
                        body: JSON.stringify({ status: 'Approved' }),
                      });
                      await onReload();
                    }}
                  >
                    <Check className="w-3.5 h-3.5" /> Approve to pay
                  </Button>
                )}
                {!['Paid', 'PAID'].includes(linkedInv.status) && (
                  <Button
                    variant="secondary"
                    onClick={async () => {
                      await api(`/purchase-orders/supplier-invoices/${linkedInv.id}`, {
                        method: 'PATCH',
                        body: JSON.stringify({ status: 'Paid' }),
                      });
                      await onReload();
                    }}
                  >
                    Mark paid
                  </Button>
                )}
              </div>
            </div>
          ) : (
            <div className="py-10 flex flex-col items-center justify-center text-center space-y-2.5">
              <FileText className="w-6 h-6 text-[var(--muted)]" />
              <h2 className="m-0 text-[15px] font-bold text-[var(--head)]">No supplier invoice logged yet</h2>
              <p className="m-0 text-xs text-[var(--muted)]">
                {isReceived
                  ? 'The goods are in. Log the invoice when it arrives.'
                  : 'Once the goods arrive, log the invoice here.'}
              </p>
              <div className="pt-1">
                <Button onClick={() => onLogInvoiceClick(po)}>
                  <FileText className="w-3.5 h-3.5" /> Log invoice
                </Button>
              </div>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
