import { api } from '../../api/client';
import { ITEMS, SUPPLIERS, addSyncer, replaceIn, sig, type Sup, type SupContact } from '../pos/poData';
import { SUPX, type RecDoc, type SupX } from './peopleData';

/* Suppliers load from GET /api/suppliers/register (the record, its contacts and documents from
   /api/records, and its catalogue) into SUPPLIERS, SUPX and ITEMS, and save back with
   PUT /api/suppliers/register/:id whenever the pages change them. */

type ApiSup = {
  id: number;
  name: string;
  acc: string;
  email: string;
  phone: string;
  branch: string;
  terms: string;
  contacts: SupContact[];
  items: { code: string; d: string; cost: number }[];
  x: SupX;
};
type Body = Omit<ApiSup, 'id'> & { id?: number };

/** Which contact orders and invoices go to: the one ticked as main for it, else the first doing it. */
function contactFor(s: Sup, fn: string) {
  const c =
    s.contacts.find((x) => x.main.includes(fn) && x.email) ?? s.contacts.find((x) => x.fn.includes(fn) && x.email);
  return c ? { name: c.name, email: c.email, phone: c.phone } : null;
}
/** orders and accounts follow the contacts, so they are worked out rather than kept. */
function withContactsFor(s: Sup) {
  Object.defineProperty(s, 'orders', { get: () => contactFor(s, 'Orders'), enumerable: false, configurable: true });
  Object.defineProperty(s, 'accounts', { get: () => contactFor(s, 'Accounts'), enumerable: false, configurable: true });
  return s;
}

const saved = new Map<number, string>();

function body(name: string): Body {
  const s = SUPPLIERS[name];
  const x = SUPX[name];
  return {
    id: s.id,
    name,
    acc: s.acc,
    email: s.email,
    phone: s.phone,
    branch: s.branch,
    terms: s.terms,
    contacts: s.contacts,
    items: ITEMS.filter((i) => i.sup === name).map((i) => ({ code: i.code, d: i.d, cost: i.cost })),
    x: x ? { ...x, archived: !!(x.archived || s.archived) } : (undefined as unknown as SupX),
  };
}

/** Take the API's copy in: same objects where the page already holds them. */
function take(a: ApiSup) {
  const { id, name, contacts, items, x, ...rest } = a;
  const s = SUPPLIERS[name] ?? withContactsFor({} as Sup);
  // orders and accounts are getters (withContactsFor), so they are left out here.
  replaceIn(s, { ...rest, id, contacts, archived: !!x.archived } as unknown as Sup);
  withContactsFor(s);
  SUPPLIERS[name] = s;
  SUPX[name] = SUPX[name] ? replaceIn(SUPX[name], x) : x;
  for (let n = ITEMS.length - 1; n >= 0; n--) if (ITEMS[n].sup === name) ITEMS.splice(n, 1);
  ITEMS.push(...items.map((i) => ({ ...i, sup: name })));
}

async function load() {
  const list = await api.get<ApiSup[]>('/suppliers/register');
  const names = new Set(list.map((s) => s.name));
  for (const k of Object.keys(SUPPLIERS))
    if (!names.has(k)) {
      delete SUPPLIERS[k];
      delete SUPX[k];
    }
  ITEMS.splice(0, ITEMS.length);
  saved.clear();
  list.forEach((a) => {
    take(a);
    saved.set(a.id, sig(body(a.name)));
  });
}

/** Ids for contacts and documents added since the last save, in the order the page has them. */
function ids<T extends { id?: number }>(mine: T[], theirs: { id?: number }[]) {
  mine.forEach((m, n) => (m.id = theirs[n]?.id ?? m.id));
}

async function flush() {
  for (const name of Object.keys(SUPPLIERS)) {
    if (!SUPX[name]) continue;
    const b = body(name);
    const s = sig(b);
    if (b.id && saved.get(b.id) === s) continue;
    const a = b.id
      ? await api.put<ApiSup>(`/suppliers/register/${b.id}`, b)
      : await api.post<ApiSup>('/suppliers/register', b);
    const sup = SUPPLIERS[name] ?? SUPPLIERS[a.name];
    if (sup) {
      sup.id = a.id;
      ids(sup.contacts, a.contacts);
    }
    const x = SUPX[name] ?? SUPX[a.name];
    if (x) {
      ids<RecDoc>(x.docs, a.x.docs);
      // The file went up with the document: it is fetched again when opened.
      x.docs.forEach((d) => d.id && delete d.url);
    }
    saved.set(a.id, s);
  }
  const live = new Set(Object.values(SUPPLIERS).map((s) => s.id));
  for (const id of [...saved.keys()])
    if (!live.has(id)) {
      await api.delete(`/suppliers/register/${id}`);
      saved.delete(id);
    }
}

addSyncer({ load, flush });

/** A supplier document's file, from /api/records (sent once, when it was added). */
export async function supDocFile(supName: string, d: RecDoc): Promise<string | null> {
  if (d.url) return d.url;
  const id = SUPPLIERS[supName]?.id;
  if (!id || !d.id) return null;
  const list = await api.get<{ id: number; dataUrl: string | null }[]>(`/records/supplier/${id}/documents`);
  return list.find((x) => x.id === d.id)?.dataUrl ?? null;
}
