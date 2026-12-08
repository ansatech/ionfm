import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus } from 'lucide-react';
import { Layout } from '../components/Layout';
import { AlphaJumpBar } from '../components/records/AlphaJumpBar';
import { Button, EmptyState, Modal, SearchInput } from '../components/ui';
import { api, type Client, type Site } from '../lib/api';
import { exportToCsv } from '../lib/csv';

export function SitesPage() {
  const navigate = useNavigate();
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
          <SearchInput value={q} onChange={setQ} placeholder="Search site, postcode, client..." className="w-72" />
          <Button size="md" onClick={() => setOpen(true)}>
            <Plus className="w-4 h-4" /> New site
          </Button>
        </div>

        <section className="ion-card overflow-hidden">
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

          {filtered.length === 0 ? (
            <EmptyState message="No sites match" />
          ) : (
            <div className="overflow-x-auto">
              <table className="ion-table text-[13px]">
                <thead>
                  <tr>
                    <th>Site</th>
                    <th>Client</th>
                    <th>Address</th>
                    <th>Postcode</th>
                    <th className="text-right">Jobs</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((s) => (
                    <tr
                      key={s.id}
                      onClick={() => navigate(`/sites/${s.id}`)}
                      className="cursor-pointer"
                    >
                      <td className="font-bold text-[var(--head)]">{s.name}</td>
                      <td>{s.client?.name || '—'}</td>
                      <td className="text-[var(--muted)]">{s.address || '—'}</td>
                      <td className="num font-semibold">{s.postcode || '—'}</td>
                      <td className="text-right num font-bold">{s._count?.jobs ?? 0}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>

      <Modal open={open} onClose={() => setOpen(false)} title="Add site">
        <form onSubmit={createSite} className="space-y-3 text-xs">
          <select
            value={clientId}
            onChange={(e) => setClientId(e.target.value)}
            className="w-full h-10 px-3 rounded-[12px] border border-[var(--line)]"
          >
            {clients.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
          <input
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Site name"
            className="w-full h-10 px-3 rounded-[12px] border border-[var(--line)]"
          />
          <input
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            placeholder="Address"
            className="w-full h-10 px-3 rounded-[12px] border border-[var(--line)]"
          />
          <input
            value={postcode}
            onChange={(e) => setPostcode(e.target.value)}
            placeholder="Postcode"
            className="w-full h-10 px-3 rounded-[12px] border border-[var(--line)]"
          />
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" type="button" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">Create site</Button>
          </div>
        </form>
      </Modal>
    </Layout>
  );
}
