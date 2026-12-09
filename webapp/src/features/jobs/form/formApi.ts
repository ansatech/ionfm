import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../../../api/client';
import { jobKeys } from '../jobsApi';
import type { JobListItem } from '../types';

/** GET /api/clients row. */
export type ClientRow = { id: number; name: string; _count?: { sites: number; jobs: number } };

/** GET /api/sites?clientId= row. */
export type SiteRow = {
  id: number;
  clientId: number;
  name: string;
  address: string | null;
  postcode: string | null;
  openingHours: string | null;
};

export type NewClient = { name: string; invoiceEmail?: string; paymentTermsDays?: number };
export type NewSite = { clientId: number; name: string; address?: string; postcode?: string; openingHours?: string };

/** Body of POST /api/jobs (CreateJobDto), the fields the New job page sends. */
export type CreateJobBody = {
  type: JobListItem['type'];
  /** Quotes only: the kind of job the work becomes. */
  quoteFor?: Exclude<JobListItem['type'], 'QUOTE'>;
  name: string;
  category: string;
  clientId: number;
  siteId: number;
  priority: number;
  description?: string;
  orderRef?: string;
  value?: number;
  targetAt?: string;
  noTarget?: boolean;
  ramsRequired?: boolean;
  officeNotesForEngineer?: string;
  engineerNoteImportant?: boolean;
  internalNotes?: string;
  initialVisit?: { engineerIds: number[]; date: string; startTime?: string; endTime?: string };
};

const clientsKey = ['clients', 'list'] as const;
const sitesKey = (clientId: number) => ['sites', 'byClient', clientId] as const;

export function useClients() {
  return useQuery({
    queryKey: clientsKey,
    queryFn: ({ signal }) => api.get<ClientRow[]>('/clients', undefined, signal),
    staleTime: 60_000,
  });
}

/** Sites of one client; idle until a client is chosen. */
export function useClientSites(clientId: number | null) {
  return useQuery({
    queryKey: sitesKey(clientId ?? 0),
    queryFn: ({ signal }) => api.get<SiteRow[]>('/sites', { clientId: clientId! }, signal),
    enabled: clientId !== null,
    staleTime: 60_000,
  });
}

export function useCreateClient() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: NewClient) => api.post<ClientRow>('/clients', body),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['clients'] }),
  });
}

export function useCreateSite() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: NewSite) => api.post<SiteRow>('/sites', body),
    onSuccess: (s) => qc.invalidateQueries({ queryKey: sitesKey(s.clientId) }),
  });
}

export function useCreateJob() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: CreateJobBody) => api.post<JobListItem>('/jobs', body),
    onSuccess: () => qc.invalidateQueries({ queryKey: jobKeys.all }),
  });
}
