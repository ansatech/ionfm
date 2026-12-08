import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../../api/client';
import type { RecordEntity } from '../clients/clientsApi';

export type RecordDocument = {
  id: number;
  name: string;
  category: string;
  mimeType: string | null;
  /** The file itself, as a data: URL. */
  dataUrl: string | null;
  expiresAt: string | null;
  visibleToEngineers: boolean;
  uploadedBy: string;
  createdAt: string;
};

export type NewDocument = { name: string; mimeType?: string; dataUrl: string; visibleToEngineers?: boolean };

/** Largest file we send: the API takes 15 MB of JSON, and a data: URL is a third bigger than the file. */
export const MAX_DOC_BYTES = 10 * 1024 * 1024;

export const documentsKey = (type: RecordEntity, id: number) => ['records', type, id, 'documents'] as const;

export function useDocuments(type: RecordEntity, id: number) {
  return useQuery({
    queryKey: documentsKey(type, id),
    queryFn: ({ signal }) => api.get<RecordDocument[]>(`/records/${type}/${id}/documents`, undefined, signal),
  });
}

export function useDocumentMutations(type: RecordEntity, id: number) {
  const qc = useQueryClient();
  const key = documentsKey(type, id);
  const refresh = () => qc.invalidateQueries({ queryKey: key });
  const add = useMutation({
    mutationFn: (body: NewDocument) => api.post<RecordDocument>(`/records/${type}/${id}/documents`, body),
    onSettled: refresh,
  });
  const update = useMutation({
    mutationFn: ({ docId, patch }: { docId: number; patch: { visibleToEngineers?: boolean; name?: string } }) =>
      api.patch<RecordDocument>(`/records/documents/${docId}`, patch),
    onMutate: async ({ docId, patch }) => {
      await qc.cancelQueries({ queryKey: key });
      const before = qc.getQueryData<RecordDocument[]>(key);
      if (before)
        qc.setQueryData<RecordDocument[]>(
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

/** Read a picked file as a data: URL. */
export function readAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result));
    r.onerror = () => reject(r.error ?? new Error('Could not read the file'));
    r.readAsDataURL(file);
  });
}
