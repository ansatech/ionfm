import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus } from 'lucide-react';
import { Layout } from '../components/Layout';
import { AlphaJumpBar } from '../components/records/AlphaJumpBar';
import { ContactsTab } from '../components/records/ContactsTab';
import { DocumentsTab } from '../components/records/DocumentsTab';
import { Button, EmptyState, Modal, SearchInput } from '../components/ui';
import { api } from '../lib/api';
import { formatDateShort, formatGBP } from '../lib/constants';
import { exportToCsv } from '../lib/csv';

interface ClientRow {
  id: number;
  name: string;
  accountRef?: string | null;
  invoiceEmail?: string | null;
  cisApplicable: boolean;
  paymentTermsDays: number;
  notes?: string | null;
  vatNumber?: string | null;
  companyNumber?: string | null;
  website?: string | null;
  phone?: string | null;
  billingAddress?: string | null;
  vatTreatment?: string;
  poRule?: string;
  calloutRate?: number;
  hourlyRate?: number;
  _count?: { sites: number; jobs: number };
}

interface ClientDetail extends ClientRow {
  sites: { id: number; name: string; postcode?: string | null; address?: string | null }[];
  jobs: { id: number; jobNumber: number; name: string; status: string; value: number; site?: { name: string } }[];
  quotes: { id: number; quoteNumber: string; title: string; status: string; total: number }[];
  invoices: { id: number; invoiceNumber: string; status: string; total: number; createdAt: string }[];
}

type ClientTab = 'details' | 'contacts' | 'rates' | 'sites' | 'jobs' | 'finance' | 'docs';

export function ClientsPage() {
  const [clients, setClients] = useState<ClientRow[]>([]);
  const [q, setQ] = useState('');
  const [letter, setLetter] = useState('');
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [detail, setDetail] = useState<ClientDetail | null>(null);
  const [tab, setTab] = useState<ClientTab>('details');
  const [openAdd, setOpenAdd] = useState(false);

  const [newName, setNewName] = useState('');
  const [newRef, setNewRef] = useState('');
  const [newEmail, setNewEmail] = useState('');

  async function load() {
    const rows = await api<ClientRow[]>('/clients');
    setClients(rows);
    if (!selectedId && rows[0]) setSelectedId(rows[0].id);
  }

  useEffect(() => {
    load();
  }, []);

  useEffect(() => {
    if (!selectedId) return setDetail(null);
    api<ClientDetail>(`/clients/${selectedId}`).then(setDetail).catch(() => setDetail(null));
  }, [selectedId]);

  const filtered = useMemo(() => {
    const s = q.trim().toLowerCase();
    return clients.filter((c) => {
      if (letter && !c.name.toUpperCase().startsWith(letter)) return false;
      if (!s) return true;
      return `${c.name} ${c.accountRef || ''} ${c.invoiceEmail || ''}`.toLowerCase().includes(s);
    });
  }, [clients, q, letter]);

  async function createClient(e: React.FormEvent) {
    e.preventDefault();
    const created = await api<ClientRow>('/clients', {
      method: 'POST',
      body: JSON.stringify({
        name: newName.trim(),
        accountRef: newRef.trim() || undefined,
        invoiceEmail: newEmail.trim() || undefined,
      }),
    });
    setOpenAdd(false);
    setNewName('');
    setNewRef('');
    setNewEmail('');
    await load();
    setSelectedId(created.id);
  }

  async function saveDetail(e: React.FormEvent) {
    e.preventDefault();
    if (!detail) return;
    const updated = await api<ClientDetail>(`/clients/${detail.id}`, {
      method: 'PATCH',
      body: JSON.stringify({
        name: detail.name,
        accountRef: detail.accountRef || undefined,
        invoiceEmail: detail.invoiceEmail || undefined,
        phone: detail.phone || undefined,
        website: detail.website || undefined,
        billingAddress: detail.billingAddress || undefined,
        vatNumber: detail.vatNumber || undefined,
        companyNumber: detail.companyNumber || undefined,
        vatTreatment: detail.vatTreatment || 'Standard 20%',
        poRule: detail.poRule || 'PO required',
        paymentTermsDays: Number(detail.paymentTermsDays) || 30,
        cisApplicable: detail.cisApplicable,
        calloutRate: Number(detail.calloutRate) || 85,
        hourlyRate: Number(detail.hourlyRate) || 55,
        notes: detail.notes || undefined,
      }),
    });
    setDetail((d) => (d ? { ...d, ...updated } : d));
    load();
  }

  return (
    <Layout title="Clients">
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <SearchInput value={q} onChange={setQ} placeholder="Search clients..." />
          <Button onClick={() => setOpenAdd(true)}>
            <Plus className="w-3.5 h-3.5" /> Add Client
          </Button>
        </div>

        <AlphaJumpBar
          active={letter}
          onSelect={setLetter}
          total={filtered.length}
          onExportCsv={() =>
            exportToCsv(
              `ionfm-clients-${new Date().toISOString().slice(0, 10)}.csv`,
              ['Name', 'Account Ref', 'Invoice Email', 'Terms Days', 'Sites', 'Jobs'],
              filtered.map((c) => [
                c.name,
                c.accountRef || '',
                c.invoiceEmail || '',
                c.paymentTermsDays,
                c._count?.sites ?? 0,
                c._count?.jobs ?? 0,
              ]),
            )
          }
        />

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Left directory */}
          <div className="lg:col-span-4 bg-white rounded-xl border border-[var(--line)] overflow-hidden h-fit">
            {filtered.length === 0 ? (
              <EmptyState message="No clients match filter" />
            ) : (
              <div className="divide-y divide-[var(--line2)] max-h-[680px] overflow-y-auto">
                {filtered.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setSelectedId(c.id)}
                    className={`w-full text-left px-4 py-3 text-xs transition-colors ${
                      selectedId === c.id ? 'bg-[var(--limeSoft)]' : 'hover:bg-[var(--soft)]'
                    }`}
                  >
                    <div className="font-bold text-[var(--head)]">{c.name}</div>
                    <div className="text-[11px] text-[var(--muted)]">
                      {c.accountRef || 'No ref'} · {c._count?.sites ?? 0} sites · {c._count?.jobs ?? 0} jobs
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Right multi-tab workspace */}
          <div className="lg:col-span-8 bg-white rounded-xl border border-[var(--line)] p-5">
            {!detail ? (
              <EmptyState message="Select a client to view details" />
            ) : (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[var(--line2)]">
                  <div>
                    <h2 className="text-lg font-bold text-[var(--head)]">{detail.name}</h2>
                    <div className="text-xs text-[var(--muted)]">
                      {detail.accountRef || 'No account ref'} · {detail.paymentTermsDays} day terms
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap gap-1 border-b border-[var(--line2)]">
                  {(
                    [
                      ['details', 'Details'],
                      ['contacts', 'Contacts'],
                      ['rates', 'Rates & billing'],
                      ['sites', `Sites (${detail.sites.length})`],
                      ['jobs', `Jobs (${detail.jobs.length})`],
                      ['finance', `Invoices & quotes`],
                      ['docs', 'Documents'],
                    ] as [ClientTab, string][]
                  ).map(([k, lbl]) => (
                    <button
                      key={k}
                      type="button"
                      onClick={() => setTab(k)}
                      className={`px-3 py-1.5 text-xs font-semibold border-b-2 ${
                        tab === k
                          ? 'border-[var(--lime)] text-[var(--head)]'
                          : 'border-transparent text-[var(--muted)] hover:text-[var(--head)]'
                      }`}
                    >
                      {lbl}
                    </button>
                  ))}
                </div>

                {tab === 'details' && (
                  <form onSubmit={saveDetail} className="space-y-3 text-xs">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block font-semibold text-[var(--head)] mb-1">Client Name</label>
                        <input
                          required
                          value={detail.name}
                          onChange={(e) => setDetail({ ...detail, name: e.target.value })}
                          className="w-full px-3 py-1.5 rounded-lg border border-[var(--line)]"
                        />
                      </div>
                      <div>
                        <label className="block font-semibold text-[var(--head)] mb-1">Account Ref</label>
                        <input
                          value={detail.accountRef || ''}
                          onChange={(e) => setDetail({ ...detail, accountRef: e.target.value })}
                          className="w-full px-3 py-1.5 rounded-lg border border-[var(--line)]"
                        />
                      </div>
                      <div>
                        <label className="block font-semibold text-[var(--head)] mb-1">Phone</label>
                        <input
                          value={detail.phone || ''}
                          onChange={(e) => setDetail({ ...detail, phone: e.target.value })}
                          className="w-full px-3 py-1.5 rounded-lg border border-[var(--line)]"
                        />
                      </div>
                      <div>
                        <label className="block font-semibold text-[var(--head)] mb-1">Website</label>
                        <input
                          value={detail.website || ''}
                          onChange={(e) => setDetail({ ...detail, website: e.target.value })}
                          className="w-full px-3 py-1.5 rounded-lg border border-[var(--line)]"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="block font-semibold text-[var(--head)] mb-1">Billing Address</label>
                      <input
                        value={detail.billingAddress || ''}
                        onChange={(e) => setDetail({ ...detail, billingAddress: e.target.value })}
                        className="w-full px-3 py-1.5 rounded-lg border border-[var(--line)]"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold text-[var(--head)] mb-1">Notes</label>
                      <textarea
                        rows={3}
                        value={detail.notes || ''}
                        onChange={(e) => setDetail({ ...detail, notes: e.target.value })}
                        className="w-full px-3 py-1.5 rounded-lg border border-[var(--line)]"
                      />
                    </div>
                    <Button type="submit">Save Client Details</Button>
                  </form>
                )}

                {tab === 'contacts' && <ContactsTab entityType="client" entityId={detail.id} />}

                {tab === 'rates' && (
                  <form onSubmit={saveDetail} className="space-y-3 text-xs">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block font-semibold text-[var(--head)] mb-1">Invoice Email</label>
                        <input
                          value={detail.invoiceEmail || ''}
                          onChange={(e) => setDetail({ ...detail, invoiceEmail: e.target.value })}
                          className="w-full px-3 py-1.5 rounded-lg border border-[var(--line)]"
                        />
                      </div>
                      <div>
                        <label className="block font-semibold text-[var(--head)] mb-1">PO Rule</label>
                        <select
                          value={detail.poRule || 'PO required'}
                          onChange={(e) => setDetail({ ...detail, poRule: e.target.value })}
                          className="w-full px-3 py-1.5 rounded-lg border border-[var(--line)] bg-white"
                        >
                          <option value="PO required">PO required</option>
                          <option value="PO optional">PO optional</option>
                          <option value="Contract blanket PO">Contract blanket PO</option>
                        </select>
                      </div>
                      <div>
                        <label className="block font-semibold text-[var(--head)] mb-1">VAT Number</label>
                        <input
                          value={detail.vatNumber || ''}
                          onChange={(e) => setDetail({ ...detail, vatNumber: e.target.value })}
                          className="w-full px-3 py-1.5 rounded-lg border border-[var(--line)]"
                        />
                      </div>
                      <div>
                        <label className="block font-semibold text-[var(--head)] mb-1">Company Number</label>
                        <input
                          value={detail.companyNumber || ''}
                          onChange={(e) => setDetail({ ...detail, companyNumber: e.target.value })}
                          className="w-full px-3 py-1.5 rounded-lg border border-[var(--line)]"
                        />
                      </div>
                      <div>
                        <label className="block font-semibold text-[var(--head)] mb-1">Payment Terms (days)</label>
                        <input
                          type="number"
                          value={detail.paymentTermsDays}
                          onChange={(e) => setDetail({ ...detail, paymentTermsDays: Number(e.target.value) || 0 })}
                          className="w-full px-3 py-1.5 rounded-lg border border-[var(--line)]"
                        />
                      </div>
                      <div>
                        <label className="block font-semibold text-[var(--head)] mb-1">VAT Treatment</label>
                        <select
                          value={detail.vatTreatment || 'Standard 20%'}
                          onChange={(e) => setDetail({ ...detail, vatTreatment: e.target.value })}
                          className="w-full px-3 py-1.5 rounded-lg border border-[var(--line)] bg-white"
                        >
                          <option value="Standard 20%">Standard 20%</option>
                          <option value="Reverse charge">Reverse charge</option>
                          <option value="Zero rated">Zero rated</option>
                        </select>
                      </div>
                      <div>
                        <label className="block font-semibold text-[var(--head)] mb-1">Call-out Rate (£)</label>
                        <input
                          type="number"
                          step="0.01"
                          value={detail.calloutRate ?? 85}
                          onChange={(e) => setDetail({ ...detail, calloutRate: Number(e.target.value) || 0 })}
                          className="w-full px-3 py-1.5 rounded-lg border border-[var(--line)]"
                        />
                      </div>
                      <div>
                        <label className="block font-semibold text-[var(--head)] mb-1">Hourly Rate (£)</label>
                        <input
                          type="number"
                          step="0.01"
                          value={detail.hourlyRate ?? 55}
                          onChange={(e) => setDetail({ ...detail, hourlyRate: Number(e.target.value) || 0 })}
                          className="w-full px-3 py-1.5 rounded-lg border border-[var(--line)]"
                        />
                      </div>
                    </div>
                    <label className="inline-flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={detail.cisApplicable}
                        onChange={(e) => setDetail({ ...detail, cisApplicable: e.target.checked })}
                        className="accent-[var(--lime)]"
                      />
                      CIS Applicable
                    </label>
                    <div>
                      <Button type="submit">Save Rates & Billing</Button>
                    </div>
                  </form>
                )}

                {tab === 'sites' && (
                  <div className="divide-y divide-[var(--line2)] border border-[var(--line2)] rounded-xl text-xs">
                    {detail.sites.map((s) => (
                      <Link
                        key={s.id}
                        to={`/sites/${s.id}`}
                        className="p-3 flex items-center justify-between hover:bg-[var(--soft)]"
                      >
                        <div>
                          <div className="font-bold text-[var(--head)]">{s.name}</div>
                          <div className="text-[11px] text-[var(--muted)]">
                            {s.address} {s.postcode ? `· ${s.postcode}` : ''}
                          </div>
                        </div>
                        <span className="text-[var(--limeInk)] font-semibold">Open →</span>
                      </Link>
                    ))}
                  </div>
                )}

                {tab === 'jobs' && (
                  <div className="divide-y divide-[var(--line2)] border border-[var(--line2)] rounded-xl text-xs">
                    {detail.jobs.map((j) => (
                      <Link
                        key={j.id}
                        to={`/jobs/${j.jobNumber}`}
                        className="p-3 flex items-center justify-between hover:bg-[var(--soft)]"
                      >
                        <div>
                          <div className="font-bold text-[var(--head)]">
                            #{j.jobNumber} · {j.name}
                          </div>
                          <div className="text-[11px] text-[var(--muted)]">{j.site?.name} · {j.status}</div>
                        </div>
                        <span className="font-bold num">{formatGBP(j.value)}</span>
                      </Link>
                    ))}
                  </div>
                )}

                {tab === 'finance' && (
                  <div className="space-y-4 text-xs">
                    <div>
                      <div className="font-bold text-[var(--head)] mb-1.5">Invoices ({detail.invoices.length})</div>
                      <div className="divide-y divide-[var(--line2)] border border-[var(--line2)] rounded-xl">
                        {detail.invoices.map((inv) => (
                          <div key={inv.id} className="p-2.5 flex justify-between">
                            <span className="font-semibold">
                              {inv.invoiceNumber} · {inv.status} ({formatDateShort(inv.createdAt)})
                            </span>
                            <span className="font-bold num">{formatGBP(inv.total)}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                    <div>
                      <div className="font-bold text-[var(--head)] mb-1.5">Quotes ({detail.quotes.length})</div>
                      <div className="divide-y divide-[var(--line2)] border border-[var(--line2)] rounded-xl">
                        {detail.quotes.map((qt) => (
                          <div key={qt.id} className="p-2.5 flex justify-between">
                            <span className="font-semibold">
                              {qt.quoteNumber} · {qt.title} ({qt.status})
                            </span>
                            <span className="font-bold num">{formatGBP(qt.total)}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                )}

                {tab === 'docs' && <DocumentsTab entityType="client" entityId={detail.id} />}
              </div>
            )}
          </div>
        </div>
      </div>

      <Modal open={openAdd} title="New Client" onClose={() => setOpenAdd(false)}>
        <form onSubmit={createClient} className="space-y-3 text-xs">
          <div>
            <label className="block font-semibold text-[var(--head)] mb-1">Client Name *</label>
            <input
              required
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-[var(--line)]"
            />
          </div>
          <div>
            <label className="block font-semibold text-[var(--head)] mb-1">Account Ref</label>
            <input
              value={newRef}
              onChange={(e) => setNewRef(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-[var(--line)]"
            />
          </div>
          <div>
            <label className="block font-semibold text-[var(--head)] mb-1">Invoice Email</label>
            <input
              type="email"
              value={newEmail}
              onChange={(e) => setNewEmail(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-[var(--line)]"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setOpenAdd(false)}>
              Cancel
            </Button>
            <Button type="submit">Create Client</Button>
          </div>
        </form>
      </Modal>
    </Layout>
  );
}
