import { useCallback, useRef, useState } from 'react';
import { PopoverMenu } from '../../../components/ui/PopoverMenu';
import type { JobStatus } from '../../../types/api';
import { STATUS_BY_KEY, SUB_STATUS } from '../jobMeta';
import { statusMenuItems } from './statusMenuItems';

const chevronDown = (
  <svg className="ico" viewBox="0 0 24 24" aria-hidden="true">
    <path d="m6 9 6 6 6-6" />
  </svg>
);

type StatusPillProps = {
  status: JobStatus;
  subStatus: string | null;
  onChange: (status: JobStatus, subStatus: string | null) => void;
  disabled?: boolean;
};

/** Job status button that opens a menu to change it. */
export function StatusPill({ status, subStatus, onChange, disabled }: StatusPillProps) {
  const ref = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);

  const st = STATUS_BY_KEY[status];
  const sub = subStatus ? SUB_STATUS[subStatus] : undefined;
  const c = sub ?? st;
  const full = subStatus || st.label;

  return (
    <>
      <button
        ref={ref}
        type="button"
        className="stb"
        style={{ background: c.bg, color: c.ink }}
        title={full}
        aria-label={`Status ${full}, change`}
        aria-haspopup="menu"
        aria-expanded={open}
        disabled={disabled}
        onClick={(e) => {
          e.stopPropagation();
          setOpen((o) => !o);
        }}
      >
        <i style={{ background: c.c }} />
        <span className="stl">{sub ? sub.a : st.label}</span>
        {chevronDown}
      </button>
      <PopoverMenu
        anchorRef={ref}
        open={open}
        onClose={close}
        items={statusMenuItems(onChange, { status, subStatus })}
      />
    </>
  );
}
