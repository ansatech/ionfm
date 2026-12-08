import {
  createContext,
  Fragment,
  useContext,
  useState,
  type CSSProperties,
  type DragEvent,
  type ReactNode,
} from 'react';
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

/** What the diary can do; supplied by the page. */
export type DiaryActions = {
  /** Booked visits can be dragged; ones under way or finished stay put. */
  canDrag: (v: ScheduleVisit) => boolean;
  /** The visit being dragged and where it was grabbed (px from its top). */
  dragging: { v: ScheduleVisit; grabPx: number } | null;
  startDrag: (v: ScheduleVisit, grabPx: number) => void;
  endDrag: () => void;
  /** Drop the dragged visit; `startMins` null keeps its times (the week board). */
  dropAt: (engineerId: number, date: string, startMins: number | null) => void;
  removeAbsence: (a: ScheduleAbsence) => void;
  /** Right-click on empty diary space. */
  addTimeOff: (engineerId: number, date: string, mins: number | null) => void;
  /** A dragged visit held over an engineer on the left. */
  hoverEngineer: (engineerId: number | null) => void;
  /** Visits picked for moving together. */
  selected: Set<number>;
  toggleSelect: (v: ScheduleVisit) => void;
  /** Select every movable visit in a column or day, or clear them if all are selected. */
  selectGroup: (visits: ScheduleVisit[]) => void;
  /** Right-click on a visit. */
  openMenu: (v: ScheduleVisit, x: number, y: number) => void;
};
const ActionsContext = createContext<DiaryActions | null>(null);
export const DiaryActionsProvider = ActionsContext.Provider;
const useActions = () => useContext(ActionsContext);

const dragging = (e: DragEvent) => e.dataTransfer.types.includes('text/plain');

/** A visit that opens its job on click or Enter, and can be dragged when booked. */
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
  const actions = useActions();
  const open = () => navigate(`/jobs/${v.job.jobNumber}`);
  const drag = !!actions?.canDrag(v);
  const moving =
    !!actions?.dragging &&
    (actions.dragging.v.id === v.id || (actions.selected.has(v.id) && actions.selected.has(actions.dragging.v.id)));
  const cls = [className, moving && 'spdragging', v.locked && 'locked', actions?.selected.has(v.id) && 'spsel']
    .filter(Boolean)
    .join(' ');
  const tip = v.locked
    ? `${tipFor(v)}. Locked: unlock it from the right-click menu to move it`
    : drag
      ? `${tipFor(v)}, or drag to move it. Ctrl-click to select several. Right-click for more`
      : tipFor(v);
  return (
    <div
      className={cls}
      style={style}
      title={tip}
      aria-selected={actions?.selected.has(v.id) || undefined}
      draggable={drag}
      onDragStart={(e) => {
        if (!drag || !actions) return;
        e.dataTransfer.setData('text/plain', String(v.id));
        e.dataTransfer.effectAllowed = 'move';
        actions.startDrag(v, e.clientY - e.currentTarget.getBoundingClientRect().top);
      }}
      onDragEnd={() => actions?.endDrag()}
      role="link"
      tabIndex={0}
      data-visit={v.id}
      onClick={(e) => {
        if (actions && (e.ctrlKey || e.metaKey || e.shiftKey)) {
          e.preventDefault();
          actions.toggleSelect(v);
        } else open();
      }}
      onContextMenu={(e) => {
        if (!actions) return;
        e.preventDefault();
        e.stopPropagation();
        actions.openMenu(v, e.clientX, e.clientY);
      }}
      onKeyDown={(e) => {
        if (e.key === 'Enter') open();
        else if (e.key === ' ' && actions) {
          e.preventDefault();
          actions.toggleSelect(v);
        } else if ((e.key === 'ContextMenu' || (e.shiftKey && e.key === 'F10')) && actions) {
          e.preventDefault();
          const r = e.currentTarget.getBoundingClientRect();
          actions.openMenu(v, r.left + 12, r.top + 12);
        }
      }}
    >
      {children}
      {v.locked && (
        <span className="dlock" aria-label="Locked">
          <Icon name="lock" />
        </span>
      )}
    </div>
  );
}

function AbsenceBlock({ a }: { a: ScheduleAbsence }) {
  const actions = useActions();
  const t = ABSENCE[a.type];
  const { start, end } = absenceSpan(a);
  const top = (toMin(start) / 30) * ROW_H;
  const h = ((toMin(end) - toMin(start)) / 30) * ROW_H;
  return (
    <div
      className="abk"
      style={{ top: top + 1, height: h - 2, '--ac': t.c, '--abg': t.bg, '--ain': t.ink } as CSSProperties}
      title="Click to remove"
      role="button"
      tabIndex={0}
      data-absence={a.id}
      onClick={() => actions?.removeAbsence(a)}
      onKeyDown={(e) => {
        if (e.key === 'Enter') actions?.removeAbsence(a);
      }}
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
  const actions = useActions();
  const [ghost, setGhost] = useState<{ key: string; mins: number } | null>(null);
  const held = actions?.dragging;
  /** Where the dragged visit would start, snapped to 15 minutes. */
  const dropMins = (e: DragEvent<HTMLDivElement>) => {
    if (!held) return 0;
    const dur = toMin(held.v.endTime) - toMin(held.v.startTime);
    const y = e.clientY - e.currentTarget.getBoundingClientRect().top - held.grabPx;
    const m = Math.round(((y / ROW_H) * 30) / 15) * 15;
    return Math.min(Math.max(0, m), DAY_MINS - dur);
  };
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
              <div
                key={c.key}
                className={c.today ? 'tday sphd' : 'sphd'}
                title="Select all visits"
                role="button"
                tabIndex={0}
                onClick={() =>
                  actions?.selectGroup(visits.filter((v) => v.engineerId === c.engineerId && v.date === c.date))
                }
                onKeyDown={(e) => {
                  if (e.key === 'Enter')
                    actions?.selectGroup(visits.filter((v) => v.engineerId === c.engineerId && v.date === c.date));
                }}
              >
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
              <div
                key={c.key}
                className={ghost?.key === c.key ? `${cls} spover` : cls}
                style={{ height: HOURS.length * ROW_H }}
                data-col={c.key}
                onDragOver={(e) => {
                  if (!held || !dragging(e)) return;
                  e.preventDefault();
                  e.dataTransfer.dropEffect = 'move';
                  const mins = dropMins(e);
                  if (ghost?.key !== c.key || ghost.mins !== mins) setGhost({ key: c.key, mins });
                }}
                onDragLeave={(e) => {
                  if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setGhost(null);
                }}
                onDrop={(e) => {
                  if (!held) return;
                  e.preventDefault();
                  const mins = dropMins(e);
                  setGhost(null);
                  actions?.dropAt(c.engineerId, c.date, mins);
                }}
                onContextMenu={(e) => {
                  if (!actions || (e.target as HTMLElement).closest('.dt, .abk')) return;
                  e.preventDefault();
                  const y = e.clientY - e.currentTarget.getBoundingClientRect().top;
                  actions.addTimeOff(c.engineerId, c.date, Math.floor(((y / ROW_H) * 30) / 30) * 30);
                }}
              >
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
                      {v.scheduleNote && ['Booked', 'On site', 'Travelling'].includes(v.outcome) && (
                        <span className="dnote">
                          <Icon name="doc" />
                          {v.scheduleNote}
                        </span>
                      )}
                      <span className="dts">{v.job.client.name}</span>
                      <span className="dts">{v.job.site.name}</span>
                      {v.job.site.postcode && <span className="dts">{v.job.site.postcode}</span>}
                    </VisitTile>
                  );
                })}
                {held && ghost?.key === c.key && (
                  <div
                    className="dt spghost"
                    style={{
                      top: (ghost.mins / 30) * ROW_H + 1,
                      height: ((toMin(held.v.endTime) - toMin(held.v.startTime)) / 30) * ROW_H - 2,
                    }}
                  >
                    <b>
                      {toHm(ghost.mins)} to {toHm(ghost.mins + toMin(held.v.endTime) - toMin(held.v.startTime))}
                    </b>
                  </div>
                )}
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
  const actions = useActions();
  const [over, setOver] = useState<string | null>(null);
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
          <div
            key={d}
            className={over === `${e.id}|${d}` ? `${dayCls('spwc', d)} spover` : dayCls('spwc', d)}
            data-cell={`${e.id}|${d}`}
            onDragOver={(ev) => {
              if (!actions?.dragging || !dragging(ev)) return;
              ev.preventDefault();
              ev.dataTransfer.dropEffect = 'move';
              setOver(`${e.id}|${d}`);
            }}
            onDragLeave={(ev) => {
              if (!ev.currentTarget.contains(ev.relatedTarget as Node | null)) setOver(null);
            }}
            onDrop={(ev) => {
              if (!actions?.dragging) return;
              ev.preventDefault();
              setOver(null);
              actions.dropAt(e.id, d, null);
            }}
            onContextMenu={(ev) => {
              if (!actions || (ev.target as HTMLElement).closest('.dt, .abchip')) return;
              ev.preventDefault();
              actions.addTimeOff(e.id, d, null);
            }}
          >
            {off.map((a) => {
              const t = ABSENCE[a.type];
              const { start, end } = absenceSpan(a);
              return (
                <div
                  key={a.id}
                  className="abchip"
                  style={{ '--ac': t.c, '--abg': t.bg, '--ain': t.ink } as CSSProperties}
                  title="Click to remove"
                  role="button"
                  tabIndex={0}
                  data-absence={a.id}
                  onClick={() => actions?.removeAbsence(a)}
                  onKeyDown={(ev) => {
                    if (ev.key === 'Enter') actions?.removeAbsence(a);
                  }}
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
          <div
            key={d}
            className={dayCls('spwh', d)}
            title="Select all visits"
            role="button"
            tabIndex={0}
            onClick={() =>
              actions?.selectGroup(visits.filter((v) => v.date === d && engineers.some((e) => e.id === v.engineerId)))
            }
          >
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
  const actions = useActions();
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
          data-engineer={e.id}
          onDragOver={(ev) => {
            if (!actions?.dragging) return;
            ev.preventDefault();
            actions.hoverEngineer(e.id);
          }}
          onDragLeave={() => actions?.hoverEngineer(null)}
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
