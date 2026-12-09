/**
 * Dashboard figures. The sample figures have been removed: every count is zero until the
 * dashboard is wired to the API.
 */

export type Bucket = { full: string; l: string; l2?: string; v: number };
export type Period = 'day' | 'week' | 'month';

const p2 = (n: number) => String(n).padStart(2, '0');
const dmy = (d: Date) => `${p2(d.getDate())}/${p2(d.getMonth() + 1)}/${String(d.getFullYear()).slice(2)}`;
const DOW = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** Empty buckets ending today: the last 14 days, 8 weeks (from Monday) and 6 months. */
function emptyBuckets(): Record<Period, Bucket[]> {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const day = Array.from({ length: 14 }, (_, i) => {
    const d = new Date(today);
    d.setDate(d.getDate() - (13 - i));
    return { full: dmy(d), l: DOW[d.getDay()], l2: String(d.getDate()), v: 0 };
  });
  const monday = new Date(today);
  monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7));
  const week = Array.from({ length: 8 }, (_, i) => {
    const d = new Date(monday);
    d.setDate(d.getDate() - 7 * (7 - i));
    return { full: `Week of ${dmy(d)}`, l: `${p2(d.getDate())}/${p2(d.getMonth() + 1)}`, v: 0 };
  });
  const month = Array.from({ length: 6 }, (_, i) => {
    const d = new Date(today.getFullYear(), today.getMonth() - (5 - i), 1);
    return { full: `${MON[d.getMonth()]} ${d.getFullYear()}`, l: MON[d.getMonth()], v: 0 };
  });
  return { day, week, month };
}

export const JOBS_LOGGED: Record<Period, Bucket[]> = emptyBuckets();
export const INVOICED: Record<Period, Bucket[]> = emptyBuckets();

/** The tiles and rows. */
export const DASH = {
  jobsOverdue: 0,
  ramsOutstanding: 0,
  reportsToReview: 0,
  readyToInvoice: { n: 0, value: '£0.00' },
  outstanding: { n: 0, value: '£0.00' },
  overdue: { n: 0, value: '£0.00' },
  waitingForPo: 0,
  draftQuotes: 0,
  awaitingApproval: { n: 0, value: '£0.00' },
  ppmsAutoLogged: 0,
  assetsOverdue: 0,
  posToReceive: { n: 0, value: '£0.00' },
  posInQuery: 0,
  supplierInvoicesToApprove: 0,
};

/** "Past their priority deadline…": the prototype's ATTN descriptions. */
export const ATTN_TEXT = {
  overdue: 'Past their priority deadline and not yet complete',
  rams: 'RAMS needed before the engineer can attend',
  ppm: 'Logged 14 days before due, last 7 days',
};
