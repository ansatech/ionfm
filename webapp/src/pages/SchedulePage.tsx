import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, ChevronLeft, ChevronRight, Plus, User, Users } from 'lucide-react';
import { Layout } from '../components/Layout';
import { AlertBanner, Avatar, Button, Modal, StatusBadge } from '../components/ui';
import { api } from '../lib/api';
import type { JobStatus } from '../lib/constants';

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

function timeMins(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
}

const START_HOUR = 7;
const END_HOUR = 19;
const HOUR_HEIGHT = 48;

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

  // Book visit modal
  const [bookOpen, setBookOpen] = useState(false);
  const [bookJobId, setBookJobId] = useState('');
  const [bookDate, setBookDate] = useState(() => toISODate(new Date()));
  const [bookStart, setBookStart] = useState('09:00');
  const [bookEnd, setBookEnd] = useState('11:00');
  const [bookEngIds, setBookEngIds] = useState<number[]>([]);
  const [bookReturn, setBookReturn] = useState(false);
  const [saving, setSaving] = useState(false);

  const weekStart = useMemo(() => getMonday(anchorDate), [anchorDate]);
  const days = useMemo(() => {
    if (periodMode === 'day') {
      return [
        {
          iso: toISODate(anchorDate),
          label: anchorDate.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' }),
        },
      ];
    }
    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date(weekStart);
      d.setDate(weekStart.getDate() + i);
      return {
        iso: toISODate(d),
        label: d.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' }),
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
  }, [days]);

  const railEngineers = useMemo(
    () => engineers.filter((e) => !e.isSubcontractor || showSubs),
    [engineers, showSubs],
  );

  const activeEngineer =
    railEngineers.find((e) => e.id === selectedEngId) || railEngineers[0] || null;

  // Detect overlapping visits for the same engineer & date
  const clashPairs = useMemo(() => {
    const pairs: [VisitRow, VisitRow][] = [];
    for (let i = 0; i < visits.length; i++) {
      for (let j = i + 1; j < visits.length; j++) {
        const a = visits[i];
        const b = visits[j];
        if (a.engineerId !== b.engineerId || a.date !== b.date) continue;
        if (a.outcome === 'Completed' || b.outcome === 'Completed') continue;
        const a0 = timeMins(a.startTime);
        const a1 = timeMins(a.endTime);
        const b0 = timeMins(b.startTime);
        const b1 = timeMins(b.endTime);
        if (a0 < b1 && b0 < a1) pairs.push([a, b]);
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
    setBanner({
      type: 'ok',
      text: `Moved Job #${visit.job.jobNumber} to ${targetDate}`,
    });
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
      ? anchorDate.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })
      : `${days[0].label} to ${days[days.length - 1].label}`;

  const hours = Array.from({ length: END_HOUR - START_HOUR + 1 }, (_, i) => START_HOUR + i);

  return (
    <Layout title="Schedule">
      <div className="space-y-4">
        {banner && <AlertBanner type={banner.type} text={banner.text} />}

        <section className="ion-card overflow-hidden">
          <div className="grid grid-cols-1 lg:grid-cols-[225px_minmax(0,1fr)] min-h-[620px]">
            {/* Left Engineer / Subcontractor Rail */}
            <aside className="border-b lg:border-b-0 lg:border-r border-[var(--line2)] p-3 space-y-1.5 bg-[var(--soft)]/40">
              <div className="px-2 py-1 text-[11px] font-bold uppercase tracking-wider text-[var(--faint)]">
                Engineers
              </div>
              {railEngineers.map((eng) => {
                const count = visits.filter((v) => v.engineerId === eng.id).length;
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
                    className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-[12px] text-left cursor-pointer transition-colors ${
                      active
                        ? 'bg-[var(--limeSoft)] text-[var(--limeInk)]'
                        : 'hover:bg-white text-[var(--head)]'
                    }`}
                  >
                    <Avatar initials={eng.code} color={eng.avatarColor} size="sm" />
                    <div className="flex-1 min-w-0">
                      <div className="text-[13px] font-bold truncate">{eng.name}</div>
                      <div className="text-[11px] text-[var(--muted)]">
                        {count} visit{count === 1 ? '' : 's'}
                        {eng.isSubcontractor ? ' · Sub' : ''}
                      </div>
                    </div>
                  </button>
                );
              })}
            </aside>

            {/* Right Diary */}
            <div className="flex flex-col min-w-0">
              {/* Diary Toolbar */}
              <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 border-b border-[var(--line2)]">
                <div className="flex flex-wrap items-center gap-2.5">
                  <div className="seg">
                    <button
                      type="button"
                      onClick={() => setWhoMode('one')}
                      className={whoMode === 'one' ? 'on' : ''}
                    >
                      <User className="w-3.5 h-3.5" /> One engineer
                    </button>
                    <button
                      type="button"
                      onClick={() => setWhoMode('all')}
                      className={whoMode === 'all' ? 'on' : ''}
                    >
                      <Users className="w-3.5 h-3.5" /> All engineers
                    </button>
                  </div>

                  <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--head)] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={showSubs}
                      onChange={(e) => setShowSubs(e.target.checked)}
                      className="accent-[var(--limeDeep)]"
                    />
                    Sub-contractors
                  </label>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => shiftDate(periodMode === 'day' ? -1 : -7)}
                    className="w-8 h-8 rounded-full border border-[var(--line)] bg-white flex items-center justify-center cursor-pointer"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <b className="text-[13.5px] text-[var(--head)] px-2">{rangeLabel}</b>
                  <button
                    type="button"
                    onClick={() => shiftDate(periodMode === 'day' ? 1 : 7)}
                    className="w-8 h-8 rounded-full border border-[var(--line)] bg-white flex items-center justify-center cursor-pointer"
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
                      {clashPairs.length} clash{clashPairs.length === 1 ? '' : 'es'}
                    </button>
                  )}

                  <div className="seg">
                    <button
                      type="button"
                      onClick={() => setPeriodMode('day')}
                      className={periodMode === 'day' ? 'on' : ''}
                    >
                      Day
                    </button>
                    <button
                      type="button"
                      onClick={() => setPeriodMode('week')}
                      className={periodMode === 'week' ? 'on' : ''}
                    >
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

              {/* Hourly Time-Grid or Matrix */}
              {loading ? (
                <div className="p-10 text-center text-xs text-[var(--muted)]">Loading diary...</div>
              ) : whoMode === 'all' && periodMode === 'week' ? (
                <div className="overflow-x-auto flex-1">
                  <table className="ion-table text-xs min-w-[920px]">
                    <thead>
                      <tr>
                        <th className="w-40">Engineer</th>
                        {days.map((d) => (
                          <th key={d.iso}>{d.label}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {railEngineers.map((eng) => (
                        <tr key={eng.id}>
                          <td>
                            <div className="flex items-center gap-2">
                              <Avatar initials={eng.code} color={eng.avatarColor} size="sm" />
                              <b className="text-[var(--head)]">{eng.name}</b>
                            </div>
                          </td>
                          {days.map((d) => {
                            const dayVisits = visits.filter(
                              (v) => v.engineerId === eng.id && v.date === d.iso,
                            );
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
                                className="align-top min-w-[120px]"
                              >
                                <div className="space-y-1">
                                  {ab.map((a) => (
                                    <div
                                      key={a.id}
                                      className="px-2 py-1 rounded-lg bg-[var(--amberSoft)] text-[var(--amberInk)] font-bold text-[11px]"
                                    >
                                      {a.type}
                                    </div>
                                  ))}
                                  {dayVisits.map((v) => (
                                    <Link
                                      key={v.id}
                                      to={`/jobs/${v.job.jobNumber}`}
                                      draggable
                                      onDragStart={() => setDragVisit(v)}
                                      className={`block p-2 rounded-[10px] border text-[11px] bg-white hover:border-[var(--lime)] ${
                                        clashIds.has(v.id)
                                          ? 'border-[var(--red)] bg-[var(--redSoft)]/50'
                                          : 'border-[var(--line)]'
                                      }`}
                                    >
                                      <b className="num text-[var(--head)]">{v.startTime}</b> #{v.job.jobNumber}{' '}
                                      <span className="text-[var(--muted)] block truncate">{v.job.client.name}</span>
                                    </Link>
                                  ))}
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
                <div className="overflow-x-auto flex-1">
                  {(() => {
                    const cols =
                      whoMode === 'one' && activeEngineer
                        ? days.map((d) => ({
                            key: `${activeEngineer.id}|${d.iso}`,
                            label: d.label,
                            date: d.iso,
                            engId: activeEngineer.id,
                          }))
                        : railEngineers.map((eng) => ({
                            key: `${eng.id}|${days[0].iso}`,
                            label: eng.name,
                            date: days[0].iso,
                            engId: eng.id,
                          }));

                    return (
                      <div className="min-w-[820px]">
                        <div
                          className="grid border-b border-[var(--line2)] bg-[var(--soft)]"
                          style={{ gridTemplateColumns: `56px repeat(${cols.length}, minmax(130px, 1fr))` }}
                        >
                          <div />
                          {cols.map((c) => (
                            <div
                              key={c.key}
                              className="px-3 py-2.5 text-xs font-bold text-[var(--head)] border-l border-[var(--line2)] truncate"
                            >
                              {c.label}
                            </div>
                          ))}
                        </div>

                        <div
                          className="grid relative"
                          style={{ gridTemplateColumns: `56px repeat(${cols.length}, minmax(130px, 1fr))` }}
                        >
                          {/* Hour labels */}
                          <div>
                            {hours.map((h) => (
                              <div
                                key={h}
                                style={{ height: HOUR_HEIGHT }}
                                className="text-[11px] font-semibold text-[var(--muted)] pr-2 text-right pt-1 border-b border-[var(--line2)] num"
                              >
                                {String(h).padStart(2, '0')}:00
                              </div>
                            ))}
                          </div>

                          {/* Day / Engineer columns */}
                          {cols.map((c) => {
                            const colVisits = visits.filter(
                              (v) => v.engineerId === c.engId && v.date === c.date,
                            );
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
                                style={{ height: hours.length * HOUR_HEIGHT }}
                                className="relative border-l border-[var(--line2)]"
                              >
                                {hours.map((h) => (
                                  <div
                                    key={h}
                                    style={{ height: HOUR_HEIGHT }}
                                    className="border-b border-[var(--line2)]/70"
                                  />
                                ))}

                                {colVisits.map((v) => {
                                  const sMin = Math.max(START_HOUR * 60, timeMins(v.startTime));
                                  const eMin = Math.max(sMin + 30, timeMins(v.endTime));
                                  const top = ((sMin - START_HOUR * 60) / 60) * HOUR_HEIGHT;
                                  const height = Math.max(38, ((eMin - sMin) / 60) * HOUR_HEIGHT);
                                  return (
                                    <Link
                                      key={v.id}
                                      to={`/jobs/${v.job.jobNumber}`}
                                      draggable
                                      onDragStart={() => setDragVisit(v)}
                                      style={{ top, height }}
                                      className={`absolute left-1 right-1 rounded-[12px] p-2 border overflow-hidden shadow-xs transition-shadow hover:shadow-md ${
                                        clashIds.has(v.id)
                                          ? 'bg-[var(--redSoft)] border-[var(--red)]'
                                          : 'bg-[var(--limeSoft)] border-[var(--limeLine)]'
                                      }`}
                                    >
                                      <div className="flex items-center justify-between gap-1 text-[11px]">
                                        <b className="num text-[var(--head)]">
                                          {v.startTime}–{v.endTime}
                                        </b>
                                        <StatusBadge status={v.job.status} />
                                      </div>
                                      <div className="text-[12px] font-bold text-[var(--head)] truncate mt-0.5">
                                        #{v.job.jobNumber} · {v.job.name}
                                      </div>
                                      <div className="text-[11px] text-[var(--muted)] truncate">
                                        {v.job.client.name}
                                      </div>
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
            </div>
          </div>
        </section>
      </div>

      {/* Book Visit Modal */}
      <Modal open={bookOpen} onClose={() => setBookOpen(false)} title="Book engineer visit">
        <form onSubmit={submitBooking} className="space-y-3 text-xs">
          <div>
            <label className="block font-bold mb-1">Job</label>
            <select
              required
              value={bookJobId}
              onChange={(e) => setBookJobId(e.target.value)}
              className="w-full h-10 px-3 rounded-[12px] border border-[var(--line)] bg-white"
            >
              {jobs.map((j) => (
                <option key={j.id} value={j.id}>
                  #{j.jobNumber} · {j.name} ({j.client.name})
                </option>
              ))}
            </select>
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
                    {eng.code} · {eng.name}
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
