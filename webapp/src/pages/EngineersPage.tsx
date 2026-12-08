import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Briefcase,
  Calendar,
  Check,
  Clock,
  Download,
  FileText,
  Lock,
  Mail,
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
import { Avatar, Button, Dropdown, EmptyState, Modal, SearchInput } from '../components/ui';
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
  qualsJson?: { name: string; number?: string; expires?: string; docs?: string[]; showInApp?: boolean }[] | null;
  kitJson?: { name: string; serial?: string; calDue?: string; carries?: boolean; docs?: string[]; showInApp?: boolean }[] | null;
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
  const [vanAddOpen, setVanAddOpen] = useState(false);
  const [vanQ, setVanQ] = useState('');
  const [vanHistTab, setVanHistTab] = useState<'used' | 'pos' | 'adj'>('used');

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
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h3 className="m-0 text-[16px] font-bold text-[var(--head)]">Licences and qualifications</h3>
                  <p className="m-0 mt-0.5 text-[var(--muted)]">
                    Cards and tickets with their expiry. Ticked ones show in the engineer&apos;s app, and go on works documents when a client asks for them.
                  </p>
                </div>
                <Button
                  onClick={() => {
                    const next = [
                      ...(detail.qualsJson || []),
                      { name: '', number: '', expires: '', docs: [], showInApp: true },
                    ];
                    setDetail({ ...detail, qualsJson: next });
                    saveDetail({ qualsJson: next });
                  }}
                >
                  <Plus className="w-3.5 h-3.5" /> Add qualification
                </Button>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead className="border-b border-[var(--line2)] text-[var(--muted)] text-[11px] font-semibold">
                    <tr>
                      <th className="py-2 pr-3">Qualification</th>
                      <th className="py-2 px-2 w-32">Number</th>
                      <th className="py-2 px-2 w-40">Expires</th>
                      <th className="py-2 px-2 w-32" />
                      <th className="py-2 px-2 w-52">Documents</th>
                      <th className="py-2 px-2 w-24 text-center">Show in app</th>
                      <th className="py-2 pl-2 w-12" />
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--line2)]">
                    {(detail.qualsJson || []).length === 0 ? (
                      <tr>
                        <td colSpan={7} className="py-8 text-center text-[var(--muted)]">
                          No licences or qualifications added yet.
                        </td>
                      </tr>
                    ) : (
                      (detail.qualsJson || []).map((ql, idx) => {
                        const dLeft = daysUntil(ql.expires);
                        const stBadge =
                          dLeft === null
                            ? null
                            : dLeft < 0
                              ? { label: 'Expired', dot: '#D64545', bg: '#FCEBEA', ink: '#A92F2F' }
                              : dLeft <= 30
                                ? { label: `Due in ${dLeft} days`, dot: '#E39B2D', bg: '#FFF2DD', ink: '#8A5208' }
                                : { label: 'In date', dot: '#2E9A5B', bg: '#E3F4EA', ink: '#1C6B3D' };

                        return (
                          <tr key={idx}>
                            <td className="py-2.5 pr-3">
                              <input
                                value={ql.name || ''}
                                placeholder="Qualification name"
                                onChange={(e) => {
                                  const next = (detail.qualsJson || []).map((r, i) =>
                                    i === idx ? { ...r, name: e.target.value } : r,
                                  );
                                  setDetail({ ...detail, qualsJson: next });
                                }}
                                onBlur={() => saveDetail({ qualsJson: detail.qualsJson || [] })}
                                className="w-full h-9 px-3 rounded-[10px] border border-[var(--line)] text-[12.5px] text-[var(--head)]"
                              />
                            </td>
                            <td className="py-2.5 px-2">
                              <input
                                value={ql.number || ''}
                                placeholder="Number"
                                onChange={(e) => {
                                  const next = (detail.qualsJson || []).map((r, i) =>
                                    i === idx ? { ...r, number: e.target.value } : r,
                                  );
                                  setDetail({ ...detail, qualsJson: next });
                                }}
                                onBlur={() => saveDetail({ qualsJson: detail.qualsJson || [] })}
                                className="w-full h-9 px-3 rounded-[10px] border border-[var(--line)] text-[12.5px] num"
                              />
                            </td>
                            <td className="py-2.5 px-2">
                              <input
                                type="date"
                                value={ql.expires || ''}
                                onChange={(e) => {
                                  const next = (detail.qualsJson || []).map((r, i) =>
                                    i === idx ? { ...r, expires: e.target.value } : r,
                                  );
                                  setDetail({ ...detail, qualsJson: next });
                                  saveDetail({ qualsJson: next });
                                }}
                                className="w-full h-9 px-2.5 rounded-[10px] border border-[var(--line)] text-[12.5px]"
                              />
                            </td>
                            <td className="py-2.5 px-2 whitespace-nowrap">
                              {stBadge && (
                                <span
                                  className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold"
                                  style={{ backgroundColor: stBadge.bg, color: stBadge.ink }}
                                >
                                  <span
                                    className="w-1.5 h-1.5 rounded-full"
                                    style={{ backgroundColor: stBadge.dot }}
                                  />
                                  {stBadge.label}
                                </span>
                              )}
                            </td>
                            <td className="py-2.5 px-2">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                {(ql.docs || []).map((docName, di) => (
                                  <span
                                    key={di}
                                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full border border-[var(--line)] bg-[var(--soft)]/60 text-[11px] font-medium text-[var(--head)]"
                                  >
                                    <FileText className="w-3 h-3 text-[var(--muted)]" />
                                    <span className="max-w-[110px] truncate">{docName}</span>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        const next = (detail.qualsJson || []).map((r, i) =>
                                          i === idx
                                            ? { ...r, docs: (r.docs || []).filter((_, j) => j !== di) }
                                            : r,
                                        );
                                        setDetail({ ...detail, qualsJson: next });
                                        saveDetail({ qualsJson: next });
                                      }}
                                      className="text-[var(--redInk)] hover:opacity-75 cursor-pointer ml-0.5"
                                    >
                                      ×
                                    </button>
                                  </span>
                                ))}
                                <label
                                  title="Attach document"
                                  className="w-7 h-7 rounded-full border border-[var(--line)] bg-white hover:bg-[var(--soft)] inline-flex items-center justify-center text-[var(--head)] cursor-pointer"
                                >
                                  <Plus className="w-3.5 h-3.5" />
                                  <input
                                    type="file"
                                    hidden
                                    onChange={(e) => {
                                      const f = e.target.files?.[0];
                                      if (!f) return;
                                      const next = (detail.qualsJson || []).map((r, i) =>
                                        i === idx ? { ...r, docs: [...(r.docs || []), f.name] } : r,
                                      );
                                      setDetail({ ...detail, qualsJson: next });
                                      saveDetail({ qualsJson: next });
                                    }}
                                  />
                                </label>
                              </div>
                            </td>
                            <td className="py-2.5 px-2 text-center">
                              <input
                                type="checkbox"
                                checked={ql.showInApp !== false}
                                onChange={(e) => {
                                  const next = (detail.qualsJson || []).map((r, i) =>
                                    i === idx ? { ...r, showInApp: e.target.checked } : r,
                                  );
                                  setDetail({ ...detail, qualsJson: next });
                                  saveDetail({ qualsJson: next });
                                }}
                                className="w-4 h-4 accent-[var(--lime)] rounded cursor-pointer"
                              />
                            </td>
                            <td className="py-2.5 pl-2 text-right">
                              <button
                                type="button"
                                onClick={() =>
                                  saveDetail({ qualsJson: (detail.qualsJson || []).filter((_, i) => i !== idx) })
                                }
                                title="Remove qualification"
                                className="w-7 h-7 rounded-full border border-[var(--line)] bg-white hover:bg-[#FCEBEA] hover:text-[#A92F2F] inline-flex items-center justify-center text-[var(--muted)] cursor-pointer"
                              >
                                ×
                              </button>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          {/* TAB 6: VAN EQUIPMENT */}
          {tab === 'kit' && (
            <section className="ion-card p-6 space-y-4 text-xs">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h3 className="m-0 text-[16px] font-bold text-[var(--head)]">Van equipment</h3>
                  <p className="m-0 mt-0.5 text-[var(--muted)]">
                    What this engineer carries. Untick anything they don&apos;t hold. Calibration and inspection dates flag 30 days before they are due.
                  </p>
                </div>
                <Button
                  onClick={() => {
                    const next = [
                      ...(detail.kitJson || []),
                      { name: '', calDue: '', carries: true, docs: [], showInApp: true },
                    ];
                    setDetail({ ...detail, kitJson: next });
                    saveDetail({ kitJson: next });
                  }}
                >
                  <Plus className="w-3.5 h-3.5" /> Add equipment
                </Button>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead className="border-b border-[var(--line2)] text-[var(--muted)] text-[11px] font-semibold">
                    <tr>
                      <th className="py-2 px-2 w-16 text-center">Carries</th>
                      <th className="py-2 pr-3">Equipment</th>
                      <th className="py-2 px-2 w-44">Calibration or check due</th>
                      <th className="py-2 px-2 w-32" />
                      <th className="py-2 px-2 w-52">Documents</th>
                      <th className="py-2 px-2 w-24 text-center">Show in app</th>
                      <th className="py-2 pl-2 w-12" />
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--line2)]">
                    {(detail.kitJson || []).length === 0 ? (
                      <tr>
                        <td colSpan={7} className="py-8 text-center text-[var(--muted)]">
                          No van equipment added yet.
                        </td>
                      </tr>
                    ) : (
                      (detail.kitJson || []).map((k, idx) => {
                        const carried = k.carries !== false;
                        const dLeft = daysUntil(k.calDue);
                        const stBadge =
                          !carried
                            ? null
                            : dLeft === null
                              ? null
                              : dLeft < 0
                                ? { label: 'Overdue', dot: '#D64545', bg: '#FCEBEA', ink: '#A92F2F' }
                                : dLeft <= 30
                                  ? { label: `Due in ${dLeft} days`, dot: '#E39B2D', bg: '#FFF2DD', ink: '#8A5208' }
                                  : { label: 'In date', dot: '#2E9A5B', bg: '#E3F4EA', ink: '#1C6B3D' };

                        return (
                          <tr key={idx} className={carried ? '' : 'opacity-55'}>
                            <td className="py-2.5 px-2 text-center">
                              <input
                                type="checkbox"
                                checked={carried}
                                onChange={(e) => {
                                  const next = (detail.kitJson || []).map((r, i) =>
                                    i === idx ? { ...r, carries: e.target.checked } : r,
                                  );
                                  setDetail({ ...detail, kitJson: next });
                                  saveDetail({ kitJson: next });
                                }}
                                className="w-4 h-4 accent-[var(--lime)] rounded cursor-pointer"
                              />
                            </td>
                            <td className="py-2.5 pr-3">
                              <input
                                value={k.name || ''}
                                placeholder="Equipment name"
                                onChange={(e) => {
                                  const next = (detail.kitJson || []).map((r, i) =>
                                    i === idx ? { ...r, name: e.target.value } : r,
                                  );
                                  setDetail({ ...detail, kitJson: next });
                                }}
                                onBlur={() => saveDetail({ kitJson: detail.kitJson || [] })}
                                className="w-full h-9 px-3 rounded-[10px] border border-[var(--line)] text-[12.5px] text-[var(--head)]"
                              />
                            </td>
                            <td className="py-2.5 px-2">
                              <input
                                type="date"
                                value={k.calDue || ''}
                                onChange={(e) => {
                                  const next = (detail.kitJson || []).map((r, i) =>
                                    i === idx ? { ...r, calDue: e.target.value } : r,
                                  );
                                  setDetail({ ...detail, kitJson: next });
                                  saveDetail({ kitJson: next });
                                }}
                                className="w-full h-9 px-2.5 rounded-[10px] border border-[var(--line)] text-[12.5px]"
                              />
                            </td>
                            <td className="py-2.5 px-2 whitespace-nowrap">
                              {!carried ? null : stBadge ? (
                                <span
                                  className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold"
                                  style={{ backgroundColor: stBadge.bg, color: stBadge.ink }}
                                >
                                  <span
                                    className="w-1.5 h-1.5 rounded-full"
                                    style={{ backgroundColor: stBadge.dot }}
                                  />
                                  {stBadge.label}
                                </span>
                              ) : (
                                <span className="text-[var(--muted)]">No date needed</span>
                              )}
                            </td>
                            <td className="py-2.5 px-2">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                {(k.docs || []).map((docName, di) => (
                                  <span
                                    key={di}
                                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full border border-[var(--line)] bg-[var(--soft)]/60 text-[11px] font-medium text-[var(--head)]"
                                  >
                                    <FileText className="w-3 h-3 text-[var(--muted)]" />
                                    <span className="max-w-[100px] truncate">{docName}</span>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        const next = (detail.kitJson || []).map((r, i) =>
                                          i === idx
                                            ? { ...r, docs: (r.docs || []).filter((_, j) => j !== di) }
                                            : r,
                                        );
                                        setDetail({ ...detail, kitJson: next });
                                        saveDetail({ kitJson: next });
                                      }}
                                      className="text-[var(--redInk)] hover:opacity-75 cursor-pointer ml-0.5"
                                    >
                                      ×
                                    </button>
                                  </span>
                                ))}
                                <label className="h-7 px-3 rounded-full border border-[var(--line)] bg-white hover:bg-[var(--soft)] text-[11.5px] font-semibold text-[var(--head)] inline-flex items-center gap-1 cursor-pointer">
                                  <Plus className="w-3 h-3" /> Upload
                                  <input
                                    type="file"
                                    hidden
                                    onChange={(e) => {
                                      const f = e.target.files?.[0];
                                      if (!f) return;
                                      const next = (detail.kitJson || []).map((r, i) =>
                                        i === idx ? { ...r, docs: [...(r.docs || []), f.name] } : r,
                                      );
                                      setDetail({ ...detail, kitJson: next });
                                      saveDetail({ kitJson: next });
                                    }}
                                  />
                                </label>
                              </div>
                            </td>
                            <td className="py-2.5 px-2 text-center">
                              <input
                                type="checkbox"
                                checked={k.showInApp !== false}
                                onChange={(e) => {
                                  const next = (detail.kitJson || []).map((r, i) =>
                                    i === idx ? { ...r, showInApp: e.target.checked } : r,
                                  );
                                  setDetail({ ...detail, kitJson: next });
                                  saveDetail({ kitJson: next });
                                }}
                                className="w-4 h-4 accent-[var(--lime)] rounded cursor-pointer"
                              />
                            </td>
                            <td className="py-2.5 pl-2 text-right">
                              <button
                                type="button"
                                onClick={() =>
                                  saveDetail({ kitJson: (detail.kitJson || []).filter((_, i) => i !== idx) })
                                }
                                title="Remove equipment"
                                className="w-7 h-7 rounded-full border border-[var(--line)] bg-white hover:bg-[#FCEBEA] hover:text-[#A92F2F] inline-flex items-center justify-center text-[var(--muted)] cursor-pointer"
                              >
                                ×
                              </button>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          {/* TAB 7: VAN STOCK */}
          {tab === 'stock' && (
            (() => {
              const items = detail.stockItems || [];
              const stockVal = items.reduce((s, it) => s + Number(it.qty || 0) * Number(it.unitCost || 0), 0);
              const vq = vanQ.trim().toLowerCase();
              const visItems = vq
                ? items.filter((it) => `${it.sku} ${it.name}`.toLowerCase().includes(vq))
                : items;
              const firstName = detail.name.split(' ')[0] || detail.name;
              return (
                <div className="space-y-4 text-xs">
                  <section className="ion-card p-6 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <div className="text-[11px] text-[var(--muted)]">Stock value, {firstName}</div>
                        <div className="text-[18px] font-extrabold text-[var(--head)] num">
                          {formatGBP(stockVal)}
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <SearchInput value={vanQ} onChange={setVanQ} placeholder="" className="w-52" />
                        <Button
                          variant="secondary"
                          onClick={() =>
                            exportToCsv(
                              `ionfm-van-stock-${detail.code}.csv`,
                              ['SKU', 'Item', 'Qty', 'Unit Cost'],
                              visItems.map((it) => [it.sku, it.name, it.qty, it.unitCost.toFixed(2)]),
                            )
                          }
                        >
                          <Download className="w-3.5 h-3.5" /> Export
                        </Button>
                        <Button onClick={() => setVanAddOpen((v) => !v)}>
                          <Plus className="w-3.5 h-3.5" /> Add stock
                        </Button>
                      </div>
                    </div>

                    {vanAddOpen && (
                      <form
                        onSubmit={async (e) => {
                          await addVanStock(e);
                          setVanAddOpen(false);
                        }}
                        className="p-4 rounded-[14px] border border-[var(--line)] bg-[var(--soft)]/50 grid sm:grid-cols-5 gap-2"
                      >
                        <input
                          required
                          value={vanSku}
                          onChange={(e) => setVanSku(e.target.value)}
                          placeholder="SKU"
                          className="h-10 px-3 rounded-[12px] border border-[var(--line)] bg-white"
                        />
                        <input
                          required
                          value={vanItemName}
                          onChange={(e) => setVanItemName(e.target.value)}
                          placeholder="Part name"
                          className="sm:col-span-2 h-10 px-3 rounded-[12px] border border-[var(--line)] bg-white"
                        />
                        <input
                          type="number"
                          value={vanQty}
                          onChange={(e) => setVanQty(e.target.value)}
                          placeholder="Qty"
                          className="h-10 px-3 rounded-[12px] border border-[var(--line)] bg-white num"
                        />
                        <div className="flex gap-2">
                          <input
                            type="number"
                            step="0.01"
                            value={vanCost}
                            onChange={(e) => setVanCost(e.target.value)}
                            placeholder="£"
                            className="flex-1 h-10 px-3 rounded-[12px] border border-[var(--line)] bg-white num"
                          />
                          <Button type="submit" size="sm" className="h-10">
                            Save
                          </Button>
                        </div>
                      </form>
                    )}

                    {visItems.length === 0 ? (
                      <div className="py-10 text-center space-y-1">
                        <div className="font-bold text-[13.5px] text-[var(--head)]">
                          Nothing on {detail.name}&apos;s van
                        </div>
                        <div className="text-[var(--muted)]">
                          Add stock, or move unused parts here from a job&apos;s costs.
                        </div>
                      </div>
                    ) : (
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
                          {visItems.map((item) => (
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
                    )}
                  </section>

                  <section className="ion-card p-6 space-y-3">
                    <div className="flex items-center gap-2.5">
                      <Avatar initials={detail.code} color={detail.avatarColor} size="sm" />
                      <h3 className="m-0 text-[15px] font-bold text-[var(--head)]">Stock history</h3>
                    </div>

                    <div className="seg" role="group" aria-label="Stock history">
                      <button
                        type="button"
                        onClick={() => setVanHistTab('used')}
                        className={vanHistTab === 'used' ? 'on' : ''}
                      >
                        Used on jobs <span className="segc num">0</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setVanHistTab('pos')}
                        className={vanHistTab === 'pos' ? 'on' : ''}
                      >
                        Purchase orders <span className="segc num">0</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setVanHistTab('adj')}
                        className={vanHistTab === 'adj' ? 'on' : ''}
                      >
                        Adjustments <span className="segc num">0</span>
                      </button>
                    </div>

                    <div className="text-[var(--muted)] pt-1">
                      {vanHistTab === 'used'
                        ? 'Nothing booked out to a job yet from this van.'
                        : vanHistTab === 'pos'
                          ? 'No purchase orders received into this van yet.'
                          : 'No stock adjustments recorded yet.'}
                    </div>
                  </section>
                </div>
              );
            })()
          )}

          {/* TAB 8: PERMISSIONS */}
          {tab === 'perms' && (
            (() => {
              const p = (detail.permissionsJson || {}) as Record<string, unknown>;
              const roleVal = String(p.appRole || 'Engineer');
              const canLogin = p.canLogin !== false;
              const canPo = Boolean(p.po);
              const poNoLimit = p.poNoLimit !== false;
              const seeValues = Boolean(p.values);

              const Toggle = ({
                checked,
                onChange,
              }: {
                checked: boolean;
                onChange: (next: boolean) => void;
              }) => (
                <button
                  type="button"
                  role="switch"
                  aria-checked={checked}
                  onClick={() => onChange(!checked)}
                  className={`w-10 h-6 rounded-full p-0.5 transition-colors cursor-pointer shrink-0 ${
                    checked ? 'bg-[var(--lime)]' : 'bg-[#D6D9D1]'
                  }`}
                >
                  <span
                    className={`block w-5 h-5 rounded-full bg-white shadow transition-transform ${
                      checked ? 'translate-x-4' : 'translate-x-0'
                    }`}
                  />
                </button>
              );

              return (
                <div className="grid lg:grid-cols-2 gap-4 items-start text-xs">
                  {/* Left: App access */}
                  <section className="ion-card p-6 space-y-4">
                    <h3 className="m-0 text-[16px] font-bold text-[var(--head)]">App access</h3>

                    <div className="grid sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block font-semibold text-[var(--muted)] mb-1">Role</label>
                        <Dropdown
                          value={roleVal}
                          options={[
                            { value: 'Engineer', label: 'Engineer' },
                            { value: 'Lead engineer', label: 'Lead engineer' },
                            { value: 'Office', label: 'Office' },
                            { value: 'Director', label: 'Director' },
                          ]}
                          onChange={(val) =>
                            saveDetail({ permissionsJson: { ...p, appRole: val } })
                          }
                        />
                      </div>
                      <div>
                        <label className="block font-semibold text-[var(--muted)] mb-1">Login email</label>
                        <input
                          value={detail.email || ''}
                          onChange={(e) => setDetail({ ...detail, email: e.target.value })}
                          onBlur={() => saveDetail({ email: detail.email || undefined })}
                          className="w-full h-10 px-3 rounded-[12px] border border-[var(--line)] text-[13px] text-[var(--head)]"
                        />
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                      <div className="flex items-center gap-2.5">
                        <Toggle
                          checked={canLogin}
                          onChange={(val) => saveDetail({ permissionsJson: { ...p, canLogin: val } })}
                        />
                        <span className="font-semibold text-[var(--head)]">Can sign in to the engineer app</span>
                      </div>
                      <Button
                        variant="secondary"
                        onClick={() => {
                          setSavedNotice(true);
                          window.setTimeout(() => setSavedNotice(false), 2000);
                        }}
                      >
                        <Mail className="w-3.5 h-3.5" /> Send password reset
                      </Button>
                    </div>
                  </section>

                  {/* Right: What they can do in the app */}
                  <section className="ion-card p-6 space-y-4">
                    <h3 className="m-0 text-[16px] font-bold text-[var(--head)]">What they can do in the app</h3>

                    <div className="divide-y divide-[var(--line2)]">
                      <div className="py-3 flex flex-wrap items-center justify-between gap-3">
                        <div className="min-w-[180px] flex-1">
                          <div className="font-bold text-[var(--head)]">Raise purchase orders</div>
                          <div className="text-[11px] text-[var(--muted)]">
                            {poNoLimit
                              ? 'Order parts from the app. No approval needed.'
                              : 'Order parts from the app. Anything over the limit waits for the office to approve.'}
                          </div>
                        </div>

                        <div className="flex items-center gap-3">
                          {canPo && (
                            <div className="flex items-center gap-2.5">
                              <label className="inline-flex items-center gap-1.5 font-semibold text-[var(--head)] cursor-pointer">
                                <input
                                  type="checkbox"
                                  checked={poNoLimit}
                                  onChange={(e) =>
                                    saveDetail({ permissionsJson: { ...p, poNoLimit: e.target.checked } })
                                  }
                                  className="w-4 h-4 accent-[var(--lime)] rounded cursor-pointer"
                                />
                                <span>No approval limit</span>
                              </label>
                              {!poNoLimit && (
                                <div className="inline-flex items-center gap-1">
                                  <span className="text-[var(--muted)]">£</span>
                                  <input
                                    type="number"
                                    value={detail.poLimit}
                                    onChange={(e) => setDetail({ ...detail, poLimit: Number(e.target.value) })}
                                    onBlur={() => saveDetail({ poLimit: Number(detail.poLimit) || 150 })}
                                    className="w-20 h-8 px-2 rounded-[10px] border border-[var(--line)] num font-bold"
                                  />
                                </div>
                              )}
                            </div>
                          )}
                          <Toggle
                            checked={canPo}
                            onChange={(val) => saveDetail({ permissionsJson: { ...p, po: val } })}
                          />
                        </div>
                      </div>

                      <div className="py-3 flex items-center justify-between gap-3">
                        <div>
                          <div className="font-bold text-[var(--head)]">See job values</div>
                          <div className="text-[11px] text-[var(--muted)]">
                            Show prices and totals on jobs. Off hides all money.
                          </div>
                        </div>
                        <Toggle
                          checked={seeValues}
                          onChange={(val) => saveDetail({ permissionsJson: { ...p, values: val } })}
                        />
                      </div>
                    </div>
                  </section>
                </div>
              );
            })()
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
                    {historyVisits.map((v) => {
                      const out = v.outcome || 'Booked';
                      const outStyle =
                        out === 'Completed'
                          ? { bg: '#E3F4EA', ink: '#1C6B3D', dot: '#2E9A5B' }
                          : out === 'On site'
                            ? { bg: '#F0EBFA', ink: '#5A4596', dot: '#7A62C2' }
                            : out === 'Booked'
                              ? { bg: '#E3EEF8', ink: '#24527F', dot: '#3D7CC0' }
                              : { bg: '#FFF2DD', ink: '#8A5208', dot: '#E39B2D' };
                      const dt = v.scheduledDate ? new Date(v.scheduledDate) : null;
                      const dtStr =
                        dt && !Number.isNaN(dt.getTime())
                          ? `${String(dt.getDate()).padStart(2, '0')}/${String(dt.getMonth() + 1).padStart(2, '0')}/${String(dt.getFullYear()).slice(-2)}`
                          : '—';
                      return (
                        <tr key={v.id}>
                          <td className="num font-semibold">{dtStr}</td>
                          <td>
                            <Link to={`/jobs/${v.job.jobNumber}`} className="font-bold text-[var(--head)] hover:underline">
                              <span className="num mr-1">{v.job.jobNumber}</span>
                              {v.job.name}
                            </Link>
                          </td>
                          <td>
                            <div className="font-semibold text-[var(--head)]">{v.job.client?.name}</div>
                            {v.job.site?.name && (
                              <div className="text-[11px] text-[var(--muted)]">{v.job.site.name}</div>
                            )}
                          </td>
                          <td className="num">
                            {v.startTime && v.endTime ? (
                              <span className="text-[var(--muted)]">
                                {v.startTime} to {v.endTime} booked
                              </span>
                            ) : (
                              '—'
                            )}
                          </td>
                          <td>
                            <span
                              className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold"
                              style={{ backgroundColor: outStyle.bg, color: outStyle.ink }}
                            >
                              <span
                                className="w-1.5 h-1.5 rounded-full"
                                style={{ backgroundColor: outStyle.dot }}
                              />
                              {out}
                            </span>
                          </td>
                        </tr>
                      );
                    })}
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
