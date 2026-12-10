/*
 * Field rules: one place that says what each kind of field accepts.
 *
 *   clean(kind, raw)  runs on every keystroke and drops characters the field can never hold
 *                     (letters in a sort code, a second decimal point in an amount).
 *   check(kind, v)    runs before saving and returns a message when the value is not valid, or null.
 *   tidy(kind, v)     runs before saving a valid value and puts it in its standard form
 *                     (12-34-56, SW1A 1AA, lower-case email).
 *
 * An empty value is always valid here; whether a field is required is the form's decision.
 * The backend checks the same formats (backend/src/common/validation.ts).
 */

export type FieldKind =
  | 'text'
  | 'email'
  | 'phone'
  | 'postcode'
  | 'sortCode'
  | 'accountNo'
  | 'integer'
  | 'decimal'
  | 'money'
  | 'percent'
  | 'vatNo'
  | 'companyNo'
  | 'url';

type Rule = {
  /** Characters allowed while typing. */
  allow?: RegExp;
  maxLength?: number;
  inputMode?: 'text' | 'email' | 'tel' | 'numeric' | 'decimal' | 'url';
  type?: 'text' | 'email' | 'tel' | 'url';
  check?: (v: string) => string | null;
  tidy?: (v: string) => string;
  /** Extra clean-up after the allowed-character filter. */
  shape?: (v: string) => string;
};

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const POSTCODE = /^(GIR ?0AA|[A-Z]{1,2}\d[A-Z\d]? ?\d[A-Z]{2})$/;
const digits = (v: string) => v.replace(/\D/g, '');

/** Keep one decimal point and at most `dp` digits after it. */
const oneDot = (dp: number) => (v: string) => {
  const i = v.indexOf('.');
  if (i < 0) return v;
  const after = v.slice(i + 1).replace(/\./g, '');
  return v.slice(0, i + 1) + (dp >= 0 ? after.slice(0, dp) : after);
};

const isNumber = (v: string) => v !== '.' && Number.isFinite(Number(v));

const RULES: Record<FieldKind, Rule> = {
  text: {},
  email: {
    allow: /[^\s]/,
    maxLength: 254,
    inputMode: 'email',
    type: 'email',
    check: (v) => (EMAIL.test(v) ? null : 'must be a valid email address, like name@company.co.uk'),
    tidy: (v) => v.toLowerCase(),
  },
  phone: {
    allow: /[\d +()-]/,
    maxLength: 20,
    inputMode: 'tel',
    type: 'tel',
    shape: (v) => v.replace(/(?!^)\+/g, ''),
    check: (v) => {
      const n = digits(v).length;
      return n >= 10 && n <= 15 ? null : 'must be a valid phone number (10 to 15 digits)';
    },
    tidy: (v) => v.replace(/\s+/g, ' ').trim(),
  },
  postcode: {
    allow: /[A-Za-z\d ]/,
    maxLength: 8,
    shape: (v) => v.toUpperCase(),
    check: (v) => (POSTCODE.test(v.replace(/\s+/g, ' ')) ? null : 'must be a valid UK postcode, like SW1A 1AA'),
    tidy: (v) => {
      const c = v.replace(/\s+/g, '').toUpperCase();
      return c.slice(0, -3) + ' ' + c.slice(-3);
    },
  },
  sortCode: {
    allow: /[\d-]/,
    maxLength: 8,
    inputMode: 'numeric',
    check: (v) => (digits(v).length === 6 && /^[\d-]+$/.test(v) ? null : 'must be 6 digits, like 12-34-56'),
    tidy: (v) => digits(v).replace(/(\d{2})(\d{2})(\d{2})/, '$1-$2-$3'),
  },
  accountNo: {
    allow: /\d/,
    maxLength: 8,
    inputMode: 'numeric',
    check: (v) => (/^\d{8}$/.test(v) ? null : 'must be 8 digits'),
  },
  integer: {
    allow: /\d/,
    maxLength: 9,
    inputMode: 'numeric',
    check: (v) => (/^\d+$/.test(v) ? null : 'must be a whole number'),
    tidy: (v) => String(Number(v)),
  },
  decimal: {
    allow: /[\d.]/,
    maxLength: 12,
    inputMode: 'decimal',
    shape: oneDot(-1),
    check: (v) => (isNumber(v) ? null : 'must be a number'),
    tidy: (v) => String(Number(v)),
  },
  money: {
    allow: /[\d.]/,
    maxLength: 12,
    inputMode: 'decimal',
    shape: oneDot(2),
    check: (v) => (isNumber(v) ? null : 'must be an amount, like 120.50'),
    tidy: (v) => Number(v).toFixed(2),
  },
  percent: {
    allow: /[\d.]/,
    maxLength: 6,
    inputMode: 'decimal',
    shape: oneDot(2),
    check: (v) => (isNumber(v) && Number(v) <= 100 ? null : 'must be a percentage from 0 to 100'),
    tidy: (v) => String(Number(v)),
  },
  vatNo: {
    allow: /[A-Za-z\d ]/,
    maxLength: 17,
    shape: (v) => v.toUpperCase(),
    check: (v) => (/^(GB)?(\d{9}|\d{12})$/.test(v.replace(/\s/g, '')) ? null : 'must be a UK VAT number, like GB123456789'),
    tidy: (v) => v.replace(/\s/g, ''),
  },
  companyNo: {
    allow: /[A-Za-z\d]/,
    maxLength: 8,
    shape: (v) => v.toUpperCase(),
    check: (v) => (/^([A-Z]{2}\d{6}|\d{8})$/.test(v) ? null : 'must be 8 characters, like 01234567 or SC123456'),
  },
  url: {
    allow: /[^\s]/,
    maxLength: 2048,
    inputMode: 'url',
    type: 'url',
    check: (v) => {
      try {
        const u = new URL(/^https?:\/\//i.test(v) ? v : `https://${v}`);
        return u.hostname.includes('.') ? null : 'must be a web address, like www.company.co.uk';
      } catch {
        return 'must be a web address, like www.company.co.uk';
      }
    },
  },
};

/** Drop characters this kind of field can never hold. Use in onChange. */
export function clean(kind: FieldKind | undefined, raw: string): string {
  const r = kind ? RULES[kind] : undefined;
  if (!r) return raw;
  let v = r.allow ? [...raw].filter((ch) => r.allow!.test(ch)).join('') : raw;
  if (r.shape) v = r.shape(v);
  if (r.maxLength) v = v.slice(0, r.maxLength);
  return v;
}

/** A message for an invalid value ("must be ..."), or null when it is fine or empty. */
export function check(kind: FieldKind | undefined, value: string): string | null {
  const v = value.trim();
  if (!v || !kind) return null;
  return RULES[kind].check?.(v) ?? null;
}

/** The standard form of a valid value, ready to save. */
export function tidy(kind: FieldKind | undefined, value: string): string {
  const v = value.trim();
  if (!v || !kind) return v;
  return RULES[kind].tidy?.(v) ?? v;
}

/** Full message for a toast or an error line: "Sort code must be 6 digits". */
export function fieldError(label: string, kind: FieldKind | undefined, value: string): string | null {
  const m = check(kind, value);
  return m ? `${label} ${m}` : null;
}

/** Input attributes for a kind: type, inputMode, maxLength. */
export function inputProps(kind: FieldKind | undefined): {
  type?: string;
  inputMode?: Rule['inputMode'];
  maxLength?: number;
} {
  const r = kind ? RULES[kind] : undefined;
  if (!r) return {};
  return { type: r.type, inputMode: r.inputMode, maxLength: r.maxLength };
}

/**
 * Check several fields at once, for a form's Save button. Returns the first message, or null.
 * fields: [label, kind, value]
 */
export function firstError(fields: [string, FieldKind | undefined, string | number | null | undefined][]): string | null {
  for (const [label, kind, value] of fields) {
    const m = fieldError(label, kind, value == null ? '' : String(value));
    if (m) return m;
  }
  return null;
}
