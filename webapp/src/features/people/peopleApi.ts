import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useCurrentUser } from '../../api/auth';
import { api } from '../../api/client';
import type { JobStatus, UserRole } from '../../types/api';

/* Staff and subcontractors: both are engineers in the API (isSubcontractor tells them apart). */

export type AbsenceType = 'LEAVE' | 'SICK' | 'TRAINING' | 'CUSTOM';

export type ApiAbsence = {
  id: number;
  engineerId: number;
  date: string;
  type: AbsenceType;
  startTime: string | null;
  endTime: string | null;
  note: string | null;
};

/** A licence or ticket (qualsJson). `id` ties uploaded files to it. */
export type Qual = { id: string; name: string; no: string; exp: string; show: boolean };
/** A piece of van equipment (kitJson). */
export type Kit = { id: string; name: string; due: string; on: boolean; show: boolean; po: string; serial: string };
/** What the engineer can do in the app (permissionsJson). `role` is the label shown, such as Lead engineer. */
export type Perm = { po?: boolean; poLimit?: number; poNoLimit?: boolean; values?: boolean; role?: string };

/** Fields that can be saved with PATCH /engineers/:id. Private ones are left out for engineers. */
export type EngineerFields = {
  name: string;
  avatarColor: string;
  trade: string | null;
  position: string | null;
  contactName: string | null;
  email: string | null;
  phone: string | null;
  hourlyRate: number;
  costRate: number;
  chargeRate: number;
  overtimeMultiplier: number;
  calloutRate: number | null;
  contractedHours: number;
  vanReg: string | null;
  vehicleModel: string | null;
  motDue: string | null;
  serviceDue: string | null;
  taxDue: string | null;
  insuranceDue: string | null;
  fuelCard: string | null;
  trackerRef: string | null;
  poLimit: number;
  qualsJson: Qual[] | null;
  kitJson: Kit[] | null;
  permissionsJson: Perm | null;
  annualLeaveAllowance: number;
  isActive: boolean;
  address: string | null;
  dateOfBirth: string | null;
  niNumber: string | null;
  payrollNo: string | null;
  startDate: string | null;
  emergencyName: string | null;
  emergencyRelation: string | null;
  emergencyPhone: string | null;
  bankAccountName: string | null;
  bankSortCode: string | null;
  bankAccountNo: string | null;
  notes: string | null;
  vatNumber: string | null;
  companyNumber: string | null;
  website: string | null;
  utr: string | null;
  cisStatus: string | null;
  paymentTerms: string | null;
  insuranceCover: string | null;
  rateNote: string | null;
};

export type LinkedUser = { id: number; email: string; role: UserRole; isActive: boolean };

/** GET /engineers row. */
export type EngineerRow = EngineerFields & {
  id: number;
  code: string;
  isSubcontractor: boolean;
  userId: number | null;
  user: LinkedUser | null;
  absences: ApiAbsence[];
  openJobs: number;
  invoicesToApprove: number;
  _count: { assignments: number; visits: number; subInvoices: number };
};

export type EngineerVisit = {
  id: number;
  date: string;
  startTime: string;
  endTime: string;
  outcome: string;
  arrivedAt: string | null;
  leftAt: string | null;
  job: {
    id: number;
    jobNumber: number;
    name: string;
    status: JobStatus;
    client: { id: number; name: string };
    site: { id: number; name: string };
  };
};

export type SubInvoice = {
  id: number;
  invoiceNumber: string;
  worksOrderNo: string | null;
  worksOrderValue: number;
  amount: number;
  issuedAt: string;
  status: 'Logged' | 'Approved' | 'Paid';
  job: { id: number; jobNumber: number; name: string } | null;
};

/** GET /engineers/:id. */
export type EngineerDetail = EngineerRow & { visits: EngineerVisit[]; subInvoices: SubInvoice[] };

export const peopleKeys = {
  all: ['engineers'] as const,
  list: (subs: boolean) => ['engineers', 'people', subs ? 'subs' : 'staff'] as const,
  one: (id: number) => ['engineers', 'people', 'one', id] as const,
};

export function useEngineerList(subs: boolean) {
  return useQuery({
    queryKey: peopleKeys.list(subs),
    queryFn: ({ signal }) =>
      api.get<EngineerRow[]>('/engineers', { subcontractors: subs ? 'true' : 'false' }, signal),
  });
}

export function useEngineer(id: number) {
  return useQuery({
    queryKey: peopleKeys.one(id),
    queryFn: ({ signal }) => api.get<EngineerDetail>(`/engineers/${id}`, undefined, signal),
    enabled: id > 0,
  });
}

/** Everything cached about engineers (lists, pickers, the schedule) is refreshed after a change. */
function useRefresh() {
  const qc = useQueryClient();
  return () => {
    qc.invalidateQueries({ queryKey: peopleKeys.all });
    qc.invalidateQueries({ queryKey: ['jobs', 'schedule'] });
  };
}

export type NewEngineer = Partial<EngineerFields> & { name: string; isSubcontractor?: boolean };

export function useAddEngineer() {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: (body: NewEngineer) => api.post<EngineerRow>('/engineers', body),
    onSuccess: refresh,
  });
}

/** Save some fields; the cached record updates at once and goes back if the server refuses. */
export function useUpdateEngineer(id: number) {
  const qc = useQueryClient();
  const refresh = useRefresh();
  const key = peopleKeys.one(id);
  return useMutation({
    mutationFn: (patch: Partial<EngineerFields>) => api.patch<EngineerRow>(`/engineers/${id}`, patch),
    onMutate: async (patch) => {
      await qc.cancelQueries({ queryKey: key });
      const before = qc.getQueryData<EngineerDetail>(key);
      if (before) qc.setQueryData<EngineerDetail>(key, { ...before, ...patch });
      return { before };
    },
    onError: (_e, _p, ctx) => {
      if (ctx?.before) qc.setQueryData(key, ctx.before);
    },
    onSettled: refresh,
  });
}

export function useDeleteEngineer() {
  const refresh = useRefresh();
  return useMutation({ mutationFn: (id: number) => api.delete(`/engineers/${id}`), onSuccess: refresh });
}

export type NewAbsence = { date: string; type: AbsenceType; startTime?: string; endTime?: string; note?: string };

export function useAbsenceMutations(id: number) {
  const refresh = useRefresh();
  const add = useMutation({
    mutationFn: async (list: NewAbsence[]) => {
      for (const a of list) await api.post(`/engineers/${id}/absences`, a);
    },
    onSettled: refresh,
  });
  const remove = useMutation({
    mutationFn: (absenceId: number) => api.delete(`/engineers/${id}/absences/${absenceId}`),
    onSettled: refresh,
  });
  return { add, remove };
}

export type NewSubInvoice = {
  invoiceNumber: string;
  jobNumber?: number;
  worksOrderNo?: string;
  worksOrderValue?: number;
  amount: number;
  issuedAt?: string;
};

export function useSubInvoiceMutations(id: number) {
  const refresh = useRefresh();
  const add = useMutation({
    mutationFn: (body: NewSubInvoice) => api.post<SubInvoice>(`/engineers/${id}/invoices`, body),
    onSettled: refresh,
  });
  const setStatus = useMutation({
    mutationFn: ({ invId, status }: { invId: number; status: SubInvoice['status'] }) =>
      api.patch<SubInvoice>(`/engineers/${id}/invoices/${invId}`, { status }),
    onSettled: refresh,
  });
  return { add, setStatus };
}

/* ---------- login accounts (/users) ---------- */

export type NewUser = { email: string; name: string; password: string; role: UserRole; engineerId: number };
export type UserPatch = { email?: string; name?: string; role?: UserRole; isActive?: boolean; password?: string };

export function useUserMutations() {
  const refresh = useRefresh();
  const create = useMutation({ mutationFn: (body: NewUser) => api.post('/users', body), onSuccess: refresh });
  const update = useMutation({
    mutationFn: ({ userId, patch }: { userId: number; patch: UserPatch }) => api.patch(`/users/${userId}`, patch),
    onSettled: refresh,
  });
  return { create, update };
}

/* ---------- documents and contacts (/records) ---------- */

/** Records kept against staff and subcontractors. */
export type PeopleEntity = 'engineer' | 'subcontractor';

export type PeopleDoc = {
  id: number;
  name: string;
  /** doc, vehicle, or qual:<id> / kit:<id> for files on a licence or piece of kit. */
  category: string;
  mimeType: string | null;
  dataUrl: string | null;
  expiresAt: string | null;
  visibleToEngineers: boolean;
  uploadedBy: string;
  createdAt: string;
};

export const peopleDocsKey = (type: PeopleEntity, id: number) => ['records', type, id, 'documents'] as const;

export function usePeopleDocs(type: PeopleEntity, id: number) {
  return useQuery({
    queryKey: peopleDocsKey(type, id),
    queryFn: ({ signal }) => api.get<PeopleDoc[]>(`/records/${type}/${id}/documents`, undefined, signal),
    enabled: id > 0,
  });
}

export type DocPatch = { name?: string; visibleToEngineers?: boolean; expiresAt?: string | null };

export function usePeopleDocMutations(type: PeopleEntity, id: number) {
  const qc = useQueryClient();
  const key = peopleDocsKey(type, id);
  const refresh = () => qc.invalidateQueries({ queryKey: key });
  const add = useMutation({
    mutationFn: (body: {
      name: string;
      category: string;
      mimeType?: string;
      dataUrl: string;
      visibleToEngineers?: boolean;
      expiresAt?: string;
    }) => api.post<PeopleDoc>(`/records/${type}/${id}/documents`, body),
    onSettled: refresh,
  });
  const update = useMutation({
    mutationFn: ({ docId, patch }: { docId: number; patch: DocPatch }) =>
      api.patch<PeopleDoc>(`/records/documents/${docId}`, patch),
    onMutate: async ({ docId, patch }) => {
      await qc.cancelQueries({ queryKey: key });
      const before = qc.getQueryData<PeopleDoc[]>(key);
      if (before) qc.setQueryData<PeopleDoc[]>(key, before.map((d) => (d.id === docId ? { ...d, ...patch } : d)));
      return { before };
    },
    onError: (_e, _v, ctx) => {
      if (ctx?.before) qc.setQueryData(key, ctx.before);
    },
    onSettled: refresh,
  });
  const remove = useMutation({
    mutationFn: (docId: number) => api.delete(`/records/documents/${docId}`),
    onSettled: refresh,
  });
  return { add, update, remove };
}

export type PeopleContact = {
  id: number;
  name: string;
  role: string | null;
  email: string | null;
  phone: string | null;
  functionsJson: string[] | null;
  mainForJson: Record<string, boolean> | null;
};

export const peopleContactsKey = (type: PeopleEntity, id: number) => ['records', type, id, 'contacts'] as const;

export function usePeopleContacts(type: PeopleEntity, id: number) {
  return useQuery({
    queryKey: peopleContactsKey(type, id),
    queryFn: ({ signal }) => api.get<PeopleContact[]>(`/records/${type}/${id}/contacts`, undefined, signal),
    enabled: id > 0,
  });
}

export function usePeopleContactMutations(type: PeopleEntity, id: number) {
  const qc = useQueryClient();
  const key = peopleContactsKey(type, id);
  const refresh = () => qc.invalidateQueries({ queryKey: key });
  const add = useMutation({
    mutationFn: (body: { name: string; role?: string; email?: string; functionsJson?: string[] }) =>
      api.post<PeopleContact>(`/records/${type}/${id}/contacts`, body),
    onSettled: refresh,
  });
  const update = useMutation({
    mutationFn: ({ contactId, patch }: { contactId: number; patch: Partial<Omit<PeopleContact, 'id'>> }) =>
      api.patch<PeopleContact>(`/records/contacts/${contactId}`, patch),
    onMutate: async ({ contactId, patch }) => {
      await qc.cancelQueries({ queryKey: key });
      const before = qc.getQueryData<PeopleContact[]>(key);
      if (before)
        qc.setQueryData<PeopleContact[]>(key, before.map((c) => (c.id === contactId ? { ...c, ...patch } : c)));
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

/** Directors and office managers see payroll and rates. */
export function useIsOffice() {
  const role = useCurrentUser().data?.role;
  return role === 'DIRECTOR' || role === 'OFFICE';
}

/** The record id from the address: a number, or an engineer's code (older links use the code). */
export function useRecordId(param: string | undefined, subs: boolean) {
  const raw = param ?? '';
  const byNumber = /^\d+$/.test(raw) ? Number(raw) : 0;
  const list = useEngineerList(subs);
  if (byNumber) return { id: byNumber, waiting: false };
  const hit = list.data?.find((e) => e.code.toUpperCase() === raw.toUpperCase());
  return { id: hit?.id ?? 0, waiting: list.isPending };
}

/** Open an uploaded file in a new tab. */
export async function openDoc(d: PeopleDoc) {
  if (!d.dataUrl) return;
  const w = window.open('', '_blank');
  const blob = await (await fetch(d.dataUrl)).blob();
  const url = URL.createObjectURL(blob);
  if (w) w.location.href = url;
  else {
    const a = document.createElement('a');
    a.href = url;
    a.download = d.name;
    a.click();
  }
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
