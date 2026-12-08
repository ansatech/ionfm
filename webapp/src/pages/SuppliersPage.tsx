import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  ChevronRight,
  Download,
  Eye,
  FileText,
  MoreHorizontal,
  Package,
  Plus,
  Receipt,
  User,
  Users,
} from 'lucide-react';
import { Layout } from '../components/Layout';
import { ContactsTab } from '../components/records/ContactsTab';
import { DocumentsTab } from '../components/records/DocumentsTab';
import { Avatar, Button, Dropdown, EmptyState, Modal, SearchInput } from '../components/ui';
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
  address?: string | null;
}

interface PoSummary {
  id: number;
  poNumber: string;
  supplier: string;
  description?: string;
  qty?: number;
  total: number;
  status: string;
  createdAt: string;
  lines?: { description: string; qty: number }[];
  job?: { jobNumber: number; name: string } | null;
}

interface SupInvSummary {
  id: number;
  invoiceNumber: string;
  supplierName: string;
  totalAmount: number;
  total?: number;
  status: string;
  issuedAt: string;
  po?: { poNumber: string; total: number } | null;
}

const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');

function initialsOf(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'S';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

function dmyShort(iso?: string | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const yy = String(d.getFullYear()).slice(-2);
  return `${dd}/${mm}/${yy}`;
}

export function SuppliersPage() {
  const [suppliers, setSuppliers] = useState<SupplierRow[]>([]);
  const [pos, setPos] = useState<PoSummary[]>([]);
  const [sinvs, setSinvs] = useState<SupInvSummary[]>([]);
  const [q, setQ] = useState('');
  const [letter, setLetter] = useState('');
  const [sortDir, setSortDir] = useState<1 | -1>(1);
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [detail, setDetail] = useState<SupplierRow | null>(null);
  const [tab, setTab] = useState<'details' | 'contacts' | 'pos' | 'invs' | 'catalogue' | 'docs'>('details');
  const [poFilter, setPoFilter] = useState<'ALL' | 'APPROVED' | 'PARTIAL' | 'RECEIVED' | 'IN_QUERY' | 'CANCELLED'>('ALL');
  const [savedNotice, setSavedNotice] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const moreRef = useRef<HTMLDivElement | null>(null);

  const [addOpen, setAddOpen] = useState(false);
  const [newName, setNewName] = useState('');

  const [logInvOpen, setLogInvOpen] = useState(false);
  const [logPoId, setLogPoId] = useState('');
  const [logInvNum, setLogInvNum] = useState('');
  const [logInvNet, setLogInvNet] = useState('0');

  const [catQ, setCatQ] = useState('');

  async function load() {
    const [rows, poRes, siRes] = await Promise.all([
      api<SupplierRow[]>('/suppliers'),
      api<{ items: PoSummary[] }>('/purchase-orders').catch(() => ({ items: [] })),
      api<SupInvSummary[]>('/purchase-orders/supplier-invoices').catch(() => []),
    ]);
    setSuppliers(rows);
    setPos(poRes.items || []);
    setSinvs(siRes || []);
  }

  useEffect(() => {
    load();
  }, []);

  useEffect(() => {
    function onDocClick(e: MouseEvent) {
      if (moreRef.current && !moreRef.current.contains(e.target as Node)) {
        setMoreOpen(false);
      }
    }
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  useEffect(() => {
    const found = suppliers.find((s) => s.id === selectedId) || null;
    setDetail(found ? { ...found } : null);
  }, [selectedId, suppliers]);

  const availableLetters = useMemo(() => {
    const set = new Set<string>();
    suppliers.forEach((s) => {
      const ch = s.name.trim()[0]?.toUpperCase();
      if (ch) set.add(ch);
    });
    return set;
  }, [suppliers]);

  const filtered = useMemo(() => {
    const term = q.trim().toLowerCase();
    return suppliers
      .filter((s) => {
        if (letter && !s.name.toUpperCase().startsWith(letter)) return false;
        if (!term) return true;
        return `${s.name} ${s.category || ''} ${s.accountCode || ''} ${s.email || ''} ${s.phone || ''}`
          .toLowerCase()
          .includes(term);
      })
      .sort((a, b) => a.name.localeCompare(b.name) * sortDir);
  }, [suppliers, q, letter, sortDir]);

  async function createSupplier(e: React.FormEvent) {
    e.preventDefault();
    if (!newName.trim()) return;
    const created = await api<SupplierRow>('/suppliers', {
      method: 'POST',
      body: JSON.stringify({ name: newName.trim() }),
    });
    setAddOpen(false);
    setNewName('');
    await load();
    setSelectedId(created.id);
    setTab('details');
  }

  async function saveDetail(override?: Partial<SupplierRow>) {
    if (!detail) return;
    const merged = { ...detail, ...override };
    await api(`/suppliers/${detail.id}`, {
      method: 'PATCH',
      body: JSON.stringify({
        name: merged.name,
        accountCode: merged.accountCode || undefined,
        category: merged.category || undefined,
        email: merged.email || undefined,
        phone: merged.phone || undefined,
        website: merged.website || undefined,
        vatNumber: merged.vatNumber || undefined,
        paymentTerms: merged.paymentTerms || '30 days',
        creditLimit: Number(merged.creditLimit) || 0,
        notes: merged.notes || undefined,
        catalogueJson: merged.catalogueJson || [],
      }),
    });
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 2000);
    load();
  }

  function openPoCount(name: string): number {
    return pos.filter(
      (p) =>
        p.supplier.toLowerCase() === name.toLowerCase() &&
        ['RAISED', 'APPROVED', 'ORDERED', 'PARTIAL'].includes(p.status),
    ).length;
  }

  function invToCheckCount(name: string): number {
    return sinvs.filter(
      (s) =>
        s.supplierName.toLowerCase() === name.toLowerCase() &&
        ['TO_CHECK', 'To check', 'QUERY', 'Query'].includes(s.status),
    ).length;
  }

  const supPos = detail ? pos.filter((p) => p.supplier.toLowerCase() === detail.name.toLowerCase()) : [];
  const supInvs = detail ? sinvs.filter((s) => s.supplierName.toLowerCase() === detail.name.toLowerCase()) : [];

  return (
    <Layout title="Suppliers">
      {!detail ? (
        <section className="ion-card overflow-hidden">
          {/* Integrated Alpha Jump + Search + Export + Add Header */}
          <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-b border-[var(--line2)]">
            <div className="flex items-center gap-0.5 flex-wrap text-xs">
              <button
                type="button"
                onClick={() => setLetter('')}
                className={`px-2.5 py-1 rounded-full font-bold cursor-pointer ${
                  letter === ''
                    ? 'bg-[var(--soft)] text-[var(--head)]'
                    : 'text-[var(--muted)] hover:text-[var(--head)]'
                }`}
              >
                All
              </button>
              {LETTERS.map((l) => {
                const has = availableLetters.has(l);
                return (
                  <button
                    key={l}
                    type="button"
                    disabled={!has}
                    onClick={() => setLetter(letter === l ? '' : l)}
                    className={`w-6 h-6 rounded-full font-bold text-[11px] inline-flex items-center justify-center ${
                      letter === l
                        ? 'bg-[var(--lime)] text-[var(--head)] cursor-pointer'
                        : has
                          ? 'text-[var(--head)] hover:bg-[var(--soft)] cursor-pointer'
                          : 'text-[#C6C9C1] cursor-default'
                    }`}
                  >
                    {l}
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <SearchInput value={q} onChange={setQ} placeholder="Search suppliers" className="w-[220px]" />
              <span className="text-xs text-[var(--muted)] num px-1">
                {filtered.length} of {suppliers.length}
              </span>
              <Button
                variant="secondary"
                onClick={() =>
                  exportToCsv(
                    `ionfm-suppliers-${new Date().toISOString().slice(0, 10)}.csv`,
                    ['Supplier', 'Account no.', 'Orders email', 'Phone', 'Terms'],
                    filtered.map((s) => [
                      s.name,
                      s.accountCode || '',
                      s.email || '',
                      s.phone || '',
                      s.paymentTerms || '',
                    ]),
                  )
                }
              >
                <Download className="w-3.5 h-3.5" /> Export
              </Button>
              <Button onClick={() => setAddOpen(true)}>
                <Plus className="w-3.5 h-3.5" /> Add supplier
              </Button>
            </div>
          </div>

          {filtered.length === 0 ? (
            <div className="p-8">
              <EmptyState message="No suppliers match" />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-[12.5px] border-collapse">
                <thead className="bg-[var(--card)] text-[var(--muted)] border-b border-[var(--line2)] text-[11px] font-semibold">
                  <tr>
                    <th className="pl-4 pr-2 py-2.5 w-9">
                      <input
                        type="checkbox"
                        checked={selected.size === filtered.length && filtered.length > 0}
                        onChange={() =>
                          setSelected(
                            selected.size === filtered.length ? new Set() : new Set(filtered.map((s) => s.id)),
                          )
                        }
                        className="accent-[var(--lime)] rounded cursor-pointer"
                      />
                    </th>
                    <th
                      className="px-3 py-2.5 cursor-pointer select-none"
                      onClick={() => setSortDir((d) => (d === 1 ? -1 : 1))}
                    >
                      Supplier {sortDir === 1 ? '↑' : '↓'}
                    </th>
                    <th className="px-3 py-2.5">Account no.</th>
                    <th className="px-3 py-2.5">Orders email</th>
                    <th className="px-3 py-2.5">Phone</th>
                    <th className="px-3 py-2.5">Open POs</th>
                    <th className="px-3 py-2.5">Invoices to check</th>
                    <th className="pr-4 pl-2 py-2.5 w-8" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--line2)]">
                  {filtered.map((s) => {
                    const openPos = openPoCount(s.name);
                    const toCheck = invToCheckCount(s.name);
                    return (
                      <tr
                        key={s.id}
                        onClick={(e) => {
                          if ((e.target as HTMLElement).closest('input')) return;
                          setSelectedId(s.id);
                          setTab('details');
                        }}
                        className="hover:bg-[var(--soft)]/60 cursor-pointer transition-colors"
                      >
                        <td className="pl-4 pr-2 py-3 align-middle">
                          <input
                            type="checkbox"
                            checked={selected.has(s.id)}
                            onChange={() =>
                              setSelected((prev) => {
                                const n = new Set(prev);
                                if (n.has(s.id)) n.delete(s.id);
                                else n.add(s.id);
                                return n;
                              })
                            }
                            className="accent-[var(--lime)] rounded cursor-pointer"
                          />
                        </td>
                        <td className="px-3 py-3 align-middle">
                          <div className="flex items-center gap-2.5">
                            <Avatar initials={initialsOf(s.name)} color="#4A5568" size="sm" />
                            <b className="text-[var(--head)]">{s.name}</b>
                          </div>
                        </td>
                        <td className="px-3 py-3 align-middle num text-[var(--head)]">{s.accountCode || '—'}</td>
                        <td className="px-3 py-3 align-middle text-[var(--ink)]">{s.email || '—'}</td>
                        <td className="px-3 py-3 align-middle num text-[var(--ink)]">{s.phone || '—'}</td>
                        <td className="px-3 py-3 align-middle num">{openPos}</td>
                        <td
                          className={`px-3 py-3 align-middle num ${
                            toCheck > 0 ? 'font-bold text-[var(--amberInk)]' : ''
                          }`}
                        >
                          {toCheck}
                        </td>
                        <td className="pr-4 pl-2 py-3 align-middle text-right text-[var(--muted)]">
                          <ChevronRight className="w-4 h-4 inline-block" />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      ) : (
        <div className="space-y-4">
          <div>
            <button
              type="button"
              onClick={() => setSelectedId(null)}
              className="text-xs font-bold text-[var(--limeInk)] hover:underline cursor-pointer"
            >
              ‹ All suppliers
            </button>
          </div>

          <section className="ion-card p-5 pb-0 overflow-visible">
            <div className="flex flex-wrap items-center justify-between gap-4 pb-4">
              <div className="flex flex-wrap items-center gap-5">
                <div className="flex items-center gap-3.5">
                  <Avatar initials={initialsOf(detail.name)} color="#4A5568" />
                  <div>
                    <div className="text-[10.5px] font-extrabold tracking-[0.6px] uppercase text-[var(--limeInk)]">
                      SUPPLIER
                    </div>
                    <h2 className="m-0 text-[22px] font-extrabold text-[var(--head)] leading-tight">
                      {detail.name}
                    </h2>
                    <div className="text-xs text-[var(--muted)]">
                      Account {detail.accountCode || 'not set'} · {detail.paymentTerms || '30 days'}
                    </div>
                  </div>
                </div>

                <div className="inline-flex flex-wrap items-center gap-5 px-4 py-2 rounded-[14px] border border-[var(--line)] bg-[var(--soft)]/65 text-xs">
                  <div>
                    <div className="text-[10.5px] text-[var(--muted)]">Account</div>
                    <div className="font-bold text-[var(--head)] num">{detail.accountCode || '—'}</div>
                  </div>
                  <span className="w-px h-6 bg-[var(--line)]" />
                  <div>
                    <div className="text-[10.5px] text-[var(--muted)]">Terms</div>
                    <div className="font-bold text-[var(--head)]">{detail.paymentTerms || '30 days'}</div>
                  </div>
                  <span className="w-px h-6 bg-[var(--line)]" />
                  <div>
                    <div className="text-[10.5px] text-[var(--muted)]">Open POs</div>
                    <div className="font-bold text-[var(--head)] num">{openPoCount(detail.name)}</div>
                  </div>
                  <span className="w-px h-6 bg-[var(--line)]" />
                  <div>
                    <div className="text-[10.5px] text-[var(--muted)]">To check</div>
                    <div className="font-bold text-[var(--head)] num">{invToCheckCount(detail.name)}</div>
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2">
                {savedNotice && (
                  <span className="text-xs font-semibold text-[var(--limeInk)] inline-flex items-center gap-1">
                    <Check className="w-3.5 h-3.5" /> Saved
                  </span>
                )}
                <div className="relative" ref={moreRef}>
                  <button
                    type="button"
                    onClick={() => setMoreOpen((v) => !v)}
                    aria-label="More options"
                    className="w-9 h-9 rounded-full hover:bg-[var(--soft)] inline-flex items-center justify-center text-[var(--muted)] hover:text-[var(--head)] cursor-pointer"
                  >
                    <MoreHorizontal className="w-4 h-4" />
                  </button>
                  {moreOpen && (
                    <div className="absolute right-0 top-[calc(100%+6px)] z-30 w-48 rounded-[16px] border border-[var(--line)] bg-white shadow-[0_14px_34px_rgba(0,0,0,0.14)] py-1.5 text-left text-xs">
                      <button
                        type="button"
                        onClick={() => {
                          setMoreOpen(false);
                          exportToCsv(
                            `ionfm-supplier-${detail.name.toLowerCase().replace(/\s+/g, '-')}.csv`,
                            ['Supplier', 'Account no.', 'Email', 'Phone', 'Terms'],
                            [[
                              detail.name,
                              detail.accountCode || '',
                              detail.email || '',
                              detail.phone || '',
                              detail.paymentTerms || '30 days',
                            ]],
                          );
                        }}
                        className="w-full px-3.5 py-2 text-left hover:bg-[var(--soft)] text-[var(--head)] font-medium cursor-pointer"
                      >
                        Export supplier details
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setMoreOpen(false);
                          setSelectedId(null);
                        }}
                        className="w-full px-3.5 py-2 text-left hover:bg-[#FCEBEA] text-[var(--redInk)] font-medium cursor-pointer"
                      >
                        Archive supplier
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-5 overflow-x-auto border-t border-[var(--line2)] pt-1">
              {(
                [
                  { key: 'details', label: 'Details', icon: <User className="w-3.5 h-3.5" /> },
                  { key: 'contacts', label: 'Contacts', icon: <Users className="w-3.5 h-3.5" /> },
                  {
                    key: 'pos',
                    label: 'Purchase orders',
                    icon: <Package className="w-3.5 h-3.5" />,
                    badge: supPos.length || undefined,
                  },
                  {
                    key: 'invs',
                    label: 'Supplier invoices',
                    icon: <Receipt className="w-3.5 h-3.5" />,
                    badge: supInvs.length || undefined,
                  },
                  {
                    key: 'catalogue',
                    label: 'Catalogue',
                    icon: <FileText className="w-3.5 h-3.5" />,
                    badge: (detail.catalogueJson || []).length || undefined,
                  },
                  { key: 'docs', label: 'Documents', icon: <FileText className="w-3.5 h-3.5" /> },
                ] as { key: typeof tab; label: string; icon: React.ReactNode; badge?: number }[]
              ).map((t) => (
                <button
                  key={t.key}
                  type="button"
                  onClick={() => setTab(t.key)}
                  className={`py-3 text-xs font-bold border-b-2 inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
                    tab === t.key
                      ? 'border-[var(--lime)] text-[var(--head)]'
                      : 'border-transparent text-[var(--muted)] hover:text-[var(--head)]'
                  }`}
                >
                  {t.icon}
                  <span>{t.label}</span>
                  {t.badge !== undefined && (
                    <span className="px-1.5 py-0.5 rounded bg-[var(--soft)] text-[var(--head)] text-[10.5px] num">
                      {t.badge}
                    </span>
                  )}
                </button>
              ))}
            </div>
          </section>

          {tab === 'details' && (
            <div className="grid lg:grid-cols-2 gap-4 items-start text-xs">
              <section className="ion-card p-6 space-y-3">
                <h3 className="m-0 text-[16px] font-bold text-[var(--head)]">Company</h3>
                <div>
                  <label className="block font-semibold text-[var(--muted)] mb-1">Supplier name</label>
                  <input
                    value={detail.name}
                    onChange={(e) => setDetail({ ...detail, name: e.target.value })}
                    onBlur={() => saveDetail()}
                    className="w-full h-10 px-3 rounded-[12px] border border-[var(--line)]"
                  />
                </div>
                <div className="grid sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-semibold text-[var(--muted)] mb-1">VAT reg no.</label>
                    <input
                      value={detail.vatNumber || ''}
                      onChange={(e) => setDetail({ ...detail, vatNumber: e.target.value })}
                      onBlur={() => saveDetail()}
                      className="w-full h-10 px-3 rounded-[12px] border border-[var(--line)] num"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-[var(--muted)] mb-1">Company no.</label>
                    <input
                      value={detail.companyNumber || ''}
                      onChange={(e) => setDetail({ ...detail, companyNumber: e.target.value })}
                      onBlur={() => saveDetail()}
                      className="w-full h-10 px-3 rounded-[12px] border border-[var(--line)] num"
                    />
                  </div>
                </div>
                <div className="grid sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-semibold text-[var(--muted)] mb-1">Website</label>
                    <input
                      value={detail.website || ''}
                      onChange={(e) => setDetail({ ...detail, website: e.target.value })}
                      onBlur={() => saveDetail()}
                      className="w-full h-10 px-3 rounded-[12px] border border-[var(--line)]"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-[var(--muted)] mb-1">Phone</label>
                    <input
                      value={detail.phone || ''}
                      onChange={(e) => setDetail({ ...detail, phone: e.target.value })}
                      onBlur={() => saveDetail()}
                      className="w-full h-10 px-3 rounded-[12px] border border-[var(--line)] num"
                    />
                  </div>
                </div>
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="font-semibold text-[var(--muted)]">Email</label>
                    <span className="text-[11px] text-[var(--muted)]">
                      Orders go here unless a contact is ticked for Orders
                    </span>
                  </div>
                  <input
                    value={detail.email || ''}
                    onChange={(e) => setDetail({ ...detail, email: e.target.value })}
                    onBlur={() => saveDetail()}
                    className="w-full h-10 px-3 rounded-[12px] border border-[var(--line)]"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-[var(--muted)] mb-1">Address</label>
                  <textarea
                    rows={2}
                    value={detail.address || ''}
                    onChange={(e) => setDetail({ ...detail, address: e.target.value })}
                    onBlur={() => saveDetail()}
                    className="w-full p-3 rounded-[12px] border border-[var(--line)]"
                  />
                </div>
              </section>

              <div className="space-y-3">
                <section className="ion-card p-6 space-y-3">
                  <h3 className="m-0 text-[16px] font-bold text-[var(--head)]">Account</h3>
                  <div className="grid sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block font-semibold text-[var(--muted)] mb-1">Our account no.</label>
                      <input
                        value={detail.accountCode || ''}
                        onChange={(e) => setDetail({ ...detail, accountCode: e.target.value })}
                        onBlur={() => saveDetail()}
                        className="w-full h-10 px-3 rounded-[12px] border border-[var(--line)] num"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold text-[var(--muted)] mb-1">Payment terms</label>
                      <Dropdown
                        value={detail.paymentTerms || '30 days'}
                        options={[
                          { value: 'Pro forma', label: 'Pro forma' },
                          { value: '7 days', label: '7 days' },
                          { value: '14 days', label: '14 days' },
                          { value: '30 days', label: '30 days' },
                          { value: '30 days end of month', label: '30 days end of month' },
                          { value: '60 days', label: '60 days' },
                        ]}
                        onChange={(val) => {
                          setDetail({ ...detail, paymentTerms: val });
                          saveDetail({ paymentTerms: val });
                        }}
                      />
                    </div>
                    <div>
                      <label className="block font-semibold text-[var(--muted)] mb-1">Credit limit</label>
                      <div className="relative">
                        <span className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--muted)]">£</span>
                        <input
                          type="number"
                          value={detail.creditLimit ?? 0}
                          onChange={(e) => setDetail({ ...detail, creditLimit: Number(e.target.value) })}
                          onBlur={() => saveDetail()}
                          className="w-full h-10 pl-7 pr-3 rounded-[12px] border border-[var(--line)] num"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="block font-semibold text-[var(--muted)] mb-1">Minimum order</label>
                      <input
                        placeholder="£ None"
                        className="w-full h-10 px-3 rounded-[12px] border border-[var(--line)] num"
                      />
                    </div>
                  </div>

                  <div className="pt-2 border-t border-[var(--line2)] space-y-3">
                    <div>
                      <div className="font-bold text-[13px] text-[var(--head)]">Bank details</div>
                      <div className="text-[11px] text-[var(--muted)]">For paying their invoices.</div>
                    </div>
                    <div>
                      <label className="block font-semibold text-[var(--muted)] mb-1">Account name</label>
                      <input className="w-full h-10 px-3 rounded-[12px] border border-[var(--line)]" />
                    </div>
                    <div className="grid sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block font-semibold text-[var(--muted)] mb-1">Sort code</label>
                        <input
                          placeholder="00-00-00"
                          className="w-full h-10 px-3 rounded-[12px] border border-[var(--line)] num"
                        />
                      </div>
                      <div>
                        <label className="block font-semibold text-[var(--muted)] mb-1">Account no.</label>
                        <input
                          placeholder="8 digits"
                          className="w-full h-10 px-3 rounded-[12px] border border-[var(--line)] num"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="block font-semibold text-[var(--muted)] mb-1">Notes</label>
                      <textarea
                        rows={2}
                        value={detail.notes || ''}
                        onChange={(e) => setDetail({ ...detail, notes: e.target.value })}
                        onBlur={() => saveDetail()}
                        placeholder="Opening hours, delivery cut-off, who to ask for"
                        className="w-full p-3 rounded-[12px] border border-[var(--line)]"
                      />
                    </div>
                  </div>
                </section>
                <div className="flex items-center gap-1.5 text-xs text-[var(--muted)] px-1">
                  <Check className="w-3.5 h-3.5 text-[var(--limeInk)]" />
                  <span>Changes save as you type.</span>
                </div>
              </div>
            </div>
          )}

          {tab === 'contacts' && (
            <section className="ion-card p-6">
              <ContactsTab entityType="supplier" entityId={detail.id} />
            </section>
          )}

          {tab === 'pos' && (
            (() => {
              const normPo = (s: string) =>
                ['RAISED', 'APPROVED', 'ORDERED'].includes(s)
                  ? 'APPROVED'
                  : s === 'PARTIAL'
                    ? 'PARTIAL'
                    : ['RECEIVED', 'INVOICED'].includes(s)
                      ? 'RECEIVED'
                      : s === 'IN_QUERY'
                        ? 'IN_QUERY'
                        : 'CANCELLED';
              const visPos = poFilter === 'ALL' ? supPos : supPos.filter((p) => normPo(p.status) === poFilter);
              const PO_PILL: Record<string, { label: string; dot: string; bg: string; ink: string }> = {
                RAISED: { label: 'Approved, not sent yet', dot: '#3D7CC0', bg: '#E3EEF8', ink: '#24527F' },
                APPROVED: { label: 'Approved, not sent yet', dot: '#3D7CC0', bg: '#E3EEF8', ink: '#24527F' },
                ORDERED: { label: 'Sent to supplier', dot: '#3D7CC0', bg: '#E3EEF8', ink: '#24527F' },
                PARTIAL: { label: 'Partially received', dot: '#7A62C2', bg: '#F0EBFA', ink: '#5A4596' },
                RECEIVED: { label: 'Received', dot: '#2E9A5B', bg: '#E3F4EA', ink: '#1C6B3D' },
                INVOICED: { label: 'Received', dot: '#2E9A5B', bg: '#E3F4EA', ink: '#1C6B3D' },
                IN_QUERY: { label: 'In query', dot: '#D64545', bg: '#FCEBEA', ink: '#A92F2F' },
                CANCELLED: { label: 'Cancelled', dot: '#D64545', bg: '#FCEBEA', ink: '#A92F2F' },
              };
              return (
                <section className="ion-card overflow-hidden text-xs">
                  <div className="p-6 pb-3">
                    <h3 className="m-0 text-[16px] font-bold text-[var(--head)]">Purchase orders</h3>
                    <p className="m-0 mt-0.5 text-[var(--muted)]">Every order placed with {detail.name}.</p>
                  </div>

                  <div className="ion-tabs">
                    {(
                      [
                        { key: 'ALL', label: 'All' },
                        { key: 'APPROVED', label: 'Approved', dot: '#3D7CC0' },
                        { key: 'PARTIAL', label: 'Partially received', dot: '#7A62C2' },
                        { key: 'RECEIVED', label: 'Received', dot: '#2E9A5B' },
                        { key: 'IN_QUERY', label: 'In query', dot: '#D64545' },
                        { key: 'CANCELLED', label: 'Cancelled', dot: '#D64545' },
                      ] as const
                    ).map((t) => {
                      const cnt =
                        t.key === 'ALL' ? supPos.length : supPos.filter((p) => normPo(p.status) === t.key).length;
                      return (
                        <button
                          key={t.key}
                          type="button"
                          onClick={() => setPoFilter(t.key)}
                          className={`ion-tab ${poFilter === t.key ? 'on' : ''}`}
                        >
                          {'dot' in t && t.dot && (
                            <span
                              className="inline-block w-1.5 h-1.5 rounded-full mr-1.5"
                              style={{ backgroundColor: t.dot }}
                            />
                          )}
                          {t.label} <span className="num text-[11px] font-bold opacity-75 ml-1">{cnt}</span>
                        </button>
                      );
                    })}
                  </div>

                  {visPos.length === 0 ? (
                    <div className="p-6">
                      <div className="rounded-[14px] border border-dashed border-[var(--line)] py-8 text-center text-[var(--muted)]">
                        No purchase orders at this stage.
                      </div>
                    </div>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse">
                        <thead className="border-b border-[var(--line2)] text-[var(--muted)] text-[11px]">
                          <tr>
                            <th className="px-6 py-2.5">PO</th>
                            <th className="px-3 py-2.5">Charged to</th>
                            <th className="px-3 py-2.5">Items</th>
                            <th className="px-3 py-2.5">Raised</th>
                            <th className="px-3 py-2.5">Status</th>
                            <th className="px-3 py-2.5 text-right">Total</th>
                            <th className="px-6 py-2.5 w-12" />
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[var(--line2)]">
                          {visPos.map((p) => {
                            const st = PO_PILL[p.status] || PO_PILL.APPROVED;
                            const itemsSummary =
                              p.lines && p.lines.length > 0
                                ? p.lines.map((l) => `${l.qty} × ${l.description}`).join(', ')
                                : p.description
                                  ? `${p.qty || 1} × ${p.description}`
                                  : '—';
                            return (
                              <tr key={p.id} className="hover:bg-[var(--soft)]/60">
                                <td className="px-6 py-3 font-bold text-[var(--head)] num whitespace-nowrap">
                                  {p.poNumber}
                                </td>
                                <td className="px-3 py-3">
                                  {p.job ? (
                                    <span>
                                      <b className="num mr-1">{p.job.jobNumber}</b>
                                      {p.job.name}
                                    </span>
                                  ) : (
                                    'Not for a job'
                                  )}
                                </td>
                                <td className="px-3 py-3 max-w-[260px] truncate text-[var(--ink)]">{itemsSummary}</td>
                                <td className="px-3 py-3 num whitespace-nowrap">{dmyShort(p.createdAt)}</td>
                                <td className="px-3 py-3 whitespace-nowrap">
                                  <span
                                    className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold"
                                    style={{ backgroundColor: st.bg, color: st.ink }}
                                  >
                                    <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: st.dot }} />
                                    {st.label}
                                  </span>
                                </td>
                                <td className="px-3 py-3 text-right num font-bold text-[var(--head)] whitespace-nowrap">
                                  {formatGBP(p.total * 1.2)}
                                </td>
                                <td className="px-6 py-3 text-right">
                                  <a
                                    href="/purchase-orders"
                                    title="Open in Purchase orders"
                                    className="w-7 h-7 rounded-full bg-[var(--soft)] hover:bg-[var(--line2)] inline-flex items-center justify-center text-[var(--head)]"
                                  >
                                    <Eye className="w-3.5 h-3.5" />
                                  </a>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  )}
                </section>
              );
            })()
          )}

          {tab === 'invs' && (
            <section className="ion-card p-6 space-y-4 text-xs">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h3 className="m-0 text-[16px] font-bold text-[var(--head)]">Supplier invoices</h3>
                  <p className="m-0 mt-0.5 text-[var(--muted)]">
                    Log the supplier&apos;s invoice against its PO. It matches when the totals agree, then goes to be paid.
                  </p>
                </div>
                <Button
                  onClick={() => {
                    setLogPoId('');
                    setLogInvNum('');
                    setLogInvNet('0');
                    setLogInvOpen(true);
                  }}
                >
                  <Plus className="w-3.5 h-3.5" /> Log invoice
                </Button>
              </div>
              {supInvs.length === 0 ? (
                <div className="rounded-[14px] border border-dashed border-[var(--line)] py-8 text-center text-[var(--muted)]">
                  No invoices logged from this supplier.
                </div>
              ) : (
                <table className="ion-table text-xs">
                  <thead>
                    <tr>
                      <th>Invoice</th>
                      <th>PO</th>
                      <th>Dated</th>
                      <th className="text-right">Total</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {supInvs.map((i) => (
                      <tr key={i.id}>
                        <td className="font-bold num">{i.invoiceNumber}</td>
                        <td className="num">{i.po?.poNumber || '—'}</td>
                        <td className="num">{dmyShort(i.issuedAt)}</td>
                        <td className="text-right num font-bold">{formatGBP(i.totalAmount ?? i.total ?? 0)}</td>
                        <td>{i.status}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </section>
          )}

          {tab === 'catalogue' && (
            (() => {
              const items = detail.catalogueJson || [];
              const cq = catQ.trim().toLowerCase();
              const vis = items
                .map((item, idx) => ({ item, idx }))
                .filter(({ item }) => !cq || `${item.code || ''} ${item.name}`.toLowerCase().includes(cq));

              async function saveCat(next: CatalogueItem[]) {
                setDetail({ ...detail!, catalogueJson: next });
                await api(`/suppliers/${detail!.id}`, {
                  method: 'PATCH',
                  body: JSON.stringify({ catalogueJson: next }),
                });
                load();
              }

              return (
                <section className="ion-card p-6 space-y-4 text-xs">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <h3 className="m-0 text-[16px] font-bold text-[var(--head)]">Catalogue</h3>
                      <p className="m-0 mt-0.5 text-[var(--muted)]">
                        Items you buy from this supplier. They appear when raising a PO or adding materials to a job.
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <SearchInput
                        value={catQ}
                        onChange={setCatQ}
                        placeholder="Search items or codes"
                        className="w-[210px]"
                      />
                      <label className="h-9 px-3.5 rounded-full border border-[var(--line)] bg-white hover:border-[#C9CDC4] text-[12.5px] font-bold text-[var(--head)] inline-flex items-center gap-1.5 cursor-pointer">
                        <FileText className="w-3.5 h-3.5 text-[var(--muted)]" /> Import price list
                        <input
                          type="file"
                          accept=".csv,text/csv"
                          hidden
                          onChange={async (e) => {
                            const f = e.target.files?.[0];
                            if (!f) return;
                            const text = await f.text();
                            const rows = text
                              .split(/\r?\n/)
                              .map((r) => r.trim())
                              .filter(Boolean)
                              .slice(1)
                              .map((line) => {
                                const [nameCol, codeCol, costCol] = line.split(',').map((s) => s.trim());
                                return {
                                  name: nameCol || 'Item',
                                  code: codeCol || undefined,
                                  unitCost: Number(costCol) || 0,
                                };
                              });
                            if (rows.length > 0) await saveCat([...items, ...rows]);
                            e.target.value = '';
                          }}
                        />
                      </label>
                      <Button
                        onClick={() => {
                          const next = [...items, { code: '', name: '', unitCost: 0 }];
                          setDetail({ ...detail, catalogueJson: next });
                        }}
                      >
                        <Plus className="w-3.5 h-3.5" /> Add item
                      </Button>
                    </div>
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead className="border-b border-[var(--line2)] text-[var(--muted)] text-[11px] font-semibold">
                        <tr>
                          <th className="py-2 pr-2 w-44">Code</th>
                          <th className="py-2 px-2">Description</th>
                          <th className="py-2 px-2 w-44 text-right">Cost each</th>
                          <th className="py-2 px-2 w-28 text-right">Sell at 20%</th>
                          <th className="py-2 pl-2 w-10" />
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[var(--line2)]">
                        {vis.length === 0 ? (
                          <tr>
                            <td colSpan={5} className="py-8 text-center text-[var(--muted)]">
                              No catalogue items yet. Click &ldquo;Add item&rdquo; or import a CSV price list.
                            </td>
                          </tr>
                        ) : (
                          vis.map(({ item, idx }) => (
                            <tr key={idx}>
                              <td className="py-2.5 pr-2">
                                <input
                                  value={item.code || ''}
                                  placeholder="Part code"
                                  onChange={(e) => {
                                    const next = items.map((r, i) =>
                                      i === idx ? { ...r, code: e.target.value } : r,
                                    );
                                    setDetail({ ...detail, catalogueJson: next });
                                  }}
                                  onBlur={() => saveCat(detail.catalogueJson || [])}
                                  className="w-full h-9 px-3 rounded-[10px] border border-[var(--line)] num text-[12.5px]"
                                />
                              </td>
                              <td className="py-2.5 px-2">
                                <input
                                  value={item.name}
                                  placeholder="Item description"
                                  onChange={(e) => {
                                    const next = items.map((r, i) =>
                                      i === idx ? { ...r, name: e.target.value } : r,
                                    );
                                    setDetail({ ...detail, catalogueJson: next });
                                  }}
                                  onBlur={() => saveCat(detail.catalogueJson || [])}
                                  className="w-full h-9 px-3 rounded-[10px] border border-[var(--line)] text-[12.5px]"
                                />
                              </td>
                              <td className="py-2.5 px-2">
                                <div className="relative">
                                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--muted)]">£</span>
                                  <input
                                    type="number"
                                    step="0.01"
                                    value={item.unitCost}
                                    onChange={(e) => {
                                      const next = items.map((r, i) =>
                                        i === idx ? { ...r, unitCost: Number(e.target.value) || 0 } : r,
                                      );
                                      setDetail({ ...detail, catalogueJson: next });
                                    }}
                                    onBlur={() => saveCat(detail.catalogueJson || [])}
                                    className="w-full h-9 pl-7 pr-3 rounded-[10px] border border-[var(--line)] text-right num text-[12.5px]"
                                  />
                                </div>
                              </td>
                              <td className="py-2.5 px-2 text-right num font-semibold text-[var(--head)] whitespace-nowrap">
                                {formatGBP((Number(item.unitCost) || 0) * 1.2)}
                              </td>
                              <td className="py-2.5 pl-2 text-right">
                                <button
                                  type="button"
                                  onClick={() => saveCat(items.filter((_, i) => i !== idx))}
                                  title="Remove item"
                                  className="w-7 h-7 rounded-full bg-[var(--soft)] hover:bg-[#FCEBEA] hover:text-[#A92F2F] inline-flex items-center justify-center text-[var(--muted)] cursor-pointer"
                                >
                                  ×
                                </button>
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </section>
              );
            })()
          )}

          {tab === 'docs' && (
            <section className="ion-card p-6">
              <DocumentsTab entityType="supplier" entityId={detail.id} />
            </section>
          )}
        </div>
      )}

      <Modal open={logInvOpen} onClose={() => setLogInvOpen(false)} title={`Log invoice · ${detail?.name || ''}`}>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!detail || !logInvNum.trim()) return;
            await api('/purchase-orders/supplier-invoices', {
              method: 'POST',
              body: JSON.stringify({
                poId: logPoId ? Number(logPoId) : undefined,
                supplierName: detail.name,
                invoiceNumber: logInvNum.trim(),
                netAmount: Number(logInvNet) || 0,
              }),
            });
            setLogInvOpen(false);
            load();
          }}
          className="space-y-3 text-xs"
        >
          <div>
            <label className="block font-semibold mb-1">Purchase order (optional)</label>
            <select
              value={logPoId}
              onChange={(e) => {
                setLogPoId(e.target.value);
                const p = supPos.find((x) => String(x.id) === e.target.value);
                if (p) setLogInvNet(String(p.total));
              }}
              className="w-full h-10 px-3 rounded-[12px] border border-[var(--line)] bg-white"
            >
              <option value="">No PO</option>
              {supPos.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.poNumber} ({formatGBP(p.total)})
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block font-semibold mb-1">Invoice no. *</label>
              <input
                required
                value={logInvNum}
                onChange={(e) => setLogInvNum(e.target.value)}
                className="w-full h-10 px-3 rounded-[12px] border border-[var(--line)] num"
              />
            </div>
            <div>
              <label className="block font-semibold mb-1">Net amount (£) *</label>
              <input
                type="number"
                step="0.01"
                required
                value={logInvNet}
                onChange={(e) => setLogInvNet(e.target.value)}
                className="w-full h-10 px-3 rounded-[12px] border border-[var(--line)] num"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" type="button" onClick={() => setLogInvOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">
              <Check className="w-3.5 h-3.5" /> Save invoice
            </Button>
          </div>
        </form>
      </Modal>

      <Modal open={addOpen} onClose={() => setAddOpen(false)} title="Add supplier">
        <form onSubmit={createSupplier} className="space-y-3 text-xs">
          <div>
            <label className="block font-semibold mb-1">Supplier name</label>
            <input
              required
              autoFocus
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              className="w-full h-10 px-3 rounded-[12px] border border-[var(--line)] focus:outline-none focus:border-[var(--lime)]"
            />
          </div>
          <p className="m-0 text-[var(--muted)]">You can fill in the rest on the next page.</p>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" type="button" onClick={() => setAddOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">
              <Check className="w-3.5 h-3.5" /> Add supplier
            </Button>
          </div>
        </form>
      </Modal>
    </Layout>
  );
}
