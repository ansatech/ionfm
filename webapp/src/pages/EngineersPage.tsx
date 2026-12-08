import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Briefcase,
  Calendar,
  Check,
  Clock,
  FileText,
  Lock,
  MoreHorizontal,
  Package,
  Plus,
  Receipt,
  ShieldCheck,
  Trash2,
  Truck,
  User,
} from 'lucide-react';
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

interface HrExtras {
  startDate?: string;
  dob?: string;
  homeAddress?: string;
  ecName?: string;
  ecRel?: string;
  ecPhone?: string;
  niNumber?: string;
  payrollNo?: string;
  bankName?: string;
  sortCode?: string;
  accountNo?: string;
  notes?: string;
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
  qualsJson?: { name: string; number?: string; expires?: string; showInApp?: boolean }[] | null;
  kitJson?: { name: string; serial?: string; calDue?: string; carries?: boolean; showInApp?: boolean }[] | null;
  permissionsJson?: (Record<string, unknown> & { _hr?: HrExtras }) | null;
  absences: { id: number; date: string; type: string; note?: string | null }[];
  stockItems?: StockItemRow[];
}

interface HistoryVisit {
  id: number;
  scheduledDate?: string | null;
  startTime?: string | null;
  endTime?: string | null;
  outcome?: string | null;
  job: { id: number; jobNumber: number; name: string; client?: { name: string }; site?: { name: string } };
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
  | 'history'
  | 'docs';

function daysUntil(iso?: string | null): number | null {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  const now = new Date();
  now.setHours(0, 0, 0, 0);
  d.setHours(0, 0, 0, 0);
  return Math.round((d.getTime() - now.getTime()) / 86400000);
}

export function EngineersPage() {
  const [staff, setStaff] = useState<StaffRow[]>([]);
  const [q, setQ] = useState('');
  const [letter, setLetter] = useState('');
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [detail, setDetail] = useState<StaffRow | null>(null);
  const [tab, setTab] = useState<StaffTab>('details');
  const [savedNotice, setSavedNotice] = useState(false);
  const [historyVisits, setHistoryVisits] = useState<HistoryVisit[]>([]);

  const [addOpen, setAddOpen] = useState(false);
  const [newCode, setNewCode] = useState('');
  const [newName, setNewName] = useState('');
  const [newTrade, setNewTrade] = useState('');
  const [newVan, setNewVan] = useState('');

  const [leaveAddOpen, setLeaveAddOpen] = useState(false);
  const [absDate, setAbsDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [absType, setAbsType] = useState<'LEAVE' | 'SICK' | 'TRAINING'>('LEAVE');
  const [absNote, setAbsNote] = useState('');

  const [qualName, setQualName] = useState('');
  const [qualNo, setQualNo] = useState('');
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
    api<{ items?: { id: number; jobNumber: number; name: string; client?: { name: string }; site?: { name: string }; visits?: { id: number; engineerId?: number | null; scheduledDate?: string | null; startTime?: string | null; endTime?: string | null; outcome?: string | null }[] }[] }>('/jobs?limit=100')
      .then((res) => {
        const visits: HistoryVisit[] = [];
        for (const j of res.items || []) {
          for (const v of j.visits || []) {
            if (v.engineerId === id) {
              visits.push({
                id: v.id,
                scheduledDate: v.scheduledDate,
                startTime: v.startTime,
                endTime: v.endTime,
                outcome: v.outcome,
                job: { id: j.id, jobNumber: j.jobNumber, name: j.name, client: j.client, site: j.site },
              });
            }
          }
        }
        setHistoryVisits(visits);
      })
      .catch(() => setHistoryVisits([]));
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
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 2000);
    await Promise.all([loadList(), loadDetail(detail.id)]);
  }

  function updateHrField(key: keyof HrExtras, value: string) {
    if (!detail) return;
    const prevPerms = detail.permissionsJson || {};
    const prevHr = prevPerms._hr || {};
    setDetail({
      ...detail,
      permissionsJson: {
        ...prevPerms,
        _hr: { ...prevHr, [key]: value },
      },
    });
  }

  async function flushHrAndPersonal() {
    if (!detail) return;
    await saveDetail({
      name: detail.name,
      position: detail.position || undefined,
      trade: detail.trade || undefined,
      email: detail.email || undefined,
      phone: detail.phone || undefined,
      permissionsJson: detail.permissionsJson || undefined,
    });
  }

  async function addAbsence(e: React.FormEvent) {
    e.preventDefault();
    if (!detail) return;
    await api(`/engineers/${detail.id}/absences`, {
      method: 'POST',
      body: JSON.stringify({ date: absDate, type: absType, note: absNote.trim() || undefined }),
    });
    setAbsNote('');
    setLeaveAddOpen(false);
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

  const hr: HrExtras = (detail?.permissionsJson?._hr as HrExtras) || {};
  const leaveTaken = (detail?.absences || []).filter((a) => a.type === 'LEAVE').length;
  const sickDays = (detail?.absences || []).filter((a) => a.type === 'SICK').length;
  const trainingDays = (detail?.absences || []).filter((a) => a.type === 'TRAINING').length;
  const leaveLeft = Math.max(0, (detail?.annualLeaveAllowance || 28) - leaveTaken);
  const dueSoonCount = useMemo(() => {
    if (!detail) return 0;
    let count = 0;
    for (const qItem of detail.qualsJson || []) {
      const d = daysUntil(qItem.expires);
      if (d !== null && d <= 30) count++;
    }
    for (const dt of [detail.motDue, detail.serviceDue, detail.taxDue, detail.insuranceDue]) {
      const d = daysUntil(dt);
      if (d !== null && d <= 30) count++;
    }
    return count;
  }, [detail]);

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
          {/* Top Back Link */}
          <div>
            <button
              type="button"
              onClick={() => setSelectedId(null)}
              className="text-xs font-bold text-[var(--limeInk)] hover:underline cursor-pointer"
            >
              ‹ All staff
            </button>
          </div>

          {/* Header Card with KPI Pill & 10 Sub-tabs */}
          <section className="ion-card p-5 pb-0 overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-4 pb-4">
              <div className="flex flex-wrap items-center gap-5">
                <div className="flex items-center gap-3.5">
                  <Avatar initials={detail.code} color={detail.avatarColor} />
                  <div>
                    <div className="text-[10.5px] font-extrabold tracking-[0.6px] uppercase text-[var(--limeInk)]">
                      ENGINEER
                    </div>
                    <h2 className="m-0 text-[22px] font-extrabold text-[var(--head)] leading-tight">
                      {detail.name}
                    </h2>
                    <div className="text-xs text-[var(--muted)]">
                      {detail.position || detail.trade || 'Engineer'}
                    </div>
                  </div>
                </div>

                {/* KPI Pill Box */}
                <div className="inline-flex flex-wrap items-center gap-5 px-4 py-2 rounded-[14px] border border-[var(--line)] bg-[var(--soft)]/65 text-xs">
                  <div>
                    <div className="text-[10.5px] text-[var(--muted)]">Position</div>
                    <div className="font-bold text-[var(--head)]">{detail.position || detail.trade || 'Engineer'}</div>
                  </div>
                  <span className="w-px h-6 bg-[var(--line)]" />
                  <div>
                    <div className="text-[10.5px] text-[var(--muted)]">Van</div>
                    <div className="font-bold text-[var(--head)] num">{detail.vanReg || '—'}</div>
                  </div>
                  <span className="w-px h-6 bg-[var(--line)]" />
                  <div>
                    <div className="text-[10.5px] text-[var(--muted)]">Leave left</div>
                    <div className="font-bold text-[var(--head)] num">{leaveLeft} days</div>
                  </div>
                  <span className="w-px h-6 bg-[var(--line)]" />
                  <div>
                    <div className="text-[10.5px] text-[var(--muted)]">Due soon</div>
                    <div className={`font-extrabold num ${dueSoonCount > 0 ? 'text-[var(--amberInk)]' : 'text-[var(--head)]'}`}>
                      {dueSoonCount}
                    </div>
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2">
                {savedNotice && (
                  <span className="text-xs font-semibold text-[var(--limeInk)] inline-flex items-center gap-1">
                    <Check className="w-3.5 h-3.5" /> Saved
                  </span>
                )}
                <button
                  type="button"
                  onClick={flushHrAndPersonal}
                  title="Save changes"
                  className="w-9 h-9 rounded-full hover:bg-[var(--soft)] inline-flex items-center justify-center text-[var(--muted)] hover:text-[var(--head)] cursor-pointer"
                >
                  <MoreHorizontal className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* 10 Sub-tabs */}
            <div className="flex items-center gap-5 overflow-x-auto border-t border-[var(--line2)] pt-1">
              {(
                [
                  { key: 'details', label: 'Details', icon: <User className="w-3.5 h-3.5" /> },
                  { key: 'leave', label: 'Leave and sickness', icon: <Calendar className="w-3.5 h-3.5" /> },
                  { key: 'rates', label: 'Rates', icon: <Receipt className="w-3.5 h-3.5" /> },
                  { key: 'vehicle', label: 'Vehicle', icon: <Truck className="w-3.5 h-3.5" /> },
                  {
                    key: 'quals',
                    label: 'Licences',
                    icon: <ShieldCheck className="w-3.5 h-3.5" />,
                    badge: (detail.qualsJson || []).length || undefined,
                  },
                  { key: 'kit', label: 'Van equipment', icon: <Briefcase className="w-3.5 h-3.5" /> },
                  { key: 'stock', label: 'Van stock', icon: <Package className="w-3.5 h-3.5" /> },
                  { key: 'perms', label: 'Permissions', icon: <Lock className="w-3.5 h-3.5" /> },
                  { key: 'history', label: 'History', icon: <Clock className="w-3.5 h-3.5" /> },
                  { key: 'docs', label: 'Documents', icon: <FileText className="w-3.5 h-3.5" /> },
                ] as { key: StaffTab; label: string; icon: React.ReactNode; badge?: number }[]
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

          {/* TAB 1: DETAILS (Personal & Payroll 2-column grid) */}
          {tab === 'details' && (
            <div className="grid lg:grid-cols-2 gap-4 items-start text-xs">
              <section className="ion-card p-6 space-y-4">
                <h3 className="m-0 text-[16px] font-bold text-[var(--head)]">Personal</h3>

                <div className="space-y-3">
                  <div>
                    <label className="block font-semibold text-[var(--muted)] mb-1">Full name</label>
                    <input
                      value={detail.name}
                      onChange={(e) => setDetail({ ...detail, name: e.target.value })}
                      onBlur={flushHrAndPersonal}
                      className="w-full h-10 px-3 rounded-[12px] border border-[var(--line)] text-[13px] text-[var(--head)]"
                    />
                  </div>

                  <div className="grid sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block font-semibold text-[var(--muted)] mb-1">Position</label>
                      <input
                        value={detail.position || detail.trade || ''}
                        onChange={(e) => setDetail({ ...detail, position: e.target.value, trade: e.target.value })}
                        onBlur={flushHrAndPersonal}
                        className="w-full h-10 px-3 rounded-[12px] border border-[var(--line)] text-[13px] text-[var(--head)]"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold text-[var(--muted)] mb-1">Date started</label>
                      <input
                        type="date"
                        value={hr.startDate || ''}
                        onChange={(e) => updateHrField('startDate', e.target.value)}
                        onBlur={flushHrAndPersonal}
                        className="w-full h-10 px-3 rounded-[12px] border border-[var(--line)] text-[13px] text-[var(--head)]"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block font-semibold text-[var(--muted)] mb-1">Email</label>
                    <input
                      value={detail.email || ''}
                      onChange={(e) => setDetail({ ...detail, email: e.target.value })}
                      onBlur={flushHrAndPersonal}
                      className="w-full h-10 px-3 rounded-[12px] border border-[var(--line)] text-[13px] text-[var(--head)]"
                    />
                  </div>

                  <div className="grid sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block font-semibold text-[var(--muted)] mb-1">Phone</label>
                      <input
                        value={detail.phone || ''}
                        onChange={(e) => setDetail({ ...detail, phone: e.target.value })}
                        onBlur={flushHrAndPersonal}
                        className="w-full h-10 px-3 rounded-[12px] border border-[var(--line)] text-[13px] text-[var(--head)] num"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold text-[var(--muted)] mb-1">Date of birth</label>
                      <input
                        type="date"
                        value={hr.dob || ''}
                        onChange={(e) => updateHrField('dob', e.target.value)}
                        onBlur={flushHrAndPersonal}
                        className="w-full h-10 px-3 rounded-[12px] border border-[var(--line)] text-[13px] text-[var(--head)]"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block font-semibold text-[var(--muted)] mb-1">Home address</label>
                    <textarea
                      rows={2}
                      value={hr.homeAddress || ''}
                      onChange={(e) => updateHrField('homeAddress', e.target.value)}
                      onBlur={flushHrAndPersonal}
                      className="w-full p-3 rounded-[12px] border border-[var(--line)] text-[13px] text-[var(--head)]"
                    />
                  </div>

                  <div className="pt-2 border-t border-[var(--line2)] space-y-3">
                    <div className="font-bold text-[13px] text-[var(--head)]">Emergency contact</div>
                    <div className="grid sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block font-semibold text-[var(--muted)] mb-1">Name</label>
                        <input
                          value={hr.ecName || ''}
                          onChange={(e) => updateHrField('ecName', e.target.value)}
                          onBlur={flushHrAndPersonal}
                          className="w-full h-10 px-3 rounded-[12px] border border-[var(--line)] text-[13px] text-[var(--head)]"
                        />
                      </div>
                      <div>
                        <label className="block font-semibold text-[var(--muted)] mb-1">Relationship</label>
                        <input
                          value={hr.ecRel || ''}
                          onChange={(e) => updateHrField('ecRel', e.target.value)}
                          onBlur={flushHrAndPersonal}
                          className="w-full h-10 px-3 rounded-[12px] border border-[var(--line)] text-[13px] text-[var(--head)]"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="block font-semibold text-[var(--muted)] mb-1">Phone</label>
                      <input
                        value={hr.ecPhone || ''}
                        onChange={(e) => updateHrField('ecPhone', e.target.value)}
                        onBlur={flushHrAndPersonal}
                        className="w-full h-10 px-3 rounded-[12px] border border-[var(--line)] text-[13px] text-[var(--head)] num"
                      />
                    </div>
                  </div>
                </div>
              </section>

              <div className="space-y-3">
                <section className="ion-card p-6 space-y-4">
                  <div>
                    <h3 className="m-0 text-[16px] font-bold text-[var(--head)]">Payroll</h3>
                    <p className="m-0 mt-0.5 text-[var(--muted)]">Directors and office managers only.</p>
                  </div>

                  <div className="grid sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block font-semibold text-[var(--muted)] mb-1">NI number</label>
                      <input
                        value={hr.niNumber || ''}
                        onChange={(e) => updateHrField('niNumber', e.target.value)}
                        onBlur={flushHrAndPersonal}
                        className="w-full h-10 px-3 rounded-[12px] border border-[var(--line)] text-[13px] text-[var(--head)] num"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold text-[var(--muted)] mb-1">Payroll no.</label>
                      <input
                        value={hr.payrollNo || ''}
                        onChange={(e) => updateHrField('payrollNo', e.target.value)}
                        onBlur={flushHrAndPersonal}
                        placeholder="Optional"
                        className="w-full h-10 px-3 rounded-[12px] border border-[var(--line)] text-[13px] text-[var(--head)] num"
                      />
                    </div>
                  </div>

                  <div className="pt-2 border-t border-[var(--line2)] space-y-3">
                    <div>
                      <div className="font-bold text-[13px] text-[var(--head)]">Bank details</div>
                      <div className="text-[11px] text-[var(--muted)]">For wages and expenses.</div>
                    </div>
                    <div>
                      <label className="block font-semibold text-[var(--muted)] mb-1">Account name</label>
                      <input
                        value={hr.bankName || detail.name}
                        onChange={(e) => updateHrField('bankName', e.target.value)}
                        onBlur={flushHrAndPersonal}
                        className="w-full h-10 px-3 rounded-[12px] border border-[var(--line)] text-[13px] text-[var(--head)]"
                      />
                    </div>
                    <div className="grid sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block font-semibold text-[var(--muted)] mb-1">Sort code</label>
                        <input
                          value={hr.sortCode || ''}
                          onChange={(e) => updateHrField('sortCode', e.target.value)}
                          onBlur={flushHrAndPersonal}
                          placeholder="00-00-00"
                          className="w-full h-10 px-3 rounded-[12px] border border-[var(--line)] text-[13px] text-[var(--head)] num"
                        />
                      </div>
                      <div>
                        <label className="block font-semibold text-[var(--muted)] mb-1">Account no.</label>
                        <input
                          value={hr.accountNo || ''}
                          onChange={(e) => updateHrField('accountNo', e.target.value)}
                          onBlur={flushHrAndPersonal}
                          placeholder="8 digits"
                          className="w-full h-10 px-3 rounded-[12px] border border-[var(--line)] text-[13px] text-[var(--head)] num"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="block font-semibold text-[var(--muted)] mb-1">Notes</label>
                      <textarea
                        rows={3}
                        value={hr.notes || ''}
                        onChange={(e) => updateHrField('notes', e.target.value)}
                        onBlur={flushHrAndPersonal}
                        placeholder="Anything the office should know"
                        className="w-full p-3 rounded-[12px] border border-[var(--line)] text-[13px] text-[var(--head)]"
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

          {/* TAB 2: LEAVE AND SICKNESS */}
          {tab === 'leave' && (
            <div className="space-y-4">
              <section className="attn">
                <div className="att lime cursor-default">
                  <span className="n num">{leaveLeft}</span>
                  <span className="l">
                    Leave left
                    <small>
                      {leaveTaken} taken of {detail.annualLeaveAllowance} days
                    </small>
                  </span>
                </div>
                <div className="att red cursor-default">
                  <span className="n num">{sickDays}</span>
                  <span className="l">
                    Sick days
                    <small>This year</small>
                  </span>
                </div>
                <div className="att cursor-default">
                  <span className="n num">{trainingDays}</span>
                  <span className="l">
                    Training days
                    <small>This year</small>
                  </span>
                </div>
              </section>

              <section className="ion-card p-6 space-y-4 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="m-0 text-[16px] font-bold text-[var(--head)]">Leave and sickness</h3>
                    <p className="m-0 mt-0.5 text-[var(--muted)]">
                      Anything added here blocks the engineer out on the schedule.
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-[var(--muted)]">Allowance</span>
                    <input
                      type="number"
                      value={detail.annualLeaveAllowance}
                      onChange={(e) => setDetail({ ...detail, annualLeaveAllowance: Number(e.target.value) })}
                      onBlur={() => saveDetail({ annualLeaveAllowance: Number(detail.annualLeaveAllowance) || 28 })}
                      className="w-16 h-9 px-2.5 rounded-[10px] border border-[var(--line)] text-center font-bold num"
                    />
                    <span className="text-[var(--muted)] mr-2">days</span>
                    <Button onClick={() => setLeaveAddOpen((v) => !v)}>
                      <Plus className="w-3.5 h-3.5" /> Add time off
                    </Button>
                  </div>
                </div>

                {leaveAddOpen && (
                  <form onSubmit={addAbsence} className="p-4 rounded-[14px] border border-[var(--line)] bg-[var(--soft)]/50 flex flex-wrap gap-2">
                    <input
                      type="date"
                      value={absDate}
                      onChange={(e) => setAbsDate(e.target.value)}
                      className="h-10 px-3 rounded-[12px] border border-[var(--line)] bg-white"
                    />
                    <select
                      value={absType}
                      onChange={(e) => setAbsType(e.target.value as 'LEAVE' | 'SICK' | 'TRAINING')}
                      className="h-10 px-3 rounded-[12px] border border-[var(--line)] bg-white"
                    >
                      <option value="LEAVE">Annual leave</option>
                      <option value="SICK">Sick</option>
                      <option value="TRAINING">Training</option>
                    </select>
                    <input
                      value={absNote}
                      onChange={(e) => setAbsNote(e.target.value)}
                      placeholder="Notes (optional)"
                      className="flex-1 h-10 px-3 rounded-[12px] border border-[var(--line)] bg-white"
                    />
                    <Button variant="secondary" type="button" onClick={() => setLeaveAddOpen(false)}>
                      Cancel
                    </Button>
                    <Button type="submit">
                      <Check className="w-3.5 h-3.5" /> Save
                    </Button>
                  </form>
                )}

                {detail.absences.length === 0 ? (
                  <EmptyState message="Nothing booked this year." />
                ) : (
                  <table className="ion-table text-xs">
                    <thead>
                      <tr>
                        <th>Date</th>
                        <th>Type</th>
                        <th>Notes</th>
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
                )}
              </section>
            </div>
          )}

          {/* TAB 3: RATES */}
          {tab === 'rates' && (
            <section className="ion-card p-6 space-y-4 text-xs">
              <div>
                <h3 className="m-0 text-[16px] font-bold text-[var(--head)]">Pay</h3>
                <p className="m-0 mt-0.5 text-[var(--muted)]">
                  What this engineer costs the business. Used for job costs and margin.
                </p>
              </div>
              <div className="grid sm:grid-cols-3 gap-4">
                <div>
                  <label className="block font-semibold text-[var(--muted)] mb-1">Cost per hour (£)</label>
                  <input
                    type="number"
                    step="0.01"
                    value={detail.costRate}
                    onChange={(e) => setDetail({ ...detail, costRate: Number(e.target.value) })}
                    onBlur={() => saveDetail({ costRate: Number(detail.costRate) || 22 })}
                    className="w-full h-10 px-3 rounded-[12px] border border-[var(--line)] num"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-[var(--muted)] mb-1">Charge rate (£)</label>
                  <input
                    type="number"
                    step="0.01"
                    value={detail.chargeRate}
                    onChange={(e) => setDetail({ ...detail, chargeRate: Number(e.target.value) })}
                    onBlur={() => saveDetail({ chargeRate: Number(detail.chargeRate) || 50 })}
                    className="w-full h-10 px-3 rounded-[12px] border border-[var(--line)] num"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-[var(--muted)] mb-1">Overtime multiplier</label>
                  <input
                    type="number"
                    step="0.1"
                    value={detail.overtimeMultiplier}
                    onChange={(e) => setDetail({ ...detail, overtimeMultiplier: Number(e.target.value) })}
                    onBlur={() => saveDetail({ overtimeMultiplier: Number(detail.overtimeMultiplier) || 1.5 })}
                    className="w-full h-10 px-3 rounded-[12px] border border-[var(--line)] num"
                  />
                  <div className="text-[11px] text-[var(--muted)] mt-1">1.5 is time and a half</div>
                </div>
              </div>
              <div className="flex items-center gap-1.5 text-[var(--muted)]">
                <Check className="w-3.5 h-3.5 text-[var(--limeInk)]" />
                <span>Changes save as you type and apply to new time on jobs.</span>
              </div>
            </section>
          )}

          {/* TAB 4: VEHICLE */}
          {tab === 'vehicle' && (
            <div className="grid lg:grid-cols-2 gap-4 items-start text-xs">
              <section className="ion-card p-6 space-y-4">
                <h3 className="m-0 text-[16px] font-bold text-[var(--head)]">Vehicle</h3>
                <div className="grid sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-semibold text-[var(--muted)] mb-1">Registration</label>
                    <input
                      value={detail.vanReg || ''}
                      onChange={(e) => setDetail({ ...detail, vanReg: e.target.value })}
                      onBlur={() => saveDetail({ vanReg: detail.vanReg || undefined })}
                      className="w-full h-10 px-3 rounded-[12px] border border-[var(--line)] num"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-[var(--muted)] mb-1">Make and model</label>
                    <input
                      value={detail.vehicleModel || ''}
                      onChange={(e) => setDetail({ ...detail, vehicleModel: e.target.value })}
                      onBlur={() => saveDetail({ vehicleModel: detail.vehicleModel || undefined })}
                      className="w-full h-10 px-3 rounded-[12px] border border-[var(--line)]"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-[var(--muted)] mb-1">MOT due</label>
                    <input
                      type="date"
                      value={detail.motDue || ''}
                      onChange={(e) => setDetail({ ...detail, motDue: e.target.value })}
                      onBlur={() => saveDetail({ motDue: detail.motDue || undefined })}
                      className="w-full h-10 px-3 rounded-[12px] border border-[var(--line)]"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-[var(--muted)] mb-1">Service due</label>
                    <input
                      type="date"
                      value={detail.serviceDue || ''}
                      onChange={(e) => setDetail({ ...detail, serviceDue: e.target.value })}
                      onBlur={() => saveDetail({ serviceDue: detail.serviceDue || undefined })}
                      className="w-full h-10 px-3 rounded-[12px] border border-[var(--line)]"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-[var(--muted)] mb-1">Road tax due</label>
                    <input
                      type="date"
                      value={detail.taxDue || ''}
                      onChange={(e) => setDetail({ ...detail, taxDue: e.target.value })}
                      onBlur={() => saveDetail({ taxDue: detail.taxDue || undefined })}
                      className="w-full h-10 px-3 rounded-[12px] border border-[var(--line)]"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-[var(--muted)] mb-1">Insurance until</label>
                    <input
                      type="date"
                      value={detail.insuranceDue || ''}
                      onChange={(e) => setDetail({ ...detail, insuranceDue: e.target.value })}
                      onBlur={() => saveDetail({ insuranceDue: detail.insuranceDue || undefined })}
                      className="w-full h-10 px-3 rounded-[12px] border border-[var(--line)]"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-[var(--muted)] mb-1">Tracker ID</label>
                    <input
                      value={detail.trackerRef || ''}
                      onChange={(e) => setDetail({ ...detail, trackerRef: e.target.value })}
                      onBlur={() => saveDetail({ trackerRef: detail.trackerRef || undefined })}
                      className="w-full h-10 px-3 rounded-[12px] border border-[var(--line)] num"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-[var(--muted)] mb-1">Fuel card</label>
                    <input
                      value={detail.fuelCard || ''}
                      onChange={(e) => setDetail({ ...detail, fuelCard: e.target.value })}
                      onBlur={() => saveDetail({ fuelCard: detail.fuelCard || undefined })}
                      className="w-full h-10 px-3 rounded-[12px] border border-[var(--line)] num"
                    />
                  </div>
                </div>
              </section>

              <section className="ion-card p-6">
                <DocumentsTab entityType="engineer" entityId={detail.id} />
              </section>
            </div>
          )}

          {/* TAB 5: LICENCES */}
          {tab === 'quals' && (
            <section className="ion-card p-6 space-y-4 text-xs">
              <div>
                <h3 className="m-0 text-[16px] font-bold text-[var(--head)]">Licences and qualifications</h3>
                <p className="m-0 mt-0.5 text-[var(--muted)]">
                  Cards and tickets with their expiry. Ticked ones show in the engineer&apos;s app.
                </p>
              </div>
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (!qualName.trim()) return;
                  const next = [
                    ...(detail.qualsJson || []),
                    { name: qualName.trim(), number: qualNo.trim() || undefined, expires: qualExp || undefined, showInApp: true },
                  ];
                  await saveDetail({ qualsJson: next });
                  setQualName('');
                  setQualNo('');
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
                  value={qualNo}
                  onChange={(e) => setQualNo(e.target.value)}
                  placeholder="Number"
                  className="w-32 h-10 px-3 rounded-[12px] border border-[var(--line)] num"
                />
                <input
                  type="date"
                  value={qualExp}
                  onChange={(e) => setQualExp(e.target.value)}
                  className="h-10 px-3 rounded-[12px] border border-[var(--line)]"
                />
                <Button type="submit" size="sm" className="h-10">
                  <Plus className="w-3.5 h-3.5" /> Add qualification
                </Button>
              </form>

              <table className="ion-table text-xs">
                <thead>
                  <tr>
                    <th>Qualification</th>
                    <th>Number</th>
                    <th>Expires</th>
                    <th className="text-right">Remove</th>
                  </tr>
                </thead>
                <tbody>
                  {(detail.qualsJson || []).map((ql, idx) => (
                    <tr key={idx}>
                      <td className="font-bold text-[var(--head)]">{ql.name}</td>
                      <td className="num">{ql.number || '—'}</td>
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
            </section>
          )}

          {/* TAB 6: VAN EQUIPMENT */}
          {tab === 'kit' && (
            <section className="ion-card p-6 space-y-4 text-xs">
              <div>
                <h3 className="m-0 text-[16px] font-bold text-[var(--head)]">Van equipment</h3>
                <p className="m-0 mt-0.5 text-[var(--muted)]">
                  Test equipment and calibration due dates carried by this engineer.
                </p>
              </div>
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
                  <Plus className="w-3.5 h-3.5" /> Add equipment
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
            </section>
          )}

          {/* TAB 7: VAN STOCK */}
          {tab === 'stock' && (
            <section className="ion-card p-6 space-y-4 text-xs">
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
            </section>
          )}

          {/* TAB 8: PERMISSIONS */}
          {tab === 'perms' && (
            <section className="ion-card p-6 space-y-4 text-xs">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="m-0 text-[16px] font-bold text-[var(--head)]">What they can do in the app</h3>
                  <p className="m-0 mt-0.5 text-[var(--muted)]">Permissions for the ION Engineer app.</p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-[var(--muted)]">PO approval limit (£)</span>
                  <input
                    type="number"
                    value={detail.poLimit}
                    onChange={(e) => setDetail({ ...detail, poLimit: Number(e.target.value) })}
                    onBlur={() => saveDetail({ poLimit: Number(detail.poLimit) || 150 })}
                    className="w-24 h-9 px-2.5 rounded-[10px] border border-[var(--line)] num font-bold"
                  />
                </div>
              </div>
              <div className="grid sm:grid-cols-2 gap-3">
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
            </section>
          )}

          {/* TAB 9: HISTORY */}
          {tab === 'history' && (
            <section className="ion-card p-6 space-y-3 text-xs">
              <div>
                <h3 className="m-0 text-[16px] font-bold text-[var(--head)]">History</h3>
                <p className="m-0 mt-0.5 text-[var(--muted)]">
                  {historyVisits.length} visit{historyVisits.length === 1 ? '' : 's'}. Click one to open the job.
                </p>
              </div>
              {historyVisits.length === 0 ? (
                <EmptyState message="No visits yet." />
              ) : (
                <table className="ion-table text-xs">
                  <thead>
                    <tr>
                      <th>Date</th>
                      <th>Job</th>
                      <th>Client and site</th>
                      <th>Time</th>
                      <th>Outcome</th>
                    </tr>
                  </thead>
                  <tbody>
                    {historyVisits.map((v) => (
                      <tr key={v.id}>
                        <td className="num">{v.scheduledDate ? v.scheduledDate.slice(0, 10) : '—'}</td>
                        <td>
                          <Link to={`/jobs/${v.job.jobNumber}`} className="font-bold text-[var(--head)] hover:underline">
                            <span className="num mr-1">{v.job.jobNumber}</span>
                            {v.job.name}
                          </Link>
                        </td>
                        <td>
                          {v.job.client?.name}
                          {v.job.site?.name ? ` · ${v.job.site.name}` : ''}
                        </td>
                        <td className="num">{v.startTime && v.endTime ? `${v.startTime} to ${v.endTime}` : '—'}</td>
                        <td>{v.outcome || 'Booked'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </section>
          )}

          {/* TAB 10: DOCUMENTS */}
          {tab === 'docs' && (
            <section className="ion-card p-6">
              <DocumentsTab entityType="engineer" entityId={detail.id} />
            </section>
          )}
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
            placeholder="Position / trade"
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
