import { useQuery } from '@tanstack/react-query';
import { api } from '../../api/client';

export type Bucket = { full: string; l: string; l2?: string; v: number };
export type Period = 'day' | 'week' | 'month';

type Money = { n: number; value: number | null };

/** GET /dashboard/summary. Money values are null for anyone but directors and office. */
export type DashSummary = {
  money: boolean;
  series: { from: string; jobsByDay: Record<string, number>; invoicedByDay: Record<string, number> | null };
  tiles: {
    jobsOverdue: number;
    ramsOutstanding: number;
    reportsToReview: number;
    readyToInvoice: Money;
    outstanding: Money;
    overdue: Money;
    waitingForPo: number;
    draftQuotes: number;
    awaitingApproval: Money;
    ppmsAutoLogged: number;
    assetsOverdue: number;
    posToReceive: Money;
    posInQuery: number;
    supplierInvoicesToApprove: number;
  };
};

/** Shares the jobs cache root, so changing a job refreshes the dashboard. */
export const dashKey = ['jobs', 'dashboard'] as const;

export function useDashboard() {
  return useQuery({
    queryKey: dashKey,
    queryFn: ({ signal }) => api.get<DashSummary>('/dashboard/summary', undefined, signal),
    refetchInterval: 5 * 60_000,
  });
}

const p2 = (n: number) => String(n).padStart(2, '0');
const ymd = (d: Date) => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
const dmy = (d: Date) => `${p2(d.getDate())}/${p2(d.getMonth() + 1)}/${String(d.getFullYear()).slice(2)}`;
const DOW = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/**
 * Daily figures added up into the chart's buckets ending today (the prototype's dBuckets and dSeries):
 * the last 14 days, 8 weeks from Monday, or 6 months.
 */
export function series(per: Period, byDay: Record<string, number> | null | undefined): Bucket[] {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const B: (Bucket & { s: string; e: string })[] = [];
  if (per === 'day')
    for (let i = 13; i >= 0; i--) {
      const s = new Date(today);
      s.setDate(s.getDate() - i);
      const e = new Date(s);
      e.setDate(e.getDate() + 1);
      B.push({ s: ymd(s), e: ymd(e), l: DOW[s.getDay()], l2: String(s.getDate()), full: dmy(s), v: 0 });
    }
  else if (per === 'week') {
    const m = new Date(today);
    m.setDate(m.getDate() - ((m.getDay() + 6) % 7));
    for (let i = 7; i >= 0; i--) {
      const s = new Date(m);
      s.setDate(s.getDate() - 7 * i);
      const e = new Date(s);
      e.setDate(e.getDate() + 7);
      B.push({ s: ymd(s), e: ymd(e), l: `${p2(s.getDate())}/${p2(s.getMonth() + 1)}`, full: `Week of ${dmy(s)}`, v: 0 });
    }
  } else
    for (let i = 5; i >= 0; i--) {
      const s = new Date(today.getFullYear(), today.getMonth() - i, 1);
      const e = new Date(s.getFullYear(), s.getMonth() + 1, 1);
      B.push({ s: ymd(s), e: ymd(e), l: MON[s.getMonth()], full: `${MON[s.getMonth()]} ${s.getFullYear()}`, v: 0 });
    }
  for (const [d, v] of Object.entries(byDay ?? {})) {
    const b = B.find((x) => d >= x.s && d < x.e);
    if (b) b.v += v;
  }
  return B.map(({ s: _s, e: _e, ...b }) => b);
}

/** "Past their priority deadline…": the prototype's ATTN descriptions. */
export const ATTN_TEXT = {
  overdue: 'Past their priority deadline and not yet complete',
  rams: 'RAMS needed before the engineer can attend',
  ppm: 'Logged 14 days before due, last 7 days',
};
