import React, { useEffect, useState } from 'react';
import { Plus } from 'lucide-react';
import { Layout } from '../components/Layout';
import { Button, EmptyState, Modal, SearchInput } from '../components/ui';
import { api, type Client } from '../lib/api';

export function ClientsPage() {
  const [clients, setClients] = useState<Client[]>([]);
  const [q, setQ] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [name, setName] = useState('');
  const [accountRef, setAccountRef] = useState('');
  const [invoiceEmail, setInvoiceEmail] = useState('');
  const [paymentTermsDays, setPaymentTermsDays] = useState('30');
  const [cisApplicable, setCisApplicable] = useState(false);
  const [notes, setNotes] = useState('');

  async function load() {
    setClients(await api<Client[]>('/clients'));
  }

  useEffect(() => {
    load();
  }, []);

  async function createClient(e: React.FormEvent) {
    e.preventDefault();
    await api('/clients', {
      method: 'POST',
      body: JSON.stringify({
        name,
        accountRef: accountRef || undefined,
        invoiceEmail: invoiceEmail || undefined,
        paymentTermsDays: Number(paymentTermsDays) || 30,
        cisApplicable,
        notes: notes || undefined,
      }),
    });
    setShowModal(false);
    setName('');
    setAccountRef('');
    setInvoiceEmail('');
    setNotes('');
    load();
  }

  const filtered = clients.filter((c) =>
    `${c.name} ${c.accountRef || ''} ${c.invoiceEmail || ''}`.toLowerCase().includes(q.toLowerCase()),
  );

  return (
    <Layout title="Clients">
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <SearchInput value={q} onChange={setQ} placeholder="Search clients..." />
          <Button size="md" onClick={() => setShowModal(true)}>
            <Plus className="w-4 h-4" />
            <span>Add client</span>
          </Button>
        </div>

        <section className="bg-white rounded-xl border border-[var(--line)] overflow-hidden">
          <table className="w-full text-left text-xs">
            <thead className="bg-[var(--soft)] text-[var(--muted)] border-b border-[var(--line2)]">
              <tr>
                <th className="px-4 py-2.5 font-semibold">Client</th>
                <th className="px-3 py-2.5 font-semibold">Account Ref</th>
                <th className="px-3 py-2.5 font-semibold">Invoice Email</th>
                <th className="px-3 py-2.5 font-semibold">Terms</th>
                <th className="px-3 py-2.5 font-semibold">CIS</th>
                <th className="px-3 py-2.5 font-semibold">Sites</th>
                <th className="px-3 py-2.5 font-semibold">Jobs</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--line2)]">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={7}>
                    <EmptyState message="No clients found" />
                  </td>
                </tr>
              ) : (
                filtered.map((c) => (
                  <tr key={c.id} className="hover:bg-[var(--soft)]">
                    <td className="px-4 py-3 font-semibold text-[var(--head)]">
                      {c.name}
                      {c.notes && <div className="text-[11px] font-normal text-[var(--muted)] mt-0.5">{c.notes}</div>}
                    </td>
                    <td className="px-3 py-3 num text-[var(--muted)]">{c.accountRef || '—'}</td>
                    <td className="px-3 py-3 text-[var(--ink)]">{c.invoiceEmail || '—'}</td>
                    <td className="px-3 py-3 num">{c.paymentTermsDays} days</td>
                    <td className="px-3 py-3">{c.cisApplicable ? 'Yes' : 'No'}</td>
                    <td className="px-3 py-3 num font-semibold">{c._count?.sites ?? 0}</td>
                    <td className="px-3 py-3 num font-semibold">{c._count?.jobs ?? 0}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </section>
      </div>

      <Modal open={showModal} title="New Client" onClose={() => setShowModal(false)}>
        <form onSubmit={createClient} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold mb-1">Client Name</label>
            <input required value={name} onChange={(e) => setName(e.target.value)} className="w-full px-3 py-2 text-sm rounded-lg border border-[var(--line)]" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold mb-1">Account Ref</label>
              <input value={accountRef} onChange={(e) => setAccountRef(e.target.value)} className="w-full px-3 py-2 text-sm rounded-lg border border-[var(--line)]" />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Payment Terms (days)</label>
              <input type="number" value={paymentTermsDays} onChange={(e) => setPaymentTermsDays(e.target.value)} className="w-full px-3 py-2 text-sm rounded-lg border border-[var(--line)]" />
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Invoice Email</label>
            <input type="email" value={invoiceEmail} onChange={(e) => setInvoiceEmail(e.target.value)} className="w-full px-3 py-2 text-sm rounded-lg border border-[var(--line)]" />
          </div>
          <label className="flex items-center gap-2 text-xs font-medium">
            <input type="checkbox" checked={cisApplicable} onChange={(e) => setCisApplicable(e.target.checked)} />
            CIS Applicable
          </label>
          <div>
            <label className="block text-xs font-semibold mb-1">Invoice / Account Notes</label>
            <textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} className="w-full px-3 py-2 text-sm rounded-lg border border-[var(--line)]" />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setShowModal(false)}>Cancel</Button>
            <Button type="submit">Save Client</Button>
          </div>
        </form>
      </Modal>
    </Layout>
  );
}
