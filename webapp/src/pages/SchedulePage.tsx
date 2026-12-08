import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, Check, ChevronLeft, ChevronRight, Plus, Users } from 'lucide-react';
import { Layout } from '../components/Layout';
import { AlertBanner, Button, Dropdown, Modal, StatusBadge } from '../components/ui';
import { api } from '../lib/api';
import { STATUS_META, TYPE_META, type JobStatus, type JobType } from '../lib/constants';

interface EngineerRow {
  id: number;
  code: string;
  name: string;
  avatarColor: string;
  isSubcontractor: boolean;
  trade?: string | null;
  absences: { id: number; date: string; type: string; note?: string | null }[];
}

interface VisitRow {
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
    name: string;
    type?: JobType;
    category: string;
    status: JobStatus;
    client: { id: number; name: string };
    site: { id: number; name: string; postcode?: string | null };
  };
}

interface JobRow {
  id: number;
  jobNumber: number;
  name: string;
  category: string;
  status: JobStatus;
  client: { id: number; name: string };
  site: { id: number; name: string; postcode?: string | null };
  visits?: { id: number }[];
  assignments: { engineerId: number }[];
}

const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const ROWH = 22;
const T0M = 0;
const T1M = 24 * 60;

const ord = (n: number) => {
  const s = ['th', 'st', 'nd', 'rd'];
  const v = n % 100;
  return n + (s[(v - 20) % 10] || s[v] || s[0]);
};

const toHM = (m: number) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
const initials = (n?: string) =>
  (n || '')
    .split(' ')
    .filter((w) => /^[A-Za-z]/.test(w))
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join('') || '?';

function getMonday(d: Date): Date {
  const copy = new Date(d);
  copy.setHours(0, 0, 0, 0);
  const day = copy.getDay();
  const diff = day === 0 ? -6 : 1 - day;
  copy.setDate(copy.getDate() + diff);
  return copy;
}

function toISODate(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function dlab(d: Date): string {
  return `${DAYS[d.getDay()]} ${ord(d.getDate())} ${MON[d.getMonth()]}`;
}

function timeMins(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
}

function absLabel(t: string, note?: string | null): string {
  if (t === 'LEAVE') return 'Annual leave';
  if (t === 'SICK') return 'Sick';
  if (t === 'TRAINING') return 'Training';
  return note || 'Booked out';
}

function laneVisits(items: VisitRow[]) {
  const sorted = [...items].sort((a, b) => timeMins(a.startTime) - timeMins(b.startTime));
  const out: { v: VisitRow; l: number; n: number }[] = [];
  let cluster: { v: VisitRow; l: number }[] = [];
  let end = -1;
  const flush = () => {
    const lanesEnd: number[] = [];
    cluster.forEach((c) => {
      let l = lanesEnd.findIndex((e) => e <= timeMins(c.v.startTime));
      if (l < 0) {
        l = lanesEnd.length;
        lanesEnd.push(0);
      }
      lanesEnd[l] = timeMins(c.v.endTime);
      c.l = l;
    });
    cluster.forEach((c) => out.push({ ...c, n: lanesEnd.length }));
    cluster = [];
  };
  sorted.forEach((v) => {
    if (timeMins(v.startTime) >= end && cluster.length) flush();
    cluster.push({ v, l: 0 });
    end = Math.max(end, timeMins(v.endTime));
  });
  if (cluster.length) flush();
  return out;
}

export function SchedulePage() {
  const [whoMode, setWhoMode] = useState<'one' | 'all'>('one');
  const [periodMode, setPeriodMode] = useState<'day' | 'week'>('week');
  const [showSubs, setShowSubs] = useState(false);
  const [selectedEngId, setSelectedEngId] = useState<number | null>(null);
  const [anchorDate, setAnchorDate] = useState<Date>(() => new Date());
  const [engineers, setEngineers] = useState<EngineerRow[]>([]);
  const [visits, setVisits] = useState<VisitRow[]>([]);
  const [jobs, setJobs] = useState<JobRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [showClashes, setShowClashes] = useState(false);
  const [banner, setBanner] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [dragVisit, setDragVisit] = useState<VisitRow | null>(null);

  const [bookOpen, setBookOpen] = useState(false);
  const [bookJobId, setBookJobId] = useState('');
  const [bookDate, setBookDate] = useState(() => toISODate(new Date()));
  const [bookStart, setBookStart] = useState('09:00');
  const [bookEnd, setBookEnd] = useState('11:00');
  const [bookEngIds, setBookEngIds] = useState<number[]>([]);
  const [bookReturn, setBookReturn] = useState(false);
  const [saving, setSaving] = useState(false);

  const scrollRef = React.useRef<HTMLDivElement>(null);
  const todayIso = toISODate(new Date());

  const weekStart = useMemo(() => getMonday(anchorDate), [anchorDate]);
  const days = useMemo(() => {
    if (periodMode === 'day') {
      return [
        {
          iso: toISODate(anchorDate),
          label: dlab(anchorDate),
          weekend: anchorDate.getDay() === 0 || anchorDate.getDay() === 6,
        },
      ];
    }
    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date(weekStart);
      d.setDate(weekStart.getDate() + i);
      return {
        iso: toISODate(d),
        label: dlab(d),
        weekend: d.getDay() === 0 || d.getDay() === 6,
      };
    });
  }, [periodMode, anchorDate, weekStart]);

  async function load() {
    setLoading(true);
    try {
      const from = days[0].iso;
      const to = days[days.length - 1].iso;
      const [engRes, visitRes, jobRes] = await Promise.all([
        api<EngineerRow[]>('/engineers'),
        api<VisitRow[]>(`/jobs/visits/list?from=${from}&to=${to}`),
        api<{ items: JobRow[] }>('/jobs?status=ALL'),
      ]);
      setEngineers(engRes);
      setVisits(visitRes);
      setJobs(jobRes.items || []);
      if (!selectedEngId && engRes.length > 0) {
        const firstStaff = engRes.find((e) => !e.isSubcontractor) || engRes[0];
        setSelectedEngId(firstStaff.id);
      }
    } catch (err) {
      setBanner({ type: 'err', text: err instanceof Error ? err.message : 'Failed to load schedule' });
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [days]);

  useEffect(() => {
    if (!loading && whoMode === 'one' && scrollRef.current) {
      scrollRef.current.scrollTop = ((7 * 60 - T0M) / 30) * ROWH - 4;
    }
  }, [loading, whoMode]);

  const staff = useMemo(() => engineers.filter((e) => !e.isSubcontractor), [engineers]);
  const subs = useMemo(() => engineers.filter((e) => e.isSubcontractor), [engineers]);
  const railEngineers = useMemo(
    () => engineers.filter((e) => !e.isSubcontractor || showSubs),
    [engineers, showSubs],
  );
  const activeEngineer = engineers.find((e) => e.id === selectedEngId) || staff[0] || engineers[0] || null;

  const clashPairs = useMemo(() => {
    const pairs: [VisitRow, VisitRow][] = [];
    for (let i = 0; i < visits.length; i++) {
      for (let j = i + 1; j < visits.length; j++) {
        const a = visits[i];
        const b = visits[j];
        if (a.engineerId !== b.engineerId || a.date !== b.date) continue;
        if (a.outcome === 'Completed' || b.outcome === 'Completed') continue;
        if (timeMins(a.startTime) < timeMins(b.endTime) && timeMins(b.startTime) < timeMins(a.endTime)) {
          pairs.push([a, b]);
        }
      }
    }
    return pairs;
  }, [visits]);

  const clashIds = useMemo(() => {
    const set = new Set<number>();
    clashPairs.forEach(([a, b]) => {
      set.add(a.id);
      set.add(b.id);
    });
    return set;
  }, [clashPairs]);

  const unscheduled = useMemo(
    () =>
      jobs.filter(
        (j) =>
          ['NEW', 'ALLOCATED', 'PROGRESS', 'PARTS'].includes(j.status) &&
          (!j.visits || j.visits.length === 0),
      ),
    [jobs],
  );

  function shiftDate(deltaDays: number) {
    const d = new Date(anchorDate);
    d.setDate(d.getDate() + deltaDays);
    setAnchorDate(d);
  }

  async function moveVisitTo(visit: VisitRow, targetDate: string, targetEngId: number) {
    if (visit.date === targetDate && visit.engineerId === targetEngId) return;
    await api(`/jobs/${visit.jobId}/visits/${visit.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ date: targetDate, engineerId: targetEngId }),
    });
    setBanner({ type: 'ok', text: `Moved Job #${visit.job.jobNumber} to ${targetDate}` });
    await load();
  }

  async function submitBooking(e: React.FormEvent) {
    e.preventDefault();
    const jobId = Number(bookJobId);
    if (!jobId || bookEngIds.length === 0) return;
    setSaving(true);
    try {
      await api(`/jobs/${jobId}/visits`, {
        method: 'POST',
        body: JSON.stringify({
          engineerIds: bookEngIds,
          date: bookDate,
          startTime: bookStart,
          endTime: bookEnd,
          isReturn: bookReturn,
        }),
      });
      setBookOpen(false);
      setBookEngIds([]);
      setBanner({ type: 'ok', text: 'Visit booked' });
      await load();
    } catch (err) {
      setBanner({ type: 'err', text: err instanceof Error ? err.message : 'Booking failed' });
    } finally {
      setSaving(false);
    }
  }

  const rangeLabel =
    periodMode === 'day'
      ? dlab(anchorDate)
      : `${ord(new Date(days[0].iso + 'T12:00').getDate())} ${MON[new Date(days[0].iso + 'T12:00').getMonth()]} to ${ord(new Date(days[days.length - 1].iso + 'T12:00').getDate())} ${MON[new Date(days[days.length - 1].iso + 'T12:00').getMonth()]}`;

  const halfHours = useMemo(() => {
    const out: number[] = [];
    for (let m = T0M; m < T1M; m += 30) out.push(m);
    return out;
  }, []);

  const dayIsoSet = useMemo(() => new Set(days.map((d) => d.iso)), [days]);

  const renderRailGroup = (title: string, list: EngineerRow[]) => (
    <div className="sjm-box sjm-ecol">
      <h4>{title}</h4>
      {list.length === 0 && <div className="sjm-empty">None set up</div>}
      {list.map((eng) => {
        const count = visits.filter((v) => v.engineerId === eng.id).length;
        const offCount = eng.absences.filter((a) => dayIsoSet.has(a.date)).length;
        const active = whoMode === 'one' && activeEngineer?.id === eng.id;
        return (
          <button
            key={eng.id}
            type="button"
            onClick={() => {
              setSelectedEngId(eng.id);
              setWhoMode('one');
            }}
            onDragOver={(e) => e.preventDefault()}
            onDrop={() => {
              if (dragVisit) {
                moveVisitTo(dragVisit, dragVisit.date, eng.id);
                setDragVisit(null);
              }
            }}
            className={`sjm-engr ${active ? 'on' : ''}`}
          >
            <span className={`sjm-av ${eng.isSubcontractor ? 'sub' : ''}`} style={{ background: eng.avatarColor }}>
              {initials(eng.name)}
            </span>
            <span className="grow">
              <b>{eng.name}</b>
              <small>
                {count} this week{offCount > 0 ? `, ${offCount} off` : ''}
              </small>
            </span>
            {active && <Check className="w-4 h-4 text-[var(--limeInk)]" />}
          </button>
        );
      })}
    </div>
  );

  return (
    <Layout title="Schedule">
      <div className="space-y-4">
        {banner && <AlertBanner type={banner.type} text={banner.text} />}

        <div className="grid grid-cols-1 lg:grid-cols-[290px_minmax(0,1fr)] gap-3.5 items-start">
          {/* Left Engineers + Sub-contractors Rail */}
          <aside className="space-y-3">
            {renderRailGroup('Engineers', staff)}
            {subs.length > 0 && renderRailGroup('Sub-contractors', subs)}
          </aside>

          {/* Right Diary Card */}
          <section className="ion-card overflow-hidden flex flex-col min-w-0">
            {/* Toolbar */}
            <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-b border-[var(--line)]">
              <div className="flex flex-wrap items-center gap-2.5">
                <div className="seg">
                  <button
                    type="button"
                    onClick={() => setWhoMode('one')}
                    className={whoMode === 'one' ? 'on' : ''}
                  >
                    {activeEngineer && (
                      <span
                        className={`sjm-av ${activeEngineer.isSubcontractor ? 'sub' : ''}`}
                        style={{ background: activeEngineer.avatarColor, width: 22, height: 22, fontSize: 9.5 }}
                      >
                        {initials(activeEngineer.name)}
                      </span>
                    )}
                    <span>{activeEngineer ? `${activeEngineer.name}'s diary` : 'One engineer'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setWhoMode('all')}
                    className={whoMode === 'all' ? 'on' : ''}
                  >
                    <Users className="w-3.5 h-3.5" /> All engineers
                  </button>
                </div>

                {whoMode === 'all' && (
                  <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--head)] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={showSubs}
                      onChange={(e) => setShowSubs(e.target.checked)}
                      className="accent-[var(--limeDeep)] w-4 h-4"
                    />
                    Sub-contractors
                  </label>
                )}
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => shiftDate(periodMode === 'day' ? -1 : -7)}
                  className="sjm-iconb"
                  aria-label="Previous"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <b className="text-[14px] text-[var(--head)] min-w-[140px] text-center">{rangeLabel}</b>
                <button
                  type="button"
                  onClick={() => shiftDate(periodMode === 'day' ? 1 : 7)}
                  className="sjm-iconb"
                  aria-label="Next"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>

              <div className="flex items-center gap-2">
                {clashPairs.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setShowClashes((v) => !v)}
                    className="h-9 px-3 rounded-full bg-[var(--redSoft)] text-[var(--redInk)] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <AlertTriangle className="w-3.5 h-3.5" />
                    {clashPairs.length} {clashPairs.length === 1 ? 'clash' : 'clashes'}
                  </button>
                )}

                <div className="seg">
                  <button type="button" onClick={() => setPeriodMode('day')} className={periodMode === 'day' ? 'on' : ''}>
                    Day
                  </button>
                  <button type="button" onClick={() => setPeriodMode('week')} className={periodMode === 'week' ? 'on' : ''}>
                    Week
                  </button>
                </div>

                <Button
                  size="sm"
                  onClick={() => {
                    setBookJobId(unscheduled[0] ? String(unscheduled[0].id) : jobs[0] ? String(jobs[0].id) : '');
                    setBookOpen(true);
                  }}
                >
                  <Plus className="w-3.5 h-3.5" /> Book visit
                </Button>
              </div>
            </div>

            {showClashes && clashPairs.length > 0 && (
              <div className="px-5 py-3 bg-[var(--redSoft)] border-b border-[var(--redLine)] text-xs text-[var(--redInk)] space-y-1">
                {clashPairs.map(([a, b], i) => (
                  <div key={i} className="font-semibold">
                    Clash on {a.date}: #{a.job.jobNumber} ({a.startTime}–{a.endTime}) overlaps #{b.job.jobNumber} ({b.startTime}–{b.endTime})
                  </div>
                ))}
              </div>
            )}

            {loading ? (
              <div className="p-10 text-center text-xs text-[var(--muted)]">Loading diary...</div>
            ) : whoMode === 'all' && periodMode === 'week' ? (
              /* ALL ENGINEERS WEEK MATRIX */
              <div className="overflow-x-auto flex-1">
                <table className="w-full border-collapse text-xs min-w-[1020px]">
                  <thead>
                    <tr className="bg-[var(--soft)] border-b border-[var(--line)]">
                      <th className="w-44 px-3 py-2.5 text-left text-[12px] font-bold text-[var(--muted)]" />
                      {days.map((d) => (
                        <th
                          key={d.iso}
                          className={`px-3 py-2.5 text-center text-[12px] font-bold border-l border-[var(--line2)] ${
                            d.iso === todayIso
                              ? 'bg-[var(--limeSoft)] text-[var(--limeInk)]'
                              : d.weekend
                                ? 'bg-[#F1F2EF] text-[var(--muted)]'
                                : 'text-[var(--head)]'
                          }`}
                        >
                          {d.label}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {railEngineers.map((eng) => (
                      <tr key={eng.id} className="border-b border-[var(--line2)]">
                        <td className="px-3 py-2.5 align-top">
                          <div className="flex items-center gap-2">
                            <span
                              className={`sjm-av ${eng.isSubcontractor ? 'sub' : ''}`}
                              style={{ background: eng.avatarColor }}
                            >
                              {initials(eng.name)}
                            </span>
                            <b className="text-[13px] text-[var(--head)] truncate">{eng.name}</b>
                          </div>
                        </td>
                        {days.map((d) => {
                          const dayVisits = visits.filter((v) => v.engineerId === eng.id && v.date === d.iso);
                          const ab = eng.absences.filter((a) => a.date === d.iso);
                          return (
                            <td
                              key={d.iso}
                              onDragOver={(e) => e.preventDefault()}
                              onDrop={() => {
                                if (dragVisit) {
                                  moveVisitTo(dragVisit, d.iso, eng.id);
                                  setDragVisit(null);
                                }
                              }}
                              className={`align-top p-1.5 min-w-[130px] border-l border-[var(--line2)] ${
                                d.weekend ? 'bg-[#FAFAF8]' : d.iso === todayIso ? 'bg-[#FBFDF6]' : ''
                              }`}
                            >
                              <div className="space-y-1.5">
                                {ab.map((a) => (
                                  <div
                                    key={a.id}
                                    className="px-2.5 py-1.5 rounded-[8px] bg-[#ECEEF0] text-[var(--head)] font-bold text-[11.5px]"
                                  >
                                    {absLabel(a.type, a.note)}
                                  </div>
                                ))}
                                {dayVisits.map((v) => {
                                  const jType = (v.job.type || 'CALL').toLowerCase();
                                  const S = STATUS_META[v.job.status] || STATUS_META.ALLOCATED;
                                  return (
                                    <Link
                                      key={v.id}
                                      to={`/jobs/${v.job.jobNumber}`}
                                      draggable
                                      onDragStart={() => setDragVisit(v)}
                                      className={`block p-2 rounded-[8px] border-l-4 text-[11px] bg-[var(--soft)] hover:shadow-sm ${
                                        jType === 'call'
                                          ? 'bg-[#FDF1EE] border-l-[#E07A62]'
                                          : jType === 'service'
                                            ? 'bg-[#F3F8EA] border-l-[var(--lime)]'
                                            : jType === 'project'
                                              ? 'bg-[#E8F5F3] border-l-[#2E9C93]'
                                              : 'bg-[#EAF1F8] border-l-[#3D7CC0]'
                                      } ${clashIds.has(v.id) ? 'outline outline-2 outline-[#E58C8C]' : ''}`}
                                    >
                                      <div className="flex items-center justify-between gap-1">
                                        <b className="num text-[var(--muted)]">{v.startTime}</b>
                                        <span
                                          className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-[9.5px] font-bold"
                                          style={{ background: S.bg, color: S.ink }}
                                        >
                                          <i className="w-1.5 h-1.5 rounded-full" style={{ background: S.color }} />
                                          {S.short}
                                        </span>
                                      </div>
                                      <div className="font-bold text-[var(--head)] truncate mt-0.5">
                                        {TYPE_META[v.job.type || 'CALL']?.label} · Job {v.job.jobNumber}
                                      </div>
                                      <div className="text-[var(--muted)] truncate">{v.job.client.name}</div>
                                    </Link>
                                  );
                                })}
                              </div>
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              /* ONE ENGINEER DIARY (30-min grid with side-by-side lanes matching prototype) */
              <div className="overflow-auto max-h-[calc(100vh-220px)] min-h-[540px]" ref={scrollRef}>
                {(() => {
                  const cols =
                    whoMode === 'one' && activeEngineer
                      ? days.map((d) => ({
                          key: `${activeEngineer.id}|${d.iso}`,
                          label: d.label,
                          date: d.iso,
                          engId: activeEngineer.id,
                          weekend: d.weekend,
                        }))
                      : railEngineers.map((eng) => ({
                          key: `${eng.id}|${days[0].iso}`,
                          label: eng.name,
                          date: days[0].iso,
                          engId: eng.id,
                          weekend: false,
                        }));

                  const tpl = `52px repeat(${cols.length}, minmax(160px, 1fr))`;

                  return (
                    <div style={{ minWidth: 52 + cols.length * 160 }}>
                      <div
                        className="sticky top-0 z-10 grid h-8 border-b border-[var(--line)] bg-[var(--soft)]"
                        style={{ gridTemplateColumns: tpl }}
                      >
                        <div className="sticky left-0 z-20 bg-[var(--soft)]" />
                        {cols.map((c) => (
                          <div
                            key={c.key}
                            className={`flex items-center justify-center px-2 text-xs font-bold border-l border-[var(--line2)] truncate ${
                              c.date === todayIso
                                ? 'bg-[var(--limeSoft)] text-[var(--limeInk)]'
                                : c.weekend
                                  ? 'bg-[#F1F2EF] text-[var(--muted)]'
                                  : 'text-[var(--head)]'
                            }`}
                          >
                            {c.label}
                          </div>
                        ))}
                      </div>

                      <div className="grid" style={{ gridTemplateColumns: tpl }}>
                        <div className="sticky left-0 z-10 bg-white sjm-times">
                          {halfHours.map((m) => (
                            <div key={m} style={{ height: ROWH }}>
                              {m % 60 ? '' : toHM(m)}
                            </div>
                          ))}
                        </div>

                        {cols.map((c) => {
                          const colVisits = visits.filter((v) => v.engineerId === c.engId && v.date === c.date);
                          const engObj = engineers.find((e) => e.id === c.engId);
                          const abs = (engObj?.absences || []).filter((a) => a.date === c.date);
                          return (
                            <div
                              key={c.key}
                              onDragOver={(e) => e.preventDefault()}
                              onDrop={() => {
                                if (dragVisit) {
                                  moveVisitTo(dragVisit, c.date, c.engId);
                                  setDragVisit(null);
                                }
                              }}
                              style={{ height: halfHours.length * ROWH }}
                              className={`sjm-dcol ${c.date === todayIso ? 'tday' : ''} ${c.weekend ? 'we' : ''} ${abs.length ? 'abs' : ''}`}
                            >
                              {abs.map((a) => (
                                <span key={a.id} className="sjm-abs">
                                  {absLabel(a.type, a.note)}
                                </span>
                              ))}

                              {laneVisits(colVisits).map(({ v, l, n }) => {
                                const sMin = timeMins(v.startTime);
                                const eMin = Math.max(sMin + 30, timeMins(v.endTime));
                                const top = ((sMin - T0M) / 30) * ROWH + 1;
                                const height = Math.max(ROWH, ((eMin - sMin) / 30) * ROWH - 2);
                                const jType = (v.job.type || 'CALL').toLowerCase();
                                const S = STATUS_META[v.job.status] || STATUS_META.ALLOCATED;
                                const style: React.CSSProperties = {
                                  top,
                                  height,
                                  ...(n > 1
                                    ? {
                                        left: `calc(3px + (100% - 6px) * ${l} / ${n})`,
                                        right: 'auto',
                                        width: `calc((100% - 6px) / ${n} - 2px)`,
                                      }
                                    : {}),
                                };
                                return (
                                  <Link
                                    key={v.id}
                                    to={`/jobs/${v.job.jobNumber}`}
                                    draggable
                                    onDragStart={() => setDragVisit(v)}
                                    style={style}
                                    className={`sjm-dt ${jType} ${clashIds.has(v.id) ? '!outline !outline-2 !outline-[#E58C8C]' : ''}`}
                                  >
                                    <div className="dtr">
                                      <b>
                                        {v.startTime} to {v.endTime}
                                      </b>
                                      <span className="dtst" style={{ background: S.bg, color: S.ink }}>
                                        <i style={{ background: S.color }} />
                                        {S.short}
                                      </span>
                                    </div>
                                    <span className={`dtty ${jType}`}>
                                      {TYPE_META[v.job.type || 'CALL']?.label} · Job {v.job.jobNumber}
                                    </span>
                                    <span className="dtn">{v.job.name}</span>
                                    <span className="dts">{v.job.client.name}</span>
                                    <span className="dts">{v.job.site.name}</span>
                                    {v.job.site.postcode && <span className="dts">{v.job.site.postcode}</span>}
                                  </Link>
                                );
                              })}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })()}
              </div>
            )}
          </section>
        </div>
      </div>

      <Modal open={bookOpen} onClose={() => setBookOpen(false)} title="Book engineer visit">
        <form onSubmit={submitBooking} className="space-y-3 text-xs">
          <div>
            <label className="block font-bold mb-1">Job</label>
            <Dropdown
              searchable
              value={bookJobId}
              placeholder="Search or choose a job"
              options={jobs.map((j) => ({
                value: String(j.id),
                label: `#${j.jobNumber} · ${j.name}`,
                sub: j.client.name,
              }))}
              onChange={setBookJobId}
            />
          </div>
          <div>
            <label className="block font-bold mb-1">Engineers</label>
            <div className="flex flex-wrap gap-1.5">
              {engineers.map((eng) => {
                const on = bookEngIds.includes(eng.id);
                return (
                  <button
                    key={eng.id}
                    type="button"
                    onClick={() =>
                      setBookEngIds((prev) =>
                        on ? prev.filter((x) => x !== eng.id) : [...prev, eng.id],
                      )
                    }
                    className={`px-2.5 py-1 rounded-full font-bold border cursor-pointer ${
                      on
                        ? 'bg-[var(--limeSoft)] border-[var(--lime)] text-[var(--limeInk)]'
                        : 'bg-white border-[var(--line)]'
                    }`}
                  >
                    {initials(eng.name)} · {eng.name}
                  </button>
                );
              })}
            </div>
          </div>
          <div className="grid grid-cols-3 gap-2">
            <input
              type="date"
              value={bookDate}
              onChange={(e) => setBookDate(e.target.value)}
              className="col-span-3 h-10 px-3 rounded-[12px] border border-[var(--line)]"
            />
            <input
              type="text"
              value={bookStart}
              onChange={(e) => setBookStart(e.target.value)}
              placeholder="09:00"
              className="h-10 px-3 rounded-[12px] border border-[var(--line)] num"
            />
            <input
              type="text"
              value={bookEnd}
              onChange={(e) => setBookEnd(e.target.value)}
              placeholder="11:00"
              className="h-10 px-3 rounded-[12px] border border-[var(--line)] num"
            />
            <label className="flex items-center gap-1.5 font-semibold px-2">
              <input
                type="checkbox"
                checked={bookReturn}
                onChange={(e) => setBookReturn(e.target.checked)}
              />
              Return
            </label>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" type="button" onClick={() => setBookOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={saving || bookEngIds.length === 0}>
              {saving ? 'Booking...' : 'Book visit'}
            </Button>
          </div>
        </form>
      </Modal>
    </Layout>
  );
}
