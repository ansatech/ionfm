import type { PageKey } from '../../app/navigation';
import { useAllJobs } from '../../features/jobs/jobsApi';
import { isOpen } from '../../features/jobs/jobList';
import { useQuotes } from '../../features/quotes/quotesApi';
import { useInvoices } from '../../features/invoices/invoicesApi';
import { viewOf } from '../../features/invoices/invoiceMeta';

/** Sidebar counts from live data, as the prototype works them out: open jobs, sent quotes, overdue invoices. */
export function useNavBadges(): Partial<Record<PageKey, number>> {
  const jobs = useAllJobs().data;
  const quotes = useQuotes().data;
  const invoices = useInvoices().data;
  const now = Date.now();
  return {
    jobs: jobs?.filter(isOpen).length,
    quotes: quotes?.filter((q) => q.quoteStatus === 'sent').length,
    invoices: invoices?.items.filter((x) => viewOf(x, now) === 'overdue').length,
  };
}
