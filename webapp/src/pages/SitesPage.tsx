import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus } from 'lucide-react';
import { Layout } from '../components/Layout';
import { Button, EmptyState, Modal, SearchInput } from '../components/ui';
import { api, type Client, type Site } from '../lib/api';

export function SitesPage() {
  const [sites, setSites] = useState<Site[]>([]);
  const [clients, setClients] = useState<Client[]>([]);
  const [q, setQ] = useState('');
  const [showModal, setShowModal] = useState(false);

  const [clientId, setClientId] = useState('');
  const [name, setName] = useState('');
  const [address, setAddress] = useState('');
  const [postcode, setPostcode] = useState('');
  const [accessNotes, setAccessNotes] = useState('');

  async function load() {
    setSites(await api<Site[]>('/sites'));
  }

  useEffect(() => {
    load();
    api<Client[]>('/clients').then((c) => {
      setClients(c);
      if (c[0]) setClientId(String(c[0].id));
    });
  }, []);

  async function createSite(e: React.FormEvent) {
    e.preventDefault();
    await api('/sites', {
      method: 'POST',
      body: JSON.stringify({
        clientId: Number(clientId),
        name,
        address: address || undefined,
        postcode: postcode || undefined,
        accessNotes: accessNotes || undefined,
      }),
    });
    setShowModal(false);
    setName('');
    setAddress('');
    setPostcode('');
    setAccessNotes('');
    load();
  }

  const filtered = sites.filter((s) =>
    `${s.name} ${s.postcode || ''} ${s.client?.name || ''} ${s.address || ''}`
      .toLowerCase()
      .includes(q.toLowerCase()),
  );

  return (
    <Layout title="Sites">
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <SearchInput value={q} onChange={setQ} placeholder="Search sites or postcodes..." />
          <Button size="md" onClick={() => setShowModal(true)}>
            <Plus className="w-4 h-4" />
            <span>Add site</span>
          </Button>
        </div>

        <section className="bg-white rounded-xl border border-[var(--line)] overflow-hidden">
          <table className="w-full text-left text-xs">
            <thead className="bg-[var(--soft)] text-[var(--muted)] border-b border-[var(--line2)]">
              <tr>
                <th className="px-4 py-2.5 font-semibold">Site</th>
                <th className="px-3 py-2.5 font-semibold">Client</th>
                <th className="px-3 py-2.5 font-semibold">Postcode</th>
                <th className="px-3 py-2.5 font-semibold">Contact</th>
                <th className="px-3 py-2.5 font-semibold">Hours</th>
                <th className="px-3 py-2.5 font-semibold">Jobs</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--line2)]">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={6}>
                    <EmptyState message="No sites found" />
                  </td>
                </tr>
              ) : (
                filtered.map((s) => (
                  <tr key={s.id} className="hover:bg-[var(--soft)]">
                    <td className="px-4 py-3">
                      <Link to={`/sites/${s.id}`} className="font-semibold text-[var(--head)] hover:underline">
                        {s.name}
                      </Link>
                      {s.address && <div className="text-[11px] text-[var(--muted)]">{s.address}</div>}
                    </td>
                    <td className="px-3 py-3 text-[var(--ink)]">{s.client?.name}</td>
                    <td className="px-3 py-3 font-medium">{s.postcode || '—'}</td>
                    <td className="px-3 py-3">
                      <div>{s.contactName || '—'}</div>
                      <div className="text-[11px] text-[var(--muted)]">{s.contactPhone || ''}</div>
                    </td>
                    <td className="px-3 py-3 text-[var(--muted)]">{s.openingHours || '—'}</td>
                    <td className="px-3 py-3 num font-semibold">{s._count?.jobs ?? 0}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </section>
      </div>

      <Modal open={showModal} title="New Site" onClose={() => setShowModal(false)}>
        <form onSubmit={createSite} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold mb-1">Client</label>
            <select value={clientId} onChange={(e) => setClientId(e.target.value)} required className="w-full px-3 py-2 text-sm rounded-lg border border-[var(--line)]">
              {clients.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Site Name</label>
            <input required value={name} onChange={(e) => setName(e.target.value)} className="w-full px-3 py-2 text-sm rounded-lg border border-[var(--line)]" />
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div className="col-span-2">
              <label className="block text-xs font-semibold mb-1">Address</label>
              <input value={address} onChange={(e) => setAddress(e.target.value)} className="w-full px-3 py-2 text-sm rounded-lg border border-[var(--line)]" />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Postcode</label>
              <input value={postcode} onChange={(e) => setPostcode(e.target.value)} className="w-full px-3 py-2 text-sm rounded-lg border border-[var(--line)]" />
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Access Notes</label>
            <textarea rows={2} value={accessNotes} onChange={(e) => setAccessNotes(e.target.value)} className="w-full px-3 py-2 text-sm rounded-lg border border-[var(--line)]" />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setShowModal(false)}>Cancel</Button>
            <Button type="submit">Save Site</Button>
          </div>
        </form>
      </Modal>
    </Layout>
  );
}
