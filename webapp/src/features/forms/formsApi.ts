import { useQuery } from '@tanstack/react-query';
import { api } from '../../api/client';

/** GET /forms row: a compliance certificate issued for a site (ComplianceForm). */
export type ComplianceForm = {
  id: number;
  certNumber: string;
  /** The certificate's category, e.g. "Fire alarm". */
  formType: string;
  siteId: number;
  jobId: number | null;
  engineer: string;
  status: string;
  notes: string | null;
  issuedAt: string;
  expiresAt: string | null;
  createdAt: string;
  site: { id: number; name: string; client: { name: string } };
  job: { id: number; jobNumber: number; name: string } | null;
};

export function useComplianceForms() {
  return useQuery({
    queryKey: ['forms', 'list'],
    queryFn: ({ signal }) => api.get<ComplianceForm[]>('/forms', undefined, signal),
  });
}
