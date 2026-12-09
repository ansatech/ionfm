/**
 * A service certificate as the prototype's forms engine lays it out (formCert, or certHtmlOld for the
 * older plain layout). FormCertificate draws it.
 */
export type CertCell = string | { r: string } | null;
export type CertSection =
  | { k: 'f'; h: string; c3: boolean; fields: { l: string; v: string | null; w: boolean }[] }
  | { k: 't'; l: string; cols: string[]; rows: CertCell[][] }
  | { k: 'x'; l: string; v: string | null }
  | {
      k: 'c';
      h: string;
      heads: string[];
      rows: { g: string | null; t: string; cl: string | null; r: string; cm: string | null }[];
    };

export type FormCert = {
  old?: undefined;
  title: string;
  when: string;
  /** Customer PO; undefined when the form has no PO line, null when there is none. */
  po?: string | null;
  cust: string;
  site: string;
  addr: string;
  pc: string;
  formLabel: string;
  asset: string;
  loc: string;
  date: string;
  std: string | null;
  res: { fail: boolean; cond: string | null } | null;
  body: CertSection[];
  note: string;
  /** Photo colour pairs, before and after. */
  imB: string[][];
  imA: string[][];
  decl: string | null;
  accept: string | null;
  nocust: boolean;
  by: string | null;
  cname: string | null;
  cpos: string | null;
  st: string;
  en: string | null;
  next: string | null;
};

export type OldCert = {
  old: 1;
  cat: string;
  date: string;
  job: number;
  eng: string;
  fail: boolean;
  checks: string[];
  notes: string;
};

export type Cert = FormCert | OldCert;

/** A signature drawn from a name (the prototype's sigSvg), as an image source. */
export function sigSrc(name: string): string {
  let h = 0;
  for (const ch of String(name || 'x')) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  let x = 10;
  let d = 'M10 34';
  for (let i = 0; i < 7; i++) {
    const dx = 18 + ((h >> (i * 3)) % 14);
    const y1 = 12 + ((h >> (i * 2)) % 30);
    const y2 = 14 + ((h >> (i * 4)) % 28);
    d += ` C${x + dx * 0.3} ${y1} ${x + dx * 0.7} ${y2} ${x + dx} ${24 + ((h >> i) % 16)}`;
    x += dx;
  }
  return (
    'data:image/svg+xml;utf8,' +
    encodeURIComponent(
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${x + 12} 56"><path d="${d}" fill="none" stroke="#1F2A44" stroke-width="2.4" stroke-linecap="round"/></svg>`,
    )
  );
}
