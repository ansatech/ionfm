import { textPdf, wrap } from '../../../../lib/textPdf';
import { FormCertificate } from '../../../forms/FormCertificate';
import type { FormCert } from '../../../forms/certModel';
import { dmy } from '../../jobList';
import type { JobAssetDetail, JobDetail } from '../jobApi';
import { sheetOf } from '../../../jobreports/jobCard';

/** A filled-in service sheet as a certificate: what the engineer recorded in the app. */
export type CertData = {
  title: string;
  fileName: string;
  date: string;
  jobNumber: number;
  engineer: string;
  client: string;
  site: string;
  asset: { name: string; tag: string; loc: string; make: string };
  fail: boolean;
  condition: string | null;
  checks: { label: string; result: string }[];
  notes: string;
};

/** The sheet's answers, with their questions when the app sent them. */
function checksOf(form: unknown): { label: string; result: string }[] {
  if (!form || typeof form !== 'object') return [];
  const f = form as { answers?: unknown; questions?: unknown; labels?: unknown; items?: unknown };
  if (Array.isArray(f.items)) {
    return (f.items as { q?: unknown; label?: unknown; a?: unknown; result?: unknown }[])
      .map((x, i) => ({ label: String(x.q ?? x.label ?? `Check ${i + 1}`), result: String(x.a ?? x.result ?? '') }))
      .filter((x) => x.result);
  }
  if (!Array.isArray(f.answers)) return [];
  const qs = (Array.isArray(f.questions) ? f.questions : Array.isArray(f.labels) ? f.labels : []) as unknown[];
  return (f.answers as unknown[])
    .map((a, i) => ({ label: typeof qs[i] === 'string' ? (qs[i] as string) : `Check ${i + 1}`, result: a == null ? '' : String(a) }))
    .filter((x) => x.result);
}

/** A full forms-engine certificate saved on the sheet, if there is one. */
const formCertOf = (form: unknown): FormCert | null =>
  form && typeof form === 'object' && typeof (form as FormCert).title === 'string' && Array.isArray((form as FormCert).body)
    ? (form as FormCert)
    : null;

export function certData(job: Pick<JobDetail, 'jobNumber' | 'client' | 'site'>, ja: JobAssetDetail): CertData {
  const a = ja.asset;
  const { fail } = sheetOf(ja.formStatus);
  return {
    title: `${a.category} certificate`,
    fileName: `Certificate ${a.assetTag} job ${job.jobNumber}.pdf`,
    date: ja.completedAt ? dmy(ja.completedAt) : '',
    jobNumber: job.jobNumber,
    engineer: ja.completedBy ?? '',
    client: job.client.name,
    site: job.site.name,
    asset: {
      name: a.name,
      tag: a.assetTag,
      loc: a.location ?? '',
      make: [a.manufacturer, a.model, a.serialNumber ? `serial ${a.serialNumber}` : ''].filter(Boolean).join(', '),
    },
    fail,
    condition: ja.condition,
    checks: checksOf(ja.formDataJson),
    notes: ja.remedialNotes ?? '',
  };
}

/** The certificate as the client sees it. */
export function JobCertificate({ job, ja }: { job: Pick<JobDetail, 'jobNumber' | 'client' | 'site'>; ja: JobAssetDetail }) {
  const full = formCertOf(ja.formDataJson);
  if (full) return <FormCertificate c={full} asset={{ name: ja.asset.name, no: ja.asset.assetTag, loc: ja.asset.location ?? '' }} />;
  if (ja.certificateHtml) {
    return (
      <iframe
        title={`${ja.asset.name} certificate`}
        srcDoc={ja.certificateHtml}
        sandbox=""
        style={{ width: '100%', height: '70vh', border: 0, background: '#fff' }}
      />
    );
  }
  const c = certData(job, ja);
  return (
    <div className="wodoc">
      <div className="wdh">
        <img src="/sig/logo.png" alt="ION Group" />
        <div>
          <b>{c.title}</b>
          <span>
            Job {c.jobNumber}
            {c.date ? `, ${c.date}` : ''}
          </span>
        </div>
      </div>
      <div className="wdg">
        <div>
          <small>Client</small>
          <b>{c.client}</b>
          <span>{c.site}</span>
        </div>
        <div>
          <small>Asset</small>
          <b>{c.asset.name}</b>
          <span>{[c.asset.tag, c.asset.loc].filter(Boolean).join(', ')}</span>
          {c.asset.make && <span>{c.asset.make}</span>}
        </div>
        <div>
          <small>Engineer</small>
          <b>{c.engineer || '–'}</b>
          <span>{c.date ? `Inspected ${c.date}` : ''}</span>
        </div>
      </div>
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          margin: '12px 0 4px',
          padding: '10px 14px',
          borderRadius: 10,
          background: c.fail ? '#FDECEC' : '#E3F4EA',
          color: c.fail ? '#A92F2F' : '#1C6B3D',
        }}
      >
        <b style={{ fontSize: 15 }}>{c.fail ? 'FAIL' : 'PASS'}</b>
        <span style={{ fontSize: 12, fontWeight: 600 }}>
          {c.fail ? 'Remedial work required, see notes' : 'All checks passed'}
          {c.condition ? `. Condition: ${c.condition}` : ''}
        </span>
      </div>
      {c.checks.length > 0 && (
        <table className="ct">
          <tbody>
            {c.checks.map((x, i) => (
              <tr key={i}>
                <td>{x.label}</td>
                <td className="r">
                  <b style={{ color: x.result === 'Fail' ? '#A92F2F' : '#1C6B3D' }}>{x.result}</b>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {c.notes && (
        <div className="wds">
          <small>Remedials and notes</small>
          <p>{c.notes}</p>
        </div>
      )}
    </div>
  );
}

/** The certificate as a one-page PDF, to send with a job report. */
export function certPdf(c: CertData) {
  return textPdf((T, R, ops) => {
    let y = 800;
    T(40, y, 'ION Group', 16, true);
    R(555, y, c.title, 13, true);
    y -= 16;
    R(555, y, `Job ${c.jobNumber}${c.date ? `, ${c.date}` : ''}`, 9);
    y -= 14;
    ops.push(`0.88 G 0.6 w 40 ${y} m 555 ${y} l S`);
    y -= 20;
    T(40, y, 'CLIENT', 8, true);
    T(220, y, 'ASSET', 8, true);
    T(400, y, 'ENGINEER', 8, true);
    y -= 13;
    T(40, y, c.client, 10, true);
    T(220, y, c.asset.name, 10, true);
    T(400, y, c.engineer || '-', 10, true);
    y -= 12;
    T(40, y, c.site, 9);
    T(220, y, [c.asset.tag, c.asset.loc].filter(Boolean).join(', '), 9);
    y -= 12;
    if (c.asset.make) T(220, y, c.asset.make, 9);
    y -= 24;
    T(40, y, c.fail ? 'FAIL: remedial work required, see notes' : 'PASS: all checks passed', 13, true);
    if (c.condition) R(555, y, `Condition: ${c.condition}`, 10);
    y -= 22;
    for (const x of c.checks) {
      if (y < 120) break;
      T(40, y, x.label, 10);
      R(555, y, x.result, 10, true);
      y -= 15;
    }
    if (c.notes) {
      y -= 8;
      T(40, y, 'REMEDIALS AND NOTES', 8, true);
      y -= 14;
      for (const l of wrap(c.notes, 95)) {
        if (y < 60) break;
        T(40, y, l, 10);
        y -= 13;
      }
    }
  });
}
