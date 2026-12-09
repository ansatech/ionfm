import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../../api/client';
import type { RecordDocument } from '../records/documentsApi';
import type { AssetApi, AssetDetailApi, AssetPhotoApi } from './assetModel';

export const assetKeys = {
  all: ['assets'] as const,
  list: ['assets', 'list'] as const,
  one: (id: number) => ['assets', 'one', id] as const,
  docs: (id: number) => ['records', 'asset', id, 'documents'] as const,
  cert: (id: number, jaId: number) => ['assets', 'cert', id, jaId] as const,
};

export function useAssets() {
  return useQuery({
    queryKey: assetKeys.list,
    queryFn: ({ signal }) => api.get<AssetApi[]>('/assets', undefined, signal),
  });
}

export function useAsset(id: number) {
  return useQuery({
    queryKey: assetKeys.one(id),
    queryFn: ({ signal }) => api.get<AssetDetailApi>(`/assets/${id}`, undefined, signal),
    enabled: Number.isFinite(id) && id > 0,
  });
}

export function useNextAssetTag(enabled: boolean) {
  return useQuery({
    queryKey: ['assets', 'next-tag'],
    queryFn: ({ signal }) => api.get<{ assetTag: string }>('/assets/next-tag', undefined, signal),
    enabled,
    staleTime: 0,
  });
}

/** Asset fields as the API takes them; dates are 'YYYY-MM-DD', '' or null clears one. */
export type AssetInput = {
  siteId: number;
  assetTag: string;
  name: string;
  category: string;
  manufacturer: string | null;
  model: string | null;
  location: string | null;
  condition: string | null;
  description: string | null;
  ppmIntervalDays: number;
  lastServiceAt: string | null;
  nextServiceDue: string | null;
  installDate: string | null;
  warrantyUntil: string | null;
  replaceBy: string | null;
  parts: { n: string; q: number }[];
  mainPhotoId: number | null;
  photo: { name: string; mimeType?: string; dataUrl: string };
};

/** Refresh everything that shows assets: the list, the asset, sites and jobs. */
function useRefresh() {
  const qc = useQueryClient();
  return () => {
    qc.invalidateQueries({ queryKey: assetKeys.all });
    qc.invalidateQueries({ queryKey: ['sites'] });
    qc.invalidateQueries({ queryKey: ['jobs'] });
  };
}

export function useCreateAsset() {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: (body: Partial<AssetInput>) => api.post<AssetDetailApi>('/assets', body),
    onSuccess: refresh,
  });
}

export function useUpdateAsset(id: number) {
  const qc = useQueryClient();
  const refresh = useRefresh();
  return useMutation({
    mutationFn: (patch: Partial<Omit<AssetInput, 'photo'>>) => api.patch<AssetDetailApi>(`/assets/${id}`, patch),
    onSuccess: (a) => qc.setQueryData(assetKeys.one(id), a),
    onSettled: refresh,
  });
}

/** Log the asset's PPM job now. */
export function useLogPpm() {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: (id: number) => api.post<{ jobNumber: number; assets: number }>(`/assets/${id}/log-ppm`),
    onSettled: refresh,
  });
}

/** One job per site for the selected assets. */
export function useJobsFromAssets() {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: (assetIds: number[]) =>
      api.post<{ jobNumber: number; siteId: number; assets: number }[]>('/assets/jobs', { assetIds }),
    onSettled: refresh,
  });
}

export function usePhotoMutations(id: number) {
  const refresh = useRefresh();
  const add = useMutation({
    mutationFn: (files: { name: string; mimeType?: string; dataUrl: string }[]) =>
      api.post<AssetPhotoApi[]>(`/assets/${id}/photos`, files),
    onSettled: refresh,
  });
  const remove = useMutation({
    mutationFn: (docId: number) => api.delete(`/assets/${id}/photos/${docId}`),
    onSettled: refresh,
  });
  return { add, remove };
}

/* ---------- documents (records module, entity "asset") ---------- */

export function useAssetDocs(id: number) {
  return useQuery({
    queryKey: assetKeys.docs(id),
    queryFn: ({ signal }) => api.get<RecordDocument[]>(`/records/asset/${id}/documents`, undefined, signal),
    enabled: id > 0,
  });
}

type DocPatch = { name?: string; category?: string; visibleToEngineers?: boolean };

export function useAssetDocMutations(id: number) {
  const qc = useQueryClient();
  const key = assetKeys.docs(id);
  const refresh = () => qc.invalidateQueries({ queryKey: key });
  const add = useMutation({
    mutationFn: (body: {
      name: string;
      mimeType?: string;
      dataUrl: string;
      category: string;
      visibleToEngineers: boolean;
    }) => api.post<RecordDocument>(`/records/asset/${id}/documents`, body),
    onSettled: refresh,
  });
  const update = useMutation({
    mutationFn: ({ docId, patch }: { docId: number; patch: DocPatch }) =>
      api.patch<RecordDocument>(`/records/documents/${docId}`, patch),
    onMutate: async ({ docId, patch }) => {
      await qc.cancelQueries({ queryKey: key });
      const before = qc.getQueryData<RecordDocument[]>(key);
      if (before)
        qc.setQueryData(
          key,
          before.map((d) => (d.id === docId ? { ...d, ...patch } : d)),
        );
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

/* ---------- certificates ---------- */

/** GET /assets/:id/certificates/:jobAssetId: the finished sheet and its job. */
export type AssetCertApi = {
  id: number;
  formStatus: string;
  condition: string | null;
  remedialNotes: string | null;
  formDataJson: unknown;
  certificateHtml: string | null;
  completedBy: string | null;
  completedAt: string;
  job: {
    jobNumber: number;
    name: string;
    orderRef: string | null;
    poNumber: string | null;
    client: { name: string };
    site: { name: string; address: string | null; postcode: string | null };
    visits: {
      date: string;
      arrivedAt: string | null;
      leftAt: string | null;
      customerName: string | null;
      customerPosition: string | null;
      outcome: string;
    }[];
  };
};

export function useAssetCert(id: number, jobAssetId: number) {
  return useQuery({
    queryKey: assetKeys.cert(id, jobAssetId),
    queryFn: ({ signal }) => api.get<AssetCertApi>(`/assets/${id}/certificates/${jobAssetId}`, undefined, signal),
  });
}

/** The asset id for an asset number, for the QR label's link. */
export function useAssetByTag(tag: string) {
  return useQuery({
    queryKey: ['assets', 'tag', tag],
    queryFn: ({ signal }) => api.get<{ id: number }>(`/assets/by-tag/${encodeURIComponent(tag)}`, undefined, signal),
    retry: false,
  });
}
