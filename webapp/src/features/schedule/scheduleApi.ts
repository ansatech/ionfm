import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../../api/client';
import type { JobStatus, JobType } from '../../types/api';

export type AbsenceType = 'LEAVE' | 'SICK' | 'TRAINING' | 'CUSTOM';

export type ScheduleVisit = {
  id: number;
  engineerId: number;
  date: string;
  startTime: string;
  endTime: string;
  outcome: string;
  isReturn: boolean;
  /** Locked visits stay put: no dragging, moving or selecting. */
  locked: boolean;
  scheduleNote: string | null;
  job: {
    id: number;
    jobNumber: number;
    type: JobType;
    name: string;
    status: JobStatus;
    subStatus: string | null;
    ramsRequired: boolean;
    ramsSent: boolean;
    client: { id: number; name: string };
    site: { id: number; name: string; postcode: string | null; address: string | null };
  };
};

export type ScheduleAbsence = {
  id: number;
  engineerId: number;
  date: string;
  type: AbsenceType;
  startTime: string | null;
  endTime: string | null;
  note: string | null;
};

export type ScheduleResponse = { visits: ScheduleVisit[]; absences: ScheduleAbsence[] };

/** Visits share the jobs cache root, so booking from a job page refreshes the diary too. */
export const scheduleKey = (from: string, to: string) => ['jobs', 'schedule', from, to] as const;

/** GET /jobs/visits/schedule: visits (non-archived jobs) and absences, `from` to `to` inclusive. */
export function useSchedule(from: string, to: string) {
  return useQuery({
    queryKey: scheduleKey(from, to),
    queryFn: ({ signal }) => api.get<ScheduleResponse>('/jobs/visits/schedule', { from, to }, signal),
    placeholderData: (prev) => prev,
  });
}

export type VisitMove = { date?: string; startTime?: string; endTime?: string; engineerId?: number };

/**
 * Move a visit to another time, day or engineer. The diary shows the move at once and puts it
 * back if the server refuses (for example because the engineer is off).
 */
export function useMoveVisit(from: string, to: string) {
  const qc = useQueryClient();
  const key = scheduleKey(from, to);
  return useMutation({
    mutationFn: ({ visit, patch }: { visit: ScheduleVisit; patch: VisitMove }) =>
      api.patch(`/jobs/${visit.job.id}/visits/${visit.id}`, patch),
    onMutate: async ({ visit, patch }) => {
      await qc.cancelQueries({ queryKey: key });
      const before = qc.getQueryData<ScheduleResponse>(key);
      if (before) {
        qc.setQueryData<ScheduleResponse>(key, {
          ...before,
          visits: before.visits.map((v) => (v.id === visit.id ? { ...v, ...patch } : v)),
        });
      }
      return { before };
    },
    onError: (_e, _v, ctx) => {
      if (ctx?.before) qc.setQueryData(key, ctx.before);
    },
    onSettled: () => qc.invalidateQueries({ queryKey: ['jobs'] }),
  });
}

export type NewAbsence = {
  engineerId: number;
  date: string;
  type: AbsenceType;
  startTime?: string;
  endTime?: string;
  note?: string;
};

/** Add one absence per day (POST /engineers/:id/absences for each). */
export function useAddAbsences() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (list: NewAbsence[]) => {
      for (const { engineerId, ...body } of list) await api.post(`/engineers/${engineerId}/absences`, body);
    },
    onSettled: () => qc.invalidateQueries({ queryKey: ['jobs', 'schedule'] }),
  });
}

export function useRemoveAbsence() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (a: ScheduleAbsence) => api.delete(`/engineers/${a.engineerId}/absences/${a.id}`),
    onSettled: () => qc.invalidateQueries({ queryKey: ['jobs', 'schedule'] }),
  });
}

export type BulkMove = { id: number } & VisitMove;

/** Patch visits in the cached week at once, for an immediate diary update. */
function useOptimistic(from: string, to: string) {
  const qc = useQueryClient();
  const key = scheduleKey(from, to);
  return {
    qc,
    apply: async (patches: Map<number, Partial<ScheduleVisit>>) => {
      await qc.cancelQueries({ queryKey: key });
      const before = qc.getQueryData<ScheduleResponse>(key);
      if (before) {
        qc.setQueryData<ScheduleResponse>(key, {
          ...before,
          visits: before.visits.map((v) => (patches.has(v.id) ? { ...v, ...patches.get(v.id) } : v)),
        });
      }
      return { before };
    },
    restore: (ctx: { before?: ScheduleResponse } | undefined) => {
      if (ctx?.before) qc.setQueryData(key, ctx.before);
    },
  };
}

/** POST /jobs/visits/move: move several visits together; the server moves all or none. */
export function useMoveVisits(from: string, to: string) {
  const o = useOptimistic(from, to);
  return useMutation({
    mutationFn: (moves: BulkMove[]) => api.post<{ moved: number }>('/jobs/visits/move', { moves }),
    onMutate: (moves) => o.apply(new Map(moves.map(({ id, ...patch }) => [id, patch]))),
    onError: (_e, _v, ctx) => o.restore(ctx),
    onSettled: () => o.qc.invalidateQueries({ queryKey: ['jobs'] }),
  });
}

/** Lock, unlock or set the schedule note on a visit. */
export function useEditVisit(from: string, to: string) {
  const o = useOptimistic(from, to);
  return useMutation({
    mutationFn: ({
      visit,
      patch,
    }: {
      visit: ScheduleVisit;
      patch: { locked?: boolean; scheduleNote?: string | null };
    }) => api.patch(`/jobs/${visit.job.id}/visits/${visit.id}`, patch),
    onMutate: ({ visit, patch }) => o.apply(new Map([[visit.id, patch]])),
    onError: (_e, _v, ctx) => o.restore(ctx),
    onSettled: () => o.qc.invalidateQueries({ queryKey: ['jobs'] }),
  });
}

/** Take a visit off the schedule (DELETE /jobs/:id/visits/:vid). */
export function useDeleteVisit() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (visit: ScheduleVisit) => api.delete(`/jobs/${visit.job.id}/visits/${visit.id}`),
    onSettled: () => qc.invalidateQueries({ queryKey: ['jobs'] }),
  });
}
