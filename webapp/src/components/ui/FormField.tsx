import type { ReactNode } from 'react';

interface FormFieldProps {
  label: string;
  hint?: string;
  error?: string;
  required?: boolean;
  fullWidth?: boolean;
  prefix?: string;
  children: ReactNode;
}

/** Shared labeled form field wrapper matching workspace `.rcf` styling. */
export function FormField({
  label,
  hint,
  error,
  required,
  fullWidth,
  prefix,
  children,
}: FormFieldProps) {
  return (
    <label className={`rcf${fullWidth ? ' full' : ''}`}>
      <span>
        {label}
        {required ? ' *' : ''}
        {hint ? <small>{hint}</small> : null}
      </span>
      {prefix ? (
        <span className="rcpre">
          <i>{prefix}</i>
          {children}
        </span>
      ) : (
        children
      )}
      {error ? (
        <small className="red" style={{ fontWeight: 600 }}>
          {error}
        </small>
      ) : null}
    </label>
  );
}
