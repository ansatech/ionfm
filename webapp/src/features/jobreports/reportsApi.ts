import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../../api/client';
import type { JobStatus, JobType } from '../../types/api';
import { jobKeys } from '../jobs/jobsApi';
import type { EmailPayload } from '../mail/mailTypes';

/** A finished visit in the queue (GET /api/job-reports). */
export type QueueVisit = {
  id: number;
  engineerId: number;
  engineer: { id: number; code: string; name: string; avatarColor: string };
  date: string;
  outcome: string;
  arrivedAt: string | null;
  leftAt: string | null;
  workCarriedOut: string | null;
  reportReviewed: boolean;
  reportSentAt: string | null;
};

/** One report to review: a job's finished visits on one day. */
export type QueueGroup = {
  key: string;
  date: string;
  job: {
    id: number;
    jobNumber: number;
    type: JobType;
    name: string;
    category: string;
    orderRef: string | null;
    status: JobStatus;
    subStatus: string | null;
    client: { id: number; name: string };
    site: { id: number; name: string; address: string | null; postcode: string | null };
  };
  visits: QueueVisit[];
};

/** Under jobKeys.all, so a visit finished or a report saved anywhere refreshes the queue. */
export const reportKeys = { queue: [...jobKeys.all, 'job-reports'] as const };

export function useReportQueue() {
  return useQuery({
    queryKey: reportKeys.queue,
    queryFn: ({ signal }) => api.get<{ items: QueueGroup[] }>('/job-reports', undefined, signal),
    refetchInterval: 60_000,
  });
}

/** Job reports waiting to be checked and sent, for the top bar (0 while loading or with none). */
export const useReportsToReview = () => useReportQueue().data?.items.length ?? 0;

export type SaveReport = {
  jobId: number;
  visits: { id: number; travelStartedAt?: string; arrivedAt?: string; leftAt?: string; workCarriedOut?: string }[];
  fileName: string;
  reportKey: string;
  pdfDataUrl: string;
  master?: boolean;
  email?: EmailPayload;
};

/** Saves the job card to the job's documents, with the checked times and notes, and emails it if asked. */
export function useSaveReport() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (r: SaveReport) => api.post<{ ok: true; attachmentId: number; sent: boolean }>('/job-reports', r),
    onSettled: () => qc.invalidateQueries({ queryKey: jobKeys.all }),
  });
}
