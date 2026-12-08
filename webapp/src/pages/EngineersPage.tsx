import React, { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, Plus, Trash2 } from 'lucide-react';
import { Layout } from '../components/Layout';
import { AlphaJumpBar } from '../components/records/AlphaJumpBar';
import { DocumentsTab } from '../components/records/DocumentsTab';
import { Avatar, Button, EmptyState, Modal, SearchInput } from '../components/ui';
import { api } from '../lib/api';
import { formatGBP } from '../lib/constants';
import { exportToCsv } from '../lib/csv';

interface StockItemRow {
  id: number;
  sku: string;
  name: string;
  qty: number;
  minQty: number;
  unitCost: number;
}

interface StaffRow {
  id: number;
  code: string;
  name: string;
  avatarColor: string;
  trade?: string | null;
  position?: string | null;
  email?: string | null;
  phone?: string | null;
  hourlyRate: number;
  costRate: number;
  chargeRate: number;
  overtimeMultiplier: number;
  vanReg?: string | null;
  vehicleModel?: string | null;
  motDue?: string | null;
  serviceDue?: string | null;
  taxDue?: string | null;
  insuranceDue?: string | null;
  fuelCard?: string | null;
  trackerRef?: string | null;
  poLimit: number;
  annualLeaveAllowance: number;
  isActive: boolean;
  qualsJson?: { name: string; expires?: string }[] | null;
  kitJson?: { name: string; serial?: string; calDue?: string }[] | null;
  permissionsJson?: Record<string, boolean> | null;
  absences: { id: number; date: string; type: string; note?: string | null }[];
  stockItems?: StockItemRow[];
}

type StaffTab = 'details' | 'quals' | 'vehicle' | 'stock' | 'leave' | 'perms' | 'docs';

export function EngineersPage() {
  const [staff, setStaff] = useState<StaffRow[]>([]);
  const [q, setQ] = useState('');
  const [letter, setLetter] = useState('');
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [detail, setDetail] = useState<StaffRow | null>(null);
  const [tab, setTab] = useState<StaffTab>('details');

  const [addOpen, setAddOpen] = useState(false);
  const [newCode, setNewCode] = useState('');
  const [newName, setNewName] = useState('');
  const [newTrade, setNewTrade] = useState('');
  const [newVan, setNewVan] = useState('');

  const [absDate, setAbsDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [absType, setAbsType] = useState<'LEAVE' | 'SICK' | 'TRAINING'>('LEAVE');
  const [absNote, setAbsNote] = useState('');

  const [qualName, setQualName] = useState('');
  const [qualExp, setQualExp] = useState('');
  const [kitName, setKitName] = useState('');
  const [kitSerial, setKitSerial] = useState('');
  const [kitDue, setKitDue] = useState('');
  const [vanSku, setVanSku] = useState('');
  const [vanItemName, setVanItemName] = useState('');
  const [vanQty, setVanQty] = useState('1');
  const [vanCost, setVanCost] = useState('0');

  async function loadList() {
    const rows = await api<StaffRow[]>('/engineers?subcontractors=false');
    setStaff(rows);
  }

  async function loadDetail(id: number) {
    const d = await api<StaffRow>(`/engineers/${id}`);
    setDetail(d);
  }

  useEffect(() => {
    loadList();
  }, []);

  useEffect(() => {
    if (!selectedId) {
      setDetail(null);
      return;
    }
    loadDetail(selectedId);
  }, [selectedId]);

  const filtered = useMemo(() => {
    const term = q.trim().toLowerCase();
    return staff.filter((s) => {
      if (letter && !s.name.toUpperCase().startsWith(letter)) return false;
      if (!term) return true;
      return `${s.name} ${s.code} ${s.trade || ''} ${s.vanReg || ''}`.toLowerCase().includes(term);
    });
  }, [staff, q, letter]);

  async function createStaff(e: React.FormEvent) {
    e.preventDefault();
    const created = await api<StaffRow>('/engineers', {
      method: 'POST',
      body: JSON.stringify({
        code: newCode.trim().toUpperCase(),
        name: newName.trim(),
        trade: newTrade.trim() || undefined,
        vanReg: newVan.trim() || undefined,
        isSubcontractor: false,
      }),
    });
    setAddOpen(false);
    setNewCode('');
    setNewName('');
    setNewTrade('');
    setNewVan('');
    await loadList();
    setSelectedId(created.id);
    setTab('details');
  }

  async function saveDetail(patch: Record<string, unknown>) {
    if (!detail) return;
    await api(`/engineers/${detail.id}`, { method: 'PATCH', body: JSON.stringify(patch) });
    await Promise.all([loadList(), loadDetail(detail.id)]);
  }

  async function addAbsence(e: React.FormEvent) {
    e.preventDefault();
    if (!detail) return;
    await api(`/engineers/${detail.id}/absences`, {
      method: 'POST',
      body: JSON.stringify({ date: absDate, type: absType, note: absNote.trim() || undefined }),
    });
    setAbsNote('');
    loadDetail(detail.id);
  }

  async function addVanStock(e: React.FormEvent) {
    e.preventDefault();
    if (!detail || !vanSku.trim() || !vanItemName.trim()) return;
    await api('/stock', {
      method: 'POST',
      body: JSON.stringify({
        sku: vanSku.trim().toUpperCase(),
        name: vanItemName.trim(),
        location: `Van ${detail.vanReg || detail.code}`,
        engineerId: detail.id,
        qty: Number(vanQty) || 0,
        unitCost: Number(vanCost) || 0,
      }),
    });
    setVanSku('');
    setVanItemName('');
    setVanQty('1');
    setVanCost('0');
    loadDetail(detail.id);
  }

  async function adjustVanStock(itemId: number, delta: number) {
    if (!detail) return;
    await api(`/stock/${itemId}/adjust`, {
      method: 'POST',
      body: JSON.stringify({ delta, reason: delta > 0 ? 'Van restock' : 'Van adjustment' }),
    });
    loadDetail(detail.id);
  }

  return (
    <Layout title="Staff">
      {!detail ? (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <SearchInput value={q} onChange={setQ} placeholder="Search staff, code, trade, van..." className="w-72" />
            <Button size="md" onClick={() => setAddOpen(true)}>
              <Plus className="w-4 h-4" /> New staff member
            </Button>
          </div>

          <section className="ion-card overflow-hidden">
            <AlphaJumpBar
              active={letter}
              onSelect={setLetter}
              total={filtered.length}
              onExportCsv={() =>
                exportToCsv(
                  `ionfm-staff-${new Date().toISOString().slice(0, 10)}.csv`,
                  ['Code', 'Name', 'Trade', 'Van Reg', 'Cost Rate', 'Charge Rate', 'PO Limit'],
                  filtered.map((s) => [s.code, s.name, s.trade || '', s.vanReg || '', s.costRate, s.chargeRate, s.poLimit]),
                )
              }
            />

            {filtered.length === 0 ? (
              <EmptyState message="No staff match" />
            ) : (
              <div className="overflow-x-auto">
                <table className="ion-table text-[13px]">
                  <thead>
                    <tr>
                      <th>Staff member</th>
                      <th>Trade / role</th>
                      <th>Van reg</th>
                      <th>Cost / Charge</th>
                      <th>PO limit</th>
                      <th>Absences</th>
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
                            <div>
                              <b className="text-[var(--head)]">{s.name}</b>
                              <div className="text-[11.5px] text-[var(--muted)]">{s.email || s.code}</div>
                            </div>
                          </div>
                        </td>
                        <td>{s.trade || s.position || 'Engineer'}</td>
                        <td className="num font-semibold">{s.vanReg || '—'}</td>
                        <td className="num">
                          £{s.costRate}/hr · <b>£{s.chargeRate}/hr</b>
                        </td>
                        <td className="num">£{s.poLimit}</td>
                        <td className="num">{s.absences?.length || 0}</td>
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
          <section className="ion-card p-6 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <Button variant="secondary" size="sm" onClick={() => setSelectedId(null)}>
                <ArrowLeft className="w-3.5 h-3.5" /> Back to staff
              </Button>
              <Avatar initials={detail.code} color={detail.avatarColor} />
              <div>
                <h2 className="m-0 text-[20px] font-extrabold text-[var(--head)]">{detail.name}</h2>
                <p className="m-0 text-xs text-[var(--muted)]">
                  {detail.trade || detail.position || 'Engineer'} · Van {detail.vanReg || 'unassigned'}
                </p>
              </div>
            </div>
          </section>

          <section className="ion-card overflow-hidden">
            <div className="ion-tabs">
              {(
                [
                  ['details', 'Details & rates'],
                  ['quals', `Licences & quals (${(detail.qualsJson || []).length})`],
                  ['vehicle', 'Van & equipment'],
                  ['stock', `Van stock (${(detail.stockItems || []).length})`],
                  ['leave', `Absences (${detail.absences.length})`],
                  ['perms', 'App permissions'],
                  ['docs', 'Documents'],
                ] as [StaffTab, string][]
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
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    saveDetail({
                      name: detail.name,
                      trade: detail.trade || undefined,
                      position: detail.position || undefined,
                      email: detail.email || undefined,
                      phone: detail.phone || undefined,
                      costRate: Number(detail.costRate) || 22,
                      chargeRate: Number(detail.chargeRate) || 50,
                      poLimit: Number(detail.poLimit) || 150,
                      annualLeaveAllowance: Number(detail.annualLeaveAllowance) || 28,
                    });
                  }}
                  className="grid sm:grid-cols-2 gap-4 text-xs"
                >
                  <div>
                    <label className="block font-bold text-[var(--head)] mb-1">Full name</label>
                    <input
                      value={detail.name}
                      onChange={(e) => setDetail({ ...detail, name: e.target.value })}
                      className="w-full h-10 px-3 rounded-[12px] border border-[var(--line)]"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-[var(--head)] mb-1">Trade / role</label>
                    <input
                      value={detail.trade || ''}
                      onChange={(e) => setDetail({ ...detail, trade: e.target.value })}
                      className="w-full h-10 px-3 rounded-[12px] border border-[var(--line)]"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-[var(--head)] mb-1">Email</label>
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
                    <label className="block font-bold text-[var(--head)] mb-1">Cost rate (£/hr)</label>
                    <input
                      type="number"
                      step="0.01"
                      value={detail.costRate}
                      onChange={(e) => setDetail({ ...detail, costRate: Number(e.target.value) })}
                      className="w-full h-10 px-3 rounded-[12px] border border-[var(--line)] num"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-[var(--head)] mb-1">Charge rate (£/hr)</label>
                    <input
                      type="number"
                      step="0.01"
                      value={detail.chargeRate}
                      onChange={(e) => setDetail({ ...detail, chargeRate: Number(e.target.value) })}
                      className="w-full h-10 px-3 rounded-[12px] border border-[var(--line)] num"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-[var(--head)] mb-1">PO approval limit (£)</label>
                    <input
                      type="number"
                      value={detail.poLimit}
                      onChange={(e) => setDetail({ ...detail, poLimit: Number(e.target.value) })}
                      className="w-full h-10 px-3 rounded-[12px] border border-[var(--line)] num"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-[var(--head)] mb-1">Annual leave allowance (days)</label>
                    <input
                      type="number"
                      value={detail.annualLeaveAllowance}
                      onChange={(e) => setDetail({ ...detail, annualLeaveAllowance: Number(e.target.value) })}
                      className="w-full h-10 px-3 rounded-[12px] border border-[var(--line)] num"
                    />
                  </div>
                  <div className="sm:col-span-2 flex justify-end">
                    <Button type="submit">Save staff details</Button>
                  </div>
                </form>
              )}

              {tab === 'quals' && (
                <div className="space-y-4 text-xs">
                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      if (!qualName.trim()) return;
                      const next = [...(detail.qualsJson || []), { name: qualName.trim(), expires: qualExp || undefined }];
                      await saveDetail({ qualsJson: next });
                      setQualName('');
                      setQualExp('');
                    }}
                    className="flex flex-wrap gap-2"
                  >
                    <input
                      required
                      value={qualName}
                      onChange={(e) => setQualName(e.target.value)}
                      placeholder="Qualification (e.g. IPAF 3a/3b, ECS Gold Card)"
                      className="flex-1 h-10 px-3 rounded-[12px] border border-[var(--line)]"
                    />
                    <input
                      type="date"
                      value={qualExp}
                      onChange={(e) => setQualExp(e.target.value)}
                      className="h-10 px-3 rounded-[12px] border border-[var(--line)]"
                    />
                    <Button type="submit" size="sm" className="h-10">
                      Add licence
                    </Button>
                  </form>

                  <table className="ion-table text-xs">
                    <thead>
                      <tr>
                        <th>Qualification / Certificate</th>
                        <th>Expiry</th>
                        <th className="text-right">Remove</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(detail.qualsJson || []).map((ql, idx) => (
                        <tr key={idx}>
                          <td className="font-bold text-[var(--head)]">{ql.name}</td>
                          <td className="num">{ql.expires || 'No expiry'}</td>
                          <td className="text-right">
                            <button
                              type="button"
                              onClick={() =>
                                saveDetail({ qualsJson: (detail.qualsJson || []).filter((_, i) => i !== idx) })
                              }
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

              {tab === 'vehicle' && (
                <div className="space-y-6 text-xs">
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      saveDetail({
                        vanReg: detail.vanReg || undefined,
                        vehicleModel: detail.vehicleModel || undefined,
                        motDue: detail.motDue || undefined,
                        serviceDue: detail.serviceDue || undefined,
                        trackerRef: detail.trackerRef || undefined,
                      });
                    }}
                    className="grid sm:grid-cols-3 gap-3"
                  >
                    <div>
                      <label className="block font-bold mb-1">Van registration</label>
                      <input
                        value={detail.vanReg || ''}
                        onChange={(e) => setDetail({ ...detail, vanReg: e.target.value })}
                        className="w-full h-10 px-3 rounded-[12px] border border-[var(--line)]"
                      />
                    </div>
                    <div>
                      <label className="block font-bold mb-1">Vehicle model</label>
                      <input
                        value={detail.vehicleModel || ''}
                        onChange={(e) => setDetail({ ...detail, vehicleModel: e.target.value })}
                        className="w-full h-10 px-3 rounded-[12px] border border-[var(--line)]"
                      />
                    </div>
                    <div>
                      <label className="block font-bold mb-1">MOT due</label>
                      <input
                        type="date"
                        value={detail.motDue || ''}
                        onChange={(e) => setDetail({ ...detail, motDue: e.target.value })}
                        className="w-full h-10 px-3 rounded-[12px] border border-[var(--line)]"
                      />
                    </div>
                    <div className="sm:col-span-3 flex justify-end">
                      <Button type="submit">Save vehicle</Button>
                    </div>
                  </form>

                  <div className="pt-4 border-t border-[var(--line2)] space-y-3">
                    <h3 className="text-sm font-bold text-[var(--head)]">Test equipment &amp; kit</h3>
                    <form
                      onSubmit={async (e) => {
                        e.preventDefault();
                        if (!kitName.trim()) return;
                        const next = [
                          ...(detail.kitJson || []),
                          { name: kitName.trim(), serial: kitSerial.trim() || undefined, calDue: kitDue || undefined },
                        ];
                        await saveDetail({ kitJson: next });
                        setKitName('');
                        setKitSerial('');
                        setKitDue('');
                      }}
                      className="flex flex-wrap gap-2"
                    >
                      <input
                        required
                        value={kitName}
                        onChange={(e) => setKitName(e.target.value)}
                        placeholder="Equipment item"
                        className="flex-1 h-10 px-3 rounded-[12px] border border-[var(--line)]"
                      />
                      <input
                        value={kitSerial}
                        onChange={(e) => setKitSerial(e.target.value)}
                        placeholder="Serial no."
                        className="w-36 h-10 px-3 rounded-[12px] border border-[var(--line)]"
                      />
                      <input
                        type="date"
                        value={kitDue}
                        onChange={(e) => setKitDue(e.target.value)}
                        className="h-10 px-3 rounded-[12px] border border-[var(--line)]"
                      />
                      <Button type="submit" size="sm" className="h-10">
                        Add kit
                      </Button>
                    </form>

                    <table className="ion-table text-xs">
                      <thead>
                        <tr>
                          <th>Equipment</th>
                          <th>Serial</th>
                          <th>Calibration due</th>
                          <th className="text-right">Remove</th>
                        </tr>
                      </thead>
                      <tbody>
                        {(detail.kitJson || []).map((k, idx) => (
                          <tr key={idx}>
                            <td className="font-bold">{k.name}</td>
                            <td className="num">{k.serial || '—'}</td>
                            <td className="num">{k.calDue || '—'}</td>
                            <td className="text-right">
                              <button
                                type="button"
                                onClick={() =>
                                  saveDetail({ kitJson: (detail.kitJson || []).filter((_, i) => i !== idx) })
                                }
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
                </div>
              )}

              {tab === 'stock' && (
                <div className="space-y-4 text-xs">
                  <form onSubmit={addVanStock} className="grid sm:grid-cols-5 gap-2">
                    <input
                      required
                      value={vanSku}
                      onChange={(e) => setVanSku(e.target.value)}
                      placeholder="SKU"
                      className="h-10 px-3 rounded-[12px] border border-[var(--line)]"
                    />
                    <input
                      required
                      value={vanItemName}
                      onChange={(e) => setVanItemName(e.target.value)}
                      placeholder="Part name"
                      className="sm:col-span-2 h-10 px-3 rounded-[12px] border border-[var(--line)]"
                    />
                    <input
                      type="number"
                      value={vanQty}
                      onChange={(e) => setVanQty(e.target.value)}
                      placeholder="Qty"
                      className="h-10 px-3 rounded-[12px] border border-[var(--line)] num"
                    />
                    <div className="flex gap-2">
                      <input
                        type="number"
                        step="0.01"
                        value={vanCost}
                        onChange={(e) => setVanCost(e.target.value)}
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
                        <th>SKU</th>
                        <th>Item</th>
                        <th>Unit cost</th>
                        <th className="text-right">Qty on van</th>
                        <th className="text-right">Adjust</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(detail.stockItems || []).map((item) => (
                        <tr key={item.id}>
                          <td className="num text-[var(--muted)]">{item.sku}</td>
                          <td className="font-bold text-[var(--head)]">{item.name}</td>
                          <td className="num">{formatGBP(item.unitCost)}</td>
                          <td className="text-right num font-extrabold">{item.qty}</td>
                          <td className="text-right space-x-1">
                            <button
                              type="button"
                              onClick={() => adjustVanStock(item.id, -1)}
                              className="px-2.5 py-1 rounded-full border border-[var(--line)] font-bold cursor-pointer"
                            >
                              -1
                            </button>
                            <button
                              type="button"
                              onClick={() => adjustVanStock(item.id, 1)}
                              className="px-2.5 py-1 rounded-full border border-[var(--line)] font-bold cursor-pointer"
                            >
                              +1
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {tab === 'leave' && (
                <div className="space-y-4 text-xs">
                  <form onSubmit={addAbsence} className="flex flex-wrap gap-2">
                    <input
                      type="date"
                      value={absDate}
                      onChange={(e) => setAbsDate(e.target.value)}
                      className="h-10 px-3 rounded-[12px] border border-[var(--line)]"
                    />
                    <select
                      value={absType}
                      onChange={(e) => setAbsType(e.target.value as 'LEAVE' | 'SICK' | 'TRAINING')}
                      className="h-10 px-3 rounded-[12px] border border-[var(--line)]"
                    >
                      <option value="LEAVE">Annual leave</option>
                      <option value="SICK">Sick</option>
                      <option value="TRAINING">Training</option>
                    </select>
                    <input
                      value={absNote}
                      onChange={(e) => setAbsNote(e.target.value)}
                      placeholder="Note..."
                      className="flex-1 h-10 px-3 rounded-[12px] border border-[var(--line)]"
                    />
                    <Button type="submit" size="sm" className="h-10">
                      Record absence
                    </Button>
                  </form>

                  <table className="ion-table text-xs">
                    <thead>
                      <tr>
                        <th>Date</th>
                        <th>Type</th>
                        <th>Note</th>
                      </tr>
                    </thead>
                    <tbody>
                      {detail.absences.map((a) => (
                        <tr key={a.id}>
                          <td className="num font-bold">{a.date}</td>
                          <td>{a.type}</td>
                          <td>{a.note || '—'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {tab === 'perms' && (
                <div className="grid sm:grid-cols-2 gap-3 text-xs">
                  {(
                    [
                      ['po', 'Raise purchase orders'],
                      ['values', 'View job sell values'],
                      ['assets', 'Add / edit site assets in app'],
                      ['stock', 'Issue materials from van stock'],
                      ['diaries', 'View other engineers diaries'],
                    ] as const
                  ).map(([k, label]) => {
                    const checked = Boolean((detail.permissionsJson || {})[k]);
                    return (
                      <label
                        key={k}
                        className="flex items-center justify-between p-4 rounded-[14px] border border-[var(--line)] bg-[var(--soft)] font-bold text-[var(--head)] cursor-pointer"
                      >
                        <span>{label}</span>
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={(e) =>
                            saveDetail({
                              permissionsJson: { ...(detail.permissionsJson || {}), [k]: e.target.checked },
                            })
                          }
                          className="accent-[var(--limeDeep)]"
                        />
                      </label>
                    );
                  })}
                </div>
              )}

              {tab === 'docs' && <DocumentsTab entityType="engineer" entityId={detail.id} />}
            </div>
          </section>
        </div>
      )}

      <Modal open={addOpen} onClose={() => setAddOpen(false)} title="Add staff member">
        <form onSubmit={createStaff} className="space-y-3 text-xs">
          <input
            required
            value={newCode}
            onChange={(e) => setNewCode(e.target.value)}
            placeholder="Initials / Code (e.g. JM)"
            className="w-full h-10 px-3 rounded-[12px] border border-[var(--line)]"
          />
          <input
            required
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="Full name"
            className="w-full h-10 px-3 rounded-[12px] border border-[var(--line)]"
          />
          <input
            value={newTrade}
            onChange={(e) => setNewTrade(e.target.value)}
            placeholder="Trade / specialty"
            className="w-full h-10 px-3 rounded-[12px] border border-[var(--line)]"
          />
          <input
            value={newVan}
            onChange={(e) => setNewVan(e.target.value)}
            placeholder="Van reg (optional)"
            className="w-full h-10 px-3 rounded-[12px] border border-[var(--line)]"
          />
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" type="button" onClick={() => setAddOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">Create staff member</Button>
          </div>
        </form>
      </Modal>
    </Layout>
  );
}
