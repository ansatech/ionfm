import React, { useEffect, useState } from 'react';
import { AlertTriangle, Plus } from 'lucide-react';
import { Layout } from '../components/Layout';
import { AlertBanner, Button, EmptyState, Modal, SearchInput } from '../components/ui';
import { api } from '../lib/api';
import { formatGBP } from '../lib/constants';

interface StockRow {
  id: number;
  sku: string;
  name: string;
  category: string;
  location: string;
  qty: number;
  minQty: number;
  unitCost: number;
}

export function StockPage() {
  const [items, setItems] = useState<StockRow[]>([]);
  const [lowStockCount, setLowStockCount] = useState(0);
  const [q, setQ] = useState('');
  const [loading, setLoading] = useState(true);
  const [banner, setBanner] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const [addOpen, setAddOpen] = useState(false);
  const [form, setForm] = useState({
    sku: '',
    name: '',
    category: 'Fire & Security',
    location: 'Main Warehouse',
    qty: 10,
    minQty: 5,
    unitCost: 0,
  });

  const [adjustItem, setAdjustItem] = useState<StockRow | null>(null);
  const [delta, setDelta] = useState(1);
  const [reason, setReason] = useState('Restock');
  const [busy, setBusy] = useState(false);

  async function load(nextQ = q) {
    setLoading(true);
    try {
      const qs = nextQ.trim() ? `?q=${encodeURIComponent(nextQ.trim())}` : '';
      const res = await api<{ items: StockRow[]; lowStockCount: number }>(`/stock${qs}`);
      setItems(res.items || []);
      setLowStockCount(res.lowStockCount || 0);
    } catch (err) {
      setBanner({ type: 'err', text: err instanceof Error ? err.message : 'Failed to load stock' });
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function createItem(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setBanner(null);
    try {
      await api('/stock', { method: 'POST', body: JSON.stringify(form) });
      setAddOpen(false);
      setForm({ sku: '', name: '', category: 'Fire & Security', location: 'Main Warehouse', qty: 10, minQty: 5, unitCost: 0 });
      setBanner({ type: 'ok', text: 'Stock item added' });
      await load();
    } catch (err) {
      setBanner({ type: 'err', text: err instanceof Error ? err.message : 'Failed to add item' });
    } finally {
      setBusy(false);
    }
  }

  async function submitAdjust(e: React.FormEvent) {
    e.preventDefault();
    if (!adjustItem) return;
    setBusy(true);
    setBanner(null);
    try {
      await api(`/stock/${adjustItem.id}/adjust`, {
        method: 'POST',
        body: JSON.stringify({ delta: Number(delta), reason }),
      });
      setAdjustItem(null);
      setBanner({ type: 'ok', text: `Adjusted ${adjustItem.sku}` });
      await load();
    } catch (err) {
      setBanner({ type: 'err', text: err instanceof Error ? err.message : 'Adjustment failed' });
    } finally {
      setBusy(false);
    }
  }

  return (
    <Layout title="Van Stock & Warehouse">
      <div className="space-y-4">
        {banner && <AlertBanner type={banner.type} text={banner.text} />}

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <SearchInput value={q} onChange={setQ} placeholder="Search SKU, item, van..." />
            <Button variant="secondary" onClick={() => load(q)}>Search</Button>
            {lowStockCount > 0 && (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-[#FFF2DD] text-[#8A5208]">
                <AlertTriangle className="w-3.5 h-3.5" />
                {lowStockCount} low stock
              </span>
            )}
          </div>
          <Button onClick={() => setAddOpen(true)}>
            <Plus className="w-3.5 h-3.5" />
            <span>Add Stock Item</span>
          </Button>
        </div>

        <div className="bg-white rounded-xl border border-[var(--line)] overflow-hidden">
          {loading ? (
            <div className="p-8 text-center text-xs text-[var(--muted)]">Loading inventory...</div>
          ) : items.length === 0 ? (
            <EmptyState message="No stock items yet" sub="Add warehouse or van stock items to track quantities." />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[var(--soft)] text-[var(--muted)] uppercase text-[11px] border-b border-[var(--line2)]">
                  <tr>
                    <th className="px-4 py-3">SKU</th>
                    <th className="px-4 py-3">Item</th>
                    <th className="px-4 py-3">Location</th>
                    <th className="px-4 py-3 text-right">Qty</th>
                    <th className="px-4 py-3 text-right">Unit Cost</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--line2)]">
                  {items.map((item) => {
                    const low = item.qty <= item.minQty;
                    return (
                      <tr key={item.id} className="hover:bg-[var(--soft)]/60">
                        <td className="px-4 py-3 font-bold text-[var(--head)]">{item.sku}</td>
                        <td className="px-4 py-3">
                          <div className="font-semibold text-[var(--head)]">{item.name}</div>
                          <div className="text-[11px] text-[var(--muted)]">{item.category}</div>
                        </td>
                        <td className="px-4 py-3 text-[var(--ink)]">{item.location}</td>
                        <td className="px-4 py-3 text-right">
                          <span
                            className={`px-2 py-0.5 rounded-full font-bold ${
                              low ? 'bg-[#FCEBEA] text-[#A92F2F]' : 'bg-[#E3F4EA] text-[#1C6B3D]'
                            }`}
                          >
                            {item.qty}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right">{formatGBP(item.unitCost)}</td>
                        <td className="px-4 py-3 text-right">
                          <Button
                            variant="secondary"
                            onClick={() => {
                              setAdjustItem(item);
                              setDelta(1);
                              setReason('Restock');
                            }}
                          >
                            Adjust Qty
                          </Button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      <Modal open={addOpen} title="Add Stock Item" onClose={() => setAddOpen(false)}>
        <form onSubmit={createItem} className="space-y-3 text-xs">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-[var(--head)] mb-1">SKU</label>
              <input
                required
                value={form.sku}
                onChange={(e) => setForm({ ...form, sku: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-[var(--line)]"
                placeholder="BAT-12V7AH"
              />
            </div>
            <div>
              <label className="block font-semibold text-[var(--head)] mb-1">Location</label>
              <input
                required
                value={form.location}
                onChange={(e) => setForm({ ...form, location: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-[var(--line)]"
              />
            </div>
          </div>
          <div>
            <label className="block font-semibold text-[var(--head)] mb-1">Item Name</label>
            <input
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-[var(--line)]"
              placeholder="12V 7Ah SLA Battery"
            />
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block font-semibold text-[var(--head)] mb-1">Initial Qty</label>
              <input
                type="number"
                value={form.qty}
                onChange={(e) => setForm({ ...form, qty: Number(e.target.value) || 0 })}
                className="w-full px-3 py-2 rounded-lg border border-[var(--line)]"
              />
            </div>
            <div>
              <label className="block font-semibold text-[var(--head)] mb-1">Min Qty</label>
              <input
                type="number"
                value={form.minQty}
                onChange={(e) => setForm({ ...form, minQty: Number(e.target.value) || 0 })}
                className="w-full px-3 py-2 rounded-lg border border-[var(--line)]"
              />
            </div>
            <div>
              <label className="block font-semibold text-[var(--head)] mb-1">Unit Cost (£)</label>
              <input
                type="number"
                step="0.01"
                value={form.unitCost}
                onChange={(e) => setForm({ ...form, unitCost: Number(e.target.value) || 0 })}
                className="w-full px-3 py-2 rounded-lg border border-[var(--line)]"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setAddOpen(false)}>Cancel</Button>
            <Button type="submit" disabled={busy}>{busy ? 'Saving...' : 'Save Item'}</Button>
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(adjustItem)}
        title={`Adjust ${adjustItem?.name || 'Stock'}`}
        onClose={() => setAdjustItem(null)}
      >
        <form onSubmit={submitAdjust} className="space-y-3 text-xs">
          <div>
            <label className="block font-semibold text-[var(--head)] mb-1">
              Quantity Change (+ to add, − to deduct)
            </label>
            <input
              type="number"
              required
              value={delta}
              onChange={(e) => setDelta(Number(e.target.value))}
              className="w-full px-3 py-2 rounded-lg border border-[var(--line)]"
            />
          </div>
          <div>
            <label className="block font-semibold text-[var(--head)] mb-1">Reason</label>
            <input
              required
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-[var(--line)]"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setAdjustItem(null)}>Cancel</Button>
            <Button type="submit" disabled={busy}>{busy ? 'Updating...' : 'Apply Adjustment'}</Button>
          </div>
        </form>
      </Modal>
    </Layout>
  );
}
