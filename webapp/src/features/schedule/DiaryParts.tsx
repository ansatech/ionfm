import { Fragment, type CSSProperties, type ReactNode } from 'react';
import { useNavigate } from 'react-router';
import { Icon } from '../../components/ui/Icon';
import { JOB_TYPES, STATUS_BY_KEY, SUB_STATUS } from '../jobs/jobMeta';
import type { EngineerOption } from '../jobs/types';
import type { ScheduleAbsence, ScheduleVisit } from './scheduleApi';
import {
  ABSENCE,
  DAY_MINS,
  OPEN_AT_MINS,
  ROW_H,
  absenceLabel,
  absenceSpan,
  dayLabel,
  isFullDay,
  isWeekend,
  lanes,
  toHm,
  toMin,
} from './scheduleMath';

/** The small status pill on a visit (the prototype's stPillSm); a sub-status wins. */
function StatusPill({ v }: { v: ScheduleVisit }) {
  const sub = v.job.subStatus ? SUB_STATUS[v.job.subStatus] : undefined;
  const st = STATUS_BY_KEY[v.job.status];
  const c = sub ?? { a: st?.label ?? v.job.status, c: st?.c, bg: st?.bg, ink: st?.ink };
  return (
    <span className="dtst" style={{ background: c.bg, color: c.ink }}>
      <i style={{ background: c.c }} />
      {c.a}
    </span>
  );
}

const typeCls = (v: ScheduleVisit) => (v.job.type === 'QUOTE' ? 'quote' : JOB_TYPES[v.job.type].cls);
const typeLabel = (v: ScheduleVisit) =>
  v.job.type === 'QUOTE' ? `Quote · Job ${v.job.jobNumber}` : `${JOB_TYPES[v.job.type].label} · Job ${v.job.jobNumber}`;

const tipFor = (v: ScheduleVisit) =>
  [
    `Job ${v.job.jobNumber}: ${v.job.name}`,
    `${v.job.client.name}, ${v.job.site.name}${v.job.site.postcode ? `, ${v.job.site.postcode}` : ''}`,
    `${v.startTime} to ${v.endTime}${v.outcome !== 'Booked' ? `, ${v.outcome}` : ''}${v.isReturn ? ', return visit' : ''}`,
    'Click to open the job',
  ].join('\n');

/** A visit that opens its job on click or Enter. */
function VisitTile({
  v,
  className,
  style,
  children,
}: {
  v: ScheduleVisit;
  className: string;
  style?: CSSProperties;
  children: ReactNode;
}) {
  const navigate = useNavigate();
  const open = () => navigate(`/jobs/${v.job.jobNumber}`);
  return (
    <div
      className={className}
      style={style}
      title={tipFor(v)}
      role="link"
      tabIndex={0}
      data-visit={v.id}
      onClick={open}
      onKeyDown={(e) => {
        if (e.key === 'Enter') open();
      }}
    >
      {children}
    </div>
  );
}

function AbsenceBlock({ a }: { a: ScheduleAbsence }) {
  const t = ABSENCE[a.type];
  const { start, end } = absenceSpan(a);
  const top = (toMin(start) / 30) * ROW_H;
  const h = ((toMin(end) - toMin(start)) / 30) * ROW_H;
  return (
    <div
      className="abk"
      style={{ top: top + 1, height: h - 2, '--ac': t.c, '--abg': t.bg, '--ain': t.ink } as CSSProperties}
    >
      <div className="abl">
        <b>{absenceLabel(a)}</b>
        <small>{isFullDay(a) ? 'All day' : `${start} to ${end}`}</small>
        {a.note && a.type !== 'CUSTOM' && <em>{a.note}</em>}
      </div>
    </div>
  );
}

export type DiaryColumn = {
  key: string;
  head?: ReactNode;
  engineerId: number;
  date: string;
  /** Highlight as today (day columns of one engineer's week). */
  today?: boolean;
};

const HOURS = Array.from({ length: DAY_MINS / 30 }, (_, i) => i * 30);

/** Opens the diary at 07:00 the first time it is shown. */
const openAtMorning = (el: HTMLDivElement | null) => {
  if (el && !el.dataset.opened) {
    el.dataset.opened = '1';
    el.scrollTop = (OPEN_AT_MINS / 30) * ROW_H - 4;
  }
};

/** Time grid with one column per engineer or per day (the prototype's spGrid and spTile). */
export function DiaryGrid({
  cols,
  visits,
  absences,
  clash,
  noHead,
}: {
  cols: DiaryColumn[];
  visits: ScheduleVisit[];
  absences: ScheduleAbsence[];
  clash: Set<number>;
  noHead?: boolean;
}) {
  const cw = cols.length === 1 ? 0 : 190;
  const grid: CSSProperties = {
    gridTemplateColumns: `52px repeat(${cols.length},minmax(${cw}px,1fr))`,
    ...(cw ? { minWidth: 52 + cols.length * cw } : {}),
  };
  return (
    <div className="diary">
      <div className="dscroll" ref={openAtMorning}>
        {!noHead && (
          <div className="dhd stk" style={grid}>
            <div />
            {cols.map((c) => (
              <div key={c.key} className={c.today ? 'tday sphd' : 'sphd'}>
                <span className="sphn">{c.head}</span>
              </div>
            ))}
          </div>
        )}
        <div className="dgrid" style={grid}>
          <div className="dtimes">
            {HOURS.map((m) => (
              <div key={m} style={{ height: ROW_H }}>
                {m % 60 ? '' : toHm(m)}
              </div>
            ))}
          </div>
          {cols.map((c) => {
            const mine = visits.filter((v) => v.engineerId === c.engineerId && v.date === c.date);
            const off = absences.filter((a) => a.engineerId === c.engineerId && a.date === c.date);
            const cls = ['dcol', c.today && 'tday', isWeekend(c.date) && 'we'].filter(Boolean).join(' ');
            return (
              <div key={c.key} className={cls} style={{ height: HOURS.length * ROW_H }} data-col={c.key}>
                {off.map((a) => (
                  <AbsenceBlock key={a.id} a={a} />
                ))}
                {lanes(mine).map(({ v, lane, lanes: n }) => {
                  const top = (toMin(v.startTime) / 30) * ROW_H;
                  const h = Math.max(ROW_H, ((toMin(v.endTime) - toMin(v.startTime)) / 30) * ROW_H - 2);
                  const side: CSSProperties =
                    n > 1
                      ? {
                          left: `calc(3px + (100% - 6px)*${lane}/${n})`,
                          right: 'auto',
                          width: `calc((100% - 6px)/${n} - 2px)`,
                        }
                      : {};
                  return (
                    <VisitTile
                      key={v.id}
                      v={v}
                      className={['dt', 'open', typeCls(v), clash.has(v.id) && 'spcl'].filter(Boolean).join(' ')}
                      style={{ ...side, top: top + 1, height: h }}
                    >
                      <div className="dtr">
                        <b>
                          {v.startTime} to {v.endTime}
                        </b>
                        <StatusPill v={v} />
                      </div>
                      <span className={`dtty ${typeCls(v)}`}>{typeLabel(v)}</span>
                      <span className="dtn">{v.job.name}</span>
                      <span className="dts">{v.job.client.name}</span>
                      <span className="dts">{v.job.site.name}</span>
                      {v.job.site.postcode && <span className="dts">{v.job.site.postcode}</span>}
                    </VisitTile>
                  );
                })}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

/** Every engineer's week as a compact board (the prototype's spAllWeek). */
export function WeekBoard({
  engineers,
  days,
  today,
  visits,
  absences,
  clash,
  onPick,
}: {
  engineers: EngineerOption[];
  days: string[];
  today: string;
  visits: ScheduleVisit[];
  absences: ScheduleAbsence[];
  clash: Set<number>;
  onPick: (engineerId: number) => void;
}) {
  const dayCls = (base: string, d: string) =>
    [base, d === today && 'sptd', isWeekend(d) && 'we'].filter(Boolean).join(' ');
  const row = (e: EngineerOption) => (
    <Fragment key={e.id}>
      <button
        type="button"
        className="spwe"
        title={`Open ${e.name}'s diary`}
        onClick={() => onPick(e.id)}
        data-engineer={e.id}
      >
        <span className={e.isSubcontractor ? 'av sm subav' : 'av sm'} style={{ background: e.avatarColor }}>
          {e.code}
        </span>
        <b>{e.name}</b>
      </button>
      {days.map((d) => {
        const list = visits
          .filter((v) => v.engineerId === e.id && v.date === d)
          .sort((a, b) => a.startTime.localeCompare(b.startTime));
        const off = absences.filter((a) => a.engineerId === e.id && a.date === d);
        return (
          <div key={d} className={dayCls('spwc', d)}>
            {off.map((a) => {
              const t = ABSENCE[a.type];
              const { start, end } = absenceSpan(a);
              return (
                <div
                  key={a.id}
                  className="abchip"
                  style={{ '--ac': t.c, '--abg': t.bg, '--ain': t.ink } as CSSProperties}
                >
                  <b>{absenceLabel(a)}</b>
                  {!isFullDay(a) && (
                    <small>
                      {start} to {end}
                    </small>
                  )}
                </div>
              );
            })}
            {list.map((v) => (
              <VisitTile
                key={v.id}
                v={v}
                className={['dt', 'cmp', 'open', typeCls(v), clash.has(v.id) && 'spcl'].filter(Boolean).join(' ')}
              >
                <div className="dtr">
                  <b>{v.startTime}</b>
                  <StatusPill v={v} />
                </div>
                <span className={`dtty ${typeCls(v)}`}>{typeLabel(v)}</span>
                <span className="dts">{v.job.client.name}</span>
              </VisitTile>
            ))}
          </div>
        );
      })}
    </Fragment>
  );

  return (
    <div className="spwkw">
      <div className="spwk">
        <div className="spwh" />
        {days.map((d) => (
          <div key={d} className={dayCls('spwh', d)}>
            {dayLabel(d)}
          </div>
        ))}
        {engineers.map(row)}
      </div>
    </div>
  );
}

/** Left-hand engineer and subcontractor lists (the prototype's engCols). */
export function EngineerColumns({
  engineers,
  selected,
  note,
  onPick,
}: {
  engineers: EngineerOption[];
  selected: number | null;
  note: (e: EngineerOption) => string;
  onPick: (engineerId: number) => void;
}) {
  const col = (title: string, list: EngineerOption[]) => (
    <div className="sbbox ecol">
      <h4>{title}</h4>
      {list.map((e) => (
        <button
          key={e.id}
          type="button"
          className={selected === e.id ? 'engr ec on' : 'engr ec'}
          title={e.name}
          onClick={() => onPick(e.id)}
          aria-pressed={selected === e.id}
        >
          <span className={e.isSubcontractor ? 'av sm subav' : 'av sm'} style={{ background: e.avatarColor }}>
            {e.code}
          </span>
          <span className="grow">
            <b>{e.name}</b>
            <small>{note(e)}</small>
          </span>
          {selected === e.id && <Icon name="check" />}
        </button>
      ))}
    </div>
  );
  return (
    <>
      {col(
        'Engineers',
        engineers.filter((e) => !e.isSubcontractor),
      )}
      {col(
        'Sub-contractors',
        engineers.filter((e) => e.isSubcontractor),
      )}
    </>
  );
}
