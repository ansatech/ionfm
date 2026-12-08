import { Injectable } from '@nestjs/common';
import { ReportsRepository } from './reports.repository';

@Injectable()
export class ReportsService {
  constructor(private readonly repo: ReportsRepository) {}

  async summary(period = '30') {
    const [jobs, invoices, assets, quotes] = await Promise.all([
      this.repo.findAllJobs(),
      this.repo.findAllInvoices(),
      this.repo.findAllAssets(),
      this.repo.findAllQuotes(),
    ]);

    const now = new Date();
    const days = period === 'all' ? 36500 : Math.max(1, Number(period) || 30);
    const from = new Date(now.getTime() - days * 86400000);
    const inPeriod = (d?: Date | string | null) => {
      if (!d) return false;
      const dt = new Date(d);
      return dt >= from && dt <= new Date(now.getTime() + 86400000);
    };

    const byStatus: Record<string, number> = {};
    const byType: Record<string, number> = {};
    let totalJobValue = 0;
    let totalMaterialsCost = 0;
    let totalPoCost = 0;
    let slaEligible = 0;
    let slaOnTime = 0;

    let jobsLogged = 0;
    let jobsCompleted = 0;
    let onTargetMet = 0;
    let onTargetTotal = 0;

    const clientMap = new Map<
      number,
      {
        clientId: number;
        clientName: string;
        logged: number;
        completed: number;
        invoicedNet: number;
        outstanding: number;
      }
    >();
    const getClientRow = (id: number, name: string) => {
      let row = clientMap.get(id);
      if (!row) {
        row = { clientId: id, clientName: name, logged: 0, completed: 0, invoicedNet: 0, outstanding: 0 };
        clientMap.set(id, row);
      }
      return row;
    };

    const engMap = new Map<
      number,
      {
        engineerId: number;
        code: string;
        name: string;
        avatarColor: string;
        visits: number;
        onSiteMins: number;
        travelMins: number;
      }
    >();

    const periodByType: Record<string, number> = {};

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

      const cRow = getClientRow(j.client.id, j.client.name);
      if (inPeriod(j.createdAt)) {
        jobsLogged++;
        cRow.logged++;
        if (j.type !== 'QUOTE') {
          periodByType[j.type] = (periodByType[j.type] || 0) + 1;
        }
      }
      if (inPeriod(j.completedAt)) {
        jobsCompleted++;
        cRow.completed++;
        if (!j.noTarget && j.targetAt) {
          onTargetTotal++;
          if (j.completedAt! <= j.targetAt) onTargetMet++;
        }
      }

      for (const v of j.visits) {
        if (v.engineer.isSubcontractor) continue;
        if (!inPeriod(v.date)) continue;
        let er = engMap.get(v.engineer.id);
        if (!er) {
          er = {
            engineerId: v.engineer.id,
            code: v.engineer.code,
            name: v.engineer.name,
            avatarColor: v.engineer.avatarColor,
            visits: 0,
            onSiteMins: 0,
            travelMins: 0,
          };
          engMap.set(v.engineer.id, er);
        }
        er.visits++;
        er.onSiteMins += v.onSiteMins || 0;
        er.travelMins += v.travelMins || 0;
      }
    }

    const totalCost = totalMaterialsCost + totalPoCost;
    const grossMargin = totalJobValue - totalCost;
    const marginPct = totalJobValue > 0 ? Math.round((grossMargin / totalJobValue) * 100) : 0;
    const slaPct = slaEligible > 0 ? Math.round((slaOnTime / slaEligible) * 100) : 100;

    let invoicedTotal = 0;
    let paidTotal = 0;
    let periodInvoicedNet = 0;
    let periodInvoiceCount = 0;
    let outstandingTotal = 0;
    let overdueCount = 0;

    for (const inv of invoices) {
      if (inv.status === 'VOID') continue;
      invoicedTotal += inv.total;
      if (inv.status === 'PAID') paidTotal += inv.total;

      const cRow = getClientRow(inv.client.id, inv.client.name);
      if (inv.status !== 'DRAFT' && inPeriod(inv.createdAt)) {
        periodInvoicedNet += inv.subtotal || 0;
        periodInvoiceCount++;
        cRow.invoicedNet += inv.subtotal || 0;
      }
      if (['SENT', 'PARTIAL', 'OVERDUE'].includes(inv.status)) {
        const rem = Math.max(0, (inv.total || 0) - (inv.paidAmount || 0));
        outstandingTotal += rem;
        cRow.outstanding += rem;
        if (inv.status === 'OVERDUE' || (inv.dueDate && new Date(inv.dueDate) < now && rem > 0)) {
          overdueCount++;
        }
      }
    }

    let quotesAccepted = 0;
    let quotesDeclined = 0;
    for (const q of quotes) {
      if (!inPeriod(q.createdAt)) continue;
      if (q.status === 'APPROVED' || q.status === 'CONVERTED') quotesAccepted++;
      if (q.status === 'DECLINED') quotesDeclined++;
    }

    const assetBreakdown: Record<string, number> = {};
    const siteMap = new Map<
      number,
      { siteId: number; siteName: string; clientName: string; totalAssets: number; overdue: number; due30: number }
    >();
    const in30 = new Date(now.getTime() + 30 * 86400000);

    for (const a of assets) {
      assetBreakdown[a.status] = (assetBreakdown[a.status] || 0) + 1;
      let sRow = siteMap.get(a.site.id);
      if (!sRow) {
        sRow = {
          siteId: a.site.id,
          siteName: a.site.name,
          clientName: a.site.client.name,
          totalAssets: 0,
          overdue: 0,
          due30: 0,
        };
        siteMap.set(a.site.id, sRow);
      }
      sRow.totalAssets++;
      if (a.nextServiceDue) {
        if (a.nextServiceDue < now) sRow.overdue++;
        else if (a.nextServiceDue <= in30) sRow.due30++;
      }
    }

    const byClient = Array.from(clientMap.values())
      .filter((r) => r.logged || r.completed || r.invoicedNet || r.outstanding)
      .sort((a, b) => b.invoicedNet - a.invoicedNet || b.logged - a.logged);

    const byEngineer = Array.from(engMap.values()).sort((a, b) => b.visits - a.visits);

    const rev15ByType = ['CALL', 'SERVICE', 'PROJECT', 'INSTALL'].map((t) => ({
      type: t,
      count: periodByType[t] || 0,
    }));

    const ppmBySite = Array.from(siteMap.values())
      .sort((a, b) => b.overdue - a.overdue || b.totalAssets - a.totalAssets)
      .slice(0, 10)
      .map((s) => ({
        ...s,
        inDatePct: s.totalAssets > 0 ? Math.round(((s.totalAssets - s.overdue) / s.totalAssets) * 100) : 100,
      }));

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
      rev15: {
        period,
        kpis: {
          jobsLogged,
          jobsCompleted,
          onTargetPct: onTargetTotal > 0 ? Math.round((onTargetMet / onTargetTotal) * 100) : null,
          onTargetMet,
          onTargetTotal,
          invoicedNet: periodInvoicedNet,
          invoiceCount: periodInvoiceCount,
          outstandingTotal,
          overdueCount,
          quotesWonPct:
            quotesAccepted + quotesDeclined > 0
              ? Math.round((quotesAccepted / (quotesAccepted + quotesDeclined)) * 100)
              : null,
          quotesAccepted,
          quotesDeclined,
        },
        byClient,
        byEngineer,
        byType: rev15ByType,
        ppmBySite,
      },
    };
  }
}
