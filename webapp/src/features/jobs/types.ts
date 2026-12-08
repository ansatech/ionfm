import type { JobStatus, JobType } from '../../types/api';

/** Engineer as embedded in job list rows. */
export type JobEngineer = {
  id: number;
  code: string;
  name: string;
  avatarColor: string;
  isSubcontractor?: boolean;
};

/**
 * One row of GET /api/jobs `items` (JobsRepository.findAllNonQuote).
 * Dates arrive as ISO strings. Only the fields the list uses are typed.
 */
export type JobListItem = {
  id: number;
  jobNumber: number;
  type: JobType;
  name: string;
  description: string | null;
  category: string;
  orderRef: string | null;
  priority: number;
  clientPriority: string | null;
  status: JobStatus;
  subStatus: string | null;
  value: number;
  targetAt: string | null;
  scheduledAt: string | null;
  completedAt: string | null;
  createdAt: string;
  autoLogged: boolean;
  awaitingPo: boolean;
  ramsRequired: boolean;
  ramsSent: boolean;
  extraWorks: boolean;
  extraWorksDesc: string | null;
  returnVisit: boolean;
  whatsappGroup: boolean;
  poNumber: string | null;
  invoiceNumber: string | null;
  fromQuoteNo: number | null;
  noTarget: boolean;
  client: { id: number; name: string };
  site: { id: number; name: string; postcode: string | null; address: string | null };
  assignments: { engineerId: number; engineer: JobEngineer }[];
  visits: { engineerId: number; engineer: JobEngineer }[];
};

/** GET /api/jobs response. */
export type JobListResponse = {
  items: JobListItem[];
  counts: Record<JobStatus | 'ALL', number>;
  attention: { overdue: number; rams: number; awaitingPo: number; unassigned: number };
};

/** GET /api/clients row (fields used by the filter). */
export type ClientOption = { id: number; name: string };

/** GET /api/engineers row (fields used by the filter). */
export type EngineerOption = JobEngineer & { isSubcontractor: boolean; isActive: boolean };
