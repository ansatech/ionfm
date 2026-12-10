import type { ReactNode } from 'react';
import { clean, inputProps, type FieldKind } from '../../../lib/fieldRules';

type Props = {
  label: string;
  req?: boolean;
  hint?: string;
  full?: boolean;
  /** Buttons at the right of the label (Edit, New); replace the hint. */
  act?: ReactNode;
  /** Shows the prototype's red "Required" state. */
  missing?: boolean;
  className?: string;
  children: ReactNode;
};

/** One labelled form field, as the prototype's `field()` (`.nf` / `.nfl` / `.nfr`). */
export function Field({ label, req, hint, full, act, missing, className, children }: Props) {
  const cls = ['nf', full && 'full', missing && 'misserr', className].filter(Boolean).join(' ');
  return (
    <div className={cls}>
      <div className="nfl">
        <span>
          {label}
          {req && <i className="req">*</i>}
        </span>
        <span className="nfr">{act ?? (hint && <small>{hint}</small>)}</span>
      </div>
      {children}
    </div>
  );
}

/** A small labelled input inside a `.newbox` (the prototype's `lf()`). */
export function LabelledInput({
  label,
  value,
  onChange,
  type = 'text',
  upper,
  autoFocus,
  kind,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  type?: string;
  upper?: boolean;
  autoFocus?: boolean;
  /** Format the field takes; filters keystrokes and sets the keyboard. */
  kind?: FieldKind;
}) {
  const kp = inputProps(kind);
  return (
    <label className="lf">
      <span>{label}</span>
      <input
        className="in"
        type={kp.type ?? type}
        inputMode={kp.inputMode}
        maxLength={kp.maxLength}
        value={value}
        autoFocus={autoFocus}
        style={upper ? { textTransform: 'uppercase' } : undefined}
        onChange={(e) => onChange(clean(kind, e.target.value))}
      />
    </label>
  );
}
