import type { BackendBootstrapPayload } from '../types';

export interface MappedHydrationData {
  clients: Record<string, string[]>;
  engineers: Record<string, { id: number; name: string; c: string; sub: boolean }>;
  jobs: any[];
  names: Record<number, string>;
  sched: Record<number, Date>;
  multi: Record<number, string[]>;
  suppliers: Record<string, { acc: string; email: string; phone: string; branch: string }>;
  vans: Record<string, { id: number; d: string; qty: number; cost: number }[]>;
  assets: Record<string, any[]>;
  generalPos: any[];
  jobPos: { jobId: number; po: any }[];
  visits: { jobId: number; visit: any }[];
  invoices: { jobId: number; inv: any }[];
  inbox: any[];
  forms: any[];
  pings: any[];
}

function formatSiteLabel(site: { name?: string; postcode?: string } | null | undefined, fallback = 'Main site'): string {
  if (!site?.name) return fallback;
  return site.postcode ? `${site.name}, ${site.postcode}` : site.name;
}

/** Transforms raw IonFM API bootstrap payload into normalized workspace stores. */
export function mapBackendPayload(payload: BackendBootstrapPayload): MappedHydrationData {
  const siteById: Record<number, { label: string }> = {};
  (payload.sites || []).forEach((s) => {
    siteById[s.id] = { label: formatSiteLabel(s) };
  });

  const clients: Record<string, string[]> = {};
  const clientById: Record<number, string> = {};
  (payload.clients || []).forEach((c) => {
    clientById[c.id] = c.name;
    clients[c.name] = [];
  });
  (payload.sites || []).forEach((s) => {
    const cn = clientById[s.clientId];
    if (!cn) return;
    const label = formatSiteLabel(s);
    if (!clients[cn].includes(label)) clients[cn].push(label);
  });

  const engineers: Record<string, { id: number; name: string; c: string; sub: boolean }> = {};
  const engIdToCode: Record<number, string> = {};
  (payload.engineers || []).forEach((e) => {
    const key = e.code || `E${e.id}`;
    engineers[key] = {
      id: e.id,
      name: e.name,
      c: e.avatarColor || '#4E7A1C',
      sub: Boolean(e.isSubcontractor),
    };
    engIdToCode[e.id] = key;
  });

  const jobs: any[] = [];
  const names: Record<number, string> = {};
  const sched: Record<number, Date> = {};
  const multi: Record<number, string[]> = {};

  (payload.jobs || []).forEach((j) => {
    const siteLabel = j.site ? formatSiteLabel(j.site) : siteById[j.siteId]?.label || 'Main site';
    const assignCodes = (j.assignments || [])
      .map((a: any) => a.engineer?.code || engIdToCode[a.engineerId])
      .filter(Boolean);
    const schedDate = j.scheduledAt ? new Date(j.scheduledAt) : null;
    jobs.push({
      id: j.id,
      no: j.jobNumber,
      cl: j.client?.name || 'Unknown',
      site: siteLabel,
      ref: j.orderRef || '',
      type: (j.type || 'CALL').toLowerCase(),
      name: j.name || undefined,
      cat: j.category || 'Fire alarm',
      d: j.description || j.name || '',
      pri: Math.min(7, Math.max(1, Number(j.priority) || 3)),
      cpri: j.clientPriority || null,
      c: j.createdAt ? new Date(j.createdAt) : new Date(),
      t: j.targetAt ? new Date(j.targetAt) : new Date(Date.now() + 86400000),
      st: (j.status || 'NEW').toLowerCase(),
      sub: j.subStatus || null,
      val: Number(j.value) || 0,
      eng: assignCodes[0] || null,
      engs: assignCodes,
      sched: schedDate,
      done: j.completedAt ? new Date(j.completedAt) : undefined,
      awaitPO: Boolean(j.awaitingPo),
      rams: Boolean(j.ramsRequired),
      ramsDone: Boolean(j.ramsSent),
      wa: Boolean(j.whatsappGroup),
      po: j.poNumber || undefined,
      inv: j.invoiceNumber || undefined,
    });
    if (j.name) names[j.jobNumber] = j.name;
    if (schedDate) sched[j.jobNumber] = schedDate;
    if (assignCodes.length > 1) multi[j.jobNumber] = assignCodes;
  });

  (payload.quotes || []).forEach((q) => {
    const siteLabel = q.site ? formatSiteLabel(q.site) : siteById[q.siteId]?.label || 'Main site';
    jobs.push({
      id: q.id,
      no: q.quoteNumber || q.id,
      cl: q.client?.name || 'Unknown',
      site: siteLabel,
      ref: q.reference || '',
      type: 'quote',
      name: q.title || q.description || 'Quote',
      cat: q.category || 'Fire alarm',
      d: q.description || q.title || '',
      pri: 4,
      c: q.createdAt ? new Date(q.createdAt) : new Date(),
      t: q.validUntil ? new Date(q.validUntil) : new Date(Date.now() + 14 * 86400000),
      st: (q.status || 'draft').toLowerCase(),
      qst: (q.status || 'draft').toLowerCase(),
      val: Number(q.total || q.subtotal) || 0,
      eng: null,
      engs: [],
    });
  });

  const suppliers: Record<string, { acc: string; email: string; phone: string; branch: string }> = {};
  (payload.suppliers || []).forEach((sp) => {
    suppliers[sp.name] = {
      acc: sp.accountNo || '',
      email: sp.email || '',
      phone: sp.phone || '',
      branch: sp.branch || '',
    };
  });

  const vans: Record<string, { id: number; d: string; qty: number; cost: number }[]> = {};
  (payload.stock || []).forEach((st) => {
    const key = (st.engineerId && engIdToCode[st.engineerId]) || 'WAREHOUSE';
    if (!vans[key]) vans[key] = [];
    vans[key].push({
      id: st.id,
      d: st.name,
      qty: st.qty || 0,
      cost: st.unitCost || 0,
    });
  });

  const assets: Record<string, any[]> = {};
  (payload.assets || []).forEach((a) => {
    const siteLabel = siteById[a.siteId]?.label || 'Main site';
    if (!assets[siteLabel]) assets[siteLabel] = [];
    assets[siteLabel].push({
      id: String(a.id),
      no: a.assetTag || `AST-${a.id}`,
      name: a.name,
      type: a.category || 'Fire alarm',
      site: siteLabel,
      loc: a.location || '',
      make: a.manufacturer || '',
      model: a.model || '',
      serial: a.serialNumber || '',
      freq: a.ppmIntervalDays ? `${a.ppmIntervalDays}d` : '12-month',
      last: a.lastServiceAt ? new Date(a.lastServiceAt) : null,
      next: a.nextServiceDueAt ? new Date(a.nextServiceDueAt) : new Date(Date.now() + 30 * 86400000),
    });
  });

  const generalPos: any[] = [];
  const jobPos: { jobId: number; po: any }[] = [];
  (payload.purchaseOrders || []).forEach((po) => {
    const item = {
      no: po.poNumber || `PO-${po.id}`,
      sup: po.supplier || '',
      type: po.deliveryType || 'Collection',
      status: po.status || 'Raised',
      by: po.raisedBy || 'Office',
      d: po.createdAt ? new Date(po.createdAt) : new Date(),
      notes: po.notes || '',
      items: (po.lines || []).map((l: any) => ({
        d: l.description,
        code: l.code || '',
        qty: l.qty || 1,
        cost: l.unitCost || 0,
      })),
    };
    if (po.jobId) jobPos.push({ jobId: po.jobId, po: item });
    else generalPos.push({ ...item, gen: 'General' });
  });

  const visits = (payload.visits || []).map((v) => ({
    jobId: v.jobId,
    visit: {
      id: String(v.id),
      eng: engIdToCode[v.engineerId] || '',
      date: v.date ? new Date(`${v.date}T12:00:00`) : new Date(),
      start: v.startTime || '09:00',
      end: v.endTime || '11:00',
      outcome: v.outcome || 'Booked',
      ret: Boolean(v.isReturn),
      trav: v.travelStartedAt || null,
      arr: v.arrivedAt || null,
      left: v.leftAt || null,
      note: v.workCarriedOut || '',
      enote: v.officeOnlyNote || '',
    },
  }));

  const invoices = (payload.invoices || [])
    .filter((iv) => Boolean(iv.jobId))
    .map((iv) => ({
      jobId: iv.jobId,
      inv: {
        no: iv.invoiceNumber || `ION-${iv.id}`,
        status: iv.status || 'Draft',
        sent: iv.issuedAt ? new Date(iv.issuedAt) : null,
        due: iv.dueAt ? new Date(iv.dueAt) : null,
        po: iv.poNumber || '',
        total: Number(iv.totalAmount) || 0,
      },
    }));

  const inbox = (payload.inbox || []).map((m) => ({
    id: m.id,
    from: m.fromEmail || m.fromName || 'Inbox',
    sub: m.subject || '(No subject)',
    body: m.snippet || m.bodyText || '',
    d: m.receivedAt ? new Date(m.receivedAt) : new Date(),
    done: m.status === 'PROCESSED' || m.status === 'ARCHIVED',
  }));

  return {
    clients,
    engineers,
    jobs,
    names,
    sched,
    multi,
    suppliers,
    vans,
    assets,
    generalPos,
    jobPos,
    visits,
    invoices,
    inbox,
    forms: Array.isArray(payload.forms) ? payload.forms : [],
    pings: Array.isArray(payload.pings) ? payload.pings : [],
  };
}
