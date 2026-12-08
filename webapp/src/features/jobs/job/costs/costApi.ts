import { useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '../../../../api/client';
import { jobKeys } from '../../jobsApi';

export type VatCode = 'std' | 'drc' | 'zero';

/** A row of JobCostLine, as included in GET /api/jobs/:id. */
export type CostLine = {
  id: number;
  jobId: number;
  sortOrder: number;
  /** quote, time, labour, sub, item, oneoff, app, van, po */
  kind: string;
  description: string;
  qty: number;
  unitCost: number;
  markupPct: number;
  unitSell: number;
  vatCode: VatCode;
  stockItemId: number | null;
  engineerId: number | null;
  tbc: boolean;
  billable: boolean;
  /** Set on lines that came from a purchase order. */
  poId: number | null;
  addedBy: string | null;
  createdAt: string;
};

export type CostLinePatch = Partial<
  Pick<CostLine, 'description' | 'qty' | 'unitCost' | 'markupPct' | 'unitSell' | 'vatCode' | 'billable'>
>;
export type NewCostLine = CostLinePatch & { kind: string; description: string };

/** Cost changes alter the job's value, so refresh the job and the list. */
function useRefresh() {
  const qc = useQueryClient();
  return () => qc.invalidateQueries({ queryKey: jobKeys.all });
}

export function useAddCostLine(jobId: number) {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: (line: NewCostLine) => api.post<CostLine>(`/jobs/${jobId}/cost-lines`, line),
    onSettled: refresh,
  });
}

export function useUpdateCostLine(jobId: number) {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: ({ id, patch }: { id: number; patch: CostLinePatch }) =>
      api.patch<CostLine>(`/jobs/${jobId}/cost-lines/${id}`, patch),
    onSettled: refresh,
  });
}

export function useDeleteCostLines(jobId: number) {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: async (ids: number[]) => {
      for (const id of ids) await api.delete(`/jobs/${jobId}/cost-lines/${id}`);
    },
    onSettled: refresh,
  });
}

/** Several lines changed one after another (bulk billable / VAT). */
export function useUpdateCostLines(jobId: number) {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: async (changes: { id: number; patch: CostLinePatch }[]) => {
      for (const c of changes) await api.patch(`/jobs/${jobId}/cost-lines/${c.id}`, c.patch);
    },
    onSettled: refresh,
  });
}
