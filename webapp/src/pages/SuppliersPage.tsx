import React, { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, Plus, Trash2 } from 'lucide-react';
import { Layout } from '../components/Layout';
import { AlphaJumpBar } from '../components/records/AlphaJumpBar';
import { ContactsTab } from '../components/records/ContactsTab';
import { DocumentsTab } from '../components/records/DocumentsTab';
import { Button, EmptyState, Modal, SearchInput } from '../components/ui';
import { api } from '../lib/api';
import { formatGBP } from '../lib/constants';
import { exportToCsv } from '../lib/csv';

interface CatalogueItem {
  code?: string;
  name: string;
  unitCost: number;
}

interface SupplierRow {
  id: number;
  name: string;
  accountCode?: string | null;
  category?: string | null;
  contactName?: string | null;
  email?: string | null;
  phone?: string | null;
  website?: string | null;
  vatNumber?: string | null;
  companyNumber?: string | null;
  paymentTerms?: string;
  creditLimit?: number;
  catalogueJson?: CatalogueItem[] | null;
  notes?: string | null;
}

export function SuppliersPage() {
  const [suppliers, setSuppliers] = useState<SupplierRow[]>([]);
  const [q, setQ] = useState('');
  const [letter, setLetter] = useState('');
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [detail, setDetail] = useState<SupplierRow | null>(null);
  const [tab, setTab] = useState<'details' | 'contacts' | 'catalogue' | 'docs'>('details');

  const [addOpen, setAddOpen] = useState(false);
  const [newName, setNewName] = useState('');
  const [newCode, setNewCode] = useState('');
  const [newCat, setNewCat] = useState('');

  const [catSku, setCatSku] = useState('');
  const [catName, setCatName] = useState('');
  const [catCost, setCatCost] = useState('0');

  async function load() {
    const rows = await api<SupplierRow[]>('/suppliers');
    setSuppliers(rows);
  }

  useEffect(() => {
    load();
  }, []);

  useEffect(() => {
    const found = suppliers.find((s) => s.id === selectedId) || null;
    setDetail(found ? { ...found } : null);
  }, [selectedId, suppliers]);

  const filtered = useMemo(() => {
    const term = q.trim().toLowerCase();
    return suppliers.filter((s) => {
      if (letter && !s.name.toUpperCase().startsWith(letter)) return false;
      if (!term) return true;
      return `${s.name} ${s.category || ''} ${s.accountCode || ''}`.toLowerCase().includes(term);
    });
  }, [suppliers, q, letter]);

  async function createSupplier(e: React.FormEvent) {
    e.preventDefault();
    const created = await api<SupplierRow>('/suppliers', {
      method: 'POST',
      body: JSON.stringify({
        name: newName.trim(),
        accountCode: newCode.trim() || undefined,
        category: newCat.trim() || undefined,
      }),
    });
    setAddOpen(false);
    setNewName('');
    setNewCode('');
    setNewCat('');
    await load();
    setSelectedId(created.id);
    setTab('details');
  }

  async function saveDetail(e: React.FormEvent) {
    e.preventDefault();
    if (!detail) return;
    await api(`/suppliers/${detail.id}`, {
      method: 'PATCH',
      body: JSON.stringify({
        name: detail.name,
        accountCode: detail.accountCode || undefined,
        category: detail.category || undefined,
        email: detail.email || undefined,
        phone: detail.phone || undefined,
        website: detail.website || undefined,
        vatNumber: detail.vatNumber || undefined,
        paymentTerms: detail.paymentTerms || '30 days',
        creditLimit: Number(detail.creditLimit) || 0,
        notes: detail.notes || undefined,
        catalogueJson: detail.catalogueJson || [],
      }),
    });
    load();
  }

  async function addCatItem(e: React.FormEvent) {
    e.preventDefault();
    if (!detail || !catName.trim()) return;
    const next = [
      ...(detail.catalogueJson || []),
      { code: catSku.trim() || undefined, name: catName.trim(), unitCost: Number(catCost) || 0 },
    ];
    await api(`/suppliers/${detail.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ catalogueJson: next }),
    });
    setCatSku('');
    setCatName('');
    setCatCost('0');
    load();
  }

  return (
    <Layout title="Suppliers">
      {!detail ? (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <SearchInput value={q} onChange={setQ} placeholder="Search suppliers..." className="w-72" />
            <Button size="md" onClick={() => setAddOpen(true)}>
              <Plus className="w-4 h-4" /> New supplier
            </Button>
          </div>

          <section className="ion-card overflow-hidden">
            <AlphaJumpBar
              active={letter}
              onSelect={setLetter}
              total={filtered.length}
              onExportCsv={() =>
                exportToCsv(
                  `ionfm-suppliers-${new Date().toISOString().slice(0, 10)}.csv`,
                  ['Supplier', 'Account Ref', 'Category', 'Email', 'Phone', 'Terms'],
                  filtered.map((s) => [
                    s.name,
                    s.accountCode || '',
                    s.category || '',
                    s.email || '',
                    s.phone || '',
                    s.paymentTerms || '',
                  ]),
                )
              }
            />

            {filtered.length === 0 ? (
              <EmptyState message="No suppliers match" />
            ) : (
              <div className="overflow-x-auto">
                <table className="ion-table text-[13px]">
                  <thead>
                    <tr>
                      <th>Supplier</th>
                      <th>Account no.</th>
                      <th>Orders email</th>
                      <th>Phone</th>
                      <th>Terms</th>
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
                        <td className="font-bold text-[var(--head)]">{s.name}</td>
                        <td className="num text-[var(--muted)]">{s.accountCode || '—'}</td>
                        <td>{s.email || '—'}</td>
                        <td className="num">{s.phone || '—'}</td>
                        <td>{s.paymentTerms || '30 days'}</td>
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
              <ArrowLeft className="w-3.5 h-3.5" /> Back to suppliers
            </Button>
            <div>
              <h2 className="m-0 text-[20px] font-extrabold text-[var(--head)]">{detail.name}</h2>
              <p className="m-0 text-xs text-[var(--muted)]">
                Account {detail.accountCode || 'not set'} · {detail.paymentTerms || '30 days'}
              </p>
            </div>
          </section>

          <section className="ion-card overflow-hidden">
            <div className="ion-tabs">
              {(
                [
                  ['details', 'Details'],
                  ['contacts', 'Contacts'],
                  ['catalogue', `Catalogue (${(detail.catalogueJson || []).length})`],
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
                <form onSubmit={saveDetail} className="grid sm:grid-cols-2 gap-4 text-xs">
                  <div>
                    <label className="block font-bold text-[var(--head)] mb-1">Supplier name</label>
                    <input
                      value={detail.name}
                      onChange={(e) => setDetail({ ...detail, name: e.target.value })}
                      className="w-full h-10 px-3 rounded-[12px] border border-[var(--line)]"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-[var(--head)] mb-1">Account ref</label>
                    <input
                      value={detail.accountCode || ''}
                      onChange={(e) => setDetail({ ...detail, accountCode: e.target.value })}
                      className="w-full h-10 px-3 rounded-[12px] border border-[var(--line)]"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-[var(--head)] mb-1">Orders email</label>
                    <input
                      value={detail.email || ''}
                      onChange={(e) => setDetail({ ...detail, email: e.target.value })}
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
                    <label className="block font-bold text-[var(--head)] mb-1">Payment terms</label>
                    <input
                      value={detail.paymentTerms || '30 days'}
                      onChange={(e) => setDetail({ ...detail, paymentTerms: e.target.value })}
                      className="w-full h-10 px-3 rounded-[12px] border border-[var(--line)]"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-[var(--head)] mb-1">Credit limit (£)</label>
                    <input
                      type="number"
                      value={detail.creditLimit ?? 0}
                      onChange={(e) => setDetail({ ...detail, creditLimit: Number(e.target.value) })}
                      className="w-full h-10 px-3 rounded-[12px] border border-[var(--line)] num"
                    />
                  </div>
                  <div className="sm:col-span-2 flex justify-end">
                    <Button type="submit">Save supplier</Button>
                  </div>
                </form>
              )}

              {tab === 'contacts' && <ContactsTab entityType="supplier" entityId={detail.id} />}

              {tab === 'catalogue' && (
                <div className="space-y-4">
                  <form onSubmit={addCatItem} className="grid sm:grid-cols-4 gap-2 text-xs">
                    <input
                      value={catSku}
                      onChange={(e) => setCatSku(e.target.value)}
                      placeholder="SKU / Part no."
                      className="h-10 px-3 rounded-[12px] border border-[var(--line)]"
                    />
                    <input
                      required
                      value={catName}
                      onChange={(e) => setCatName(e.target.value)}
                      placeholder="Item name"
                      className="sm:col-span-2 h-10 px-3 rounded-[12px] border border-[var(--line)]"
                    />
                    <div className="flex gap-2">
                      <input
                        type="number"
                        step="0.01"
                        value={catCost}
                        onChange={(e) => setCatCost(e.target.value)}
                        placeholder="£"
                        className="flex-1 h-10 px-3 rounded-[12px] border border-[var(--line)] num"
                      />
                      <Button type="submit" size="sm" className="h-10">
                        Add
                      </Button>
                    </div>
                  </form>

                  <table className="ion-table text-xs">
                    <thead>
                      <tr>
                        <th>Code</th>
                        <th>Description</th>
                        <th className="text-right">Unit cost</th>
                        <th className="text-right">Remove</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(detail.catalogueJson || []).map((c, idx) => (
                        <tr key={idx}>
                          <td className="num text-[var(--muted)]">{c.code || '—'}</td>
                          <td className="font-bold">{c.name}</td>
                          <td className="text-right num font-bold">{formatGBP(c.unitCost)}</td>
                          <td className="text-right">
                            <button
                              type="button"
                              onClick={async () => {
                                const next = (detail.catalogueJson || []).filter((_, i) => i !== idx);
                                await api(`/suppliers/${detail.id}`, {
                                  method: 'PATCH',
                                  body: JSON.stringify({ catalogueJson: next }),
                                });
                                load();
                              }}
                              className="p-1 text-[var(--redInk)] cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {tab === 'docs' && <DocumentsTab entityType="supplier" entityId={detail.id} />}
            </div>
          </section>
        </div>
      )}

      <Modal open={addOpen} onClose={() => setAddOpen(false)} title="Add supplier">
        <form onSubmit={createSupplier} className="space-y-3 text-xs">
          <input
            required
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="Supplier name"
            className="w-full h-10 px-3 rounded-[12px] border border-[var(--line)]"
          />
          <input
            value={newCode}
            onChange={(e) => setNewCode(e.target.value)}
            placeholder="Account code"
            className="w-full h-10 px-3 rounded-[12px] border border-[var(--line)]"
          />
          <input
            value={newCat}
            onChange={(e) => setNewCat(e.target.value)}
            placeholder="Category (Electrical, Fire, Security)"
            className="w-full h-10 px-3 rounded-[12px] border border-[var(--line)]"
          />
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" type="button" onClick={() => setAddOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">Create supplier</Button>
          </div>
        </form>
      </Modal>
    </Layout>
  );
}
