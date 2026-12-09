import { downloadPdf, pdfDataUrl, pdfStr, wrap } from '../../lib/textPdf';
import { JOB_TYPES } from '../jobs/jobMeta';
import type { JobDetail, JobVisitDetail } from '../jobs/job/jobApi';

/** "HH:MM" from either an "HH:MM" string or an ISO time. */
export function hhmm(v: string | null | undefined): string {
  if (!v) return '';
  if (/^\d{1,2}:\d{2}$/.test(v)) return v.padStart(5, '0');
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
}
export const toMin = (t: string) => {
  const [h, m] = t.split(':').map(Number);
  return h * 60 + m;
};
/** "9:05am" (the prototype's ampm). */
export const ampm = (t: string) => {
  if (!t) return '–';
  const [h, m] = t.split(':').map(Number);
  return `${h % 12 || 12}:${String(m).padStart(2, '0')}${h < 12 ? 'am' : 'pm'}`;
};
/** "2h 30m". */
export const hrs = (m: number) => {
  const h = Math.floor(m / 60);
  const mm = m % 60;
  return h ? `${h}h${mm ? ` ${mm}m` : ''}` : `${mm}m`;
};
/** "Tuesday 9 December 2026" from YYYY-MM-DD. */
export const fullDate = (ymd: string) =>
  new Date(`${ymd}T12:00:00`).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
/** "09-12-26", as the prototype names job card files. */
export const shortDate = (ymd: string) => `${ymd.slice(8, 10)}-${ymd.slice(5, 7)}-${ymd.slice(2, 4)}`;

export const isQuote = (j: Pick<JobDetail, 'type'>) => j.type === 'QUOTE';
export const typeLabel = (j: Pick<JobDetail, 'type' | 'quoteFor'>) =>
  j.type === 'QUOTE' ? 'Quote' : JOB_TYPES[j.type].label;
/** "Church Alley, 1 Test Street, L1 3DD" (the prototype's repAddr). */
export const siteLine = (s: { name: string; address?: string | null; postcode?: string | null }) =>
  [s.name, s.address, s.postcode].filter(Boolean).join(', ');
/** A real order number, not a placeholder (the prototype's repRef). */
export const realRef = (ref: string | null) =>
  ref && !/^(None|Contract|Email request|Awaiting PO)$/i.test(ref) ? ref : '';

/** Extra works the site asked for, from the app (extrasJson) or the office (extraWorksDesc). */
export function extrasOf(job: JobDetail): { who: string; text: string }[] {
  const out: { who: string; text: string }[] = [];
  if (job.extraWorks && job.extraWorksDesc?.trim()) out.push({ who: job.extraWorksBy ?? '', text: job.extraWorksDesc.trim() });
  if (Array.isArray(job.extrasJson)) {
    for (const x of job.extrasJson as { who?: unknown; text?: unknown }[]) {
      const text = typeof x?.text === 'string' ? x.text.trim() : '';
      if (text) out.push({ who: typeof x.who === 'string' ? x.who : '', text });
    }
  }
  return out;
}

/** The service sheet result: done or not, and failed or passed. */
export const sheetOf = (formStatus: string) => {
  const s = formStatus.toUpperCase();
  const fail = s === 'REMEDIALS' || s === 'FAIL';
  return { done: fail || s === 'DONE' || s === 'PASS', fail };
};

export type CardVisit = {
  id: number;
  engineer: { name: string; code: string; avatarColor: string };
  date: string;
  arrivedAt: string;
  leftAt: string;
  notes: string;
  customerName: string | null;
  customerSigUrl: string | null;
};

/** What a job card shows (the prototype's repDocHtml). */
export type CardData = {
  title: string;
  sub: string;
  client: string;
  site: { name: string; address: string | null; postcode: string | null };
  clientContact: { name: string; phone: string } | null;
  orderRef: string;
  siteContact: { name: string; phone: string } | null;
  jobName: string;
  jobNo: string;
  category: string;
  logged: string;
  descLabel: string;
  desc: string;
  extras: { who: string; text: string }[];
  visits: CardVisit[];
  assets: { name: string; tag: string; loc: string; fail: boolean }[];
  photos: { name: string; src: string }[];
  videos: number;
};

/** A visit as it goes on the card, with the times and notes as checked on the report. */
export const cardVisit = (v: JobVisitDetail, edit?: { arr: string; left: string; notes: string }): CardVisit => ({
  id: v.id,
  engineer: v.engineer,
  date: v.date,
  arrivedAt: edit?.arr ?? hhmm(v.arrivedAt),
  leftAt: edit?.left ?? hhmm(v.leftAt),
  notes: edit?.notes ?? v.workCarriedOut ?? '',
  customerName: v.customerName,
  customerSigUrl: v.customerSigUrl,
});

export function cardTitle(job: Pick<JobDetail, 'type' | 'jobNumber'>, master = false) {
  return `${isQuote(job) ? 'Site visit report QU-' : master ? 'Master job card ' : 'Job card '}${job.jobNumber}`;
}

/** The job card's file name (the prototype's repDocName). */
export function cardFileName(job: Pick<JobDetail, 'type' | 'jobNumber'>, date: string, engineer?: string, master = false) {
  if (master) return `Master job card ${job.jobNumber}.pdf`;
  return `${isQuote(job) ? 'Site visit report QU-' : 'Job card '}${job.jobNumber} ${shortDate(date)}${engineer ? ' ' + engineer.split(' ')[0] : ''}.pdf`;
}

/* ---------- PDF: text, lines and JPEG photos over as many A4 pages as it needs ---------- */

type Jpeg = { w: number; h: number; bin: string };

/** Any image the browser can show, as a JPEG (photos and signatures), at most `max` px across. */
function toJpeg(src: string, max = 1000): Promise<Jpeg | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const k = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight, 1));
      const w = Math.max(1, Math.round(img.naturalWidth * k));
      const h = Math.max(1, Math.round(img.naturalHeight * k));
      const c = document.createElement('canvas');
      c.width = w;
      c.height = h;
      const g = c.getContext('2d');
      if (!g) return resolve(null);
      g.fillStyle = '#fff';
      g.fillRect(0, 0, w, h);
      g.drawImage(img, 0, 0, w, h);
      resolve({ w, h, bin: atob(c.toDataURL('image/jpeg', 0.82).split(',')[1]) });
    };
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

const W = 595;
const H = 842;
const M = 40;

class Pages {
  pages: string[][] = [[]];
  imgs: Jpeg[] = [];
  y = H - M;
  get ops() {
    return this.pages[this.pages.length - 1];
  }
  room(h: number) {
    if (this.y - h < M + 20) {
      this.pages.push([]);
      this.y = H - M;
    }
  }
  text(x: number, y: number, t: string, size = 10, bold = false, gray = 0) {
    this.ops.push(`${gray} g BT /${bold ? 'F2' : 'F1'} ${size} Tf ${x} ${y} Td (${pdfStr(t)}) Tj ET 0 g`);
  }
  line(y: number) {
    this.ops.push(`0.88 G 0.6 w ${M} ${y} m ${W - M} ${y} l S`);
  }
  /** Wrapped text, moving down the page. */
  para(t: string, size = 10, bold = false, gray = 0) {
    for (const l of wrap(t || '', Math.floor((W - 2 * M) / (size * 0.5)))) {
      this.room(size + 4);
      this.text(M, this.y, l, size, bold, gray);
      this.y -= size + 4;
    }
  }
  label(t: string) {
    this.room(30);
    this.y -= 8;
    this.text(M, this.y, t.toUpperCase(), 8, true, 0.45);
    this.y -= 13;
  }
  image(img: Jpeg, x: number, y: number, w: number, h: number) {
    this.imgs.push(img);
    this.ops.push(`q ${w} 0 0 ${h} ${x} ${y} cm /Im${this.imgs.length} Do Q`);
  }
  build() {
    const objs: string[] = [];
    const add = (o: string) => objs.push(o); // the object number
    add('<< /Type /Catalog /Pages 2 0 R >>');
    add(''); // pages, filled below
    const f1 = add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>');
    const f2 = add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>');
    const im = this.imgs.map((i) =>
      add(`<< /Type /XObject /Subtype /Image /Width ${i.w} /Height ${i.h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${i.bin.length} >>\nstream\n${i.bin}\nendstream`),
    );
    const xo = im.map((n, i) => `/Im${i + 1} ${n} 0 R`).join(' ');
    const kids: number[] = [];
    this.pages.forEach((ops, i) => {
      const foot = `0.55 g BT /F1 8 Tf ${M} 24 Td (${pdfStr(`Page ${i + 1} of ${this.pages.length}`)}) Tj ET`;
      const content = [...ops, foot].join('\n');
      const c = add(`<< /Length ${content.length} >>\nstream\n${content}\nendstream`);
      kids.push(
        add(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${W} ${H}] /Resources << /Font << /F1 ${f1} 0 R /F2 ${f2} 0 R >> /XObject << ${xo} >> >> /Contents ${c} 0 R >>`),
      );
    });
    objs[1] = `<< /Type /Pages /Kids [${kids.map((k) => `${k} 0 R`).join(' ')}] /Count ${kids.length} >>`;
    let out = '%PDF-1.4\n';
    const off: number[] = [];
    objs.forEach((o, i) => {
      off.push(out.length);
      out += `${i + 1} 0 obj\n${o}\nendobj\n`;
    });
    const xr = out.length;
    out += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n${off.map((o) => String(o).padStart(10, '0') + ' 00000 n \n').join('')}trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${xr}\n%%EOF`;
    return out;
  }
}

/** The job card as a PDF: the same sections as the preview, photos and signatures included. */
export async function jobCardPdf(d: CardData): Promise<string> {
  const P = new Pages();
  P.text(M, P.y, 'ION Group', 16, true);
  P.text(W - M - 220, P.y, d.title, 13, true);
  P.y -= 15;
  P.text(W - M - 220, P.y, d.sub, 9, false, 0.4);
  P.y -= 12;
  P.line(P.y);
  P.y -= 16;
  const col = (x: number, head: string, lines: string[]) => {
    let y = P.y;
    P.text(x, y, head.toUpperCase(), 8, true, 0.45);
    y -= 13;
    lines.filter(Boolean).forEach((l, i) => {
      for (const w of wrap(l, 30)) {
        P.text(x, y, w, i === 0 ? 10 : 9, i === 0);
        y -= 12;
      }
    });
    return y;
  };
  const ys = [
    col(M, 'Client', [d.client]),
    col(M + 175, 'Site', [d.site.name, [d.site.address, d.site.postcode].filter(Boolean).join(', ')]),
    col(M + 350, 'Client contact', [d.clientContact?.name ?? 'Not set', d.clientContact?.phone ?? '']),
  ];
  P.y = Math.min(...ys) - 4;
  const ys2 = [
    col(M, 'Client purchase order number', [d.orderRef || '–']),
    ...(d.siteContact ? [col(M + 175, 'Site contact', [d.siteContact.name, d.siteContact.phone])] : []),
  ];
  P.y = Math.min(...ys2) - 4;
  P.label('Job details');
  P.text(M, P.y, `Job name: ${d.jobName || '–'}`, 9);
  P.text(M + 260, P.y, `Job number: ${d.jobNo}`, 9);
  P.y -= 13;
  P.text(M, P.y, `Category: ${d.category || '–'}`, 9);
  P.text(M + 260, P.y, `Date logged: ${d.logged || '–'}`, 9);
  P.y -= 13;
  P.label(d.descLabel);
  P.para(d.desc || '–');
  for (const x of d.extras) {
    P.label(`Extra works requested by site${x.who ? `, ${x.who}` : ''}`);
    P.para(x.text);
  }
  for (const v of d.visits) {
    P.room(70);
    P.y -= 6;
    P.line(P.y);
    P.y -= 16;
    P.text(M, P.y, v.engineer.name, 11, true);
    P.text(M + 200, P.y, fullDate(v.date), 9, false, 0.4);
    P.y -= 16;
    const on = v.arrivedAt && v.leftAt ? hrs(Math.max(0, toMin(v.leftAt) - toMin(v.arrivedAt))) : '–';
    P.text(M, P.y, `Arrived ${v.arrivedAt ? ampm(v.arrivedAt) : '–'}`, 9);
    P.text(M + 150, P.y, `Left site ${v.leftAt ? ampm(v.leftAt) : '–'}`, 9);
    P.text(M + 300, P.y, `Time on site ${on}`, 9);
    P.y -= 6;
    P.label('Work carried out');
    P.para(v.notes || 'No notes.');
    if (v.customerName) {
      const sig = v.customerSigUrl ? await toJpeg(v.customerSigUrl, 400) : null;
      P.room(50);
      P.y -= 4;
      P.text(M, P.y, `Signed on site by ${v.customerName}`, 9, true);
      if (sig) {
        const h = 34;
        const w = Math.min(160, (sig.w / sig.h) * h);
        P.image(sig, M + 200, P.y - 12, w, h);
        P.y -= 26;
      }
      P.y -= 12;
    }
  }
  if (d.assets.length) {
    P.label('Assets serviced');
    for (const a of d.assets) {
      P.room(14);
      P.text(M, P.y, `${a.name} ${a.tag}`, 9, true);
      P.text(M + 250, P.y, a.loc, 9);
      P.text(M + 400, P.y, a.fail ? 'Fail, remedials needed' : 'Pass', 9, true, a.fail ? 0.35 : 0);
      P.y -= 13;
    }
    P.para('Certificates are attached separately.', 8, false, 0.45);
  }
  if (d.photos.length) {
    P.label('Photos');
    const cw = (W - 2 * M - 16) / 3;
    const ch = cw * 0.75;
    const jpgs = await Promise.all(d.photos.map((p) => toJpeg(p.src)));
    const ok = jpgs.filter((j): j is Jpeg => !!j);
    for (let i = 0; i < ok.length; i += 3) {
      P.room(ch + 8);
      ok.slice(i, i + 3).forEach((img, k) => {
        const s = Math.min(cw / img.w, ch / img.h);
        const w = img.w * s;
        const h = img.h * s;
        P.image(img, M + k * (cw + 8) + (cw - w) / 2, P.y - ch + (ch - h) / 2, w, h);
      });
      P.y -= ch + 8;
    }
  }
  if (d.videos) {
    P.label('Videos');
    P.para(`${d.videos} video${d.videos > 1 ? 's' : ''} sent with this report.`);
  }
  P.room(30);
  P.y -= 8;
  P.line(P.y);
  P.y -= 12;
  P.para(
    'ION Facilities Management Group Ltd, North Mersey Business Centre, Woodward Road, Knowsley L33 7UY. 0330 043 0316. VAT no. 388825045. Company no. 13456471',
    7.5,
    false,
    0.45,
  );
  return P.build();
}

export const jobCardDataUrl = async (d: CardData) => pdfDataUrl(await jobCardPdf(d));
export const downloadJobCard = async (name: string, d: CardData) => downloadPdf(name, await jobCardPdf(d));
