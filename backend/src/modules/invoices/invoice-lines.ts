/** Invoice lines from a job's costs, as the prototype's invLines and invFinal. */

export type CostLineForInvoice = {
  id: number;
  kind: string;
  description: string;
  qty: number;
  unitSell: number;
  vatCode: string | null;
  billable: boolean;
};

export type BuiltLine = {
  key: string;
  description: string;
  qty: number;
  unitPrice: number;
  total: number;
  unit: string;
  vatCode: string;
  group: string;
};

const round2 = (n: number) => Number(n.toFixed(2));

/** The prototype's CGRP: which group a cost line's kind falls in. */
const GROUPS: [string, string[]][] = [
  ['Quoted works', ['quote']],
  ['Labour', ['time', 'labour', 'sub']],
  ['Materials', ['item', 'oneoff', 'app', 'po', 'van']],
];
const SUMMARY_LABEL: Record<string, string> = {
  'Quoted works': 'Works as quoted',
  Labour: 'Labour',
  Materials: 'Materials and parts',
  Subcontractors: 'Specialist works',
  Other: 'Other',
};
const groupOf = (kind: string) => GROUPS.find(([, kinds]) => kinds.includes(kind))?.[0] ?? 'Other';
const groupRank = (g: string) => ({ 'Quoted works': 0, Labour: 1 })[g] ?? 2;

export function buildInvoiceLines(costLines: CostLineForInvoice[], layout: string, order: unknown): BuiltLine[] {
  const base: BuiltLine[] = costLines
    .filter((l) => l.billable && l.qty && l.unitSell)
    .map((l) => ({
      key: String(l.id),
      description: l.description,
      qty: l.qty,
      unitPrice: l.unitSell,
      total: round2(l.qty * l.unitSell),
      unit: l.kind === 'time' ? 'hrs' : '',
      vatCode: l.vatCode || 'std',
      group: groupOf(l.kind),
    }));
  let out = base;
  if (layout === 'sum') {
    const byKey = new Map<string, BuiltLine>();
    for (const l of base) {
      const key = `sum:${l.group}|${l.vatCode}`;
      const row = byKey.get(key) ?? {
        key,
        description: SUMMARY_LABEL[l.group] ?? 'Other',
        qty: 1,
        unitPrice: 0,
        total: 0,
        unit: '',
        vatCode: l.vatCode,
        group: l.group,
      };
      row.unitPrice = round2(row.unitPrice + l.qty * l.unitPrice);
      row.total = row.unitPrice;
      byKey.set(key, row);
    }
    out = [...byKey.values()];
  }
  const keys = Array.isArray(order) ? order.map(String) : [];
  const rank = (l: BuiltLine) => {
    const i = keys.indexOf(l.key);
    return i < 0 ? 900 + groupRank(l.group) : i;
  };
  return out.slice().sort((a, b) => rank(a) - rank(b));
}

/** Net, VAT (20% on standard-rated lines only) and total. */
export function totalsOf(lines: { total: number; vatCode: string }[]) {
  const subtotal = round2(lines.reduce((sum, l) => sum + l.total, 0));
  const vatAmount = round2(lines.filter((l) => l.vatCode === 'std').reduce((sum, l) => sum + l.total, 0) * 0.2);
  return { subtotal, vatAmount, total: round2(subtotal + vatAmount) };
}

/** Due date for terms like "30 days" or "30 days end of month" (the prototype's dueFrom). */
export function dueFrom(from: Date, terms: string) {
  const days = Number.parseInt(terms, 10) || 30;
  const d = new Date(from.getTime() + days * 86_400_000);
  return /end of month/i.test(terms) ? new Date(d.getFullYear(), d.getMonth() + 1, 0) : d;
}

export const gbp = (n: number) =>
  `£${n.toLocaleString('en-GB', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export const JOB_STATUS_LABEL: Record<string, string> = {
  NEW: 'New',
  ALLOCATED: 'Allocated',
  PROGRESS: 'In progress',
  PARTS: 'Return required',
  COMPLETED: 'Complete',
  REQINV: 'Requires invoice',
  INVOICED: 'Invoiced',
  ARCHIVED: 'Archived',
};
