import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, Check, ChevronLeft, ChevronRight, FileText, X } from 'lucide-react';
import { Avatar, Button, TypeBadge } from '../ui';
import { api, type Engineer, type Job } from '../../lib/api';
import { STATUS_META, TYPE_META, type JobStatus, type JobType } from '../../lib/constants';

interface BoardVisit {
  id: number;
  jobId: number;
  engineerId: number;
  date: string;
  startTime: string;
  endTime: string;
  outcome: string;
  isReturn: boolean;
  job: {
    id: number;
    jobNumber: number;
    type?: JobType;
    name: string;
    category: string;
    status: JobStatus;
    client: { id: number; name: string };
    site: { id: number; name: string; postcode?: string | null };
  };
}

export interface PendingBooking {
  uid?: string;
  originalId?: number;
  engineerId: number;
  date: string;
  startTime: string;
  endTime: string;
}

type PendingVisit = PendingBooking & { uid: string };

export interface ScheduleJobSummary {
  id?: number;
  jobNumber?: number;
  type: JobType;
  category: string;
  name: string;
  clientName?: string;
  siteText?: string;
  sitePostcode?: string | null;
  ramsRequired?: boolean;
  ramsSent?: boolean;
  client?: { id: number; name: string };
  site?: { id: number; name: string; postcode?: string | null };
  visits?: Job['visits'];
}

interface ScheduleJobModalProps {
  open: boolean;
  job: ScheduleJobSummary;
  engineers: Engineer[];
  initialPending?: PendingBooking[];
  onClose: () => void;
  onSaved?: () => Promise<void> | void;
  onConfirm?: (bookings: PendingBooking[]) => Promise<void> | void;
}

const T0M = 7 * 60; // 07:00
const T1M = 19 * 60; // 19:00
const ROWH = 24; // 24px per 30 min = 48px/hr

function toMin(hhmm: string): number {
  const [h, m] = (hhmm || '08:00').split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
}

function toHM(mins: number): string {
  const clamped = Math.max(T0M, Math.min(T1M, mins));
  const h = Math.floor(clamped / 60);
  const m = clamped % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

function getMonday(d: Date): Date {
  const copy = new Date(d);
  copy.setHours(0, 0, 0, 0);
  const day = copy.getDay();
  const diff = day === 0 ? -6 : 1 - day;
  copy.setDate(copy.getDate() + diff);
  return copy;
}

function toYMD(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function ordinal(n: number): string {
  const s = ['th', 'st', 'nd', 'rd'];
  const v = n % 100;
  return `${n}${s[(v - 20) % 10] || s[v] || s[0]}`;
}

function formatDayShort(ymd: string): string {
  const d = new Date(`${ymd}T12:00:00`);
  const dayName = d.toLocaleDateString('en-GB', { weekday: 'short' });
  const mon = d.toLocaleDateString('en-GB', { month: 'short' });
  return `${dayName} ${ordinal(d.getDate())} ${mon}`;
}

function isWeekend(ymd: string): boolean {
  const day = new Date(`${ymd}T12:00:00`).getDay();
  return day === 0 || day === 6;
}

function computeLanes<T extends { startTime: string; endTime: string }>(
  items: T[],
): Array<{ item: T; lane: number; totalLanes: number }> {
  const sorted = [...items].sort((a, b) => toMin(a.startTime) - toMin(b.startTime));
  const out: Array<{ item: T; lane: number; totalLanes: number }> = [];
  let cluster: Array<{ item: T; lane: number; totalLanes: number }> = [];
  let clusterEnd = -1;

  const flush = () => {
    const lanesEnd: number[] = [];
    for (const entry of cluster) {
      const st = toMin(entry.item.startTime);
      const en = toMin(entry.item.endTime);
      let l = lanesEnd.findIndex((e) => e <= st);
      if (l < 0) {
        l = lanesEnd.length;
        lanesEnd.push(0);
      }
      lanesEnd[l] = en;
      entry.lane = l;
    }
    for (const entry of cluster) {
      entry.totalLanes = lanesEnd.length;
      out.push(entry);
    }
    cluster = [];
  };

  for (const item of sorted) {
    const st = toMin(item.startTime);
    const en = toMin(item.endTime);
    if (st >= clusterEnd && cluster.length > 0) flush();
    cluster.push({ item, lane: 0, totalLanes: 1 });
    clusterEnd = Math.max(clusterEnd, en);
  }
  if (cluster.length > 0) flush();
  return out;
}

export function ScheduleJobModal({
  open,
  job,
  engineers,
  initialPending,
  onClose,
  onSaved,
  onConfirm,
}: ScheduleJobModalProps) {
  const [pending, setPending] = useState<PendingVisit[]>([]);
  const [selectedUids, setSelectedUids] = useState<Set<string>>(new Set());
  const [selectedEngId, setSelectedEngId] = useState<number | null>(null);
  const [engFilter, setEngFilter] = useState('');
  const [weekStart, setWeekStart] = useState<Date>(() => getMonday(new Date()));
  const [boardVisits, setBoardVisits] = useState<BoardVisit[]>([]);
  const [ignoreClash, setIgnoreClash] = useState(false);
  const [ramsPrompt, setRamsPrompt] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [dragPayload, setDragPayload] = useState<{ kind: 'new' } | { kind: 'move'; uid: string } | null>(null);

  // Pointer drag-to-draw state
  const [drawState, setDrawState] = useState<{
    d0: string;
    d1: string;
    dLastWk: string;
    startMin: number;
    endMin: number;
  } | null>(null);
  const drawRef = useRef(drawState);
  drawRef.current = drawState;
  const diaryScrollRef = useRef<HTMLDivElement | null>(null);
  const colRefs = useRef<Record<string, HTMLDivElement | null>>({});

  // Initialize state whenever modal opens
  useEffect(() => {
    if (!open) return;
    const initial: PendingVisit[] = initialPending
      ? initialPending.map((v, idx) => ({
          ...v,
          uid: v.uid || `init-${idx}-${v.engineerId}-${v.date}`,
        }))
      : (job.visits || []).map((v) => ({
          uid: `orig-${v.id}`,
          originalId: v.id,
          engineerId: v.engineerId,
          date: v.date,
          startTime: v.startTime,
          endTime: v.endTime,
        }));
    setPending(initial);
    setSelectedUids(new Set());
    setIgnoreClash(false);
    setRamsPrompt(false);
    setErrorMsg(null);

    if (initial.length > 0) {
      setSelectedEngId(initial[0].engineerId);
      setWeekStart(getMonday(new Date(`${initial[0].date}T12:00:00`)));
    } else {
      const firstStaff = engineers.find((e) => !e.isSubcontractor) || engineers[0];
      setSelectedEngId(firstStaff?.id ?? null);
      setWeekStart(getMonday(new Date()));
    }
  }, [open, job, engineers, initialPending]);

  const weekDays = useMemo(() => {
    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date(weekStart);
      d.setDate(weekStart.getDate() + i);
      const ymd = toYMD(d);
      return {
        ymd,
        date: d,
        label: formatDayShort(ymd),
        weekend: d.getDay() === 0 || d.getDay() === 6,
        isToday: ymd === toYMD(new Date()),
      };
    });
  }, [weekStart]);

  const weekLabel = useMemo(() => {
    const a = weekDays[0].date;
    const b = weekDays[6].date;
    const mA = a.toLocaleDateString('en-GB', { month: 'short' });
    const mB = b.toLocaleDateString('en-GB', { month: 'short' });
    return `${ordinal(a.getDate())} ${mA} to ${ordinal(b.getDate())} ${mB}`;
  }, [weekDays]);

  const loadBoardVisits = useCallback(async () => {
    if (!open) return;
    const from = weekDays[0].ymd;
    const to = weekDays[6].ymd;
    try {
      const list = await api<BoardVisit[]>(`/jobs/visits/list?from=${from}&to=${to}`);
      setBoardVisits(list || []);
    } catch {
      setBoardVisits([]);
    }
  }, [open, weekDays]);

  useEffect(() => {
    loadBoardVisits();
  }, [loadBoardVisits]);

  // Escape key closes modal
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const sortedEngineers = useMemo(() => {
    const q = engFilter.trim().toLowerCase();
    return [...engineers]
      .filter((e) => !q || e.name.toLowerCase().includes(q) || e.code.toLowerCase().includes(q))
      .sort((a, b) => {
        if (a.isSubcontractor !== b.isSubcontractor) return a.isSubcontractor ? 1 : -1;
        return a.name.localeCompare(b.name);
      });
  }, [engineers, engFilter]);

  const engMap = useMemo(() => {
    const map = new Map<number, Engineer>();
    engineers.forEach((e) => map.set(e.id, e));
    return map;
  }, [engineers]);

  const activeEngineer = selectedEngId ? engMap.get(selectedEngId) || engineers[0] : engineers[0];

  const clashes = useMemo(() => {
    const out: Array<{ p: PendingVisit; other: BoardVisit }> = [];
    for (const p of pending) {
      const pStart = toMin(p.startTime);
      const pEnd = toMin(p.endTime);
      for (const bv of boardVisits) {
        if (bv.jobId === job.id) continue;
        if (bv.engineerId !== p.engineerId || bv.date !== p.date) continue;
        if (toMin(bv.startTime) < pEnd && pStart < toMin(bv.endTime)) {
          out.push({ p, other: bv });
        }
      }
    }
    return out;
  }, [pending, boardVisits, job.id]);

  const addOrUpdatePending = useCallback(
    (engineerId: number, date: string, startTime: string, endTime: string) => {
      setPending((prev) => {
        const idx = prev.findIndex((p) => p.engineerId === engineerId && p.date === date);
        if (idx >= 0) {
          const next = [...prev];
          next[idx] = { ...next[idx], startTime, endTime };
          return next;
        }
        return [
          ...prev,
          {
            uid: `new-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
            engineerId,
            date,
            startTime,
            endTime,
          },
        ];
      });
      setIgnoreClash(false);
    },
    [],
  );

  // Pointer draw-to-book handlers
  const drawDates = useMemo(() => {
    if (!drawState) return [];
    if (isWeekend(drawState.d0)) return [drawState.d0];
    let a = new Date(`${drawState.d0}T12:00:00`);
    const endKey = isWeekend(drawState.d1) ? drawState.dLastWk : drawState.d1;
    let b = new Date(`${endKey}T12:00:00`);
    if (b < a) [a, b] = [b, a];
    const dates: string[] = [];
    for (const d = new Date(a); d <= b; d.setDate(d.getDate() + 1)) {
      if (d.getDay() !== 0 && d.getDay() !== 6) {
        dates.push(toYMD(d));
      }
    }
    return dates;
  }, [drawState]);

  useEffect(() => {
    if (!drawState) return;

    const minsFromClientY = (colEl: HTMLElement, clientY: number) => {
      const r = colEl.getBoundingClientRect();
      const y = Math.max(0, clientY - r.top);
      return Math.min(T1M - 30, Math.max(T0M, T0M + Math.floor(y / ROWH) * 30));
    };

    const onMove = (e: PointerEvent) => {
      const cur = drawRef.current;
      if (!cur) return;
      const el = document.elementFromPoint(e.clientX, e.clientY) as HTMLElement | null;
      const col = el?.closest?.('[data-diary-col]') as HTMLElement | null;
      const colDate = col?.dataset?.diaryCol;
      const targetCol = col || colRefs.current[cur.d1] || colRefs.current[cur.d0];
      if (!targetCol) return;
      const m = minsFromClientY(targetCol, e.clientY);
      setDrawState((prev) => {
        if (!prev) return null;
        const nextEnd = Math.max(prev.startMin + 30, m + 30);
        let nextD1 = prev.d1;
        let nextLastWk = prev.dLastWk;
        if (colDate && !isWeekend(prev.d0)) {
          nextD1 = colDate;
          if (!isWeekend(colDate)) nextLastWk = colDate;
        }
        return { ...prev, endMin: nextEnd, d1: nextD1, dLastWk: nextLastWk };
      });
    };

    const onUp = () => {
      const cur = drawRef.current;
      if (!cur || !activeEngineer) {
        setDrawState(null);
        return;
      }
      const st = toHM(cur.startMin);
      const en = toHM(Math.min(T1M, cur.endMin));
      let dates: string[];
      if (isWeekend(cur.d0)) {
        dates = [cur.d0];
      } else {
        let a = new Date(`${cur.d0}T12:00:00`);
        const endKey = isWeekend(cur.d1) ? cur.dLastWk : cur.d1;
        let b = new Date(`${endKey}T12:00:00`);
        if (b < a) [a, b] = [b, a];
        dates = [];
        for (const d = new Date(a); d <= b; d.setDate(d.getDate() + 1)) {
          if (d.getDay() !== 0 && d.getDay() !== 6) dates.push(toYMD(d));
        }
      }
      dates.forEach((dt) => addOrUpdatePending(activeEngineer.id, dt, st, en));
      setDrawState(null);
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
  }, [drawState !== null, activeEngineer, addOrUpdatePending]);

  const hasChanges = useMemo(() => {
    const orig = job.visits || [];
    if (orig.length !== pending.length) return true;
    return pending.some((p) => {
      if (!p.originalId) return true;
      const o = orig.find((v) => v.id === p.originalId);
      if (!o) return true;
      return (
        o.engineerId !== p.engineerId ||
        o.date !== p.date ||
        o.startTime !== p.startTime ||
        o.endTime !== p.endTime
      );
    });
  }, [job.visits, pending]);

  async function commitBookings(markRamsSent = false) {
    setSaving(true);
    setErrorMsg(null);
    try {
      if (onConfirm) {
        await onConfirm(pending);
        onClose();
        return;
      }

      if (!job.id) {
        onClose();
        return;
      }

      if (markRamsSent && job.ramsRequired && !job.ramsSent) {
        await api(`/jobs/${job.id}`, {
          method: 'PATCH',
          body: JSON.stringify({ ramsSent: true }),
        });
      }

      const origVisits = job.visits || [];
      const keptOrigIds = new Set(pending.map((p) => p.originalId).filter(Boolean) as number[]);

      // 1. Delete removed visits
      for (const ov of origVisits) {
        if (!keptOrigIds.has(ov.id)) {
          await api(`/jobs/${job.id}/visits/${ov.id}`, { method: 'DELETE' });
        }
      }

      // 2. Patch modified existing visits
      for (const p of pending) {
        if (!p.originalId) continue;
        const ov = origVisits.find((v) => v.id === p.originalId);
        if (
          ov &&
          (ov.engineerId !== p.engineerId ||
            ov.date !== p.date ||
            ov.startTime !== p.startTime ||
            ov.endTime !== p.endTime)
        ) {
          await api(`/jobs/${job.id}/visits/${p.originalId}`, {
            method: 'PATCH',
            body: JSON.stringify({
              engineerId: p.engineerId,
              date: p.date,
              startTime: p.startTime,
              endTime: p.endTime,
            }),
          });
        }
      }

      // 3. Create new visits
      for (const p of pending) {
        if (p.originalId) continue;
        await api(`/jobs/${job.id}/visits`, {
          method: 'POST',
          body: JSON.stringify({
            engineerIds: [p.engineerId],
            date: p.date,
            startTime: p.startTime,
            endTime: p.endTime,
            isReturn: false,
          }),
        });
      }

      await onSaved?.();
      onClose();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to save schedule');
    } finally {
      setSaving(false);
    }
  }

  function handleBookClick() {
    if (pending.length > 0 && job.ramsRequired && !job.ramsSent && !ramsPrompt) {
      setRamsPrompt(true);
      return;
    }
    commitBookings(false);
  }

  if (!open) return null;

  const halfHours = Array.from({ length: (T1M - T0M) / 30 }, (_, i) => T0M + i * 30);
  const totalGridHeight = halfHours.length * ROWH;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/35 backdrop-blur-[2px] flex items-center justify-center p-3 sm:p-5"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="schedule-modal-title"
        className="w-[min(1180px,96vw)] h-[min(860px,90vh)] rounded-[24px] bg-white shadow-2xl border border-[var(--line)] flex flex-col overflow-hidden"
      >
        {/* Top Header */}
        <div className="px-6 py-4 border-b border-[var(--line2)] flex flex-wrap items-start justify-between gap-4 bg-white">
          <div className="flex-1 min-w-[260px]">
            <h2 id="schedule-modal-title" className="text-[20px] font-extrabold text-[var(--head)] tracking-[-0.3px]">
              Schedule job
            </h2>
            <p className="text-xs text-[var(--muted)] mt-0.5 leading-relaxed">
              Drag the job card into an engineer&apos;s diary, or click and drag in the diary. Drag across Monday to Friday to book several days.
            </p>
          </div>
          <div className="flex items-center gap-2.5 shrink-0">
            <Button variant="secondary" onClick={onClose} disabled={saving}>
              Cancel
            </Button>
            <Button
              onClick={handleBookClick}
              disabled={saving || (pending.length === 0 && !hasChanges)}
            >
              <Check className="w-4 h-4" />
              {saving
                ? 'Saving...'
                : pending.length === 0
                  ? 'Save changes'
                  : pending.length === 1
                    ? 'Book visit'
                    : `Book ${pending.length} visits`}
            </Button>
          </div>
        </div>

        {/* Error banner */}
        {errorMsg && (
          <div className="mx-6 mt-3 px-4 py-2.5 rounded-[12px] bg-[var(--redSoft)] text-[var(--redInk)] text-xs font-semibold flex items-center justify-between">
            <span>{errorMsg}</span>
            <button type="button" onClick={() => setErrorMsg(null)} className="cursor-pointer">
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Clash Warning Banner */}
        {clashes.length > 0 && !ignoreClash && (
          <div className="mx-6 mt-3 px-4 py-3 rounded-[14px] bg-[var(--amberSoft)] border border-[var(--amber)]/30 text-[var(--amberInk)] text-xs space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 font-bold">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>{clashes.length === 1 ? '1 clash with another visit' : `${clashes.length} clashes with other visits`}</span>
              </div>
              <Button variant="secondary" className="h-7 px-3 text-[11px]" onClick={() => setIgnoreClash(true)}>
                Ignore
              </Button>
            </div>
            <div className="space-y-0.5 pl-6">
              {clashes.map(({ p, other }) => {
                const eng = engMap.get(p.engineerId);
                return (
                  <div key={`${p.uid}-${other.id}`} className="flex flex-wrap gap-1.5">
                    <span className="font-bold">
                      {eng?.name || 'Engineer'}, {formatDayShort(other.date)}, {other.startTime} to {other.endTime}
                    </span>
                    <span className="opacity-85">
                      — #{other.job.jobNumber} {other.job.name} ({other.job.site.name})
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* RAMS Prompt Banner */}
        {ramsPrompt && (
          <div className="mx-6 mt-3 px-4 py-3 rounded-[14px] bg-[var(--limeSoft)] border border-[var(--limeLine)] text-[var(--head)] text-xs flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <FileText className="w-4 h-4 text-[var(--limeInk)] shrink-0" />
              <span>
                <b>RAMS are required before attendance.</b> Have they been sent to the client?
              </span>
            </div>
            <div className="flex items-center gap-2">
              <Button className="h-8 px-3 text-xs" onClick={() => commitBookings(true)} disabled={saving}>
                Yes, mark as sent
              </Button>
              <Button variant="secondary" className="h-8 px-3 text-xs" onClick={() => commitBookings(false)} disabled={saving}>
                Book anyway
              </Button>
            </div>
          </div>
        )}

        {/* Main 2-Column Body */}
        <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-[278px_1fr]">
          {/* Left Rail */}
          <aside className="border-r border-[var(--line2)] p-4 flex flex-col gap-3.5 overflow-y-auto bg-[#FAFBFA]">
            {/* Draggable Job Card */}
            <div
              draggable
              onDragStart={(e) => {
                setDragPayload({ kind: 'new' });
                e.dataTransfer.setData('text/plain', 'new-job');
                e.dataTransfer.effectAllowed = 'copyMove';
              }}
              onDragEnd={() => setDragPayload(null)}
              className="rounded-[14px] bg-[var(--limeSoft)] border border-[var(--limeLine)] p-3.5 cursor-grab active:cursor-grabbing select-none shadow-xs hover:shadow-sm transition-shadow"
              title="Drag onto any day in the diary"
            >
              <div className="flex items-center gap-1.5 flex-wrap mb-1.5">
                <TypeBadge type={job.type} />
                {job.jobNumber ? (
                  <span className="text-[13px] font-extrabold text-[var(--head)] num">{job.jobNumber}</span>
                ) : null}
                <span className="text-[11px] font-semibold text-[var(--muted)]">{job.category}</span>
              </div>
              <div className="text-[13px] font-bold text-[var(--head)] leading-snug">
                {job.client?.name || job.clientName || 'Client'}
              </div>
              <div className="text-[11.5px] text-[var(--muted)] leading-snug mt-0.5">
                {job.site?.name || job.siteText || 'Site'}
                {job.site?.postcode || job.sitePostcode ? `, ${job.site?.postcode || job.sitePostcode}` : ''}
              </div>
            </div>

            {/* Booked for this job */}
            {pending.length > 0 && (
              <div className="rounded-[14px] border border-[var(--line)] bg-white p-3 space-y-2">
                <div className="flex items-center justify-between gap-2 pb-1 border-b border-[var(--line2)]">
                  <label className="flex items-center gap-2 text-xs font-bold text-[var(--head)] cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={selectedUids.size > 0 && selectedUids.size === pending.length}
                      onChange={(e) => {
                        if (e.target.checked) {
                          setSelectedUids(new Set(pending.map((p) => p.uid)));
                        } else {
                          setSelectedUids(new Set());
                        }
                      }}
                      className="accent-[var(--limeDeep)] rounded"
                    />
                    <span>Booked for this job</span>
                  </label>
                  {selectedUids.size > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        setPending((prev) => prev.filter((p) => !selectedUids.has(p.uid)));
                        setSelectedUids(new Set());
                      }}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[var(--redSoft)] text-[var(--redInk)] text-[11px] font-bold cursor-pointer"
                    >
                      <X className="w-3 h-3" /> Remove {selectedUids.size}
                    </button>
                  )}
                </div>

                <div className="space-y-1.5 max-h-[190px] overflow-y-auto pr-0.5">
                  {pending.map((p) => {
                    const eng = engMap.get(p.engineerId);
                    const checked = selectedUids.has(p.uid);
                    return (
                      <div
                        key={p.uid}
                        className={`rounded-[10px] border px-2.5 py-2 flex items-center gap-2 transition-colors ${
                          checked
                            ? 'bg-[var(--limeSoft)] border-[var(--limeDeep)]'
                            : 'bg-[#F3F8EE] border-[var(--limeLine)]'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={(e) => {
                            setSelectedUids((prev) => {
                              const next = new Set(prev);
                              if (e.target.checked) next.add(p.uid);
                              else next.delete(p.uid);
                              return next;
                            });
                          }}
                          className="accent-[var(--limeDeep)] shrink-0"
                        />
                        {eng && (
                          <Avatar initials={eng.code} color={eng.avatarColor} size="sm" />
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedEngId(p.engineerId);
                            setWeekStart(getMonday(new Date(`${p.date}T12:00:00`)));
                          }}
                          className="flex-1 min-w-0 text-left cursor-pointer"
                        >
                          <div className="text-[12px] font-bold text-[var(--head)] truncate">
                            {eng ? eng.name.split(' ')[0] : 'Engineer'}, {formatDayShort(p.date)}
                          </div>
                          <div className="text-[11px] text-[var(--muted)] num">
                            {p.startTime} to {p.endTime}
                          </div>
                        </button>
                        <button
                          type="button"
                          aria-label="Remove booking"
                          onClick={() => {
                            setPending((prev) => prev.filter((item) => item.uid !== p.uid));
                            setSelectedUids((prev) => {
                              const next = new Set(prev);
                              next.delete(p.uid);
                              return next;
                            });
                          }}
                          className="p-1 rounded-full text-[var(--muted)] hover:text-[var(--head)] hover:bg-white/70 cursor-pointer shrink-0"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Engineers List */}
            <div className="rounded-[14px] border border-[var(--line)] bg-white p-3 flex-1 min-h-[200px] flex flex-col">
              <div className="flex items-center justify-between gap-2 mb-2">
                <span className="text-xs font-extrabold text-[var(--head)]">Engineers</span>
                <input
                  type="text"
                  value={engFilter}
                  onChange={(e) => setEngFilter(e.target.value)}
                  placeholder="Filter..."
                  className="w-24 h-6 px-2 rounded-lg border border-[var(--line)] text-[11px] bg-[var(--soft)] focus:outline-none focus:border-[var(--limeDeep)]"
                />
              </div>

              <div className="flex-1 overflow-y-auto space-y-1 pr-0.5">
                {sortedEngineers.map((eng) => {
                  const isActive = activeEngineer?.id === eng.id;
                  const onThisJob = pending.some((p) => p.engineerId === eng.id);
                  const weekCount =
                    boardVisits.filter((v) => v.engineerId === eng.id && v.jobId !== job.id).length +
                    pending.filter((p) => p.engineerId === eng.id && weekDays.some((wd) => wd.ymd === p.date)).length;

                  return (
                    <button
                      key={eng.id}
                      type="button"
                      onClick={() => setSelectedEngId(eng.id)}
                      className={`w-full px-2.5 py-2 rounded-[10px] flex items-center gap-2.5 text-left transition-colors cursor-pointer border ${
                        isActive
                          ? 'bg-[var(--limeSoft)] border-[var(--limeLine)]'
                          : 'bg-transparent border-transparent hover:bg-[var(--soft)]'
                      }`}
                    >
                      <Avatar initials={eng.code} color={eng.avatarColor} size="sm" />
                      <div className="flex-1 min-w-0">
                        <div className="text-[12.5px] font-bold text-[var(--head)] truncate">
                          {eng.name}
                        </div>
                        <div className="text-[11px] text-[var(--muted)]">
                          {onThisJob ? 'On this job' : `${weekCount} this week`}
                        </div>
                      </div>
                      {isActive && <Check className="w-3.5 h-3.5 text-[var(--limeInk)] shrink-0" />}
                    </button>
                  );
                })}
              </div>
            </div>
          </aside>

          {/* Right Diary Column */}
          <div className="flex-1 flex flex-col min-w-0 bg-white">
            {/* Diary Nav Bar */}
            <div className="px-5 py-3 border-b border-[var(--line2)] flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                {activeEngineer && (
                  <Avatar initials={activeEngineer.code} color={activeEngineer.avatarColor} size="sm" />
                )}
                <span className="text-[13.5px] font-bold text-[var(--head)]">
                  {activeEngineer ? `${activeEngineer.name}'s diary` : 'Engineer diary'}
                </span>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  aria-label="Previous week"
                  onClick={() => {
                    const next = new Date(weekStart);
                    next.setDate(next.getDate() - 7);
                    setWeekStart(next);
                  }}
                  className="w-7 h-7 rounded-full border border-[var(--line)] flex items-center justify-center text-[var(--head)] hover:bg-[var(--soft)] cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <span className="text-[13px] font-bold text-[var(--head)] min-w-[165px] text-center num">
                  {weekLabel}
                </span>
                <button
                  type="button"
                  aria-label="Next week"
                  onClick={() => {
                    const next = new Date(weekStart);
                    next.setDate(next.getDate() + 7);
                    setWeekStart(next);
                  }}
                  className="w-7 h-7 rounded-full border border-[var(--line)] flex items-center justify-center text-[var(--head)] hover:bg-[var(--soft)] cursor-pointer"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>

              <div className="min-w-[84px] flex justify-end">
                {toYMD(weekStart) !== toYMD(getMonday(new Date())) && (
                  <Button
                    variant="secondary"
                    className="h-7 px-3 text-[11.5px]"
                    onClick={() => setWeekStart(getMonday(new Date()))}
                  >
                    This week
                  </Button>
                )}
              </div>
            </div>

            {/* Scrollable Diary Grid */}
            <div ref={diaryScrollRef} className="flex-1 overflow-auto relative">
              <div className="min-w-[840px]">
                {/* Sticky Day Headers */}
                <div className="sticky top-0 z-20 grid grid-cols-[54px_repeat(7,minmax(112px,1fr))] bg-white border-b border-[var(--line2)]">
                  <div className="border-r border-[var(--line2)]" />
                  {weekDays.map((day) => (
                    <div
                      key={day.ymd}
                      className={`py-2 px-2 text-center text-[12px] font-bold border-r border-[var(--line2)] last:border-r-0 ${
                        day.isToday
                          ? 'bg-[var(--limeSoft)] text-[var(--limeInk)]'
                          : day.weekend
                            ? 'bg-[#F8F9F8] text-[var(--muted)]'
                            : 'text-[var(--head)]'
                      }`}
                    >
                      {day.label}
                    </div>
                  ))}
                </div>

                {/* Hourly Grid Body */}
                <div className="grid grid-cols-[54px_repeat(7,minmax(112px,1fr))]">
                  {/* Time Gutter */}
                  <div className="border-r border-[var(--line2)] bg-white">
                    {halfHours.map((m) => (
                      <div
                        key={m}
                        style={{ height: ROWH }}
                        className="pr-2 text-right text-[10.5px] font-semibold text-[var(--muted)] num leading-none pt-1"
                      >
                        {m % 60 === 0 ? toHM(m) : ''}
                      </div>
                    ))}
                  </div>

                  {/* 7 Day Columns */}
                  {weekDays.map((day) => {
                    const otherVisits = activeEngineer
                      ? boardVisits.filter(
                          (v) =>
                            v.engineerId === activeEngineer.id &&
                            v.date === day.ymd &&
                            v.jobId !== job.id,
                        )
                      : [];
                    const myVisits = activeEngineer
                      ? pending.filter(
                          (p) => p.engineerId === activeEngineer.id && p.date === day.ymd,
                        )
                      : [];

                    type LaneEntry =
                      | { kind: 'other'; startTime: string; endTime: string; data: BoardVisit }
                      | { kind: 'mine'; startTime: string; endTime: string; data: PendingVisit };

                    const combined: LaneEntry[] = [
                      ...otherVisits.map((v) => ({
                        kind: 'other' as const,
                        startTime: v.startTime,
                        endTime: v.endTime,
                        data: v,
                      })),
                      ...myVisits.map((p) => ({
                        kind: 'mine' as const,
                        startTime: p.startTime,
                        endTime: p.endTime,
                        data: p,
                      })),
                    ];
                    const laidOut = computeLanes(combined);
                    const showGhost = drawState && drawDates.includes(day.ymd);

                    return (
                      <div
                        key={day.ymd}
                        ref={(el) => {
                          colRefs.current[day.ymd] = el;
                        }}
                        data-diary-col={day.ymd}
                        style={{ height: totalGridHeight }}
                        onPointerDown={(e) => {
                          if (e.button !== 0) return;
                          if ((e.target as HTMLElement).closest('[data-visit-tile]')) return;
                          const colEl = e.currentTarget;
                          const r = colEl.getBoundingClientRect();
                          const y = Math.max(0, e.clientY - r.top);
                          const m = Math.min(T1M - 30, Math.max(T0M, T0M + Math.floor(y / ROWH) * 30));
                          setDrawState({
                            d0: day.ymd,
                            d1: day.ymd,
                            dLastWk: day.ymd,
                            startMin: m,
                            endMin: m + 60,
                          });
                          e.preventDefault();
                        }}
                        onDragOver={(e) => {
                          e.preventDefault();
                          e.dataTransfer.dropEffect = 'move';
                        }}
                        onDrop={(e) => {
                          e.preventDefault();
                          if (!activeEngineer) return;
                          const r = e.currentTarget.getBoundingClientRect();
                          const y = Math.max(0, e.clientY - r.top);
                          const startMin = Math.min(T1M - 30, Math.max(T0M, T0M + Math.floor(y / ROWH) * 30));

                          if (dragPayload?.kind === 'move') {
                            const moving = pending.find((p) => p.uid === dragPayload.uid);
                            if (moving) {
                              const dur = Math.max(30, toMin(moving.endTime) - toMin(moving.startTime));
                              const endMin = Math.min(T1M, startMin + dur);
                              setPending((prev) =>
                                prev.map((p) =>
                                  p.uid === moving.uid
                                    ? {
                                        ...p,
                                        engineerId: activeEngineer.id,
                                        date: day.ymd,
                                        startTime: toHM(startMin),
                                        endTime: toHM(endMin),
                                      }
                                    : p,
                                ),
                              );
                            }
                          } else {
                            // Dropping new job card
                            const defaultDur =
                              job.type === 'PROJECT' || job.type === 'INSTALL' ? 8 * 60 : 2 * 60;
                            const endMin = Math.min(T1M, startMin + defaultDur);
                            addOrUpdatePending(activeEngineer.id, day.ymd, toHM(startMin), toHM(endMin));
                          }
                          setDragPayload(null);
                        }}
                        className={`relative border-r border-[var(--line2)] last:border-r-0 select-none ${
                          day.isToday
                            ? 'bg-[var(--limeSoft)]/25'
                            : day.weekend
                              ? 'bg-[#F8F9F8]'
                              : 'bg-white'
                        }`}
                      >
                        {/* Horizontal 30-min grid lines */}
                        {halfHours.map((m) => (
                          <div
                            key={m}
                            style={{ height: ROWH }}
                            className={`border-b ${
                              m % 60 === 30 ? 'border-[var(--line2)]' : 'border-dashed border-[var(--line2)]/60'
                            }`}
                          />
                        ))}

                        {/* Drag-to-draw ghost */}
                        {showGhost && drawState && (
                          <div
                            style={{
                              top: ((drawState.startMin - T0M) / 30) * ROWH + 1,
                              height: Math.max(ROWH, ((drawState.endMin - drawState.startMin) / 30) * ROWH - 2),
                            }}
                            className="absolute left-1 right-1 z-30 rounded-[8px] bg-[var(--lime)]/35 border border-[var(--limeDeep)] px-2 py-1 text-[11px] font-bold text-[var(--limeInk)] pointer-events-none"
                          >
                            {drawDates[0] === day.ymd &&
                              `${toHM(drawState.startMin)} to ${toHM(drawState.endMin)}${
                                drawDates.length > 1 ? `, ${drawDates.length} days` : ''
                              }`}
                          </div>
                        )}

                        {/* Visit tiles */}
                        {laidOut.map(({ item, lane, totalLanes }) => {
                          const top = ((toMin(item.startTime) - T0M) / 30) * ROWH + 1;
                          const height = Math.max(
                            ROWH,
                            ((toMin(item.endTime) - toMin(item.startTime)) / 30) * ROWH - 2,
                          );
                          const leftStyle =
                            totalLanes > 1
                              ? `calc(3px + (100% - 6px) * ${lane} / ${totalLanes})`
                              : '3px';
                          const widthStyle =
                            totalLanes > 1
                              ? `calc((100% - 6px) / ${totalLanes} - 2px)`
                              : 'calc(100% - 6px)';

                          if (item.kind === 'mine') {
                            const p = item.data;
                            const typeMeta = TYPE_META[job.type] || TYPE_META.CALL;
                            return (
                              <div
                                key={p.uid}
                                data-visit-tile="1"
                                draggable
                                onDragStart={(e) => {
                                  setDragPayload({ kind: 'move', uid: p.uid });
                                  e.dataTransfer.setData('text/plain', p.uid);
                                }}
                                onDragEnd={() => setDragPayload(null)}
                                onContextMenu={(e) => {
                                  e.preventDefault();
                                  setPending((prev) => prev.filter((x) => x.uid !== p.uid));
                                }}
                                style={{ top, height, left: leftStyle, width: widthStyle }}
                                className="group absolute z-10 rounded-[10px] bg-[#E8ECE6] border border-[var(--limeLine)] border-l-[3px] border-l-[var(--limeDeep)] p-1.5 shadow-sm overflow-hidden cursor-grab active:cursor-grabbing"
                              >
                                <div className="flex items-center justify-between gap-1">
                                  <span className="text-[10.5px] font-extrabold text-[var(--head)] num truncate">
                                    {p.startTime} to {p.endTime}
                                  </span>
                                  <span className="px-1.5 py-0.5 rounded-[5px] bg-[var(--lime)] text-[#1F340A] text-[9.5px] font-extrabold leading-none shrink-0">
                                    This job
                                  </span>
                                </div>
                                <div className="text-[10px] font-bold text-[var(--limeInk)] truncate mt-0.5">
                                  {typeMeta.label}{job.jobNumber ? ` · Job ${job.jobNumber}` : ''}
                                </div>
                                <div className="text-[11px] font-bold text-[var(--head)] truncate">
                                  {job.name}
                                </div>
                                <div className="text-[10px] text-[var(--muted)] truncate">
                                  {job.site?.name || job.siteText || 'Site'}
                                  {job.site?.postcode || job.sitePostcode ? ` · ${job.site?.postcode || job.sitePostcode}` : ''}
                                </div>
                                <button
                                  type="button"
                                  aria-label="Remove booking"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setPending((prev) => prev.filter((x) => x.uid !== p.uid));
                                  }}
                                  className="hidden group-hover:flex absolute bottom-1 right-1 w-5 h-5 rounded-full bg-white/90 text-[var(--head)] items-center justify-center shadow cursor-pointer hover:bg-[var(--redSoft)] hover:text-[var(--redInk)]"
                                >
                                  <X className="w-3 h-3" />
                                </button>
                              </div>
                            );
                          }

                          const bv = item.data;
                          const stMeta = STATUS_META[bv.job.status] || STATUS_META.ALLOCATED;
                          return (
                            <div
                              key={`bv-${bv.id}`}
                              data-visit-tile="1"
                              style={{ top, height, left: leftStyle, width: widthStyle }}
                              className="absolute z-10 rounded-[10px] bg-[var(--soft)] border border-[var(--line)] p-1.5 overflow-hidden"
                              title={`${bv.startTime}–${bv.endTime} · #${bv.job.jobNumber} ${bv.job.name}`}
                            >
                              <div className="flex items-center justify-between gap-1">
                                <span className="text-[10px] font-bold text-[var(--head)] num truncate">
                                  {bv.startTime} to {bv.endTime}
                                </span>
                                <span
                                  className="px-1.5 py-0.5 rounded-full text-[9px] font-bold shrink-0"
                                  style={{ background: stMeta.bg, color: stMeta.ink }}
                                >
                                  {stMeta.label}
                                </span>
                              </div>
                              <div className="text-[10px] font-bold text-[var(--muted)] truncate mt-0.5">
                                Job {bv.job.jobNumber}
                              </div>
                              <div className="text-[10.5px] font-bold text-[var(--head)] truncate">
                                {bv.job.name}
                              </div>
                              <div className="text-[9.5px] text-[var(--muted)] truncate">
                                {bv.job.client.name} · {bv.job.site.name}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
