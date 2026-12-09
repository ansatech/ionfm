import { useQuery } from '@tanstack/react-query';
import { api } from '../../api/client';

export type ReportPeriod = '7' | '30' | '90' | 'all';

/** GET /reports/summary (directors and office only). */
export type ReportSummary = {
  period: ReportPeriod;
  kpis: {
    completed: number;
    logged: number;
    onTargetMet: number;
    onTargetTotal: number;
    invoicedNet: number;
    invoiceCount: number;
    outstanding: number;
    overdueCount: number;
    quotesWon: number;
    quotesLost: number;
  };
  byClient: { clientId: number; client: string; logged: number; completed: number; invoiced: number; outstanding: number }[];
  byEngineer: {
    engineerId: number;
    code: string;
    name: string;
    colour: string;
    visits: number;
    onSiteMins: number;
    travelMins: number;
  }[];
  byType: { type: 'CALL' | 'SERVICE' | 'PROJECT' | 'INSTALL'; count: number }[];
  ppmBySite: { siteId: number; site: string; client: string; assets: number; overdue: number; due30: number }[];
};

/** Shares the jobs cache root, so job changes refresh it. */
export function useReports(period: ReportPeriod, enabled: boolean) {
  return useQuery({
    queryKey: ['jobs', 'reports', period],
    queryFn: ({ signal }) => api.get<ReportSummary>('/reports/summary', { period }, signal),
    placeholderData: (prev) => prev,
    enabled,
  });
}
