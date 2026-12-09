import { useRef, useState, type ReactNode } from 'react';
import { Icon } from '../../components/ui/Icon';
import { PopoverMenu } from '../../components/ui/PopoverMenu';
import { useClickOutside } from '../../hooks/useClickOutside';
import { NOW, dFull, ymd } from './poData';

/** The prototype's app-style date picker (dpk): dd/mm/yyyy on a button, a month grid under it. */
export function Dpk({ value, onChange, cls }: { value: string; onChange: (v: string) => void; cls?: string }) {
  const [m, setM] = useState<string | null>(null);
  const root = useRef<HTMLDivElement>(null);
  useClickOutside([root], !!m, () => setM(null));
  const today = ymd(NOW);
  let grid = null;
  if (m) {
    const d0 = new Date(m + '-01T12:00');
    const y = d0.getFullYear();
    const mo = d0.getMonth();
    const lead = (new Date(y, mo, 1, 12).getDay() + 6) % 7;
    const days = new Date(y, mo + 1, 0).getDate();
    const step = (n: number) => {
      const d = new Date(m + '-15T12:00');
      d.setMonth(d.getMonth() + n);
      setM(ymd(d).slice(0, 7));
    };
    const pick = (v: string) => {
      setM(null);
      onChange(v);
    };
    grid = (
      <div className="dpk-m" role="dialog" aria-label="Choose a date">
        <div className="dpk-h">
          <button type="button" className="circ sm" aria-label="Previous month" onClick={() => step(-1)}>
            ‹
          </button>
          <b>{d0.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })}</b>
          <button type="button" className="circ sm" aria-label="Next month" onClick={() => step(1)}>
            ›
          </button>
        </div>
        <div className="dpk-w">
          {['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'].map((d) => (
            <i key={d}>{d}</i>
          ))}
        </div>
        <div className="dpk-g">
          {Array.from({ length: lead }, (_, i) => (
            <span key={'b' + i} />
          ))}
          {Array.from({ length: days }, (_, i) => {
            const v = `${y}-${String(mo + 1).padStart(2, '0')}-${String(i + 1).padStart(2, '0')}`;
            return (
              <button
                key={v}
                type="button"
                className={[v === value && 'on', v === today && 'td'].filter(Boolean).join(' ')}
                onClick={() => pick(v)}
              >
                {i + 1}
              </button>
            );
          })}
        </div>
        <div className="dpk-f">
          <button type="button" className="lnk" onClick={() => pick(today)}>
            Today
          </button>
        </div>
      </div>
    );
  }
  return (
    <div ref={root} className={m ? 'dpk open' : 'dpk'}>
      <button
        type="button"
        className={cls ? `dd-b ${cls}` : 'dd-b'}
        aria-haspopup="dialog"
        aria-expanded={!!m}
        onClick={() => setM(m ? null : (value || today).slice(0, 7))}
      >
        <Icon name="cal" />
        <span className={value ? 'dd-v num' : 'dd-v num ddph'}>{value ? dFull(value) : 'Choose a date'}</span>
      </button>
      {grid}
    </div>
  );
}

/** The prototype's ddx: a select-looking button that opens a menu of plain options. */
export function Ddx({ value, opts, onChange }: { value: string; opts: string[]; onChange: (v: string) => void }) {
  const b = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const [w, setW] = useState(0);
  return (
    <>
      <button
        ref={b}
        type="button"
        className="in vfdd ddxb"
        onClick={(e) => {
          setW(e.currentTarget.offsetWidth);
          setOpen((o) => !o);
        }}
      >
        <span className="grow">{value}</span>
        <Icon name="chev" />
      </button>
      <PopoverMenu
        anchorRef={b}
        open={open}
        onClose={() => setOpen(false)}
        style={{ minWidth: w, zIndex: 4000, maxHeight: 300, overflowY: 'auto' }}
        items={opts.map((k) => ({
          key: k,
          content: (
            <span className="vfmi">
              {k}
              {value === k && <Icon name="check" />}
            </span>
          ),
          onSelect: () => onChange(k),
        }))}
      />
    </>
  );
}

/** A labelled field (the prototype's lf / rcf). */
export function Lf({ l, children, cls = 'rcf' }: { l: ReactNode; children: ReactNode; cls?: string }) {
  return (
    <label className={cls}>
      <span>{l}</span>
      {children}
    </label>
  );
}
