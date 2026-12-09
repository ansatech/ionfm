import { textPdf, wrap } from '../../../../lib/textPdf';
import { buildCert, readFormData } from '../../../forms/buildCert';
import type { FormCert } from '../../../forms/certModel';
import { FormCertificate } from '../../../forms/FormCertificate';
import type { JobAssetDetail, JobDetail } from '../jobApi';

type CertJob = Pick<JobDetail, 'jobNumber' | 'client' | 'site' | 'orderRef' | 'poNumber' | 'visits'>;

const p2 = (n: number) => String(n).padStart(2, '0');
const dmy = (d: Date) => `${p2(d.getDate())}/${p2(d.getMonth() + 1)}/${String(d.getFullYear()).slice(2)}`;

/**
 * The certificate for an asset's finished service sheet, built by the forms engine from its answers
 * (as the asset page's CertificateModal does, from the job already loaded).
 */
export function certOf(job: CertJob, ja: JobAssetDetail): FormCert {
  const a = ja.asset;
  const fd = readFormData(ja.formDataJson);
  // The visit the sheet was finished on: the last one the engineer arrived at.
  const v = [...job.visits].reverse().find((x) => x.arrivedAt) ?? null;
  const vd = v ? dmy(new Date(`${v.date}T12:00:00`)) : '';
  if (v?.customerPosition && fd.data.f.cpos === undefined) fd.data.f.cpos = v.customerPosition;
  const site = job.site as { name: string; address?: string | null; postcode?: string | null };
  return buildCert({
    asset: {
      name: a.name,
      type: a.category,
      no: a.assetTag,
      loc: a.location ?? '',
      next: a.nextServiceDue ? new Date(a.nextServiceDue) : null,
    },
    job: {
      no: job.jobNumber,
      ref: job.poNumber || job.orderRef,
      client: job.client.name,
      site: site.name,
      addr: site.address ?? '',
      pc: site.postcode ?? '',
    },
    form: {
      res: fd.res.length ? fd.res : [/fail|remedial/i.test(ja.formStatus) ? 'Fail' : 'Pass'],
      data: fd.data,
      cond: ja.condition,
      note: ja.remedialNotes,
      by: ja.completedBy,
      at: ja.completedAt ? new Date(ja.completedAt) : new Date(),
      cname: fd.cname ?? v?.customerName ?? null,
      ...(v ? { start: `${vd}, ${v.arrivedAt}`, end: v.leftAt ? `${vd}, ${v.leftAt}` : '' } : {}),
    },
  });
}

export const certFileName = (job: Pick<JobDetail, 'jobNumber'>, ja: JobAssetDetail) =>
  `Certificate ${ja.asset.assetTag} job ${job.jobNumber}.pdf`;

/** The certificate as the client sees it; one saved as a finished document is shown as issued. */
export function JobCertificate({ job, ja }: { job: CertJob; ja: JobAssetDetail }) {
  if (ja.certificateHtml && !ja.formDataJson) {
    return (
      <iframe
        title={`${ja.asset.name} certificate`}
        srcDoc={ja.certificateHtml}
        sandbox=""
        style={{ width: '100%', height: '70vh', border: 0, background: '#fff' }}
      />
    );
  }
  return (
    <FormCertificate
      c={certOf(job, ja)}
      asset={{ name: ja.asset.name, no: ja.asset.assetTag, loc: ja.asset.location ?? '' }}
    />
  );
}

/**
 * The certificate as a PDF to attach to a job report email: the same certificate, as text (the
 * result, details, checks and notes); the full layout is in the preview and its print.
 */
export function certPdf(c: FormCert) {
  const lines: { t: string; size?: number; bold?: boolean; right?: string }[] = [];
  const add = (t: string, size = 9, bold = false, right?: string) => lines.push({ t, size, bold, right });
  if (c.res) add(c.res.fail ? 'FAIL: remedial work required' : 'PASS', 13, true, c.res.cond ? `Condition: ${c.res.cond}` : undefined);
  for (const s of c.body) {
    if (s.k === 'f') {
      add(s.h.toUpperCase(), 8, true);
      s.fields.forEach((f) => f.v && add(`${f.l}: ${f.v}`));
    } else if (s.k === 'c') {
      add(s.h.toUpperCase(), 8, true);
      s.rows.forEach((r) => add(`${r.t}${r.cm ? ` (${r.cm})` : ''}`, 9, false, r.r));
    } else if (s.k === 'x' && s.v) {
      add(s.l.toUpperCase(), 8, true);
      wrap(s.v, 100).forEach((l) => add(l));
    } else if (s.k === 't') {
      add(`${s.l.toUpperCase()}`, 8, true);
      s.rows.forEach((r) => add(r.map((x) => (x && typeof x === 'object' ? x.r : (x ?? ''))).join(' | ')));
    }
  }
  if (c.note) {
    add('REMEDIALS AND NOTES', 8, true);
    wrap(c.note, 100).forEach((l) => add(l));
  }
  return textPdf((T, R, ops) => {
    let y = 800;
    T(40, y, 'ION Group', 16, true);
    R(555, y, c.title, 12, true);
    y -= 15;
    R(555, y, c.when, 9);
    y -= 12;
    ops.push(`0.88 G 0.6 w 40 ${y} m 555 ${y} l S`);
    y -= 18;
    T(40, y, c.cust, 10, true);
    T(300, y, c.asset, 10, true);
    y -= 12;
    T(40, y, [c.site, c.pc].filter(Boolean).join(', '), 9);
    T(300, y, c.loc, 9);
    y -= 12;
    if (c.by) T(40, y, `Engineer: ${c.by}${c.cname ? `. Signed on site by ${c.cname}` : ''}`, 9);
    y -= 20;
    for (const l of lines) {
      if (y < 50) {
        T(40, y, 'Continued in the full certificate.', 8);
        break;
      }
      if (l.bold && l.size === 8) y -= 6;
      for (const w of wrap(l.t, l.right ? 80 : 100)) {
        T(40, y, w, l.size, l.bold);
        if (l.right) R(555, y, l.right, l.size, true);
        y -= (l.size ?? 9) + 4;
        if (y < 50) break;
      }
    }
  });
}
