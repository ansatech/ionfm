import { useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '../../../../api/client';
import { jobKeys } from '../../jobsApi';
import type { JobAttachment } from '../jobApi';

/** Job documents (JobAttachment): upload, rename, show to the engineer, delete. */
function useDocMutation<V, R>(fn: (v: V) => Promise<R>) {
  const qc = useQueryClient();
  return useMutation({ mutationFn: fn, onSettled: () => qc.invalidateQueries({ queryKey: jobKeys.all }) });
}

export type NewDocument = { filename: string; mimeType: string; dataUrl: string; kind?: 'photo' | 'doc' | 'sap' };

export const useUploadJobDocument = (jobId: number) =>
  useDocMutation((f: NewDocument) =>
    api.post<JobAttachment>(`/jobs/${jobId}/attachments`, {
      ...f,
      kind: f.kind ?? (f.mimeType.startsWith('image/') || f.mimeType.startsWith('video/') ? 'photo' : 'doc'),
    }),
  );

export const useUpdateJobDocument = (jobId: number) =>
  useDocMutation(({ id, patch }: { id: number; patch: { filename?: string; visibleToEngineer?: boolean } }) =>
    api.patch<JobAttachment>(`/jobs/${jobId}/attachments/${id}`, patch),
  );

export const useDeleteJobDocument = (jobId: number) =>
  useDocMutation((id: number) => api.delete<{ ok: true }>(`/jobs/${jobId}/attachments/${id}`));
