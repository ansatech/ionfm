import { useQuery } from '@tanstack/react-query';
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
