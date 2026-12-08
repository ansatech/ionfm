import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../../api/client';
import type { JobStatus } from '../../types/api';
import type { ClientOption, EngineerOption, JobListItem, JobListResponse } from './types';

export const jobKeys = {
  all: ['jobs'] as const,
  list: ['jobs', 'list'] as const,
};

/**
 * Every non-quote job, archived included. The API already loads all jobs per
 * request and leaves out archived ones unless asked, so this fetches the
 * active list and the archived list together and filters in the browser,
 * which gives the prototype's instant tabs, counts and multi-select filters.
 */
export function useAllJobs() {
  return useQuery({
    queryKey: jobKeys.list,
    queryFn: async ({ signal }): Promise<JobListItem[]> => {
      const [active, archived] = await Promise.all([
        api.get<JobListResponse>('/jobs', undefined, signal),
        api.get<JobListResponse>('/jobs', { status: 'ARCHIVED' }, signal),
      ]);
      return [...active.items, ...archived.items];
    },
  });
}

export function useClientOptions() {
  return useQuery({
    queryKey: ['clients', 'options'],
    queryFn: ({ signal }) => api.get<ClientOption[]>('/clients', undefined, signal),
    staleTime: 5 * 60_000,
  });
}

export function useEngineerOptions() {
  return useQuery({
    queryKey: ['engineers', 'options'],
    queryFn: ({ signal }) => api.get<EngineerOption[]>('/engineers', undefined, signal),
    staleTime: 5 * 60_000,
  });
}

type StatusChange = { status: JobStatus; subStatus: string | null };

/** PATCH one job's status (the backend logs the change and sets completedAt). */
export function useSetJobStatus() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...change }: StatusChange & { id: number }) => api.patch<unknown>(`/jobs/${id}`, change),
    onSettled: () => qc.invalidateQueries({ queryKey: jobKeys.all }),
  });
}

/** Move several jobs to one status. */
export function useBulkJobStatus() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ jobIds, ...change }: StatusChange & { jobIds: number[] }) =>
      api.post<{ updated: number }>('/jobs/bulk-status', { jobIds, ...change }),
    onSettled: () => qc.invalidateQueries({ queryKey: jobKeys.all }),
  });
}
