import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus } from 'lucide-react';
import { Layout } from '../components/Layout';
import { AlphaJumpBar } from '../components/records/AlphaJumpBar';
import { Button, EmptyState, Modal, SearchInput } from '../components/ui';
import { api, type Client, type Site } from '../lib/api';
import { exportToCsv } from '../lib/csv';

export function SitesPage() {
  const [sites, setSites] = useState<Site[]>([]);
  const [clients, setClients] = useState<Client[]>([]);
  const [q, setQ] = useState('');
  const [letter, setLetter] = useState('');
  const [open, setOpen] = useState(false);

  const [clientId, setClientId] = useState('');
  const [name, setName] = useState('');
  const [address, setAddress] = useState('');
  const [postcode, setPostcode] = useState('');

  async function load() {
    const [s, c] = await Promise.all([api<Site[]>('/sites'), api<Client[]>('/clients')]);
    setSites(s);
    setClients(c);
    if (!clientId && c[0]) setClientId(String(c[0].id));
  }

  useEffect(() => {
    load();
  }, []);

  const filtered = useMemo(() => {
    const term = q.trim().toLowerCase();
    return sites.filter((s) => {
      if (letter && !s.name.toUpperCase().startsWith(letter)) return false;
      if (!term) return true;
      return `${s.name} ${s.postcode || ''} ${s.client?.name || ''} ${s.address || ''}`
        .toLowerCase()
        .includes(term);
    });
  }, [sites, q, letter]);

  async function createSite(e: React.FormEvent) {
    e.preventDefault();
    await api('/sites', {
      method: 'POST',
      body: JSON.stringify({
        clientId: Number(clientId),
        name: name.trim(),
        address: address.trim() || undefined,
        postcode: postcode.trim() || undefined,
      }),
    });
    setOpen(false);
    setName('');
    setAddress('');
    setPostcode('');
    load();
  }

  return (
    <Layout title="Sites">
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <SearchInput value={q} onChange={setQ} placeholder="Search site, postcode, client..." />
          <Button onClick={() => setOpen(true)}>
            <Plus className="w-3.5 h-3.5" /> Add Site
          </Button>
        </div>

        <AlphaJumpBar
          active={letter}
          onSelect={setLetter}
          total={filtered.length}
          onExportCsv={() =>
            exportToCsv(
              `ionfm-sites-${new Date().toISOString().slice(0, 10)}.csv`,
              ['Site', 'Client', 'Address', 'Postcode', 'Jobs'],
              filtered.map((s) => [
                s.name,
                s.client?.name || '',
                s.address || '',
                s.postcode || '',
                s._count?.jobs ?? 0,
              ]),
            )
          }
        />

        <div className="bg-white rounded-xl border border-[var(--line)] overflow-hidden">
          {filtered.length === 0 ? (
            <EmptyState message="No sites match your filter" />
          ) : (
            <table className="w-full text-left text-xs">
              <thead className="bg-[var(--soft)] text-[var(--muted)] border-b border-[var(--line2)]">
                <tr>
                  <th className="px-4 py-3 font-semibold">Site</th>
                  <th className="px-4 py-3 font-semibold">Client</th>
                  <th className="px-4 py-3 font-semibold">Address & Postcode</th>
                  <th className="px-4 py-3 font-semibold">Jobs</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--line2)]">
                {filtered.map((s) => (
                  <tr key={s.id} className="hover:bg-[var(--soft)]">
                    <td className="px-4 py-2.5 font-bold text-[var(--head)]">
                      <Link to={`/sites/${s.id}`} className="hover:underline">
                        {s.name}
                      </Link>
                    </td>
                    <td className="px-4 py-2.5 text-[var(--ink)]">{s.client?.name}</td>
                    <td className="px-4 py-2.5 text-[var(--muted)]">
                      {s.address || '—'} {s.postcode ? `· ${s.postcode}` : ''}
                    </td>
                    <td className="px-4 py-2.5 font-semibold num">{s._count?.jobs ?? 0}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>

      <Modal open={open} title="New Site" onClose={() => setOpen(false)}>
        <form onSubmit={createSite} className="space-y-3 text-xs">
          <div>
            <label className="block font-semibold text-[var(--head)] mb-1">Client *</label>
            <select
              required
              value={clientId}
              onChange={(e) => setClientId(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-[var(--line)] bg-white"
            >
              {clients.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block font-semibold text-[var(--head)] mb-1">Site Name *</label>
            <input
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-[var(--line)]"
            />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block font-semibold text-[var(--head)] mb-1">Address</label>
              <input
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-[var(--line)]"
              />
            </div>
            <div>
              <label className="block font-semibold text-[var(--head)] mb-1">Postcode</label>
              <input
                value={postcode}
                onChange={(e) => setPostcode(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-[var(--line)]"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">Create Site</Button>
          </div>
        </form>
      </Modal>
    </Layout>
  );
}
