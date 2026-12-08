import { useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import { Icon } from '../../components/ui/Icon';
import { Modal } from '../../components/ui/Modal';
import { PopoverMenu, type MenuItem } from '../../components/ui/PopoverMenu';
import type { ScheduleVisit } from './scheduleApi';
import { dayLabel } from './scheduleMath';

const item = (icon: Parameters<typeof Icon>[0]['name'], label: string, danger?: boolean) => (
  <span className={danger ? 'spmi danger' : 'spmi'}>
    <Icon name={icon} />
    {label}
  </span>
);

/** A visit's right-click menu: open, select, note, lock, remove (the prototype's visit menu). */
export function VisitMenu({
  at,
  selected,
  onClose,
  onSelect,
  onNote,
  onLock,
  onRemove,
}: {
  at: { v: ScheduleVisit; x: number; y: number };
  selected: boolean;
  onClose: () => void;
  onSelect: () => void;
  onNote: () => void;
  onLock: () => void;
  onRemove: () => void;
}) {
  const navigate = useNavigate();
  const anchor = useRef<HTMLSpanElement>(null);
  const { v } = at;
  const booked = v.outcome === 'Booked';
  const items: MenuItem[] = [
    {
      key: 'open',
      content: item('jobs', `Open job ${v.job.jobNumber}`),
      onSelect: () => navigate(`/jobs/${v.job.jobNumber}`),
    },
    {
      key: 'select',
      content: item('check', selected ? 'Deselect' : 'Select to move with others'),
      onSelect,
      disabled: !booked || v.locked,
    },
    { key: 'note', content: item('doc', v.scheduleNote ? 'Edit note' : 'Add note'), onSelect: onNote },
    { key: 'lock', content: item('lock', v.locked ? 'Unlock' : 'Lock in place'), onSelect: onLock, disabled: !booked },
    {
      key: 'remove',
      content: item('x', 'Remove from schedule', true),
      onSelect: onRemove,
      disabled: !booked || v.locked,
    },
  ];
  return (
    <>
      <span
        ref={anchor}
        style={{ position: 'fixed', left: at.x, top: at.y - 6, width: 0, height: 0 }}
        aria-hidden="true"
      />
      <PopoverMenu
        anchorRef={anchor}
        open
        onClose={onClose}
        className="spmenu"
        items={items.map((i) => ({
          ...i,
          onSelect: () => {
            onClose();
            i.onSelect();
          },
        }))}
      />
    </>
  );
}

/** Add, change or remove the office note shown on a visit in the diary. */
export function VisitNoteModal({
  visit,
  engineerName,
  busy,
  onClose,
  onSave,
}: {
  visit: ScheduleVisit;
  engineerName: string;
  busy: boolean;
  onClose: () => void;
  onSave: (note: string | null) => void;
}) {
  const [text, setText] = useState(visit.scheduleNote ?? '');
  return (
    <Modal
      open
      title="Visit note"
      onClose={onClose}
      className="tomodal"
      footer={
        <>
          {visit.scheduleNote && (
            <button type="button" className="btn" disabled={busy} onClick={() => onSave(null)}>
              <Icon name="x" />
              Remove note
            </button>
          )}
          <span className="grow" />
          <button type="button" className="btn" onClick={onClose} disabled={busy}>
            Cancel
          </button>
          <button type="button" className="btn go" disabled={busy} onClick={() => onSave(text.trim() || null)}>
            <Icon name="check" />
            Save note
          </button>
        </>
      }
    >
      <p className="full muted" style={{ margin: 0 }}>
        {engineerName}, job {visit.job.jobNumber}, {dayLabel(visit.date)} {visit.startTime} to {visit.endTime}. Shown on
        the visit in the schedule.
      </p>
      <textarea
        className="in full"
        rows={3}
        maxLength={500}
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder="e.g. Keys from reception, call ahead"
        aria-label="Note"
      />
    </Modal>
  );
}
