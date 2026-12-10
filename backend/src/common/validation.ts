import { ValidateBy, ValidationOptions } from 'class-validator';

/*
 * Format checks for fields the web app also checks (webapp/src/lib/fieldRules.ts).
 *
 * An empty string, null or undefined always passes: the web app saves '' to clear an
 * optional field, and whether a field is required is decided by IsString/IsOptional.
 * Values are trimmed before they are checked, as the services trim before saving.
 */

export type FormatKind = 'email' | 'phone' | 'postcode' | 'sortCode' | 'accountNo' | 'vatNo' | 'companyNo' | 'url';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const POSTCODE = /^(GIR ?0AA|[A-Z]{1,2}\d[A-Z\d]? ?\d[A-Z]{2})$/i;

const isUrl = (v: string) => {
  try {
    return new URL(/^https?:\/\//i.test(v) ? v : `https://${v}`).hostname.includes('.');
  } catch {
    return false;
  }
};

const RULES: Record<FormatKind, { test: (v: string) => boolean; message: string }> = {
  email: { test: (v) => EMAIL.test(v), message: 'must be a valid email address, like name@company.co.uk' },
  phone: {
    test: (v) => /^\+?[\d ()-]+$/.test(v) && v.replace(/\D/g, '').length >= 10 && v.replace(/\D/g, '').length <= 15,
    message: 'must be a valid phone number (10 to 15 digits)',
  },
  postcode: { test: (v) => POSTCODE.test(v.replace(/\s+/g, ' ')), message: 'must be a valid UK postcode, like SW1A 1AA' },
  sortCode: { test: (v) => /^\d{2}-?\d{2}-?\d{2}$/.test(v.replace(/\s/g, '')), message: 'must be 6 digits, like 12-34-56' },
  accountNo: { test: (v) => /^\d{8}$/.test(v), message: 'must be 8 digits' },
  vatNo: {
    test: (v) => /^(GB)?(\d{9}|\d{12})$/i.test(v.replace(/\s/g, '')),
    message: 'must be a UK VAT number, like GB123456789',
  },
  companyNo: { test: (v) => /^([A-Z]{2}\d{6}|\d{8})$/i.test(v), message: 'must be 8 characters, like 01234567 or SC123456' },
  url: { test: (v) => !/\s/.test(v) && isUrl(v), message: 'must be a web address, like www.company.co.uk' },
};

const isBlank = (v: unknown) => v == null || (typeof v === 'string' && v.trim() === '');

/** True when the value is blank or a valid value of this kind. */
export function isFormat(kind: FormatKind, value: unknown): boolean {
  if (isBlank(value)) return true;
  return typeof value === 'string' && RULES[kind].test(value.trim());
}

/** "Sort code must be 6 digits, like 12-34-56" for an invalid value, or null when it is fine or blank. */
export function formatError(label: string, kind: FormatKind, value: unknown): string | null {
  return isFormat(kind, value) ? null : `${label} ${RULES[kind].message}`;
}

function format(kind: FormatKind, options?: ValidationOptions): PropertyDecorator {
  return ValidateBy(
    {
      name: `is_${kind}`,
      validator: {
        validate: (value) => isFormat(kind, value),
        defaultMessage: (args) => `${args?.property ?? 'value'} ${RULES[kind].message}`,
      },
    },
    options,
  );
}

export const IsEmailOrBlank = (o?: ValidationOptions) => format('email', o);
export const IsPhone = (o?: ValidationOptions) => format('phone', o);
export const IsUkPostcode = (o?: ValidationOptions) => format('postcode', o);
export const IsUkSortCode = (o?: ValidationOptions) => format('sortCode', o);
export const IsUkAccountNo = (o?: ValidationOptions) => format('accountNo', o);
export const IsUkVatNo = (o?: ValidationOptions) => format('vatNo', o);
export const IsUkCompanyNo = (o?: ValidationOptions) => format('companyNo', o);
export const IsWebsite = (o?: ValidationOptions) => format('url', o);
