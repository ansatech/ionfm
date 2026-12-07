import React, { useEffect, useMemo, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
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

  // Catalogue item add
  const [catSku, setCatSku] = useState('');
  const [catName, setCatName] = useState('');
  const [catCost, setCatCost] = useState('0');

  async function load() {
    const rows = await api<SupplierRow[]>('/suppliers');
    setSuppliers(rows);
    if (!selectedId && rows[0]) setSelectedId(rows[0].id);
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
  }

  async function saveDetail(patch: Record<string, unknown>) {
    if (!detail) return;
    await api(`/suppliers/${detail.id}`, { method: 'PATCH', body: JSON.stringify(patch) });
    await load();
  }

  return (
    <Layout title="Suppliers">
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <SearchInput value={q} onChange={setQ} placeholder="Search suppliers..." />
          <Button onClick={() => setAddOpen(true)}>
            <Plus className="w-3.5 h-3.5" /> Add Supplier
          </Button>
        </div>

        <AlphaJumpBar
          active={letter}
          onSelect={setLetter}
          total={filtered.length}
          onExportCsv={() =>
            exportToCsv(
              `ionfm-suppliers-${new Date().toISOString().slice(0, 10)}.csv`,
              ['Name', 'Account Code', 'Category', 'Email', 'Phone', 'Payment Terms'],
              filtered.map((s) => [
                s.name,
                s.accountCode || '',
                s.category || '',
                s.email || '',
                s.phone || '',
                s.paymentTerms || '30 days',
              ]),
            )
          }
        />

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-4 bg-white rounded-xl border border-[var(--line)] overflow-hidden h-fit">
            {filtered.length === 0 ? (
              <EmptyState message="No suppliers found" />
            ) : (
              <div className="divide-y divide-[var(--line2)] max-h-[680px] overflow-y-auto">
                {filtered.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setSelectedId(s.id)}
                    className={`w-full text-left px-4 py-3 text-xs ${
                      selectedId === s.id ? 'bg-[var(--limeSoft)]' : 'hover:bg-[var(--soft)]'
                    }`}
                  >
                    <div className="font-bold text-[var(--head)]">{s.name}</div>
                    <div className="text-[11px] text-[var(--muted)]">
                      {s.category || 'General'} {s.accountCode ? `· ${s.accountCode}` : ''}
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="lg:col-span-8 bg-white rounded-xl border border-[var(--line)] p-5 text-xs">
            {!detail ? (
              <EmptyState message="Select a supplier" />
            ) : (
              <div className="space-y-4">
                <div className="pb-3 border-b border-[var(--line2)]">
                  <h2 className="text-lg font-bold text-[var(--head)]">{detail.name}</h2>
                  <div className="text-[var(--muted)]">
                    {detail.accountCode || 'No account code'} · {detail.paymentTerms || '30 days'}
                  </div>
                </div>

                <div className="flex flex-wrap gap-1 border-b border-[var(--line2)]">
                  {(
                    [
                      ['details', 'Details & terms'],
                      ['contacts', 'Contacts'],
                      ['catalogue', `Catalogue (${detail.catalogueJson?.length || 0})`],
                      ['docs', 'Documents'],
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
                  <div className="space-y-3">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <SField label="Account Code" val={detail.accountCode || ''} onChange={(v) => setDetail({ ...detail, accountCode: v })} />
                      <SField label="Category" val={detail.category || ''} onChange={(v) => setDetail({ ...detail, category: v })} />
                      <SField label="Phone" val={detail.phone || ''} onChange={(v) => setDetail({ ...detail, phone: v })} />
                      <SField label="Email" val={detail.email || ''} onChange={(v) => setDetail({ ...detail, email: v })} />
                      <SField label="VAT Number" val={detail.vatNumber || ''} onChange={(v) => setDetail({ ...detail, vatNumber: v })} />
                      <SField label="Payment Terms" val={detail.paymentTerms || '30 days'} onChange={(v) => setDetail({ ...detail, paymentTerms: v })} />
                      <SField
                        label="Credit Limit (£)"
                        type="number"
                        val={String(detail.creditLimit ?? 5000)}
                        onChange={(v) => setDetail({ ...detail, creditLimit: Number(v) || 0 })}
                      />
                    </div>
                    <Button
                      onClick={() =>
                        saveDetail({
                          accountCode: detail.accountCode || undefined,
                          category: detail.category || undefined,
                          phone: detail.phone || undefined,
                          email: detail.email || undefined,
                          vatNumber: detail.vatNumber || undefined,
                          paymentTerms: detail.paymentTerms || '30 days',
                          creditLimit: detail.creditLimit ?? 5000,
                        })
                      }
                    >
                      Save Supplier
                    </Button>
                  </div>
                )}

                {tab === 'contacts' && <ContactsTab entityType="supplier" entityId={detail.id} />}

                {tab === 'catalogue' && (
                  <div className="space-y-3">
                    <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                      <input
                        value={catSku}
                        onChange={(e) => setCatSku(e.target.value)}
                        placeholder="Part code"
                        className="sm:col-span-3 px-2.5 py-1.5 rounded-lg border border-[var(--line)]"
                      />
                      <input
                        value={catName}
                        onChange={(e) => setCatName(e.target.value)}
                        placeholder="Part description"
                        className="sm:col-span-6 px-2.5 py-1.5 rounded-lg border border-[var(--line)]"
                      />
                      <input
                        type="number"
                        step="0.01"
                        value={catCost}
                        onChange={(e) => setCatCost(e.target.value)}
                        placeholder="Cost £"
                        className="sm:col-span-2 px-2.5 py-1.5 rounded-lg border border-[var(--line)]"
                      />
                      <Button
                        className="sm:col-span-1"
                        onClick={async () => {
                          if (!catName.trim()) return;
                          const next = [
                            ...(detail.catalogueJson || []),
                            { code: catSku.trim() || undefined, name: catName.trim(), unitCost: Number(catCost) || 0 },
                          ];
                          setCatSku('');
                          setCatName('');
                          setCatCost('0');
                          await saveDetail({ catalogueJson: next });
                        }}
                      >
                        Add
                      </Button>
                    </div>
                    <div className="divide-y divide-[var(--line2)] border border-[var(--line2)] rounded-xl">
                      {(detail.catalogueJson || []).map((c, idx) => (
                        <div key={idx} className="p-2.5 flex items-center justify-between">
                          <div>
                            <span className="font-bold text-[var(--head)]">{c.name}</span>
                            {c.code && <span className="ml-2 font-mono text-[var(--muted)]">{c.code}</span>}
                          </div>
                          <div className="flex items-center gap-3">
                            <span className="font-bold num">{formatGBP(c.unitCost)}</span>
                            <button
                              type="button"
                              onClick={() =>
                                saveDetail({
                                  catalogueJson: (detail.catalogueJson || []).filter((_, i) => i !== idx),
                                })
                              }
                              className="text-[var(--muted)] hover:text-[var(--redInk)]"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {tab === 'docs' && <DocumentsTab entityType="supplier" entityId={detail.id} />}
              </div>
            )}
          </div>
        </div>
      </div>

      <Modal open={addOpen} title="Add Supplier" onClose={() => setAddOpen(false)}>
        <form onSubmit={createSupplier} className="space-y-3 text-xs">
          <SField label="Supplier Name *" val={newName} onChange={setNewName} required />
          <SField label="Account Code" val={newCode} onChange={setNewCode} />
          <SField label="Category" val={newCat} onChange={setNewCat} />
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setAddOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">Save Supplier</Button>
          </div>
        </form>
      </Modal>
    </Layout>
  );
}

function SField({
  label,
  val,
  onChange,
  type = 'text',
  required = false,
}: {
  label: string;
  val: string;
  onChange: (v: string) => void;
  type?: string;
  required?: boolean;
}) {
  return (
    <div>
      <label className="block font-semibold text-[var(--head)] mb-1">{label}</label>
      <input
        type={type}
        required={required}
        value={val}
        onChange={(e) => onChange(e.target.value)}
        className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--line)]"
      />
    </div>
  );
}
