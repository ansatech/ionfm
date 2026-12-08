import React, { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowLeft, Plus } from 'lucide-react';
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

type ClientTab = 'details' | 'contacts' | 'rates' | 'sites' | 'history' | 'docs';

export function ClientsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [clients, setClients] = useState<ClientRow[]>([]);
  const [q, setQ] = useState('');
  const [letter, setLetter] = useState('');
  const [selectedId, setSelectedId] = useState<number | null>(() => {
    const p = Number(searchParams.get('id'));
    return p > 0 ? p : null;
  });
  const [detail, setDetail] = useState<ClientDetail | null>(null);
  const [tab, setTab] = useState<ClientTab>('details');
  const [openAdd, setOpenAdd] = useState(false);

  const [newName, setNewName] = useState('');
  const [newRef, setNewRef] = useState('');
  const [newEmail, setNewEmail] = useState('');

  async function load() {
    const rows = await api<ClientRow[]>('/clients');
    setClients(rows);
  }

  useEffect(() => {
    load();
  }, []);

  useEffect(() => {
    const p = Number(searchParams.get('id'));
    if (p > 0) setSelectedId(p);
  }, [searchParams]);

  useEffect(() => {
    if (!selectedId) {
      setDetail(null);
      return;
    }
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
    setTab('details');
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
      {!selectedId || !detail ? (
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <SearchInput value={q} onChange={setQ} placeholder="Search clients..." className="w-72" />
            <Button size="md" onClick={() => setOpenAdd(true)}>
              <Plus className="w-4 h-4" /> New client
            </Button>
          </div>

          <section className="ion-card overflow-hidden">
            <AlphaJumpBar
              active={letter}
              onSelect={setLetter}
              total={filtered.length}
              onExportCsv={() =>
                exportToCsv(
                  `ionfm-clients-${new Date().toISOString().slice(0, 10)}.csv`,
                  ['Client', 'Account Ref', 'Invoice Email', 'Terms (days)', 'Sites', 'Jobs'],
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

            {filtered.length === 0 ? (
              <EmptyState message="No clients match" />
            ) : (
              <div className="overflow-x-auto">
                <table className="ion-table text-[13px]">
                  <thead>
                    <tr>
                      <th>Client</th>
                      <th>Account ref</th>
                      <th>Invoice email</th>
                      <th>Sites</th>
                      <th>Jobs</th>
                      <th>Terms</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filtered.map((c) => (
                      <tr
                        key={c.id}
                        onClick={() => {
                          setSelectedId(c.id);
                          setTab('details');
                        }}
                        className="cursor-pointer"
                      >
                        <td className="font-bold text-[var(--head)]">{c.name}</td>
                        <td className="num text-[var(--muted)]">{c.accountRef || '—'}</td>
                        <td className="text-[var(--ink)]">{c.invoiceEmail || '—'}</td>
                        <td className="num">{c._count?.sites ?? 0}</td>
                        <td className="num">{c._count?.jobs ?? 0}</td>
                        <td>{c.paymentTermsDays} days</td>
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
          <section className="ion-card p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    setSelectedId(null);
                    setSearchParams({});
                  }}
                >
                  <ArrowLeft className="w-3.5 h-3.5" /> Back to clients
                </Button>
                <div>
                  <h2 className="m-0 text-[22px] font-extrabold text-[var(--head)]">{detail.name}</h2>
                  <p className="m-0 text-xs text-[var(--muted)]">
                    Ref: {detail.accountRef || '—'} · {detail.sites.length} site(s) · {detail.jobs.length} job(s)
                  </p>
                </div>
              </div>
            </div>
          </section>

          <section className="ion-card overflow-hidden">
            <div className="ion-tabs">
              {(
                [
                  ['details', 'Details'],
                  ['contacts', 'Contacts'],
                  ['rates', 'Rates & terms'],
                  ['sites', `Sites (${detail.sites.length})`],
                  ['history', `History (${detail.jobs.length})`],
                  ['docs', 'Documents'],
                ] as [ClientTab, string][]
              ).map(([k, l]) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setTab(k)}
                  className={`ion-tab ${tab === k ? 'on' : ''}`}
                >
                  {l}
                </button>
              ))}
            </div>

            <div className="p-6">
              {tab === 'details' && (
                <form onSubmit={saveDetail} className="grid sm:grid-cols-2 gap-4 text-xs">
                  <div>
                    <label className="block font-bold text-[var(--head)] mb-1">Client name</label>
                    <input
                      value={detail.name}
                      onChange={(e) => setDetail({ ...detail, name: e.target.value })}
                      className="w-full h-10 px-3 rounded-[12px] border border-[var(--line)]"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-[var(--head)] mb-1">Account ref</label>
                    <input
                      value={detail.accountRef || ''}
                      onChange={(e) => setDetail({ ...detail, accountRef: e.target.value })}
                      className="w-full h-10 px-3 rounded-[12px] border border-[var(--line)]"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-[var(--head)] mb-1">Invoice email</label>
                    <input
                      value={detail.invoiceEmail || ''}
                      onChange={(e) => setDetail({ ...detail, invoiceEmail: e.target.value })}
                      className="w-full h-10 px-3 rounded-[12px] border border-[var(--line)]"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-[var(--head)] mb-1">Phone</label>
                    <input
                      value={detail.phone || ''}
                      onChange={(e) => setDetail({ ...detail, phone: e.target.value })}
                      className="w-full h-10 px-3 rounded-[12px] border border-[var(--line)]"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-[var(--head)] mb-1">VAT number</label>
                    <input
                      value={detail.vatNumber || ''}
                      onChange={(e) => setDetail({ ...detail, vatNumber: e.target.value })}
                      className="w-full h-10 px-3 rounded-[12px] border border-[var(--line)]"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-[var(--head)] mb-1">Company number</label>
                    <input
                      value={detail.companyNumber || ''}
                      onChange={(e) => setDetail({ ...detail, companyNumber: e.target.value })}
                      className="w-full h-10 px-3 rounded-[12px] border border-[var(--line)]"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block font-bold text-[var(--head)] mb-1">Billing address</label>
                    <input
                      value={detail.billingAddress || ''}
                      onChange={(e) => setDetail({ ...detail, billingAddress: e.target.value })}
                      className="w-full h-10 px-3 rounded-[12px] border border-[var(--line)]"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block font-bold text-[var(--head)] mb-1">Notes</label>
                    <textarea
                      rows={3}
                      value={detail.notes || ''}
                      onChange={(e) => setDetail({ ...detail, notes: e.target.value })}
                      className="w-full p-3 rounded-[12px] border border-[var(--line)]"
                    />
                  </div>
                  <div className="sm:col-span-2 flex justify-end">
                    <Button type="submit">Save client</Button>
                  </div>
                </form>
              )}

              {tab === 'contacts' && <ContactsTab entityType="client" entityId={detail.id} />}

              {tab === 'rates' && (
                <form onSubmit={saveDetail} className="grid sm:grid-cols-2 gap-4 text-xs">
                  <div>
                    <label className="block font-bold text-[var(--head)] mb-1">Call-out rate (£)</label>
                    <input
                      type="number"
                      step="0.01"
                      value={detail.calloutRate ?? 85}
                      onChange={(e) => setDetail({ ...detail, calloutRate: Number(e.target.value) })}
                      className="w-full h-10 px-3 rounded-[12px] border border-[var(--line)] num"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-[var(--head)] mb-1">Hourly rate (£)</label>
                    <input
                      type="number"
                      step="0.01"
                      value={detail.hourlyRate ?? 55}
                      onChange={(e) => setDetail({ ...detail, hourlyRate: Number(e.target.value) })}
                      className="w-full h-10 px-3 rounded-[12px] border border-[var(--line)] num"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-[var(--head)] mb-1">Payment terms (days)</label>
                    <input
                      type="number"
                      value={detail.paymentTermsDays}
                      onChange={(e) => setDetail({ ...detail, paymentTermsDays: Number(e.target.value) })}
                      className="w-full h-10 px-3 rounded-[12px] border border-[var(--line)] num"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-[var(--head)] mb-1">PO rule</label>
                    <input
                      value={detail.poRule || 'PO required before invoicing'}
                      onChange={(e) => setDetail({ ...detail, poRule: e.target.value })}
                      className="w-full h-10 px-3 rounded-[12px] border border-[var(--line)]"
                    />
                  </div>
                  <label className="flex items-center gap-2 font-bold text-[var(--head)] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={detail.cisApplicable}
                      onChange={(e) => setDetail({ ...detail, cisApplicable: e.target.checked })}
                    />
                    CIS applicable
                  </label>
                  <div className="sm:col-span-2 flex justify-end">
                    <Button type="submit">Save rates</Button>
                  </div>
                </form>
              )}

              {tab === 'sites' && (
                <table className="ion-table text-xs">
                  <thead>
                    <tr>
                      <th>Site</th>
                      <th>Address</th>
                      <th>Postcode</th>
                    </tr>
                  </thead>
                  <tbody>
                    {detail.sites.map((s) => (
                      <tr key={s.id}>
                        <td className="font-bold text-[var(--head)]">
                          <Link to={`/sites/${s.id}`} className="hover:underline">
                            {s.name}
                          </Link>
                        </td>
                        <td>{s.address || '—'}</td>
                        <td className="num">{s.postcode || '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}

              {tab === 'history' && (
                <div className="space-y-6">
                  <table className="ion-table text-xs">
                    <thead>
                      <tr>
                        <th>Job #</th>
                        <th>Title</th>
                        <th>Site</th>
                        <th>Status</th>
                        <th className="text-right">Value</th>
                      </tr>
                    </thead>
                    <tbody>
                      {detail.jobs.map((j) => (
                        <tr key={j.id}>
                          <td className="font-bold num">
                            <Link to={`/jobs/${j.jobNumber}`} className="hover:underline">
                              #{j.jobNumber}
                            </Link>
                          </td>
                          <td>{j.name}</td>
                          <td>{j.site?.name || '—'}</td>
                          <td>{j.status}</td>
                          <td className="text-right num font-bold">{formatGBP(j.value)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>

                  {detail.invoices.length > 0 && (
                    <table className="ion-table text-xs">
                      <thead>
                        <tr>
                          <th>Invoice #</th>
                          <th>Issued</th>
                          <th>Status</th>
                          <th className="text-right">Total</th>
                        </tr>
                      </thead>
                      <tbody>
                        {detail.invoices.map((inv) => (
                          <tr key={inv.id}>
                            <td className="font-bold num">{inv.invoiceNumber}</td>
                            <td className="num">{formatDateShort(inv.createdAt)}</td>
                            <td>{inv.status}</td>
                            <td className="text-right num font-bold">{formatGBP(inv.total)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </div>
              )}

              {tab === 'docs' && <DocumentsTab entityType="client" entityId={detail.id} />}
            </div>
          </section>
        </div>
      )}

      <Modal open={openAdd} onClose={() => setOpenAdd(false)} title="Add client">
        <form onSubmit={createClient} className="space-y-3 text-xs">
          <input
            required
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="Client name"
            className="w-full h-10 px-3 rounded-[12px] border border-[var(--line)]"
          />
          <input
            value={newRef}
            onChange={(e) => setNewRef(e.target.value)}
            placeholder="Account ref (optional)"
            className="w-full h-10 px-3 rounded-[12px] border border-[var(--line)]"
          />
          <input
            type="email"
            value={newEmail}
            onChange={(e) => setNewEmail(e.target.value)}
            placeholder="Invoice email (optional)"
            className="w-full h-10 px-3 rounded-[12px] border border-[var(--line)]"
          />
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" type="button" onClick={() => setOpenAdd(false)}>
              Cancel
            </Button>
            <Button type="submit">Create client</Button>
          </div>
        </form>
      </Modal>
    </Layout>
  );
}
