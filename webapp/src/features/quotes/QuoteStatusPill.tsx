import { useCallback, useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import { Icon } from '../../components/ui/Icon';
import { Modal } from '../../components/ui/Modal';
import { PopoverMenu, type MenuItem } from '../../components/ui/PopoverMenu';
import { useToast } from '../../components/ui/toastContext';
import { Field } from '../jobs/form/Field';
import { DECLINE_REASONS, QUOTE_STATUS, QUOTE_STATUSES } from './quoteMeta';
import { useSetQuoteStatus, type QuoteStatus } from './quotesApi';

const chevronDown = (
  <svg className="ico" viewBox="0 0 24 24" aria-hidden="true">
    <path d="m6 9 6 6 6-6" />
  </svg>
);

/** Menu order: the working statuses, then Archived (the prototype's [...QST.slice(1), QST[0]]). */
const MENU_ORDER: QuoteStatus[] = ['draft', 'sent', 'accepted', 'declined', 'archived'];

type Props = {
  jobNumber: number;
  status: QuoteStatus;
  convertedJobNo?: number | null;
};

/** A quote's status as a button that opens a menu to change it (the prototype's qstPill and qSetSt). */
export function QuoteStatusPill({ jobNumber, status, convertedJobNo }: Props) {
  const ref = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const [declining, setDeclining] = useState(false);
  const close = useCallback(() => setOpen(false), []);
  const navigate = useNavigate();
  const toast = useToast();
  const set = useSetQuoteStatus();
  const c = QUOTE_STATUS[status];

  const change = (next: QuoteStatus, lostReason?: string) => {
    if (next === status) return;
    if (next === 'declined' && lostReason === undefined) {
      setDeclining(true);
      return;
    }
    set.mutate(
      { jobNumber, patch: { quoteStatus: next, ...(lostReason !== undefined ? { quoteLostReason: lostReason } : {}) } },
      {
        onSuccess: () => toast(`Quote QU-${jobNumber} marked ${QUOTE_STATUS[next].label.toLowerCase()}`),
        onError: (e) => toast(`Couldn't change the status: ${e.message}`, { warn: true }),
      },
    );
  };

  const items: MenuItem[] = MENU_ORDER.map((k) => {
    const s = QUOTE_STATUSES.find((x) => x.key === k)!;
    return {
      key: k,
      content: (
        <span className="stb" style={{ background: s.bg, color: s.ink, height: 26 }}>
          <i style={{ background: s.c }} />
          {s.label}
        </span>
      ),
      onSelect: () => change(k),
    };
  });
  if (convertedJobNo)
    items.push({
      key: 'job',
      content: `Open job ${convertedJobNo}`,
      onSelect: () => navigate(`/jobs/${convertedJobNo}`),
    });

  return (
    <>
      <button
        ref={ref}
        type="button"
        className="stb"
        style={{ background: c.bg, color: c.ink }}
        aria-label={`Status ${c.label}, change`}
        aria-haspopup="menu"
        aria-expanded={open}
        disabled={set.isPending}
        onClick={(e) => {
          e.stopPropagation();
          setOpen((o) => !o);
        }}
      >
        <i style={{ background: c.c }} />
        <span className="stl">{c.label}</span>
        {chevronDown}
      </button>
      <PopoverMenu anchorRef={ref} open={open} onClose={close} items={items} />
      {declining && (
        <DeclineModal
          jobNumber={jobNumber}
          onClose={() => setDeclining(false)}
          onDecline={(reason) => {
            setDeclining(false);
            change('declined', reason);
          }}
        />
      )}
    </>
  );
}

function DeclineModal({
  jobNumber,
  onClose,
  onDecline,
}: {
  jobNumber: number;
  onClose: () => void;
  onDecline: (reason: string) => void;
}) {
  const [reason, setReason] = useState(DECLINE_REASONS[0]);
  const [note, setNote] = useState('');
  return (
    <Modal
      open
      title={`Mark QU-${jobNumber} as declined`}
      onClose={onClose}
      className="tomodal"
      footer={
        <>
          <span className="grow" />
          <button type="button" className="btn" onClick={onClose}>
            Cancel
          </button>
          <button
            type="button"
            className="btn danger"
            onClick={() => onDecline(note.trim() ? `${reason}: ${note.trim()}` : reason)}
          >
            <Icon name="x" />
            Mark as declined
          </button>
        </>
      }
    >
      <Field label="Reason" full>
        <select className="in sel" value={reason} onChange={(e) => setReason(e.target.value)} aria-label="Reason">
          {DECLINE_REASONS.map((r) => (
            <option key={r}>{r}</option>
          ))}
        </select>
      </Field>
      <Field label="Note" hint="Optional" full>
        <input className="in" value={note} onChange={(e) => setNote(e.target.value)} aria-label="Note" />
      </Field>
    </Modal>
  );
}
