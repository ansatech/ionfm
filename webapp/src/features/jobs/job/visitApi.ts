import { useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '../../../api/client';
import { jobKeys } from '../jobsApi';

export type VisitTimes = { date: string; startTime: string; endTime: string };

/** Visits change the job's status, schedule and engineers, so refresh the job and the list. */
function useRefresh() {
  const qc = useQueryClient();
  return () => qc.invalidateQueries({ queryKey: jobKeys.all });
}

export function useBookVisit(jobId: number) {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: (body: VisitTimes & { engineerIds: number[]; isReturn: boolean }) =>
      api.post(`/jobs/${jobId}/visits`, body),
    onSettled: refresh,
  });
}

export function useChangeVisit(jobId: number) {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: ({ id, patch }: { id: number; patch: Partial<VisitTimes> & { engineerId?: number } }) =>
      api.patch(`/jobs/${jobId}/visits/${id}`, patch),
    onSettled: refresh,
  });
}

export function useRemoveVisit(jobId: number) {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: (id: number) => api.delete(`/jobs/${jobId}/visits/${id}`),
    onSettled: refresh,
  });
}
