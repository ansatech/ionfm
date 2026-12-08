import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { Topbar } from '../../components/layout/Topbar';
import { Icon } from '../../components/ui/Icon';
import { useToast } from '../../components/ui/toastContext';
import { useNow } from '../../hooks/useNow';
import { WorkspaceTabs } from '../jobs/job/WorkspaceTabs';
import { useEngineerOptions } from '../jobs/jobsApi';
import type { EngineerOption } from '../jobs/types';
import {
  DiaryActionsProvider,
  DiaryGrid,
  EngineerColumns,
  WeekBoard,
  type DiaryActions,
  type DiaryColumn,
} from './DiaryParts';
import { useMoveVisit, useRemoveAbsence, useSchedule, type ScheduleVisit, type VisitMove } from './scheduleApi';
import {
  absenceLabel,
  absenceSpan,
  addDays,
  clashIds,
  clashPairs,
  dayLabel,
  isFullDay,
  rangeLabel,
  toHm,
  toMin,
  weekOf,
  ymd,
} from './scheduleMath';
import { TimeOffModal, type TimeOffStart } from './TimeOffModal';

/** One engineer or everyone, over a day or a week (the prototype's four schedule views). */
type Who = 'one' | 'all';
type Period = 'day' | 'week';

function Avatar({ e }: { e: EngineerOption }) {
  return (
    <span className={e.isSubcontractor ? 'av sm subav' : 'av sm'} style={{ background: e.avatarColor }}>
      {e.code}
    </span>
  );
}

/** The schedule diary: one engineer's week or day, or every engineer's day or week. */
export function SchedulePage() {
  const today = ymd(useNow(60_000));
  const [params, setParams] = useSearchParams();
  const [showClash, setShowClash] = useState(false);
  const [ignored, setIgnored] = useState<string | null>(null);
  const [held, setHeld] = useState<DiaryActions['dragging']>(null);
  const [timeOff, setTimeOff] = useState<TimeOffStart | null>(null);
  const hoverTimer = useRef<{ id: number; t: number } | null>(null);
  const toast = useToast();

  const who: Who = params.get('who') === 'all' ? 'all' : 'one';
  const period: Period = params.get('period') === 'day' ? 'day' : 'week';
  const day = /^\d{4}-\d{2}-\d{2}$/.test(params.get('day') ?? '') ? params.get('day')! : today;
  const subs = params.get('subs') === '1';
  const set = (patch: Record<string, string | null>) => {
    const next = new URLSearchParams(params);
    for (const [k, v] of Object.entries(patch)) {
      if (v === null) next.delete(k);
      else next.set(k, v);
    }
    setParams(next, { replace: true });
  };

  const engineersQ = useEngineerOptions();
  const engineers = (engineersQ.data ?? []).filter((e) => e.isActive);
  const engId = Number(params.get('eng')) || engineers.find((e) => !e.isSubcontractor)?.id || engineers[0]?.id || 0;
  const eng = engineers.find((e) => e.id === engId);

  const days = weekOf(day);
  const schedule = useSchedule(days[0], days[6]);
  const moveVisit = useMoveVisit(days[0], days[6]);
  const removeAbsence = useRemoveAbsence();
  const visits = schedule.data?.visits ?? [];
  const absences = schedule.data?.absences ?? [];

  const team = who === 'all';
  const range = period === 'week' ? days : [day];
  const shown = visits.filter((v) => range.includes(v.date) && (team || v.engineerId === engId));
  const pairs = clashPairs(visits, shown);
  const clash = clashIds(pairs);
  const sig = pairs.map(([a, b]) => `${a.id}-${b.id}`).join();
  const clashOpen = pairs.length > 0 && showClash && ignored !== sig;
  const nameOf = (id: number) => engineers.find((e) => e.id === id)?.name ?? 'Unknown engineer';
  const teamRows = engineers.filter((e) => !e.isSubcontractor || subs);

  const pick = (id: number) => set({ eng: String(id), who: null });
  const move = (n: number) => set({ day: addDays(day, n * (period === 'week' ? 7 : 1)) });
  const jobText = (v: ScheduleVisit) =>
    `${v.startTime} to ${v.endTime}: ${v.job.jobNumber} ${v.job.name}, ${v.job.client.name}`;

  const weekNote = (e: EngineerOption) => {
    const n = visits.filter((v) => v.engineerId === e.id && days.includes(v.date)).length;
    const off = new Set(absences.filter((a) => a.engineerId === e.id && days.includes(a.date)).map((a) => a.date)).size;
    return `${n} this week${off ? `, ${off} off` : ''}`;
  };

  // A drag whose tile left the page (its engineer's diary was swapped out) never gets dragend.
  useEffect(() => {
    if (!held) return;
    const clear = () => window.setTimeout(() => setHeld(null), 0);
    window.addEventListener('dragend', clear, true);
    window.addEventListener('drop', clear, true);
    window.addEventListener('pointerdown', clear, true);
    return () => {
      window.removeEventListener('dragend', clear, true);
      window.removeEventListener('drop', clear, true);
      window.removeEventListener('pointerdown', clear, true);
    };
  }, [held]);

  const offAt = (engineerId: number, date: string, start: string, end: string) =>
    absences.find((a) => {
      const s = absenceSpan(a);
      return (
        a.engineerId === engineerId && a.date === date && toMin(start) < toMin(s.end) && toMin(s.start) < toMin(end)
      );
    });

  const dropAt = (engineerId: number, date: string, startMins: number | null) => {
    const v = held?.v;
    setHeld(null);
    if (!v) return;
    const dur = toMin(v.endTime) - toMin(v.startTime);
    const startTime = startMins === null ? v.startTime : toHm(startMins);
    const endTime = startMins === null ? v.endTime : toHm(startMins + dur);
    const patch: VisitMove = {
      ...(engineerId !== v.engineerId ? { engineerId } : {}),
      ...(date !== v.date ? { date } : {}),
      ...(startTime !== v.startTime ? { startTime } : {}),
      ...(endTime !== v.endTime ? { endTime } : {}),
    };
    if (!Object.keys(patch).length) return;
    const off = offAt(engineerId, date, startTime, endTime);
    if (off) {
      const when = isFullDay(off) ? 'all day' : `${absenceSpan(off).start} to ${absenceSpan(off).end}`;
      toast(`${nameOf(engineerId)} is off then (${absenceLabel(off)}, ${when}). Remove the time off first`, {
        warn: true,
      });
      return;
    }
    moveVisit.mutate(
      { visit: v, patch },
      {
        onSuccess: () =>
          toast(
            `Job ${v.job.jobNumber} moved to ${engineerId !== v.engineerId ? `${nameOf(engineerId)}, ` : ''}${dayLabel(date)}, ${startTime} to ${endTime}`,
          ),
        onError: (e) => toast(`Couldn't move the visit: ${e.message}`, { warn: true }),
      },
    );
  };

  const actions: DiaryActions = {
    canDrag: (v) => v.outcome === 'Booked' && !moveVisit.isPending,
    dragging: held,
    startDrag: (v, grabPx) => setHeld({ v, grabPx }),
    endDrag: () => setHeld(null),
    dropAt,
    removeAbsence: (a) => {
      const when = isFullDay(a) ? '' : ` (${absenceSpan(a).start} to ${absenceSpan(a).end})`;
      if (
        !window.confirm(
          `Remove ${nameOf(a.engineerId)}'s ${absenceLabel(a).toLowerCase()} on ${dayLabel(a.date)}${when}?`,
        )
      )
        return;
      removeAbsence.mutate(a, {
        onSuccess: () => toast(`${absenceLabel(a)} removed`),
        onError: (e) => toast(`Couldn't remove the time off: ${e.message}`, { warn: true }),
      });
    },
    addTimeOff: (engineerId, date, mins) =>
      setTimeOff({ engineerId, date, start: mins === null ? null : toHm(Math.min(mins, 22 * 60)) }),
    // Hold a dragged visit over a name on the left to open that engineer's diary, then drop.
    hoverEngineer: (id) => {
      if (id === null || hoverTimer.current?.id !== id) {
        if (hoverTimer.current) window.clearTimeout(hoverTimer.current.t);
        hoverTimer.current = null;
      }
      if (id === null || hoverTimer.current || (!team && id === engId)) return;
      hoverTimer.current = {
        id,
        t: window.setTimeout(() => {
          hoverTimer.current = null;
          set({ eng: String(id), who: null });
        }, 600),
      };
    },
  };

  let body;
  if (!engineers.length) {
    body = <p className="muted spmsg">{engineersQ.isPending ? 'Loading engineers…' : 'No active engineers.'}</p>;
  } else if (team && period === 'week') {
    body = (
      <WeekBoard
        engineers={teamRows}
        days={days}
        today={today}
        visits={visits}
        absences={absences}
        clash={clash}
        onPick={(id) => set({ eng: String(id), who: null, period: null })}
      />
    );
  } else {
    let cols: DiaryColumn[];
    if (team) {
      cols = teamRows.map((e) => ({
        key: `${e.id}|${day}`,
        engineerId: e.id,
        date: day,
        head: (
          <>
            <Avatar e={e} />
            <span className="phn" title={e.name}>
              {e.name}
            </span>
          </>
        ),
      }));
    } else if (period === 'day') {
      cols = [{ key: `${engId}|${day}`, engineerId: engId, date: day, today: day === today }];
    } else {
      cols = days.map((d) => ({
        key: `${engId}|${d}`,
        engineerId: engId,
        date: d,
        head: dayLabel(d),
        today: d === today,
      }));
    }
    body = (
      <DiaryGrid cols={cols} visits={visits} absences={absences} clash={clash} noHead={!team && period === 'day'} />
    );
  }

  return (
    <>
      <WorkspaceTabs />
      <Topbar title="Schedule" />
      <DiaryActionsProvider value={actions}>
        <section className="card spage">
          <div className="sbb">
            <div className="sbl">
              <EngineerColumns engineers={engineers} selected={team ? null : engId} note={weekNote} onPick={pick} />
            </div>
            <div className="sbr">
              <div className={team ? 'sbnav2 spnav2 team' : 'sbnav2 spnav2'}>
                <div className="spvw">
                  <div className="spv seg">
                    <button type="button" className={team ? undefined : 'on'} onClick={() => set({ who: null })}>
                      {team || !eng ? (
                        <>
                          <Icon name="user" />
                          One engineer
                        </>
                      ) : (
                        <>
                          <Avatar e={eng} />
                          {eng.name}&rsquo;s diary
                        </>
                      )}
                    </button>
                    <button type="button" className={team ? 'on allb' : 'allb'} onClick={() => set({ who: 'all' })}>
                      <Icon name="users" />
                      All engineers
                    </button>
                  </div>
                  {team && (
                    <label className={subs ? 'ecv spsubs on' : 'ecv spsubs'}>
                      <input
                        type="checkbox"
                        checked={subs}
                        onChange={(e) => set({ subs: e.target.checked ? '1' : null })}
                      />
                      <span className="bx">
                        <Icon name="check" />
                      </span>
                      Sub-contractors
                    </label>
                  )}
                </div>
                <div className="wkn">
                  <button type="button" className="iconb" aria-label="Previous" onClick={() => move(-1)}>
                    <Icon name="left" />
                  </button>
                  <b>{rangeLabel(range)}</b>
                  <button type="button" className="iconb" aria-label="Next" onClick={() => move(1)}>
                    <Icon name="right" />
                  </button>
                  {!range.includes(today) && (
                    <button type="button" className="linkb sptoday" onClick={() => set({ day: null })}>
                      Today
                    </button>
                  )}
                </div>
                <div className="spnr">
                  {pairs.length > 0 && (
                    <button
                      type="button"
                      className="spclash"
                      onClick={() => {
                        setShowClash(!clashOpen);
                        setIgnored(null);
                      }}
                      aria-expanded={clashOpen}
                    >
                      <Icon name="alert" />
                      {pairs.length === 1 ? '1 clash' : `${pairs.length} clashes`}
                    </button>
                  )}
                  <button
                    type="button"
                    className="btn sm sptoff"
                    onClick={() =>
                      setTimeOff({
                        engineerId: engId,
                        date: period === 'day' ? day : range.includes(today) ? today : range[0],
                        start: null,
                      })
                    }
                    disabled={!engineers.length}
                  >
                    <Icon name="plus" />
                    Time off
                  </button>
                  <div className="seg spper">
                    <button
                      type="button"
                      className={period === 'day' ? 'on' : undefined}
                      onClick={() => set({ period: 'day' })}
                    >
                      Day
                    </button>
                    <button
                      type="button"
                      className={period === 'week' ? 'on' : undefined}
                      onClick={() => set({ period: null })}
                    >
                      Week
                    </button>
                  </div>
                </div>
              </div>
              {clashOpen && (
                <div className="clashw spcw">
                  <div className="clash">
                    <div className="clh">
                      <Icon name="alert" />
                      <b>{pairs.length === 1 ? '1 clash' : `${pairs.length} clashes`} with other visits</b>
                      <button
                        type="button"
                        className="btn sm"
                        onClick={() => {
                          setIgnored(sig);
                          setShowClash(false);
                        }}
                      >
                        Ignore
                      </button>
                    </div>
                    {pairs.map(([x, y]) => (
                      <div className="cli" key={`${x.id}-${y.id}`}>
                        <span className="clw">
                          {nameOf(x.engineerId)}, {dayLabel(x.date)}
                        </span>
                        {[x, y].map((v) => (
                          <Link
                            key={v.id}
                            className="clj clb"
                            to={`/jobs/${v.job.jobNumber}`}
                            title={`Open job ${v.job.jobNumber}`}
                          >
                            {jobText(v)}
                          </Link>
                        ))}
                        <button
                          type="button"
                          className="linkb clgo"
                          onClick={() => {
                            set({ eng: String(x.engineerId), who: null, period: null, day: x.date });
                            setShowClash(false);
                          }}
                        >
                          Show in diary
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
              {schedule.isError && (
                <p className="spmsg err">Couldn&rsquo;t load the schedule: {schedule.error.message}</p>
              )}
              {body}
            </div>
          </div>
        </section>
      </DiaryActionsProvider>
      {timeOff && (
        <TimeOffModal start={timeOff} engineers={engineers} visits={visits} onClose={() => setTimeOff(null)} />
      )}
    </>
  );
}
