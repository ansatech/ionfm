import { useRef, useState } from 'react';
import { useClickOutside } from '../../hooks/useClickOutside';
import { useEscapeKey } from '../../hooks/useEscapeKey';
import { Icon } from './Icon';

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MONL = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];
const ord = (n: number) =>
  n + (n % 10 === 1 && n !== 11 ? 'st' : n % 10 === 2 && n !== 12 ? 'nd' : n % 10 === 3 && n !== 13 ? 'rd' : 'th');
const p2 = (n: number) => String(n).padStart(2, '0');
const ymd = (d: Date) => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
const same = (a: Date, b: Date) =>
  a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();

type Props = {
  /** 'YYYY-MM-DD', or '' for none. */
  value: string;
  onChange: (v: string) => void;
  /** Today's date, for the highlight and the Today button. */
  today?: Date;
  /** Offer Clear when a date is set. */
  clearable?: boolean;
  ariaLabel?: string;
};

/** Date field with a month calendar, the prototype's dp(): "Mon 2nd Nov 2026". */
export function DatePicker({ value, onChange, today: todayProp, clearable = true, ariaLabel }: Props) {
  const [today] = useState(() => todayProp ?? new Date());
  const v = value ? new Date(value + 'T12:00') : null;
  const [open, setOpen] = useState(false);
  const [base, setBase] = useState(() =>
    v ? new Date(v.getFullYear(), v.getMonth(), 1) : new Date(today.getFullYear(), today.getMonth(), 1),
  );
  const ref = useRef<HTMLDivElement>(null);
  useClickOutside([ref], open, () => setOpen(false));
  useEscapeKey(open, () => setOpen(false));

  const start = new Date(base);
  start.setDate(1 - base.getDay());
  const cells = Array.from({ length: 42 }, (_, i) => {
    const d = new Date(start);
    d.setDate(start.getDate() + i);
    return d;
  });
  const set = (s: string) => {
    onChange(s);
    setOpen(false);
  };
  const nav = (n: number) => setBase(new Date(base.getFullYear(), base.getMonth() + n, 1));

  return (
    <div className={open ? 'dd open' : 'dd'} ref={ref}>
      <button type="button" className="dd-b" aria-label={ariaLabel} onClick={() => setOpen((o) => !o)}>
        <Icon name="cal" />
        <span className={v ? 'dd-v' : 'dd-v ddph'}>
          {v ? `${DAYS[v.getDay()]} ${ord(v.getDate())} ${MON[v.getMonth()]} ${v.getFullYear()}` : 'Pick a date'}
        </span>
      </button>
      {open && (
        <div className="dd-m dpc">
          <div className="dph2">
            <button type="button" className="iconb" aria-label="Previous month" onClick={() => nav(-1)}>
              <svg viewBox="0 0 24 24" className="ico" aria-hidden="true">
                <path d="M15 6l-6 6 6 6" />
              </svg>
            </button>
            <b>
              {MONL[base.getMonth()]} {base.getFullYear()}
            </b>
            <button type="button" className="iconb" aria-label="Next month" onClick={() => nav(1)}>
              <svg viewBox="0 0 24 24" className="ico" aria-hidden="true">
                <path d="M9 6l6 6-6 6" />
              </svg>
            </button>
          </div>
          <div className="dpg">
            {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((x, i) => (
              <span key={i} className="dh">
                {x}
              </span>
            ))}
            {cells.map((d) => (
              <button
                key={ymd(d)}
                type="button"
                className={[
                  d.getMonth() !== base.getMonth() && 'out',
                  same(d, today) && 'tday',
                  v && same(d, v) && 'on',
                ]
                  .filter(Boolean)
                  .join(' ')}
                onClick={() => set(ymd(d))}
              >
                {d.getDate()}
              </button>
            ))}
          </div>
          <div className="dpf">
            <button type="button" className="linkb" onClick={() => set(ymd(today))}>
              Today
            </button>
            {value && clearable && (
              <button type="button" className="linkb" onClick={() => set('')}>
                Clear
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
