import { useState } from 'react';
import { Dropdown } from '../../components/ui/Dropdown';
import { Icon } from '../../components/ui/Icon';
import { Modal } from '../../components/ui/Modal';
import { useToast } from '../../components/ui/toastContext';
import { Field } from '../jobs/form/Field';
import { engineerOptions } from '../jobs/form/engineerOptions';
import { timesWith } from '../jobs/jobTiming';
import type { EngineerOption } from '../jobs/types';
import { useAddAbsences, type AbsenceType, type NewAbsence, type ScheduleVisit } from './scheduleApi';
import { ABSENCE, MAX_ABSENCE_DAYS as MAX_DAYS, absenceDays, dayLabel, toMin } from './scheduleMath';

export type TimeOffStart = { engineerId: number; date: string; start: string | null };

const TYPES: AbsenceType[] = ['LEAVE', 'SICK', 'TRAINING', 'CUSTOM'];

/** Add leave, sickness, training or a custom absence for one engineer over one or more days. */
export function TimeOffModal({
  start,
  engineers,
  visits,
  onClose,
}: {
  start: TimeOffStart;
  engineers: EngineerOption[];
  /** Visits already loaded (the week on screen), to warn about ones the time off overlaps. */
  visits: ScheduleVisit[];
  onClose: () => void;
}) {
  const toast = useToast();
  const add = useAddAbsences();
  const [engineerId, setEngineerId] = useState(start.engineerId);
  const [type, setType] = useState<AbsenceType>('LEAVE');
  const [from, setFrom] = useState(start.date);
  const [to, setTo] = useState(start.date);
  const [allDay, setAllDay] = useState(start.start === null);
  const [startTime, setStartTime] = useState(start.start ?? '09:00');
  const [endTime, setEndTime] = useState(
    start.start ? `${String(Math.min(23, Number(start.start.slice(0, 2)) + 2)).padStart(2, '0')}:00` : '17:00',
  );
  const [note, setNote] = useState('');
  const name = engineers.find((e) => e.id === engineerId)?.name ?? 'the engineer';

  const save = () => {
    if (!from || !to) return toast('Choose the dates', { warn: true });
    if (to < from) return toast('The last day must be on or after the first', { warn: true });
    if (!allDay && toMin(endTime) <= toMin(startTime))
      return toast('The end time must be after the start', { warn: true });
    if (type === 'CUSTOM' && !note.trim()) return toast('Give the custom time off a label', { warn: true });
    const days = absenceDays(from, to);
    if (!days.length) return toast('Those dates are all at the weekend. Add a weekend day on its own', { warn: true });
    if (days.length > MAX_DAYS) return toast(`Add at most ${MAX_DAYS} days at a time`, { warn: true });
    const list: NewAbsence[] = days.map((date) => ({
      engineerId,
      date,
      type,
      ...(allDay ? {} : { startTime, endTime }),
      ...(note.trim() ? { note: note.trim() } : {}),
    }));
    const hit = visits.filter(
      (v) =>
        v.engineerId === engineerId &&
        v.outcome === 'Booked' &&
        days.includes(v.date) &&
        (allDay || (toMin(v.startTime) < toMin(endTime) && toMin(startTime) < toMin(v.endTime))),
    );
    if (
      hit.length &&
      !window.confirm(
        `${name} has ${hit.length === 1 ? 'a visit' : `${hit.length} visits`} booked then (${hit
          .map((v) => `job ${v.job.jobNumber}, ${dayLabel(v.date)} ${v.startTime}`)
          .join('; ')}). Add the time off anyway? The visits stay booked until you move them.`,
      )
    )
      return;
    add.mutate(list, {
      onSuccess: () => {
        const what = type === 'CUSTOM' ? note.trim() : ABSENCE[type].label;
        toast(`${what} added for ${name}, ${days.length === 1 ? dayLabel(days[0]) : `${days.length} days`}`);
        onClose();
      },
      onError: (e) => toast(`Couldn't add the time off: ${e.message}`, { warn: true }),
    });
  };

  const span = from && to && to >= from ? absenceDays(from, to) : [];
  return (
    <Modal
      open
      title="Add time off"
      onClose={onClose}
      className="tomodal"
      footer={
        <>
          <span className="grow">
            {span.length > 1 && (
              <small className="muted">
                {span.length} weekdays{from !== to ? ', weekends left out' : ''}
              </small>
            )}
          </span>
          <button type="button" className="btn" onClick={onClose} disabled={add.isPending}>
            Cancel
          </button>
          <button type="button" className="btn go" onClick={save} disabled={add.isPending}>
            <Icon name="check" />
            Add time off
          </button>
        </>
      }
    >
      <Field label="Engineer" full>
        <Dropdown
          value={String(engineerId)}
          onChange={(v) => setEngineerId(Number(v))}
          options={engineerOptions(engineers)}
          search
          ariaLabel="Engineer"
        />
      </Field>
      <Field label="Type" full>
        <div className="seg totypes" role="radiogroup" aria-label="Type">
          {TYPES.map((t) => (
            <button
              key={t}
              type="button"
              role="radio"
              aria-checked={type === t}
              className={type === t ? 'on' : undefined}
              onClick={() => setType(t)}
            >
              <i style={{ background: ABSENCE[t].c }} />
              {ABSENCE[t].label}
            </button>
          ))}
        </div>
      </Field>
      <Field label="First day">
        <input
          type="date"
          className="in"
          value={from}
          aria-label="First day"
          onChange={(e) => {
            setFrom(e.target.value);
            if (to < e.target.value) setTo(e.target.value);
          }}
        />
      </Field>
      <Field label="Last day">
        <input
          type="date"
          className="in"
          value={to}
          min={from}
          aria-label="Last day"
          onChange={(e) => setTo(e.target.value)}
        />
      </Field>
      <div className="full">
        <label className={allDay ? 'ecv on' : 'ecv'}>
          <input type="checkbox" checked={allDay} onChange={(e) => setAllDay(e.target.checked)} />
          <span className="bx">
            <Icon name="check" />
          </span>
          All day
        </label>
      </div>
      {!allDay && (
        <>
          <Field label="From">
            <Dropdown
              className="tsel"
              value={startTime}
              onChange={setStartTime}
              options={timesWith(startTime).map((t) => ({ value: t, label: t }))}
              ariaLabel="From"
            />
          </Field>
          <Field label="To">
            <Dropdown
              className="tsel"
              value={endTime}
              onChange={setEndTime}
              options={timesWith(endTime).map((t) => ({ value: t, label: t }))}
              ariaLabel="To"
            />
          </Field>
        </>
      )}
      <Field label={type === 'CUSTOM' ? 'Label' : 'Note'} hint={type === 'CUSTOM' ? undefined : 'Optional'} full>
        <input
          className="in"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder={type === 'CUSTOM' ? 'e.g. Dentist, van service' : 'e.g. First aid course'}
          aria-label={type === 'CUSTOM' ? 'Label' : 'Note'}
          maxLength={80}
        />
      </Field>
    </Modal>
  );
}
