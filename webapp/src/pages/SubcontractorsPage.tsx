import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Briefcase, Check, ChevronRight, Download, FileText, MoreHorizontal, Plus, Receipt, User, Users } from 'lucide-react';
import { Layout } from '../components/Layout';
import { ContactsTab } from '../components/records/ContactsTab';
import { DocumentsTab } from '../components/records/DocumentsTab';
import { Avatar, Button, Dropdown, EmptyState, Modal, SearchInput } from '../components/ui';
import { api } from '../lib/api';
import { exportToCsv } from '../lib/csv';

interface SubExtras {
  vat?: string;
  companyNo?: string;
  website?: string;
  address?: string;
  terms?: string;
  cover?: string;
  utr?: string;
  cis?: string;
  bankName?: string;
  sortCode?: string;
  accountNo?: string;
  notes?: string;
}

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
  insuranceDue?: string | null;
  isActive: boolean;
  permissionsJson?: (Record<string, unknown> & { _sub?: SubExtras }) | null;
}

const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');

function dmyShort(iso?: string | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const yy = String(d.getFullYear()).slice(-2);
  return `${dd}/${mm}/${yy}`;
}

function daysUntil(iso?: string | null): number | null {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  const now = new Date();
  now.setHours(0, 0, 0, 0);
  d.setHours(0, 0, 0, 0);
  return Math.round((d.getTime() - now.getTime()) / 86400000);
}

export function SubcontractorsPage() {
  const [subs, setSubs] = useState<SubRow[]>([]);
  const [q, setQ] = useState('');
  const [letter, setLetter] = useState('');
  const [sortDir, setSortDir] = useState<1 | -1>(1);
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [detail, setDetail] = useState<SubRow | null>(null);
  const [tab, setTab] = useState<'details' | 'contacts' | 'jobs' | 'invoices' | 'docs'>('details');
  const [savedNotice, setSavedNotice] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const moreRef = useRef<HTMLDivElement | null>(null);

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
    if (!selectedId) {
      setDetail(null);
      return;
    }
    api<SubRow>(`/engineers/${selectedId}`)
      .then(setDetail)
      .catch(() => setDetail(subs.find((s) => s.id === selectedId) || null));
  }, [selectedId]);

  const availableLetters = useMemo(() => {
    const set = new Set<string>();
    subs.forEach((s) => {
      const ch = s.name.trim()[0]?.toUpperCase();
      if (ch) set.add(ch);
    });
    return set;
  }, [subs]);

  const filtered = useMemo(() => {
    const term = q.trim().toLowerCase();
    return subs
      .filter((s) => {
        if (letter && !s.name.toUpperCase().startsWith(letter)) return false;
        if (!term) return true;
        return `${s.name} ${s.code} ${s.trade || ''} ${s.contactName || ''} ${s.phone || ''}`
          .toLowerCase()
          .includes(term);
      })
      .sort((a, b) => a.name.localeCompare(b.name) * sortDir);
  }, [subs, q, letter, sortDir]);

  async function createSub(e: React.FormEvent) {
    e.preventDefault();
    const autoCode =
      code.trim().toUpperCase() ||
      name
        .trim()
        .split(/\s+/)
        .map((w) => w[0] || '')
        .join('')
        .toUpperCase()
        .slice(0, 3) ||
      'SUB';
    const created = await api<SubRow>('/engineers', {
      method: 'POST',
      body: JSON.stringify({
        code: autoCode,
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

  async function saveDetail(patch: Record<string, unknown>) {
    if (!detail) return;
    await api(`/engineers/${detail.id}`, { method: 'PATCH', body: JSON.stringify(patch) });
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 2000);
    await load();
  }

  function updateSubExtra(key: keyof SubExtras, val: string) {
    if (!detail) return;
    const prev = detail.permissionsJson || {};
    const prevSub = prev._sub || {};
    setDetail({
      ...detail,
      permissionsJson: {
        ...prev,
        _sub: { ...prevSub, [key]: val },
      },
    });
  }

  async function flushDetail() {
    if (!detail) return;
    await saveDetail({
      name: detail.name,
      trade: detail.trade || undefined,
      contactName: detail.contactName || undefined,
      email: detail.email || undefined,
      phone: detail.phone || undefined,
      costRate: Number(detail.costRate) || 45,
      insuranceDue: detail.insuranceDue || undefined,
      permissionsJson: detail.permissionsJson || undefined,
    });
  }

  const subEx: SubExtras = (detail?.permissionsJson?._sub as SubExtras) || {};

  return (
    <Layout title="Subcontractors">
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
              <SearchInput
                value={q}
                onChange={setQ}
                placeholder="Search subcontractors"
                className="w-[220px]"
              />
              <span className="text-xs text-[var(--muted)] num px-1">
                {filtered.length} of {subs.length}
              </span>
              <Button
                variant="secondary"
                onClick={() =>
                  exportToCsv(
                    `ionfm-subcontractors-${new Date().toISOString().slice(0, 10)}.csv`,
                    ['Code', 'Company', 'Trade', 'Contact', 'Phone', 'Insurance Until', 'Rate'],
                    filtered.map((s) => [
                      s.code,
                      s.name,
                      s.trade || '',
                      s.contactName || '',
                      s.phone || '',
                      dmyShort(s.insuranceDue),
                      `£${s.costRate}/hour`,
                    ]),
                  )
                }
              >
                <Download className="w-3.5 h-3.5" /> Export
              </Button>
              <Button onClick={() => setAddOpen(true)}>
                <Plus className="w-3.5 h-3.5" /> Add subcontractor
              </Button>
            </div>
          </div>

          {filtered.length === 0 ? (
            <div className="p-8">
              <EmptyState message="No subcontractors match" />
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
                      Company {sortDir === 1 ? '↑' : '↓'}
                    </th>
                    <th className="px-3 py-2.5">Trade</th>
                    <th className="px-3 py-2.5">Contact</th>
                    <th className="px-3 py-2.5">Insurance until</th>
                    <th className="px-3 py-2.5">Rate</th>
                    <th className="px-3 py-2.5">Open jobs</th>
                    <th className="px-3 py-2.5">Invoices to approve</th>
                    <th className="pr-4 pl-2 py-2.5 w-8" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--line2)]">
                  {filtered.map((s) => {
                    const insDays = daysUntil(s.insuranceDue);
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
                            <Avatar initials={s.code} color={s.avatarColor} size="sm" />
                            <b className="text-[var(--head)]">{s.name}</b>
                          </div>
                        </td>
                        <td className="px-3 py-3 align-middle text-[var(--ink)]">{s.trade || '—'}</td>
                        <td className="px-3 py-3 align-middle">
                          {s.contactName && <div className="font-medium text-[var(--head)]">{s.contactName}</div>}
                          {s.phone && <div className="text-[11px] text-[var(--muted)] num">{s.phone}</div>}
                          {!s.contactName && !s.phone && <span className="text-[var(--muted)]">—</span>}
                        </td>
                        <td className="px-3 py-3 align-middle num">
                          {s.insuranceDue ? (
                            <div>
                              <div className="font-semibold text-[var(--head)]">{dmyShort(s.insuranceDue)}</div>
                              {insDays !== null && insDays < 0 && (
                                <div className="text-[11px] font-semibold text-[var(--redInk)]">Expired</div>
                              )}
                              {insDays !== null && insDays >= 0 && insDays <= 30 && (
                                <div className="text-[11px] font-semibold text-[var(--amberInk)]">
                                  Due in {insDays} day{insDays === 1 ? '' : 's'}
                                </div>
                              )}
                            </div>
                          ) : (
                            <span className="text-[var(--muted)]">—</span>
                          )}
                        </td>
                        <td className="px-3 py-3 align-middle num font-semibold text-[var(--head)]">
                          £{s.costRate}/hour
                        </td>
                        <td className="px-3 py-3 align-middle num">0</td>
                        <td className="px-3 py-3 align-middle num">0</td>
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
              ‹ All subcontractors
            </button>
          </div>

          <section className="ion-card p-5 pb-0 overflow-visible">
            <div className="flex flex-wrap items-center justify-between gap-4 pb-4">
              <div className="flex flex-wrap items-center gap-5">
                <div className="flex items-center gap-3.5">
                  <Avatar initials={detail.code} color={detail.avatarColor} />
                  <div>
                    <div className="text-[10.5px] font-extrabold tracking-[0.6px] uppercase text-[var(--limeInk)]">
                      SUBCONTRACTOR
                    </div>
                    <h2 className="m-0 text-[22px] font-extrabold text-[var(--head)] leading-tight">
                      {detail.name}
                    </h2>
                    <div className="text-xs text-[var(--muted)]">{detail.trade || 'Specialist trade'}</div>
                  </div>
                </div>

                {/* KPI Pill Box */}
                <div className="inline-flex flex-wrap items-center gap-5 px-4 py-2 rounded-[14px] border border-[var(--line)] bg-[var(--soft)]/65 text-xs">
                  <div>
                    <div className="text-[10.5px] text-[var(--muted)]">Trade</div>
                    <div className="font-bold text-[var(--head)]">{detail.trade || '—'}</div>
                  </div>
                  <span className="w-px h-6 bg-[var(--line)]" />
                  <div>
                    <div className="text-[10.5px] text-[var(--muted)]">Insurance</div>
                    <div className="font-bold text-[var(--head)] num">{dmyShort(detail.insuranceDue)}</div>
                  </div>
                  <span className="w-px h-6 bg-[var(--line)]" />
                  <div>
                    <div className="text-[10.5px] text-[var(--muted)]">Rate</div>
                    <div className="font-bold text-[var(--head)] num">£{detail.costRate}/hour</div>
                  </div>
                  <span className="w-px h-6 bg-[var(--line)]" />
                  <div>
                    <div className="text-[10.5px] text-[var(--muted)]">Open jobs</div>
                    <div className="font-bold text-[var(--head)] num">0</div>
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
                    <div className="absolute right-0 top-[calc(100%+6px)] z-30 w-52 rounded-[16px] border border-[var(--line)] bg-white shadow-[0_14px_34px_rgba(0,0,0,0.14)] py-1.5 text-left text-xs">
                      <button
                        type="button"
                        onClick={() => {
                          setMoreOpen(false);
                          exportToCsv(
                            `ionfm-subcontractor-${detail.code}.csv`,
                            ['Code', 'Company', 'Trade', 'Contact', 'Email', 'Phone', 'Insurance', 'Rate'],
                            [[
                              detail.code,
                              detail.name,
                              detail.trade || '',
                              detail.contactName || '',
                              detail.email || '',
                              detail.phone || '',
                              dmyShort(detail.insuranceDue),
                              `£${detail.costRate}/hour`,
                            ]],
                          );
                        }}
                        className="w-full px-3.5 py-2 text-left hover:bg-[var(--soft)] text-[var(--head)] font-medium cursor-pointer"
                      >
                        Export subcontractor details
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          setMoreOpen(false);
                          await api(`/engineers/${detail.id}`, {
                            method: 'PATCH',
                            body: JSON.stringify({ isActive: false }),
                          });
                          setSelectedId(null);
                          load();
                        }}
                        className="w-full px-3.5 py-2 text-left hover:bg-[#FCEBEA] text-[var(--redInk)] font-medium cursor-pointer"
                      >
                        Delete subcontractor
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
                  { key: 'jobs', label: 'Jobs', icon: <Briefcase className="w-3.5 h-3.5" /> },
                  { key: 'invoices', label: 'Invoices', icon: <Receipt className="w-3.5 h-3.5" /> },
                  { key: 'docs', label: 'Documents', icon: <FileText className="w-3.5 h-3.5" /> },
                ] as const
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
                </button>
              ))}
            </div>
          </section>

          {tab === 'details' && (
            <div className="grid lg:grid-cols-2 gap-4 items-start text-xs">
              <section className="ion-card p-6 space-y-3">
                <h3 className="m-0 text-[16px] font-bold text-[var(--head)]">Company</h3>
                <div>
                  <label className="block font-semibold text-[var(--muted)] mb-1">Company name</label>
                  <input
                    value={detail.name}
                    onChange={(e) => setDetail({ ...detail, name: e.target.value })}
                    onBlur={flushDetail}
                    className="w-full h-10 px-3 rounded-[12px] border border-[var(--line)]"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-[var(--muted)] mb-1">Trade</label>
                  <input
                    value={detail.trade || ''}
                    onChange={(e) => setDetail({ ...detail, trade: e.target.value })}
                    onBlur={flushDetail}
                    className="w-full h-10 px-3 rounded-[12px] border border-[var(--line)]"
                  />
                </div>
                <div className="grid sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-semibold text-[var(--muted)] mb-1">VAT reg no.</label>
                    <input
                      value={subEx.vat || ''}
                      onChange={(e) => updateSubExtra('vat', e.target.value)}
                      onBlur={flushDetail}
                      className="w-full h-10 px-3 rounded-[12px] border border-[var(--line)] num"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-[var(--muted)] mb-1">Company no.</label>
                    <input
                      value={subEx.companyNo || ''}
                      onChange={(e) => updateSubExtra('companyNo', e.target.value)}
                      onBlur={flushDetail}
                      className="w-full h-10 px-3 rounded-[12px] border border-[var(--line)] num"
                    />
                  </div>
                </div>
                <div className="grid sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-semibold text-[var(--muted)] mb-1">Primary contact</label>
                    <input
                      value={detail.contactName || ''}
                      onChange={(e) => setDetail({ ...detail, contactName: e.target.value })}
                      onBlur={flushDetail}
                      className="w-full h-10 px-3 rounded-[12px] border border-[var(--line)]"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-[var(--muted)] mb-1">Phone</label>
                    <input
                      value={detail.phone || ''}
                      onChange={(e) => setDetail({ ...detail, phone: e.target.value })}
                      onBlur={flushDetail}
                      className="w-full h-10 px-3 rounded-[12px] border border-[var(--line)] num"
                    />
                  </div>
                </div>
                <div>
                  <label className="block font-semibold text-[var(--muted)] mb-1">
                    Email <span className="font-normal">(Works orders go here)</span>
                  </label>
                  <input
                    value={detail.email || ''}
                    onChange={(e) => setDetail({ ...detail, email: e.target.value })}
                    onBlur={flushDetail}
                    className="w-full h-10 px-3 rounded-[12px] border border-[var(--line)]"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-[var(--muted)] mb-1">Address</label>
                  <textarea
                    rows={2}
                    value={subEx.address || ''}
                    onChange={(e) => updateSubExtra('address', e.target.value)}
                    onBlur={flushDetail}
                    className="w-full p-3 rounded-[12px] border border-[var(--line)]"
                  />
                </div>
              </section>

              <div className="space-y-3">
                <section className="ion-card p-6 space-y-3">
                  <h3 className="m-0 text-[16px] font-bold text-[var(--head)]">Rates and compliance</h3>
                  <div className="grid sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block font-semibold text-[var(--muted)] mb-1">Rate (£/hour)</label>
                      <input
                        type="number"
                        step="0.01"
                        value={detail.costRate}
                        onChange={(e) => setDetail({ ...detail, costRate: Number(e.target.value) })}
                        onBlur={flushDetail}
                        className="w-full h-10 px-3 rounded-[12px] border border-[var(--line)] num"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold text-[var(--muted)] mb-1">Payment terms</label>
                      <Dropdown
                        value={subEx.terms || '30 days'}
                        options={[
                          { value: '7 days', label: '7 days' },
                          { value: '14 days', label: '14 days' },
                          { value: '30 days', label: '30 days' },
                          { value: '30 days end of month', label: '30 days end of month' },
                        ]}
                        onChange={(val) => {
                          updateSubExtra('terms', val);
                          saveDetail({
                            permissionsJson: {
                              ...(detail.permissionsJson || {}),
                              _sub: { ...(detail.permissionsJson?._sub || {}), terms: val },
                            },
                          });
                        }}
                      />
                    </div>
                    <div>
                      <label className="block font-semibold text-[var(--muted)] mb-1">Insurance until</label>
                      <input
                        type="date"
                        value={detail.insuranceDue || ''}
                        onChange={(e) => setDetail({ ...detail, insuranceDue: e.target.value })}
                        onBlur={flushDetail}
                        className="w-full h-10 px-3 rounded-[12px] border border-[var(--line)]"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold text-[var(--muted)] mb-1">Cover</label>
                      <input
                        value={subEx.cover || ''}
                        onChange={(e) => updateSubExtra('cover', e.target.value)}
                        onBlur={flushDetail}
                        placeholder="e.g. £5m public liability"
                        className="w-full h-10 px-3 rounded-[12px] border border-[var(--line)]"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold text-[var(--muted)] mb-1">UTR</label>
                      <input
                        value={subEx.utr || ''}
                        onChange={(e) => updateSubExtra('utr', e.target.value)}
                        onBlur={flushDetail}
                        className="w-full h-10 px-3 rounded-[12px] border border-[var(--line)] num"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold text-[var(--muted)] mb-1">CIS status</label>
                      <Dropdown
                        value={subEx.cis || 'Net, 20% deducted'}
                        options={[
                          { value: 'Gross', label: 'Gross' },
                          { value: 'Net, 20% deducted', label: 'Net, 20% deducted' },
                          { value: 'Unverified, 30% deducted', label: 'Unverified, 30% deducted' },
                          { value: 'Not in CIS', label: 'Not in CIS' },
                        ]}
                        onChange={(val) => {
                          updateSubExtra('cis', val);
                          saveDetail({
                            permissionsJson: {
                              ...(detail.permissionsJson || {}),
                              _sub: { ...(detail.permissionsJson?._sub || {}), cis: val },
                            },
                          });
                        }}
                      />
                    </div>
                  </div>

                  <div className="pt-2 border-t border-[var(--line2)] space-y-3">
                    <div>
                      <div className="font-bold text-[13px] text-[var(--head)]">Bank details</div>
                      <div className="text-[11px] text-[var(--muted)]">For paying approved invoices.</div>
                    </div>
                    <div>
                      <label className="block font-semibold text-[var(--muted)] mb-1">Account name</label>
                      <input
                        value={subEx.bankName || detail.name}
                        onChange={(e) => updateSubExtra('bankName', e.target.value)}
                        onBlur={flushDetail}
                        className="w-full h-10 px-3 rounded-[12px] border border-[var(--line)]"
                      />
                    </div>
                    <div className="grid sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block font-semibold text-[var(--muted)] mb-1">Sort code</label>
                        <input
                          value={subEx.sortCode || ''}
                          onChange={(e) => updateSubExtra('sortCode', e.target.value)}
                          onBlur={flushDetail}
                          placeholder="00-00-00"
                          className="w-full h-10 px-3 rounded-[12px] border border-[var(--line)] num"
                        />
                      </div>
                      <div>
                        <label className="block font-semibold text-[var(--muted)] mb-1">Account no.</label>
                        <input
                          value={subEx.accountNo || ''}
                          onChange={(e) => updateSubExtra('accountNo', e.target.value)}
                          onBlur={flushDetail}
                          placeholder="8 digits"
                          className="w-full h-10 px-3 rounded-[12px] border border-[var(--line)] num"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="block font-semibold text-[var(--muted)] mb-1">Notes</label>
                      <textarea
                        rows={2}
                        value={subEx.notes || ''}
                        onChange={(e) => updateSubExtra('notes', e.target.value)}
                        onBlur={flushDetail}
                        placeholder="Notice needed, out of hours cover, areas covered"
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
              <ContactsTab entityType="subcontractor" entityId={detail.id} />
            </section>
          )}
          {tab === 'jobs' && (
            <section className="ion-card p-6 space-y-4 text-xs">
              <div>
                <h3 className="m-0 text-[16px] font-bold text-[var(--head)]">Jobs</h3>
                <p className="m-0 mt-0.5 text-[var(--muted)]">Every visit booked for {detail.name}.</p>
              </div>
              <div className="rounded-[14px] border border-dashed border-[var(--line)] py-8 text-center text-[var(--muted)]">
                Not booked on any jobs yet.
              </div>
            </section>
          )}
          {tab === 'invoices' && (
            <section className="ion-card p-6 space-y-4 text-xs">
              <div>
                <h3 className="m-0 text-[16px] font-bold text-[var(--head)]">Invoices</h3>
                <p className="m-0 mt-0.5 text-[var(--muted)]">
                  Their invoices against each works order. Approve it here and it goes on the job&apos;s costs.
                </p>
              </div>
              <div className="rounded-[14px] border border-dashed border-[var(--line)] py-8 text-center text-[var(--muted)]">
                No invoices from this subcontractor yet.
              </div>
            </section>
          )}
          {tab === 'docs' && (
            <section className="ion-card p-6">
              <DocumentsTab entityType="subcontractor" entityId={detail.id} />
            </section>
          )}
        </div>
      )}

      <Modal open={addOpen} onClose={() => setAddOpen(false)} title="Add subcontractor">
        <form onSubmit={createSub} className="space-y-3 text-xs">
          <div>
            <label className="block font-semibold mb-1">Company name</label>
            <input
              required
              autoFocus
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full h-10 px-3 rounded-[12px] border border-[var(--line)] focus:outline-none focus:border-[var(--lime)]"
            />
          </div>
          <div>
            <label className="block font-semibold mb-1">Trade</label>
            <input
              value={trade}
              onChange={(e) => setTrade(e.target.value)}
              placeholder="Roller shutters"
              className="w-full h-10 px-3 rounded-[12px] border border-[var(--line)] focus:outline-none focus:border-[var(--lime)]"
            />
          </div>
          <div>
            <label className="block font-semibold mb-1">Email for works orders</label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full h-10 px-3 rounded-[12px] border border-[var(--line)] focus:outline-none focus:border-[var(--lime)]"
            />
          </div>
          <p className="m-0 text-[var(--muted)]">You can fill in the rest on the next page.</p>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" type="button" onClick={() => setAddOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">
              <Check className="w-3.5 h-3.5" /> Add subcontractor
            </Button>
          </div>
        </form>
      </Modal>
    </Layout>
  );
}
