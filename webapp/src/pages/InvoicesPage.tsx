import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { FilePlus2, Plus } from 'lucide-react';
import { Layout } from '../components/Layout';
import { AlertBanner, Button, EmptyState, Modal, SearchInput } from '../components/ui';
import { api } from '../lib/api';
import { formatDateShort, formatGBP } from '../lib/constants';

interface InvoiceRow {
  id: number;
  invoiceNumber: string;
  status: string;
  subtotal: number;
  vatAmount: number;
  total: number;
  dueDate?: string | null;
  paidAt?: string | null;
  createdAt: string;
  client: { id: number; name: string };
  job?: { id: number; jobNumber: number; name: string } | null;
}

interface InvoiceResponse {
  items: InvoiceRow[];
  summary: {
    totalCount: number;
    totalInvoiced: number;
    totalPaid: number;
    totalOutstanding: number;
  };
}

interface JobOption {
  id: number;
  jobNumber: number;
  name: string;
  status: string;
  value: number;
  client: { name: string };
}

const INV_STATUSES = ['ALL', 'DRAFT', 'SENT', 'PAID', 'VOID'] as const;

export function InvoicesPage() {
  const [data, setData] = useState<InvoiceResponse | null>(null);
  const [jobs, setJobs] = useState<JobOption[]>([]);
  const [clients, setClients] = useState<{ id: number; name: string }[]>([]);
  const [status, setStatus] = useState('ALL');
  const [q, setQ] = useState('');
  const [loading, setLoading] = useState(true);
  const [banner, setBanner] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const [fromJobOpen, setFromJobOpen] = useState(false);
  const [selectedJobId, setSelectedJobId] = useState('');
  const [manualOpen, setManualOpen] = useState(false);
  const [clientId, setClientId] = useState('');
  const [desc, setDesc] = useState('');
  const [amount, setAmount] = useState('0');
  const [busy, setBusy] = useState(false);

  async function load(nextStatus = status, nextQ = q) {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (nextStatus !== 'ALL') params.set('status', nextStatus);
      if (nextQ.trim()) params.set('q', nextQ.trim());
      const [invRes, jRes, cRes] = await Promise.all([
        api<InvoiceResponse>(`/invoices?${params.toString()}`),
        api<{ items: JobOption[] }>('/jobs?status=ALL'),
        api<{ id: number; name: string }[]>('/clients'),
      ]);
      setData(invRes);
      setJobs(
        (jRes.items || []).filter((j) => ['COMPLETED', 'REQINV'].includes(j.status)),
      );
      setClients(cRes);
    } catch (err) {
      setBanner({ type: 'err', text: err instanceof Error ? err.message : 'Failed to load invoices' });
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load(status, q);
  }, [status]);

  async function raiseFromJob(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedJobId) return;
    setBusy(true);
    setBanner(null);
    try {
      const inv = await api<{ invoiceNumber: string }>(`/invoices/from-job/${selectedJobId}`, {
        method: 'POST',
      });
      setFromJobOpen(false);
      setSelectedJobId('');
      setBanner({ type: 'ok', text: `Raised invoice ${inv.invoiceNumber}` });
      await load();
    } catch (err) {
      setBanner({ type: 'err', text: err instanceof Error ? err.message : 'Failed to raise invoice' });
    } finally {
      setBusy(false);
    }
  }

  async function createManual(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setBanner(null);
    try {
      await api('/invoices', {
        method: 'POST',
        body: JSON.stringify({
          clientId: Number(clientId),
          lines: [{ description: desc, qty: 1, unitPrice: Number(amount) || 0 }],
        }),
      });
      setManualOpen(false);
      setDesc('');
      setAmount('0');
      setBanner({ type: 'ok', text: 'Manual invoice created' });
      await load();
    } catch (err) {
      setBanner({ type: 'err', text: err instanceof Error ? err.message : 'Failed to create invoice' });
    } finally {
      setBusy(false);
    }
  }

  async function setInvStatus(inv: InvoiceRow, nextStatus: string) {
    await api(`/invoices/${inv.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ status: nextStatus }),
    });
    setBanner({ type: 'ok', text: `${inv.invoiceNumber} marked ${nextStatus}` });
    await load();
  }

  const items = data?.items || [];
  const summary = data?.summary;

  return (
    <Layout title="Invoices">
      <div className="space-y-4">
        {banner && <AlertBanner type={banner.type} text={banner.text} />}

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="bg-white rounded-xl border border-[var(--line)] p-4">
            <div className="text-[11px] font-semibold uppercase text-[var(--muted)]">Invoices</div>
            <div className="text-xl font-bold text-[var(--head)] mt-1">{summary?.totalCount ?? 0}</div>
          </div>
          <div className="bg-white rounded-xl border border-[var(--line)] p-4">
            <div className="text-[11px] font-semibold uppercase text-[var(--muted)]">Total Invoiced</div>
            <div className="text-xl font-bold text-[var(--head)] mt-1">
              {formatGBP(summary?.totalInvoiced ?? 0)}
            </div>
          </div>
          <div className="bg-white rounded-xl border border-[var(--line)] p-4">
            <div className="text-[11px] font-semibold uppercase text-[var(--muted)]">Paid</div>
            <div className="text-xl font-bold text-[#1C6B3D] mt-1">
              {formatGBP(summary?.totalPaid ?? 0)}
            </div>
          </div>
          <div className="bg-white rounded-xl border border-[var(--line)] p-4">
            <div className="text-[11px] font-semibold uppercase text-[var(--muted)]">Outstanding</div>
            <div className="text-xl font-bold text-[#8A5208] mt-1">
              {formatGBP(summary?.totalOutstanding ?? 0)}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {INV_STATUSES.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setStatus(s)}
                className={`px-3 py-1.5 rounded-full text-xs font-semibold border ${
                  status === s
                    ? 'bg-[var(--limeSoft)] border-[var(--lime)] text-[var(--limeInk)]'
                    : 'bg-white border-[var(--line)] text-[var(--ink)]'
                }`}
              >
                {s}
              </button>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <SearchInput value={q} onChange={setQ} placeholder="Search ION# or client..." />
            <Button variant="secondary" onClick={() => setFromJobOpen(true)}>
              <FilePlus2 className="w-3.5 h-3.5" />
              <span>Raise from Job</span>
            </Button>
            <Button onClick={() => setManualOpen(true)}>
              <Plus className="w-3.5 h-3.5" />
              <span>Manual Invoice</span>
            </Button>
          </div>
        </div>

        <div className="bg-white rounded-xl border border-[var(--line)] overflow-hidden">
          {loading ? (
            <div className="p-8 text-center text-xs text-[var(--muted)]">Loading invoices...</div>
          ) : items.length === 0 ? (
            <EmptyState
              message="No invoices yet"
              sub="Raise an invoice from any Completed or Requires Invoice job."
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[var(--soft)] text-[var(--muted)] uppercase text-[11px] border-b border-[var(--line2)]">
                  <tr>
                    <th className="px-4 py-3">Invoice #</th>
                    <th className="px-4 py-3">Client / Job</th>
                    <th className="px-4 py-3 text-right">Subtotal</th>
                    <th className="px-4 py-3 text-right">VAT (20%)</th>
                    <th className="px-4 py-3 text-right">Total</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--line2)]">
                  {items.map((inv) => (
                    <tr key={inv.id} className="hover:bg-[var(--soft)]/60">
                      <td className="px-4 py-3 font-bold text-[var(--head)]">
                        <div>{inv.invoiceNumber}</div>
                        <div className="text-[10px] font-normal text-[var(--muted)]">
                          {formatDateShort(inv.createdAt)}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-semibold text-[var(--head)]">{inv.client.name}</div>
                        {inv.job ? (
                          <Link
                            to={`/jobs/${inv.job.id}`}
                            className="text-[11px] text-[var(--limeInk)] hover:underline"
                          >
                            Job #{inv.job.jobNumber} · {inv.job.name}
                          </Link>
                        ) : null}
                      </td>
                      <td className="px-4 py-3 text-right">{formatGBP(inv.subtotal)}</td>
                      <td className="px-4 py-3 text-right text-[var(--muted)]">{formatGBP(inv.vatAmount)}</td>
                      <td className="px-4 py-3 text-right font-bold text-[var(--head)]">
                        {formatGBP(inv.total)}
                      </td>
                      <td className="px-4 py-3">
                        <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-[var(--soft)] text-[var(--head)]">
                          {inv.status}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          {inv.status === 'DRAFT' && (
                            <Button variant="secondary" onClick={() => setInvStatus(inv, 'SENT')}>
                              Mark Sent
                            </Button>
                          )}
                          {(inv.status === 'DRAFT' || inv.status === 'SENT') && (
                            <Button onClick={() => setInvStatus(inv, 'PAID')}>Mark Paid</Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      <Modal open={fromJobOpen} title="Raise Invoice from Completed Job" onClose={() => setFromJobOpen(false)}>
        <form onSubmit={raiseFromJob} className="space-y-3 text-xs">
          <div>
            <label className="block font-semibold text-[var(--head)] mb-1">Select Job</label>
            <select
              required
              value={selectedJobId}
              onChange={(e) => setSelectedJobId(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-[var(--line)] bg-white"
            >
              <option value="">Choose completed job...</option>
              {jobs.map((j) => (
                <option key={j.id} value={j.id}>
                  #{j.jobNumber} · {j.name} ({j.client.name}) — {formatGBP(j.value)}
                </option>
              ))}
            </select>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setFromJobOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={busy}>
              {busy ? 'Generating...' : 'Generate ION Invoice'}
            </Button>
          </div>
        </form>
      </Modal>

      <Modal open={manualOpen} title="New Manual Invoice" onClose={() => setManualOpen(false)}>
        <form onSubmit={createManual} className="space-y-3 text-xs">
          <div>
            <label className="block font-semibold text-[var(--head)] mb-1">Client</label>
            <select
              required
              value={clientId}
              onChange={(e) => setClientId(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-[var(--line)] bg-white"
            >
              <option value="">Select client...</option>
              {clients.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block font-semibold text-[var(--head)] mb-1">Description</label>
            <input
              required
              value={desc}
              onChange={(e) => setDesc(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-[var(--line)]"
              placeholder="e.g. Monthly Maintenance Retainer"
            />
          </div>
          <div>
            <label className="block font-semibold text-[var(--head)] mb-1">Net Amount (£)</label>
            <input
              required
              type="number"
              step="0.01"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-[var(--line)]"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setManualOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={busy}>
              {busy ? 'Creating...' : 'Create Invoice'}
            </Button>
          </div>
        </form>
      </Modal>
    </Layout>
  );
}
