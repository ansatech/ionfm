import React, { useEffect, useMemo, useState } from 'react';
import { Plus } from 'lucide-react';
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
    if (!selectedId && rows[0]) setSelectedId(rows[0].id);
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
  }

  return (
    <Layout title="Subcontractors">
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <SearchInput value={q} onChange={setQ} placeholder="Search subcontractors..." />
          <Button onClick={() => setAddOpen(true)}>
            <Plus className="w-3.5 h-3.5" /> Add Subcontractor
          </Button>
        </div>

        <AlphaJumpBar
          active={letter}
          onSelect={setLetter}
          total={filtered.length}
          onExportCsv={() =>
            exportToCsv(
              `ionfm-subcontractors-${new Date().toISOString().slice(0, 10)}.csv`,
              ['Code', 'Company', 'Trade', 'Email', 'Phone', 'Rate'],
              filtered.map((s) => [s.code, s.name, s.trade || '', s.email || '', s.phone || '', s.hourlyRate]),
            )
          }
        />

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-4 bg-white rounded-xl border border-[var(--line)] overflow-hidden h-fit">
            {filtered.length === 0 ? (
              <EmptyState message="No subcontractors found" />
            ) : (
              <div className="divide-y divide-[var(--line2)]">
                {filtered.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setSelectedId(s.id)}
                    className={`w-full text-left px-4 py-3 flex items-center gap-3 text-xs ${
                      selectedId === s.id ? 'bg-[var(--limeSoft)]' : 'hover:bg-[var(--soft)]'
                    }`}
                  >
                    <Avatar initials={s.code} color={s.avatarColor} />
                    <div>
                      <div className="font-bold text-[var(--head)]">{s.name}</div>
                      <div className="text-[11px] text-[var(--muted)]">{s.trade || 'Specialist'}</div>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="lg:col-span-8 bg-white rounded-xl border border-[var(--line)] p-5 text-xs">
            {!active ? (
              <EmptyState message="Select a subcontractor" />
            ) : (
              <div className="space-y-4">
                <div className="flex items-center gap-3 pb-3 border-b border-[var(--line2)]">
                  <Avatar initials={active.code} color={active.avatarColor} />
                  <div>
                    <h2 className="text-lg font-bold text-[var(--head)]">{active.name}</h2>
                    <div className="text-[var(--muted)]">{active.trade || 'Subcontractor'}</div>
                  </div>
                </div>

                <div className="flex gap-1 border-b border-[var(--line2)]">
                  {(
                    [
                      ['details', 'Company & rates'],
                      ['contacts', 'Contacts'],
                      ['docs', 'Compliance docs'],
                    ] as const
                  ).map(([k, lbl]) => (
                    <button
                      key={k}
                      type="button"
                      onClick={() => setTab(k)}
                      className={`px-3 py-1.5 font-semibold border-b-2 ${
                        tab === k ? 'border-[var(--lime)] text-[var(--head)]' : 'border-transparent text-[var(--muted)]'
                      }`}
                    >
                      {lbl}
                    </button>
                  ))}
                </div>

                {tab === 'details' && (
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <div className="text-[var(--muted)]">Contact</div>
                      <div className="font-bold text-[var(--head)]">{active.contactName || '—'}</div>
                    </div>
                    <div>
                      <div className="text-[var(--muted)]">Email / Phone</div>
                      <div className="font-bold text-[var(--head)]">
                        {active.email || '—'} {active.phone ? `· ${active.phone}` : ''}
                      </div>
                    </div>
                    <div>
                      <div className="text-[var(--muted)]">Hourly Rate</div>
                      <div className="font-bold text-[var(--head)]">£{active.hourlyRate}</div>
                    </div>
                  </div>
                )}

                {tab === 'contacts' && <ContactsTab entityType="subcontractor" entityId={active.id} />}
                {tab === 'docs' && <DocumentsTab entityType="subcontractor" entityId={active.id} />}
              </div>
            )}
          </div>
        </div>
      </div>

      <Modal open={addOpen} title="Add Subcontractor" onClose={() => setAddOpen(false)}>
        <form onSubmit={createSub} className="space-y-3 text-xs">
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block font-semibold mb-1">Code *</label>
              <input required value={code} onChange={(e) => setCode(e.target.value)} className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--line)]" />
            </div>
            <div>
              <label className="block font-semibold mb-1">Company Name *</label>
              <input required value={name} onChange={(e) => setName(e.target.value)} className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--line)]" />
            </div>
            <div>
              <label className="block font-semibold mb-1">Trade</label>
              <input value={trade} onChange={(e) => setTrade(e.target.value)} className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--line)]" />
            </div>
            <div>
              <label className="block font-semibold mb-1">Email</label>
              <input value={email} onChange={(e) => setEmail(e.target.value)} className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--line)]" />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setAddOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">Save</Button>
          </div>
        </form>
      </Modal>
    </Layout>
  );
}
