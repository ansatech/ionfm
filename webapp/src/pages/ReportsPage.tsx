import { useEffect, useState } from 'react';
import { Layout } from '../components/Layout';
import { AlertBanner } from '../components/ui';
import { api } from '../lib/api';
import { formatGBP } from '../lib/constants';

interface ReportSummary {
  totalJobs: number;
  byStatus: Record<string, number>;
  byType: Record<string, number>;
  slaPct: number;
  slaEligible: number;
  slaOnTime: number;
  financials: {
    totalJobValue: number;
    totalMaterialsCost: number;
    totalPoCost: number;
    grossMargin: number;
    marginPct: number;
    invoicedTotal: number;
    paidTotal: number;
    outstandingTotal: number;
  };
  assets: {
    total: number;
    byStatus: Record<string, number>;
  };
}

export function ReportsPage() {
  const [data, setData] = useState<ReportSummary | null>(null);
  const [err, setErr] = useState('');

  useEffect(() => {
    api<ReportSummary>('/reports/summary')
      .then(setData)
      .catch((e) => setErr(e instanceof Error ? e.message : 'Failed to load reports'));
  }, []);

  return (
    <Layout title="Analytics & Reports">
      <div className="space-y-5">
        {err && <AlertBanner type="err" text={err} />}

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="bg-white rounded-xl border border-[var(--line)] p-4">
            <div className="text-[11px] font-semibold uppercase text-[var(--muted)]">SLA Compliance</div>
            <div className="text-2xl font-bold text-[var(--limeInk)] mt-1">{data?.slaPct ?? 100}%</div>
            <div className="text-[11px] text-[var(--muted)] mt-0.5">
              {data?.slaOnTime ?? 0} / {data?.slaEligible ?? 0} on target
            </div>
          </div>
          <div className="bg-white rounded-xl border border-[var(--line)] p-4">
            <div className="text-[11px] font-semibold uppercase text-[var(--muted)]">Job P&amp;L Margin</div>
            <div className="text-2xl font-bold text-[var(--head)] mt-1">
              {data?.financials.marginPct ?? 0}%
            </div>
            <div className="text-[11px] text-[var(--muted)] mt-0.5">
              {formatGBP(data?.financials.grossMargin ?? 0)} gross margin
            </div>
          </div>
          <div className="bg-white rounded-xl border border-[var(--line)] p-4">
            <div className="text-[11px] font-semibold uppercase text-[var(--muted)]">Total Job Value</div>
            <div className="text-2xl font-bold text-[var(--head)] mt-1">
              {formatGBP(data?.financials.totalJobValue ?? 0)}
            </div>
            <div className="text-[11px] text-[var(--muted)] mt-0.5">
              Costs: {formatGBP((data?.financials.totalMaterialsCost ?? 0) + (data?.financials.totalPoCost ?? 0))}
            </div>
          </div>
          <div className="bg-white rounded-xl border border-[var(--line)] p-4">
            <div className="text-[11px] font-semibold uppercase text-[var(--muted)]">Invoices Paid</div>
            <div className="text-2xl font-bold text-[#1C6B3D] mt-1">
              {formatGBP(data?.financials.paidTotal ?? 0)}
            </div>
            <div className="text-[11px] text-[var(--muted)] mt-0.5">
              Outstanding: {formatGBP(data?.financials.outstandingTotal ?? 0)}
            </div>
          </div>
        </div>

        <div className="grid md:grid-cols-3 gap-4">
          <div className="bg-white rounded-xl border border-[var(--line)] p-4 space-y-2.5">
            <h3 className="text-sm font-bold text-[var(--head)]">Jobs by Status ({data?.totalJobs ?? 0})</h3>
            {Object.entries(data?.byStatus || {}).map(([k, v]) => (
              <div key={k} className="flex justify-between text-xs border-b border-[var(--line2)] pb-1.5">
                <span className="font-semibold text-[var(--ink)]">{k}</span>
                <span className="font-bold text-[var(--head)]">{v}</span>
              </div>
            ))}
          </div>

          <div className="bg-white rounded-xl border border-[var(--line)] p-4 space-y-2.5">
            <h3 className="text-sm font-bold text-[var(--head)]">Jobs by Type</h3>
            {Object.entries(data?.byType || {}).map(([k, v]) => (
              <div key={k} className="flex justify-between text-xs border-b border-[var(--line2)] pb-1.5">
                <span className="font-semibold text-[var(--ink)]">{k}</span>
                <span className="font-bold text-[var(--head)]">{v}</span>
              </div>
            ))}
          </div>

          <div className="bg-white rounded-xl border border-[var(--line)] p-4 space-y-2.5">
            <h3 className="text-sm font-bold text-[var(--head)]">
              Asset Compliance ({data?.assets.total ?? 0})
            </h3>
            {Object.entries(data?.assets.byStatus || {}).map(([k, v]) => (
              <div key={k} className="flex justify-between text-xs border-b border-[var(--line2)] pb-1.5">
                <span className="font-semibold text-[var(--ink)]">{k}</span>
                <span className="font-bold text-[var(--head)]">{v}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </Layout>
  );
}
