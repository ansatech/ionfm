import React, { useEffect, useMemo, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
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

type StaffTab =
  | 'details'
  | 'leave'
  | 'rates'
  | 'vehicle'
  | 'quals'
  | 'kit'
  | 'stock'
  | 'perms'
  | 'docs';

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

  // Absence form
  const [absDate, setAbsDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [absType, setAbsType] = useState<'LEAVE' | 'SICK' | 'TRAINING'>('LEAVE');
  const [absNote, setAbsNote] = useState('');

  // Qual / Kit / Stock quick add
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
    if (!selectedId && rows[0]) setSelectedId(rows[0].id);
  }

  async function loadDetail(id: number) {
    const d = await api<StaffRow>(`/engineers/${id}`);
    setDetail(d);
  }

  useEffect(() => {
    loadList();
  }, []);

  useEffect(() => {
    if (selectedId) loadDetail(selectedId);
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
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <SearchInput value={q} onChange={setQ} placeholder="Search staff, code, trade, van..." />
          <Button onClick={() => setAddOpen(true)}>
            <Plus className="w-3.5 h-3.5" /> Add Staff
          </Button>
        </div>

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

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-4 bg-white rounded-xl border border-[var(--line)] overflow-hidden h-fit">
            {filtered.length === 0 ? (
              <EmptyState message="No staff match filter" />
            ) : (
              <div className="divide-y divide-[var(--line2)] max-h-[680px] overflow-y-auto">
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
                    <div className="min-w-0">
                      <div className="font-bold text-[var(--head)] truncate">{s.name}</div>
                      <div className="text-[11px] text-[var(--muted)] truncate">
                        {s.trade || 'Engineer'} {s.vanReg ? `· ${s.vanReg}` : ''}
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="lg:col-span-8 bg-white rounded-xl border border-[var(--line)] p-5">
            {!detail ? (
              <EmptyState message="Select a staff member" />
            ) : (
              <div className="space-y-4 text-xs">
                <div className="flex items-center justify-between pb-3 border-b border-[var(--line2)]">
                  <div className="flex items-center gap-3">
                    <Avatar initials={detail.code} color={detail.avatarColor} />
                    <div>
                      <h2 className="text-lg font-bold text-[var(--head)]">{detail.name}</h2>
                      <div className="text-[var(--muted)]">
                        {detail.code} · {detail.position || detail.trade || 'Field Engineer'}
                      </div>
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap gap-1 border-b border-[var(--line2)]">
                  {(
                    [
                      ['details', 'Details'],
                      ['leave', `Leave (${detail.absences.length})`],
                      ['rates', 'Pay & charge rates'],
                      ['vehicle', 'Vehicle'],
                      ['quals', `Licences (${detail.qualsJson?.length || 0})`],
                      ['kit', `Van equipment (${detail.kitJson?.length || 0})`],
                      ['stock', `Van stock (${detail.stockItems?.length || 0})`],
                      ['perms', 'Permissions'],
                      ['docs', 'Documents'],
                    ] as [StaffTab, string][]
                  ).map(([k, lbl]) => (
                    <button
                      key={k}
                      type="button"
                      onClick={() => setTab(k)}
                      className={`px-3 py-1.5 font-semibold border-b-2 ${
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
                  <div className="space-y-3">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <Field label="Name" val={detail.name} onChange={(v) => setDetail({ ...detail, name: v })} />
                      <Field label="Position" val={detail.position || ''} onChange={(v) => setDetail({ ...detail, position: v })} />
                      <Field label="Trade" val={detail.trade || ''} onChange={(v) => setDetail({ ...detail, trade: v })} />
                      <Field label="Email" val={detail.email || ''} onChange={(v) => setDetail({ ...detail, email: v })} />
                      <Field label="Phone" val={detail.phone || ''} onChange={(v) => setDetail({ ...detail, phone: v })} />
                    </div>
                    <Button
                      onClick={() =>
                        saveDetail({
                          name: detail.name,
                          position: detail.position || undefined,
                          trade: detail.trade || undefined,
                          email: detail.email || undefined,
                          phone: detail.phone || undefined,
                        })
                      }
                    >
                      Save Details
                    </Button>
                  </div>
                )}

                {tab === 'leave' && (
                  <div className="space-y-3">
                    <div className="text-[var(--muted)]">
                      Annual allowance: <strong>{detail.annualLeaveAllowance} days</strong>
                    </div>
                    <form onSubmit={addAbsence} className="flex flex-wrap gap-2">
                      <input
                        type="date"
                        required
                        value={absDate}
                        onChange={(e) => setAbsDate(e.target.value)}
                        className="px-2.5 py-1.5 rounded-lg border border-[var(--line)]"
                      />
                      <select
                        value={absType}
                        onChange={(e) => setAbsType(e.target.value as 'LEAVE' | 'SICK' | 'TRAINING')}
                        className="px-2.5 py-1.5 rounded-lg border border-[var(--line)] bg-white"
                      >
                        <option value="LEAVE">Leave</option>
                        <option value="SICK">Sick</option>
                        <option value="TRAINING">Training</option>
                      </select>
                      <input
                        value={absNote}
                        onChange={(e) => setAbsNote(e.target.value)}
                        placeholder="Note"
                        className="flex-1 px-2.5 py-1.5 rounded-lg border border-[var(--line)]"
                      />
                      <Button type="submit">Book Absence</Button>
                    </form>
                    <div className="divide-y divide-[var(--line2)] border border-[var(--line2)] rounded-xl">
                      {detail.absences.map((a) => (
                        <div key={a.id} className="p-2.5 flex items-center justify-between">
                          <span>
                            <strong>{a.date}</strong> · {a.type} {a.note ? `— ${a.note}` : ''}
                          </span>
                          <button
                            type="button"
                            onClick={async () => {
                              await api(`/engineers/${detail.id}/absences/${a.id}`, { method: 'DELETE' });
                              loadDetail(detail.id);
                            }}
                            className="text-[var(--muted)] hover:text-[var(--redInk)]"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {tab === 'rates' && (
                  <div className="space-y-3">
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <Field
                        label="Cost Rate (£/hr)"
                        type="number"
                        val={String(detail.costRate)}
                        onChange={(v) => setDetail({ ...detail, costRate: Number(v) || 0 })}
                      />
                      <Field
                        label="Charge Rate (£/hr)"
                        type="number"
                        val={String(detail.chargeRate)}
                        onChange={(v) => setDetail({ ...detail, chargeRate: Number(v) || 0 })}
                      />
                      <Field
                        label="Overtime Multiplier"
                        type="number"
                        val={String(detail.overtimeMultiplier)}
                        onChange={(v) => setDetail({ ...detail, overtimeMultiplier: Number(v) || 1.5 })}
                      />
                    </div>
                    <Button
                      onClick={() =>
                        saveDetail({
                          costRate: detail.costRate,
                          chargeRate: detail.chargeRate,
                          hourlyRate: detail.chargeRate,
                          overtimeMultiplier: detail.overtimeMultiplier,
                        })
                      }
                    >
                      Save Rates
                    </Button>
                  </div>
                )}

                {tab === 'vehicle' && (
                  <div className="space-y-3">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <Field label="Van Reg" val={detail.vanReg || ''} onChange={(v) => setDetail({ ...detail, vanReg: v })} />
                      <Field label="Vehicle Model" val={detail.vehicleModel || ''} onChange={(v) => setDetail({ ...detail, vehicleModel: v })} />
                      <Field label="MOT Due" type="date" val={detail.motDue || ''} onChange={(v) => setDetail({ ...detail, motDue: v })} />
                      <Field label="Service Due" type="date" val={detail.serviceDue || ''} onChange={(v) => setDetail({ ...detail, serviceDue: v })} />
                      <Field label="Road Tax Due" type="date" val={detail.taxDue || ''} onChange={(v) => setDetail({ ...detail, taxDue: v })} />
                      <Field label="Insurance Due" type="date" val={detail.insuranceDue || ''} onChange={(v) => setDetail({ ...detail, insuranceDue: v })} />
                      <Field label="Fuel Card" val={detail.fuelCard || ''} onChange={(v) => setDetail({ ...detail, fuelCard: v })} />
                      <Field label="Tracker Ref" val={detail.trackerRef || ''} onChange={(v) => setDetail({ ...detail, trackerRef: v })} />
                    </div>
                    <Button
                      onClick={() =>
                        saveDetail({
                          vanReg: detail.vanReg || undefined,
                          vehicleModel: detail.vehicleModel || undefined,
                          motDue: detail.motDue || undefined,
                          serviceDue: detail.serviceDue || undefined,
                          taxDue: detail.taxDue || undefined,
                          insuranceDue: detail.insuranceDue || undefined,
                          fuelCard: detail.fuelCard || undefined,
                          trackerRef: detail.trackerRef || undefined,
                        })
                      }
                    >
                      Save Vehicle
                    </Button>
                  </div>
                )}

                {tab === 'quals' && (
                  <div className="space-y-3">
                    <div className="flex flex-wrap gap-2">
                      <input
                        value={qualName}
                        onChange={(e) => setQualName(e.target.value)}
                        placeholder="Qualification / Licence (e.g. FIA BS 5839)"
                        className="flex-1 px-2.5 py-1.5 rounded-lg border border-[var(--line)]"
                      />
                      <input
                        type="date"
                        value={qualExp}
                        onChange={(e) => setQualExp(e.target.value)}
                        className="px-2.5 py-1.5 rounded-lg border border-[var(--line)]"
                      />
                      <Button
                        onClick={async () => {
                          if (!qualName.trim()) return;
                          const next = [...(detail.qualsJson || []), { name: qualName.trim(), expires: qualExp || undefined }];
                          setQualName('');
                          setQualExp('');
                          await saveDetail({ qualsJson: next });
                        }}
                      >
                        Add
                      </Button>
                    </div>
                    <div className="divide-y divide-[var(--line2)] border border-[var(--line2)] rounded-xl">
                      {(detail.qualsJson || []).map((ql, idx) => (
                        <div key={idx} className="p-2.5 flex items-center justify-between">
                          <span>
                            <strong>{ql.name}</strong> {ql.expires ? `· Expires ${ql.expires}` : ''}
                          </span>
                          <button
                            type="button"
                            onClick={() => saveDetail({ qualsJson: (detail.qualsJson || []).filter((_, i) => i !== idx) })}
                            className="text-[var(--muted)] hover:text-[var(--redInk)]"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {tab === 'kit' && (
                  <div className="space-y-3">
                    <div className="flex flex-wrap gap-2">
                      <input
                        value={kitName}
                        onChange={(e) => setKitName(e.target.value)}
                        placeholder="Equipment (e.g. Megger MFT1741)"
                        className="flex-1 px-2.5 py-1.5 rounded-lg border border-[var(--line)]"
                      />
                      <input
                        value={kitSerial}
                        onChange={(e) => setKitSerial(e.target.value)}
                        placeholder="Serial"
                        className="w-28 px-2.5 py-1.5 rounded-lg border border-[var(--line)]"
                      />
                      <input
                        type="date"
                        value={kitDue}
                        onChange={(e) => setKitDue(e.target.value)}
                        className="px-2.5 py-1.5 rounded-lg border border-[var(--line)]"
                      />
                      <Button
                        onClick={async () => {
                          if (!kitName.trim()) return;
                          const next = [
                            ...(detail.kitJson || []),
                            { name: kitName.trim(), serial: kitSerial.trim() || undefined, calDue: kitDue || undefined },
                          ];
                          setKitName('');
                          setKitSerial('');
                          setKitDue('');
                          await saveDetail({ kitJson: next });
                        }}
                      >
                        Add
                      </Button>
                    </div>
                    <div className="divide-y divide-[var(--line2)] border border-[var(--line2)] rounded-xl">
                      {(detail.kitJson || []).map((kt, idx) => (
                        <div key={idx} className="p-2.5 flex items-center justify-between">
                          <span>
                            <strong>{kt.name}</strong> {kt.serial ? `(${kt.serial})` : ''}{' '}
                            {kt.calDue ? `· Cal due ${kt.calDue}` : ''}
                          </span>
                          <button
                            type="button"
                            onClick={() => saveDetail({ kitJson: (detail.kitJson || []).filter((_, i) => i !== idx) })}
                            className="text-[var(--muted)] hover:text-[var(--redInk)]"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {tab === 'stock' && (
                  <div className="space-y-3">
                    <form onSubmit={addVanStock} className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                      <input
                        required
                        value={vanSku}
                        onChange={(e) => setVanSku(e.target.value)}
                        placeholder="SKU"
                        className="sm:col-span-3 px-2.5 py-1.5 rounded-lg border border-[var(--line)]"
                      />
                      <input
                        required
                        value={vanItemName}
                        onChange={(e) => setVanItemName(e.target.value)}
                        placeholder="Item name"
                        className="sm:col-span-4 px-2.5 py-1.5 rounded-lg border border-[var(--line)]"
                      />
                      <input
                        type="number"
                        value={vanQty}
                        onChange={(e) => setVanQty(e.target.value)}
                        placeholder="Qty"
                        className="sm:col-span-2 px-2.5 py-1.5 rounded-lg border border-[var(--line)]"
                      />
                      <input
                        type="number"
                        step="0.01"
                        value={vanCost}
                        onChange={(e) => setVanCost(e.target.value)}
                        placeholder="Cost £"
                        className="sm:col-span-2 px-2.5 py-1.5 rounded-lg border border-[var(--line)]"
                      />
                      <Button type="submit" className="sm:col-span-1">
                        Add
                      </Button>
                    </form>
                    <div className="divide-y divide-[var(--line2)] border border-[var(--line2)] rounded-xl">
                      {(detail.stockItems || []).map((st) => (
                        <div key={st.id} className="p-2.5 flex items-center justify-between">
                          <div>
                            <div className="font-bold text-[var(--head)]">
                              {st.name} <span className="font-mono text-[var(--muted)]">({st.sku})</span>
                            </div>
                            <div className="text-[11px] text-[var(--muted)]">{formatGBP(st.unitCost)}</div>
                          </div>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => adjustVanStock(st.id, -1)}
                              className="w-6 h-6 rounded border border-[var(--line)] font-bold"
                            >
                              -
                            </button>
                            <span className="font-bold num w-6 text-center">{st.qty}</span>
                            <button
                              type="button"
                              onClick={() => adjustVanStock(st.id, 1)}
                              className="w-6 h-6 rounded border border-[var(--line)] font-bold"
                            >
                              +
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {tab === 'perms' && (
                  <div className="space-y-3">
                    <Field
                      label="Mobile PO Limit (£)"
                      type="number"
                      val={String(detail.poLimit)}
                      onChange={(v) => setDetail({ ...detail, poLimit: Number(v) || 0 })}
                    />
                    <div className="space-y-1.5">
                      {(['canRaisePo', 'canEditCompleted', 'seeAllJobs'] as const).map((pk) => {
                        const checked = Boolean(detail.permissionsJson?.[pk]);
                        return (
                          <label key={pk} className="flex items-center gap-2 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={(e) =>
                                setDetail({
                                  ...detail,
                                  permissionsJson: { ...(detail.permissionsJson || {}), [pk]: e.target.checked },
                                })
                              }
                              className="accent-[var(--lime)]"
                            />
                            <span>
                              {pk === 'canRaisePo'
                                ? 'Can raise POs on mobile app'
                                : pk === 'canEditCompleted'
                                  ? 'Can reopen completed visits'
                                  : 'Can view all team jobs'}
                            </span>
                          </label>
                        );
                      })}
                    </div>
                    <Button
                      onClick={() =>
                        saveDetail({
                          poLimit: detail.poLimit,
                          permissionsJson: detail.permissionsJson || {},
                        })
                      }
                    >
                      Save Permissions
                    </Button>
                  </div>
                )}

                {tab === 'docs' && <DocumentsTab entityType="engineer" entityId={detail.id} />}
              </div>
            )}
          </div>
        </div>
      </div>

      <Modal open={addOpen} title="Add Staff Member" onClose={() => setAddOpen(false)}>
        <form onSubmit={createStaff} className="space-y-3 text-xs">
          <div className="grid grid-cols-2 gap-2">
            <Field label="Initials / Code *" val={newCode} onChange={setNewCode} required />
            <Field label="Full Name *" val={newName} onChange={setNewName} required />
            <Field label="Trade" val={newTrade} onChange={setNewTrade} />
            <Field label="Van Reg" val={newVan} onChange={setNewVan} />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setAddOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">Add Staff</Button>
          </div>
        </form>
      </Modal>
    </Layout>
  );
}

function Field({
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
