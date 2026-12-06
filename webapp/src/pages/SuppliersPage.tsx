import React, { useEffect, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { Layout } from '../components/Layout';
import { AlertBanner, Button, EmptyState, Modal, SearchInput } from '../components/ui';
import { api } from '../lib/api';

interface SupplierRow {
  id: number;
  name: string;
  accountCode?: string | null;
  category?: string | null;
  contactName?: string | null;
  email?: string | null;
  phone?: string | null;
  notes?: string | null;
}

export function SuppliersPage() {
  const [items, setItems] = useState<SupplierRow[]>([]);
  const [q, setQ] = useState('');
  const [loading, setLoading] = useState(true);
  const [banner, setBanner] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<SupplierRow | null>(null);
  const [form, setForm] = useState({ name: '', accountCode: '', category: '', contactName: '', email: '', phone: '' });
  const [busy, setBusy] = useState(false);

  async function load(nextQ = q) {
    setLoading(true);
    try {
      const qs = nextQ.trim() ? `?q=${encodeURIComponent(nextQ.trim())}` : '';
      setItems(await api<SupplierRow[]>(`/suppliers${qs}`));
    } catch (err) {
      setBanner({ type: 'err', text: err instanceof Error ? err.message : 'Failed to load suppliers' });
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  function openNew() {
    setEditing(null);
    setForm({ name: '', accountCode: '', category: '', contactName: '', email: '', phone: '' });
    setOpen(true);
  }

  function openEdit(s: SupplierRow) {
    setEditing(s);
    setForm({
      name: s.name,
      accountCode: s.accountCode || '',
      category: s.category || '',
      contactName: s.contactName || '',
      email: s.email || '',
      phone: s.phone || '',
    });
    setOpen(true);
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setBanner(null);
    try {
      if (editing) {
        await api(`/suppliers/${editing.id}`, { method: 'PATCH', body: JSON.stringify(form) });
        setBanner({ type: 'ok', text: `Updated ${form.name}` });
      } else {
        await api('/suppliers', { method: 'POST', body: JSON.stringify(form) });
        setBanner({ type: 'ok', text: `Added supplier ${form.name}` });
      }
      setOpen(false);
      await load();
    } catch (err) {
      setBanner({ type: 'err', text: err instanceof Error ? err.message : 'Save failed' });
    } finally {
      setBusy(false);
    }
  }

  async function remove(s: SupplierRow) {
    await api(`/suppliers/${s.id}`, { method: 'DELETE' });
    setBanner({ type: 'ok', text: `Removed ${s.name}` });
    await load();
  }

  return (
    <Layout title="Suppliers">
      <div className="space-y-4">
        {banner && <AlertBanner type={banner.type} text={banner.text} />}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <SearchInput value={q} onChange={setQ} placeholder="Search suppliers..." />
            <Button variant="secondary" onClick={() => load(q)}>Search</Button>
          </div>
          <Button onClick={openNew}>
            <Plus className="w-3.5 h-3.5" />
            <span>Add Supplier</span>
          </Button>
        </div>

        <div className="bg-white rounded-xl border border-[var(--line)] overflow-hidden">
          {loading ? (
            <div className="p-8 text-center text-xs text-[var(--muted)]">Loading suppliers...</div>
          ) : items.length === 0 ? (
            <EmptyState message="No suppliers in database" sub="Add trade suppliers like CEF, Screwfix, or Fortus." />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[var(--soft)] text-[var(--muted)] uppercase text-[11px] border-b border-[var(--line2)]">
                  <tr>
                    <th className="px-4 py-3">Supplier</th>
                    <th className="px-4 py-3">Account #</th>
                    <th className="px-4 py-3">Category</th>
                    <th className="px-4 py-3">Contact</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--line2)]">
                  {items.map((s) => (
                    <tr key={s.id} className="hover:bg-[var(--soft)]/60">
                      <td className="px-4 py-3 font-bold text-[var(--head)]">{s.name}</td>
                      <td className="px-4 py-3 text-[var(--muted)]">{s.accountCode || '—'}</td>
                      <td className="px-4 py-3">{s.category || '—'}</td>
                      <td className="px-4 py-3">
                        <div className="text-[var(--head)]">{s.contactName || '—'}</div>
                        <div className="text-[11px] text-[var(--muted)]">
                          {[s.email, s.phone].filter(Boolean).join(' · ')}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <Button variant="secondary" onClick={() => openEdit(s)}>Edit</Button>
                          <Button variant="danger" onClick={() => remove(s)}>
                            <Trash2 className="w-3.5 h-3.5" />
                          </Button>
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

      <Modal open={open} title={editing ? 'Edit Supplier' : 'Add Supplier'} onClose={() => setOpen(false)}>
        <form onSubmit={save} className="space-y-3 text-xs">
          <div>
            <label className="block font-semibold text-[var(--head)] mb-1">Supplier Name</label>
            <input
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-[var(--line)]"
              placeholder="e.g. CEF Electrical"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-[var(--head)] mb-1">Account Code</label>
              <input
                value={form.accountCode}
                onChange={(e) => setForm({ ...form, accountCode: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-[var(--line)]"
              />
            </div>
            <div>
              <label className="block font-semibold text-[var(--head)] mb-1">Category</label>
              <input
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-[var(--line)]"
                placeholder="Fire / Electrical"
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-[var(--head)] mb-1">Contact Name</label>
              <input
                value={form.contactName}
                onChange={(e) => setForm({ ...form, contactName: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-[var(--line)]"
              />
            </div>
            <div>
              <label className="block font-semibold text-[var(--head)] mb-1">Phone</label>
              <input
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-[var(--line)]"
              />
            </div>
          </div>
          <div>
            <label className="block font-semibold text-[var(--head)] mb-1">Email</label>
            <input
              type="email"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-[var(--line)]"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setOpen(false)}>Cancel</Button>
            <Button type="submit" disabled={busy}>{busy ? 'Saving...' : 'Save Supplier'}</Button>
          </div>
        </form>
      </Modal>
    </Layout>
  );
}
