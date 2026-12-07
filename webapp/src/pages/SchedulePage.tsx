import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, Calendar, ChevronLeft, ChevronRight, Plus } from 'lucide-react';
import { Layout } from '../components/Layout';
import { AlertBanner, Avatar, Button, EmptyState, Modal, StatusBadge } from '../components/ui';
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

export function SchedulePage() {
  const [viewMode, setViewMode] = useState<'week' | 'day'>('week');
  const [anchorDate, setAnchorDate] = useState<Date>(() => new Date());
  const [staffFilter, setStaffFilter] = useState<'all' | 'staff' | 'subs'>('all');
  const [engineers, setEngineers] = useState<EngineerRow[]>([]);
  const [visits, setVisits] = useState<VisitRow[]>([]);
  const [jobs, setJobs] = useState<JobRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [banner, setBanner] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Book visit modal
  const [bookJob, setBookJob] = useState<JobRow | null>(null);
  const [bookDate, setBookDate] = useState(() => toISODate(new Date()));
  const [bookStart, setBookStart] = useState('09:00');
  const [bookEnd, setBookEnd] = useState('11:00');
  const [bookEngIds, setBookEngIds] = useState<number[]>([]);
  const [bookReturn, setBookReturn] = useState(false);
  const [saving, setSaving] = useState(false);

  const weekStart = useMemo(() => getMonday(anchorDate), [anchorDate]);
  const days = useMemo(() => {
    if (viewMode === 'day') {
      return [
        {
          iso: toISODate(anchorDate),
          label: anchorDate.toLocaleDateString('en-GB', { weekday: 'long', day: '2-digit', month: 'short' }),
        },
      ];
    }
    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date(weekStart);
      d.setDate(weekStart.getDate() + i);
      return {
        iso: toISODate(d),
        label: d.toLocaleDateString('en-GB', { weekday: 'short', day: '2-digit', month: 'short' }),
      };
    });
  }, [viewMode, anchorDate, weekStart]);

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
    } catch (err) {
      setBanner({ type: 'err', text: err instanceof Error ? err.message : 'Failed to load schedule' });
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, [days]);

  const visibleEngineers = useMemo(() => {
    return engineers.filter((e) => {
      if (staffFilter === 'staff') return !e.isSubcontractor;
      if (staffFilter === 'subs') return e.isSubcontractor;
      return true;
    });
  }, [engineers, staffFilter]);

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

  async function submitBooking(e: React.FormEvent) {
    e.preventDefault();
    if (!bookJob || bookEngIds.length === 0) return;
    setSaving(true);
    setBanner(null);
    try {
      await api(`/jobs/${bookJob.id}/visits`, {
        method: 'POST',
        body: JSON.stringify({
          engineerIds: bookEngIds,
          date: bookDate,
          startTime: bookStart,
          endTime: bookEnd,
          isReturn: bookReturn,
        }),
      });
      setBookJob(null);
      setBookEngIds([]);
      setBanner({ type: 'ok', text: `Booked visit for Job #${bookJob.jobNumber}` });
      await load();
    } catch (err) {
      setBanner({ type: 'err', text: err instanceof Error ? err.message : 'Booking failed' });
    } finally {
      setSaving(false);
    }
  }

  return (
    <Layout title="Schedule">
      <div className="space-y-5">
        {banner && <AlertBanner type={banner.type} text={banner.text} />}

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-lg bg-white border border-[var(--line)] p-0.5 text-xs">
              <button
                type="button"
                onClick={() => setViewMode('day')}
                className={`px-3 py-1 rounded-md font-semibold ${
                  viewMode === 'day' ? 'bg-[var(--limeSoft)] text-[var(--limeInk)]' : 'text-[var(--muted)]'
                }`}
              >
                Day
              </button>
              <button
                type="button"
                onClick={() => setViewMode('week')}
                className={`px-3 py-1 rounded-md font-semibold ${
                  viewMode === 'week' ? 'bg-[var(--limeSoft)] text-[var(--limeInk)]' : 'text-[var(--muted)]'
                }`}
              >
                Week
              </button>
            </div>

            <Button variant="secondary" onClick={() => shiftDate(viewMode === 'day' ? -1 : -7)}>
              <ChevronLeft className="w-4 h-4" />
            </Button>
            <Button variant="secondary" onClick={() => setAnchorDate(new Date())}>
              <Calendar className="w-3.5 h-3.5" />
              <span>Today</span>
            </Button>
            <Button variant="secondary" onClick={() => shiftDate(viewMode === 'day' ? 1 : 7)}>
              <ChevronRight className="w-4 h-4" />
            </Button>
          </div>

          <div className="flex items-center gap-2">
            {(['all', 'staff', 'subs'] as const).map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => setStaffFilter(f)}
                className={`px-3 py-1.5 rounded-full text-xs font-semibold border capitalize ${
                  staffFilter === f
                    ? 'bg-[var(--limeSoft)] border-[var(--lime)] text-[var(--limeInk)]'
                    : 'bg-white border-[var(--line)] text-[var(--ink)]'
                }`}
              >
                {f === 'subs' ? 'Subcontractors' : f}
              </button>
            ))}
          </div>
        </div>

        <div className="bg-white rounded-xl border border-[var(--line)] overflow-x-auto">
          {loading ? (
            <div className="p-8 text-center text-xs text-[var(--muted)]">Loading diary...</div>
          ) : (
            <table className="w-full text-left text-xs min-w-[820px]">
              <thead className="bg-[var(--soft)] border-b border-[var(--line2)] text-[var(--muted)]">
                <tr>
                  <th className="px-3 py-2.5 w-48 font-semibold">Engineer</th>
                  {days.map((d) => (
                    <th key={d.iso} className="px-2.5 py-2.5 font-semibold">
                      {d.label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--line2)]">
                {visibleEngineers.map((eng) => (
                  <tr key={eng.id} className="align-top">
                    <td className="px-3 py-3 border-r border-[var(--line2)]">
                      <div className="flex items-center gap-2">
                        <Avatar initials={eng.code} color={eng.avatarColor} />
                        <div>
                          <div className="font-semibold text-[var(--head)]">{eng.name}</div>
                          <div className="text-[11px] text-[var(--muted)]">
                            {eng.isSubcontractor ? 'Subcontractor' : eng.trade || 'Engineer'}
                          </div>
                        </div>
                      </div>
                    </td>
                    {days.map((d) => {
                      const dayVisits = visits.filter((v) => v.engineerId === eng.id && v.date === d.iso);
                      const abs = eng.absences.filter((a) => a.date === d.iso);
                      const hasClash = dayVisits.some((a, i) =>
                        dayVisits.some(
                          (b, j) =>
                            i !== j &&
                            timeMins(a.startTime) < timeMins(b.endTime) &&
                            timeMins(b.startTime) < timeMins(a.endTime),
                        ),
                      );
                      return (
                        <td key={d.iso} className="px-2 py-2 border-r border-[var(--line2)] space-y-1.5 min-w-[140px]">
                          {abs.map((a) => (
                            <div
                              key={a.id}
                              className="px-2 py-1 rounded bg-[var(--amberSoft)] text-[var(--amberInk)] text-[10px] font-semibold"
                            >
                              {a.type}
                              {a.note ? ` · ${a.note}` : ''}
                            </div>
                          ))}
                          {hasClash && (
                            <div className="flex items-center gap-1 px-1.5 py-0.5 rounded bg-[var(--redSoft)] text-[var(--redInk)] text-[10px] font-bold">
                              <AlertTriangle className="w-3 h-3" /> Time clash
                            </div>
                          )}
                          {dayVisits.map((v) => (
                            <Link
                              key={v.id}
                              to={`/jobs/${v.job.jobNumber}`}
                              className="block p-2 rounded-lg bg-[var(--soft)] hover:bg-[var(--limeSoft)] border border-[var(--line2)] transition-colors"
                            >
                              <div className="flex items-center justify-between gap-1 text-[10px] font-bold text-[var(--head)]">
                                <span>
                                  {v.startTime}–{v.endTime}
                                </span>
                                <span className="text-[var(--limeInk)]">{v.outcome}</span>
                              </div>
                              <div className="font-semibold text-[var(--head)] truncate mt-0.5">
                                #{v.job.jobNumber} {v.job.name}
                              </div>
                              <div className="text-[10px] text-[var(--muted)] truncate">
                                {v.job.client.name} · {v.job.site.name}
                              </div>
                            </Link>
                          ))}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        <section className="bg-white rounded-xl border border-[var(--line)] p-4 space-y-3">
          <h3 className="text-sm font-bold text-[var(--head)]">
            Jobs awaiting visit booking ({unscheduled.length})
          </h3>
          {unscheduled.length === 0 ? (
            <EmptyState message="All active jobs have visits booked" />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
              {unscheduled.map((j) => (
                <div
                  key={j.id}
                  className="p-3 rounded-xl border border-[var(--line2)] bg-[var(--soft)] flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <Link to={`/jobs/${j.jobNumber}`} className="text-xs font-bold text-[var(--head)] hover:underline">
                        #{j.jobNumber}
                      </Link>
                      <StatusBadge status={j.status} />
                    </div>
                    <div className="text-xs font-semibold text-[var(--head)] truncate mt-0.5">{j.name}</div>
                    <div className="text-[11px] text-[var(--muted)] truncate">
                      {j.client.name} · {j.site.name}
                    </div>
                  </div>
                  <Button
                    onClick={() => {
                      setBookJob(j);
                      setBookDate(toISODate(anchorDate));
                      setBookEngIds(j.assignments.map((a) => a.engineerId));
                    }}
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Book</span>
                  </Button>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      <Modal
        open={Boolean(bookJob)}
        title={bookJob ? `Book Visit · Job #${bookJob.jobNumber}` : ''}
        onClose={() => setBookJob(null)}
      >
        <form onSubmit={submitBooking} className="space-y-3 text-xs">
          <div className="grid grid-cols-3 gap-2">
            <div>
              <label className="block font-semibold text-[var(--head)] mb-1">Date</label>
              <input
                type="date"
                required
                value={bookDate}
                onChange={(e) => setBookDate(e.target.value)}
                className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--line)]"
              />
            </div>
            <div>
              <label className="block font-semibold text-[var(--head)] mb-1">Start</label>
              <input
                type="time"
                required
                value={bookStart}
                onChange={(e) => setBookStart(e.target.value)}
                className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--line)]"
              />
            </div>
            <div>
              <label className="block font-semibold text-[var(--head)] mb-1">End</label>
              <input
                type="time"
                required
                value={bookEnd}
                onChange={(e) => setBookEnd(e.target.value)}
                className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--line)]"
              />
            </div>
          </div>
          <div>
            <label className="block font-semibold text-[var(--head)] mb-1">Engineers</label>
            <div className="flex flex-wrap gap-1.5">
              {engineers.map((eng) => {
                const active = bookEngIds.includes(eng.id);
                return (
                  <button
                    key={eng.id}
                    type="button"
                    onClick={() =>
                      setBookEngIds((prev) =>
                        prev.includes(eng.id) ? prev.filter((x) => x !== eng.id) : [...prev, eng.id],
                      )
                    }
                    className={`px-2.5 py-1 rounded-lg border font-medium ${
                      active
                        ? 'bg-[var(--limeSoft)] border-[var(--lime)] text-[var(--limeInk)]'
                        : 'bg-white border-[var(--line)] text-[var(--ink)]'
                    }`}
                  >
                    {eng.code} · {eng.name}
                  </button>
                );
              })}
            </div>
          </div>
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={bookReturn}
              onChange={(e) => setBookReturn(e.target.checked)}
              className="accent-[var(--lime)]"
            />
            Return visit
          </label>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setBookJob(null)}>
              Cancel
            </Button>
            <Button type="submit" disabled={saving || bookEngIds.length === 0}>
              {saving ? 'Booking...' : 'Confirm Visit'}
            </Button>
          </div>
        </form>
      </Modal>
    </Layout>
  );
}
