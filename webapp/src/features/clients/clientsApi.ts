import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../../api/client';
import type { JobStatus, JobType } from '../../types/api';

/** Editable client fields (PATCH /clients/:id). */
export type ClientFields = {
  name: string;
  accountRef: string | null;
  invoiceEmail: string | null;
  cisApplicable: boolean;
  paymentTermsDays: number;
  notes: string | null;
  vatNumber: string | null;
  companyNumber: string | null;
  website: string | null;
  phone: string | null;
  billingAddress: string | null;
  vatTreatment: string;
  poRule: string;
  calloutRate: number;
  hourlyRate: number;
};

export type ClientContactSummary = {
  name: string;
  role: string | null;
  email: string | null;
  phone: string | null;
};

/** GET /clients row. */
export type ClientRow = ClientFields & {
  id: number;
  _count: { sites: number; jobs: number };
  openJobs: number;
  owed: number;
  overdue: number;
  mainContact: ClientContactSummary | null;
};

export type ClientSite = {
  id: number;
  name: string;
  address: string | null;
  postcode: string | null;
  openingHours: string | null;
};

export type ClientJob = {
  id: number;
  jobNumber: number;
  type: JobType;
  name: string;
  status: JobStatus;
  subStatus: string | null;
  orderRef: string | null;
  value: number;
  createdAt: string;
  site: { id: number; name: string };
};

export type ClientQuote = {
  id: number;
  quoteNumber: string;
  title: string;
  status: string;
  total: number;
  createdAt: string;
};

export type ClientInvoice = {
  id: number;
  invoiceNumber: string;
  status: string;
  total: number;
  dueDate: string | null;
  sentAt: string | null;
  createdAt: string;
};

/** GET /clients/:id. */
export type ClientDetail = ClientRow & {
  sites: ClientSite[];
  jobs: ClientJob[];
  quotes: ClientQuote[];
  invoices: ClientInvoice[];
};

export const clientKeys = {
  all: ['clients'] as const,
  list: ['clients', 'list'] as const,
  one: (id: number) => ['clients', 'one', id] as const,
};

export function useClientList() {
  return useQuery({
    queryKey: clientKeys.list,
    queryFn: ({ signal }) => api.get<ClientRow[]>('/clients', undefined, signal),
  });
}

export function useClient(id: number) {
  return useQuery({
    queryKey: clientKeys.one(id),
    queryFn: ({ signal }) => api.get<ClientDetail>(`/clients/${id}`, undefined, signal),
    enabled: Number.isFinite(id) && id > 0,
  });
}

export function useAddClient() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: { name: string; phone?: string; invoiceEmail?: string }) =>
      api.post<ClientRow>('/clients', body),
    onSuccess: () => qc.invalidateQueries({ queryKey: clientKeys.all }),
  });
}

/** Save some fields; the cached client updates at once. */
export function useUpdateClient(id: number) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (patch: Partial<ClientFields>) => api.patch<ClientRow>(`/clients/${id}`, patch),
    onMutate: async (patch) => {
      await qc.cancelQueries({ queryKey: clientKeys.one(id) });
      const before = qc.getQueryData<ClientDetail>(clientKeys.one(id));
      if (before) qc.setQueryData<ClientDetail>(clientKeys.one(id), { ...before, ...patch });
      return { before };
    },
    onError: (_e, _p, ctx) => {
      if (ctx?.before) qc.setQueryData(clientKeys.one(id), ctx.before);
    },
    onSettled: () => qc.invalidateQueries({ queryKey: clientKeys.all }),
  });
}

/* ---------- contacts (records module), shared with sites ---------- */

export type RecordEntity = 'client' | 'site';

export type RecordContact = {
  id: number;
  name: string;
  role: string | null;
  email: string | null;
  phone: string | null;
  /** The kinds of email this contact gets. */
  functionsJson: string[] | null;
  /** Which of those kinds they are the main contact for. */
  mainForJson: Record<string, boolean> | null;
};

export const contactsKey = (type: RecordEntity, id: number) => ['records', type, id, 'contacts'] as const;

export function useContacts(type: RecordEntity, id: number) {
  return useQuery({
    queryKey: contactsKey(type, id),
    queryFn: ({ signal }) => api.get<RecordContact[]>(`/records/${type}/${id}/contacts`, undefined, signal),
    enabled: id > 0,
  });
}

export function useContactMutations(type: RecordEntity, id: number) {
  const qc = useQueryClient();
  const key = contactsKey(type, id);
  const refresh = () => {
    qc.invalidateQueries({ queryKey: key });
    qc.invalidateQueries({ queryKey: clientKeys.list });
  };
  const add = useMutation({
    mutationFn: (body: { name: string; functionsJson?: string[] }) =>
      api.post<RecordContact>(`/records/${type}/${id}/contacts`, body),
    onSettled: refresh,
  });
  const update = useMutation({
    mutationFn: ({ contactId, patch }: { contactId: number; patch: Partial<Omit<RecordContact, 'id'>> }) =>
      api.patch<RecordContact>(`/records/contacts/${contactId}`, patch),
    onMutate: async ({ contactId, patch }) => {
      await qc.cancelQueries({ queryKey: key });
      const before = qc.getQueryData<RecordContact[]>(key);
      if (before)
        qc.setQueryData<RecordContact[]>(
          key,
          before.map((c) => (c.id === contactId ? { ...c, ...patch } : c)),
        );
      return { before };
    },
    onError: (_e, _v, ctx) => {
      if (ctx?.before) qc.setQueryData(key, ctx.before);
    },
    onSettled: refresh,
  });
  const remove = useMutation({
    mutationFn: (contactId: number) => api.delete(`/records/contacts/${contactId}`),
    onSettled: refresh,
  });
  return { add, update, remove };
}
