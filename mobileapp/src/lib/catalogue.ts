import type { Supplier } from './types';

export interface CatItem {
  d: string;
  code?: string;
  cost: number;
  sup: string;
}

const str = (o: Record<string, unknown>, ks: string[]) => {
  for (const k of ks) if (typeof o[k] === 'string' && (o[k] as string).trim()) return (o[k] as string).trim();
  return '';
};
const num = (o: Record<string, unknown>, ks: string[]) => {
  for (const k of ks) {
    const n = Number(o[k]);
    if (o[k] !== undefined && o[k] !== null && o[k] !== '' && !isNaN(n)) return n;
  }
  return 0;
};

/** A supplier's catalogue, read defensively from its JSON. */
export function catalogueOf(s: Supplier): CatItem[] {
  const raw = s.catalogueJson;
  const list = Array.isArray(raw) ? raw : raw && typeof raw === 'object' && Array.isArray((raw as { items?: unknown[] }).items) ? (raw as { items: unknown[] }).items : [];
  return list
    .filter((x): x is Record<string, unknown> => !!x && typeof x === 'object')
    .map((x) => ({ d: str(x, ['d', 'description', 'name', 'item']), code: str(x, ['code', 'sku', 'ref']) || undefined, cost: num(x, ['cost', 'unitCost', 'price', 'unitPrice']), sup: s.name }))
    .filter((x) => x.d);
}

/** Qualifications or kit from an engineer's JSON, read defensively. */
export interface DocRow {
  name: string;
  date?: string;
  serial?: string;
  no?: string;
}
export function listOf(raw: unknown, dateKeys: string[]): DocRow[] {
  const list = Array.isArray(raw) ? raw : [];
  return list
    .map((x) => {
      if (typeof x === 'string') return { name: x };
      if (!x || typeof x !== 'object') return null;
      const o = x as Record<string, unknown>;
      if (o.show === false || o.on === false) return null;
      return { name: str(o, ['name', 'title', 'label', 'type']), date: str(o, dateKeys) || undefined, serial: str(o, ['serial', 'serialNumber']) || undefined, no: str(o, ['no', 'number', 'ref']) || undefined };
    })
    .filter((x): x is DocRow => !!x && !!x.name);
}
