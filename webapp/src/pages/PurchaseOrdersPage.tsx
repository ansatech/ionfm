import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Download, Plus } from 'lucide-react';
import { Layout } from '../components/Layout';
import { AlertBanner, Button, Dropdown, EmptyState, Modal, SearchInput } from '../components/ui';
import { api } from '../lib/api';
import { formatDateShort, formatGBP } from '../lib/constants';
import { exportToCsv } from '../lib/csv';

interface PoLineRow {
  id: number;
  description: string;
  code?: string | null;
  qty: number;
  receivedQty: number;
  unitCost: number;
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
  job: { id: number; jobNumber: number; name: string; client: { name: string }; site: { name: string } };
}

interface SupplierInvRow {
  id: number;
  supplierName: string;
  invoiceNumber: string;
  netAmount: number;
  vatAmount: number;
  totalAmount: number;
  status: string;
  queryNote?: string | null;
  issuedAt: string;
  po?: { id: number; poNumber: string; total: number } | null;
  job?: { id: number; jobNumber: number; name: string } | null;
}

const PO_TABS = ['ALL', 'RAISED', 'APPROVED', 'ORDERED', 'PARTIAL', 'RECEIVED', 'IN_QUERY', 'INVOICED'] as const;

export function PurchaseOrdersPage() {
  const [view, setView] = useState<'pos' | 'sinv'>('pos');
  const [pos, setPos] = useState<PoRow[]>([]);
  const [sinvs, setSinvs] = useState<SupplierInvRow[]>([]);
  const [status, setStatus] = useState('ALL');
  const [q, setQ] = useState('');
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [banner, setBanner] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Modals
  const [recvPo, setRecvPo] = useState<PoRow | null>(null);
  const [recvQtys, setRecvQtys] = useState<Record<number, number>>({});
  const [queryPo, setQueryPo] = useState<PoRow | null>(null);
  const [queryReason, setQueryReason] = useState('');

  const [invModal, setInvModal] = useState(false);
  const [invPoId, setInvPoId] = useState('');
  const [invSupplier, setInvSupplier] = useState('');
  const [invNum, setInvNum] = useState('');
  const [invNet, setInvNet] = useState('0');

  async function load() {
    const qs = new URLSearchParams();
    if (status !== 'ALL') qs.set('status', status);
    if (q.trim()) qs.set('q', q.trim());
    const [poRes, siRes] = await Promise.all([
      api<{ items: PoRow[] }>(`/purchase-orders?${qs.toString()}`),
      api<SupplierInvRow[]>('/purchase-orders/supplier-invoices').catch(() => []),
    ]);
    setPos(poRes.items || []);
    setSinvs(siRes || []);
  }

  useEffect(() => {
    load();
  }, [status]);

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

  return (
    <Layout title="Purchase Orders">
      <div className="space-y-4">
        {banner && <AlertBanner type={banner.type} text={banner.text} />}

        <section className="attn">
          <div className="att cursor-default">
            <span className="bar" />
            <span className="n num">{pos.filter((p) => ['RAISED', 'ORDERED', 'PARTIAL'].includes(p.status)).length}</span>
            <span className="l">
              Open POs
              <small>Awaiting delivery</small>
            </span>
          </div>
          <div className="att amber cursor-default">
            <span className="bar" />
            <span className="n num">{pos.filter((p) => p.status === 'IN_QUERY').length}</span>
            <span className="l">
              In query
              <small>Waiting on supplier</small>
            </span>
          </div>
          <div className="ml-auto flex items-center gap-2">
            <Button onClick={() => setInvModal(true)} className="h-12 px-[22px]">
              <Plus className="w-4 h-4" /> Log supplier invoice
            </Button>
          </div>
        </section>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="seg">
            <button
              type="button"
              onClick={() => setView('pos')}
              className={view === 'pos' ? 'on' : ''}
            >
              Purchase orders ({pos.length})
            </button>
            <button
              type="button"
              onClick={() => setView('sinv')}
              className={view === 'sinv' ? 'on' : ''}
            >
              Supplier invoices ({sinvs.length})
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <SearchInput value={q} onChange={setQ} placeholder="Search PO#, supplier, job..." />
            <Button variant="secondary" onClick={load}>
              Search
            </Button>
            <Button
              variant="secondary"
              onClick={() => {
                const list = selected.size > 0 ? pos.filter((p) => selected.has(p.id)) : pos;
                exportToCsv(
                  `ionfm-pos-${new Date().toISOString().slice(0, 10)}.csv`,
                  ['PO #', 'Job #', 'Supplier', 'Description', 'Status', 'Total GBP'],
                  list.map((p) => [p.poNumber, `#${p.job.jobNumber}`, p.supplier, p.description, p.status, p.total.toFixed(2)]),
                );
              }}
            >
              <Download className="w-3.5 h-3.5" /> Export
            </Button>
          </div>
        </div>

        {view === 'pos' ? (
          <section className="ion-card overflow-hidden">
            <div className="ion-tabs">
              {PO_TABS.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setStatus(s)}
                  className={`ion-tab ${status === s ? 'on' : ''}`}
                >
                  {s.replace('_', ' ')}
                </button>
              ))}
            </div>

            <div className="overflow-x-auto">
              {pos.length === 0 ? (
                <EmptyState message="No purchase orders match filter" />
              ) : (
                <table className="w-full text-left text-xs">
                  <thead className="bg-[var(--soft)] text-[var(--muted)] border-b border-[var(--line2)]">
                    <tr>
                      <th className="px-3 py-2.5 w-8">
                        <input
                          type="checkbox"
                          checked={selected.size === pos.length && pos.length > 0}
                          onChange={() =>
                            setSelected(selected.size === pos.length ? new Set() : new Set(pos.map((p) => p.id)))
                          }
                          className="accent-[var(--lime)]"
                        />
                      </th>
                      <th className="px-3 py-2.5">PO #</th>
                      <th className="px-3 py-2.5">Job & Site</th>
                      <th className="px-3 py-2.5">Supplier & Items</th>
                      <th className="px-3 py-2.5">Status</th>
                      <th className="px-3 py-2.5 text-right">Total</th>
                      <th className="px-3 py-2.5 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--line2)]">
                    {pos.map((po) => (
                      <tr key={po.id} className="hover:bg-[var(--soft)]/60">
                        <td className="px-3 py-2.5">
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
                            className="accent-[var(--lime)]"
                          />
                        </td>
                        <td className="px-3 py-2.5 font-bold text-[var(--head)]">
                          <div>{po.poNumber}</div>
                          <div className="text-[10px] font-normal text-[var(--muted)]">{formatDateShort(po.createdAt)}</div>
                        </td>
                        <td className="px-3 py-2.5">
                          <Link to={`/jobs/${po.job.jobNumber}`} className="font-bold text-[var(--head)] hover:underline">
                            #{po.job.jobNumber} · {po.job.name}
                          </Link>
                          <div className="text-[11px] text-[var(--muted)]">{po.job.client.name}</div>
                        </td>
                        <td className="px-3 py-2.5">
                          <div className="font-semibold text-[var(--head)]">{po.supplier}</div>
                          <div className="text-[11px] text-[var(--muted)]">{po.description}</div>
                          {po.queryReason && (
                            <div className="text-[11px] text-[var(--redInk)] font-semibold">Query: {po.queryReason}</div>
                          )}
                        </td>
                        <td className="px-3 py-2.5 font-semibold">
                          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11.5px] font-bold bg-[var(--soft)] text-[var(--head)]">
                            {po.status === 'APPROVED' ? 'Approved' : po.status}
                          </span>
                          {po.status === 'APPROVED' && (
                            <small className="block text-[11px] text-[var(--muted)] mt-0.5">Not sent yet</small>
                          )}
                        </td>
                        <td className="px-3 py-2.5 text-right font-bold num">{formatGBP(po.total)}</td>
                        <td className="px-3 py-2.5 text-right">
                          <div className="inline-flex gap-1.5">
                            {po.lines && po.lines.length > 0 && po.status !== 'RECEIVED' && (
                              <Button
                                variant="secondary"
                                onClick={() => {
                                  const init: Record<number, number> = {};
                                  po.lines!.forEach((l) => (init[l.id] = l.qty));
                                  setRecvQtys(init);
                                  setRecvPo(po);
                                }}
                              >
                                Receive
                              </Button>
                            )}
                            {po.status !== 'IN_QUERY' && (
                              <Button variant="secondary" onClick={() => setQueryPo(po)}>
                                Query
                              </Button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot className="bg-[var(--soft)] border-t border-[var(--line)]">
                    <tr>
                      <td colSpan={5} className="px-3 py-2.5 font-bold text-[var(--head)]">
                        {pos.length} purchase orders
                      </td>
                      <td className="px-3 py-2.5 text-right font-extrabold num">
                        {formatGBP(pos.reduce((s, p) => s + Number(p.total || 0), 0))}
                      </td>
                      <td />
                    </tr>
                  </tfoot>
                </table>
              )}
            </div>
          </section>
        ) : (
          <div className="bg-white rounded-xl border border-[var(--line)] overflow-x-auto">
            {sinvs.length === 0 ? (
              <EmptyState message="No supplier invoices logged yet" />
            ) : (
              <table className="w-full text-left text-xs">
                <thead className="bg-[var(--soft)] text-[var(--muted)] border-b border-[var(--line2)]">
                  <tr>
                    <th className="px-4 py-2.5">Invoice #</th>
                    <th className="px-4 py-2.5">Supplier</th>
                    <th className="px-4 py-2.5">Linked PO</th>
                    <th className="px-4 py-2.5 text-right">Net</th>
                    <th className="px-4 py-2.5 text-right">Total</th>
                    <th className="px-4 py-2.5">Status</th>
                    <th className="px-4 py-2.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--line2)]">
                  {sinvs.map((si) => (
                    <tr key={si.id}>
                      <td className="px-4 py-2.5 font-bold text-[var(--head)]">{si.invoiceNumber}</td>
                      <td className="px-4 py-2.5">{si.supplierName}</td>
                      <td className="px-4 py-2.5">
                        {si.po ? `${si.po.poNumber} (${formatGBP(si.po.total)})` : '—'}
                      </td>
                      <td className="px-4 py-2.5 text-right num">{formatGBP(si.netAmount)}</td>
                      <td className="px-4 py-2.5 text-right font-bold num">{formatGBP(si.totalAmount)}</td>
                      <td className="px-4 py-2.5">
                        <span className="font-semibold">{si.status}</span>
                        {si.queryNote && <div className="text-[10px] text-[var(--redInk)]">{si.queryNote}</div>}
                      </td>
                      <td className="px-4 py-2.5 text-right">
                        <div className="inline-flex gap-1.5">
                          {si.status !== 'Approved' && si.status !== 'Paid' && (
                            <Button
                              variant="secondary"
                              onClick={async () => {
                                await api(`/purchase-orders/supplier-invoices/${si.id}`, {
                                  method: 'PATCH',
                                  body: JSON.stringify({ status: 'Approved' }),
                                });
                                load();
                              }}
                            >
                              Approve
                            </Button>
                          )}
                          {si.status !== 'Paid' && (
                            <Button
                              onClick={async () => {
                                await api(`/purchase-orders/supplier-invoices/${si.id}`, {
                                  method: 'PATCH',
                                  body: JSON.stringify({ status: 'Paid' }),
                                });
                                load();
                              }}
                            >
                              Mark Paid
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        )}
      </div>

      {/* Multi-line Receipt Modal */}
      <Modal open={Boolean(recvPo)} title={`Receive Goods · ${recvPo?.poNumber || ''}`} onClose={() => setRecvPo(null)}>
        <form onSubmit={submitReceive} className="space-y-3 text-xs">
          {(recvPo?.lines || []).map((l) => (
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
                className="w-20 px-2.5 py-1.5 rounded-lg border border-[var(--line)]"
              />
            </div>
          ))}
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
            className="w-full px-3 py-2 rounded-lg border border-[var(--line)]"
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
      <Modal open={invModal} title="Log Supplier Invoice" onClose={() => setInvModal(false)}>
        <form onSubmit={submitSupplierInv} className="space-y-3 text-xs">
          <div>
            <label className="block font-semibold mb-1">Link to PO (optional)</label>
            <select
              value={invPoId}
              onChange={(e) => {
                setInvPoId(e.target.value);
                const p = pos.find((x) => String(x.id) === e.target.value);
                if (p) {
                  setInvSupplier(p.supplier);
                  setInvNet(String(p.total));
                }
              }}
              className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--line)] bg-white"
            >
              <option value="">Unlinked / direct invoice</option>
              {pos.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.poNumber} · {p.supplier} ({formatGBP(p.total)})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block font-semibold mb-1">Supplier *</label>
            <input
              required
              value={invSupplier}
              onChange={(e) => setInvSupplier(e.target.value)}
              className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--line)]"
            />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block font-semibold mb-1">Supplier Invoice # *</label>
              <input
                required
                value={invNum}
                onChange={(e) => setInvNum(e.target.value)}
                className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--line)]"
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
                className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--line)]"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setInvModal(false)}>
              Cancel
            </Button>
            <Button type="submit">Log & Match</Button>
          </div>
        </form>
      </Modal>
    </Layout>
  );
}
