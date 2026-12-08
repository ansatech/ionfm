import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Download, Mail } from 'lucide-react';
import { Layout } from '../components/Layout';
import { AlertBanner, Button, EmptyState, Modal, SearchInput } from '../components/ui';
import { api } from '../lib/api';
import { formatDateShort, formatGBP } from '../lib/constants';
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
  chasedAt?: string | null;
  createdAt: string;
  client: { id: number; name: string; invoiceEmail?: string | null };
  job?: { id: number; jobNumber: number; name: string } | null;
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

const INV_TABS = ['ALL', 'DRAFT', 'SENT', 'PARTIAL', 'PAID', 'OVERDUE', 'CREDITED', 'CREDIT_NOTES'] as const;

export function InvoicesPage() {
  const [invoices, setInvoices] = useState<InvoiceRow[]>([]);
  const [creditNotes, setCreditNotes] = useState<CreditNoteRow[]>([]);
  const [status, setStatus] = useState('ALL');
  const [q, setQ] = useState('');
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [banner, setBanner] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Payment & Credit modals
  const [payInv, setPayInv] = useState<InvoiceRow | null>(null);
  const [payAmt, setPayAmt] = useState('0');
  const [cnInv, setCnInv] = useState<InvoiceRow | null>(null);
  const [cnAmt, setCnAmt] = useState('0');
  const [cnReason, setCnReason] = useState('');

  async function load() {
    const qs = new URLSearchParams();
    if (status !== 'ALL' && status !== 'CREDIT_NOTES') qs.set('status', status);
    if (q.trim()) qs.set('q', q.trim());
    const [invRes, cnRes] = await Promise.all([
      api<{ items: InvoiceRow[] }>(`/invoices?${qs.toString()}`),
      api<CreditNoteRow[]>('/invoices/credit-notes').catch(() => []),
    ]);
    setInvoices(invRes.items || []);
    setCreditNotes(cnRes || []);
  }

  useEffect(() => {
    load();
  }, [status]);

  async function chaseSelected() {
    if (selected.size === 0) return;
    const res = await api<{ chased: number }>('/invoices/bulk-chase', {
      method: 'POST',
      body: JSON.stringify({ invoiceIds: Array.from(selected) }),
    });
    setSelected(new Set());
    setBanner({ type: 'ok', text: `Chased ${res.chased} invoice(s)` });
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

  const totals = invoices.reduce(
    (acc, inv) => {
      acc.sub += inv.subtotal || 0;
      acc.vat += inv.vatAmount || 0;
      acc.tot += inv.total || 0;
      const paid = inv.status === 'PAID' ? inv.total : inv.paidAmount || 0;
      acc.paid += paid;
      acc.bal += Math.max(0, (inv.total || 0) - paid);
      return acc;
    },
    { sub: 0, vat: 0, tot: 0, paid: 0, bal: 0 },
  );

  return (
    <Layout title="Invoices">
      <div className="space-y-4">
        {banner && <AlertBanner type={banner.type} text={banner.text} />}

        <section className="attn">
          <div className="att cursor-default">
            <span className="bar" />
            <span className="n num">{formatGBP(totals.tot)}</span>
            <span className="l">
              Total shown
              <small>{invoices.length} invoices</small>
            </span>
          </div>
          <div className="att amber cursor-default">
            <span className="bar" />
            <span className="n num">{formatGBP(totals.bal)}</span>
            <span className="l">
              Outstanding
              <small>Unpaid balance</small>
            </span>
          </div>
          <div className="ml-auto flex items-center gap-2">
            {selected.size > 0 && (
              <Button onClick={chaseSelected} className="h-12 px-[22px]">
                <Mail className="w-4 h-4" /> Chase selected ({selected.size})
              </Button>
            )}
          </div>
        </section>

        <section className="ion-card overflow-hidden">
          <div className="ion-tabs">
            {INV_TABS.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setStatus(s)}
                className={`ion-tab ${status === s ? 'on' : ''}`}
              >
                {s === 'CREDIT_NOTES' ? `Credit notes (${creditNotes.length})` : s}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2.5 px-5 py-3.5 border-b border-[var(--line2)]">
            <SearchInput value={q} onChange={setQ} placeholder="Search invoice#, client..." className="w-64" />
            <div className="flex flex-wrap items-center gap-2">
              <Button variant="secondary" onClick={load}>
                Search
              </Button>
              <Button
                variant="secondary"
                onClick={() => {
                  const list = selected.size > 0 ? invoices.filter((i) => selected.has(i.id)) : invoices;
                  exportToCsv(
                    `ionfm-invoices-${new Date().toISOString().slice(0, 10)}.csv`,
                    ['Invoice #', 'Client', 'Status', 'Subtotal', 'VAT', 'Total', 'Paid'],
                    list.map((i) => [
                      i.invoiceNumber,
                      i.client.name,
                      i.status,
                      i.subtotal.toFixed(2),
                      i.vatAmount.toFixed(2),
                      i.total.toFixed(2),
                      (i.paidAmount || 0).toFixed(2),
                    ]),
                  );
                }}
              >
                <Download className="w-3.5 h-3.5" /> Export
              </Button>
            </div>
          </div>

        {status === 'CREDIT_NOTES' ? (
          <div className="overflow-x-auto">
            {creditNotes.length === 0 ? (
              <EmptyState message="No credit notes issued yet" />
            ) : (
              <table className="w-full text-left text-xs">
                <thead className="bg-[var(--soft)] text-[var(--muted)] border-b border-[var(--line2)]">
                  <tr>
                    <th className="px-4 py-2.5">Credit #</th>
                    <th className="px-4 py-2.5">Invoice & Client</th>
                    <th className="px-4 py-2.5">Reason</th>
                    <th className="px-4 py-2.5 text-right">Amount</th>
                    <th className="px-4 py-2.5">Issued</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--line2)]">
                  {creditNotes.map((cn) => (
                    <tr key={cn.id}>
                      <td className="px-4 py-2.5 font-bold text-[var(--head)]">{cn.creditNumber}</td>
                      <td className="px-4 py-2.5">
                        {cn.invoice.invoiceNumber} · {cn.invoice.client.name}
                      </td>
                      <td className="px-4 py-2.5 text-[var(--muted)]">{cn.reason || '—'}</td>
                      <td className="px-4 py-2.5 text-right font-bold num">{formatGBP(cn.amount)}</td>
                      <td className="px-4 py-2.5 text-[var(--muted)]">{formatDateShort(cn.createdAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            {invoices.length === 0 ? (
              <EmptyState message="No invoices found" />
            ) : (
              <table className="w-full text-left text-xs">
                <thead className="bg-[var(--soft)] text-[var(--muted)] border-b border-[var(--line2)]">
                  <tr>
                    <th className="px-3 py-2.5 w-8">
                      <input
                        type="checkbox"
                        checked={selected.size === invoices.length && invoices.length > 0}
                        onChange={() =>
                          setSelected(selected.size === invoices.length ? new Set() : new Set(invoices.map((i) => i.id)))
                        }
                        className="accent-[var(--lime)]"
                      />
                    </th>
                    <th className="px-3 py-2.5">Invoice #</th>
                    <th className="px-3 py-2.5">Client & Job</th>
                    <th className="px-3 py-2.5">Status</th>
                    <th className="px-3 py-2.5 text-right">Subtotal</th>
                    <th className="px-3 py-2.5 text-right">VAT</th>
                    <th className="px-3 py-2.5 text-right">Total</th>
                    <th className="px-3 py-2.5 text-right">Balance</th>
                    <th className="px-3 py-2.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--line2)]">
                  {invoices.map((inv) => {
                    const paid = inv.status === 'PAID' ? inv.total : inv.paidAmount || 0;
                    const balance = Math.max(0, inv.total - paid);
                    return (
                      <tr key={inv.id} className="hover:bg-[var(--soft)]/60">
                        <td className="px-3 py-2.5">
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
                            className="accent-[var(--lime)]"
                          />
                        </td>
                        <td className="px-3 py-2.5 font-bold text-[var(--head)]">
                          <div>{inv.invoiceNumber}</div>
                          <div className="text-[10px] font-normal text-[var(--muted)]">
                            {formatDateShort(inv.createdAt)}
                            {inv.chasedAt ? ` · Chased ${formatDateShort(inv.chasedAt)}` : ''}
                          </div>
                        </td>
                        <td className="px-3 py-2.5">
                          <div className="font-semibold text-[var(--head)]">{inv.client.name}</div>
                          {inv.job && (
                            <Link to={`/jobs/${inv.job.jobNumber}`} className="text-[11px] text-[var(--limeInk)] hover:underline">
                              Job #{inv.job.jobNumber}
                            </Link>
                          )}
                        </td>
                        <td className="px-3 py-2.5 font-semibold">{inv.status}</td>
                        <td className="px-3 py-2.5 text-right num">{formatGBP(inv.subtotal)}</td>
                        <td className="px-3 py-2.5 text-right num">{formatGBP(inv.vatAmount)}</td>
                        <td className="px-3 py-2.5 text-right font-bold num">{formatGBP(inv.total)}</td>
                        <td className="px-3 py-2.5 text-right font-bold num">{formatGBP(balance)}</td>
                        <td className="px-3 py-2.5 text-right">
                          <div className="inline-flex gap-1.5">
                            {inv.status === 'DRAFT' && (
                              <Button
                                variant="secondary"
                                onClick={async () => {
                                  await api(`/invoices/${inv.id}`, {
                                    method: 'PATCH',
                                    body: JSON.stringify({ status: 'SENT' }),
                                  });
                                  load();
                                }}
                              >
                                Send
                              </Button>
                            )}
                            {inv.status !== 'PAID' && inv.status !== 'CREDITED' && (
                              <>
                                <Button
                                  variant="secondary"
                                  onClick={() => {
                                    setPayInv(inv);
                                    setPayAmt(String(inv.total));
                                  }}
                                >
                                  Payment
                                </Button>
                                <Button
                                  variant="secondary"
                                  onClick={() => {
                                    setCnInv(inv);
                                    setCnAmt(String(balance));
                                  }}
                                >
                                  Credit
                                </Button>
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
                <tfoot className="bg-[var(--soft)] border-t border-[var(--line)]">
                  <tr>
                    <td colSpan={4} className="px-3 py-2.5 font-bold text-[var(--head)]">
                      {invoices.length} invoices
                    </td>
                    <td className="px-3 py-2.5 text-right font-bold num">{formatGBP(totals.sub)}</td>
                    <td className="px-3 py-2.5 text-right font-bold num">{formatGBP(totals.vat)}</td>
                    <td className="px-3 py-2.5 text-right font-extrabold num">{formatGBP(totals.tot)}</td>
                    <td className="px-3 py-2.5 text-right font-extrabold num">{formatGBP(totals.bal)}</td>
                    <td />
                  </tr>
                </tfoot>
              </table>
            )}
          </div>
        )}
        </section>
      </div>

      {/* Record Payment Modal */}
      <Modal open={Boolean(payInv)} title={`Record Payment · ${payInv?.invoiceNumber || ''}`} onClose={() => setPayInv(null)}>
        <form onSubmit={submitPayment} className="space-y-3 text-xs">
          <div>
            <label className="block font-semibold mb-1">Total Paid to Date (£) (Total: {formatGBP(payInv?.total || 0)})</label>
            <input
              type="number"
              step="0.01"
              required
              value={payAmt}
              onChange={(e) => setPayAmt(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-[var(--line)]"
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => setPayInv(null)}>
              Cancel
            </Button>
            <Button type="submit">Save Payment</Button>
          </div>
        </form>
      </Modal>

      {/* Credit Note Modal */}
      <Modal open={Boolean(cnInv)} title={`Raise Credit Note · ${cnInv?.invoiceNumber || ''}`} onClose={() => setCnInv(null)}>
        <form onSubmit={submitCreditNote} className="space-y-3 text-xs">
          <div>
            <label className="block font-semibold mb-1">Credit Amount (£)</label>
            <input
              type="number"
              step="0.01"
              required
              value={cnAmt}
              onChange={(e) => setCnAmt(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-[var(--line)]"
            />
          </div>
          <div>
            <label className="block font-semibold mb-1">Reason</label>
            <input
              value={cnReason}
              onChange={(e) => setCnReason(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-[var(--line)]"
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => setCnInv(null)}>
              Cancel
            </Button>
            <Button type="submit">Issue Credit Note</Button>
          </div>
        </form>
      </Modal>
    </Layout>
  );
}
