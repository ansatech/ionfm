import type { CertCell, CertSection, FormCert } from './certModel';
import { CAT2ATYPE, CHECKS, FDEF, type FormDef, type FormField, type FormSection } from './formDefs';

/** The service category an asset type belongs to (catOfType); an unknown type is its own category. */
export const catOfType = (t: string) => Object.entries(CAT2ATYPE).find(([, l]) => l.includes(t))?.[0] ?? t;
/** ION's sheet for an asset type, if there is one (fdefOf). */
export const fdefOf = (type: string): FormDef | null => FDEF[catOfType(type)] ?? null;
/** The checks for an asset type (checksFor), with the overall result last where the sheet has one. */
export const checksFor = (type: string): string[] => {
  const d = fdefOf(type);
  if (d?.checks) return d.overall ? [...d.checks, 'Overall result. Left safe and working'] : d.checks;
  return CHECKS[catOfType(type)] ?? CHECKS._door;
};

/** The sheet's sections in order (fmSecs): its own, or fields, tables, checks, texts. */
export function fmSecs(d: FormDef): FormSection[] {
  if (d.sec) return d.sec;
  const s: FormSection[] = [];
  if (d.fields?.length) s.push({ h: d.ft || 'Details', f: d.fields.map((f) => f.k) });
  d.tables?.forEach((t) => s.push({ t: t.k }));
  s.push({ c: true });
  d.texts?.forEach((t) => s.push({ x: t.k }));
  return s;
}

/** The answers on a sheet: fields, comments per check, table rows and text boxes. */
export type FormAnswers = {
  f: Record<string, string>;
  cmt: Record<string, string>;
  t: Record<string, Record<string, string>[]>;
  x: Record<string, string>;
};
export const fmBlank = (): FormAnswers => ({ f: {}, cmt: {}, t: {}, x: {} });

export type CertInput = {
  asset: { name: string; type: string; no: string; loc: string; next: Date | null };
  /** The job and its site; null for a blank sheet. */
  job: { no: number | null; ref: string | null; client: string; site: string; addr: string; pc: string } | null;
  form: {
    /** One answer per check, e.g. Pass, Fail, N/A. */
    res: string[];
    data?: FormAnswers;
    cond?: string | null;
    note?: string | null;
    by?: string | null;
    at: Date;
    /** The customer who signed on site. */
    cname?: string | null;
    /** Visit start and end, e.g. "09/12/26, 09:10". */
    start?: string | null;
    end?: string | null;
    photosBefore?: string[];
    photosAfter?: string[];
  };
};

const p2 = (n: number) => String(n).padStart(2, '0');
const dmy = (d: Date) => `${p2(d.getDate())}/${p2(d.getMonth() + 1)}/${String(d.getFullYear()).slice(2)}`;

/** A value as the certificate prints it, or null when there is none (fmt). */
function fmt(f: FormField | undefined, x: unknown): string | null {
  if (x === '' || x == null) return null;
  const s = String(x);
  if (f?.t === 'date' && /^\d{4}-\d{2}-\d{2}$/.test(s)) {
    const p = s.split('-');
    return `${p[2]}/${p[1]}/${p[0]}`;
  }
  if (f?.t === 'my' && /^\d{4}-\d{2}$/.test(s)) {
    const p = s.split('-');
    return `${p[1]}/${p[0]}`;
  }
  return s;
}

/** The certificate for one asset's finished sheet (the prototype's formCert, latest layout). */
export function buildCert({ asset: a, job: j, form: af }: CertInput): FormCert {
  const d: FormDef = fdefOf(a.type) ?? { title: '' };
  const C = checksFor(a.type);
  const D = af.data ?? fmBlank();
  const res = af.res;
  const fail = res.includes('Fail');
  const when = af.at;
  const fd = (k: string) => d.fields?.find((f) => f.k === k);
  const nC = d.overall ? C.length - 1 : C.length;
  const H = d.heads ?? ['Item', 'Result', 'Comments'];
  const cl = !!d.clause && d.heads?.length === 3;

  const body: CertSection[] = [];
  for (const s of fmSecs(d)) {
    if (s.f) {
      const fs = s.f.map(fd).filter((f): f is FormField => !!f && !f.so);
      if (fs.length)
        body.push({
          k: 'f',
          h: s.h || 'Details',
          c3: !!s.cols,
          fields: fs.map((f) => ({ l: f.l, v: fmt(f, D.f[f.k]), w: !!f.w })),
        });
    } else if (s.t) {
      const t = d.tables?.find((q) => q.k === s.t);
      if (!t) continue;
      const R = D.t[t.k] ?? [];
      body.push({
        k: 't',
        l: t.l + (t.count ? `. Number of ${t.count}: ${R.length}` : ''),
        cols: t.cols.map((c) => c.l),
        rows: R.map((r) =>
          t.cols.map((c): CertCell => (c.o && c.o.length <= 3 ? { r: r[c.k] || '' } : r[c.k] ? fmt(c, r[c.k]) : '')),
        ),
      });
    } else if (s.x) {
      const t = d.texts?.find((q) => q.k === s.x);
      if (t) body.push({ k: 'x', l: t.l, v: D.x[t.k] || null });
    } else if (s.c && nC) {
      const heads = [
        H[0],
        ...(d.clause ? [cl ? H[1] : 'Clause'] : []),
        d.clause ? (cl ? H[2] : 'Result') : H[1] || 'Result',
        ...(d.cmt ? [H[2] || 'Comments'] : []),
      ];
      body.push({
        k: 'c',
        h: s.h || 'Checks',
        heads,
        rows: C.slice(0, nC).map((t, i) => ({
          g: d.groups?.[i] ?? null,
          t,
          cl: d.clause ? d.clause[i] || '' : null,
          r: res[i] || '',
          cm: d.cmt ? D.cmt[i] || '' : null,
        })),
      });
    }
  }

  return {
    title: d.title || `${catOfType(a.type)} certificate`,
    when: `${j?.no ? `Job ${j.no}, ` : ''}${dmy(when)}`,
    po: d.job ? undefined : j?.ref && j.ref !== 'None' ? j.ref : null,
    cust: j?.client ?? '',
    site: j?.site ?? '',
    addr: j?.addr ?? '',
    pc: j?.pc ?? '',
    formLabel: d.job ? 'Form' : 'Asset',
    asset: [a.name || a.type, a.no].filter(Boolean).join(', '),
    loc: a.loc,
    date: dmy(when),
    std: d.std ?? null,
    res: res.length ? { fail, cond: af.cond || null } : null,
    body,
    note: af.note || '',
    imB: (af.photosBefore ?? []).slice(0, 6),
    imA: (af.photosAfter ?? []).slice(0, 6),
    decl: d.decl ?? null,
    accept: d.accept && !d.nocust ? d.accept : null,
    nocust: !!d.nocust,
    by: af.by || null,
    cname: af.cname || null,
    cpos: fd('cpos') ? (D.f.cpos ?? null) : null,
    st: af.start || dmy(when),
    en: af.end !== undefined ? af.end || null : dmy(when),
    next: d.job || !a.next ? null : dmy(a.next),
  };
}

/**
 * A finished sheet's answers as JobAsset.formDataJson keeps them: { res, data: { f, cmt, t, x }, cname }.
 * `answers` is read as `res`, and f/cmt/t/x at the top level as `data`.
 */
export function readFormData(json: unknown): { res: string[]; data: FormAnswers; cname: string | null } {
  const o = (json && typeof json === 'object' ? json : {}) as Record<string, unknown>;
  const arr = (v: unknown) => (Array.isArray(v) ? v.map((x) => (x == null ? '' : String(x))) : null);
  const src = (o.data && typeof o.data === 'object' ? o.data : o) as Partial<FormAnswers>;
  const fin = o.fin as { cname?: unknown } | undefined;
  const cname = typeof o.cname === 'string' ? o.cname : typeof fin?.cname === 'string' ? fin.cname : null;
  return {
    res: arr(o.res) ?? arr(o.answers) ?? [],
    data: { f: src.f ?? {}, cmt: src.cmt ?? {}, t: src.t ?? {}, x: src.x ?? {} },
    cname,
  };
}
