import { useMemo, useState } from 'react';
import { WorkspaceTopbar } from '../../components/layout/WorkspaceTopbar';
import { EmptyState } from '../../components/ui/EmptyState';
import { openLegacyJob, openLegacyNewJob } from '../../services/backendHydrator';
import { formatShortDate } from '../../services/formatters';
import { useWorkspace } from '../../store/workspaceStore';

interface ScheduledVisitChip {
  id: string;
  jobNo: number;
  title: string;
  client: string;
  start: string;
  end: string;
  outcome: string;
}

function toYmdLocal(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function SchedulePage() {
  const { data } = useWorkspace();
  const [weekOffset, setWeekOffset] = useState(0);
  const [baseMondayMs] = useState(() => {
    const d = new Date();
    const offset = (d.getDay() + 6) % 7;
    d.setHours(0, 0, 0, 0);
    d.setDate(d.getDate() - offset);
    return d.getTime();
  });

  const weekDays = useMemo(() => {
    const startMs = baseMondayMs + weekOffset * 7 * 86_400_000;
    return Array.from({ length: 7 }, (_, i) => {
      const date = new Date(startMs + i * 86_400_000);
      return {
        ymd: toYmdLocal(date),
        label: date.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' }),
      };
    });
  }, [baseMondayMs, weekOffset]);

  const { engineersList, visitsByCell } = useMemo(() => {
    const engineers = Object.entries(data?.engineers || {})
      .map(([code, info]) => ({ code, ...info }))
      .sort((a, b) => Number(a.sub) - Number(b.sub) || a.name.localeCompare(b.name));

    const jobById = new Map<number, { no: number; name?: string; cat?: string; cl?: string }>();
    (data?.jobs || []).forEach((j) => {
      if (j.id != null) jobById.set(j.id, j);
    });

    const cellMap = new Map<string, ScheduledVisitChip[]>();
    (data?.visits || []).forEach(({ jobId, visit }, idx) => {
      if (!visit?.eng) return;
      const dt = visit.date instanceof Date ? visit.date : visit.date ? new Date(visit.date) : null;
      if (!dt || Number.isNaN(dt.getTime())) return;
      const cellKey = `${visit.eng}|${toYmdLocal(dt)}`;
      const job = jobById.get(jobId);
      const list = cellMap.get(cellKey) || [];
      list.push({
        id: String(visit.id ?? idx),
        jobNo: Number(job?.no) || 0,
        title: job?.name || job?.cat || 'Visit',
        client: job?.cl || 'Unknown',
        start: visit.start || '09:00',
        end: visit.end || '11:00',
        outcome: visit.outcome || 'Booked',
      });
      cellMap.set(cellKey, list);
    });

    return { engineersList: engineers, visitsByCell: cellMap };
  }, [data]);

  const weekRangeLabel = `${formatShortDate(new Date(baseMondayMs + weekOffset * 7 * 86_400_000))} – ${formatShortDate(new Date(baseMondayMs + (weekOffset * 7 + 6) * 86_400_000))}`;

  return (
    <>
      <WorkspaceTopbar
        title="Schedule"
        actions={
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <button type="button" className="btn sm" onClick={() => setWeekOffset((w) => w - 1)}>
              ‹ Prev
            </button>
            <button type="button" className="btn sm" onClick={() => setWeekOffset(0)}>
              Today
            </button>
            <button type="button" className="btn sm" onClick={() => setWeekOffset((w) => w + 1)}>
              Next ›
            </button>
            <span className="muted sm num" style={{ padding: '0 4px' }}>
              {weekRangeLabel}
            </span>
            <button type="button" className="btn go" onClick={() => openLegacyNewJob()}>
              <svg className="ico" viewBox="0 0 24 24" aria-hidden="true">
                <path d="M12 5v14M5 12h14" />
              </svg>
              <span>New job</span>
            </button>
          </div>
        }
      />

      <section className="card rcl" style={{ padding: '16px 20px' }}>
        {engineersList.length === 0 ? (
          <EmptyState title="No engineers loaded" description="Syncing engineers and visits from IonFM API." />
        ) : (
          <div className="tw">
            <table className="rct">
              <thead>
                <tr>
                  <th style={{ width: '16%' }}>Engineer</th>
                  {weekDays.map((day) => (
                    <th key={day.ymd} style={{ width: '12%' }}>
                      {day.label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {engineersList.map((eng) => (
                  <tr key={eng.code}>
                    <td>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
                        <span
                          className={`av sm${eng.sub ? ' subav' : ''}`}
                          style={{ background: eng.c || '#4E7A1C' }}
                        >
                          {eng.code}
                        </span>
                        <b>{eng.name}</b>
                      </span>
                    </td>
                    {weekDays.map((day) => {
                      const visits = visitsByCell.get(`${eng.code}|${day.ymd}`) || [];
                      return (
                        <td key={day.ymd} style={{ verticalAlign: 'top' }}>
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                            {visits.map((v) => (
                              <button
                                key={v.id}
                                type="button"
                                onClick={() => {
                                  if (v.jobNo > 0) openLegacyJob(v.jobNo);
                                }}
                                style={{
                                  textAlign: 'left',
                                  padding: '6px 8px',
                                  borderRadius: '10px',
                                  border: '1px solid var(--limeLine)',
                                  background: 'var(--limeSoft)',
                                  color: 'var(--head)',
                                  fontSize: '12px',
                                  cursor: 'pointer',
                                }}
                              >
                                <div className="num" style={{ fontWeight: 700 }}>
                                  {v.start}–{v.end} · #{v.jobNo}
                                </div>
                                <div style={{ fontWeight: 600 }}>{v.client}</div>
                                <div className="muted" style={{ fontSize: '11px' }}>
                                  {v.title}
                                </div>
                              </button>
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
        )}
      </section>
    </>
  );
}
