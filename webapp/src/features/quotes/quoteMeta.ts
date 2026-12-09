import { invoiceTotals } from '../jobs/job/costs/costMath';
import type { JobDetail } from '../jobs/job/jobApi';
import type { QuotePillData } from './QuoteStatusPill';
import type { QuoteRow, QuoteStatus } from './quotesApi';

/** Quote statuses in list order, with the prototype's QST colours. */
export const QUOTE_STATUSES: { key: QuoteStatus; label: string; c: string; bg: string; ink: string }[] = [
  { key: 'draft', label: 'Draft', c: '#8A9087', bg: '#EEF0EC', ink: '#4A5148' },
  { key: 'sent', label: 'Sent', c: '#3D7CC0', bg: '#E6EFF9', ink: '#24558C' },
  { key: 'accepted', label: 'Accepted', c: '#2E9A5B', bg: '#E3F4EA', ink: '#1D6B3D' },
  { key: 'declined', label: 'Declined', c: '#D64545', bg: '#FBE7E7', ink: '#A92F2F' },
  { key: 'archived', label: 'Archived', c: '#B4B9B0', bg: '#F1F2EF', ink: '#6B716A' },
];

export const QUOTE_STATUS = Object.fromEntries(QUOTE_STATUSES.map((s) => [s.key, s])) as Record<
  QuoteStatus,
  (typeof QUOTE_STATUSES)[number]
>;

export const quoteStatusOf = (q: Pick<QuoteRow, 'quoteStatus'>): QuoteStatus => q.quoteStatus ?? 'draft';

export const DECLINE_REASONS = [
  'Price',
  'Went with another contractor',
  'Work no longer needed',
  'No reply from the client',
  'Other',
];

const DAY = 864e5;
/** A quote is valid for 30 days from when it was sent. */
export const QUOTE_VALID_DAYS = 30;

export const validUntil = (q: Pick<QuoteRow, 'quoteSentAt'>) =>
  q.quoteSentAt ? Date.parse(q.quoteSentAt) + QUOTE_VALID_DAYS * DAY : null;

/** Sent and within a week of running out, or already run out. */
export const isExpiring = (q: Pick<QuoteRow, 'quoteStatus' | 'quoteSentAt'>, now: number) => {
  const v = validUntil(q);
  return quoteStatusOf(q) === 'sent' && v !== null && v - now <= 7 * DAY;
};

/** £1,240 (no pence), as the prototype's gbp0. */
export const gbp0 = (v: number) => `£${Math.round(v).toLocaleString('en-GB')}`;

/** A quote's price before VAT: its billable cost lines, else the quoted value. */
export const quoteValueOf = (job: JobDetail) => invoiceTotals(job.costLines ?? []).net || job.value || 0;

export const pillDataOf = (job: JobDetail): QuotePillData => ({ ...job, value: quoteValueOf(job) });
