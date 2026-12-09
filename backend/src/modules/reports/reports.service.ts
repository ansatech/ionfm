import { Injectable } from '@nestjs/common';
import { ReportsRepository } from './reports.repository';

const DAY = 86_400_000;
const UNPAID = ['SENT', 'PARTIAL', 'OVERDUE'];
const TYPES = ['CALL', 'SERVICE', 'PROJECT', 'INSTALL'] as const;
const r2 = (n: number) => Math.round(n * 100) / 100;
const ukDay = (d: Date) => d.toLocaleDateString('en-CA', { timeZone: 'Europe/London' });
const toMin = (t: string | null) => {
  const m = t ? /^(\d{1,2}):(\d{2})/.exec(t) : null;
  return m ? +m[1] * 60 + +m[2] : null;
};
const span = (a: string | null, b: string | null) => {
  const x = toMin(a);
  const y = toMin(b);
  return x !== null && y !== null ? Math.max(0, y - x) : 0;
};

/** The Reports page (the prototype's renderReportsPage). Directors and office only. */
@Injectable()
export class ReportsService {
  constructor(private readonly repo: ReportsRepository) {}

  async summary(periodRaw = '30') {
    const period = ['7', '30', '90', 'all'].includes(periodRaw) ? periodRaw : '30';
    const now = new Date();
    const days = period === 'all' ? 100_000 : +period;
    const from = new Date(+now - days * DAY);
    const until = new Date(+now + DAY);
    const inP = (d: Date | null | undefined) => !!d && d >= from && d <= until;

    const [jobs, invoices, visits, assets] = await Promise.all([
      this.repo.findJobs(),
      this.repo.findInvoices(),
      this.repo.findStaffVisits(period === 'all' ? '0000-00-00' : ukDay(from), ukDay(until)),
      this.repo.findAssets(),
    ]);

    const J = jobs.filter((j) => j.type !== 'QUOTE');
    const Q = jobs.filter((j) => j.type === 'QUOTE');
    const done = J.filter((j) => inP(j.completedAt));
    const tg = done.filter((j) => !j.noTarget && j.targetAt);
    const met = tg.filter((j) => j.completedAt! <= j.targetAt!).length;
    const invd = invoices.filter((i) => inP(i.sentAt ?? i.createdAt));
    const owed = (i: (typeof invoices)[number]) => Math.max(0, (i.total || 0) - (i.paidAmount || 0));
    const out = invoices.filter((i) => UNPAID.includes(i.status));
    const overdue = out.filter((i) => i.status === 'OVERDUE' || (i.dueDate && i.dueDate < now)).length;
    const won = Q.filter((q) => q.quoteStatus === 'accepted').length;
    const lost = Q.filter((q) => q.quoteStatus === 'declined').length;

    type ClientRow = { clientId: number; client: string; logged: number; completed: number; invoiced: number; outstanding: number };
    const cl = new Map<number, ClientRow>();
    const row = (c: { id: number; name: string }) => {
      let r = cl.get(c.id);
      if (!r) cl.set(c.id, (r = { clientId: c.id, client: c.name, logged: 0, completed: 0, invoiced: 0, outstanding: 0 }));
      return r;
    };
    for (const j of J) {
      if (inP(j.createdAt)) row(j.client).logged++;
      if (inP(j.completedAt)) row(j.client).completed++;
    }
    for (const i of invd) row(i.client).invoiced += i.subtotal || 0;
    for (const i of out) row(i.client).outstanding += owed(i);
    const byClient = [...cl.values()]
      .filter((r) => r.logged || r.completed || r.invoiced || r.outstanding)
      .map((r) => ({ ...r, invoiced: r2(r.invoiced), outstanding: r2(r.outstanding) }))
      .sort((a, b) => b.invoiced - a.invoiced || b.logged - a.logged);

    type EngRow = { engineerId: number; code: string; name: string; colour: string; visits: number; onSiteMins: number; travelMins: number };
    const en = new Map<number, EngRow>();
    for (const v of visits) {
      const e = v.engineer;
      let r = en.get(e.id);
      if (!r) en.set(e.id, (r = { engineerId: e.id, code: e.code, name: e.name, colour: e.avatarColor, visits: 0, onSiteMins: 0, travelMins: 0 }));
      r.visits++;
      r.onSiteMins += v.onSiteMins || span(v.arrivedAt, v.leftAt);
      r.travelMins += v.travelMins || span(v.travelStartedAt, v.arrivedAt);
    }
    const byEngineer = [...en.values()].sort((a, b) => b.visits - a.visits);

    const byType = TYPES.map((t) => ({ type: t, count: J.filter((j) => j.type === t && inP(j.createdAt)).length }));

    type SiteRow = { siteId: number; site: string; client: string; assets: number; overdue: number; due30: number };
    const sites = new Map<number, SiteRow>();
    for (const a of assets) {
      let r = sites.get(a.site.id);
      if (!r)
        sites.set(a.site.id, (r = { siteId: a.site.id, site: a.site.name, client: a.site.client.name, assets: 0, overdue: 0, due30: 0 }));
      r.assets++;
      if (a.nextServiceDue) {
        const d = (+a.nextServiceDue - +now) / DAY;
        if (d < 0) r.overdue++;
        else if (d <= 30) r.due30++;
      }
    }
    const ppmBySite = [...sites.values()].sort((a, b) => b.overdue - a.overdue || b.assets - a.assets).slice(0, 8);

    return {
      period,
      kpis: {
        completed: done.length,
        logged: J.filter((j) => inP(j.createdAt)).length,
        onTargetMet: met,
        onTargetTotal: tg.length,
        invoicedNet: r2(invd.reduce((a, i) => a + (i.subtotal || 0), 0)),
        invoiceCount: invd.length,
        outstanding: r2(out.reduce((a, i) => a + owed(i), 0)),
        overdueCount: overdue,
        quotesWon: won,
        quotesLost: lost,
      },
      byClient,
      byEngineer,
      byType,
      ppmBySite,
    };
  }
}
