import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../../api/client';
import type { JobType } from '../../types/api';
import { jobKeys } from '../jobs/jobsApi';
import type { JobEngineer } from '../jobs/types';
import type { EmailPayload } from '../mail/mailTypes';

export type QuoteStatus = 'draft' | 'sent' | 'accepted' | 'declined' | 'archived';
export type QuoteFor = Exclude<JobType, 'QUOTE'>;

/** GET /api/jobs/quotes row: a job of type QUOTE. */
export type QuoteRow = {
  id: number;
  jobNumber: number;
  name: string;
  description: string | null;
  category: string;
  orderRef: string | null;
  createdAt: string;
  quoteStatus: QuoteStatus | null;
  quoteFor: QuoteFor | null;
  quoteSentAt: string | null;
  quoteChasedAt: string | null;
  quoteLostReason: string | null;
  quoteRevision: number;
  convertedJobNo: number | null;
  fromJobNo: number | null;
  /** Billable cost lines, or the quoted value when there are none. Before VAT. */
  quoteValue: number;
  client: { id: number; name: string };
  site: { id: number; name: string; postcode: string | null };
  assignments: { engineerId: number; engineer: JobEngineer }[];
  visits: { id: number; date: string; startTime: string; endTime: string; outcome: string; engineerId: number }[];
};

export const quoteKeys = { list: [...jobKeys.all, 'quotes'] as const };

export function useQuotes() {
  return useQuery({
    queryKey: quoteKeys.list,
    queryFn: ({ signal }) => api.get<QuoteRow[]>('/jobs/quotes', undefined, signal),
  });
}

export type QuoteStatusPatch = { quoteStatus: QuoteStatus; quoteLostReason?: string | null };

/** Change a quote's status; the list shows it at once. */
export function useSetQuoteStatus() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ jobNumber, patch }: { jobNumber: number; patch: QuoteStatusPatch }) =>
      api.patch(`/jobs/${jobNumber}`, patch),
    onMutate: async ({ jobNumber, patch }) => {
      await qc.cancelQueries({ queryKey: quoteKeys.list });
      const before = qc.getQueryData<QuoteRow[]>(quoteKeys.list);
      if (before)
        qc.setQueryData<QuoteRow[]>(
          quoteKeys.list,
          before.map((q) =>
            q.jobNumber === jobNumber
              ? {
                  ...q,
                  ...patch,
                  quoteSentAt:
                    patch.quoteStatus === 'sent' && !q.quoteSentAt ? new Date().toISOString() : q.quoteSentAt,
                }
              : q,
          ),
        );
      return { before };
    },
    onError: (_e, _v, ctx) => {
      if (ctx?.before) qc.setQueryData(quoteKeys.list, ctx.before);
    },
    onSettled: () => qc.invalidateQueries({ queryKey: jobKeys.all }),
  });
}

/** The quote was emailed (POST /jobs/:id/quote/sent). */
export function useQuoteSent() {
  const qc = useQueryClient();
  return useMutation({
    // The email itself is mocked for now: the API records the quote as sent to these addresses.
    mutationFn: ({ jobNumber, email }: { jobNumber: number; email: EmailPayload }) =>
      api.post(`/jobs/${jobNumber}/quote/sent`, { to: email.to.join(', ') }),
    onSettled: () => qc.invalidateQueries({ queryKey: jobKeys.all }),
  });
}

/** A sent quote was chased (POST /jobs/:id/quote/chase). */
export function useQuoteChase() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ jobNumber, email }: { jobNumber: number; email: EmailPayload }) =>
      api.post(`/jobs/${jobNumber}/quote/chase`, { to: email.to.join(', ') }),
    onSettled: () => qc.invalidateQueries({ queryKey: jobKeys.all }),
  });
}

/** The client accepted; with createJob the job is made from the quote (POST /jobs/:id/quote/accept). */
export function useQuoteAccept() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ jobNumber, orderRef, createJob }: { jobNumber: number; orderRef?: string; createJob: boolean }) =>
      api.post<{ job: { jobNumber: number } | null }>(`/jobs/${jobNumber}/quote/accept`, {
        ...(orderRef ? { orderRef } : {}),
        createJob,
      }),
    onSettled: () => qc.invalidateQueries({ queryKey: jobKeys.all }),
  });
}
