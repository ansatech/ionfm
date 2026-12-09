import { VisitJobCard } from '../../jobreports/VisitJobCard';
import { useState } from 'react';
import { Dropdown } from '../../../components/ui/Dropdown';
import { Icon } from '../../../components/ui/Icon';
import { useToast } from '../../../components/ui/toastContext';
import { Field } from '../form/Field';
import { engineerOptions } from '../form/engineerOptions';
import { useEngineerOptions } from '../jobsApi';
import { localDate, timesWith } from '../jobTiming';
import type { JobDetail, JobVisitDetail } from './jobApi';
import { useBookVisit, useChangeVisit, useRemoveVisit } from './visitApi';

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

/** "Mon 7/12/2026" (the prototype's dslash). */
function dslash(ymd: string) {
  const d = new Date(`${ymd}T12:00:00`);
  return `${DAYS[d.getDay()]} ${d.getDate()}/${d.getMonth() + 1}/${d.getFullYear()}`;
}

const toMin = (t: string) => {
  const [h, m] = t.split(':').map(Number);
  return h * 60 + m;
};
const hrs = (m: number) => {
  const h = Math.floor(m / 60);
  const mm = m % 60;
  return h ? `${h}h${mm ? ` ${mm}m` : ''}` : `${mm}m`;
};

/** "HH:MM" from either an "HH:MM" string or an ISO time. */
function hhmm(v: string | null): string | null {
  if (!v) return null;
  if (/^\d{1,2}:\d{2}$/.test(v)) return v.padStart(5, '0');
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? null : d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
}

type FormValue = { engineerIds: number[]; date: string; start: string; end: string; isReturn: boolean };

/** Engineers, date and times for booking a visit or changing one (`single` = one engineer). */
function VisitForm({
  title,
  initial,
  single,
  busy,
  submitLabel,
  onSubmit,
  onCancel,
  onRemove,
}: {
  title: string;
  initial: FormValue;
  single?: boolean;
  busy: boolean;
  submitLabel: string;
  onSubmit: (v: FormValue) => void;
  onCancel: () => void;
  onRemove?: () => void;
}) {
  const toast = useToast();
  const engineers = useEngineerOptions();
  const [v, setV] = useState(initial);
  const set = (patch: Partial<FormValue>) => setV({ ...v, ...patch });
  const options = engineerOptions(engineers.data);

  const submit = () => {
    if (!v.engineerIds.length) return toast('Choose an engineer', { warn: true });
    if (!v.date) return toast('Choose the visit date', { warn: true });
    if (toMin(v.end) <= toMin(v.start)) return toast('The visit must finish after it starts', { warn: true });
    onSubmit(v);
  };

  return (
    <div className="newbox visf">
      <div className="nbh">
        <b>{title}</b>
        <button type="button" className="linkb" onClick={onCancel} disabled={busy}>
          Cancel
        </button>
      </div>
      <div className="ng">
        <Field label={single ? 'Engineer' : 'Engineers'} full>
          {single ? (
            <Dropdown
              value={String(v.engineerIds[0] ?? '')}
              onChange={(id) => set({ engineerIds: [Number(id)] })}
              options={options}
              search
              ariaLabel="Engineer"
            />
          ) : (
            <Dropdown
              multi
              value={v.engineerIds.map(String)}
              onChange={(ids) => set({ engineerIds: ids.map(Number) })}
              options={options}
              placeholder={engineers.isPending ? 'Loading engineers…' : 'Choose engineers'}
              search
              ariaLabel="Engineers"
            />
          )}
        </Field>
        <Field label="Date">
          <input
            type="date"
            className="in"
            value={v.date}
            onChange={(e) => set({ date: e.target.value })}
            aria-label="Visit date"
          />
        </Field>
        <Field label="Time">
          <div className="two">
            <Dropdown
              className="tsel"
              value={v.start}
              onChange={(start) => set({ start })}
              options={timesWith(v.start).map((t) => ({ value: t, label: t }))}
              ariaLabel="Start time"
            />
            <Dropdown
              className="tsel"
              value={v.end}
              onChange={(end) => set({ end })}
              options={timesWith(v.end).map((t) => ({ value: t, label: t }))}
              ariaLabel="Finish time"
            />
          </div>
        </Field>
      </div>
      {!single && (
        <label className={v.isReturn ? 'ecv on' : 'ecv'}>
          <input type="checkbox" checked={v.isReturn} onChange={(e) => set({ isReturn: e.target.checked })} />
          <span className="bx">
            <Icon name="check" />
          </span>
          Return visit
        </label>
      )}
      <div className="pofoot" style={{ marginTop: 8 }}>
        {onRemove && (
          <button type="button" className="btn sm" style={{ color: '#A92F2F' }} onClick={onRemove} disabled={busy}>
            <Icon name="x" />
            Remove visit
          </button>
        )}
        <span className="grow" />
        <button type="button" className="btn sm go savebtn" onClick={submit} disabled={busy}>
          <Icon name="check" />
          {submitLabel}
        </button>
      </div>
    </div>
  );
}

function VisitRow({
  v,
  onEdit,
  onRemove,
  onCard,
}: {
  v: JobVisitDetail;
  onEdit?: () => void;
  onRemove?: () => void;
  /** Opens the visit's job card. */
  onCard?: () => void;
}) {
  const past = v.outcome !== 'Booked';
  const start = (past && hhmm(v.arrivedAt)) || v.startTime;
  const end = (past && hhmm(v.leftAt)) || v.endTime;
  const mins = Math.max(0, toMin(end) - toMin(start));
  const e = v.engineer;
  return (
    <div
      className={past ? 'bkr2 bk3 past' : onEdit ? 'bkr2 bk3 clk' : 'bkr2 bk3'}
      title={onEdit ? 'Click to change or remove' : undefined}
      role={onEdit ? 'button' : undefined}
      tabIndex={onEdit ? 0 : undefined}
      onClick={onEdit}
      onKeyDown={(ev) => {
        if (onEdit && ev.target === ev.currentTarget && (ev.key === 'Enter' || ev.key === ' ')) {
          ev.preventDefault();
          onEdit();
        }
      }}
    >
      <span className={e.isSubcontractor ? 'av subav' : 'av'} style={{ background: e.avatarColor }}>
        {e.code}
      </span>
      <div className="bkn">
        <b title={e.name}>{e.name}</b>
        <small>
          {dslash(v.date)}
          {past ? (
            <>
              {' '}
              <span className="bkoc">{v.outcome}</span>
            </>
          ) : e.isSubcontractor ? (
            <>
              {' '}
              <span className="subtag">Sub</span>
            </>
          ) : null}
          {v.isReturn && !past && (
            <>
              {' '}
              <span className="subtag">Return</span>
            </>
          )}
        </small>
      </div>
      <div className="bktm">
        <div className="bkt">
          <small>{past ? 'Arrived' : 'Start'}</small>
          <b className="num">{start}</b>
        </div>
        <div className="bkt">
          <small>{past ? 'Left' : 'Finish'}</small>
          <b className="num">{end}</b>
        </div>
        <div className="bkt">
          <small>Hours</small>
          <b className="num">{hrs(mins)}</b>
        </div>
      </div>
      {onRemove && (
        <span className="bs4">
          <button
            type="button"
            className="circ sm"
            aria-label={`Remove ${e.name}'s visit`}
            onClick={(ev) => {
              ev.stopPropagation();
              onRemove();
            }}
          >
            <Icon name="x" />
          </button>
        </span>
      )}
      {onCard && (
        <span className="bs4">
          <button
            type="button"
            className="circ sm"
            title="Open job card"
            aria-label={`Open ${e.name}'s job card`}
            onClick={(ev) => {
              ev.stopPropagation();
              onCard();
            }}
          >
            <Icon name="eye" />
          </button>
        </span>
      )}
      {past && v.workCarriedOut && <p className="bknote">{v.workCarriedOut}</p>}
    </div>
  );
}

/** Booked and previous visits, with booking, moving and removing (the prototype's schedule card). */
export function JobVisitsCard({ job }: { job: JobDetail }) {
  const toast = useToast();
  const book = useBookVisit(job.id);
  const change = useChangeVisit(job.id);
  const remove = useRemoveVisit(job.id);
  /** The date the booking form opens on, or null while it's closed. */
  const [booking, setBooking] = useState<string | null>(null);
  const [editing, setEditing] = useState<number | null>(null);
  const [card, setCard] = useState<JobVisitDetail | null>(null);
  const visits = job.visits;

  const byDate = (a: JobVisitDetail, b: JobVisitDetail) =>
    `${a.date} ${a.startTime}`.localeCompare(`${b.date} ${b.startTime}`);
  const booked = visits.filter((v) => v.outcome === 'Booked').sort(byDate);
  const past = visits.filter((v) => v.outcome !== 'Booked').sort((a, b) => byDate(b, a));
  const fail = (what: string) => (e: Error) => toast(`Couldn't ${what}: ${e.message}`, { warn: true });

  const ramsOk = () =>
    !job.ramsRequired ||
    job.ramsSent ||
    window.confirm("RAMS are required for this job and haven't been marked as sent. Book the visit anyway?");

  const removeVisit = (v: JobVisitDetail) => {
    if (!window.confirm(`Remove ${v.engineer.name}'s visit on ${dslash(v.date)}?`)) return;
    remove.mutate(v.id, {
      onSuccess: () => {
        setEditing(null);
        toast('Visit removed');
      },
      onError: fail('remove the visit'),
    });
  };

  const empty = !visits.length && booking === null;

  return (
    <section className="card njc">
      <div className={empty ? 'njch njsch njempty' : 'njch njsch'}>
        <div>
          <h2>Schedule</h2>
        </div>
        {booking === null && (
          <div className="njbtns sbtns">
            <button
              type="button"
              className="btn sm"
              onClick={() => {
                setEditing(null);
                setBooking(localDate(new Date()));
              }}
            >
              <Icon name="cal" />
              Book visit
            </button>
          </div>
        )}
      </div>
      {empty && (
        <p className="njschp">
          {job.type === 'QUOTE' ? 'Book a site visit to survey the work.' : 'Book engineer(s) to attend.'}{' '}
          <span>Nothing booked yet.</span>
        </p>
      )}
      {booking !== null && (
        <VisitForm
          title="Book a visit"
          initial={{ engineerIds: [], date: booking, start: '09:00', end: '11:00', isReturn: false }}
          busy={book.isPending}
          submitLabel="Book visit"
          onCancel={() => setBooking(null)}
          onSubmit={(v) => {
            if (!ramsOk()) return;
            book.mutate(
              { engineerIds: v.engineerIds, date: v.date, startTime: v.start, endTime: v.end, isReturn: v.isReturn },
              {
                onSuccess: () => {
                  setBooking(null);
                  toast(v.engineerIds.length === 1 ? 'Visit booked' : `${v.engineerIds.length} visits booked`);
                },
                onError: fail('book the visit'),
              },
            );
          }}
        />
      )}
      {booked.length > 0 && (
        <div className="bkl">
          {booked.map((v) =>
            editing === v.id ? (
              <VisitForm
                key={v.id}
                title={`Change ${v.engineer.name}'s visit`}
                single
                initial={{
                  engineerIds: [v.engineerId],
                  date: v.date,
                  start: v.startTime,
                  end: v.endTime,
                  isReturn: v.isReturn,
                }}
                busy={change.isPending || remove.isPending}
                submitLabel="Save visit"
                onCancel={() => setEditing(null)}
                onRemove={() => removeVisit(v)}
                onSubmit={(f) => {
                  const patch = {
                    ...(f.engineerIds[0] !== v.engineerId ? { engineerId: f.engineerIds[0] } : {}),
                    ...(f.date !== v.date ? { date: f.date } : {}),
                    ...(f.start !== v.startTime ? { startTime: f.start } : {}),
                    ...(f.end !== v.endTime ? { endTime: f.end } : {}),
                  };
                  if (!Object.keys(patch).length) return setEditing(null);
                  change.mutate(
                    { id: v.id, patch },
                    {
                      onSuccess: () => {
                        setEditing(null);
                        toast('Visit changed');
                      },
                      onError: fail('change the visit'),
                    },
                  );
                }}
              />
            ) : (
              <VisitRow
                key={v.id}
                v={v}
                onEdit={() => {
                  setBooking(null);
                  setEditing(v.id);
                }}
                onRemove={() => removeVisit(v)}
              />
            ),
          )}
        </div>
      )}
      {past.length > 0 && (
        <>
          <div className="pvhr">
            <small className="pvh">Previous visits</small>
          </div>
          <div className="bkl">
            {past.map((v) => (
              <VisitRow key={v.id} v={v} onCard={() => setCard(v)} />
            ))}
          </div>
        </>
      )}
      {card && <VisitJobCard job={job} v={card} onClose={() => setCard(null)} />}
    </section>
  );
}
