import { Fragment, useCallback, useId, useRef, useState, type ReactNode } from 'react';
import { useClickOutside } from '../../hooks/useClickOutside';
import { useEscapeKey } from '../../hooks/useEscapeKey';
import { Icon } from './Icon';

export type DropdownOption = {
  value: string;
  label: string;
  sub?: string;
  /** Leading content, e.g. an avatar. */
  pre?: ReactNode;
  /** Heading shown above this option when the list isn't being searched. */
  group?: string;
};

type BaseProps = {
  options: DropdownOption[];
  /** Text on the closed button. Defaults to the selected option's label(s). */
  label?: string;
  placeholder?: string;
  search?: boolean;
  className?: string;
  ariaLabel?: string;
};

type SingleProps = BaseProps & { multi?: false; value: string; onChange: (value: string) => void };
/** In multi mode, picking the option whose value is '' clears the selection. */
type MultiProps = BaseProps & { multi: true; value: string[]; onChange: (value: string[]) => void };

const chevronDown = (
  <svg className="ico" viewBox="0 0 24 24" aria-hidden="true">
    <path d="m6 9 6 6 6-6" />
  </svg>
);

/** Select menu with optional search and multi-select, using the prototype's `.dd` markup. */
export function Dropdown(props: SingleProps | MultiProps) {
  const { options, placeholder = 'Select', search = false, className, ariaLabel } = props;
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const rootRef = useRef<HTMLDivElement>(null);
  const listId = useId();

  const close = useCallback(() => {
    setOpen(false);
    setQuery('');
  }, []);
  useClickOutside([rootRef], open, close);
  useEscapeKey(open, close);

  const isOn = (v: string) => (props.multi ? props.value.includes(v) : props.value === v);

  const pick = (v: string) => {
    if (props.multi) {
      if (!v) props.onChange([]);
      else props.onChange(props.value.includes(v) ? props.value.filter((x) => x !== v) : [...props.value, v]);
      return; // keep the menu open so several can be picked
    }
    props.onChange(v);
    close();
  };

  const selectedLabels = options.filter((o) => isOn(o.value)).map((o) => o.label);
  const shown = props.label ?? selectedLabels.join(', ');
  const single = !props.multi ? options.find((o) => o.value === props.value) : undefined;

  const q = query.trim().toLowerCase();
  const visible = q ? options.filter((o) => `${o.label} ${o.sub ?? ''}`.toLowerCase().includes(q)) : options;

  const cls = ['dd', open ? 'open' : null, className].filter(Boolean).join(' ');

  return (
    <div className={cls} ref={rootRef}>
      <button
        type="button"
        className="dd-b"
        title={shown}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        aria-label={ariaLabel}
        onClick={() => (open ? close() : setOpen(true))}
      >
        {single?.pre}
        <span className={shown ? 'dd-v' : 'dd-v ddph'}>{shown || placeholder}</span>
        {chevronDown}
      </button>
      {open && (
        <div className="dd-m" role="listbox" id={listId} aria-multiselectable={props.multi || undefined}>
          {search && (
            <label className="dd-s">
              <Icon name="search" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search"
                autoComplete="off"
                autoFocus
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && visible[0]) {
                    e.preventDefault();
                    pick(visible[0].value);
                  }
                }}
              />
            </label>
          )}
          <div className="dd-l">
            {visible.length === 0 && <div className="dd-e">No matches</div>}
            {visible.map((o) => {
              const on = isOn(o.value);
              return (
                <Fragment key={o.value}>
                  {o.group && !q && <div className="dd-g">{o.group}</div>}
                  <button
                    type="button"
                    role="option"
                    aria-selected={on}
                    className={on ? 'on' : undefined}
                    onClick={() => pick(o.value)}
                  >
                    {o.pre}
                    <span className="dd-ol">
                      <b>{o.label}</b>
                      {o.sub && <small>{o.sub}</small>}
                    </span>
                    {on && <Icon name="check" />}
                  </button>
                </Fragment>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
