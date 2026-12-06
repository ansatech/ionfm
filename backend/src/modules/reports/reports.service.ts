import { Injectable } from '@nestjs/common';
import { ReportsRepository } from './reports.repository';

@Injectable()
export class ReportsService {
  constructor(private readonly repo: ReportsRepository) {}

  async summary() {
    const [jobs, invoices, assets] = await Promise.all([
      this.repo.findAllJobs(),
      this.repo.findAllInvoices(),
      this.repo.findAllAssets(),
    ]);

    const byStatus: Record<string, number> = {};
    const byType: Record<string, number> = {};
    let totalJobValue = 0;
    let totalMaterialsCost = 0;
    let totalPoCost = 0;
    let slaEligible = 0;
    let slaOnTime = 0;

    for (const j of jobs) {
      byStatus[j.status] = (byStatus[j.status] || 0) + 1;
      byType[j.type] = (byType[j.type] || 0) + 1;
      totalJobValue += j.value || 0;
      for (const m of j.materials) {
        totalMaterialsCost += m.qty * m.unitPrice;
      }
      for (const po of j.purchaseOrders) {
        if (po.status !== 'CANCELLED') totalPoCost += po.total || 0;
      }
      if (j.targetAt && j.completedAt) {
        slaEligible++;
        if (j.completedAt <= j.targetAt) slaOnTime++;
      }
    }

    const totalCost = totalMaterialsCost + totalPoCost;
    const grossMargin = totalJobValue - totalCost;
    const marginPct = totalJobValue > 0 ? Math.round((grossMargin / totalJobValue) * 100) : 0;
    const slaPct = slaEligible > 0 ? Math.round((slaOnTime / slaEligible) * 100) : 100;

    let invoicedTotal = 0;
    let paidTotal = 0;
    for (const inv of invoices) {
      if (inv.status === 'VOID') continue;
      invoicedTotal += inv.total;
      if (inv.status === 'PAID') paidTotal += inv.total;
    }

    const assetBreakdown: Record<string, number> = {};
    for (const a of assets) {
      assetBreakdown[a.status] = (assetBreakdown[a.status] || 0) + 1;
    }

    return {
      totalJobs: jobs.length,
      byStatus,
      byType,
      slaPct,
      slaEligible,
      slaOnTime,
      financials: {
        totalJobValue,
        totalMaterialsCost,
        totalPoCost,
        grossMargin,
        marginPct,
        invoicedTotal,
        paidTotal,
        outstandingTotal: Math.max(0, invoicedTotal - paidTotal),
      },
      assets: {
        total: assets.length,
        byStatus: assetBreakdown,
      },
    };
  }
}
