import React, { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, Plus } from 'lucide-react';
import { Layout } from '../components/Layout';
import { AlphaJumpBar } from '../components/records/AlphaJumpBar';
import { ContactsTab } from '../components/records/ContactsTab';
import { DocumentsTab } from '../components/records/DocumentsTab';
import { Avatar, Button, EmptyState, Modal, SearchInput } from '../components/ui';
import { api } from '../lib/api';
import { exportToCsv } from '../lib/csv';

interface SubRow {
  id: number;
  code: string;
  name: string;
  avatarColor: string;
  trade?: string | null;
  contactName?: string | null;
  email?: string | null;
  phone?: string | null;
  hourlyRate: number;
  costRate: number;
  isActive: boolean;
}

export function SubcontractorsPage() {
  const [subs, setSubs] = useState<SubRow[]>([]);
  const [q, setQ] = useState('');
  const [letter, setLetter] = useState('');
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [tab, setTab] = useState<'details' | 'contacts' | 'docs'>('details');
  const [addOpen, setAddOpen] = useState(false);

  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [trade, setTrade] = useState('');
  const [email, setEmail] = useState('');

  async function load() {
    const rows = await api<SubRow[]>('/engineers?subcontractors=true');
    setSubs(rows);
  }

  useEffect(() => {
    load();
  }, []);

  const filtered = useMemo(() => {
    const term = q.trim().toLowerCase();
    return subs.filter((s) => {
      if (letter && !s.name.toUpperCase().startsWith(letter)) return false;
      if (!term) return true;
      return `${s.name} ${s.code} ${s.trade || ''}`.toLowerCase().includes(term);
    });
  }, [subs, q, letter]);

  const active = subs.find((s) => s.id === selectedId) || null;

  async function createSub(e: React.FormEvent) {
    e.preventDefault();
    const created = await api<SubRow>('/engineers', {
      method: 'POST',
      body: JSON.stringify({
        code: code.trim().toUpperCase(),
        name: name.trim(),
        trade: trade.trim() || undefined,
        email: email.trim() || undefined,
        isSubcontractor: true,
      }),
    });
    setAddOpen(false);
    setCode('');
    setName('');
    setTrade('');
    setEmail('');
    await load();
    setSelectedId(created.id);
    setTab('details');
  }

  return (
    <Layout title="Subcontractors">
      {!active ? (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <SearchInput value={q} onChange={setQ} placeholder="Search subcontractors..." className="w-72" />
            <Button size="md" onClick={() => setAddOpen(true)}>
              <Plus className="w-4 h-4" /> New subcontractor
            </Button>
          </div>

          <section className="ion-card overflow-hidden">
            <AlphaJumpBar
              active={letter}
              onSelect={setLetter}
              total={filtered.length}
              onExportCsv={() =>
                exportToCsv(
                  `ionfm-subcontractors-${new Date().toISOString().slice(0, 10)}.csv`,
                  ['Code', 'Name', 'Trade', 'Email', 'Phone', 'Cost Rate'],
                  filtered.map((s) => [s.code, s.name, s.trade || '', s.email || '', s.phone || '', s.costRate]),
                )
              }
            />

            {filtered.length === 0 ? (
              <EmptyState message="No subcontractors match" />
            ) : (
              <div className="overflow-x-auto">
                <table className="ion-table text-[13px]">
                  <thead>
                    <tr>
                      <th>Subcontractor</th>
                      <th>Trade</th>
                      <th>Email</th>
                      <th>Phone</th>
                      <th className="text-right">Cost / hr</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filtered.map((s) => (
                      <tr
                        key={s.id}
                        onClick={() => {
                          setSelectedId(s.id);
                          setTab('details');
                        }}
                        className="cursor-pointer"
                      >
                        <td>
                          <div className="flex items-center gap-2.5">
                            <Avatar initials={s.code} color={s.avatarColor} size="sm" />
                            <b className="text-[var(--head)]">{s.name}</b>
                          </div>
                        </td>
                        <td>{s.trade || '—'}</td>
                        <td className="text-[var(--muted)]">{s.email || '—'}</td>
                        <td className="num">{s.phone || '—'}</td>
                        <td className="text-right num font-bold">£{s.costRate}/hr</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      ) : (
        <div className="space-y-4">
          <section className="ion-card p-6 flex items-center gap-3">
            <Button variant="secondary" size="sm" onClick={() => setSelectedId(null)}>
              <ArrowLeft className="w-3.5 h-3.5" /> Back to subcontractors
            </Button>
            <Avatar initials={active.code} color={active.avatarColor} />
            <div>
              <h2 className="m-0 text-[20px] font-extrabold text-[var(--head)]">{active.name}</h2>
              <p className="m-0 text-xs text-[var(--muted)]">{active.trade || 'Specialist trade'}</p>
            </div>
          </section>

          <section className="ion-card overflow-hidden">
            <div className="ion-tabs">
              {(
                [
                  ['details', 'Details'],
                  ['contacts', 'Contacts'],
                  ['docs', 'Documents'],
                ] as const
              ).map(([k, l]) => (
                <button key={k} type="button" onClick={() => setTab(k)} className={`ion-tab ${tab === k ? 'on' : ''}`}>
                  {l}
                </button>
              ))}
            </div>
            <div className="p-6">
              {tab === 'details' && (
                <div className="grid sm:grid-cols-2 gap-4 text-xs">
                  <div className="p-4 rounded-[14px] bg-[var(--soft)]">
                    <span className="text-[var(--muted)]">Code</span>
                    <div className="text-sm font-bold text-[var(--head)] mt-0.5">{active.code}</div>
                  </div>
                  <div className="p-4 rounded-[14px] bg-[var(--soft)]">
                    <span className="text-[var(--muted)]">Trade</span>
                    <div className="text-sm font-bold text-[var(--head)] mt-0.5">{active.trade || '—'}</div>
                  </div>
                  <div className="p-4 rounded-[14px] bg-[var(--soft)]">
                    <span className="text-[var(--muted)]">Email</span>
                    <div className="text-sm font-bold text-[var(--head)] mt-0.5">{active.email || '—'}</div>
                  </div>
                  <div className="p-4 rounded-[14px] bg-[var(--soft)]">
                    <span className="text-[var(--muted)]">Hourly cost rate</span>
                    <div className="text-sm font-bold text-[var(--head)] mt-0.5 num">£{active.costRate}/hr</div>
                  </div>
                </div>
              )}
              {tab === 'contacts' && <ContactsTab entityType="subcontractor" entityId={active.id} />}
              {tab === 'docs' && <DocumentsTab entityType="subcontractor" entityId={active.id} />}
            </div>
          </section>
        </div>
      )}

      <Modal open={addOpen} onClose={() => setAddOpen(false)} title="Add subcontractor">
        <form onSubmit={createSub} className="space-y-3 text-xs">
          <input
            required
            value={code}
            onChange={(e) => setCode(e.target.value)}
            placeholder="Code (e.g. NWS)"
            className="w-full h-10 px-3 rounded-[12px] border border-[var(--line)]"
          />
          <input
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Company name"
            className="w-full h-10 px-3 rounded-[12px] border border-[var(--line)]"
          />
          <input
            value={trade}
            onChange={(e) => setTrade(e.target.value)}
            placeholder="Trade"
            className="w-full h-10 px-3 rounded-[12px] border border-[var(--line)]"
          />
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="Orders email"
            className="w-full h-10 px-3 rounded-[12px] border border-[var(--line)]"
          />
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" type="button" onClick={() => setAddOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">Create subcontractor</Button>
          </div>
        </form>
      </Modal>
    </Layout>
  );
}
