import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../../api/client';
import type { ClientInvoice, ClientJob, ClientQuote } from '../clients/clientsApi';

/** Editable site fields (PATCH /sites/:id). */
export type SiteFields = {
  name: string;
  address: string | null;
  postcode: string | null;
  accessNotes: string | null;
  parkingNotes: string | null;
  keysLocation: string | null;
  inductionRequired: boolean;
  openingHours: string | null;
};

/** GET /sites row. */
export type SiteListRow = SiteFields & {
  id: number;
  clientId: number;
  client: { id: number; name: string };
  _count: { jobs: number; assets: number };
  openJobs: number;
  /** Soonest asset service date, if the site has assets. */
  nextService: string | null;
  overdueAssets: number;
};

export type SiteAsset = {
  id: number;
  assetTag: string;
  name: string;
  category: string;
  location: string | null;
  condition: string | null;
  status: string;
  lastServiceAt: string | null;
  nextServiceDue: string | null;
};

/** GET /sites/:id. */
export type SiteDetail = SiteListRow & {
  client: { id: number; name: string };
  assets: SiteAsset[];
  jobs: ClientJob[];
  quotes: ClientQuote[];
  invoices: ClientInvoice[];
};

export const siteKeys = {
  all: ['sites'] as const,
  list: ['sites', 'list'] as const,
  one: (id: number) => ['sites', 'one', id] as const,
};

export function useSiteList() {
  return useQuery({
    queryKey: siteKeys.list,
    queryFn: ({ signal }) => api.get<SiteListRow[]>('/sites', undefined, signal),
  });
}

export function useSite(id: number) {
  return useQuery({
    queryKey: siteKeys.one(id),
    queryFn: ({ signal }) => api.get<SiteDetail>(`/sites/${id}`, undefined, signal),
    enabled: Number.isFinite(id) && id > 0,
  });
}

/** Save some fields; the cached site updates at once. Client pages are refreshed too, as they list sites. */
export function useUpdateSite(id: number) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (patch: Partial<SiteFields>) => api.patch<SiteListRow>(`/sites/${id}`, patch),
    onMutate: async (patch) => {
      await qc.cancelQueries({ queryKey: siteKeys.one(id) });
      const before = qc.getQueryData<SiteDetail>(siteKeys.one(id));
      if (before) qc.setQueryData<SiteDetail>(siteKeys.one(id), { ...before, ...patch });
      return { before };
    },
    onError: (_e, _p, ctx) => {
      if (ctx?.before) qc.setQueryData(siteKeys.one(id), ctx.before);
    },
    onSettled: () => {
      qc.invalidateQueries({ queryKey: siteKeys.all });
      qc.invalidateQueries({ queryKey: ['clients'] });
    },
  });
}
