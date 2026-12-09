import type { MailCopy } from '../../mail/ShowMail';
import type { QuoteFor, QuoteStatus } from '../../quotes/quotesApi';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../../../api/client';
import { jobKeys } from '../jobsApi';
import type { JobEngineer, JobListItem } from '../types';
import type { CostLine } from './costs/costApi';
import type { PurchaseOrder } from './po/poApi';
import type { Invoice } from './invoice/invoiceApi';

/** A visit as returned inside GET /api/jobs/:id. */
export type JobVisitDetail = {
  id: number;
  engineerId: number;
  engineer: JobEngineer & { isSubcontractor: boolean };
  /** YYYY-MM-DD */
  date: string;
  startTime: string;
  endTime: string;
  outcome: string;
  isReturn: boolean;
  travelStartedAt: string | null;
  arrivedAt: string | null;
  leftAt: string | null;
  travelMins: number;
  onSiteMins: number;
  workCarriedOut: string | null;
  officeOnlyNote: string | null;
  partsNeeded: string | null;
  customerName: string | null;
  customerPosition: string | null;
  customerSigUrl: string | null;
  engineerSigUrl: string | null;
  reportReviewed: boolean;
  reportSentAt: string | null;
};

/** A site asset on the job (JobAsset with its SiteAsset), and the engineer's service sheet for it. */
export type JobAssetDetail = {
  id: number;
  assetId: number;
  engineerNote: string | null;
  /** TODO until the sheet is filled in; DONE or PASS when it passed, REMEDIALS or FAIL when it failed. */
  formStatus: string;
  condition: string | null;
  remedialNotes: string | null;
  formDataJson: unknown;
  certificateHtml: string | null;
  completedBy: string | null;
  completedAt: string | null;
  asset: {
    id: number;
    assetTag: string;
    name: string;
    category: string;
    manufacturer: string | null;
    model: string | null;
    serialNumber: string | null;
    location: string | null;
    condition: string | null;
    warrantyUntil: string | null;
    ppmIntervalDays: number;
    lastServiceAt: string | null;
    nextServiceDue: string | null;
  };
};

export type JobActivity = {
  id: number;
  actorName: string;
  kind: string;
  message: string;
  /** A copy of the email, for kind "mail". */
  mailJson?: MailCopy | null;
  createdAt: string;
};

/** A document kept on the job (JobAttachment): photos, uploads, the invoice and credit note PDFs. */
export type JobAttachment = {
  id: number;
  kind: string;
  filename: string;
  mimeType: string;
  dataUrl: string;
  uploadedBy: string;
  /** Shown to the engineer on the mobile app. */
  visibleToEngineer: boolean;
  /** Job cards: which report it is, so saving again replaces it. */
  reportKey: string | null;
  createdAt: string;
};

/** GET /api/jobs/:idOrNumber (JobsRepository.findByIdOrNumber). Fields used so far. */
export type JobDetail = Omit<JobListItem, 'visits'> & {
  returnVisitDesc: string | null;
  extraWorksBy: string | null;
  officeNotesForEngineer: string | null;
  engineerNoteImportant: boolean;
  internalNotes: string | null;
  visits: JobVisitDetail[];
  activities: JobActivity[];
  costLines: CostLine[];
  purchaseOrders: PurchaseOrder[];
  invoices: Invoice[];
  attachments: JobAttachment[];
  jobAssets: JobAssetDetail[];
  extrasJson: unknown;
  /** Quotes only (type QUOTE). */
  quoteStatus: QuoteStatus | null;
  quoteFor: QuoteFor | null;
  quoteSentAt: string | null;
  convertedJobNo: number | null;
  quoteChasedAt: string | null;
  quoteRevision: number;
  /** The detail includes the whole client; these are the extra fields used. */
  client: { paymentTermsDays?: number; invoiceEmail?: string | null };
  site: { address?: string | null };
};

/** Fields PATCH /api/jobs/:id accepts that the job page edits. */
export type JobPatch = Partial<{
  name: string;
  quoteFor: QuoteFor;
  type: JobDetail['type'];
  category: string;
  clientId: number;
  siteId: number;
  status: JobDetail['status'];
  subStatus: string | null;
  priority: number;
  targetAt: string | null;
  noTarget: boolean;
  orderRef: string | null;
  description: string | null;
  ramsRequired: boolean;
  ramsSent: boolean;
  returnVisit: boolean;
  returnVisitDesc: string | null;
  extraWorks: boolean;
  extraWorksDesc: string | null;
  extraWorksBy: string | null;
  officeNotesForEngineer: string | null;
  engineerNoteImportant: boolean;
  internalNotes: string | null;
}>;

export const jobDetailKey = (jobNumber: number) => [...jobKeys.all, 'detail', jobNumber] as const;

/** Looks a job up by its job number (the API also accepts the internal id). */
export function useJob(jobNumber: number) {
  return useQuery({
    queryKey: jobDetailKey(jobNumber),
    queryFn: ({ signal }) => api.get<JobDetail>(`/jobs/${jobNumber}`, undefined, signal),
    enabled: Number.isInteger(jobNumber) && jobNumber > 0,
  });
}

export function useUpdateJob() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, patch }: { id: number; patch: JobPatch }) => api.patch<JobDetail>(`/jobs/${id}`, patch),
    // The API returns the updated job; use it straight away so the page doesn't show old values while refetching.
    onSuccess: (saved) => qc.setQueryData(jobDetailKey(saved.jobNumber), saved),
    onSettled: () => qc.invalidateQueries({ queryKey: jobKeys.all }),
  });
}

export function useAddJobNote() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, message }: { id: number; message: string }) =>
      api.post<JobActivity>(`/jobs/${id}/activities`, { message }),
    onSettled: () => qc.invalidateQueries({ queryKey: jobKeys.all }),
  });
}
