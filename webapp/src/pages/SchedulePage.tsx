import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Calendar, ChevronLeft, ChevronRight } from 'lucide-react';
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

interface JobRow {
  id: number;
  jobNumber: number;
  name: string;
  category: string;
  status: JobStatus;
  scheduledAt?: string | null;
  client: { id: number; name: string };
  site: { id: number; name: string; postcode?: string | null };
  assignments: { engineerId: number; engineer: { id: number; code: string; name: string } }[];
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
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function SchedulePage() {
  const [weekStart, setWeekStart] = useState<Date>(() => getMonday(new Date()));
  const [engineers, setEngineers] = useState<EngineerRow[]>([]);
  const [jobs, setJobs] = useState<JobRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [banner, setBanner] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const [allocJob, setAllocJob] = useState<JobRow | null>(null);
  const [allocDate, setAllocDate] = useState('');
  const [allocEngIds, setAllocEngIds] = useState<number[]>([]);
  const [saving, setSaving] = useState(false);

  async function load() {
    setLoading(true);
    try {
      const [engRes, jobRes] = await Promise.all([
        api<EngineerRow[]>('/engineers'),
        api<{ items: JobRow[] }>('/jobs?status=ALL'),
      ]);
      setEngineers(engRes);
      setJobs(jobRes.items || []);
    } catch (err) {
      setBanner({ type: 'err', text: err instanceof Error ? err.message : 'Failed to load schedule' });
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  const days = useMemo(() => {
    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date(weekStart);
      d.setDate(weekStart.getDate() + i);
      return {
        iso: toISODate(d),
        label: d.toLocaleDateString('en-GB', { weekday: 'short', day: '2-digit', month: 'short' }),
      };
    });
  }, [weekStart]);

  const unscheduled = useMemo(
    () =>
      jobs.filter(
        (j) =>
          ['NEW', 'ALLOCATED', 'PROGRESS', 'PARTS'].includes(j.status) &&
          (!j.scheduledAt || j.assignments.length === 0),
      ),
    [jobs],
  );

  function openAllocate(job: JobRow, defaultDate?: string) {
    setAllocJob(job);
    setAllocDate(
      job.scheduledAt ? job.scheduledAt.slice(0, 10) : defaultDate || toISODate(new Date()),
    );
    setAllocEngIds(job.assignments.map((a) => a.engineerId));
  }

  function toggleEngineer(id: number) {
    setAllocEngIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  }

  async function saveAllocation(e: React.FormEvent) {
    e.preventDefault();
    if (!allocJob) return;
    setSaving(true);
    setBanner(null);
    try {
      await api(`/jobs/${allocJob.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          scheduledAt: allocDate ? `${allocDate}T09:00:00.000Z` : null,
          engineerIds: allocEngIds,
          ...(allocJob.status === 'NEW' && allocEngIds.length > 0 ? { status: 'ALLOCATED' } : {}),
        }),
      });
      setAllocJob(null);
      setBanner({ type: 'ok', text: `Scheduled #${allocJob.jobNumber}` });
      await load();
    } catch (err) {
      setBanner({ type: 'err', text: err instanceof Error ? err.message : 'Failed to schedule job' });
    } finally {
      setSaving(false);
    }
  }

  function shiftWeek(offsetDays: number) {
    setWeekStart((prev) => {
      const next = new Date(prev);
      next.setDate(prev.getDate() + offsetDays);
      return next;
    });
  }

  return (
    <Layout title="Schedule & Dispatch">
      <div className="space-y-4">
        {banner && <AlertBanner type={banner.type} text={banner.text} />}

        <div className="flex flex-wrap items-center justify-between gap-3 bg-white rounded-xl border border-[var(--line)] p-3">
          <div className="flex items-center gap-2">
            <Calendar className="w-4 h-4 text-[var(--limeDeep)]" />
            <span className="text-sm font-bold text-[var(--head)]">
              Week of {days[0]?.label} — {days[6]?.label}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="secondary" onClick={() => shiftWeek(-7)}>
              <ChevronLeft className="w-3.5 h-3.5" />
              <span>Prev</span>
            </Button>
            <Button variant="secondary" onClick={() => setWeekStart(getMonday(new Date()))}>
              This Week
            </Button>
            <Button variant="secondary" onClick={() => shiftWeek(7)}>
              <span>Next</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </Button>
          </div>
        </div>

        <div className="bg-white rounded-xl border border-[var(--line)] overflow-hidden">
          {loading ? (
            <div className="p-8 text-center text-xs text-[var(--muted)]">Loading diary...</div>
          ) : engineers.length === 0 ? (
            <EmptyState
              message="No engineers in database"
              sub="Add engineers on the Engineers page to populate the dispatch grid."
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse min-w-[920px]">
                <thead className="bg-[var(--soft)] border-b border-[var(--line2)] text-[11px] text-[var(--muted)] uppercase">
                  <tr>
                    <th className="px-3 py-2.5 w-48">Engineer</th>
                    {days.map((d) => (
                      <th key={d.iso} className="px-2.5 py-2.5 border-l border-[var(--line2)]">
                        {d.label}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--line2)]">
                  {engineers.map((eng) => (
                    <tr key={eng.id} className="align-top">
                      <td className="px-3 py-3 bg-[var(--soft)]/40">
                        <div className="flex items-center gap-2">
                          <Avatar initials={eng.code} color={eng.avatarColor} />
                          <div>
                            <div className="font-semibold text-[var(--head)]">{eng.name}</div>
                            <div className="text-[11px] text-[var(--muted)]">
                              {eng.trade || (eng.isSubcontractor ? 'Subcontractor' : 'Field Engineer')}
                            </div>
                          </div>
                        </div>
                      </td>
                      {days.map((d) => {
                        const dayAbsences = eng.absences.filter((a) => a.date === d.iso);
                        const dayJobs = jobs.filter(
                          (j) =>
                            j.scheduledAt?.slice(0, 10) === d.iso &&
                            j.assignments.some((a) => a.engineerId === eng.id),
                        );
                        return (
                          <td
                            key={d.iso}
                            className="px-2 py-2 border-l border-[var(--line2)] space-y-1.5 min-w-[115px]"
                          >
                            {dayAbsences.map((a) => (
                              <div
                                key={a.id}
                                className="px-2 py-1 rounded bg-[#FFF2DD] border border-[#F3D3A0] text-[#8A5208] text-[10px] font-semibold"
                              >
                                {a.type}
                                {a.note ? ` · ${a.note}` : ''}
                              </div>
                            ))}
                            {dayJobs.map((j) => (
                              <button
                                key={j.id}
                                type="button"
                                onClick={() => openAllocate(j)}
                                className="w-full text-left px-2 py-1.5 rounded-lg bg-[var(--limeSoft)] border border-[var(--limeLine)] hover:border-[var(--limeDeep)] transition-colors"
                              >
                                <div className="font-bold text-[var(--limeInk)] text-[11px]">
                                  #{j.jobNumber}
                                </div>
                                <div className="text-[11px] font-semibold text-[var(--head)] truncate">
                                  {j.name}
                                </div>
                                <div className="text-[10px] text-[var(--muted)] truncate">
                                  {j.site?.name}
                                </div>
                              </button>
                            ))}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="bg-white rounded-xl border border-[var(--line)] p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-[var(--head)]">
              Unscheduled / Unassigned Open Jobs ({unscheduled.length})
            </h2>
            <Link to="/jobs/new" className="text-xs font-semibold text-[var(--limeInk)] hover:underline">
              + New Job
            </Link>
          </div>
          {unscheduled.length === 0 ? (
            <div className="text-xs text-[var(--muted)]">All open jobs have a date and engineer assigned.</div>
          ) : (
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {unscheduled.map((j) => (
                <div
                  key={j.id}
                  className="p-3 rounded-lg border border-[var(--line)] bg-[var(--soft)]/40 flex items-start justify-between gap-2"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <Link
                        to={`/jobs/${j.id}`}
                        className="text-xs font-bold text-[var(--limeInk)] hover:underline"
                      >
                        #{j.jobNumber}
                      </Link>
                      <StatusBadge status={j.status} />
                    </div>
                    <div className="text-xs font-semibold text-[var(--head)] truncate mt-1">{j.name}</div>
                    <div className="text-[11px] text-[var(--muted)] truncate">
                      {j.client?.name} · {j.site?.name}
                    </div>
                  </div>
                  <Button variant="secondary" onClick={() => openAllocate(j)}>
                    Schedule
                  </Button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <Modal
        open={Boolean(allocJob)}
        title={allocJob ? `Schedule Job #${allocJob.jobNumber}` : 'Schedule Job'}
        onClose={() => setAllocJob(null)}
      >
        <form onSubmit={saveAllocation} className="space-y-3 text-xs">
          <div>
            <div className="font-semibold text-[var(--head)]">{allocJob?.name}</div>
            <div className="text-[11px] text-[var(--muted)]">
              {allocJob?.client?.name} · {allocJob?.site?.name}
            </div>
          </div>
          <div>
            <label className="block font-semibold text-[var(--head)] mb-1">Scheduled Date</label>
            <input
              type="date"
              value={allocDate}
              onChange={(e) => setAllocDate(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-[var(--line)]"
            />
          </div>
          <div>
            <label className="block font-semibold text-[var(--head)] mb-1">Assign Engineers</label>
            <div className="max-h-44 overflow-y-auto border border-[var(--line)] rounded-lg divide-y divide-[var(--line2)]">
              {engineers.map((eng) => (
                <label
                  key={eng.id}
                  className="flex items-center gap-2.5 px-3 py-2 cursor-pointer hover:bg-[var(--soft)]"
                >
                  <input
                    type="checkbox"
                    checked={allocEngIds.includes(eng.id)}
                    onChange={() => toggleEngineer(eng.id)}
                  />
                  <span className="font-semibold text-[var(--head)]">{eng.code}</span>
                  <span className="text-[var(--ink)]">{eng.name}</span>
                </label>
              ))}
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setAllocJob(null)}>
              Cancel
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? 'Saving...' : 'Save Schedule'}
            </Button>
          </div>
        </form>
      </Modal>
    </Layout>
  );
}
